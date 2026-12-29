import assert from "node:assert/strict";
import {
  adresseDe,
  alluresMontrees,
  aLImpression,
  avecLaForme,
  avecLaFormeDuDevis,
  avecLeBrouillon,
  avecSonLogo,
  avecUnAutreLogo,
  commeLeDevis,
  clesDesEtats,
  documentsAValider,
  factureCommeLeDevis,
  factureDuDevis,
  fondBascule,
  formeImprimee,
  lesDeuxCourants,
  fondSurSonLogo,
  lireReglages,
  motDeValider,
  placesGardees,
  reglagesCourants,
  reglagesPareils,
  sansCeLogo,
  tableauDeDepart,
  valides,
  type EtatsDuPapier,
  type ReglagesDuPapier,
} from "../src/lib/reglages-du-papier";
import { ALLURE_PAR_DEFAUT } from "../src/lib/allure-documents";
import { placeDuJour, STYLE_DU_TEXTE_DU_JOUR } from "../src/lib/places-du-papier";
import { formeDeLAppli, formeDeLaFacture, formeLue, situationOrdinaire } from "../src/lib/tableau-en-cases";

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

const RIEN: ReglagesDuPapier = { allure: null, logos: [], places: null, fond: null, forme: null, formeDuDevis: false, formeQuittee: null };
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
  assert.deepEqual(documentsAValider(avecLeBrouillon(e, "devis", { forme: null, formeDuDevis: false, formeQuittee: null, fond: null, places: null, logos: [], allure: ALLURE_PAR_DEFAUT })), []);
  assert.ok(reglagesPareils({ ...RIEN, fond: { cle: "a", mime: "b" } }, { ...RIEN, fond: { mime: "b", cle: "a" } }));
});

cas("« La même chose » prend le devis tel qu'il est RÉGLÉ, brouillon compris", () => {
  const e = commeLeDevis(avecLeBrouillon(neuf(), "devis", { ...RIEN, allure: VERT, logos: [{ id: null, ...image("a") }] }));
  // Tout pareil, sauf que la facture SUIT le tableau du devis au lieu d'en garder une copie.
  assert.ok(reglagesPareils({ ...reglagesCourants(e, "devis"), formeDuDevis: true }, reglagesCourants(e, "facture")));
  const m = alluresMontrees(e).reglages;
  assert.ok(factureCommeLeDevis(m.devis, m.facture));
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
  assert.deepEqual(lireReglages(null, "devis"), RIEN);
  assert.deepEqual(lireReglages({ allure: "vert", logos: [{ id: "x", cle: "a", mime: "b" }, 3], places: [], fond: { cle: 1 } }, "devis"), RIEN);
  // « Comme le devis » n'a de sens que sur la facture. Seul un « non » écrit
  // l'en détache : absente (une facture rangée avant la 0278) ou illisible,
  // rien n'a été choisi, et elle suit le devis comme une facture sans réglage.
  assert.equal(lireReglages({ formeDuDevis: true }, "devis").formeDuDevis, false, "un devis « comme le devis »");
  assert.equal(lireReglages({ formeDuDevis: "oui" }, "facture").formeDuDevis, true);
  assert.equal(lireReglages({}, "facture").formeDuDevis, true, "une facture d'avant la 0278 ne suit pas le devis");
  assert.equal(lireReglages({ formeDuDevis: false }, "facture").formeDuDevis, false, "« Forme Cause » choisie suit encore le devis");
  assert.equal(lireReglages({ formeDuDevis: true }, "facture").formeDuDevis, true);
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

cas("la forme en cases du devis attend « Valider » ; « La même chose pour la facture » la lui fait suivre", () => {
  const forme = formeLue({ lignes: [{ titre: "Désignation", largeur: 300 }, { titre: "Montant", largeur: 100 }] }, situationOrdinaire("assujettie", "devis"));
  assert.ok(forme);
  const e = avecLeBrouillon(neuf(), "devis", { ...RIEN, forme });
  assert.deepEqual(documentsAValider(e), ["devis"]);
  assert.equal(e.valide.devis.forme, null, "la forme s'imprime avant « Valider »");
  assert.deepEqual(reglagesCourants(e, "devis").forme, forme);
  const f = commeLeDevis(avecLeBrouillon(e, "devis", { ...reglagesCourants(e, "devis"), allure: VERT }));
  // Sa A : la facture suit le tableau du devis, un seul à régler ; elle n'en garde pas de copie.
  assert.equal(reglagesCourants(f, "facture").forme, null, "la facture a pris une copie du tableau du devis");
  assert.equal(reglagesCourants(f, "facture").formeDuDevis, true, "la facture ne suit pas le tableau du devis");
  assert.deepEqual(formeImprimee(lesDeuxCourants(f), "facture"), formeDeLaFacture(forme), "la facture n'imprime pas le tableau du devis");
  assert.equal(reglagesCourants(f, "facture").allure?.fond, VERT.fond, "la facture n'a pas repris l'allure");
  const v = valides(e);
  assert.deepEqual(v.valide.devis.forme, forme);
  assert.deepEqual(lireReglages(JSON.parse(JSON.stringify(v.valide.devis)), "devis").forme, forme, "relue, la forme n'est plus la même");
  assert.equal(lireReglages({ ...RIEN, forme: { lignes: "abimee" } }, "devis").forme, null, "une forme illisible n'est pas un tableau");
  assert.deepEqual(documentsAValider(avecLeBrouillon(v, "devis", { ...v.valide.devis, forme: null })), ["devis"], "revenir à la forme Cause attend « Valider »");
});

cas("la forme quittée se garde jusqu'à « Valider », qui l'oublie ; la facture est pareille après « La même chose », tableau du devis ou non", () => {
  const forme = formeLue({ lignes: [{ titre: "Désignation", largeur: 300 }, { titre: "Montant", largeur: 100 }] }, situationOrdinaire("assujettie", "devis"));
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
  assert.deepEqual(lireReglages(JSON.parse(JSON.stringify(reglagesCourants(quitte, "devis"))), "devis").formeQuittee, forme, "relue, la forme quittée est perdue");
  assert.deepEqual(alluresMontrees(quitte).reglages.devis.formeQuittee, forme, "l'écran ne la voit pas");
  assert.equal(valides(quitte).valide.devis.formeQuittee, null, "« Valider » garde la forme quittée");

  const avecTableau = avecLeBrouillon(neuf(), "devis", { ...RIEN, forme, allure: VERT });
  const montres = (e: typeof avecTableau) => alluresMontrees(e).reglages;
  assert.equal(factureCommeLeDevis(montres(avecTableau).devis, montres(avecTableau).facture), false, "l'allure verte n'est pas sur la facture");
  const copie = commeLeDevis(avecTableau);
  assert.equal(factureCommeLeDevis(montres(copie).devis, montres(copie).facture), true, "après « La même chose », la facture n'est jamais pareille");
});

// ─── LA FACTURE : COMME LE DEVIS, OU LA SIENNE (sa A et sa B du 28 décembre 2026) ───
const TABLEAU_DU_DEVIS = formeLue(
  {
    cases: [{ titre: "Numéro", largeur: 80 }, { titre: "Date", largeur: 70 }, { titre: "Validité", largeur: 80 }, { titre: "Début", largeur: 80 }],
    lignes: [{ titre: "Réf.", largeur: 60 }, { titre: "Désignation", largeur: 260 }, { titre: "Qté", largeur: 50 }, { titre: "P.U. HT", largeur: 70 }, { titre: "Montant", largeur: 75 }],
  },
  situationOrdinaire("assujettie", "devis")
)!;
const FAC = situationOrdinaire("assujettie", "facture");

cas("sans réglage à elle, la facture suit le devis, son tableau compris ; la première validation la fige, son tableau mis à part", () => {
  const devis = { ...RIEN, forme: TABLEAU_DU_DEVIS, allure: VERT };
  const suit = factureDuDevis(devis);
  assert.equal(suit.forme, null);
  assert.equal(suit.formeDuDevis, true, "la facture sans réglage ne suit pas le tableau du devis");
  assert.equal(suit.allure, VERT);
  assert.deepEqual(aLImpression({ devis, facture: suit }, "facture").forme, formeDeLaFacture(TABLEAU_DU_DEVIS));
  // Le devis change de tableau : la facture qui le suit change avec lui.
  const autre = avecLaForme(devis, formeDeLAppli(situationOrdinaire("assujettie", "devis")));
  assert.deepEqual(formeImprimee({ devis: autre, facture: suit }, "facture"), formeDeLaFacture(autre.forme));
  // Le devis revient à la forme Cause : la facture aussi.
  assert.equal(formeImprimee({ devis: avecLaForme(devis, null), facture: suit }, "facture"), null);
  // Le devis n'imprime jamais que le sien.
  assert.deepEqual(formeImprimee({ devis, facture: { ...RIEN, forme: formeDeLAppli(FAC) } }, "devis"), TABLEAU_DU_DEVIS);
});

cas("comme le devis, puis la sienne, puis la forme Cause : chaque geste garde l'autre sous la main jusqu'à « Valider »", () => {
  const sienne = formeDeLAppli(FAC);
  const a = avecLaForme(RIEN, sienne);
  const commeLui = avecLaFormeDuDevis(a);
  assert.equal(commeLui.forme, null);
  assert.equal(commeLui.formeDuDevis, true);
  assert.deepEqual(commeLui.formeQuittee, sienne, "« Comme le devis » a perdu son tableau à elle");
  const remise = avecLaForme(commeLui, commeLui.formeQuittee);
  assert.equal(remise.formeDuDevis, false, "son tableau remis suit encore le devis");
  assert.deepEqual(remise.forme, sienne);
  const cause = avecLaForme(commeLui, null);
  assert.equal(cause.formeDuDevis, false, "la forme Cause suit encore le devis");
  assert.equal(formeImprimee({ devis: { ...RIEN, forme: TABLEAU_DU_DEVIS }, facture: cause }, "facture"), null);
  assert.deepEqual(cause.formeQuittee, sienne);
  // « Valider » oublie ce qui était sous la main, et garde le choix.
  const e = valides(avecLeBrouillon(neuf(), "facture", commeLui));
  assert.equal(e.valide.facture.formeQuittee, null);
  assert.equal(e.valide.facture.formeDuDevis, true);
  assert.deepEqual(lireReglages(JSON.parse(JSON.stringify(e.valide.facture)), "facture"), e.valide.facture, "relue, la facture « comme le devis » a changé");
});

cas("le tableau que « Un tableau en cases » ouvre : le sien, sinon celui du devis pour la facture, sinon celui de l'appli", () => {
  const DEV = situationOrdinaire("assujettie", "devis");
  const devis = { ...RIEN, forme: TABLEAU_DU_DEVIS };
  assert.deepEqual(tableauDeDepart({ devis: RIEN, facture: RIEN }, DEV), formeDeLAppli(DEV));
  assert.deepEqual(tableauDeDepart({ devis: RIEN, facture: RIEN }, FAC), formeDeLAppli(FAC), "sans tableau au devis, la facture ne part pas du sien");
  const duDevis = tableauDeDepart({ devis, facture: RIEN }, FAC);
  assert.deepEqual(
    duDevis.lignes.colonnes.map((c) => c.titre),
    TABLEAU_DU_DEVIS.lignes.colonnes.map((c) => c.titre),
    "la facture ne part pas des colonnes du devis"
  );
  assert.ok(duDevis.totaux.colonnes.some((c) => c.donnee === "net"), "le net à payer manque au tableau de départ de la facture");
  assert.ok(duDevis.cases.colonnes.some((c) => c.donnee === "echeance"), "la validité du devis n'est pas devenue l'échéance");
  const quittee = formeDeLAppli(FAC);
  assert.equal(tableauDeDepart({ devis, facture: { ...RIEN, formeQuittee: quittee } }, FAC), quittee, "son tableau quitté ne revient pas");
  assert.equal(tableauDeDepart({ devis, facture: { ...RIEN, forme: quittee } }, FAC), quittee);
});

cas("« pareils » : la facture qui suit le tableau du devis l'est ; celle qui a le sien ne l'est pas", () => {
  const devis = { ...RIEN, forme: TABLEAU_DU_DEVIS, allure: VERT };
  const e: EtatsDuPapier = { valide: { devis, facture: factureDuDevis(devis) }, brouillon: {} };
  const m = alluresMontrees(e).reglages;
  assert.equal(factureCommeLeDevis(m.devis, m.facture), true, "la facture qui suit le devis n'est pas pareille");
  const sienne = avecLeBrouillon(e, "facture", avecLaForme(reglagesCourants(e, "facture"), formeDeLAppli(FAC)));
  const n = alluresMontrees(sienne).reglages;
  assert.equal(factureCommeLeDevis(n.devis, n.facture), false, "la facture qui a son tableau se dit pareille");
  assert.equal(n.facture.formeDuDevis, false);
});

cas("l'adresse du devis reste celle de toujours", () => {
  assert.equal(adresseDe("/x", "devis"), "/x");
  assert.equal(adresseDe("/x", "facture"), "/x?document=facture");
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
