import assert from "node:assert";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { TRAVAIL_MAX, TRAVAUX_ILLISIBLES, TRAVAUX_MAX } from "../src/lib/taches-du-devis";
import { poserLesMoitiesAction, deplanifierChantierAction, relancerLeDevisExpireAction } from "../src/app/planning/actions";
import { creerEnvoi, dernierEnvoi } from "../src/server/repositories/envois-devis";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { chantiers as tableChantiers } from "../src/server/db/schema";
import { eq } from "drizzle-orm";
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
    const r = await poserLesMoitiesAction(chantier.id, "2026-11-05", ["matin"], []);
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
    const premier = await poserLesMoitiesAction(haie.id, "2026-12-15", ["matin", "apres_midi"], []);
    assert.ok(premier.succes, premier.succes ? "" : premier.erreur);
    assert.equal(premier.succes && premier.etat.creneaux.length, 2);
    const second = await poserLesMoitiesAction(haie.id, "2026-12-23", ["matin", "apres_midi"], []);
    assert.ok(second.succes, second.succes ? "" : second.erreur);
    assert.deepEqual(
      second.succes && second.etat.creneaux.map((c) => c.jour),
      ["2026-12-15", "2026-12-15", "2026-12-23", "2026-12-23"]
    );
    const relu = await chantiersRepo.getChantier(ctx, haie.id);
    assert.equal(relu?.datePlanifiee, "2026-12-15");
    assert.equal(relu?.dureeDemiJournees, 4);
    const encore = await poserLesMoitiesAction(haie.id, "2026-12-15", ["matin"], []);
    assert.equal(encore.succes, false);
  });

  // ─── LES TRAVAUX D'UN CHANTIER QUI ATTEND — sa réponse du 26 décembre 2026 ─
  // *« Je veux qu'il l'ait aussi, au cas où il a besoin de rajouter un
  // travail. »* Les travaux écrits dans « Ajouter » partent avec la pose, par
  // l'action que l'écran appelle, ou rien ne part.

  /** Ce que la base porte, relu sous la RLS : ses travaux, et ses demi-journées. */
  async function etat(chantierId: string) {
    const feuille = await devisRepo.tachesDuChantier(ctx, chantierId);
    const relu = await chantiersRepo.getChantier(ctx, chantierId);
    const creneaux = await chantiersRepo.creneauxDunChantier(ctx, chantierId);
    return { taches: feuille.taches, duDevis: feuille.duDevis, jour: relu ? relu.datePlanifiee : null, poses: creneaux.length };
  }

  async function chezMmeLefevre(travaux: string[]) {
    const client = await clientsRepo.creerClient(ctx, { nom: "Mme Lefèvre" });
    return chantiersRepo.creerChantier(ctx, {
      nom: "Chez Mme Lefèvre",
      clientId: client.id,
      dureeDemiJournees: 2,
      travauxALaMain: travaux,
    });
  }

  await test("un chantier qui attend part avec ses travaux, derrière ceux de sa fiche", async () => {
    const c = await chezMmeLefevre(["Tonte"]);
    const r = await poserLesMoitiesAction(c.id, "2027-01-12", ["matin"], ["  Taille de la haie ", "Ramassage"]);
    assert.ok(r.succes, r.succes ? "" : r.erreur);
    assert.deepEqual(await etat(c.id), {
      taches: ["Tonte", "Taille de la haie", "Ramassage"],
      duDevis: 0,
      jour: "2027-01-12",
      poses: 1,
    });
  });

  await test("sans travaux, la pose ne touche pas à sa liste", async () => {
    const c = await chezMmeLefevre(["Tonte"]);
    const r = await poserLesMoitiesAction(c.id, "2027-01-13", ["matin", "apres_midi"], []);
    assert.ok(r.succes, r.succes ? "" : r.erreur);
    assert.deepEqual((await etat(c.id)).taches, ["Tonte"]);
  });

  // **Sa règle du 26 décembre 2026** : *« dans tous les cas, que l'on puisse
  // ajouter un travail […] mais en aucun cas que ça ne rajoute un travail sur
  // le devis »*. « Tonte », écrit avant le devis, reste remplacé par lui (son
  // choix 1 du 7 octobre) : il ne revient pas.
  await test("sa liste venue d'un devis parti : ses travaux partent à côté du devis, et le devis ne bouge pas", async () => {
    const c = await chezMmeLefevre(["Tonte"]);
    await prixRepo.ajouterLignePrix(ctx, c.id, "Élagage de deux tilleuls", "400.00");
    const brouillon = await devisRepo.getOuCreerDevisBrouillon(ctx, c.id);
    await devisRepo.envoyerDevis(ctx, brouillon.id);
    const lignesAvant = await devisRepo.getLignesDevis(ctx, brouillon.id);
    const r = await poserLesMoitiesAction(c.id, "2027-01-14", ["matin"], ["Ramassage"]);
    assert.ok(r.succes, r.succes ? "" : r.erreur);
    assert.deepEqual(r.succes && r.travaux, { taches: ["Élagage de deux tilleuls", "Ramassage"], duDevis: 1 });
    assert.deepEqual(await etat(c.id), {
      taches: ["Élagage de deux tilleuls", "Ramassage"],
      duDevis: 1,
      jour: "2027-01-14",
      poses: 1,
    });
    assert.deepEqual(await devisRepo.getLignesDevis(ctx, brouillon.id), lignesAvant, "les lignes du devis envoyé ont bougé");
    assert.equal((await devisRepo.getDevisPourChantier(ctx, c.id))?.statut, "envoye");
  });

  await test("un travail refusé ne pose rien, et n'écrit rien", async () => {
    const c = await chezMmeLefevre(["Tonte"]);
    const r = await poserLesMoitiesAction(c.id, "2027-01-15", ["matin"], ["Désherbage", "x".repeat(TRAVAIL_MAX + 1)]);
    assert.equal(r.succes, false);
    assert.equal(!r.succes && r.erreur, `Un travail tient en ${TRAVAIL_MAX} caractères.`);
    assert.deepEqual(await etat(c.id), { taches: ["Tonte"], duDevis: 0, jour: null, poses: 0 });
  });

  await test("une liste qui n'en est pas une ne s'écrit pas lettre à lettre", async () => {
    // **Ce qui arrive du navigateur se relit** : une page faussée peut envoyer
    // une chaîne, ou un nombre, à la place de la liste des travaux.
    const c = await chezMmeLefevre(["Tonte"]);
    for (const faux of ["Désherbage", ["Désherbage", 3], { 0: "Désherbage" }, null]) {
      const r = await poserLesMoitiesAction(c.id, "2027-01-15", ["matin"], faux as unknown as string[]);
      assert.equal(r.succes, false, `la liste ${JSON.stringify(faux)} a posé`);
      assert.equal(!r.succes && r.erreur, TRAVAUX_ILLISIBLES);
    }
    assert.deepEqual(await etat(c.id), { taches: ["Tonte"], duDevis: 0, jour: null, poses: 0 });
  });

  await test("le plafond compte ceux que sa fiche porte déjà", async () => {
    const dejaLa = Array.from({ length: TRAVAUX_MAX - 1 }, (_, i) => `Travail ${i + 1}`);
    const c = await chezMmeLefevre(dejaLa);
    const r = await poserLesMoitiesAction(c.id, "2027-01-18", ["matin"], ["Le centième", "Le cent unième"]);
    assert.equal(r.succes, false);
    assert.equal(!r.succes && r.erreur, `Cette fiche porte déjà ${TRAVAUX_MAX} travaux.`);
    assert.deepEqual(await etat(c.id), { taches: dejaLa, duDevis: 0, jour: null, poses: 0 });
  });

  // ─── LA RELANCE D'UN DEVIS EXPIRÉ — sa règle du 26 décembre 2026 ─────────
  // Un travail écrit sur la feuille finit sur sa fiche, jamais sur le devis. La
  // relance ENVOIE un lien neuf avant de poser, hors de la transaction de la
  // pose : un travail que la pose refusera ne doit pas faire partir le devis.
  async function devisExpire(enPlus: string[]) {
    const client = await clientsRepo.creerClient(ctx, { nom: "M. Garnier", email: "garnier@test.local" });
    await clientsRepo.mettreAJourClient(ctx, client.id, { canalCommunication: "email" });
    const c = await chantiersRepo.creerChantier(ctx, { nom: "Élagage chez M. Garnier", clientId: client.id, dureeDemiJournees: 2 });
    await prixRepo.ajouterLignePrix(ctx, c.id, "Élagage du tilleul", "450.00");
    const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, c.id);
    // Envoyé en mars : son lien est mort depuis longtemps.
    const envoi = await creerEnvoi(
      ctx,
      { chantierId: c.id, devisId: devis.id, canal: "email", datesProposees: ["2026-03-24"], contenuDevis: "Élagage" },
      new Date("2026-03-03T09:00:00Z")
    );
    await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.update(tableChantiers).set({ travauxEnPlus: enPlus }).where(eq(tableChantiers.id, c.id))
    );
    return { chantierId: c.id, envoiId: envoi.id };
  }

  await test("relance : la fiche pleine refuse le travail AVANT d'envoyer, et rien ne part", async () => {
    // Une ligne de devis et 98 travaux en plus : 99 sur la fiche.
    const enPlus = Array.from({ length: TRAVAUX_MAX - 2 }, (_, i) => `En plus ${i + 1}`);
    const g = await devisExpire(enPlus);
    const r = await relancerLeDevisExpireAction(g.chantierId, "2027-01-19", { maniere: "lien" }, ["Le centième", "Le cent unième"]);
    assert.equal(r.succes, false);
    assert.equal(!r.succes && r.erreur, `Cette fiche porte déjà ${TRAVAUX_MAX} travaux.`);
    assert.equal((await dernierEnvoi(ctx, g.chantierId))?.id, g.envoiId, "un lien neuf est parti pour un jour qui ne se pose pas");
    assert.deepEqual(await etat(g.chantierId), { taches: ["Élagage du tilleul", ...enPlus], duDevis: 1, jour: null, poses: 0 });
  });

  await test("relance : un travail trop long ne renvoie pas le devis", async () => {
    const g = await devisExpire([]);
    const r = await relancerLeDevisExpireAction(g.chantierId, "2027-01-19", { maniere: "lien" }, ["x".repeat(TRAVAIL_MAX + 1)]);
    assert.equal(r.succes, false);
    assert.equal(!r.succes && r.erreur, `Un travail tient en ${TRAVAIL_MAX} caractères.`);
    assert.equal((await dernierEnvoi(ctx, g.chantierId))?.id, g.envoiId, "le devis est reparti malgré le refus");
    assert.deepEqual(await etat(g.chantierId), { taches: ["Élagage du tilleul"], duDevis: 1, jour: null, poses: 0 });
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
