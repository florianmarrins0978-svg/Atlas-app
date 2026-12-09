import assert from "node:assert";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import { poserLesMoitiesAction, deplanifierChantierAction } from "../src/app/planning/actions";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

async function main() {
  await nettoyerBase();

  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Entreprise Planning Action" },
    { email: "planning-action@test.local", nom: "Test" }
  );
  const ctx = { entrepriseId: entreprise.id, utilisateurId };
  process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Chantier action planning" });

  await test("poserLesMoitiesAction persiste la date", async () => {
    const r = await poserLesMoitiesAction(chantier.id, "2026-11-05", ["matin"]);
    assert.ok(r.succes, r.succes ? "" : r.erreur);
    const relu = await chantiersRepo.getChantier(ctx, chantier.id);
    assert.equal(relu?.datePlanifiee, "2026-11-05");
    // Sans durée connue, ce sont les cases qui la disent.
    assert.equal(relu?.dureeDemiJournees, 1);
  });

  // **JOUR PAR JOUR, À LA SUITE OU NON** — sa version du 8 décembre 2026 : le
  // 15, puis le 23. La durée ne rétrécit pas, et un jour déjà posé se refuse.
  await test("un chantier de deux jours se pose un jour, puis un autre, et garde sa durée", async () => {
    const haie = await chantiersRepo.creerChantier(ctx, { nom: "Taille de haie", dureeDemiJournees: 4 });
    const premier = await poserLesMoitiesAction(haie.id, "2026-12-15", ["matin", "apres_midi"]);
    assert.ok(premier.succes, premier.succes ? "" : premier.erreur);
    assert.equal(premier.succes && premier.etat.creneaux.length, 2);
    const second = await poserLesMoitiesAction(haie.id, "2026-12-23", ["matin", "apres_midi"]);
    assert.ok(second.succes, second.succes ? "" : second.erreur);
    assert.deepEqual(
      second.succes && second.etat.creneaux.map((c) => c.jour),
      ["2026-12-15", "2026-12-15", "2026-12-23", "2026-12-23"]
    );
    const relu = await chantiersRepo.getChantier(ctx, haie.id);
    assert.equal(relu?.datePlanifiee, "2026-12-15");
    assert.equal(relu?.dureeDemiJournees, 4);
    const encore = await poserLesMoitiesAction(haie.id, "2026-12-15", ["matin"]);
    assert.equal(encore.succes, false);
  });

  await test("deplanifierChantierAction retire la date", async () => {
    await deplanifierChantierAction(chantier.id);
    const relu = await chantiersRepo.getChantier(ctx, chantier.id);
    assert.equal(relu?.datePlanifiee, null);
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  // Le limiteur de débit ouvre une connexion Redis dès qu'une action protégée
  // est traversée. Sans cette fermeture, le processus ne rend jamais la main —
  // tests tous verts, batterie arrêtée pour toujours (8 août 2026).
  await pool.end();
  await fermerLimiteur();
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
