import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as prestationsRepo from "../src/server/repositories/prestations";
import * as tarifsRepo from "../src/server/repositories/tarifs";
import { ajouterMateriel } from "../src/server/repositories/materiel";
import { ajouterPrixAchat, creerSociete, prixDesFournisseursPourLePlan, reglerMarge } from "../src/server/repositories/fournisseurs-partenaires";
import { preparerPropositionPrix } from "../src/server/chiffrage/proposition-prix";
import { appliquerPropositionPrix } from "../src/server/chiffrage/appliquer-proposition";
import { listerLignesPrix } from "../src/server/repositories/lignes-prix";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

// **Le devis dicté prend ses prix dans « Fournisseurs et partenaires »**, dans
// SON ordre (« le A », 19 octobre 2026) : son prix de vente, puis achat ×
// marge, puis à chiffrer. Sous `atlas_app`, avec ses chiffres : le sac de
// ciment acheté 8 €, sa marge × 1,30, vendu 12 € quand il a un tarif.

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

async function entreprise(n: string) {
  const { entreprise: e, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Achats ${n}` },
    { email: `devis-achat-${n}-${Date.now()}@t.test` }
  );
  return { entrepriseId: e.id, utilisateurId };
}

async function main() {
  await nettoyerBase();

  await test("sans aucun prix, les 3 sacs de ciment partent quand même, « à chiffrer », jamais à zéro", async () => {
    const A = await entreprise("hier");
    const c = await chantiersRepo.creerChantier(A, { nom: "Chantier" });
    await ajouterMateriel(A, c.id, "3 sacs de ciment");
    const p = await preparerPropositionPrix(A, c.id);
    assert.equal(p?.prixPropose, null, "aucun prix proposé, et surtout pas 0 €");
    assert.deepEqual(
      p?.lignes.map((l) => [l.libelle, l.montant, l.quantite]),
      [["3 sacs de ciment", null, "3"]]
    );
  });

  await test("sans matériel ni prix d'achat, le devis reste celui d'hier", async () => {
    const A = await entreprise("vide");
    const c = await chantiersRepo.creerChantier(A, { nom: "Chantier vide" });
    const p = await preparerPropositionPrix(A, c.id);
    assert.equal(p?.origine, "aucun");
    assert.deepEqual(p?.lignes, []);
  });

  const A = await entreprise("A");
  const pointP = await creerSociete(A, "fournisseur", "Point P");
  await ajouterPrixAchat(A, pointP.id, { nom: "Sac de ciment", unite: "sac", prixHt: "8.00", tauxTva: null, source: "Tapé le 12/10/2026", releveLe: "2026-10-12" });

  await test("3 sacs de ciment dictés, sans marge : la ligne sort à chiffrer, jamais à zéro", async () => {
    const c = await chantiersRepo.creerChantier(A, { nom: "Sans marge" });
    await ajouterMateriel(A, c.id, "3 sacs de ciment");
    const p = await preparerPropositionPrix(A, c.id);
    assert.equal(p?.prixPropose, null);
  });

  await reglerMarge(A, "materiel", "1.30");

  await test("3 sacs de ciment : 8 € × 3 × 1,30 = 31,20 €, et la source le dit", async () => {
    const c = await chantiersRepo.creerChantier(A, { nom: "Avec marge" });
    await ajouterMateriel(A, c.id, "3 sacs de ciment");
    const p = await preparerPropositionPrix(A, c.id);
    assert.equal(p?.origine, "achat");
    assert.equal(p?.prixPropose, "31.20");
    const l = p!.lignes.find((x) => x.libelle === "3 sacs de ciment");
    assert.equal(l?.montant, "31.20");
    assert.equal(l?.prixUnitaire, "10.40");
    assert.equal(l?.quantite, "3");
    assert.ok(
      p!.explication.calcul.some((x) => x.detail.includes("Acheté 24,00 € chez Point P le 12/10/2026, plus 30 %, votre marge sur le matériel.")),
      "la source du prix n'est pas écrite"
    );
  });

  await test("la ligne dictée garde le fournisseur qui l'a chiffrée, pour lui seul (planche 2 du 19 novembre 2026)", async () => {
    const c = await chantiersRepo.creerChantier(A, { nom: "Avec mention" });
    await ajouterMateriel(A, c.id, "3 sacs de ciment");
    const r = await appliquerPropositionPrix(A, c.id);
    assert.equal(r.succes, true, JSON.stringify(r));
    const lignes = await listerLignesPrix(A, c.id);
    const l = lignes.find((x) => x.libelle === "3 sacs de ciment");
    assert.ok(l, "la ligne n'est pas écrite : rien n'a été vérifié");
    assert.equal(l.montant, "31.20");
    assert.equal(l.achatRetenu?.replace(/\s/g, " "), "Point P, 8,00 € HT le sac");
  });

  await test("son prix de vente passe TOUJOURS avant : 3 × 12 € = 36 €", async () => {
    await tarifsRepo.creerTarif(A, { intitule: "Sac de ciment", prix: "12.00", unite: "sac" });
    const c = await chantiersRepo.creerChantier(A, { nom: "Avec tarif" });
    await ajouterMateriel(A, c.id, "3 sacs de ciment");
    const p = await preparerPropositionPrix(A, c.id);
    const l = p!.lignes.find((x) => x.libelle === "3 sacs de ciment");
    assert.equal(l?.montant, "36.00");
  });

  await test("un travail à chiffrer prend le prix de main d'œuvre d'un partenaire × sa marge", async () => {
    const pilou = await creerSociete(A, "partenaire", "Pilou");
    await ajouterPrixAchat(A, pilou.id, { nom: "Pose de clôture", unite: "m", prixHt: "10.00", tauxTva: null, source: "Tapé" });
    await reglerMarge(A, "mainOeuvre", "1.20");
    const c = await chantiersRepo.creerChantier(A, { nom: "Clôture" });
    await prestationsRepo.ajouterPrestation(A, c.id, "Pose de clôture");
    const p = await preparerPropositionPrix(A, c.id);
    const l = p!.lignes.find((x) => /clôture/i.test(x.libelle));
    assert.equal(l?.montant, "12.00");
  });

  // Sa demande du 28 décembre 2026 : *« il faut prendre le prix TTC, l'appli
  // prend le prix HT »*. En franchise, il ne récupère pas la TVA : ce qu'il
  // paie est le TTC. Sa réponse « La A » : une TVA inconnue laisse la ligne à
  // chiffrer, jamais un HT qui sous-chiffrerait.
  await test("en franchise, 3 sacs de ciment à 8 € HT, TVA 20 % : 9,60 € TTC × 3 × 1,30 = 37,44 €, et la source dit TTC", async () => {
    const F = await entreprise("franchise");
    await entreprisesRepo.mettreAJourEntreprise(F, { regimeTva: "franchise" });
    await reglerMarge(F, "materiel", "1.30");
    const negoce = await creerSociete(F, "fournisseur", "Négoce du Val");
    await ajouterPrixAchat(F, negoce.id, { nom: "Sac de ciment", unite: "sac", prixHt: "8.00", tauxTva: "20.00", source: "Lu sur le devis", releveLe: "2026-12-28" });
    const c = await chantiersRepo.creerChantier(F, { nom: "En franchise" });
    await ajouterMateriel(F, c.id, "3 sacs de ciment");
    const p = await preparerPropositionPrix(F, c.id);
    const l = p!.lignes.find((x) => x.libelle === "3 sacs de ciment");
    assert.equal(l?.montant, "37.44");
    assert.ok(
      p!.explication.calcul.some((x) => x.detail.replace(/\s/g, " ").includes("Acheté 28,80 € TTC chez Négoce du Val le 28/12/2026, plus 30 %, votre marge sur le matériel.")),
      `la source ne dit pas le TTC : ${JSON.stringify(p!.explication.calcul)}`
    );
    const r = await appliquerPropositionPrix(F, c.id);
    assert.equal(r.succes, true, JSON.stringify(r));
    const ecrite = (await listerLignesPrix(F, c.id)).find((x) => x.libelle === "3 sacs de ciment");
    assert.equal(ecrite?.montant, "37.44");
    assert.equal(ecrite?.achatRetenu?.replace(/\s/g, " "), "Négoce du Val, 9,60 € TTC le sac");
  });

  await test("en franchise, un prix dont la TVA est à donner laisse la ligne à chiffrer ; sans TVA, son prix tel quel", async () => {
    const F = await entreprise("franchise-a-donner");
    await entreprisesRepo.mettreAJourEntreprise(F, { regimeTva: "franchise" });
    await reglerMarge(F, "materiel", "1.30");
    const ferme = await creerSociete(F, "fournisseur", "Ferme Lucas");
    await ajouterPrixAchat(F, ferme.id, { nom: "Sac de ciment", unite: "sac", prixHt: "8.00", tauxTva: null, source: "Tapé" });
    const c = await chantiersRepo.creerChantier(F, { nom: "TVA à donner" });
    await ajouterMateriel(F, c.id, "3 sacs de ciment");
    const p = await preparerPropositionPrix(F, c.id);
    assert.equal(p!.lignes.find((x) => x.libelle === "3 sacs de ciment")?.montant, null, "un prix sans TVA connue a chiffré la ligne");
    await ajouterPrixAchat(F, ferme.id, { nom: "Bûches", unite: "m³", prixHt: "70.00", tauxTva: "0.00", source: "Tapé" });
    const c2 = await chantiersRepo.creerChantier(F, { nom: "Sans TVA" });
    await ajouterMateriel(F, c2.id, "2 m³ de bûches");
    const p2 = await preparerPropositionPrix(F, c2.id);
    assert.equal(p2!.lignes.find((x) => /bûches/i.test(x.libelle))?.montant, "182.00", JSON.stringify(p2!.lignes));
  });

  // Le plan d'arrosage lit les mêmes prix, par sa propre lecture : en franchise,
  // son total est ce qu'il paiera (sa demande du 28 décembre 2026).
  await test("le plan d'arrosage reçoit ce que chaque pièce lui coûte : TTC en franchise, hors taxes sinon, rien sans TVA", async () => {
    const F = await entreprise("plan-en-franchise");
    await entreprisesRepo.mettreAJourEntreprise(F, { regimeTva: "franchise" });
    const aqua = await creerSociete(F, "fournisseur", "Aqua Plus");
    await ajouterPrixAchat(F, aqua.id, { nom: "Turbine 3504", reference: "RA3504", unite: "pièce", prixHt: "12.40", tauxTva: "20.00", source: "Tapé" });
    await ajouterPrixAchat(F, aqua.id, { nom: "PEHD Ø25", unite: "m", prixHt: "0.80", tauxTva: null, source: "Tapé" });
    const couts = async () =>
      Object.fromEntries((await prixDesFournisseursPourLePlan(F)).achats.map((a) => [a.nom, a.cout]));
    assert.deepEqual(await couts(), { "Turbine 3504": { montant: "14.88", taxe: "TTC" }, "PEHD Ø25": null });
    await entreprisesRepo.mettreAJourEntreprise(F, { regimeTva: "assujettie" });
    assert.deepEqual(await couts(), { "Turbine 3504": { montant: "12.40", taxe: "HT" }, "PEHD Ø25": { montant: "0.80", taxe: "HT" } });
  });

  await test("les prix d'achat d'une autre entreprise ne chiffrent jamais ses devis", async () => {
    const B = await entreprise("B");
    await reglerMarge(B, "materiel", "1.30");
    const c = await chantiersRepo.creerChantier(B, { nom: "Chez B" });
    await ajouterMateriel(B, c.id, "3 sacs de ciment");
    const p = await preparerPropositionPrix(B, c.id);
    assert.equal(p?.prixPropose, null);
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
