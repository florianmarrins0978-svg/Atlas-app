/**
 * L'étiquette d'une plante lue en pépinière : ce que Cause garde de la réponse
 * du modèle, et ce qu'il en montre. Sa demande du 26 décembre 2026, son choix A
 * du 27 (il tape son prix ; le prix public reste une indication).
 *
 * Sans base ni modèle : la réponse se donne telle qu'un modèle la rend.
 * L'action et la base : `test-gestes-des-prix-db.ts`.
 */
import assert from "node:assert/strict";
import {
  contenantEnMots,
  detailDeLEtiquette,
  etiquetteLueEnMots,
  lireReponseEtiquette,
  nomDeLEtiquette,
  seLitCommeUneEtiquette,
  sourceDeLEtiquette,
  tailleEnMots,
} from "../src/lib/etiquette-lue";
import type { DevisLu } from "../src/lib/devis-fournisseur-lu";
import { champDuModele } from "../src/lib/json-du-modele";

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

console.log("L'étiquette d'une plante");

const photinia = {
  designation: "Photinia x fraseri 'Red Robin'",
  contenant: "C10L",
  taille: "080/100",
  reference: "3760187452319",
  prixPublicTtc: "29.90",
};

cas("une réponse entière se lit, entourée de son bloc de code comme un modèle la rend", () => {
  const r = lireReponseEtiquette(
    '```json\n{"designation":"Photinia x fraseri \'Red Robin\'","contenant":"C10L","taille":"080/100","reference":"3760187452319","prix_public_ttc":"29,90"}\n```'
  );
  assert.deepEqual(r, photinia);
});

cas("sans nom, rien n'est lu : un pot et un prix ne font pas un article", () => {
  assert.equal(lireReponseEtiquette('{"designation":null,"contenant":"C3L","prix_public_ttc":"9,90"}'), null);
  assert.equal(lireReponseEtiquette('{"designation":"  ","contenant":"C3L"}'), null);
  assert.equal(lireReponseEtiquette('{"designation":"null"}'), null);
  assert.equal(lireReponseEtiquette("Je ne vois pas d'étiquette."), null);
  assert.equal(lireReponseEtiquette("[1, 2]"), null);
});

cas("un prix public qui n'est pas un prix ne se montre pas ; un nombre rendu tel quel se lit", () => {
  const sans = (prix: unknown) => lireReponseEtiquette(JSON.stringify({ designation: "Lavande", prix_public_ttc: prix }))?.prixPublicTtc;
  assert.equal(sans("0,00"), null);
  assert.equal(sans("sur demande"), null);
  assert.equal(sans(null), null);
  assert.equal(sans(14.9), "14.90");
  assert.equal(sans("14,90 €"), "14.90");
});

cas("chaque champ se resserre et se borne : un modèle bavard ne déborde pas", () => {
  const r = lireReponseEtiquette(JSON.stringify({ designation: `  Buis\n  sempervirens ${"x".repeat(300)}`, reference: "R".repeat(100) }));
  assert.ok(r);
  assert.equal(r.designation.length, 120);
  assert.match(r.designation, /^Buis sempervirens x/);
  assert.equal(r.reference?.length, 60);
  assert.equal(champDuModele(42, 10), "42");
  assert.equal(champDuModele({ a: 1 }, 10), null);
});

cas("le nom du prix est l'étiquette telle qu'imprimée : deux tailles font deux prix", () => {
  assert.equal(nomDeLEtiquette(photinia), "Photinia x fraseri 'Red Robin' C10L 080/100");
  assert.notEqual(nomDeLEtiquette(photinia), nomDeLEtiquette({ ...photinia, taille: "100/125" }));
  assert.equal(nomDeLEtiquette({ ...photinia, contenant: null, taille: null }), "Photinia x fraseri 'Red Robin'");
  assert.equal(nomDeLEtiquette({ ...photinia, designation: "P".repeat(200) })?.length, 160);
});

cas("le pot se dit en litres, seulement quand l'écriture est celle d'un contenant", () => {
  assert.equal(contenantEnMots("C10L"), "Pot de 10 L");
  assert.equal(contenantEnMots("c 2,5L"), "Pot de 2,5 L");
  assert.equal(contenantEnMots("C3"), "Pot de 3 L");
  assert.equal(contenantEnMots("15L"), "Pot de 15 L");
  assert.equal(contenantEnMots("10"), "10", "un nombre nu n'est pas forcément un pot");
  assert.equal(contenantEnMots("Motte"), "Motte");
});

cas("la taille se dit en centimètres ; une circonférence ou un ordre douteux reste imprimée", () => {
  assert.equal(tailleEnMots("080/100"), "80 à 100 cm");
  assert.equal(tailleEnMots("40-60 cm"), "40 à 60 cm");
  assert.equal(tailleEnMots("8/10"), "8/10");
  assert.equal(tailleEnMots("14/16"), "14/16");
  assert.equal(tailleEnMots("100/80"), "100/80");
  assert.equal(tailleEnMots("Tige"), "Tige");
});

cas("le détail sous son nom : mesures, puis référence ; rien quand l'étiquette n'a que son nom", () => {
  assert.equal(detailDeLEtiquette(photinia), "Pot de 10 L, 80 à 100 cm. Réf. 3760187452319");
  assert.equal(detailDeLEtiquette({ ...photinia, contenant: null, taille: null }), "Réf. 3760187452319");
  assert.equal(detailDeLEtiquette({ ...photinia, reference: null, taille: null }), "Pot de 10 L");
  assert.equal(detailDeLEtiquette({ designation: "Lavande", contenant: null, taille: null, reference: null, prixPublicTtc: null }), null);
});

cas("déposée depuis la liste, l'étiquette lue se dit avant « chez qui » : son nom, ses mesures, sans sa référence", () => {
  assert.equal(etiquetteLueEnMots(photinia), `Étiquette lue : ${photinia.designation}, pot de 10 L, 80 à 100 cm.`);
  assert.equal(etiquetteLueEnMots({ ...photinia, contenant: "Motte" }), `Étiquette lue : ${photinia.designation}, Motte, 80 à 100 cm.`);
  assert.equal(etiquetteLueEnMots({ designation: "Lavande", contenant: null, taille: null, reference: "LAV", prixPublicTtc: null }), "Étiquette lue : Lavande.");
});

cas("la source dit le jour du scan et sa référence", () => {
  assert.equal(sourceDeLEtiquette("3760187452319", "2026-12-27"), "Étiquette scannée le 27/12/2026, réf. 3760187452319");
  assert.equal(sourceDeLEtiquette(null, "2026-12-27"), "Étiquette scannée le 27/12/2026");
});

// Sa photo du 28 décembre 2026 : « A - PHOTINIA fraseri Red robin C 10 L 100/125 ».
cas("son étiquette du photinia se dit « Pot de 10 L, 100 à 125 cm »", () => {
  assert.equal(contenantEnMots("C 10 L"), "Pot de 10 L");
  assert.equal(tailleEnMots("100/125"), "100 à 125 cm");
});

cas("une photo se lit comme une étiquette quelle que soit la porte : reconnue, chez un fournisseur, et rien d'autre", () => {
  const lu = (estUneEtiquette: boolean, d: Partial<DevisLu> = {}): DevisLu => ({ emetteur: null, lignes: [], ecartees: 1, totalHt: null, totalTtc: null, estUneEtiquette, ...d });
  const uneLigne = { lignes: [{ designation: "Charme commun 125/150", reference: null, quantite: "20", unite: "pièce", prixHt: "6.50" }] } as Partial<DevisLu>;
  for (const parLeScan of [true, false]) {
    const porte = parLeScan ? "par le scan" : "par une autre porte";
    assert.equal(seLitCommeUneEtiquette({ ok: true, devis: lu(true) }, "photo", "fournisseur", parLeScan), true, porte);
    assert.equal(seLitCommeUneEtiquette({ ok: true, devis: lu(false, uneLigne) }, "photo", "fournisseur", parLeScan), false, `${porte}, un devis lu passe pour une étiquette`);
    assert.equal(seLitCommeUneEtiquette({ ok: true, devis: lu(false, { totalTtc: "120.00" }) }, "photo", "fournisseur", parLeScan), false, `${porte}, une facture lue par ses totaux passe pour une étiquette`);
    assert.equal(seLitCommeUneEtiquette({ ok: true, devis: lu(true) }, "pdf", "fournisseur", parLeScan), false, "le lecteur d'étiquette ne lit qu'une photo");
    assert.equal(seLitCommeUneEtiquette({ ok: true, devis: lu(true) }, "tableur", "fournisseur", parLeScan), false);
    assert.equal(seLitCommeUneEtiquette({ ok: true, devis: lu(true) }, "photo", "partenaire", parLeScan), false, "un partenaire ne vend pas de plantes");
  }
  // Sans lecture qui dise ce qu'est la photo, la porte dit ce qu'il visait : une
  // lecture manquée, ou une lecture qui n'y trouve ni étiquette, ni ligne, ni total.
  const manquee = { ok: false as const, raison: "Cause IA est en pause." };
  for (const [rien, nom] of [[manquee, "sans lecture"], [{ ok: true as const, devis: lu(false) }, "sans rien de lu"]] as const) {
    assert.equal(seLitCommeUneEtiquette(rien, "photo", "fournisseur", true), true, `${nom}, un scan garderait un devis vide`);
    assert.equal(seLitCommeUneEtiquette(rien, "photo", "fournisseur", false), false, `${nom}, une autre porte ne garde plus le document`);
    assert.equal(seLitCommeUneEtiquette(rien, "photo", "partenaire", true), false);
    assert.equal(seLitCommeUneEtiquette(rien, "pdf", "fournisseur", true), false);
  }
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} L'étiquette d'une plante — ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
