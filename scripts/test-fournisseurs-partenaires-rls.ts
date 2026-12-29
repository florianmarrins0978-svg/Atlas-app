import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import {
  ajouterDevisRecu,
  ajouterPrixAchat,
  creerSociete,
  enregistrerDemande,
  getDevisRecu,
  getSociete,
  lireMarges,
  poserTotauxDuDevisRecu,
  prixDeLaSociete,
  remplacerPrixAchat,
  listerSocietes,
  prixAchatCandidats,
  prixDesFournisseursPourLePlan,
  reglerContactSociete,
  reglerMarge,
  reglerMargeSociete,
  retirerDevisRecu,
  retirerPrixAchat,
} from "../src/server/repositories/fournisseurs-partenaires";
import { exporterEntreprise } from "../src/server/repositories/export-entreprise";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

// **Ses fournisseurs et ses partenaires, éprouvés SOUS LE RÔLE APPLICATIF**
// (migration 0132). Ce qu'il paie chez Aqua Plus et la marge qu'il y met sont
// ses secrets de métier : une autre entreprise qui les lirait connaîtrait ses
// prix. Les suites navigateur traversent la RLS (`CLAUDE.md` §5) : seule une
// suite base, sous `atlas_app`, voit ce risque.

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

type Ctx = { utilisateurId: string; entrepriseId: string };

async function contexte(suffixe: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Paysage ${suffixe}` },
    { email: `achats-${suffixe}-${Date.now()}@t.test` }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

async function main() {
  await nettoyerBase();
  const A = await contexte("A");
  const B = await contexte("B");

  const aqua = await creerSociete(A, "fournisseur", "Aqua Plus");
  const devis = await ajouterDevisRecu(A, aqua.id, {
    nom: "Haie Durand",
    fichierCle: `entreprises/${A.entrepriseId}/devis-recus/d.pdf`,
    fichierNom: "devis.pdf",
    nature: "pdf",
    genre: "devis",
  });
  const prix = await ajouterPrixAchat(A, aqua.id, {
    nom: "Sac de ciment",
    reference: "CIM35",
    unite: "sac",
    prixHt: "8.00",
    tauxTva: null,
    source: "Tapé le 19/10/2026",
    devisRecuId: devis.id,
  });
  await enregistrerDemande(A, aqua.id, {
    titre: "Plan d'arrosage Durand",
    origine: "arrosage",
    lignes: [{ designation: "Turbine 3504", reference: "RA3504", quantite: "9" }],
  });
  await reglerMarge(A, "materiel", "1.30");

  await test("le patron relit sa société, son prix, son devis et sa demande", async () => {
    const [s] = await listerSocietes(A, "fournisseur");
    assert.equal(s.nom, "Aqua Plus");
    assert.equal(s.prix[0].prixHt, "8.00");
    assert.equal(s.prix[0].reference, "CIM35");
    assert.equal(s.devis[0].nom, "Haie Durand");
    assert.equal(s.demandes[0].lignes[0].reference, "RA3504");
    assert.deepEqual(await listerSocietes(A, "partenaire"), []);
  });

  await test("ses marges se relisent, et la seconde n'efface pas la première", async () => {
    await reglerMarge(A, "mainOeuvre", "1.20");
    assert.deepEqual(await lireMarges(A), { materiel: "1.30", mainOeuvre: "1.20" });
  });

  await test("une autre entreprise ne voit ni ses sociétés, ni ses prix, ni ses devis, ni ses marges", async () => {
    assert.deepEqual(await listerSocietes(B, "fournisseur"), []);
    assert.equal(await getSociete(B, aqua.id), undefined);
    assert.equal(await getDevisRecu(B, devis.id), undefined);
    assert.deepEqual(await prixAchatCandidats(B), []);
    assert.deepEqual(await lireMarges(B), { materiel: null, mainOeuvre: null });
  });

  await test("une autre entreprise ne peut ni changer sa marge, ni retirer son prix", async () => {
    assert.equal(await reglerMargeSociete(B, aqua.id, "2.00"), undefined);
    assert.equal(await retirerPrixAchat(B, prix.id), false);
    assert.equal((await getSociete(A, aqua.id))?.marge, null, "la marge a été touchée depuis l'autre entreprise");
  });

  await test("une autre entreprise ne peut pas ranger un prix sous SA société", async () => {
    await assert.rejects(
      ajouterPrixAchat(B, aqua.id, { nom: "Volé", unite: "pièce", prixHt: "1.00", tauxTva: null, source: "x" }),
      "la clé étrangère seule laisserait passer la société d'une autre entreprise"
    );
  });

  await test("la base refuse une marge au-dessus de × 3, même si l'écran l'oubliait", async () => {
    await assert.rejects(reglerMargeSociete(A, aqua.id, "20.00"));
    await assert.rejects(reglerMarge(A, "materiel", "4.00"));
    assert.equal((await reglerMargeSociete(A, aqua.id, "1.50"))?.marge, "1.50");
  });

  await test("son adresse et son message se gardent chez lui, et nulle part ailleurs", async () => {
    assert.equal(await reglerContactSociete(B, aqua.id, { email: "vol@exemple.fr" }), undefined);
    const s = await reglerContactSociete(A, aqua.id, { email: "commande@aquaplus.fr", debutMail: "Bonjour Julien,", finMail: "Merci, Florian" });
    assert.deepEqual([s?.email, s?.debutMail, s?.finMail], ["commande@aquaplus.fr", "Bonjour Julien,", "Merci, Florian"]);
    // Un champ absent ne bouge pas : changer la fin garde l'adresse.
    assert.equal((await reglerContactSociete(A, aqua.id, { finMail: "Merci." }))?.email, "commande@aquaplus.fr");
    await assert.rejects(reglerContactSociete(A, aqua.id, { email: "pas une adresse" }), "la base laisse passer une adresse avec des espaces");
  });

  await test("le plan d'arrosage reçoit son adresse et son message, jamais ceux d'une autre entreprise", async () => {
    const [f] = (await prixDesFournisseursPourLePlan(A)).fournisseurs;
    assert.deepEqual([f.nom, f.email, f.debut, f.fin], ["Aqua Plus", "commande@aquaplus.fr", "Bonjour Julien,", "Merci."]);
    assert.deepEqual(await prixDesFournisseursPourLePlan(B), { fournisseurs: [], achats: [] });
  });

  await test("ses prix sortent pour le devis dicté, avec la marge propre de la société", async () => {
    const [c] = await prixAchatCandidats(A);
    assert.equal(c.nom, "Sac de ciment");
    assert.equal(c.societeNom, "Aqua Plus");
    assert.equal(c.rubrique, "fournisseur");
    assert.equal(c.margePropre, "1.50");
    assert.match(c.releveLe, /^\d{2}\/\d{2}\/\d{4}$/);
  });

  await test("un prix retiré ne sert plus au devis", async () => {
    assert.equal(await retirerPrixAchat(A, prix.id), true);
    assert.deepEqual(await prixAchatCandidats(A), []);
  });

  // ── Les factures reçues, migration 0139 ────────────────────────────────────
  const facture = await ajouterDevisRecu(A, aqua.id, {
    nom: "Point P octobre",
    fichierCle: `entreprises/${A.entrepriseId}/devis-recus/f.xlsx`,
    fichierNom: "facture.xlsx",
    nature: "tableur",
    genre: "facture",
  });

  await test("une facture se range à part des devis, et garde ses totaux", async () => {
    await poserTotauxDuDevisRecu(A, facture.id, { totalHt: "486.22", totalTtc: "583.46" }, null);
    const [s] = await listerSocietes(A, "fournisseur");
    const f = s.devis.find((d) => d.id === facture.id);
    assert.deepEqual([f?.genre, f?.nature, f?.totalHt, f?.totalTtc], ["facture", "tableur", "486.22", "583.46"]);
    assert.equal(s.devis.find((d) => d.id === devis.id)?.genre, "devis", "un devis d'avant 0139 n'est plus un devis");
  });

  await test("une autre entreprise ne peut ni voir sa facture, ni en changer les totaux", async () => {
    assert.equal(await getDevisRecu(B, facture.id), undefined);
    await poserTotauxDuDevisRecu(B, facture.id, { totalHt: "0.00", totalTtc: "0.00" }, null);
    assert.equal((await getDevisRecu(A, facture.id))?.totalTtc, "583.46", "les totaux ont été touchés depuis l'autre entreprise");
  });

  await test("une facture remplace le prix qu'elle corrige, et garde l'ancien", async () => {
    const sable = await ajouterPrixAchat(A, aqua.id, { nom: "Sable 0/4", reference: "SAB04", unite: "sac", prixHt: "38.50", tauxTva: null, source: "Tapé" });
    const nouveau = await remplacerPrixAchat(A, sable.id, { nom: "Sable 0/4", reference: "SAB04", unite: "sac", prixHt: "41.20", tauxTva: null, source: "Lu sur la facture", devisRecuId: facture.id });
    assert.deepEqual([nouveau?.prixHt, nouveau?.prixAvant, nouveau?.societeId], ["41.20", "38.50", aqua.id]);
    const restants = (await prixDeLaSociete(A, aqua.id)).filter((p) => p.reference === "SAB04");
    assert.deepEqual(restants.map((p) => p.prixHt), ["41.20"], "l'ancien prix est resté à côté du nouveau");
    // Un prix inchangé n'affiche rien de barré.
    const meme = await remplacerPrixAchat(A, nouveau!.id, { nom: "Sable 0/4", reference: "SAB04", unite: "sac", prixHt: "41.20", tauxTva: null, source: "Lu sur la facture" });
    assert.equal(meme?.prixAvant, null);
    await retirerPrixAchat(A, meme!.id);
  });

  await test("une autre entreprise ne peut pas remplacer son prix", async () => {
    const ciment = await ajouterPrixAchat(A, aqua.id, { nom: "Ciment", unite: "sac", prixHt: "9.85", tauxTva: null, source: "Tapé" });
    assert.equal(await remplacerPrixAchat(B, ciment.id, { nom: "Ciment", unite: "sac", prixHt: "0.01", tauxTva: null, source: "x" }), undefined);
    assert.equal((await prixDeLaSociete(A, aqua.id)).find((p) => p.id === ciment.id)?.prixHt, "9.85", "le prix a été remplacé depuis l'autre entreprise");
    assert.deepEqual(await prixDeLaSociete(B, aqua.id), []);
    await retirerPrixAchat(A, ciment.id);
  });

  await test("la base refuse une nature ou un genre inconnus", async () => {
    await assert.rejects(ajouterDevisRecu(A, aqua.id, { nom: "x", fichierCle: "k.zip", fichierNom: null, nature: "zip" as "pdf", genre: "devis" }));
    await assert.rejects(ajouterDevisRecu(A, aqua.id, { nom: "x", fichierCle: "k.pdf", fichierNom: null, nature: "pdf", genre: "avoir" as "devis" }));
  });

  // Sa demande du 26 décembre 2026 : deux photos d'essai restaient sous sa
  // fiche, sans geste pour les enlever.
  const etiquette = await ajouterDevisRecu(A, aqua.id, {
    nom: "Devis du 26/12/2026",
    fichierCle: `entreprises/${A.entrepriseId}/devis-recus/e.jpg`,
    fichierNom: null,
    nature: "photo",
    genre: "devis",
  });
  // Sa remarque du 27 décembre 2026 : « les devis supprimés n'enlèvent pas les
  // lignes de prix ajoutées ». L'étiquette remplace un prix lu sur un devis
  // plus ancien et un prix tapé, et pose un prix neuf qu'une seconde ligne du
  // même document corrige. Un prix tapé après elle remplace le sien : il reste,
  // et son prix barré n'est plus celui de l'étiquette.
  const moreau = await ajouterDevisRecu(A, aqua.id, {
    nom: "Plantations Moreau",
    fichierCle: `entreprises/${A.entrepriseId}/devis-recus/m.pdf`,
    fichierNom: "moreau.pdf",
    nature: "pdf",
    genre: "devis",
  });
  const photiniaMoreau = await ajouterPrixAchat(A, aqua.id, { nom: "Photinia C10L", unite: "pièce", prixHt: "12.00", tauxTva: null, source: "Lu sur le devis « Plantations Moreau »", devisRecuId: moreau.id });
  const terreauTape = await ajouterPrixAchat(A, aqua.id, { nom: "Terreau 70 L", unite: "sac", prixHt: "9.40", tauxTva: null, source: "Tapé le 14/11/2026" });
  const photiniaLu = await remplacerPrixAchat(A, photiniaMoreau.id, { nom: "Photinia C10L", unite: "pièce", prixHt: "14.00", tauxTva: null, source: "Lu sur le devis", devisRecuId: etiquette.id });
  const terreauLu = await remplacerPrixAchat(A, terreauTape.id, { nom: "Terreau 70 L", unite: "sac", prixHt: "9.90", tauxTva: null, source: "Lu sur le devis", devisRecuId: etiquette.id });
  const elaeagnus = await ajouterPrixAchat(A, aqua.id, { nom: "Elaeagnus C5L", unite: "pièce", prixHt: "8.90", tauxTva: null, source: "Lu sur le devis", devisRecuId: etiquette.id });
  const elaeagnusCorrige = await remplacerPrixAchat(A, elaeagnus.id, { nom: "Elaeagnus C5L", unite: "pièce", prixHt: "9.10", tauxTva: null, source: "Lu sur le devis", devisRecuId: etiquette.id });
  const lavandeMoreau = await ajouterPrixAchat(A, aqua.id, { nom: "Lavande C2L", unite: "pièce", prixHt: "5.00", tauxTva: null, source: "Lu sur le devis « Plantations Moreau »", devisRecuId: moreau.id });
  const lavandeLue = await remplacerPrixAchat(A, lavandeMoreau.id, { nom: "Lavande C2L", unite: "pièce", prixHt: "5.50", tauxTva: null, source: "Lu sur le devis", devisRecuId: etiquette.id });
  const lavandeTapee = await remplacerPrixAchat(A, lavandeLue!.id, { nom: "Lavande C2L", unite: "pièce", prixHt: "6.00", tauxTva: null, source: "Tapé le 20/12/2026" });
  assert.equal(lavandeTapee!.prixAvant, "5.50");

  await test("une autre entreprise ne peut pas retirer son devis", async () => {
    assert.equal(await retirerDevisRecu(B, etiquette.id), false);
    assert.ok(await getDevisRecu(A, etiquette.id), "le devis a été retiré depuis l'autre entreprise");
  });

  await test("un devis retiré quitte sa fiche, une seule fois, avec ses prix ; ceux qu'il avait remplacés reviennent", async () => {
    assert.equal(await retirerDevisRecu(A, etiquette.id), true);
    assert.equal(await getDevisRecu(A, etiquette.id), undefined);
    const [s] = await listerSocietes(A, "fournisseur");
    assert.ok(!s.devis.some((d) => d.id === etiquette.id), "le devis retiré est encore sur sa fiche");
    assert.equal(await retirerDevisRecu(A, etiquette.id), false, "un devis déjà retiré se retire deux fois");
    const restent = new Set((await prixDeLaSociete(A, aqua.id)).map((p) => p.id));
    for (const [nom, p] of [["photinia lu", photiniaLu], ["terreau lu", terreauLu], ["elaeagnus corrigé", elaeagnusCorrige]] as const) {
      assert.ok(!restent.has(p!.id), `le prix « ${nom} » du devis retiré reste en place`);
    }
    assert.ok(restent.has(photiniaMoreau.id), "le prix du devis Moreau, que l'étiquette avait remplacé, n'est pas revenu");
    assert.ok(restent.has(terreauTape.id), "le prix tapé, que l'étiquette avait remplacé, n'est pas revenu");
    assert.ok(!restent.has(elaeagnus.id), "la première lecture du même devis est revenue");
    const prix = await prixDeLaSociete(A, aqua.id);
    const lavandes = prix.filter((p) => p.nom === "Lavande C2L").map((p) => [p.id, p.prixHt, p.prixAvant]);
    assert.deepEqual(lavandes, [[lavandeTapee!.id, "6.00", "5.00"]], "le prix tapé après le devis retiré a bougé, ou garde son montant barré");
    await retirerPrixAchat(A, photiniaMoreau.id);
    await retirerPrixAchat(A, terreauTape.id);
    await retirerPrixAchat(A, lavandeTapee!.id);
  });

  await test("une facture ne se retire pas par ce geste : ses totaux ont pu entrer dans Ma TVA", async () => {
    assert.equal(await retirerDevisRecu(A, facture.id), false);
    assert.ok(await getDevisRecu(A, facture.id), "la facture a été retirée");
  });

  await test("tout part dans la sauvegarde, le devis sous « Devis reçus », la facture sous « Factures reçues »", async () => {
    const e = await exporterEntreprise(A);
    assert.equal(e.tables.societes_achat?.length, 1);
    assert.equal(e.tables.devis_recus?.length, 4, "un devis retiré reste dans la sauvegarde, avec son fichier");
    assert.equal(e.tables.prix_achat?.length, 14, "un prix retiré reste dans la sauvegarde");
    assert.equal(e.tables.demandes_envoyees?.length, 1);
    assert.equal(e.tables.marges_achat?.length, 1);
    assert.ok(e.fichiers.some((f) => f.storageKey.endsWith("/devis-recus/d.pdf") && f.chemin.startsWith("fichiers/Devis reçus/")));
    assert.ok(e.fichiers.some((f) => f.storageKey.endsWith("/devis-recus/f.xlsx") && f.chemin.startsWith("fichiers/Factures reçues/")));
    assert.ok(
      e.fichiers.some((f) => f.storageKey.endsWith("/devis-recus/e.jpg") && f.chemin.startsWith("fichiers/Devis reçus/")),
      "la photo du devis retiré manque à la sauvegarde"
    );
    const eB = await exporterEntreprise(B);
    assert.equal(eB.tables.societes_achat?.length, 0, "la société de A est dans l'export de B");
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  await fermerLimiteur();
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
