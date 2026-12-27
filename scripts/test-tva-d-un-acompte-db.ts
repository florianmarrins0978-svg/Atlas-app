import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { nettoyerBase } from "./_test-db";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, piecesDuReleve, releveTvaCollectee, terminerChantier } from "../src/server/repositories/factures";
import { tvaDeLaPeriode } from "../src/server/tva-courante";
import {
  acomptesSansTvaFigee,
  corrigerAcompteDuChantier,
  majReglementRecu,
  noterAcompteDuChantier,
  noterPaiement,
  poserReglementRecu,
  reglerExigibilite,
  remettrePaiement,
  retirerPaiement,
} from "../src/server/repositories/paiements-facture";
import { arreterLeDossier, composerLeDossier } from "../src/server/dossier-comptable";
import { lireLesCorrections } from "../src/server/repositories/ecritures-correctives";
import { fautesDeFormat, le, lireFec, solde } from "./_simulation-du-dossier";
import type { Ctx } from "../src/server/repositories/context";

// Les pièces comme les pages les lisent : le relevé de `tvaDeLaPeriode`, puis
// ses pièces, sans seconde lecture.
async function lesPieces(c: Parameters<typeof tvaDeLaPeriode>[0], debut: string, fin: string) {
  const { releve } = await tvaDeLaPeriode(c, { debut, fin });
  return { releve, pieces: await piecesDuReleve(c, releve) };
}

/**
 * LA TVA D'UN ACOMPTE, AU MOIS OÙ IL EST REÇU — sa décision du 20 décembre
 * 2026 (« Elle doit rentrer au relevé de tva et son justificatif c'est
 * l'acompte »), son « Oui ça me va » et son « 1 » du 22 décembre (le FEC par
 * le 4191, question 12 à son comptable). Migration 0255.
 *
 * Par les portes du patron, sous `atlas_app`, donc sous la RLS : « Noter un
 * acompte » sur le chantier, sa correction, « Créer la facture », l'émission,
 * « Il m'a payé », Ma TVA, la page par taux, le dossier du comptable et son
 * FEC, l'arrêt, puis le retrait après l'arrêt. Exemples « Atelier Démo ».
 */

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  assert.ok(r.ok, `refusé : ${JSON.stringify(r)}`);
  return r as Extract<T, { ok: true }>;
}

async function lire<T extends Record<string, unknown>>(ctx: Ctx, requete: string, valeurs: unknown[] = []): Promise<T[]> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
    const { rows } = await c.query<T>(requete, valeurs);
    await c.query("COMMIT");
    return rows;
  } finally {
    c.release();
  }
}

/** Un devis parti : 1 000 € HT à 10 % et 500 € HT à 20 %, soit 1 700 € TTC. */
async function devisParti(ctx: Ctx, nom: string) {
  const client = await clientsRepo.creerClient(ctx, { nom, civilite: "entreprise", telephone: "0698765432" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Extension de l'atelier", adresseChantier: "8 rue des Lilas, 49000 Angers", clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Maçonnerie", "1000.00", { quantite: "1", prixUnitaire: "1000.00", unite: "forfait", tauxTva: "10.00" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Menuiserie", "500.00", { quantite: "1", prixUnitaire: "500.00", unite: "forfait", tauxTva: "20.00" });
  const d = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, d.id);
  const foi = await devisRepo.devisQuiFaitFoi(ctx, chantier.id);
  assert.ok(foi, "le devis n'est pas parti : le montage ne mesure rien");
  assert.equal(foi.totalTtc, "1700.00", "le devis n'a pas le total attendu");
  return { chantierId: chantier.id, numero: foi.numeroCommercial };
}

async function tvaFigee(ctx: Ctx, chantierId: string) {
  return lire<{ montant: string; tva: { devis: string; client: string | null; parts: { taux: string; ht: string; tva: string }[] } | null }>(
    ctx,
    "SELECT montant::text, tva_de_l_acompte AS tva FROM paiements_facture WHERE chantier_id = $1 ORDER BY date_paiement, created_at",
    [chantierId]
  );
}

async function main() {
  await nettoyerBase();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Atelier Démo" },
    { email: `tva-acompte-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };
  await reglerExigibilite(ctx, "encaissements");

  console.log("\n=== L'acompte noté sur le chantier ===\n");
  const a = await devisParti(ctx, "SARL Bâtir Ouest");

  await essai("noté le 3 novembre, il fige sa TVA sur le devis, taux par taux", async () => {
    ok(await noterAcompteDuChantier(ctx, a.chantierId, { date: "2026-11-03", montant: "850,00", moyen: "cheque" }));
    const [l] = await tvaFigee(ctx, a.chantierId);
    assert.ok(l?.tva, "aucune TVA figée : la note n'a rien écrit");
    assert.equal(l.tva.client, "SARL Bâtir Ouest");
    assert.deepEqual(l.tva.parts, [
      { taux: "20.00", ht: "250.00", tva: "50.00" },
      { taux: "10.00", ht: "500.00", tva: "50.00" },
    ]);
  });

  await essai("Ma TVA de novembre le compte, sous le numéro du devis, sans facture à ouvrir", async () => {
    const r = await releveTvaCollectee(ctx, "2026-11-01", "2026-11-30");
    assert.equal(r.lignes.length, 1);
    const [l] = r.lignes;
    assert.equal(l!.motif, "acompte");
    assert.equal(l!.factureId, null);
    assert.equal(l!.totalTva, "100.00");
    assert.equal(l!.totalTtc, "850.00");
    assert.match(l!.numeroCommercial, new RegExp(a.numero));
    assert.equal(r.totalTva, "100.00");
    // La page par taux le répartit sur ce qu'il a figé, en une pièce à son
    // devis, qui ne s'ouvre pas sur une facture.
    const parTaux = await lesPieces(ctx, "2026-11-01", "2026-11-30");
    assert.equal(parTaux.pieces.length, 1);
    assert.equal(parTaux.pieces[0]!.ttcDeLaFacture, null);
    assert.deepEqual(parTaux.pieces[0]!.parts.map((p) => [p.taux, p.tva]).sort(), [["10.00", "50.00"], ["20.00", "50.00"]]);
  });

  await essai("corrigé avant tout arrêt, sa TVA se refige sur le nouveau montant", async () => {
    const [id] = await lire<{ id: string }>(ctx, "SELECT id::text FROM paiements_facture WHERE chantier_id = $1", [a.chantierId]);
    ok(await corrigerAcompteDuChantier(ctx, id!.id, { montant: "425" }));
    const [l] = await tvaFigee(ctx, a.chantierId);
    assert.deepEqual(l!.tva!.parts, [
      { taux: "20.00", ht: "125.00", tva: "25.00" },
      { taux: "10.00", ht: "250.00", tva: "25.00" },
    ]);
    ok(await corrigerAcompteDuChantier(ctx, id!.id, { montant: "850" }));
  });

  await essai("sans devis parti, rien ne se fige, et Ma TVA le dit", async () => {
    const sansDevis = await chantiersRepo.creerChantier(ctx, { nom: "Dépannage", adresseChantier: "8 rue des Lilas, 49000 Angers" });
    ok(await noterAcompteDuChantier(ctx, sansDevis.id, { date: "2026-11-05", montant: "200", moyen: "especes" }));
    const [l] = await tvaFigee(ctx, sansDevis.id);
    assert.equal(l!.tva, null, "une TVA devinée sans devis");
    assert.equal(await acomptesSansTvaFigee(ctx), 1);
    const r = await releveTvaCollectee(ctx, "2026-11-01", "2026-11-30");
    assert.equal(r.lignes.length, 1, "l'acompte sans devis est entré au relevé");
  });

  // Un second chantier, son acompte de novembre resté sans facture.
  const b = await devisParti(ctx, "SAS Toits de Loire");
  await essai("un second acompte de novembre, sans facture", async () => {
    ok(await noterAcompteDuChantier(ctx, b.chantierId, { date: "2026-11-20", montant: "170", moyen: "virement" }));
  });

  // Trouvé par la revue du 22 décembre 2026 : un acompte noté avant la
  // migration 0255 n'a rien de figé, mais son chantier a son devis ; il ne
  // manque pas de devis, la phrase ne doit pas le compter.
  const ancien = await devisParti(ctx, "EURL Charpentes du Layon");
  await essai("un acompte d'avant la migration, sur un chantier qui a son devis, n'est pas « sans devis »", async () => {
    ok(await noterAcompteDuChantier(ctx, ancien.chantierId, { date: "2026-11-25", montant: "100", moyen: "cheque" }));
    await lire(ctx, "UPDATE paiements_facture SET tva_de_l_acompte = NULL WHERE chantier_id = $1 RETURNING id", [ancien.chantierId]);
    assert.equal((await tvaFigee(ctx, ancien.chantierId))[0]!.tva, null);
    assert.equal(await acomptesSansTvaFigee(ctx), 1, "l'acompte d'avant la migration est compté sans devis");
  });

  console.log("\n=== La facture le reprend ===\n");
  let factureId = "";
  await essai("la facture émise en décembre ne recompte pas sa TVA : novembre ne bouge pas", async () => {
    const f = await emettreFacture(ctx, (await terminerChantier(ctx, a.chantierId, le("2026-12-02"))).id, le("2026-12-02"));
    assert.ok(f?.id, "la facture n'est pas émise");
    factureId = f.id as string;
    const nov = await releveTvaCollectee(ctx, "2026-11-01", "2026-11-30");
    // 100 € de l'acompte de 850 €, 20 € de celui de 170 €.
    assert.equal(nov.totalTva, "120.00");
    assert.ok(nov.lignes.every((l) => l.motif === "acompte"));
    const dec = await releveTvaCollectee(ctx, "2026-12-01", "2026-12-31");
    assert.equal(dec.lignes.length, 0, "l'émission a déclaré quelque chose aux encaissements");
    // Ce qui attend le paiement : la TVA de la facture, moins celle de l'acompte.
    assert.equal(dec.enAttente.tva, "100.00");
  });

  await essai("le solde payé en décembre porte la TVA qui reste, au centime", async () => {
    const r = await noterPaiement(ctx, factureId, { date: "2026-12-10", montant: "850", moyen: "virement" });
    assert.ok(r.ok, JSON.stringify(r));
    const dec = await releveTvaCollectee(ctx, "2026-12-01", "2026-12-31");
    assert.equal(dec.totalTva, "100.00");
    assert.equal(dec.lignes[0]!.motif, "paiement");
  });

  await essai("aux débits, l'acompte reste en novembre et l'émission ne déclare que le reste", async () => {
    await reglerExigibilite(ctx, "debits");
    const nov = await releveTvaCollectee(ctx, "2026-11-01", "2026-11-30");
    assert.equal(nov.totalTva, "120.00");
    const dec = await releveTvaCollectee(ctx, "2026-12-01", "2026-12-31");
    assert.equal(dec.totalTva, "100.00");
    assert.equal(dec.lignes.find((l) => l.motif === "emission")?.totalTtc, "850.00");
    await reglerExigibilite(ctx, "encaissements");
  });

  console.log("\n=== Le dossier du comptable ===\n");
  await essai("novembre écrit l'acompte au 4191 et sa TVA au 44571, sans facture", async () => {
    const r = await composerLeDossier(ctx, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-01") });
    assert.ok(r.ok, JSON.stringify(r));
    const fec = lireFec(r.dossier.fec);
    assert.deepEqual(fautesDeFormat(r.dossier.fec, "2026-11-01", "2026-11-30"), []);
    // 850 € par chèque (750 HT, 100 TVA), 170 € par virement (150 HT, 20 TVA).
    assert.equal(solde(fec, "4191"), -900);
    assert.equal(solde(fec, "44571"), -120);
    assert.equal(solde(fec, "5112"), 850);
    assert.deepEqual(r.dossier.desequilibrees, []);
  });

  await essai("novembre arrêté, l'acompte sans facture ne se corrige plus en place", async () => {
    const arret = await arreterLeDossier(ctx, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-01") });
    assert.ok(arret.ok, JSON.stringify(arret));
    const [p] = await lire<{ id: string }>(ctx, "SELECT id::text FROM paiements_facture WHERE chantier_id = $1", [b.chantierId]);
    assert.deepEqual(await corrigerAcompteDuChantier(ctx, p!.id, { montant: "100" }), {
      ok: false,
      raison: "Cet acompte est dans un dossier arrêté : retirez-le, puis notez-le de nouveau.",
    });
  });

  await essai("décembre reprend l'acompte du 4191 au 411 : sur les deux mois, le 4191 et le 411 reviennent à zéro, la TVA due une fois", async () => {
    const r = await composerLeDossier(ctx, { du: "2026-12-01", au: "2026-12-31", maintenant: le("2027-01-02") });
    assert.ok(r.ok, JSON.stringify(r));
    const fec = lireFec(r.dossier.fec);
    assert.deepEqual(fautesDeFormat(r.dossier.fec, "2026-12-01", "2026-12-31"), []);
    assert.deepEqual(r.dossier.desequilibrees, []);
    assert.equal(solde(fec, "4191"), 750, "la facture ne reprend pas l'acompte");
    assert.equal(solde(fec, "411"), 0);
    assert.equal(solde(fec, "44574"), 0);
    // Décembre : 200 € de TVA facturés, moins 100 € déjà dus en novembre.
    assert.equal(solde(fec, "44571"), -100);
  });

  await essai("retiré de la facture après l'arrêt de novembre, l'acompte que décembre n'a pas encore repris sort du 4191", async () => {
    const [p] = await lire<{ id: string }>(ctx, "SELECT id::text FROM paiements_facture WHERE facture_id = $1 AND tva_de_l_acompte IS NOT NULL", [factureId]);
    assert.ok(p, "l'acompte n'est plus sur la facture");
    await retirerPaiement(ctx, p.id);
    const [c] = await lire<{ tva: string; acompte_ht: string | null; facture_numero: string }>(
      ctx,
      "SELECT tva::text, acompte_ht::text, facture_numero FROM ecritures_correctives WHERE reglement_id = $1",
      [p.id]
    );
    assert.ok(c, "aucune annulation notée");
    // La facture de décembre n'est pas arrêtée : elle ne le reprend plus, il sort du 4191.
    assert.equal(c.acompte_ht, "750.00");
    assert.equal(c.tva, "100.00");
    // Sa pièce est son devis, et la base le dit sans se fier au numéro : le
    // registre du PDF ne lui cherche pas de facture (trouvé à la fusion avec le
    // lot des annulations sur le PDF, qui tombait là).
    const lue = (await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, lireLesCorrections)).find((x) => x.reglementId === p.id);
    assert.equal(lue?.surSonDevis, true);
    const r = await composerLeDossier(ctx, { du: "2026-12-01", au: "2026-12-31", maintenant: le("2027-01-02") });
    assert.ok(r.ok, JSON.stringify(r));
    const fec = lireFec(r.dossier.fec);
    assert.deepEqual(r.dossier.desequilibrees, []);
    assert.equal(solde(fec, "4191"), 750, "le 4191 de novembre n'est pas soldé");
    // Le solde de 850 € rend 100 € dus ; l'acompte annulé rend les siens.
    assert.equal(solde(fec, "44571"), 0, "la TVA de l'acompte n'est pas rendue");
  });

  // Trouvé par la revue du 22 décembre 2026 : les autres portes qui écrivent
  // la TVA figée n'étaient jouées par aucune suite. Une seconde entreprise,
  // pour ne rien déplacer des totaux ci-dessus.
  console.log("\n=== Sur une facture en brouillon, puis retiré et remis ===\n");
  const autre = await entreprisesRepo.creerEntreprise(
    { nom: "Atelier Démo" },
    { email: `tva-acompte-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  const ctx2: Ctx = { utilisateurId: autre.utilisateurId, entrepriseId: autre.entreprise.id };
  await reglerExigibilite(ctx2, "encaissements");
  const c = await devisParti(ctx2, "EI Menuiserie du Val");
  const brouillon = await terminerChantier(ctx2, c.chantierId, le("2026-11-02"));
  const tvaSur = async (factureId: string) =>
    lire<{ id: string; tva: { devis: string; parts: { tva: string }[] } | null }>(ctx2, "SELECT id::text, tva_de_l_acompte AS tva FROM paiements_facture WHERE facture_id = $1", [factureId]);
  const tvaDe = (t: { parts: { tva: string }[] } | null) => (t?.parts ?? []).reduce((x, p) => x + Number(p.tva), 0).toFixed(2);
  let acompteId = "";

  await essai("posé sur la facture en brouillon, l'acompte fige sa TVA sur le devis", async () => {
    const r = await poserReglementRecu(ctx2, brouillon.id, { date: "2026-11-03", montant: "340", moyen: "cheque", numero: null });
    assert.ok(r.ok, JSON.stringify(r));
    const [l] = await tvaSur(brouillon.id);
    assert.ok(l?.tva, "aucune TVA figée sur le brouillon");
    assert.equal(l.tva.devis, c.numero);
    assert.equal(tvaDe(l.tva), "40.00");
    acompteId = l.id;
  });

  await essai("corrigé sur le brouillon avant l'arrêt, il se refige", async () => {
    assert.ok((await majReglementRecu(ctx2, acompteId, { montant: "170" })).ok);
    assert.equal(tvaDe((await tvaSur(brouillon.id))[0]!.tva), "20.00");
  });

  await essai("rangé par novembre arrêté, il ne se corrige plus sur le brouillon", async () => {
    const arret = await arreterLeDossier(ctx2, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-01") });
    assert.ok(arret.ok, JSON.stringify(arret));
    assert.deepEqual(await majReglementRecu(ctx2, acompteId, { montant: "100" }), {
      ok: false,
      raison: "Cet acompte est dans un dossier arrêté : retirez-le, puis notez-le de nouveau.",
    });
  });

  await essai("retiré de la facture émise puis remis, il retrouve la TVA de son jour", async () => {
    await emettreFacture(ctx2, brouillon.id, le("2026-12-02"));
    const avant = (await tvaSur(brouillon.id))[0]!.tva;
    await retirerPaiement(ctx2, acompteId);
    const [rr] = await lire<{ id: string; tva: unknown }>(ctx2, "SELECT id::text, tva_de_l_acompte AS tva FROM reglements_retires WHERE facture_id = $1", [brouillon.id]);
    assert.ok(rr, "le retrait n'a rien gardé");
    assert.deepEqual(rr.tva, avant, "le retrait perd la TVA figée");
    const remis = await remettrePaiement(ctx2, rr.id);
    assert.ok(remis.ok, JSON.stringify(remis));
    assert.deepEqual((await tvaSur(brouillon.id))[0]!.tva, avant, "remis, il n'a plus la TVA de son jour");
  });

  await pool.end();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} La TVA d'un acompte, en base — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
