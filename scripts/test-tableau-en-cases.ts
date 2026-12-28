import assert from "node:assert/strict";
import { LIBELLE_TOTAL_A_PAYER } from "../src/lib/lignes-du-papier";
import { LARGEUR_PAGE, MARGE_PAGE } from "../src/lib/places-du-papier";
import {
  ajouterUneColonne,
  alignementDeLaDonnee,
  basculerLaTva,
  bordsDesColonnes,
  colonneSousLeDoigt,
  partieSousLeDoigt,
  nomDeLaPartieLue,
  exempleDeLaColonne,
  changerLaHauteur,
  COLONNES_AU_PLUS,
  DONNEES,
  ECART_DES_PARTIES,
  fermerLIntitule,
  formeLue,
  HAUTEURS,
  LARGEUR_AJOUTEE,
  LARGEUR_MIN,
  LARGEUR_UTILE,
  lireForme,
  montrerLaDonnee,
  obligatoires,
  partieDeLAppli,
  PARTIES,
  rangerLIntitule,
  reecrire,
  REFUS_DERNIERE,
  REFUS_DERNIERE_TVA,
  REFUS_OBLIGATOIRE,
  REFUS_PLUS_DE_PLACE,
  avecCeQuIlDoitPorter,
  formeDeLAppli,
  formeDeLaFacture,
  situationDeLaPiece,
  remettreLeTitre,
  retirerLaColonne,
  situationOrdinaire,
  tableauImprime,
  tirerLeTrait,
  titreDeLAppli,
  type FormeEnCases,
  type Geste,
  type PartieReglee,
} from "../src/lib/tableau-en-cases";
import { DOCUMENTS_HABILLES } from "../src/lib/reglages-du-papier";

/**
 * Le tableau en cases (sa planche du 27 décembre 2026,
 * `appli/soignee/reprendre-son-devis.html`) : les intitulés lus se rangent,
 * les largeurs tiennent la page, ce qu'un devis doit porter reste, et la page
 * imprimée suit la loi et sa situation.
 */

let reussis = 0;
const echecs: string[] = [];
function cas(nom: string, verifier: () => void) {
  try {
    verifier();
    reussis++;
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs.push(nom);
    console.log(`  ✗ ${nom}\n    ${(e as Error).message.split("\n").join("\n    ")}`);
  }
}

const ORD = situationOrdinaire("assujettie", "devis");
const largeur = (p: PartieReglee) => Math.round(p.colonnes.reduce((s, c) => s + c.largeur, 0) * 100) / 100;
const donnees = (p: { colonnes: { donnee: string | null }[] }) => p.colonnes.map((c) => c.donnee);
const titres = (p: { colonnes: { titre: string }[] }) => p.colonnes.map((c) => c.titre);
const forme = (g: Geste): FormeEnCases => {
  assert.ok("forme" in g, `refusé : ${"refus" in g ? g.refus : ""}`);
  return g.forme;
};
const refus = (g: Geste) => {
  assert.ok("refus" in g, "accepté, alors qu'il devait être refusé");
  return g.refus;
};

// Ce que la lecture rend d'un devis comme celui de la planche : intitulés tels
// qu'écrits, largeurs en points mesurées sur la page donnée.
const LU = {
  cases: [{ titre: "NUMERO", largeur: 58 }, { titre: "DATE", largeur: 58 }, { titre: "REFERENCE", largeur: 58 }],
  lignes: [
    { titre: "Ref", largeur: 52 },
    { titre: "Désignation", largeur: 265 },
    { titre: "Qté", largeur: 36 },
    { titre: "Px unitaire", largeur: 64 },
    { titre: "Remise", largeur: 40 },
    { titre: "Montant H", largeur: 86 },
  ],
  tva: [{ titre: "Code", largeur: 30 }, { titre: "Base", largeur: 44 }, { titre: "Taux", largeur: 32 }, { titre: "TVA", largeur: 44 }],
  totaux: [
    { titre: "Total HT", largeur: 52 },
    { titre: "TVA", largeur: 44 },
    { titre: "Total TTC", largeur: 52 },
    { titre: "Acompte", largeur: 44 },
    { titre: "NET A PAYER", largeur: 60 },
  ],
};
const lue = () => {
  const f = formeLue(LU, ORD);
  assert.ok(f, "la lecture d'un tableau n'a pas donné de forme");
  return f;
};

cas("chaque intitulé lu se range sous sa donnée ; ce que l'appli n'a pas reste une case vide", () => {
  const f = lue();
  assert.deepEqual(donnees(f.lignes), ["reference", "designation", "quantite", "pu", "remise", "montant"]);
  assert.deepEqual(donnees(f.tva), [null, "base", "taux", "montant"], "« Code » n'est aucune donnée de l'appli");
  assert.deepEqual(donnees(f.totaux), ["ht", "tva", "ttc", "acompte", "ttc"], "« NET A PAYER » montre le total TTC");
  assert.deepEqual(titres(f.lignes), ["Ref", "Désignation", "Qté", "Px unitaire", "Remise", "Montant H"], "un intitulé mal lu se garde tel quel : il le réécrit");
});

cas("l'ordre des règles : « Prix unitaire » n'est pas l'unité, « Montant TTC » pas le HT, la main d'œuvre HT pas le HT", () => {
  const attendus: [Parameters<typeof rangerLIntitule>[0], string, string | null][] = [
    ["lignes", "Prix unitaire", "pu"],
    ["lignes", "P.U. HT", "pu"],
    ["lignes", "PU", null],
    ["lignes", "Unité", "unite"],
    ["lignes", "U", "unite"],
    ["lignes", "Montant TTC", "ttc"],
    ["lignes", "Total TTC", "ttc"],
    ["lignes", "Total HT", "montant"],
    ["lignes", "Prix total HT", "montant"],
    ["lignes", "Prix HT", "pu"],
    ["lignes", "TVA %", "tva"],
    ["lignes", "Quantité", "quantite"],
    ["lignes", "Réf.", "reference"],
    ["lignes", "Code article", "reference"],
    ["lignes", "Libellé", "designation"],
    ["totaux", "Dont main d'œuvre HT", "mo"],
    ["totaux", "Net à payer", "ttc"],
    ["totaux", "Total HT", "ht"],
    ["totaux", "Remise", "remise"],
    ["cases", "Date de validité", "validite"],
    ["cases", "Date", "date"],
    ["cases", "N°", "numero"],
    ["cases", "Début des travaux", "debut"],
    ["cases", "Objet", "titre"],
    ["cases", "Référence client", null],
    ["cases", "N° client", null],
    ["cases", "Numéro client", null],
    ["cases", "N° TVA intracommunautaire", null],
    ["cases", "N° TVA", null],
    ["cases", "N°TVA", null],
    ["cases", "No TVA", null],
    ["cases", "Numéro TVA", null],
    ["cases", "N° devis", "numero"],
    ["cases", "Numéro", "numero"],
    ["tva", "Base HT", "base"],
    ["tva", "Montant TVA", "montant"],
    ["lignes", "   ", null],
  ];
  for (const [partie, titre, attendu] of attendus) assert.equal(rangerLIntitule(partie, titre, "devis"), attendu, `« ${titre} » (${partie})`);
});

cas("la lecture ajoute ce qu'un devis doit porter et que sa page n'avait pas, à l'intitulé de l'appli", () => {
  const f = lue();
  assert.deepEqual(donnees(f.cases), ["numero", "date", null, "debut"], "le début des travaux s'imprime sur tout devis (L111-1)");
  assert.equal(f.cases.colonnes[3].titre, "Début des travaux");
  const sansQte = formeLue({ lignes: [{ titre: "Désignation", largeur: 300 }, { titre: "Montant", largeur: 100 }] }, ORD)!;
  assert.deepEqual(donnees(sansQte.lignes), ["designation", "montant", "quantite", "pu"]);
  for (const p of PARTIES) for (const d of obligatoires(p, ORD)) assert.ok(donnees(sansQte[p]).includes(d), `${p} : ${d} manque`);
});

cas("les largeurs tiennent la page : les lignes d'un bord à l'autre, la case TVA et les totaux sur leur bande", () => {
  const f = lue();
  assert.equal(largeur(f.lignes), Math.round(LARGEUR_UTILE * 100) / 100);
  for (const p of PARTIES) for (const c of f[p].colonnes) assert.ok(c.largeur >= LARGEUR_MIN - 1e-9, `${p} « ${c.titre} » : ${c.largeur}`);
  const tropLarge = formeLue({ ...LU, tva: LU.tva.map((c) => ({ ...c, largeur: 200 })), totaux: LU.totaux.map((c) => ({ ...c, largeur: 200 })) }, ORD)!;
  assert.ok(largeur(tropLarge.tva) + ECART_DES_PARTIES + largeur(tropLarge.totaux) <= LARGEUR_UTILE + 0.01, "la case TVA déborde sur les totaux");
  const etroites = formeLue({ ...LU, cases: Array.from({ length: 6 }, (_, i) => ({ titre: `C${i}`, largeur: 3 })) }, ORD)!;
  assert.ok(etroites.cases.colonnes.every((c) => c.largeur >= LARGEUR_MIN - 1e-9), "des cases lues trop étroites passent sous le minimum");
  const t = tableauImprime(f, ORD);
  assert.equal(t.lignes.x, MARGE_PAGE);
  assert.equal(Math.round((t.totaux.x + t.totaux.largeur) * 100) / 100, Math.round((LARGEUR_PAGE - MARGE_PAGE) * 100) / 100, "les totaux sont calés à droite");
  const bords = bordsDesColonnes(t.lignes);
  assert.equal(bords.length, t.lignes.colonnes.length + 1);
  assert.equal(bords[bords.length - 1], Math.round((LARGEUR_PAGE - MARGE_PAGE) * 100) / 100);
});

cas("sans lignes lues, la page n'est pas un tableau : rien que la forme Cause à proposer", () => {
  assert.equal(formeLue({ cases: LU.cases }, ORD), null);
  assert.equal(formeLue({ lignes: [{ titre: "Désignation", largeur: 300 }] }, ORD), null, "une seule colonne n'est pas un tableau");
  assert.equal(formeLue({ lignes: [{ titre: " ", largeur: 300 }, { titre: "Total", largeur: 0 }] }, ORD), null);
});

cas("une case TVA que la page n'a pas est celle de l'appli, retirée ; « Remettre la case TVA » la rend", () => {
  const f = formeLue({ lignes: LU.lignes }, ORD)!;
  assert.equal(f.tva.retiree, true);
  assert.deepEqual(donnees(f.tva), donnees(partieDeLAppli("tva", "devis")));
  assert.equal(tableauImprime(f, ORD).tva, null);
  const remise = basculerLaTva(f);
  assert.equal(remise.tva.retiree, false);
  assert.ok(tableauImprime(remise, ORD).tva);
  assert.equal(basculerLaTva(remise).tva.retiree, true);
});

cas("chaque partie lue porte le nom que sa planche écrit sur son cadre, au singulier comme au pluriel", () => {
  assert.deepEqual(
    PARTIES.map((p) => nomDeLaPartieLue(p, LU[p]!.length)),
    ["3 cases", "6 colonnes", "TVA par taux", "5 totaux"]
  );
  assert.deepEqual(
    PARTIES.map((p) => nomDeLaPartieLue(p, 1)),
    ["1 case", "1 colonne", "TVA par taux", "1 total"]
  );
});

cas("sous chaque intitulé de « Votre tableau », ce que la page imprime dans la colonne qui montre la même donnée ; une case vide n'y montre rien", () => {
  const imprimees = [
    { donnee: "designation", exemple: "Taille de haie" },
    { donnee: null, exemple: "" },
    { donnee: "montant", exemple: "300,00 €" },
  ];
  assert.equal(exempleDeLaColonne({ donnee: "montant" }, imprimees), "300,00 €");
  assert.equal(exempleDeLaColonne({ donnee: "designation" }, imprimees), "Taille de haie");
  assert.equal(exempleDeLaColonne({ donnee: null }, [{ donnee: null, exemple: "ce qu'une autre case vide porterait" }]), "");
  assert.equal(exempleDeLaColonne({ donnee: "tva" }, imprimees), "", "une donnée que la page n'imprime pas (la TVA en franchise) montre quelque chose");
});

cas("le doigt sur la page : la partie touchée, puis la colonne de SA forme qui montre la même donnée ; une colonne ajoutée par la page n'en ouvre aucune", () => {
  const f = lue();
  const imprime = tableauImprime(f, { ...ORD, remise: true });
  const parties = [{ partie: "lignes" as const, x: imprime.lignes.x, y: 400, largeur: imprime.lignes.largeur, hauteur: 100 }];
  assert.equal(partieSousLeDoigt(parties, imprime.lignes.x + 5, 450)?.partie, "lignes");
  assert.equal(partieSousLeDoigt(parties, imprime.lignes.x + 5, 520), null, "au-dessus du cadre");
  const bords = bordsDesColonnes(imprime.lignes);
  const colonnes = imprime.lignes.colonnes.map((c, i) => ({ donnee: c.donnee, x: bords[i], largeur: c.largeur }));
  const milieu = (donnee: string | null, rang = 0) => {
    const j = colonnes.map((c, i) => [c, i] as const).filter(([c]) => c.donnee === donnee)[rang][1];
    return colonnes[j].x + colonnes[j].largeur / 2;
  };
  for (const [i, c] of f.lignes.colonnes.entries()) {
    if (c.donnee !== null) assert.equal(colonneSousLeDoigt(f, "lignes", colonnes, milieu(c.donnee)), i, `« ${c.titre} »`);
  }
  assert.equal(colonneSousLeDoigt(f, "lignes", colonnes, 0), null, "hors des colonnes");
  // La remise du devis, que la page ajoute seule quand sa forme ne la montre pas.
  if (!f.lignes.colonnes.some((c) => c.donnee === "remise")) assert.equal(colonneSousLeDoigt(f, "lignes", colonnes, milieu("remise")), null);
  const vide = { ...f, lignes: { ...f.lignes, colonnes: [...f.lignes.colonnes.slice(0, 2), { titre: "Libre", donnee: null, largeur: 30 }, ...f.lignes.colonnes.slice(2)] } };
  const colonnesVides = [{ donnee: null, x: 0, largeur: 10 }];
  assert.equal(colonneSousLeDoigt(vide, "lignes", colonnesVides, 5), 2, "la première case vide imprimée est la première de sa forme");
});

cas("réécrire un intitulé ; vidé, celui d'avant revient à la fermeture ; « Remettre » rend celui de l'appli", () => {
  let f = reecrire(lue(), "lignes", 5, "Montant HT");
  assert.equal(f.lignes.colonnes[5].titre, "Montant HT");
  f = reecrire(f, "lignes", 5, "");
  assert.equal(f.lignes.colonnes[5].titre, "", "la page le montre pendant qu'il s'écrit");
  f = fermerLIntitule(f, "lignes", 5, "Montant HT");
  assert.equal(f.lignes.colonnes[5].titre, "Montant HT");
  assert.equal(fermerLIntitule(reecrire(f, "lignes", 5, "  Total  "), "lignes", 5, "x").lignes.colonnes[5].titre, "Total");
  f = remettreLeTitre(f, "lignes", 5, "devis");
  assert.equal(f.lignes.colonnes[5].titre, titreDeLAppli("lignes", "montant", "devis"));
  const vide = lue();
  assert.equal(remettreLeTitre(vide, "tva", 0, "devis"), vide, "une case vide n'a pas d'intitulé de l'appli");
  assert.equal(reecrire(vide, "lignes", 99, "x"), vide);
});

cas("ce qu'une colonne montre se change ; la dernière d'une donnée obligatoire refuse", () => {
  let f = forme(montrerLaDonnee(lue(), "lignes", 0, "unite", ORD));
  assert.equal(f.lignes.colonnes[0].donnee, "unite");
  f = forme(montrerLaDonnee(f, "lignes", 0, null, ORD));
  assert.equal(f.lignes.colonnes[0].donnee, null);
  assert.equal(refus(montrerLaDonnee(f, "lignes", 1, null, ORD)), REFUS_OBLIGATOIRE.devis, "la désignation vidée");
  assert.equal(refus(montrerLaDonnee(f, "lignes", 1, "reference", ORD)), REFUS_OBLIGATOIRE.devis);
  assert.equal(forme(montrerLaDonnee(f, "lignes", 1, "designation", ORD)), f, "la même donnée ne change rien");
  // Deux colonnes du total TTC : l'une peut partir.
  const g = forme(montrerLaDonnee(lue(), "totaux", 4, "acompte", ORD));
  assert.equal(g.totaux.colonnes[4].donnee, "acompte");
  const avant = lue();
  assert.equal(forme(montrerLaDonnee(avant, "lignes", 0, "inventee", ORD)), avant, "une donnée inconnue ne change rien");
});

cas("retirer une colonne : sa largeur va à la plus large ; l'obligatoire, la dernière et la dernière de la case TVA refusent", () => {
  const f = lue();
  const avant = largeur(f.lignes);
  const g = forme(retirerLaColonne(f, "lignes", 4, ORD));
  assert.deepEqual(donnees(g.lignes), ["reference", "designation", "quantite", "pu", "montant"]);
  assert.equal(largeur(g.lignes), avant, "la largeur de la partie a changé");
  assert.equal(g.lignes.colonnes[1].largeur, Math.round((f.lignes.colonnes[1].largeur + f.lignes.colonnes[4].largeur) * 100) / 100);
  assert.equal(refus(retirerLaColonne(f, "lignes", 1, ORD)), REFUS_OBLIGATOIRE.devis);
  const uneSeule: FormeEnCases = { ...f, tva: { ...f.tva, colonnes: [f.tva.colonnes[1]] }, cases: { ...f.cases, colonnes: [{ titre: "Ref", donnee: null, largeur: 80 }] } };
  assert.equal(refus(retirerLaColonne(uneSeule, "tva", 0, ORD)), REFUS_DERNIERE_TVA);
  assert.equal(refus(retirerLaColonne(uneSeule, "cases", 0, ORD)), REFUS_DERNIERE);
});

cas("ajouter une colonne : la première donnée libre ; les lignes la prennent à la plus large, une partie qui a de la place s'élargit ; bande pleine, refusé", () => {
  const f = lue();
  const g = forme(ajouterUneColonne(f, "lignes", "devis"));
  const neuve = g.lignes.colonnes[g.lignes.colonnes.length - 1];
  assert.equal(neuve.donnee, "unite");
  assert.equal(neuve.titre, "Unité");
  assert.equal(largeur(g.lignes), largeur(f.lignes));
  assert.equal(f.tva.colonnes.length, COLONNES_AU_PLUS.tva);
  assert.equal(refus(ajouterUneColonne(f, "tva", "devis")), REFUS_PLUS_DE_PLACE, "au-delà du plafond");
  // Les cases ont la page : elles s'élargissent, aucune voisine ne rétrécit.
  const etroites: FormeEnCases = { ...f, cases: { ...f.cases, colonnes: [{ titre: "A", donnee: "numero", largeur: 30 }, { titre: "B", donnee: "date", largeur: 30 }] } };
  const elargie = forme(ajouterUneColonne(etroites, "cases", "devis"));
  assert.deepEqual(elargie.cases.colonnes.map((c) => c.largeur), [30, 30, LARGEUR_AJOUTEE], "une voisine a rétréci alors que la page avait de la place");
  // La bande des totaux pleine, ses colonnes au minimum : plus rien à prendre.
  const totaux = [0, 1, 2].map((i) => ({ titre: `T${i}`, donnee: (["ht", "tva", "ttc"] as const)[i], largeur: LARGEUR_MIN }));
  const pleine2: FormeEnCases = {
    ...f,
    tva: { ...f.tva, colonnes: [{ titre: "Base", donnee: "base", largeur: LARGEUR_UTILE - ECART_DES_PARTIES - 3 * LARGEUR_MIN }] },
    totaux: { ...f.totaux, colonnes: totaux },
  };
  assert.equal(refus(ajouterUneColonne(pleine2, "totaux", "devis")), REFUS_PLUS_DE_PLACE, "la bande pleine accepte une colonne");
  const pleine = forme(ajouterUneColonne(forme(retirerLaColonne(f, "tva", 0, ORD)), "tva", "devis"));
  assert.equal(pleine.tva.colonnes[pleine.tva.colonnes.length - 1].donnee, null);
  assert.equal(pleine.tva.colonnes[pleine.tva.colonnes.length - 1].titre, "Nouvelle");
});

cas("tirer un trait : l'une prend ce que l'autre cède, aucune sous le minimum, la partie garde sa largeur", () => {
  const f = lue();
  const g = tirerLeTrait(f, "lignes", 1, 10);
  assert.equal(g.lignes.colonnes[1].largeur, Math.round((f.lignes.colonnes[1].largeur + 10) * 100) / 100);
  assert.equal(largeur(g.lignes), largeur(f.lignes));
  const auBout = tirerLeTrait(f, "lignes", 1, 10_000);
  assert.equal(auBout.lignes.colonnes[2].largeur, LARGEUR_MIN);
  const aLEnvers = tirerLeTrait(f, "lignes", 1, -10_000);
  assert.equal(aLEnvers.lignes.colonnes[1].largeur, LARGEUR_MIN);
  assert.equal(tirerLeTrait(f, "lignes", 5, 10), f, "le dernier trait n'a pas de voisine");
  assert.equal(tirerLeTrait(f, "lignes", 1, Number.NaN), f);
});

cas("la hauteur reste dans ses bornes", () => {
  const f = lue();
  for (const p of PARTIES) {
    assert.equal(changerLaHauteur(f, p, 1000)[p].hauteur, HAUTEURS[p].max);
    assert.equal(changerLaHauteur(f, p, -5)[p].hauteur, HAUTEURS[p].min);
  }
  assert.equal(changerLaHauteur(f, "lignes", 17.6).lignes.hauteur, 18);
  assert.equal(changerLaHauteur(f, "tva", 20).tva.retiree, false, "la case TVA garde son état");
});

cas("relue de la base : rien n'est cru sur parole, une colonne abîmée part seule", () => {
  const f = lue();
  assert.deepEqual(lireForme(JSON.parse(JSON.stringify(f)), "devis"), f, "la forme écrite ne se relit pas à l'identique");
  assert.equal(lireForme(null, "devis"), null);
  assert.equal(lireForme({ cases: f.cases }, "devis"), null, "sans lignes, la forme Cause");
  const abimee = lireForme({
    ...f,
    lignes: { hauteur: 999, colonnes: [...f.lignes.colonnes, { titre: "X", donnee: "inventee", largeur: 40 }, { titre: 3, donnee: null, largeur: 40 }, { titre: "Y", donnee: null, largeur: -1 }] },
    tva: "abimee",
    totaux: { colonnes: [] },
  }, "devis")!;
  assert.deepEqual(donnees(abimee.lignes), donnees(f.lignes));
  assert.equal(abimee.lignes.hauteur, HAUTEURS.lignes.max);
  assert.equal(abimee.tva.retiree, true, "une case TVA illisible est retirée");
  assert.deepEqual(donnees(abimee.totaux), donnees(partieDeLAppli("totaux", "devis")));
  assert.equal(largeur(abimee.lignes), Math.round(LARGEUR_UTILE * 100) / 100, "les largeurs ne sont pas ramenées à la page");
  const trop = lireForme({ lignes: { colonnes: Array.from({ length: 30 }, (_, i) => ({ titre: `C${i}`, donnee: null, largeur: 50 })) } }, "devis")!;
  assert.equal(trop.lignes.colonnes.length, COLONNES_AU_PLUS.lignes);
});

cas("imprimée en franchise : ni TVA ni TTC sur les lignes, ni case TVA ; « TTC » se lit « Total à payer »", () => {
  const f = lue();
  const franchise = { ...ORD, franchise: true, sansTva: true };
  const t = tableauImprime(f, franchise);
  assert.equal(t.tva, null);
  assert.ok(!donnees(t.totaux).includes("tva"));
  assert.ok(!donnees(t.lignes).includes("tva") && !donnees(t.lignes).includes("ttc"));
  assert.deepEqual(titres(t.totaux).filter((_, i) => t.totaux.colonnes[i].donnee === "ttc"), [LIBELLE_TOTAL_A_PAYER, "NET A PAYER"]);
  assert.equal(t.totaux.largeur, Math.round(largeur(f.totaux) * 100) / 100, "les totaux changent de largeur");
  assert.deepEqual(obligatoires("totaux", franchise), ["ht", "ttc"]);
  const g = forme(retirerLaColonne(f, "totaux", 1, franchise));
  assert.ok(!donnees(g.totaux).includes("tva"), "en franchise, la case TVA se retire");
});

cas("imprimée avec une remise : elle se lit sur les lignes et aux totaux ; sans remise, la colonne lue reste vide", () => {
  const sansRemise = forme(retirerLaColonne(lue(), "lignes", 4, ORD));
  const t = tableauImprime(sansRemise, { ...ORD, remise: true });
  const iRemise = donnees(t.lignes).indexOf("remise");
  assert.equal(iRemise, donnees(t.lignes).indexOf("montant") - 1, "la remise se pose devant le total HT");
  assert.equal(t.lignes.colonnes[iRemise].titre, "Rem. %");
  assert.equal(donnees(t.totaux).indexOf("remise"), donnees(t.totaux).indexOf("ht") - 1);
  assert.equal(t.lignes.largeur, Math.round(LARGEUR_UTILE * 100) / 100);
  assert.deepEqual(donnees(tableauImprime(lue(), ORD).lignes), donnees(lue().lignes), "sans remise, sa colonne lue reste");
  const mo = tableauImprime(lue(), { ...ORD, mainDoeuvre: true });
  assert.equal(donnees(mo.totaux).indexOf("mo"), donnees(mo.totaux).indexOf("tva") - 1);
  // La bande a de la place : les cases ajoutées l'élargissent, le total HT garde
  // sa largeur (son devis du 27 décembre, « 342,0 / 0 € » coupé), et la bande
  // ne déborde jamais de la page.
  const lesDeux = tableauImprime(lue(), { ...ORD, remise: true, mainDoeuvre: true });
  const avant = tableauImprime(lue(), ORD);
  const place = LARGEUR_UTILE - ECART_DES_PARTIES - largeur(lue().tva) - avant.totaux.largeur;
  assert.ok(place >= 2 * LARGEUR_AJOUTEE, `la bande n'a que ${place} pt de place : le cas ne prouverait rien`);
  assert.deepEqual(
    lesDeux.totaux.colonnes.filter((c) => c.donnee !== "remise" && c.donnee !== "mo").map((c) => c.largeur),
    avant.totaux.colonnes.map((c) => c.largeur),
    "une case déjà là a rétréci pour la remise et la main d'œuvre"
  );
  assert.ok(lesDeux.totaux.x >= (lesDeux.tva ? lesDeux.tva.x + lesDeux.tva.largeur + ECART_DES_PARTIES - 0.01 : MARGE_PAGE), "les totaux mordent sur la case TVA");
});

cas("imprimée, l'obligatoire qui manquerait s'ajoute, ses colonnes à lui gardées ; au plafond, il prend la case vide la plus large", () => {
  const f = lue();
  const sansDebut: FormeEnCases = { ...f, cases: { ...f.cases, colonnes: f.cases.colonnes.filter((c) => c.donnee !== "debut") } };
  assert.ok(donnees(tableauImprime(sansDebut, ORD).cases).includes("debut"));
  const plein: FormeEnCases = {
    ...f,
    cases: { hauteur: 20, colonnes: [{ titre: "N", donnee: "numero", largeur: 30 }, { titre: "D", donnee: "date", largeur: 30 }, { titre: "Réf", donnee: null, largeur: 40 }] },
  };
  const t = tableauImprime(plein, ORD);
  assert.deepEqual(donnees(t.cases), ["numero", "date", null, "debut"], "sa colonne « Réf » s'est perdue alors que la page avait de la place");
  assert.equal(t.cases.colonnes[3].titre, "Début des travaux");
  const auPlafond: FormeEnCases = {
    ...f,
    cases: {
      hauteur: 20,
      colonnes: [
        { titre: "N", donnee: "numero", largeur: 30 },
        { titre: "D", donnee: "date", largeur: 30 },
        { titre: "V", donnee: "validite", largeur: 30 },
        { titre: "Du", donnee: "duree", largeur: 30 },
        { titre: "O", donnee: "titre", largeur: 30 },
        { titre: "Réf", donnee: null, largeur: 60 },
      ],
    },
  };
  assert.equal(auPlafond.cases.colonnes.length, COLONNES_AU_PLUS.cases);
  assert.deepEqual(donnees(tableauImprime(auPlafond, ORD).cases), ["numero", "date", "validite", "duree", "titre", "debut"]);
});

cas("chaque donnée a un nom pour la feuille et un intitulé ; chaque partie de l'appli tient ses bornes, sur le devis comme sur la facture", () => {
  for (const document of DOCUMENTS_HABILLES) {
    const s = situationOrdinaire("assujettie", document);
    for (const p of PARTIES) {
      const cles = DONNEES[document][p].map((d) => d.cle);
      assert.equal(new Set(cles).size, cles.length, `${document}, ${p} : une donnée en double`);
      for (const d of DONNEES[document][p]) assert.ok(d.nom && d.titre, `${document}, ${p}.${d.cle}`);
      for (const o of obligatoires(p, s)) assert.ok(cles.includes(o), `${document}, ${p} : l'obligatoire ${o} n'est pas une donnée`);
      const a = partieDeLAppli(p, document);
      assert.ok(a.colonnes.every((c) => c.largeur >= LARGEUR_MIN && c.donnee), `${document}, ${p}`);
      assert.ok(a.colonnes.length <= COLONNES_AU_PLUS[p], `${document}, ${p}`);
    }
    assert.equal(largeur(partieDeLAppli("lignes", document)), Math.round(LARGEUR_UTILE * 100) / 100);
  }
});

cas("chaque donnée s'aligne comme sur la planche : montants à droite, taux et unités au centre, cases et totaux au centre", () => {
  assert.equal(alignementDeLaDonnee("lignes", "montant"), "droite");
  assert.equal(alignementDeLaDonnee("lignes", "quantite"), "droite");
  assert.equal(alignementDeLaDonnee("lignes", "unite"), "centre");
  assert.equal(alignementDeLaDonnee("lignes", "tva"), "centre");
  assert.equal(alignementDeLaDonnee("lignes", "designation"), "gauche");
  assert.equal(alignementDeLaDonnee("lignes", "reference"), "gauche");
  assert.equal(alignementDeLaDonnee("lignes", null), "gauche");
  assert.equal(alignementDeLaDonnee("tva", "montant"), "droite");
  assert.equal(alignementDeLaDonnee("tva", "taux"), "centre");
  assert.equal(alignementDeLaDonnee("totaux", "ttc"), "centre");
  assert.equal(alignementDeLaDonnee("cases", "numero"), "centre");
});

// ─── LA FACTURE EN CASES (sa A et sa B du 28 décembre 2026) ───────────────
const FAC = situationOrdinaire("assujettie", "facture");
// Ce que la lecture rend d'une facture en cases : les mêmes lignes, ses cases et ses totaux à elle.
const LU_FACTURE = {
  ...LU,
  cases: [
    { titre: "N° facture", largeur: 70 },
    { titre: "Date", largeur: 58 },
    { titre: "Date d'échéance", largeur: 70 },
    { titre: "Date d'intervention", largeur: 80 },
    { titre: "Devis n°", largeur: 70 },
  ],
  totaux: [
    { titre: "Total HT", largeur: 52 },
    { titre: "TVA", largeur: 44 },
    { titre: "Total TTC", largeur: 52 },
    { titre: "Déjà réglé", largeur: 44 },
    { titre: "NET A PAYER", largeur: 60 },
  ],
};

cas("la photo d'une facture se range à SES cases et à SES totaux : échéance, travaux, devis, l'acompte reçu et le net", () => {
  const f = formeLue(LU_FACTURE, FAC);
  assert.ok(f);
  // « Opérations » s'ajoute comme le net : sa facture le dit toujours (`situationOrdinaire`).
  assert.deepEqual(donnees(f.cases), ["numero", "date", "echeance", "travaux", "devis", "operations"]);
  assert.deepEqual(donnees(f.totaux), ["ht", "tva", "ttc", "acompte", "net"]);
  assert.deepEqual(donnees(f.lignes), ["reference", "designation", "quantite", "pu", "remise", "montant"], "les lignes se lisent comme sur le devis");
  // Le même intitulé dit autre chose selon la pièce : sur le devis, le net est son total TTC.
  assert.equal(rangerLIntitule("totaux", "NET A PAYER", "devis"), "ttc");
  assert.equal(rangerLIntitule("totaux", "NET A PAYER", "facture"), "net");
  assert.equal(rangerLIntitule("cases", "Date d'échéance", "devis"), "date", "le devis n'a pas d'échéance");
  assert.equal(rangerLIntitule("cases", "Validité", "facture"), null, "une facture n'a pas de validité");
});

cas("ce qu'une facture doit porter s'ajoute : son numéro, sa date, le net à payer ; le début des travaux, lui, reste au devis", () => {
  const f = formeLue({ lignes: LU.lignes, totaux: [{ titre: "Total HT", largeur: 60 }, { titre: "Total TTC", largeur: 60 }] }, FAC);
  assert.ok(f);
  assert.deepEqual(obligatoires("cases", FAC), ["numero", "date", "operations"]);
  // Ce qu'elle facture : obligatoire quand elle le dit, comme sur la forme Cause, jamais sur une facture d'avant ni sur un devis.
  const piece = { franchise: false, sansTva: false, reductionPourcent: null, mainDoeuvre: false };
  assert.deepEqual(obligatoires("cases", situationDeLaPiece("facture", { ...piece, operations: false })), ["numero", "date"], "une facture d'avant demande ce qu'elle facture");
  assert.ok(!obligatoires("cases", situationDeLaPiece("devis", { ...piece, operations: true })).includes("operations"), "le devis dit ce qu'il facture");
  assert.equal(rangerLIntitule("cases", "Nature des opérations", "facture"), "operations");
  // Le jour où elle a été faite est la date des travaux, pas ce qu'elle facture ni la date de la facture.
  assert.equal(rangerLIntitule("cases", "Date de l'opération", "facture"), "travaux");
  assert.equal(rangerLIntitule("cases", "Date des opérations", "facture"), "travaux");
  assert.ok(donnees(f.totaux).includes("net"), JSON.stringify(donnees(f.totaux)));
  assert.ok(donnees(f.totaux).includes("tva"), "assujetti, le total de TVA s'ajoute");
  const franchise = situationOrdinaire("franchise", "facture");
  assert.deepEqual(obligatoires("totaux", franchise), ["ht", "ttc", "net"]);
  assert.equal(refus(retirerLaColonne(f, "totaux", donnees(f.totaux).indexOf("net"), FAC)), REFUS_OBLIGATOIRE.facture);
});

cas("une donnée de la facture ne se relit pas sur un devis, et l'inverse : la colonne part seule", () => {
  const f = formeLue(LU_FACTURE, FAC)!;
  const surLeDevis = lireForme(JSON.parse(JSON.stringify(f)), "devis")!;
  assert.deepEqual(donnees(surLeDevis.cases), ["numero", "date"], "l'échéance, les travaux et le devis se sont relus sur un devis");
  // L'acompte se relit : le devis a le sien, l'acompte qu'il demande.
  assert.deepEqual(donnees(surLeDevis.totaux), ["ht", "tva", "ttc", "acompte"], "le net s'est relu sur un devis");
  assert.deepEqual(lireForme(JSON.parse(JSON.stringify(f)), "facture"), f, "la forme de la facture ne se relit pas à l'identique");
  const duDevis = lue();
  assert.ok(!donnees(lireForme(JSON.parse(JSON.stringify(duDevis)), "facture")!.cases).includes("validite"));
});

cas("comme le devis : son tableau, ses mesures, aux cases d'une facture ; la durée laisse une case vide, sans intitulé", () => {
  const devis: FormeEnCases = {
    ...formeDeLAppli(ORD),
    cases: {
      hauteur: 30,
      colonnes: [
        { titre: "N°", donnee: "numero", largeur: 70 },
        { titre: "Le", donnee: "date", largeur: 60 },
        { titre: "Valable jusqu'au", donnee: "validite", largeur: 90 },
        { titre: "Durée", donnee: "duree", largeur: 60 },
        { titre: "Début", donnee: "debut", largeur: 80 },
      ],
    },
  };
  const f = formeDeLaFacture(devis);
  assert.ok(f);
  assert.deepEqual(donnees(f.cases), ["numero", "date", "echeance", null, "travaux"]);
  assert.deepEqual(titres(f.cases), ["N°", "Le", "Échéance", "", "Date des travaux"], "ses intitulés gardés, ceux du devis seul traduits");
  assert.deepEqual(f.cases.colonnes.map((c) => c.largeur), devis.cases.colonnes.map((c) => c.largeur), "les mesures du devis ont bougé");
  assert.equal(f.lignes, devis.lignes, "les lignes du devis ont changé");
  assert.equal(formeDeLaFacture(null), null, "sans tableau au devis, la facture n'en a pas");
  // Ce qu'elle doit porter en plus, la page l'ajoute : le net à payer.
  assert.ok(donnees(tableauImprime(f, FAC).totaux).includes("net"));
  assert.ok(!donnees(tableauImprime(devis, ORD).totaux).includes("net"), "le devis imprime un net à payer");
  // Son tableau à elle, quand il part de celui-ci, le porte déjà.
  assert.ok(donnees(avecCeQuIlDoitPorter(f, FAC).totaux).includes("net"));
  // Ce qu'elle facture s'ajoute à sa place, sans rien prendre aux cinq cases du devis.
  assert.deepEqual(donnees(tableauImprime(f, FAC).cases), ["numero", "date", "echeance", null, "travaux", "operations"]);
});

cas("un devis à six cases : « Opérations » prend sur sa facture la case vide, jamais l'échéance ni la date des travaux ; sans case vide, la plus large de celles qui ne s'imposent pas", () => {
  const colonne = (titre: string, donnee: string | null, largeur: number) => ({ titre, donnee, largeur });
  const devis = (cases: ReturnType<typeof colonne>[]): FormeEnCases => ({ ...formeDeLAppli(ORD), cases: { hauteur: 30, colonnes: cases } });
  const six = devis([
    colonne("N°", "numero", 60), colonne("Le", "date", 50), colonne("Valable jusqu'au", "validite", 110),
    colonne("Début", "debut", 120), colonne("Durée", "duree", 70), colonne("Objet", "titre", 100),
  ]);
  const f = formeDeLaFacture(six);
  assert.ok(f);
  const imprimees = tableauImprime(f, FAC).cases.colonnes;
  assert.deepEqual(imprimees.map((c) => c.donnee), ["numero", "date", "echeance", "travaux", "operations", "titre"], "« Opérations » a pris une case remplie");
  assert.equal(imprimees[4].titre, "Opérations");
  // Sans case vide, ce qui ne s'impose pas cède sa place, le plus large d'abord : les trois qu'elle doit porter restent.
  const pleine = devis([
    colonne("N°", "numero", 60), colonne("Le", "date", 50), colonne("Valable jusqu'au", "validite", 110),
    colonne("Début", "debut", 120), colonne("Objet", "titre", 70), colonne("Objet bis", "titre", 100),
  ]);
  const sansVide = tableauImprime(formeDeLaFacture(pleine)!, FAC).cases.colonnes.map((c) => c.donnee);
  assert.deepEqual(sansVide, ["numero", "date", "echeance", "operations", "titre", "titre"]);
});

cas("le tableau de l'appli pour une facture : ses cases et ses totaux, et la TVA tient à côté des totaux", () => {
  const f = formeDeLAppli(FAC);
  // Ce qu'elle facture y est, comme ce qu'elle doit porter d'autre : il le règle (son intitulé, sa largeur).
  assert.deepEqual(donnees(f.cases), ["numero", "date", "echeance", "travaux", "devis", "operations"]);
  assert.ok(largeur(f.cases) <= LARGEUR_UTILE + 0.01, "ses six cases débordent la page");
  assert.deepEqual(donnees(f.totaux), ["ht", "tva", "ttc", "acompte", "net"]);
  assert.ok(largeur(f.tva) + ECART_DES_PARTIES + largeur(f.totaux) <= LARGEUR_UTILE + 0.01, "la TVA et les totaux débordent la page");
  assert.equal(titreDeLAppli("totaux", "net", "facture"), "Net à payer");
  assert.equal(titreDeLAppli("totaux", "net", "devis"), null, "le devis n'a pas de net à payer");
  assert.equal(titreDeLAppli("totaux", "acompte", "devis"), "Acompte");
});

cas("la situation d'une pièce qui part : sa remise se lit sur son pourcentage, devis ou facture", () => {
  const base = { franchise: false, sansTva: false, mainDoeuvre: false, operations: true };
  assert.equal(situationDeLaPiece("facture", { ...base, reductionPourcent: "10" }).remise, true);
  assert.equal(situationDeLaPiece("devis", { ...base, reductionPourcent: null }).remise, false);
  assert.equal(situationDeLaPiece("facture", { ...base, reductionPourcent: null }).document, "facture");
});

console.log(`\n${reussis} cas vérifiés${echecs.length ? `, ${echecs.length} en échec` : ""}.`);
if (echecs.length) process.exit(1);
