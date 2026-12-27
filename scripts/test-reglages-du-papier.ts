import assert from "node:assert/strict";
import {
  adresseDe,
  alluresMontrees,
  avecLaForme,
  avecLeBrouillon,
  avecSonLogo,
  avecUnAutreLogo,
  commeLeDevis,
  clesDesEtats,
  documentsAValider,
  factureCommeLeDevis,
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
import { placeDuJour, STYLE_DU_TEXTE_DU_JOUR } from "../src/lib/places-du-papier";
import { formeLue, situationOrdinaire } from "../src/lib/tableau-en-cases";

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

const RIEN: ReglagesDuPapier = { allure: null, logos: [], places: null, fond: null, forme: null, formeQuittee: null };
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
  assert.deepEqual(documentsAValider(avecLeBrouillon(e, "devis", { forme: null, formeQuittee: null, fond: null, places: null, logos: [], allure: ALLURE_PAR_DEFAUT })), []);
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

cas("« Valider » jette ce qu'il a supprimé, sur le devis comme sur la facture reprise", () => {
  const texte = { ...STYLE_DU_TEXTE_DU_JOUR, valeur: "Le jardin qui pousse", x: 100, t: 700, a: 0, visible: true };
  const garde = { ...texte, valeur: "Jardins et terrasses", t: 40 };
  const avant = valides(avecLeBrouillon(neuf(), "devis", { ...RIEN, places: { textes: [garde, texte] } }));
  const supprime = { ...RIEN, places: { textes: [garde], supprimes: [{ rang: 1, texte }] } };
  const e = commeLeDevis(avecLeBrouillon(avant, "devis", supprime));
  assert.deepEqual(documentsAValider(e), ["devis", "facture"], "supprimer n'attend pas « Valider »");
  assert.deepEqual(reglagesCourants(e, "facture").places?.supprimes, [{ rang: 1, texte }], "la facture reprise a perdu son « Remettre »");
  const v = valides(e);
  assert.deepEqual(v.valide.devis.places, { textes: [garde] });
  assert.deepEqual(v.valide.facture.places, { textes: [garde] });
  // Remis avant « Valider » : le brouillon redevient le papier validé, rien n'attend.
  const remis = avecLeBrouillon(avant, "devis", { ...RIEN, places: { textes: [garde, texte] } });
  assert.deepEqual(documentsAValider(remis), []);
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

cas("la forme en cases du devis attend « Valider » ; « La même chose pour la facture » ne la lui donne pas", () => {
  const forme = formeLue({ lignes: [{ titre: "Désignation", largeur: 300 }, { titre: "Montant", largeur: 100 }] }, situationOrdinaire("assujettie"));
  assert.ok(forme);
  const e = avecLeBrouillon(neuf(), "devis", { ...RIEN, forme });
  assert.deepEqual(documentsAValider(e), ["devis"]);
  assert.equal(e.valide.devis.forme, null, "la forme s'imprime avant « Valider »");
  assert.deepEqual(reglagesCourants(e, "devis").forme, forme);
  const f = commeLeDevis(avecLeBrouillon(e, "devis", { ...reglagesCourants(e, "devis"), allure: VERT }));
  assert.equal(reglagesCourants(f, "facture").forme, null, "la facture en cases n'est pas dessinée");
  assert.equal(reglagesCourants(f, "facture").allure?.fond, VERT.fond, "la facture n'a pas repris l'allure");
  const v = valides(e);
  assert.deepEqual(v.valide.devis.forme, forme);
  assert.deepEqual(lireReglages(JSON.parse(JSON.stringify(v.valide.devis))).forme, forme, "relue, la forme n'est plus la même");
  assert.equal(lireReglages({ ...RIEN, forme: { lignes: "abimee" } }).forme, null, "une forme illisible n'est pas un tableau");
  assert.deepEqual(documentsAValider(avecLeBrouillon(v, "devis", { ...v.valide.devis, forme: null })), ["devis"], "revenir à la forme Cause attend « Valider »");
});

cas("la forme quittée se garde jusqu'à « Valider », qui l'oublie ; la facture est pareille après « La même chose », tableau du devis ou non", () => {
  const forme = formeLue({ lignes: [{ titre: "Désignation", largeur: 300 }, { titre: "Montant", largeur: 100 }] }, situationOrdinaire("assujettie"));
  assert.ok(forme);
  const pose = avecLeBrouillon(neuf(), "devis", avecLaForme(RIEN, forme));
  assert.equal(reglagesCourants(pose, "devis").formeQuittee, null);
  const quitte = avecLeBrouillon(pose, "devis", avecLaForme(reglagesCourants(pose, "devis"), null));
  assert.deepEqual(reglagesCourants(quitte, "devis").formeQuittee, forme, "« Garder la forme Cause » a perdu son tableau");
  assert.deepEqual(
    reglagesCourants(avecLeBrouillon(quitte, "devis", avecLaForme(reglagesCourants(quitte, "devis"), null)), "devis").formeQuittee,
    forme,
    "« Garder la forme Cause » deux fois a perdu son tableau"
  );
  // Rien d'imprimé ne change, mais le brouillon garde de quoi revenir : « Valider » reste le seul geste qui l'oublie, comme un texte supprimé.
  assert.deepEqual(documentsAValider(quitte), ["devis"]);
  assert.equal(reglagesCourants(avecLeBrouillon(quitte, "devis", avecLaForme(reglagesCourants(quitte, "devis"), forme)), "devis").formeQuittee, null, "un tableau remis garde l'ancien sous la main");
  assert.deepEqual(lireReglages(JSON.parse(JSON.stringify(reglagesCourants(quitte, "devis")))).formeQuittee, forme, "relue, la forme quittée est perdue");
  assert.deepEqual(alluresMontrees(quitte).reglages.devis.formeQuittee, forme, "l'écran ne la voit pas");
  assert.equal(valides(quitte).valide.devis.formeQuittee, null, "« Valider » garde la forme quittée");

  const avecTableau = avecLeBrouillon(neuf(), "devis", { ...RIEN, forme, allure: VERT });
  const montres = (e: typeof avecTableau) => alluresMontrees(e).reglages;
  assert.equal(factureCommeLeDevis(montres(avecTableau).devis, montres(avecTableau).facture), false, "l'allure verte n'est pas sur la facture");
  const copie = commeLeDevis(avecTableau);
  assert.equal(factureCommeLeDevis(montres(copie).devis, montres(copie).facture), true, "après « La même chose », la facture n'est jamais pareille");
});

cas("l'adresse du devis reste celle de toujours", () => {
  assert.equal(adresseDe("/x", "devis"), "/x");
  assert.equal(adresseDe("/x", "facture"), "/x?document=facture");
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
