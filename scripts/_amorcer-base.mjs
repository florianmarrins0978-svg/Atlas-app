// L'amorçage d'une base hébergée (Scaleway), joué par le migrateur à CHAQUE
// déploiement, sous `atlas_owner`. Il ne fait rien quand tout est déjà en place.
//
// **Pourquoi ici, et pas dans un script à jouer une fois à la main.** La base
// Scaleway n'a pas d'adresse publique : seul ce qui tourne dans son réseau
// privé la joint, et c'est le migrateur. Un geste « à faire une fois » sur une
// base qu'on ne peut pas atteindre ne serait jamais fait, ou mal.
//
// **Ce qu'il tient, et qu'aucune migration ne tient** (en CI et sur le banc,
// c'est `scripts/bootstrap-postgres-ci.sql`, joué en superutilisateur) :
//
//   1. SCW-05 : `atlas_app` ne traverse pas la RLS. Sinon un artisan verrait les
//      clients d'un autre : on REFUSE de migrer, donc de basculer ;
//   2. les droits par défaut de `atlas_owner` vers `atlas_app`. Plusieurs
//      migrations (0081, 0084, 0123…) ne donnent aucun droit et comptent
//      dessus : sans eux, l'appli démarre, `ready` est vert, et des écrans
//      refusent leurs tables ;
//   3. SCW-07 : la politique `sauvegarde_lit_tout` sur chaque table sous RLS,
//      pour que la copie horaire, jouée sous `atlas_sauvegarde` (ni
//      superutilisateur ni BYPASSRLS), lise tout. Posée APRÈS les migrations,
//      donc aussi sur la table créée ce jour-là : une table oubliée, c'est une
//      sauvegarde amputée, code 0, sans un mot (`docs/lot-sauvegarde-cloture.md`).
//
// Les rôles eux-mêmes se créent dans la console Scaleway : le migrateur n'a pas
// le droit d'en créer, et c'est voulu.

const APP = "atlas_app";
const SAUVEGARDE = "atlas_sauvegarde";

/**
 * Ce que disent les rôles, et s'il faut refuser. Fonction pure.
 * `roles` : lignes de pg_roles (rolname, rolsuper, rolbypassrls), avec leurs
 * droits sur la base (`connexion`) et le schéma (`usage`) quand on les a lus.
 * `proprietaire.creer` : `atlas_owner` peut-il créer dans `public` ?
 *
 * **Ces trois droits-là se vérifient, ils ne se posent pas.** Sur une base
 * créée dans la console Scaleway, `GRANT CONNECT` est interdit, et sans droit
 * de le transmettre PostgreSQL ne lève qu'un AVERTISSEMENT : la première
 * version de ce fichier croyait l'avoir posé, répondait 200, et l'appli ne se
 * serait jamais connectée. C'est la case de la console qui les donne.
 */
export function verdictDesRoles(roles, proprietaire = { creer: true }) {
  const app = roles.find((r) => r.rolname === APP);
  if (!app) return { ok: false, raison: `le rôle ${APP} n'existe pas : le créer dans la console Scaleway (utilisateur sans droit d'administration)` };
  if (app.rolsuper || app.rolbypassrls) {
    return { ok: false, raison: `le rôle ${APP} traverse la RLS (superutilisateur ou BYPASSRLS) : un artisan verrait les clients d'un autre. Lui retirer ce droit dans la console` };
  }
  const sauvegarde = roles.find((r) => r.rolname === SAUVEGARDE);
  if (sauvegarde && (sauvegarde.rolsuper || sauvegarde.rolbypassrls)) {
    return { ok: false, raison: `le rôle ${SAUVEGARDE} traverse la RLS : il ne doit lire que par sa politique` };
  }
  if (!proprietaire.creer) {
    return { ok: false, raison: "atlas_owner ne peut pas créer de table : lui donner la permission « All » sur la base, dans la console (onglet Users)" };
  }
  for (const [role, permission] of [[app, "Read/Write"], [sauvegarde, "Read"]]) {
    if (role && (role.connexion === false || role.usage === false)) {
      return { ok: false, raison: `${role.rolname} ne peut pas lire la base : lui donner la permission « ${permission} » dans la console (onglet Users), sur la base encore vide` };
    }
  }
  return { ok: true, sauvegarde: Boolean(sauvegarde) };
}

/** Avant les migrations : refuser ce qui est dangereux ou incomplet, poser les droits par défaut. */
export async function amorcerAvant(client) {
  const { rows: roles } = await client.query(
    `SELECT rolname, rolsuper, rolbypassrls,
            has_database_privilege(rolname, current_database(), 'CONNECT') AS connexion,
            has_schema_privilege(rolname, 'public', 'USAGE') AS usage
       FROM pg_roles WHERE rolname = ANY($1)`,
    [[APP, SAUVEGARDE]]
  );
  const { rows: moi } = await client.query("SELECT has_schema_privilege('public', 'CREATE') AS creer");
  const verdict = verdictDesRoles(roles, moi[0]);
  if (!verdict.ok) return verdict;

  // Idempotents : les rejouer ne change rien. Un rôle règle toujours les droits
  // par défaut de ses propres objets, sans privilège particulier.
  await client.query(`ALTER DEFAULT PRIVILEGES FOR ROLE CURRENT_USER IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${APP}`);
  await client.query(`ALTER DEFAULT PRIVILEGES FOR ROLE CURRENT_USER IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${APP}`);
  // **Jamais de `GRANT … ON ALL TABLES` à atlas_app ici.** Rejoué à chaque
  // déploiement, il défairait les `REVOKE` que des migrations posent exprès
  // (`documents_legaux` : l'appli n'a que la lecture, pour qu'une version
  // publiée ne se réécrive jamais). Les droits par défaut, posés avant la
  // première migration, donnent exactement l'état de la CI.
  if (verdict.sauvegarde) {
    await client.query(`ALTER DEFAULT PRIVILEGES FOR ROLE CURRENT_USER IN SCHEMA public GRANT SELECT ON TABLES TO ${SAUVEGARDE}`);
    await client.query(`ALTER DEFAULT PRIVILEGES FOR ROLE CURRENT_USER IN SCHEMA public GRANT SELECT ON SEQUENCES TO ${SAUVEGARDE}`);
  }
  return { ok: true, sauvegarde: verdict.sauvegarde };
}

/** Après les migrations : la lecture de la sauvegarde sur chaque table sous RLS. */
export async function amorcerApres(client, { sauvegarde }) {
  if (!sauvegarde) return { politiquesPosees: 0, sauvegarde: false };
  await client.query(`GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${SAUVEGARDE}`);
  await client.query(`GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO ${SAUVEGARDE}`);
  const { rows } = await client.query(`
    SELECT c.relname AS table
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND c.relrowsecurity
       AND NOT EXISTS (SELECT 1 FROM pg_policies p
                        WHERE p.schemaname = 'public' AND p.tablename = c.relname AND p.policyname = 'sauvegarde_lit_tout')
     ORDER BY 1`);
  for (const { table } of rows) {
    await client.query(`CREATE POLICY sauvegarde_lit_tout ON public."${table}" FOR SELECT TO ${SAUVEGARDE} USING (true)`);
  }
  return { politiquesPosees: rows.length, sauvegarde: true };
}
