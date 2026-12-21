import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import pg from "pg";
import { nettoyerBase } from "./_test-db";
import { compterLesAllers } from "./_compter-les-allers";
import { creerEntreprise } from "../src/server/repositories/entreprises";
import { creerChantier, listerChantiers } from "../src/server/repositories/chantiers";
import { facturesAvecPaiements } from "../src/server/repositories/paiements-facture";
import { lireLEcran, withEntreprise } from "../src/server/db/with-entreprise";
import { fermerPool, pool } from "../src/server/db/client";
import type { Ctx } from "../src/server/repositories/context";

/**
 * UNE REQUÊTE À LA FOIS SUR UNE CONNEXION, contre la base.
 *
 * Le journal de son espace, au chargement de l'import (21 décembre 2026) :
 * *« Calling client.query() when the client is already executing a query is
 * deprecated and will be removed in pg@9.0 »*. Une transaction n'a qu'une
 * connexion, et une quinzaine de dépôts y lancent plusieurs lectures ensemble
 * (`Promise.all`), sans compter `lireLEcran`, qui fait partager la sienne aux
 * lectures d'un écran. `pg` les mettait en file lui-même ; il ne le fera plus.
 *
 * Ce que la suite tient : aucune requête de l'application n'est remise à une
 * connexion occupée, quelle que soit la façon dont ses appelants les lancent ;
 * elles passent dans l'ordre de leurs appels ; une requête en échec ne bloque
 * pas la suivante ; la forme à rappel (celle de `pool.query`) marche encore ;
 * et ce qui se pose sur `pg` après coup voit les requêtes (`test-personne-db`
 * compte ses allers ainsi, et la première version de la file l'aveuglait).
 *
 * Sous `atlas_app`, comme l'application.
 */

// **Le témoin de la connexion occupée**, sur `pg.Client.prototype.query` : la
// file l'appelle à chaque envoi, il voit donc l'état de la connexion au moment
// où chaque requête lui est remise.
const occupees: string[] = [];
const envoyer = pg.Client.prototype.query;
pg.Client.prototype.query = function (this: pg.Client, ...args: unknown[]) {
  const etat = this as unknown as { _getActiveQuery: () => unknown; _queryQueue: unknown[] };
  if (etat._getActiveQuery() || etat._queryQueue.length > 0) {
    const texte = typeof args[0] === "string" ? args[0] : (args[0] as { text?: string })?.text;
    occupees.push(String(texte).slice(0, 80));
  }
  return (envoyer as (...a: unknown[]) => unknown).apply(this, args);
} as typeof pg.Client.prototype.query;

const avertissements: string[] = [];
process.on("warning", (w) => {
  if (/already executing a query/.test(w.message)) avertissements.push(w.message);
});

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  occupees.length = 0;
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).stack ?? (e as Error).message}`);
  }
}

function aucuneSurUneConnexionOccupee() {
  assert.deepEqual(occupees, [], `requêtes remises à une connexion occupée : ${occupees.length}`);
}

async function main() {
  await nettoyerBase();
  const a = await creerEntreprise({ nom: "Atelier A" }, { email: "a@une-requete.fr", nom: "Patron A" });
  const ctx: Ctx = { utilisateurId: a.utilisateurId, entrepriseId: a.entreprise.id };
  for (const nom of ["Haie", "Pelouse", "Allée"]) await creerChantier(ctx, { nom });

  console.log("\n=== Une requête à la fois sur une connexion ===\n");

  await essai("trois lectures lancées ensemble dans une transaction : aucune sur une connexion occupée", async () => {
    const [x, y, z] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      Promise.all([tx.execute(sql`SELECT 1 AS n`), tx.execute(sql`SELECT 2 AS n`), tx.execute(sql`SELECT 3 AS n`)])
    );
    assert.deepEqual([x.rows[0].n, y.rows[0].n, z.rows[0].n], [1, 2, 3]);
    aucuneSurUneConnexionOccupee();
  });

  await essai("la lecture des factures et de leurs règlements (accueil, relevé) : aucune sur une connexion occupée", async () => {
    assert.deepEqual(await facturesAvecPaiements(ctx), []);
    aucuneSurUneConnexionOccupee();
  });

  await essai("deux dépôts lancés ensemble dans la transaction d'un écran : aucune sur une connexion occupée", async () => {
    const [chantiers, factures] = await lireLEcran(ctx, () =>
      Promise.all([listerChantiers(ctx), facturesAvecPaiements(ctx)])
    );
    assert.equal(chantiers.length, 3);
    assert.deepEqual(factures, []);
    aucuneSurUneConnexionOccupee();
  });

  await essai("lancées ensemble, elles passent dans l'ordre de leurs appels : la lecture voit ce que la précédente a posé", async () => {
    const [, lu] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      Promise.all([
        tx.execute(sql`SELECT set_config('app.essai_ordre', 'posé', true)`),
        tx.execute(sql`SELECT current_setting('app.essai_ordre', true) AS v`),
      ])
    );
    assert.equal(lu.rows[0].v, "posé");
  });

  await essai("une requête en échec ne retient pas la suivante sur la même connexion", async () => {
    const client = await pool.connect();
    try {
      const [echec, suivante] = await Promise.allSettled([client.query("SELECT 1/0"), client.query("SELECT 2 AS n")]);
      assert.equal(echec.status, "rejected");
      assert.equal((echec as PromiseRejectedResult).reason.code, "22012");
      assert.equal(suivante.status, "fulfilled");
      assert.equal((suivante as PromiseFulfilledResult<pg.QueryResult>).value.rows[0].n, 2);
    } finally {
      client.release();
    }
    aucuneSurUneConnexionOccupee();
  });

  await essai("une requête en échec que personne n'attend se signale encore, comme avec `pg`", async () => {
    const signalees: unknown[] = [];
    const surRejet = (raison: unknown) => signalees.push(raison);
    process.on("unhandledRejection", surRejet);
    const client = await pool.connect();
    try {
      void client.query("SELECT 1/0");
      await client.query("SELECT 1");
      await new Promise((r) => setImmediate(r));
    } finally {
      client.release();
      process.off("unhandledRejection", surRejet);
    }
    assert.equal(signalees.length, 1, `rejets signalés : ${signalees.length}`);
    assert.equal((signalees[0] as { code?: string }).code, "22012");
  });

  await essai("la forme à rappel, celle de `pool.query`, rend sa réponse", async () => {
    const { rows } = await pool.query("SELECT 4 AS n");
    assert.equal(rows[0].n, 4);
    const client = await pool.connect();
    try {
      const n = await new Promise<number>((rendre, refuser) =>
        client.query("SELECT 5 AS n", (err: Error | null, res: pg.QueryResult) => (err ? refuser(err) : rendre(res.rows[0].n)))
      );
      assert.equal(n, 5);
    } finally {
      client.release();
    }
  });

  await essai("ce qui se pose sur `pg` après la naissance d'une connexion (une mesure, un espion) voit encore ses requêtes", async () => {
    const vues = await compterLesAllers(() =>
      withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => tx.execute(sql`SELECT 'vue' AS v`))
    );
    assert.ok(vues.some((q) => q.includes("'vue'")), `requêtes vues : ${vues.length}`);
  });

  await essai("chaque pool que l'application ouvre pose la file sur ses connexions", async () => {
    const pools = execFileSync("git", ["grep", "-l", "-E", "new (pg\\.)?Pool\\(", "--", "src"], { encoding: "utf8" })
      .split("\n")
      .filter(Boolean);
    assert.ok(pools.length > 0, "aucun pool trouvé dans src/ : la recherche ne mesure rien");
    const sansFile = pools.filter((f) => !/\.on\("connect", uneRequeteALaFois\)/.test(readFileSync(f, "utf8")));
    assert.deepEqual(sansFile, [], `pools sans la file : ${sansFile.join(", ")}`);
  });

  await essai("`pg` n'a rien eu à mettre en file : aucun avertissement de requête lancée sur une connexion occupée", async () => {
    assert.deepEqual(avertissements, []);
  });

  await fermerPool();
  console.log(echecs === 0 ? "\n✅ Une requête à la fois — 0 échec(s)." : `\n❌ Une requête à la fois — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await fermerPool().catch(() => undefined);
  process.exit(1);
});
