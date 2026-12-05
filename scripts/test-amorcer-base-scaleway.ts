import assert from "node:assert";
import path from "node:path";
import { spawn } from "node:child_process";
import pg from "pg";
import { verdictDesRoles } from "./_amorcer-base.mjs";

/**
 * UNE BASE « À LA SCALEWAY », MIGRÉE PAR LE MIGRATEUR, DOIT DONNER À
 * `atlas_app` EXACTEMENT LES DROITS QU'IL A EN CI.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * En CI et sur le banc, `scripts/bootstrap-postgres-ci.sql` pose, en
 * superutilisateur, les droits par défaut de `atlas_owner` vers `atlas_app`.
 * Chez Scaleway personne ne le joue : la base n'appartient pas à
 * `atlas_owner`, et elle n'a pas d'adresse publique. Sans amorçage, les tables
 * des migrations qui ne donnent aucun droit (0081, 0084…) restent fermées à
 * l'appli, pendant que `ready` est vert.
 *
 * La comparaison porte sur CHAQUE table et chaque droit, dans les deux sens :
 * un droit de trop est aussi grave qu'un droit manquant. Une première version
 * de l'amorçage rejouait `GRANT … ON ALL TABLES` à chaque déploiement, et
 * aurait défait le `REVOKE SELECT ON users` de 0064 (4 décembre 2026).
 * ───────────────────────────────────────────────────────────────────────────
 */

const REFERENCE = process.env.DATABASE_ADMIN_URL;
if (!REFERENCE) {
  console.error("DATABASE_ADMIN_URL est requis (source scripts/monter-base-locale.sh).");
  process.exit(1);
}
const MIGRATEUR = path.join(import.meta.dirname, "serveur-migrations.mjs");

function surLaBase(url: string, base: string): string {
  const u = new URL(url);
  u.pathname = `/${base}`;
  return u.toString();
}
const BASE = `atlas_scw_${process.pid}`;
const SUPER = surLaBase(process.env.ATLAS_BASE_SUPER ?? "postgresql://postgres:postgres_ci_pw@localhost:5432/postgres", "postgres");
const SUPER_BASE = surLaBase(SUPER, BASE);
const OWNER_BASE = surLaBase(REFERENCE, BASE);

async function requete<T extends pg.QueryResultRow>(url: string, sql: string, valeurs: unknown[] = []) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    return (await c.query<T>(sql, valeurs)).rows;
  } finally {
    await c.end();
  }
}

const DROITS = ["SELECT", "INSERT", "UPDATE", "DELETE"];
async function droitsDeLApp(url: string): Promise<Map<string, string>> {
  const lignes = await requete<{ t: string; d: string }>(
    url,
    `SELECT c.relname AS t,
            string_agg(p.d, ',' ORDER BY p.d) FILTER (WHERE has_table_privilege('atlas_app', c.oid, p.d)) AS d
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace, unnest($1::text[]) AS p(d)
      WHERE n.nspname = 'public' AND c.relkind IN ('r','p') AND c.relname <> '_migrations'
      GROUP BY c.relname`,
    [DROITS]
  );
  return new Map(lignes.map((l) => [l.t, l.d ?? ""]));
}

function ecarts(attendu: Map<string, string>, obtenu: Map<string, string>): string[] {
  const noms = new Set([...attendu.keys(), ...obtenu.keys()]);
  return [...noms].filter((t) => attendu.get(t) !== obtenu.get(t)).map((t) => `${t} : CI « ${attendu.get(t)} », Scaleway « ${obtenu.get(t)} »`);
}

async function migrer(): Promise<{ statut: number; corps: Record<string, unknown> }> {
  const port = 19000 + Math.floor(Math.random() * 900);
  const enfant = spawn(process.execPath, [MIGRATEUR], { env: { ...process.env, PORT: String(port), DATABASE_URL: OWNER_BASE }, stdio: "ignore" });
  try {
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break;
      } catch {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    const r = await fetch(`http://127.0.0.1:${port}/migrer`, { method: "POST" });
    return { statut: r.status, corps: await r.json() };
  } finally {
    enfant.kill("SIGTERM");
  }
}

let passes = 0;
let echecs = 0;
async function test(nom: string, corps: () => Promise<void> | void) {
  try {
    await corps();
    passes++;
    console.log(`  ✓ ${nom}`);
  } catch (err) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(err as Error).message.split("\n").slice(0, 12).join("\n    ")}`);
  }
}

async function principal() {
  console.log("Le verdict des rôles (SCW-05)");
  await test("atlas_app sain : on migre", () => {
    assert.equal(verdictDesRoles([{ rolname: "atlas_app", rolsuper: false, rolbypassrls: false }]).ok, true);
  });
  await test("atlas_app BYPASSRLS : on refuse", () => {
    const v = verdictDesRoles([{ rolname: "atlas_app", rolsuper: false, rolbypassrls: true }]);
    assert.equal(v.ok, false);
    assert.match(String(v.raison), /traverse la RLS/);
  });
  await test("atlas_app superutilisateur : on refuse", () => {
    assert.equal(verdictDesRoles([{ rolname: "atlas_app", rolsuper: true, rolbypassrls: false }]).ok, false);
  });
  await test("atlas_app absent : on refuse, et l'on dit où le créer", () => {
    assert.match(String(verdictDesRoles([]).raison), /console Scaleway/);
  });
  await test("atlas_sauvegarde BYPASSRLS : on refuse", () => {
    const v = verdictDesRoles([
      { rolname: "atlas_app", rolsuper: false, rolbypassrls: false },
      { rolname: "atlas_sauvegarde", rolsuper: false, rolbypassrls: true },
    ]);
    assert.equal(v.ok, false);
  });

  console.log("Une base à la Scaleway, migrée par le migrateur");
  // La base n'appartient PAS à atlas_owner : elle appartient à l'administrateur
  // de l'hébergeur, qui lui donne tous les droits dessus. C'est la différence
  // avec la CI, et c'est elle qu'on éprouve.
  await requete(SUPER, `DROP DATABASE IF EXISTS ${BASE}`);
  await requete(SUPER, `CREATE DATABASE ${BASE}`);
  await requete(SUPER_BASE, `GRANT ALL ON DATABASE ${BASE} TO atlas_owner; GRANT CREATE, USAGE ON SCHEMA public TO atlas_owner`);
  const sauvegardeExistait = (await requete(SUPER, "SELECT 1 FROM pg_roles WHERE rolname = 'atlas_sauvegarde'")).length > 0;
  if (!sauvegardeExistait) await requete(SUPER, "CREATE ROLE atlas_sauvegarde LOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT");

  try {
    const premier = await migrer();
    await test("le migrateur répond 200", () => assert.equal(premier.statut, 200, JSON.stringify(premier.corps)));

    const attendu = await droitsDeLApp(REFERENCE!);
    await test("les droits d'atlas_app sont ceux de la CI, table par table", async () => {
      const e = ecarts(attendu, await droitsDeLApp(SUPER_BASE));
      assert.equal(e.length, 0, `${e.length} écart(s) :\n${e.slice(0, 10).join("\n")}`);
    });
    await test("et la comparaison a de la matière : plus de cent tables", () => assert.ok(attendu.size > 100, `${attendu.size} tables`));
    await test("users reste fermée en lecture à atlas_app (REVOKE de 0064)", async () => {
      const [l] = await requete<{ lit: boolean }>(SUPER_BASE, "SELECT has_table_privilege('atlas_app', 'public.users', 'SELECT') AS lit");
      assert.equal(l.lit, false);
    });

    await test("chaque table sous RLS porte sauvegarde_lit_tout (SCW-07)", async () => {
      const sans = await requete<{ t: string }>(
        SUPER_BASE,
        `SELECT c.relname AS t FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public' AND c.relrowsecurity
            AND NOT EXISTS (SELECT 1 FROM pg_policies p WHERE p.tablename = c.relname AND p.policyname = 'sauvegarde_lit_tout')`
      );
      assert.equal(sans.length, 0, sans.map((s) => s.t).join(", "));
    });
    await test("atlas_sauvegarde lit chaque table, et n'écrit nulle part", async () => {
      const [l] = await requete<{ illisibles: number; inscriptibles: number }>(
        SUPER_BASE,
        `SELECT count(*) FILTER (WHERE NOT has_table_privilege('atlas_sauvegarde', c.oid, 'SELECT'))::int AS illisibles,
                count(*) FILTER (WHERE has_table_privilege('atlas_sauvegarde', c.oid, 'INSERT,UPDATE,DELETE'))::int AS inscriptibles
           FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public' AND c.relkind IN ('r','p')`
      );
      assert.deepEqual(l, { illisibles: 0, inscriptibles: 0 });
    });

    await test("atlas_owner sans droit de créer : refus nommé, rien n'est tenté", () => {
      const v = verdictDesRoles([{ rolname: "atlas_app", rolsuper: false, rolbypassrls: false, connexion: true, usage: true }], { creer: false });
      assert.equal(v.ok, false);
      assert.match(String(v.raison), /« All »/);
    });

    // Chez Scaleway, `GRANT CONNECT` est refusé sur une base de la console, et
    // sans droit de le transmettre PostgreSQL ne lève qu'un AVERTISSEMENT :
    // l'amorçage d'avant croyait avoir posé le droit, répondait 200, et l'appli
    // ne pouvait pas se connecter.
    await requete(SUPER_BASE, `REVOKE CONNECT ON DATABASE ${BASE} FROM PUBLIC; GRANT CONNECT ON DATABASE ${BASE} TO atlas_owner`);
    const sansConnexion = await migrer();
    await test("atlas_app sans CONNECT : le migrateur refuse, et dit quoi cocher", () => {
      assert.equal(sansConnexion.statut, 500, JSON.stringify(sansConnexion.corps));
      assert.match(String(sansConnexion.corps.erreur), /atlas_app.*« Read\/Write »/);
    });
    await requete(SUPER_BASE, `GRANT CONNECT ON DATABASE ${BASE} TO PUBLIC`);

    const second = await migrer();
    await test("rejoué, il ne change rien : 200, et toujours les droits de la CI", async () => {
      assert.equal(second.statut, 200, JSON.stringify(second.corps));
      assert.equal(second.corps.appliquees, 0);
      const e = ecarts(attendu, await droitsDeLApp(SUPER_BASE));
      assert.equal(e.length, 0, e.slice(0, 5).join("\n"));
    });
  } finally {
    await requete(SUPER, `DROP DATABASE IF EXISTS ${BASE}`);
    if (!sauvegardeExistait) await requete(SUPER, "DROP ROLE IF EXISTS atlas_sauvegarde");
  }

  console.log(`\n${passes} réussi(s), ${echecs} échoué(s)`);
  process.exit(echecs > 0 ? 1 : 0);
}

void principal();
