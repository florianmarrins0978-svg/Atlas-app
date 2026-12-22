import assert from "node:assert/strict";
import {
  adresseDe,
  avecLeBrouillon,
  avecSonLogo,
  avecUnAutreLogo,
  commeLeDevis,
  clesDesEtats,
  documentsAValider,
  fondBascule,
  fondSurSonLogo,
  lireReglages,
  motDeValider,
  placesGardees,
  reglagesCourants,
  reglagesPareils,
  sansCeLogo,
  valides,
  type EtatsDuPapier,
  type ReglagesDuPapier,
} from "../src/lib/reglages-du-papier";
import { ALLURE_PAR_DEFAUT } from "../src/lib/allure-documents";
import { placeDuJour } from "../src/lib/places-du-papier";

/**
 * CE QUE LE DEVIS ET LA FACTURE PORTENT, sans base ni écran (sa demande du
 * 22 décembre 2026) : *« ce que je veux pour le devis, je veux la même chose
 * pour la facture [...] ensuite, on valide les deux »*.
 */
let echecs = 0;
function cas(nom: string, f: () => void) {
  try {
    f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const RIEN: ReglagesDuPapier = { allure: null, logos: [], places: null, fond: null };
const image = (n: string) => ({ cle: `essai/${n}.png`, mime: "image/png" });
const VERT = { ...ALLURE_PAR_DEFAUT, fond: "#1c2b1c" };
const neuf = (): EtatsDuPapier => ({ valide: { devis: RIEN, facture: RIEN }, brouillon: {} });
const ID = "0f0e0d0c-0b0a-4908-8706-050403020100";
const PLACE = placeDuJour(200, 100);

console.log("=== Les réglages du devis et de la facture ===\n");

cas("régler le devis n'attend « Valider » que pour le devis", () => {
  const e = avecLeBrouillon(neuf(), "devis", { ...RIEN, allure: VERT });
  assert.deepEqual(documentsAValider(e), ["devis"]);
  assert.equal(reglagesCourants(e, "facture").allure, null);
  assert.equal(e.valide.devis.allure, null, "ce qui s'imprime a changé avant « Valider »");
});

cas("un réglage défait n'attend plus rien, même relu dans un autre ordre de clés", () => {
  const e = avecLeBrouillon(neuf(), "devis", { ...RIEN, allure: VERT });
  assert.deepEqual(documentsAValider(avecLeBrouillon(e, "devis", { fond: null, places: null, logos: [], allure: ALLURE_PAR_DEFAUT })), []);
  assert.ok(reglagesPareils({ ...RIEN, fond: { cle: "a", mime: "b" } }, { ...RIEN, fond: { mime: "b", cle: "a" } }));
});

cas("« La même chose » prend le devis tel qu'il est RÉGLÉ, brouillon compris", () => {
  const e = commeLeDevis(avecLeBrouillon(neuf(), "devis", { ...RIEN, allure: VERT, logos: [{ id: null, ...image("a") }] }));
  assert.ok(reglagesPareils(reglagesCourants(e, "devis"), reglagesCourants(e, "facture")));
  assert.deepEqual(documentsAValider(e), ["devis", "facture"]);
});

cas("« Valider » imprime les deux et ne laisse aucun brouillon", () => {
  const e = valides(commeLeDevis(avecLeBrouillon(neuf(), "devis", { ...RIEN, allure: VERT })));
  assert.equal(e.valide.facture.allure?.fond, "#1c2b1c");
  assert.deepEqual(documentsAValider(e), []);
});

cas("le mot du bouton dit ce qu'il valide", () => {
  assert.equal(motDeValider(["devis", "facture"]), "Valider les deux");
  assert.equal(motDeValider(["facture"]), "Valider la facture");
  assert.equal(motDeValider(["devis"]), "Valider le devis");
});

cas("l'image d'un brouillon et celle d'un document validé comptent toutes", () => {
  const depart: EtatsDuPapier = { valide: { devis: { ...RIEN, fond: image("d") }, facture: { ...RIEN, fond: image("f") } }, brouillon: {} };
  assert.deepEqual(clesDesEtats(avecLeBrouillon(depart, "facture", { ...RIEN, fond: image("b") })).sort(), ["essai/b.png", "essai/d.png", "essai/f.png"]);
});

cas("un réglage abîmé en base ne casse pas le document : il n'est pas posé", () => {
  assert.deepEqual(lireReglages(null), RIEN);
  assert.deepEqual(lireReglages({ allure: "vert", logos: [{ id: "x", cle: "a", mime: "b" }, 3], places: [], fond: { cle: 1 } }), RIEN);
});

cas("un deuxième « premier logo » arrivé entre-temps est refusé, un cinquième logo aussi", () => {
  const un = avecSonLogo(RIEN, image("a"));
  assert.ok(un);
  assert.equal(avecSonLogo(un, image("b")), null);
  const quatre: ReglagesDuPapier = { ...RIEN, logos: [1, 2, 3, 4].map((n) => ({ id: n === 1 ? null : ID, ...image(String(n)) })) };
  assert.equal(avecUnAutreLogo(quatre, ID, image("5"), PLACE, PLACE), null);
});

cas("le sien retiré, le suivant devient le premier, à sa place", () => {
  const deux = avecUnAutreLogo({ ...RIEN, logos: [{ id: null, ...image("a") }] }, ID, image("b"), PLACE, { ...PLACE, x: 200 });
  assert.ok(deux);
  const reste = sansCeLogo(deux, null);
  assert.deepEqual(reste.logos, [{ id: null, ...image("b") }]);
  assert.equal(reste.places?.tete?.x, 200);
  assert.equal(sansCeLogo(deux, "inconnu"), deux);
});

cas("le fond allumé la première fois se pose ; éteint sans avoir servi, rien ne s'écrit", () => {
  assert.equal(fondBascule(RIEN, false, null), RIEN);
  const allume = fondBascule({ ...RIEN, fond: image("f") }, true, { largeur: 200, hauteur: 100 });
  assert.equal(allume.places?.fond?.visible, true);
  assert.equal(allume.places?.fond?.autre, true, "il ne porte pas son image à lui");
  const rendu = fondSurSonLogo(allume, { largeur: 200, hauteur: 100 }, { largeur: 100, hauteur: 100 });
  assert.equal(rendu.fond, null);
  assert.equal(rendu.places?.fond?.autre, false);
});

cas("quelle image porte le fond vient des réglages, jamais de l'écran", () => {
  const { places } = fondBascule(RIEN, true, null);
  assert.equal(placesGardees({ ...places, fond: { ...places!.fond!, autre: true } }, RIEN)?.fond?.autre, false);
});

cas("l'adresse du devis reste celle de toujours", () => {
  assert.equal(adresseDe("/x", "devis"), "/x");
  assert.equal(adresseDe("/x", "facture"), "/x?document=facture");
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
