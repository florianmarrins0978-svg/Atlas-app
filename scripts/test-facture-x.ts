/* =======================================================================
   LA FACTUR-X D'ATLAS, JUGÉE PAR LES CONTRÔLEURS OFFICIELS.

   **Sa décision du 5 novembre 2026** (`ARCHITECTURE.md` §555) : Atlas
   fabrique la facture électronique. Une facture que la plateforme refuse ne
   part pas (son choix 3 B) : il faut donc la savoir juste AVANT, ici, et pas
   l'apprendre d'un refus chez son client.

   **Ce qu'elle joue, et qui juge :**

   | | juge |
   |---|---|
   | le XML de cinq factures types | le schéma CII D16B, puis les règles EN 16931 de la Commission européenne |
   | le même XML | les règles françaises de la FNFE (`BR-FR-Flux2`), qui ne refusent que BT-23 et BT-49, encore à faire ; un témoin à note unique doit tomber sur BR-FR-05 |
   | les refus de `xmlFactureX` | la phrase rendue, pour chaque donnée qui manque |
   | le PDF/A-3 (`fabriquerFactureX`) | veraPDF, profil 3b, et le XML relu dans le PDF |

   **Elle sait échouer** : une facture aux totaux faussés exprès doit être
   refusée par les règles officielles (BR-CO-15), et un PDF ordinaire refusé
   par veraPDF. Sans ces deux rouges, un contrôle muet passerait pour vert.

   **Sans Java ni Maven, elle ne mesure rien et le dit** (`_outil-requis.ts`).
   ======================================================================= */
import assert from "node:assert/strict";
import { exigerLesOutils } from "./_outil-requis";
import { controler, joints, outilsDuJuge, regleDe, verifierPdfA } from "./_juger-facture-x";
import {
  xmlFactureX,
  codeUnite,
  sirenDe,
  type FacturePourFactureX,
} from "../src/lib/facture-x";
import { adresseEnParties } from "../src/lib/adresses";
import { mentionDeLaFacture } from "../src/lib/mention-de-la-facture";
import type { CeQueLOnFacture } from "../src/lib/cadre-de-facturation";
import { sousFranchise } from "../src/lib/franchise-tva";
import { totauxAvecReduction } from "../src/lib/reduction-devis";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { fabriquerFactureX } from "../src/server/pdf/facture-x-pdf";
import { genererPdfFacture, type FacturePdfData } from "../src/server/pdf/facture-pdf";

exigerLesOutils("java");
// Avant tout essai : s'il faut les récupérer et que Maven ou git manque, la
// suite se tait ICI, sans avoir rien mesuré à moitié.
const outils = outilsDuJuge();

let reussis = 0;
async function ok(nom: string, fn: () => void | Promise<void>) {
  await fn();
  reussis++;
  console.log(`  ✓ ${nom}`);
}

const MENTION = mentionDeLaFacture({ acheteur: "entreprise", autoliquidation: false, franchise: false, dateEmission: "2026-11-04", tvaSurLesDebits: false, categorie: "prestations" }).notes;
/**
 * Les notes qu'une entreprise reçoit pour CETTE facture : la sous-traitance et
 * la franchise y ajoutent leur mention de TVA, une note sans code que les
 * contrôleurs doivent voir aussi (revue du 26 décembre 2026).
 */
const notesDe = (f: FacturePourFactureX, tvaSurLesDebits = false) =>
  mentionDeLaFacture({
    acheteur: "entreprise",
    autoliquidation: Boolean(f.autoliquidation),
    franchise: !f.autoliquidation && sousFranchise(f.regimeTva ?? null, f.tauxTva),
    dateEmission: f.dateEmission,
    tvaSurLesDebits,
    categorie: f.categorieOperations ?? null,
  }).notes;

/** Une facture dont les totaux sortent de la règle commune, comme `donneesFacture`. */
function facture(partiel: Partial<FacturePourFactureX> & Pick<FacturePourFactureX, "lignes">): FacturePourFactureX {
  const base: Omit<FacturePourFactureX, "totalHt" | "totalTva" | "totalTtc"> = {
    numeroCommercial: "F2026-000032",
    dateEmission: "2026-11-04",
    dateEcheance: "2026-12-04",
    dateTravaux: "2026-10-28",
    numeroDevis: "D2026-000118",
    devise: "EUR",
    tauxTva: "20.00",
    regimeTva: "assujettie",
    entrepriseNom: "Jardins Démo",
    entrepriseAdresse: "4 chemin des Vignes 33500 Libourne",
    entrepriseSiret: "12345678900021",
    entrepriseNumeroTva: "FR 32 123456789",
    entrepriseEmail: "contact@jardins-demo.fr",
    entrepriseIban: "FR76 3000 6000 0112 3456 7890 189",
    clientNom: "Syndic Les Tilleuls",
    clientAdresse: "18 avenue de la Gare, 33000 Bordeaux",
    clientSiret: "98765432100014",
    // Ce que l'annuaire de sa plateforme rend pour ce SIRET, à l'émission.
    clientAdresseElectronique: "987654321_98765432100014",
    adresseChantier: "Résidence Les Tilleuls 2 rue Lafaurie 33000 Bordeaux",
    // Son réglage « Vous facturez » (`categorieDeLaFacture`), d'où BT-23.
    categorieOperations: "prestations",
    ...partiel,
  };
  const t = totauxAvecReduction(base.lignes, base.tauxTva, base.reductionPourcent ?? null);
  return { ...base, totalHt: t.totalHt, totalTva: t.totalTva, totalTtc: t.totalTtc, ...pick(partiel) };
}
function pick(p: Partial<FacturePourFactureX>) {
  const r: Partial<FacturePourFactureX> = {};
  for (const k of ["totalHt", "totalTva", "totalTtc"] as const) if (p[k] !== undefined) r[k] = p[k];
  return r;
}

const CAS: Record<string, FacturePourFactureX> = {
  "un-taux": facture({
    lignes: [
      { libelle: "Taille de haie de thuyas", quantite: "42", prixUnitaire: "8.50", montant: "357.00", unite: "ml" },
      { libelle: "Évacuation des déchets verts", quantite: "1", prixUnitaire: "120", montant: "120.00", unite: "forfait" },
    ],
  }),
  "deux-taux-remise-acompte": facture({
    tauxTva: "10.00",
    reductionPourcent: "10",
    lignes: [
      { libelle: "Engazonnement", quantite: "180", prixUnitaire: "6.20", montant: "1116.00", unite: "m²", tauxTva: "10.00" },
      { libelle: "Fourniture de massifs", quantite: "3", prixUnitaire: "149.99", montant: "449.97", unite: "u", tauxTva: "20.00" },
      { libelle: "Main d'œuvre", quantite: "2", prixUnitaire: "320", montant: "640.00", unite: "jour/homme", tauxTva: "10.00" },
      { libelle: "Arrosage ajouté", quantite: "1", prixUnitaire: "95", montant: "95.00", unite: "u", tauxTva: "20.00", supplement: true },
    ],
    reglements: [{ montant: "600.00" }],
  }),
  "sous-traitance": facture({
    tauxTva: "0.00",
    autoliquidation: true,
    clientNumeroTva: "FR 61 987654321",
    lignes: [{ libelle: "Plantation de haie, lot espaces verts", quantite: "1", prixUnitaire: "2880", montant: "2880.00", unite: "forfait" }],
  }),
  franchise: facture({
    tauxTva: "0.00",
    regimeTva: "franchise",
    lignes: [{ libelle: "Tonte et ébarbage", quantite: "3", prixUnitaire: "45", montant: "135.00", unite: "h" }],
  }),
  "sans-echeance-avec-conditions": facture({
    dateEcheance: null,
    conditionsPaiement: "Paiement à réception.",
    entrepriseIban: null,
    adresseChantier: null,
    dateTravaux: null,
    numeroDevis: null,
    lignes: [{ libelle: "Débroussaillage", quantite: "1", prixUnitaire: "-50", montant: "-50.00" }, { libelle: "Élagage", quantite: "1", prixUnitaire: "400", montant: "400.00" }],
  }),
  // Les deux autres réponses de « Vous facturez » : B1 et M1 passent les règles françaises comme S1.
  // L'option pour les débits ajoute sa note, sans code : les règles françaises n'en refusent pas.
  "sur-les-debits": facture({
    lignes: [{ libelle: "Taille de haie de thuyas", quantite: "42", prixUnitaire: "8.50", montant: "357.00", unite: "ml" }],
  }),
  "vente-de-biens": facture({
    categorieOperations: "biens",
    lignes: [{ libelle: "Olivier en pot de 50 litres", quantite: "2", prixUnitaire: "189", montant: "378.00", unite: "u" }],
  }),
  "les-deux": facture({
    categorieOperations: "les_deux",
    lignes: [
      { libelle: "Olivier en pot de 50 litres", quantite: "1", prixUnitaire: "189", montant: "189.00", unite: "u" },
      { libelle: "Plantation", quantite: "1", prixUnitaire: "90", montant: "90.00", unite: "forfait" },
    ],
  }),
};

async function principal(): Promise<void> {
console.log("Les règles pures");

await ok("une adresse se coupe au code postal, avec ou sans virgule", () => {
  assert.deepEqual(adresseEnParties("18 avenue de la Gare, 33000 Bordeaux"), { ligne: "18 avenue de la Gare", codePostal: "33000", ville: "Bordeaux" });
  assert.deepEqual(adresseEnParties("4 chemin des Vignes\n33500 Libourne, France"), { ligne: "4 chemin des Vignes", codePostal: "33500", ville: "Libourne" });
  // Le pays après un retour à la ligne, comme après une virgule ; et une
  // commune qui le porte dans son nom le garde (16 décembre 2026).
  assert.deepEqual(adresseEnParties("10 rue Denfert Rochereau\n78200 Mantes-la-Jolie\nFrance"), { ligne: "10 rue Denfert Rochereau", codePostal: "78200", ville: "Mantes-la-Jolie" });
  assert.deepEqual(adresseEnParties("3 rue de Paris, 95700 Roissy-en-France"), { ligne: "3 rue de Paris", codePostal: "95700", ville: "Roissy-en-France" });
  assert.equal(adresseEnParties("Lieu-dit Le Bourg"), null);
  assert.equal(adresseEnParties(null), null);
});

await ok("les unités d'une ligne ont toutes un code, et l'inconnue part « une unité »", () => {
  assert.equal(codeUnite("m²"), "MTK");
  assert.equal(codeUnite("ml"), "MTR");
  assert.equal(codeUnite("forfait"), "LS");
  assert.equal(codeUnite("jour/homme"), "DAY");
  assert.equal(codeUnite("arbre"), "C62");
  assert.equal(codeUnite(null), "C62");
});

await ok("le SIREN est le début du SIRET", () => {
  assert.equal(sirenDe("123 456 789 00021"), "123456789");
  assert.equal(sirenDe("1234"), null);
});

await ok("chaque donnée qui manque donne sa phrase, et aucun XML", () => {
  const refus = (f: FacturePourFactureX) => {
    const r = xmlFactureX(f, MENTION);
    assert.equal(r.ok, false);
    return (r as { raison: string }).raison;
  };
  const l = CAS["un-taux"].lignes;
  assert.match(refus(facture({ lignes: l, entrepriseNumeroTva: null })), /numéro de TVA/);
  assert.match(refus(facture({ lignes: l, clientAdresse: "Le Bourg" })), /adresse du client/);
  assert.match(refus(facture({ lignes: l, entrepriseAdresse: null })), /Votre adresse/);
  assert.match(refus(facture({ lignes: l, totalTtc: "999.99" })), /totaux/);
  assert.match(refus(facture({ lignes: l, clientNom: "  " })), /nom du client/);
  assert.match(refus(facture({ lignes: l, dateEcheance: null })), /échéance/);
  assert.match(refus(facture({ tauxTva: "0.00", lignes: [{ ...l[0], tauxTva: "0.00" }] })), /sans motif/);
  assert.match(refus(facture({ lignes: l, reglements: [{ montant: "5000.00" }] })), /dépassent/);
  assert.match(refus(facture({ lignes: l, categorieOperations: null })), /Ce que vous facturez/);
  assert.match(
    refus(facture({ autoliquidation: true, tauxTva: "0.00", clientSiret: null, clientNumeroTva: null, lignes: l })),
    /sous-traitance/
  );
});

await ok("la franchise porte la phrase du JOUR de la facture, la même que son papier", () => {
  // Trouvé en réunissant ce lot à celui de la mention datée (6 novembre 2026) :
  // une Factur-X de 2027 qui citerait encore le CGI dirait autre chose que son
  // propre PDF (`mentionFranchise`).
  const xml = (dateEmission: string) => {
    const r = xmlFactureX({ ...CAS.franchise, dateEmission }, MENTION);
    assert.ok(r.ok, (r as { raison?: string }).raison);
    return (r as { xml: string }).xml;
  };
  assert.match(xml("2026-11-04"), /art\. 293 B du CGI/);
  const de2027 = xml("2027-01-04");
  assert.match(de2027, /L\. 233-3 du code des impositions sur les biens et services/);
  assert.doesNotMatch(de2027, /293 B/);
});

await ok("la phrase imprimée reste celle d'avant, au caractère près", () => {
  // Une facture émise est archivée, mais son exemplaire acquitté se refait sur
  // ce texte : il doit dire ce que disait l'original (26 décembre 2026).
  const phrase = (acheteur: "entreprise" | "public" | "particulier", autoliquidation = false, franchise = false) =>
    mentionDeLaFacture({ acheteur, autoliquidation, franchise, dateEmission: "2026-11-04", tvaSurLesDebits: false, categorie: "prestations" }).phrase;
  assert.equal(
    phrase("entreprise"),
    "En cas de retard de paiement, une pénalité au taux de trois fois le taux d'intérêt légal est exigible, " +
      "ainsi qu'une indemnité forfaitaire pour frais de recouvrement de 40 €. Pas d'escompte pour paiement anticipé."
  );
  assert.equal(
    phrase("particulier"),
    "En cas de retard de paiement, une pénalité au taux de trois fois le taux d'intérêt légal est exigible. " +
      "Pas d'escompte pour paiement anticipé."
  );
  assert.equal(
    phrase("public"),
    "En cas de retard de paiement, intérêts moratoires au taux de la BCE majoré de 8 points, " +
      "et indemnité forfaitaire pour frais de recouvrement de 40 €. Pas d'escompte pour paiement anticipé."
  );
  assert.match(phrase("entreprise", true, true), /anticipé\. Autoliquidation : TVA due par le preneur, article 283-2 nonies du CGI\.$/);
  assert.match(phrase("particulier", false, true), /anticipé\. TVA non applicable, art\. 293 B du CGI\.$/);
});

await ok("le cadre de facturation dit ce qu'il facture : S1, B1, M1 (BT-23)", () => {
  const cadre = (c: "prestations" | "biens" | "les_deux") => {
    const r = xmlFactureX({ ...CAS["un-taux"], categorieOperations: c }, MENTION);
    assert.ok(r.ok, (r as { raison?: string }).raison);
    const m = (r as { xml: string }).xml.match(/<ram:BusinessProcessSpecifiedDocumentContextParameter><ram:ID>([^<]+)<\/ram:ID>/);
    return m?.[1] ?? null;
  };
  assert.equal(cadre("prestations"), "S1");
  assert.equal(cadre("biens"), "B1");
  assert.equal(cadre("les_deux"), "M1");
});

await ok("l'option pour les débits s'écrit au papier et en note, seulement sur des prestations qui portent de la TVA", () => {
  const m = (tvaSurLesDebits: boolean, autoliquidation = false, franchise = false, categorie: CeQueLOnFacture = "prestations") =>
    mentionDeLaFacture({ acheteur: "entreprise", autoliquidation, franchise, dateEmission: "2026-11-04", tvaSurLesDebits, categorie });
  const debits = "Option pour le paiement de la taxe d'après les débits.";
  assert.ok(m(true).phrase.endsWith(` ${debits}`), m(true).phrase);
  assert.ok(m(true).notes.some((n) => n.texte === debits && n.code === null));
  assert.ok(!m(false).phrase.includes(debits));
  // Sans TVA facturée, l'option n'a rien à dire.
  assert.ok(!m(true, true).phrase.includes(debits));
  assert.ok(!m(true, false, true).phrase.includes(debits));
  // L'option ne vaut que pour des prestations (CGI, art. 269, 2-c) : une
  // vente de biens seule n'en dit rien, une facture des deux la porte.
  assert.ok(!m(true, false, false, "biens").phrase.includes(debits));
  assert.ok(!m(true, false, false, "biens").notes.some((n) => n.texte === debits));
  assert.ok(m(true, false, false, "les_deux").phrase.endsWith(` ${debits}`));
});

await ok("pénalités, 40 € et escompte partent chacun dans sa note codée (BR-FR-05)", () => {
  const r = xmlFactureX(CAS["un-taux"], MENTION);
  assert.ok(r.ok);
  const xml = (r as { xml: string }).xml;
  const franchise = xmlFactureX(CAS.franchise, notesDe(CAS.franchise));
  assert.ok(franchise.ok);
  assert.match((franchise as { xml: string }).xml, /<ram:IncludedNote><ram:Content>TVA non applicable, art\. 293 B du CGI\.<\/ram:Content><\/ram:IncludedNote>/);
  for (const code of ["PMD", "PMT", "AAB"]) {
    assert.equal(xml.split(`<ram:SubjectCode>${code}</ram:SubjectCode>`).length - 1, 1, `${code} absent ou doublé`);
  }
  assert.match(xml, /<ram:Content>En cas de retard de paiement, une indemnité forfaitaire pour frais de recouvrement de 40 € est due\.<\/ram:Content><ram:SubjectCode>PMT<\/ram:SubjectCode>/);
  // Un particulier ne doit pas les 40 € : la note n'existe pas pour lui.
  const particulier = mentionDeLaFacture({ acheteur: "particulier", autoliquidation: false, franchise: false, dateEmission: "2026-11-04", tvaSurLesDebits: false, categorie: "prestations" });
  assert.deepEqual(particulier.notes.map((n) => n.code), ["PMD", "AAB"]);
});

console.log("\nLes contrôleurs officiels");
const fichiers: Record<string, string> = {};
for (const [nom, f] of Object.entries(CAS)) {
  const r = xmlFactureX(f, notesDe(f, nom === "sur-les-debits"));
  assert.ok(r.ok, `${nom} : ${(r as { raison?: string }).raison}`);
  fichiers[`${nom}.xml`] = (r as { xml: string }).xml;
}
// Le témoin qui doit rougir : des totaux faussés à la main dans un XML juste.
fichiers["temoin-faux.xml"] = fichiers["un-taux.xml"].replace(
  /<ram:GrandTotalAmount>[^<]+<\/ram:GrandTotalAmount>/,
  "<ram:GrandTotalAmount>1.00</ram:GrandTotalAmount>"
);
const fautes = controler(fichiers);

for (const nom of Object.keys(CAS)) {
  await ok(`${nom} : conforme au schéma et aux règles EN 16931`, () => {
    assert.deepEqual(fautes.get(`${nom}.xml`) ?? [], []);
  });
}
await ok("le témoin aux totaux faussés est refusé par les règles officielles", () => {
  const siennes = fautes.get("temoin-faux.xml") ?? [];
  assert.ok(siennes.some((f) => f.startsWith("BR-CO-15")), `attendu BR-CO-15, reçu : ${siennes.join(" | ") || "rien"}`);
});

console.log("\nLes règles françaises (FNFE)");

const francais: Record<string, string> = {};
for (const nom of Object.keys(CAS)) francais[`${nom}.xml`] = fichiers[`${nom}.xml`];
// Le témoin : la mention d'avant, en une seule note sans code (26 décembre 2026).
francais["temoin-note-unique.xml"] = fichiers["un-taux.xml"].replace(
  /(<ram:IncludedNote>.*<\/ram:IncludedNote>)/,
  "<ram:IncludedNote><ram:Content>En cas de retard de paiement, pénalités et 40 €. Pas d'escompte.</ram:Content></ram:IncludedNote>"
);
// Le témoin : la même facture sans l'adresse que l'annuaire donne.
const sansAdresse = xmlFactureX({ ...CAS["un-taux"], clientAdresseElectronique: null }, notesDe(CAS["un-taux"]));
assert.ok(sansAdresse.ok);
francais["temoin-sans-adresse.xml"] = sansAdresse.xml;
// Le témoin : la même facture sans son cadre de facturation.
francais["temoin-sans-cadre.xml"] = fichiers["un-taux.xml"].replace(
  /<ram:BusinessProcessSpecifiedDocumentContextParameter>.*?<\/ram:BusinessProcessSpecifiedDocumentContextParameter>/,
  ""
);
assert.notEqual(francais["temoin-sans-cadre.xml"], fichiers["un-taux.xml"], "le témoin sans cadre n'a rien retiré");
const fautesFrancaises = controler(francais, outils.xsltFrancais);

for (const nom of Object.keys(CAS)) {
  await ok(`${nom} : les règles françaises ne refusent rien`, () => {
    const siennes = [...new Set((fautesFrancaises.get(`${nom}.xml`) ?? []).map(regleDe))].sort();
    assert.deepEqual(siennes, [], (fautesFrancaises.get(`${nom}.xml`) ?? []).join(" | "));
  });
}
await ok("la note des débits part dans le XML qui passe ces règles", () => {
  assert.match(fichiers["sur-les-debits.xml"], /<ram:IncludedNote><ram:Content>Option pour le paiement de la taxe d'après les débits\.<\/ram:Content><\/ram:IncludedNote>/);
});
await ok("l'adresse de l'annuaire part dans BT-49, sous le schéma 0225", () => {
  assert.match(
    fichiers["un-taux.xml"],
    /<ram:BuyerTradeParty>.*<ram:URIUniversalCommunication><ram:URIID schemeID="0225">987654321_98765432100014<\/ram:URIID><\/ram:URIUniversalCommunication>.*<\/ram:BuyerTradeParty>/
  );
});
await ok("le témoin sans adresse de l'annuaire est refusé sur BR-FR-12", () => {
  const siennes = (fautesFrancaises.get("temoin-sans-adresse.xml") ?? []).map(regleDe);
  assert.ok(siennes.includes("BR-FR-12_BT-49"), `attendu BR-FR-12_BT-49, reçu : ${siennes.join(" | ") || "rien"}`);
});
await ok("le témoin sans cadre de facturation est refusé sur BR-FR-08", () => {
  const siennes = (fautesFrancaises.get("temoin-sans-cadre.xml") ?? []).map(regleDe);
  assert.ok(siennes.includes("BR-FR-08_BT-23"), `attendu BR-FR-08_BT-23, reçu : ${siennes.join(" | ") || "rien"}`);
});
await ok("le témoin à la note unique est refusé sur BR-FR-05, pour les trois codes", () => {
  const siennes = (fautesFrancaises.get("temoin-note-unique.xml") ?? []).map(regleDe);
  for (const code of ["PMD", "PMT", "AAB"]) assert.ok(siennes.includes(`BR-FR-05_BT-22_${code}`), `attendu ${code}, reçu : ${siennes.join(" | ") || "rien"}`);
});

console.log("\nLe PDF/A-3");

const MOMENT = new Date("2026-11-05T10:00:00Z");
// Le papier veut chaque règlement entier (sa date, son moyen) ; le XML n'en lit que le montant.
const entreprise = {
  ...CAS["deux-taux-remise-acompte"],
  statut: "emise",
  clientCivilite: "entreprise",
  reglements: [{ date: "2026-10-20", montant: "600.00", moyen: "virement", numero: null, solde: false }],
} as unknown as FacturePdfData;

// Une attestation d'assureur comme il en arrive : un PDF aux polices non
// embarquées. Recopiée en pages, elle ferait échouer la pièce entière.
const attestation = await (async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  page.drawText("Attestation d'assurance décennale", { x: 60, y: 760, size: 14, font: await doc.embedFont(StandardFonts.Helvetica) });
  return { octets: await doc.save(), mime: "application/pdf" };
})();

const pieces: Record<string, Uint8Array> = {};
const xmlJoint: Record<string, string> = {};
for (const [nom, options] of Object.entries({
  "typographie-d-origine": {},
  "typographie-choisie": { allure: { typographie: "lato", fond: "#ffffff", accent: "#2f3b2f" } },
  "avec-attestation": { attestation },
})) {
  const r = await fabriquerFactureX(entreprise, options, MOMENT);
  assert.ok(r.ok, `${nom} : ${(r as { raison?: string }).raison}`);
  pieces[`${nom}.pdf`] = (r as { pdf: Uint8Array }).pdf;
  xmlJoint[`${nom}.pdf`] = (r as { xml: string }).xml;
}
pieces["temoin-ordinaire.pdf"] = await genererPdfFacture(entreprise);
const { verdicts, erreurs: erreursVera } = verifierPdfA(pieces);

for (const nom of ["typographie-d-origine", "typographie-choisie", "avec-attestation"]) {
  await ok(`${nom} : PDF/A-3b selon veraPDF`, () => {
    assert.equal(verdicts.get(`${nom}.pdf`), "PASS", `veraPDF : ${verdicts.get(`${nom}.pdf`) ?? "pas de verdict"}\n${erreursVera.slice(-800)}`);
  });
}
await ok("le témoin, la facture verrouillée d'aujourd'hui, est refusé par veraPDF", () => {
  assert.equal(verdicts.get("temoin-ordinaire.pdf"), "FAIL");
});

await ok("le XML relu dans le PDF est celui que la règle a écrit, et il passe les règles officielles", async () => {
  const lus = await joints(pieces["typographie-d-origine.pdf"]);
  assert.deepEqual([...lus.keys()], ["factur-x.xml"]);
  assert.equal(lus.get("factur-x.xml")!.texte, xmlJoint["typographie-d-origine.pdf"]);
  assert.equal(lus.get("factur-x.xml")!.relation, "/Alternative");
  const fautesDuJoint = controler({ "joint.xml": lus.get("factur-x.xml")!.texte });
  assert.deepEqual(fautesDuJoint.get("joint.xml") ?? [], []);
});

await ok("l'attestation part en fichier joint, pas en pages", async () => {
  const lus = await joints(pieces["avec-attestation.pdf"]);
  assert.deepEqual([...lus.keys()].sort(), ["attestation-decennale.pdf", "factur-x.xml"]);
  assert.equal(lus.get("attestation-decennale.pdf")!.relation, "/Supplement");
  const avec = await PDFDocument.load(pieces["avec-attestation.pdf"]);
  const sans = await PDFDocument.load(pieces["typographie-d-origine.pdf"]);
  assert.equal(avec.getPageCount(), sans.getPageCount());
});

await ok("une facture que la règle refuse ne donne aucun PDF", async () => {
  const r = await fabriquerFactureX({ ...entreprise, entrepriseNumeroTva: null }, {}, MOMENT);
  assert.equal(r.ok, false);
});

console.log(`\n${reussis} test(s) réussi(s).`);
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
