import assert from "node:assert/strict";
import {
  detailDeLaLigneLue,
  ecarteesEnMots,
  lignesDuTableau,
  lireReponseDevisFournisseur,
  prixAProposer,
  rapprocherDuPrix,
  societeReconnue,
  sourceDeLaFactureLue,
  reunirLesPages,
  recuEnMots,
  sourceDuDevisLu,
  type DevisLu,
  typeDuFichierRecu,
} from "../src/lib/devis-fournisseur-lu";
import { tvaDuPrixEnMots, tvaQuiDemeure } from "../src/lib/prix-achat";
import { lireTableau } from "../src/lib/import-tarifs";
import { enEuros } from "../src/lib/euros";

// La relecture d'un devis reçu (`src/lib/devis-fournisseur-lu.ts`) : rien ne se
// devine, une ligne sans prix lisible n'est pas proposée.

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}\n   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

test("les lignes lues, leur unité, et la remise de la ligne déduite", () => {
  const lu = lireReponseDevisFournisseur(
    'Voici : {"lignes":[{"designation":"Turbine 3504","reference":"RA3504","quantite":"9","unite":"U","prix_unitaire_ht":"12,40","remise_pourcent":"10"},' +
      '{"designation":"Sac de ciment 35 kg","reference":null,"quantite":"3","unite":"sac","prix_unitaire_ht":"8.00","remise_pourcent":null}]}',
    "fournisseur"
  );
  assert.deepEqual(lu, {
    emetteur: null,
    lignes: [
      { designation: "Turbine 3504", reference: "RA3504", quantite: "9", unite: "pièce", prixHt: "11.16", tauxTva: null },
      { designation: "Sac de ciment 35 kg", reference: null, quantite: "3", unite: "sac", prixHt: "8.00", tauxTva: null },
    ],
    ecartees: 0,
    totalHt: null,
    totalTtc: null,
    estUneEtiquette: false,
  });
});

test("une ligne sans prix ou sans désignation est écartée, jamais complétée", () => {
  const lu = lireReponseDevisFournisseur(
    '{"lignes":[{"designation":"Coude","prix_unitaire_ht":null},{"designation":null,"prix_unitaire_ht":"3"},{"designation":"Té","prix_unitaire_ht":"abc"}]}',
    "fournisseur"
  );
  assert.deepEqual(lu, { emetteur: null, lignes: [], ecartees: 3, totalHt: null, totalTtc: null, estUneEtiquette: false });
});

test("un devis lu « ml » garde ml, « m » garde m (sa demande du 20 novembre 2026)", () => {
  const lu = lireReponseDevisFournisseur(
    '{"lignes":[{"designation":"Bordure acier","unite":"ml","prix_unitaire_ht":"7,50"},{"designation":"Tube","unite":"m","prix_unitaire_ht":"0,80"}]}',
    "fournisseur"
  );
  assert.deepEqual(lu?.lignes.map((l) => l.unite), ["ml", "m"]);
});

test("une unité qui n'est pas de la rubrique prend la première de la rubrique", () => {
  const lu = lireReponseDevisFournisseur('{"lignes":[{"designation":"Pose","unite":"sac","prix_unitaire_ht":"40"}]}', "partenaire");
  assert.equal(lu?.lignes[0].unite, "heure");
});

test("une réponse illisible ne rend rien", () => {
  assert.equal(lireReponseDevisFournisseur("pas de JSON", "fournisseur"), null);
  assert.equal(lireReponseDevisFournisseur("{pas: du json}", "fournisseur"), null);
  assert.equal(lireReponseDevisFournisseur('{"autre":1}', "fournisseur"), null);
});

test("la source d'un prix lu nomme le devis et sa date", () => {
  assert.equal(sourceDuDevisLu("Haie Durand", "2026-10-12"), "Lu sur le devis « Haie Durand » du 12/10/2026");
});

// ── Les factures, 23 octobre 2026 ──────────────────────────────────────────

test("les totaux imprimés d'une facture se lisent, et jamais ne se calculent", () => {
  const lu = lireReponseDevisFournisseur('{"lignes":[{"designation":"Sable","prix_unitaire_ht":"41,20"}],"total_ht":"486,22 €","total_ttc":"583,46"}', "fournisseur");
  assert.deepEqual([lu?.totalHt, lu?.totalTtc], ["486.22", "583.46"]);
  const sans = lireReponseDevisFournisseur('{"lignes":[{"designation":"Sable","prix_unitaire_ht":"41,20"}],"total_ttc":"illisible"}', "fournisseur");
  assert.deepEqual([sans?.totalHt, sans?.totalTtc], [null, null]);
});

test("un fichier Excel ou CSV donne ses lignes par la règle des tarifs", () => {
  const lu = lignesDuTableau(
    lireTableau([
      ["Désignation", "Unité", "Prix HT"],
      ["Ciment CEM II 35 kg", "sac", "9,85"],
      ["Gravier 6/10", "palette", "52,00"],
      ["TOTAL", "", ""],
    ]),
    "fournisseur"
  );
  assert.deepEqual(lu.lignes, [
    { designation: "Ciment CEM II 35 kg", reference: null, quantite: null, unite: "sac", prixHt: "9.85", tauxTva: null },
    { designation: "Gravier 6/10", reference: null, quantite: null, unite: "palette", prixHt: "52.00", tauxTva: null },
  ]);
  assert.equal(lu.ecartees, 1, "la ligne de total, sans montant, est écartée et comptée");
  assert.deepEqual([lu.totalHt, lu.totalTtc], [null, null], "un tableur n'a pas de total qu'on sache désigner");
});

const connus = [
  { id: "1", nom: "Sable 0/4 lavé", reference: "SAB04", unite: "sac", prixHt: "38.50", tauxTva: "20.00" },
  { id: "2", nom: "Bordure P1 grise", reference: null, unite: "pièce", prixHt: "4.20", tauxTva: null },
  { id: "3", nom: "Gravier", reference: null, unite: "palette", prixHt: "50.00", tauxTva: null },
];

test("une ligne de facture retrouve son prix par la référence d'abord", () => {
  const r = rapprocherDuPrix({ designation: "Sable lavé 0-4 (autre libellé)", reference: "sab 04", unite: "sac", prixHt: "41.20" }, connus);
  assert.equal(r.etat === "nouveau" ? null : r.ancien.id, "1");
  assert.equal(r.etat, "plus cher");
  assert.equal(detailDeLaLigneLue("SAB04", r, "fournisseur"), "réf. SAB04, plus cher");
});

test("sans référence, le même nom sans accents ni casse, dans la même unité", () => {
  const r = rapprocherDuPrix({ designation: "BORDURE p1 GRISE", reference: null, unite: "pièce", prixHt: "4.20" }, connus);
  assert.equal(r.etat, "inchange");
  assert.equal(detailDeLaLigneLue(null, r, "fournisseur"), "Prix inchangé");
  const moins = rapprocherDuPrix({ designation: "Gravier", reference: null, unite: "palette", prixHt: "48" }, connus);
  assert.equal(moins.etat, "moins cher");
});

// Sa question du 28 décembre 2026 : la TVA que l'appui écrira se lit avant lui,
// sur la feuille du devis lu (`tvaQuiDemeure`, la règle de `quiRemplace`).
test("la feuille du devis lu dit la TVA qu'il écrira : celle du devis, sinon celle du prix qu'il remplace", () => {
  const tvaLue = (ligne: { designation: string; reference: string | null; unite: string; prixHt: string; tauxTva: string | null }) => {
    const r = rapprocherDuPrix(ligne, connus);
    return tvaDuPrixEnMots({ prixHt: ligne.prixHt, prixTtc: null, tauxTva: tvaQuiDemeure(ligne.tauxTva, r.etat === "nouveau" ? null : r.ancien.tauxTva) });
  };
  assert.equal(tvaLue({ designation: "Sable", reference: "SAB04", unite: "sac", prixHt: "41.20", tauxTva: null }), `${enEuros("49.44")} TTC`);
  assert.equal(tvaLue({ designation: "Sable", reference: "SAB04", unite: "sac", prixHt: "41.20", tauxTva: "5.50" }), `${enEuros("43.47")} TTC`);
  assert.equal(tvaLue({ designation: "Gravier", reference: null, unite: "palette", prixHt: "48", tauxTva: null }), "TVA à donner");
  assert.equal(tvaLue({ designation: "Terreau", reference: null, unite: "sac", prixHt: "9", tauxTva: null }), "TVA à donner");
});

test("un sac et une palette du même produit sont deux prix", () => {
  const r = rapprocherDuPrix({ designation: "Gravier", reference: null, unite: "sac", prixHt: "6.00" }, connus);
  assert.equal(r.etat, "nouveau");
  assert.equal(detailDeLaLigneLue(null, r, "fournisseur"), "Nouvelle fourniture");
  assert.equal(detailDeLaLigneLue(null, r, "partenaire"), "Nouvelle prestation");
});

test("la source d'un prix lu sur une facture nomme la facture et sa date", () => {
  assert.equal(sourceDeLaFactureLue("Point P octobre", "2026-10-23"), "Lu sur la facture « Point P octobre » du 23/10/2026");
});

test("une date se dit une fois : un document qui porte sa date pour nom ne la redit pas", () => {
  // Un document déposé sans nom s'appelle « Devis du 27/12/2026 » : la ligne de
  // ses prix disait « Lu sur le devis « Devis du 27/12/2026 » du 27/12/2026 ».
  assert.equal(sourceDuDevisLu("Devis du 27/12/2026", "2026-12-27"), "Lu sur le devis « Devis du 27/12/2026 »");
  assert.equal(sourceDeLaFactureLue("Facture du 27/12/2026", "2026-12-27"), "Lu sur la facture « Facture du 27/12/2026 »");
  // Un autre jour dans le nom ne vaut pas le sien : la date reçue se dit.
  assert.equal(sourceDuDevisLu("Devis du 26/12/2026", "2026-12-27"), "Lu sur le devis « Devis du 26/12/2026 » du 27/12/2026");
  const recu = { nom: "Devis du 27/12/2026", recuLe: "27/12/2026", nature: "tableur" as const, fichierNom: "tarif.csv", totalTtc: null, totauxATaper: false };
  assert.equal(recuEnMots({ ...recu, genre: "devis" }), "tarif.csv");
  assert.equal(recuEnMots({ ...recu, nom: "Haie Durand", genre: "devis" }), "Reçu le 27/12/2026, tarif.csv");
  assert.equal(recuEnMots({ ...recu, nom: "Haie Durand", nature: "photo", genre: "devis" }), "Reçu le 27/12/2026, Photo");
  assert.equal(recuEnMots({ ...recu, nom: "Haie Durand", nature: "pdf", fichierNom: null, genre: "devis" }), "Reçu le 27/12/2026, PDF");
  const facture = { ...recu, nom: "Facture du 27/12/2026", genre: "facture" as const };
  assert.equal(recuEnMots({ ...facture, totalTtc: "120.00" }), `${enEuros("120.00")} TTC`);
  assert.equal(recuEnMots({ ...facture, totauxATaper: true }), "Totaux non lus.");
  assert.equal(recuEnMots({ ...facture, nom: "Point P", totalTtc: "120.00" }), `Reçue le 27/12/2026, ${enEuros("120.00")} TTC`);
  assert.equal(recuEnMots({ ...facture, nom: "Point P", totauxATaper: true }), "Reçue le 27/12/2026. Totaux non lus.");
  assert.equal(recuEnMots({ ...facture, nom: "Point P" }), "Reçue le 27/12/2026");
});

test("un tableur reçu se télécharge, une photo ou un PDF s'ouvrent, le reste ne se sert pas", () => {
  assert.deepEqual(typeDuFichierRecu("a/b.pdf"), { type: "application/pdf", joint: false });
  assert.deepEqual(typeDuFichierRecu("a/b.jpg"), { type: "image/jpeg", joint: false });
  assert.equal(typeDuFichierRecu("a/b.xlsx")?.joint, true);
  assert.equal(typeDuFichierRecu("a/b.csv")?.joint, true);
  assert.equal(typeDuFichierRecu("a/b.html"), null);
});

// ── Le fournisseur lu sur son devis (sa planche du 19 novembre 2026,
//    `appli/fournisseur-depuis-son-devis.html`) ──────────────────────────

test("le fournisseur se lit dans l'en-tête : nom, mail, téléphone, et rien de deviné", () => {
  const lu = lireReponseDevisFournisseur(
    '{"fournisseur":{"nom":"Pépinières du Val SARL","email":"contact@pepinieres-du-val.fr","telephone":"04 75 12 34 56"},' +
      '"lignes":[{"designation":"Terreau","unite":"sac","prix_unitaire_ht":"9,80"}]}',
    "fournisseur"
  );
  assert.deepEqual(lu?.emetteur, { nom: "Pépinières du Val SARL", email: "contact@pepinieres-du-val.fr", telephone: "04 75 12 34 56" });
  const sansMail = lireReponseDevisFournisseur(
    '{"fournisseur":{"nom":"Garnier","email":"pas un mail","telephone":"appelez-nous"},"lignes":[]}',
    "fournisseur"
  );
  assert.deepEqual(sansMail?.emetteur, { nom: "Garnier", email: null, telephone: null });
  const rien = lireReponseDevisFournisseur('{"lignes":[]}', "fournisseur");
  assert.equal(rien?.emetteur, null);
});

test("un fournisseur déjà là se reconnaît à son nom sans sa forme juridique, à son mail ou à son téléphone", () => {
  const siennes = [
    { id: "g", nom: "Matériaux Garnier", email: "commandes@materiaux-garnier.fr", telephone: null },
    { id: "m", nom: "Arrosage Martin", email: null, telephone: "04 75 98 76 54" },
  ];
  assert.equal(societeReconnue({ nom: "MATERIAUX GARNIER SAS", email: null, telephone: null }, siennes)?.id, "g");
  assert.equal(societeReconnue({ nom: "Garnier & Fils", email: "commandes@materiaux-garnier.fr", telephone: null }, siennes)?.id, "g");
  assert.equal(societeReconnue({ nom: null, email: null, telephone: "+33 4 75 98 76 54" }, siennes)?.id, "m");
  // Un nom voisin ne suffit pas : « Garnier » seul n'est pas « Matériaux Garnier ».
  assert.equal(societeReconnue({ nom: "Garnier", email: null, telephone: null }, siennes), null);
  assert.equal(societeReconnue(null, siennes), null);
});

// ── Les prix d'un devis lu, au centime près (16 décembre 2026) ─────────────
//
// Sa demande : *« simule plusieurs devis, voir si les prix s'ajoutent
// correctement »*. Trois défauts sont sortis de ces cas, tous dans la relecture
// d'une ligne : la remise calculée en virgule flottante, le prix à zéro accepté,
// et « € HT » qui faisait écarter un prix lisible.

test("une remise se déduit au centime le plus proche : 7 % sur 50,50 € font 46,97 €", () => {
  // 50,50 × 0,93 = 46,965. Calculée avec `1 - 7 / 100`, la remise valait
  // 0,92999…, et le prix tombait à 46,96 : un centime de moins que le devis.
  const lu = lireReponseDevisFournisseur(
    '{"lignes":[{"designation":"Dalle 50x50","prix_unitaire_ht":"50,50","remise_pourcent":"7"},' +
      '{"designation":"Sable 0/4","prix_unitaire_ht":"10,05","remise_pourcent":"10"},' +
      '{"designation":"Bâche","prix_unitaire_ht":"80","remise_pourcent":"12,5 %"}]}',
    "fournisseur"
  );
  assert.deepEqual(
    lu?.lignes.map((l) => [l.designation, l.prixHt]),
    [
      ["Dalle 50x50", "46.97"],
      ["Sable 0/4", "9.05"],
      ["Bâche", "70.00"],
    ]
  );
});

test("un prix lu à zéro n'entre pas dans ses prix : la ligne est écartée, et dite", () => {
  // Son devis du 16 décembre portait « Montant 0,00 » sur chaque ligne. Un
  // modèle qui recopierait ce montant à la place du prix ferait entrer un
  // Albizia à 0 € dans ses prix, et son devis dicté le vendrait à 0 €.
  const lu = lireReponseDevisFournisseur(
    '{"lignes":[{"designation":"Albizia julibrissin 14/16","prix_unitaire_ht":"0,00"},{"designation":"Livraison offerte","prix_unitaire_ht":"0"},' +
      '{"designation":"Albizia julibrissin 16/18","prix_unitaire_ht":"420,00"}]}',
    "fournisseur"
  );
  assert.deepEqual(
    lu?.lignes.map((l) => [l.designation, l.prixHt]),
    [["Albizia julibrissin 16/18", "420.00"]]
  );
  assert.equal(lu?.ecartees, 2);
});

test("un prix lu « 235,00 € HT » ou « 1 235,00 » se lit comme sur un tableur", () => {
  const lu = lireReponseDevisFournisseur(
    '{"lignes":[{"designation":"Albizia","prix_unitaire_ht":"235,00 € HT"},{"designation":"Chêne","prix_unitaire_ht":"1 235,00"},' +
      '{"designation":"Pin","prix_unitaire_ht":"12,345"}]}',
    "fournisseur"
  );
  assert.deepEqual(
    lu?.lignes.map((l) => l.prixHt),
    ["235.00", "1235.00", "12.35"]
  );
});

test("un devis en photo et le même en Excel donnent les mêmes prix", () => {
  // Deux lecteurs pour la même ligne de devis finissaient par diverger
  // (`CLAUDE.md` §3) : le tableur refusait 0 et lisait « € HT », l'IA non.
  const cellules = [
    ["Désignation", "Prix"],
    ["Albizia", "235,00 € HT"],
    ["Offert", "0"],
    ["Pin", "12,345"],
  ];
  const parTableur = lignesDuTableau(lireTableau(cellules), "fournisseur");
  const parIa = lireReponseDevisFournisseur(
    JSON.stringify({ lignes: cellules.slice(1).map(([designation, prix]) => ({ designation, prix_unitaire_ht: prix })) }),
    "fournisseur"
  );
  assert.deepEqual(
    parIa?.lignes.map((l) => [l.designation, l.prixHt]),
    parTableur.lignes.map((l) => [l.designation, l.prixHt])
  );
  assert.equal(parIa?.ecartees, parTableur.ecartees);
});

test("un devis de plusieurs pages se réunit : l'en-tête de la première, les totaux de la dernière", () => {
  const page = (o: Partial<DevisLu>): DevisLu => ({ emetteur: null, lignes: [], ecartees: 0, totalHt: null, totalTtc: null, estUneEtiquette: false, ...o });
  const ligne = (designation: string) => ({ designation, reference: null, quantite: null, unite: "pièce", prixHt: "1.00", tauxTva: null });
  const garnier = { nom: "Garnier", email: null, telephone: null };
  const r = reunirLesPages([
    page({ emetteur: garnier, lignes: [ligne("a")], totalHt: "100.00" }), // un report de bas de page
    page({ emetteur: { nom: "Garnier SAS", email: null, telephone: null }, lignes: [ligne("b")], ecartees: 2, totalHt: "300.00", totalTtc: "360.00" }),
    page({ ecartees: 1 }), // les conditions générales
  ]);
  assert.deepEqual(r, { emetteur: garnier, lignes: [ligne("a"), ligne("b")], ecartees: 3, totalHt: "300.00", totalTtc: "360.00", estUneEtiquette: false });
});

// Sa capture du 28 décembre 2026 : l'étiquette du photinia, importée depuis
// sa photothèque, lue comme un devis et gardée sous « Devis » avec « 1 ligne
// laissée de côté ». La lecture dit désormais qu'elle a vu une étiquette ; le
// dépôt la passe au lecteur d'étiquette (`test-gestes-des-prix-db.ts`).
test("une étiquette se dit étiquette, et seul un vrai « oui » du modèle le dit", () => {
  const photinia = { designation: "Photinia x fraseri 'Red Robin' C10L 080/100", reference: "3760187452319", prix_unitaire_ht: null };
  const lue = (o: Record<string, unknown>) => lireReponseDevisFournisseur(JSON.stringify({ lignes: [photinia], ...o }), "fournisseur");
  assert.equal(lue({ etiquette: true })?.estUneEtiquette, true, "l'étiquette n'est pas reconnue");
  // Une ligne de l'étiquette reste comptée comme avant : le plan d'arrosage,
  // qui lit par la même règle, dit toujours ce qu'il a laissé.
  assert.equal(lue({ etiquette: true })?.ecartees, 1);
  for (const autre of [{}, { etiquette: false }, { etiquette: "true" }, { etiquette: 1 }, { etiquette: null }]) {
    assert.equal(lue(autre)?.estUneEtiquette, false, `${JSON.stringify(autre)} fait d'un devis une étiquette`);
  }
  const page = (estUneEtiquette: boolean): DevisLu => ({ emetteur: null, lignes: [], ecartees: 1, totalHt: null, totalTtc: null, estUneEtiquette });
  assert.equal(reunirLesPages([page(true)]).estUneEtiquette, true);
  assert.equal(reunirLesPages([page(true), page(false)]).estUneEtiquette, false, "un devis dont une page ressemble à une étiquette ne se garderait pas");
  assert.equal(reunirLesPages([]).estUneEtiquette, false, "aucune page lue passe pour une étiquette");
  assert.equal(lignesDuTableau(lireTableau([["Désignation", "Prix"], ["Photinia", "24"]]), "fournisseur").estUneEtiquette, false);
});

// Sa capture du 26 décembre 2026 : l'étiquette d'un photinia, « PV Public
// TTC » pour seul prix, et une phrase qui ne disait pas pourquoi rien n'était
// pris. La réponse du modèle est celle qu'impose sa consigne (un prix TTC
// n'est jamais un prix hors taxes) ; la raison d'une lecture manquée passe
// telle quelle, au lieu d'être jetée.
test("rien à proposer se dit : la lecture manquée, la ligne sans prix hors taxes, le papier sans article", () => {
  const etiquette = lireReponseDevisFournisseur(
    JSON.stringify({ lignes: [{ designation: "Photinia x fraseri 'Red Robin' C10L 080/100", reference: "3760187452319", prix_unitaire_ht: null }] }),
    "fournisseur"
  );
  assert.ok(etiquette, "l'étiquette n'a pas été relue");
  assert.deepEqual(prixAProposer({ ok: true, devis: etiquette }), { propose: false, pourquoi: "1 ligne laissée de côté : sans nom ou sans prix hors taxes." });
  assert.deepEqual(prixAProposer({ ok: true, devis: { ...etiquette, ecartees: 3 } }), { propose: false, pourquoi: "3 lignes laissées de côté : sans nom ou sans prix hors taxes." });
  assert.deepEqual(prixAProposer({ ok: true, devis: { ...etiquette, ecartees: 0 } }), { propose: false, pourquoi: "Cause n’y a trouvé aucun article." });
  const credit = "Cause IA est en pause : le crédit OpenAI de Cause est épuisé.";
  assert.deepEqual(prixAProposer({ ok: false, raison: credit }), { propose: false, pourquoi: credit });
  const devis = lireReponseDevisFournisseur(JSON.stringify({ lignes: [{ designation: "Sable 0/4", unite: "sac", prix_unitaire_ht: "8,00" }] }), "fournisseur");
  assert.ok(devis);
  assert.deepEqual(prixAProposer({ ok: true, devis }), { propose: true, devis });
});

// La revue du 26 décembre 2026 : le même compte réunit les lignes sans nom, sans
// prix hors taxes, et sur un tableur les doublons. « Sans prix hors taxes »
// seul accusait à tort un doublon ; une seule règle pour la fiche et le plan.
test("les lignes laissées de côté se disent avec toutes leurs causes, le doublon seulement à côté d'une ligne prise", () => {
  assert.equal(ecarteesEnMots(0, 4), null);
  const tableur = lignesDuTableau(
    lireTableau([
      ["Désignation", "Prix HT"],
      ["Sable 0/4", "8,00"],
      ["Sable 0/4", "8,40"],
      ["", "3,00"],
      ["ABATTAGE", ""],
    ]),
    "fournisseur"
  );
  assert.equal(tableur.lignes.length, 1);
  assert.equal(tableur.ecartees, 3);
  assert.equal(ecarteesEnMots(tableur.ecartees, tableur.lignes.length), "3 lignes laissées de côté : sans nom, sans prix hors taxes ou en double.");
  assert.equal(ecarteesEnMots(1, 0), "1 ligne laissée de côté : sans nom ou sans prix hors taxes.");
});

// Sa question du 28 décembre 2026 : la TVA de chaque ligne est imprimée sur
// son devis (5,5 % sur les sapins, 20 % sur les bûches). Elle se lit avec la
// ligne ; un taux hors de ses taux, ou absent, ne se garde pas (`tauxDAchat`).
test("le taux de chaque ligne se lit, et un taux qui n'est pas des siens reste à donner", () => {
  const lu = lireReponseDevisFournisseur(
    '{"lignes":[{"designation":"Nordmann 150/175","prix_unitaire_ht":"18,00","taux_tva":"5,5"},' +
      '{"designation":"Bûches de chêne","prix_unitaire_ht":"2,50","taux_tva":"20 %"},' +
      '{"designation":"Livraison","prix_unitaire_ht":"15","taux_tva":0},' +
      '{"designation":"Pot","prix_unitaire_ht":"3","taux_tva":"55"},' +
      '{"designation":"Sapin","prix_unitaire_ht":"26","taux_tva":null},' +
      '{"designation":"Houx","prix_unitaire_ht":"4"}]}',
    "fournisseur"
  );
  assert.deepEqual(
    lu?.lignes.map((l) => l.tauxTva),
    ["5.50", "20.00", "0.00", null, null, null]
  );
});

test("un tableur ne porte pas de taux qu'on sache désigner : aucun n'est inventé", () => {
  const lu = lignesDuTableau(lireTableau([["Désignation", "Prix"], ["Terreau", "9,80"]]), "fournisseur");
  assert.deepEqual(lu.lignes.map((l) => l.tauxTva), [null]);
});

console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
if (failed > 0) process.exit(1);
