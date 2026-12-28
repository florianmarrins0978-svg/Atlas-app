/**
 * LE VERROU DE LA TABLE DES ENTREPRISES, PREMIER TEMPS, EN BASE et sous
 * `atlas_app` — sa réponse du 27 décembre 2026 : *« Et pour la 4, non, tu vas
 * le faire toi. »*
 *
 * `entreprises` est la seule table d'artisan sans RLS
 * (`docs/audit-2026-10-etape-2.md`). Le verrou se pose en deux temps
 * (`drizzle/0271_verrou_des_entreprises.sql`, `ARCHITECTURE.md` §779) : ici, le
 * code qui marche que la RLS soit allumée ou non ; plus tard, ses politiques et
 * la RLS allumée.
 * Ce que cette suite exige dans LES DEUX états, par les portes de l'appli :
 *
 *   C. les deux portes qui créent une entreprise (la création du compte, et
 *      `creerEntreprise` des suites) marchent, et leur entreprise se relit sous
 *      son contexte (qu'elles la posent sous lui, seule la RLS allumée le
 *      prouve : second temps) ;
 *   D. les tâches planifiées reçoivent tous les identifiants
 *      (`identifiants_des_entreprises()`, que `atlas_app` peut appeler) et lisent
 *      chaque entreprise sous son contexte (`lireChaqueEntreprise`) ;
 *   E. le propriétaire (les migrations) lit la liste sans contexte, et écrit
 *      sous le contexte posé.
 *
 * Les cas qui exigent la RLS allumée (A : sans contexte, rien ne se lit ni ne
 * s'écrit ; B : sous le contexte de A, B ne se lit, ne s'écrit ni ne se crée)
 * arrivent avec le second temps : `docs/verrou-des-entreprises-second-temps.md`.
 * Ils ont été joués verts contre une base verrouillée le 27 décembre 2026.
 *
 * **N'efface rien** : des comptes de plus, à des adresses neuves, sans
 * `nettoyerBase`. Une écriture d'essai se joue dans une transaction défaite.
 *
 *   npx tsx scripts/test-verrou-des-entreprises-db.ts   (base montée : `source scripts/monter-base-locale.sh`)
 */
import assert from "node:assert/strict";
import { eq, sql } from "drizzle-orm";
import { Client } from "pg";
import { pool } from "../src/server/db/client";
import { entreprises } from "../src/server/db/schema";
import { creerSonCompte } from "../src/server/repositories/creation-compte";
import { creerEntreprise, getEntreprise } from "../src/server/repositories/entreprises";

let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : e}`);
  }
}

const marque = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const adresse = (qui: string) => `verrou-${qui}-${marque}@atlas.test`;

async function nouvelle(qui: string) {
  const { entreprise, utilisateurId } = await creerEntreprise({ nom: `Verrou ${qui} ${marque}` }, { email: adresse(qui) });
  return { utilisateurId, entrepriseId: entreprise.id, nom: entreprise.nom };
}

/** Une transaction du rôle de l'appli, sous le contexte donné (ou aucun), toujours défaite. */
async function sous<T>(contexte: string | null, faire: (c: import("pg").PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    if (contexte) await c.query("SELECT set_config('app.entreprise_id', $1, true)", [contexte]);
    return await faire(c);
  } finally {
    await c.query("ROLLBACK");
    c.release();
  }
}

async function main() {
  const { rows: role } = await pool.query<{ qui: string; base: string }>("SELECT current_user AS qui, current_database() AS base");
  assert.equal(role[0].qui, "atlas_app", "cette suite éprouve le rôle de l'appli : sous un autre, la RLS ne dirait rien");
  assert.match(role[0].base, /^atlas_test/, "cette suite crée des comptes : elle refuse une autre base qu'une base d'essai");

  const a = await nouvelle("a");
  const b = await nouvelle("b");

  console.log("Sous le contexte de A");
  await cas("sa propre ligne se lit et s'écrit, par la porte de l'appli", async () => {
    const r = await sous(a.entrepriseId, (c) => c.query("UPDATE entreprises SET telephone = '0611111111' WHERE id = $1", [a.entrepriseId]));
    assert.equal(r.rowCount, 1);
    assert.equal((await getEntreprise(a))?.nom, a.nom);
  });

  console.log("C. Les portes qui créent une entreprise");
  await cas("la création du compte crée son entreprise, relue sous son contexte", async () => {
    const r = await creerSonCompte({
      civilite: "mr",
      prenom: "Louis",
      nom: "Verrou",
      email: adresse("porte"),
      motDePasse: "chene-tilleul-08-verrou",
      entreprise: `Verrou Paysage ${marque}`,
      forme: "EI",
      tva: "franchise",
    });
    assert.ok(r.ok, `la création a été refusée : ${JSON.stringify(r)}`);
    assert.equal((await getEntreprise({ utilisateurId: r.utilisateurId, entrepriseId: r.entrepriseId }))?.nom, `Verrou Paysage ${marque}`);
  });
  await cas("`creerEntreprise` (les suites) aussi", async () => {
    const c = await nouvelle("demo");
    assert.equal((await getEntreprise(c))?.nom, c.nom);
  });

  console.log("D. Les tâches planifiées");
  await cas("la liste des entreprises les rend toutes, A et B comprises", async () => {
    const { identifiantsDesEntreprises } = await import("../src/server/db/chaque-entreprise");
    const ids = await identifiantsDesEntreprises();
    assert.ok(ids.includes(a.entrepriseId) && ids.includes(b.entrepriseId), `${ids.length} identifiant(s), sans A ou sans B`);
  });
  await cas("chacune se lit sous son propre contexte", async () => {
    const { lireChaqueEntreprise } = await import("../src/server/db/chaque-entreprise");
    const lues = await lireChaqueEntreprise(async (tx, id) => {
      const contexte = await tx.execute<{ id: string }>(sql`SELECT current_setting('app.entreprise_id', true) AS id`);
      assert.equal(contexte.rows[0].id, id, "la lecture d'une entreprise ne se fait pas sous son contexte");
      const [l] = await tx.select({ id: entreprises.id, nom: entreprises.nom }).from(entreprises).where(eq(entreprises.id, id));
      return l;
    });
    const nomDe = (id: string) => lues.find((l) => l.id === id)?.nom;
    assert.equal(nomDe(a.entrepriseId), a.nom);
    assert.equal(nomDe(b.entrepriseId), b.nom);
  });
  await cas("une lecture qui ne rend rien ne compte pas", async () => {
    const { lireChaqueEntreprise } = await import("../src/server/db/chaque-entreprise");
    const lues = await lireChaqueEntreprise(async (_tx, id) => (id === a.entrepriseId ? id : undefined));
    assert.deepEqual(lues, [a.entrepriseId]);
  });
  await cas("les patrons du préavis se lisent par la même porte, ceux de A et de B", async () => {
    // La composition exacte de `prevenirDesNouvellesVersions`, que rien d'autre
    // n'éprouve en base : son envoi demande un vrai service de courriel.
    const { lireChaqueEntreprise } = await import("../src/server/db/chaque-entreprise");
    const { patronsDans } = await import("../src/server/repositories/membres-entreprise");
    const courriels = (await lireChaqueEntreprise(patronsDans)).flat().map((p) => p.email);
    assert.ok(courriels.includes(adresse("a")) && courriels.includes(adresse("b")), `${courriels.length} patron(s), sans celui de A ou de B`);
  });

  console.log("E. Le propriétaire (les migrations)");
  const admin = process.env.DATABASE_ADMIN_URL;
  assert.ok(admin, "DATABASE_ADMIN_URL absente : le rôle des migrations n'est pas éprouvé");
  const proprio = new Client({ connectionString: admin });
  await proprio.connect();
  try {
    const { rows: qui } = await proprio.query<{ qui: string }>("SELECT current_user AS qui");
    assert.equal(qui[0].qui, "atlas_owner");
    await cas("lit la liste sans contexte, pour boucler sur chaque entreprise", async () => {
      const { rows } = await proprio.query<{ id: string }>("SELECT id FROM entreprises WHERE id = ANY($1)", [[a.entrepriseId, b.entrepriseId]]);
      assert.equal(rows.length, 2);
    });
    await cas("écrit sous le contexte posé, entreprise par entreprise", async () => {
      await proprio.query("BEGIN");
      try {
        await proprio.query("SELECT set_config('app.entreprise_id', $1, true)", [a.entrepriseId]);
        const r = await proprio.query("UPDATE entreprises SET telephone = '0633333333' WHERE id = $1", [a.entrepriseId]);
        assert.equal(r.rowCount, 1);
      } finally {
        await proprio.query("ROLLBACK");
      }
    });
  } finally {
    await proprio.end();
  }

  await pool.end();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} Le verrou de la table des entreprises, premier temps — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
