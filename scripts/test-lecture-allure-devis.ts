import assert from "node:assert/strict";
import { lireReponseAllure, SYSTEME, typographieDepuisNom } from "../src/server/ai/services/lire-allure-devis";
import { TYPOGRAPHIES } from "../src/lib/allure-documents";
import { TEXTE_LONGUEUR_MAX, TEXTES_AU_PLUS } from "../src/lib/places-du-papier";

// Ce que le modèle répond quand il regarde la photo d'un devis, et ce qu'on en
// tire pour l'allure. **C'est ici que vivent les pièges**, pas dans l'appel
// réseau : un modèle qui rend une couleur mal écrite, une police qu'il croit
// reconnaître, un acompte à 300 %, ou qui entoure son objet d'une phrase.
//
// **L'appel au fournisseur de vision n'est PAS éprouvé ici** (aucune clé) : il
// se prouve sur le banc du patron, avec un vrai devis, comme la dictée.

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

console.log("=== Lire l'allure d'un devis photographié ===\n");

/** Ce que l'écran lira : la phrase se compose à l'écriture (`reprendreAllureLue`). */
const reserve = (a: { reserves: readonly string[]; reservesDesMentions: readonly string[] }) =>
  [...a.reserves, ...a.reservesDesMentions].join(", ");

const BON = `{"fond":"#FAF9F5","accent":"#2F3B2F","police":{"empattements":true,"nom":"EB Garamond"},"conditions":{"validite_jours":30,"acompte_pourcent":30,"delai_paiement_jours":45,"moyens_paiement":"Virement, chèque","penalites":true},"phrases":[{"texte":"Bien à vous, Eden Nature","cadre":[120,900,880,930],"couleur":"#2E7D32","police":"Lora","gras":true,"italique":false,"centree":true}]}`;

cas("un objet propre se lit entièrement", () => {
  const r = lireReponseAllure(BON);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  // Un fond clair est le papier : il ne se reprend pas (17 décembre 2026, plus bas).
  assert.equal(r.allure.fond, null);
  assert.equal(r.allure.accent, "#2f3b2f");
  assert.equal(r.allure.typographie, "eb-garamond");
  assert.equal(r.allure.conditions.validiteJours, 30);
  assert.equal(r.allure.conditions.acomptePourcent, "30");
  assert.equal(r.allure.conditions.delaiPaiementJours, 45);
  // Rangé dans l'un des trois choix, comme les pastilles l'écrivent (18 septembre 2026).
  assert.equal(r.allure.conditions.moyensPaiement, "virement, chèque");
  assert.equal(r.allure.conditions.rappelerPenalites, true);
  // Sa phrase se pose sur la page, à sa place : elle n'est plus recopiée dans
  // ses notes (sa planche validée du 27 décembre 2026).
  assert.equal(r.allure.conditions.textePied, undefined);
  assert.deepEqual(r.allure.phrases, [
    { valeur: "Bien à vous, Eden Nature", cadre: [0.12, 0.9, 0.88, 0.93], couleur: "#2e7d32", famille: "lora", gras: true, italique: false, centree: true },
  ]);
});

cas("un modèle qui rend encore un « pied » ne le recopie plus dans ses notes", () => {
  const r = lireReponseAllure(`{"fond":null,"accent":"#2F3B2F","police":{"nom":"Inter"},"conditions":{"pied":"Merci de votre confiance."}}`);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.allure.conditions.textePied, undefined);
  assert.deepEqual(r.allure.phrases, []);
});

// **Le logo, depuis sa planche validée du 16 décembre 2026**
// (`appli/soignee/photo-reprend-le-logo.html`) : le modèle désigne où il est,
// en millièmes ; le téléphone le découpe (`test-logo-de-la-photo.ts`). Avant,
// la réserve disait « le logo n’est pas repris » sur chaque photo.
const avecLogo = (logo: unknown, fond?: unknown) =>
  lireReponseAllure(
    JSON.stringify({ fond: "#ffffff", accent: "#1f3a5f", police: { nom: "Inter" }, conditions: {}, logo, fond_de_page: fond })
  );

cas("un vrai logo se lit en cadre, des millièmes à la fraction de page", () => {
  const r = avecLogo({ etat: "logo", cadre: [60, 40, 290, 160] });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.allure.logo, [0.06, 0.04, 0.29, 0.16]);
});

cas("une case « Votre logo ici », ou pas de logo, ne donne aucun cadre", () => {
  // Le banc : un cadre peut accompagner « emplacement » ; il ne se découpe pas.
  for (const etat of ["emplacement", "aucun"]) {
    const r = avecLogo({ etat, cadre: [60, 40, 290, 160] });
    assert.ok(r.ok && r.allure.logo === null, `${etat} : ${r.ok && JSON.stringify(r.allure.logo)}`);
  }
  const sans = lireReponseAllure(BON);
  assert.ok(sans.ok && sans.allure.logo === null, "une réponse sans logo");
});

cas("un cadre de logo illisible ne donne aucun cadre, et ne fait pas tomber la lecture", () => {
  for (const cadre of [null, [290, 40, 60, 160], [60, 40, 2900, 160], ["60", 40, 290, 160], [60, 40, 290]]) {
    const r = avecLogo({ etat: "logo", cadre });
    assert.equal(r.ok, true, JSON.stringify(cadre));
    if (!r.ok) return;
    assert.equal(r.allure.logo, null, JSON.stringify(cadre));
    assert.equal(r.allure.accent, "#1f3a5f", "le reste se lit quand même");
  }
});

cas("le fond de page se reprend seulement s'il est le dessin du logo", () => {
  const fond = (f: unknown, logo: unknown = { etat: "logo", cadre: [60, 40, 290, 160] }) => {
    const r = avecLogo(logo, f);
    return r.ok ? r.allure.fondDeLaPage : "refusé";
  };
  assert.deepEqual(fond({ present: true, cadre: [150, 300, 850, 700], meme_dessin_que_logo: true }), [0.15, 0.3, 0.85, 0.7]);
  // Une autre image en filigrane : on ne la découpe pas, on n'en a pas l'image.
  assert.equal(fond({ present: true, cadre: [150, 300, 850, 700], meme_dessin_que_logo: false }), null, "autre dessin");
  assert.equal(fond({ present: true, cadre: [150, 300, 850, 700], meme_dessin_que_logo: null }), null, "on ne sait pas");
  // Sa planche validée le 27 décembre 2026 : une page sans fond le dit, pour éteindre le sien.
  assert.equal(fond({ present: false, cadre: [150, 300, 850, 700], meme_dessin_que_logo: true }), "aucun", "pas de fond");
  assert.equal(fond({ cadre: [150, 300, 850, 700] }), null, "une réponse muette n'est pas une page sans fond");
  assert.equal(fond({ present: false }, { etat: "aucun" }), "aucun", "une page sans fond n'a besoin d'aucun logo pour se dire");
  // Pas de logo découpé, pas de dessin à poser en fond.
  assert.equal(fond({ present: true, cadre: [150, 300, 850, 700], meme_dessin_que_logo: true }, { etat: "emplacement" }), null);
});

cas("la réserve dit ce qui manque, et ne parle plus du logo", () => {
  const r = lireReponseAllure(`{"fond":null,"accent":null,"police":{"nom":"une linéale quelconque"},"conditions":{}}`);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(reserve(r.allure), "les couleurs n’ont pas pu être lues, la police n’a pas été reconnue, à choisir à la main");
  const propre = avecLogo({ etat: "logo", cadre: [60, 40, 290, 160] });
  assert.ok(propre.ok && propre.allure.reserves.length === 0, `réserve : ${propre.ok && reserve(propre.allure)}`);
});

cas("une police non reconnue ne pose AUCUNE typographie, et se dit", () => {
  const r = lireReponseAllure(
    `{"fond":"#ffffff","accent":"#333333","police":{"empattements":false,"nom":"une linéale quelconque"},"conditions":{}}`
  );
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.allure.typographie, null);
  assert.ok(/police/i.test(reserve(r.allure)), `réserve : ${reserve(r.allure)}`);
});

cas("une couleur mal écrite vaut null, pas une couleur au hasard", () => {
  const r = lireReponseAllure(`{"fond":"bleu clair","accent":"#2f3b2f","police":{"nom":null},"conditions":{}}`);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.allure.fond, null);
  assert.equal(r.allure.accent, "#2f3b2f");
});

cas("aucune couleur lisible se dit en réserve", () => {
  const r = lireReponseAllure(`{"fond":null,"accent":null,"police":{"nom":"Inter"},"conditions":{}}`);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.ok(/couleur/i.test(reserve(r.allure)), `réserve : ${reserve(r.allure)}`);
});

cas("un acompte hors bornes tombe (300 % n'existe pas)", () => {
  const r = lireReponseAllure(`{"fond":"#ffffff","accent":"#000000","police":{"nom":"Inter"},"conditions":{"acompte_pourcent":300}}`);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.allure.conditions.acomptePourcent, null);
});

cas("un texte sans objet JSON est refusé proprement", () => {
  const r = lireReponseAllure("Je n'ai pas réussi à lire ce document.");
  assert.equal(r.ok, false);
});

cas("le modèle qui entoure son objet d'une phrase est quand même lu", () => {
  const r = lireReponseAllure(`Voici : {"fond":"#ffffff","accent":"#000000","police":{"nom":"Lato"},"conditions":{}} — voilà.`);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.allure.typographie, "lato");
});

cas("le papier d'une photo ne devient pas son fond : un fond clair ne se reprend pas", () => {
  // 5 photos de papier BLANC sur 7 se lisaient crème ou gris (`docs/essais-
  // photo-reprend-le-logo.md` §5) : la lumière teinte le papier, et la photo
  // repeignait tous ses devis d'une couleur qu'il n'a pas choisie. Un fond
  // clair est un papier, pas un réglage : il garde le sien, comme pour
  // « Page 1 », sans bruit. Un fond sombre, lui, ne se confond pas avec un papier.
  for (const fond of ["#FFFFFF", "#f2ece0", "#ece9e1", "#e9e6df", "#faf9f5"]) {
    const r = lireReponseAllure(`{"fond":"${fond}","accent":"#2f3b2f","police":{"nom":null},"conditions":{}}`);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.allure.fond, null, `fond repris : ${fond}`);
    assert.equal(r.allure.accent, "#2f3b2f");
    assert.doesNotMatch(reserve(r.allure), /couleur|fond/, `réserve inutile pour ${fond}`);
  }
  const sombre = lireReponseAllure(`{"fond":"#1c2b1c","accent":"#c9a45c","police":{"nom":null},"conditions":{}}`);
  assert.equal(sombre.ok, true);
  if (!sombre.ok) return;
  assert.equal(sombre.allure.fond, "#1c2b1c");
});

console.log("\n=== Ni l'identité, ni l'IBAN d'une entreprise lus sur la photo ===\n");

// **Mesuré le 16 décembre 2026** (`docs/essais-photo-reprend-le-logo.md`, §5) :
// la lecture de production, rejouée sur 25 devis, recopiait le bas de page tel
// quel, donc le SIRET, l'adresse, le RCS de l'entreprise photographiée (8 sur
// 25), et mettait un IBAN complet dans « moyens de paiement » (5 sur 25). Ces
// lignes s'impriment sur chaque devis : son client y aurait lu l'identité, ou
// le compte, d'un autre. Les cas ci-dessous reprennent ces réponses, avec des
// numéros inventés.
const avec = (conditions: Record<string, unknown>) =>
  lireReponseAllure(
    JSON.stringify({ fond: "#ffffff", accent: "#1f3a5f", police: { nom: null }, conditions })
  );
/** Une phrase lue en bas de page, ou d'autres passées telles quelles. */
const avecPhrases = (phrases: unknown) =>
  lireReponseAllure(JSON.stringify({ fond: "#ffffff", accent: "#1f3a5f", police: { nom: null }, conditions: {}, phrases }));
const CADRE = [100, 900, 900, 930];
const phraseLue = (texte: string) => {
  const r = avecPhrases([{ texte, cadre: CADRE }]);
  assert.equal(r.ok, true);
  return r.ok ? r.allure : null;
};

for (const [nom, pied] of [
  ["un SIRET", "SAS Bâti Rénov, SIRET 123 456 789 00012"],
  ["un SIREN seul", "Entreprise individuelle 123456789"],
  ["un RCS et un capital", "SARL Dupont au capital de 5 000 €, RCS Nantes 123 456 789"],
  ["une adresse", "Rénovia, 12 rue des Peupliers, 44000 Nantes"],
  ["un téléphone", "Contact : 06 12 34 56 78"],
  ["un e-mail", "contact@renovia.example"],
  ["un site", "www.renovia.example"],
  ["un numéro de TVA", "N° TVA intracommunautaire FR12123456789"],
  ["un IBAN", "IBAN FR76 3000 6000 0112 3456 7890 189, BIC AGRIFRPP"],
  ["l'assurance décennale", "Assurance décennale n° 123456, Axa"],
  ["des coordonnées bancaires à remplir", "Nom + Prénom entrepreneur Détails bancaires Directeur:"],
] as const) {
  cas(`une phrase qui porte ${nom} n'est PAS reprise, et c'est dit`, () => {
    const a = phraseLue(pied);
    assert.deepEqual(a?.phrases, [], `reprise : ${a?.phrases[0]?.valeur}`);
    assert.match(a ? reserve(a) : "", /une phrase n’est pas reprise \(elle portait les coordonnées d’une entreprise\)/);
  });
}

// Ce que le devis de Cause imprime DÉJÀ, à sa place : le numéro de page,
// l'encadré « Bon pour accord », le cachet. Relevé dans les vraies réponses du
// 16 décembre. Seul, il tombe sans bruit : rien n'est perdu.
for (const pied of [
  "Page 1/2",
  "Page 1",
  "1/2",
  "Signature du client",
  "Bon pour accord",
  "Cachet de l'entreprise",
  "Pour l’entreprise :",
  "Lu et approuvé, bon pour accord",
]) {
  cas(`« ${pied} » est déjà sur le devis : rien n'est repris, sans bruit`, () => {
    const a = phraseLue(pied);
    assert.deepEqual(a?.phrases, []);
    assert.doesNotMatch(a ? reserve(a) : "", /phrase/);
  });
}

// Au milieu d'autre chose, il tombe aussi (« Page 1/2 » imprimé sur chaque
// page mentirait), et il se dit : « Merci de votre confiance » partirait
// sinon en silence (la revue de la fusion du 21 décembre 2026).
for (const pied of [
  "Devis D202402-2 | Page 1/1",
  "A Mention Nom Signature",
  "Veuillez retourner le devis signé, daté avec la mention : \"Bon pour accord\"",
  "Merci de votre confiance. Page 1/2",
]) {
  cas(`« ${pied} » n'est pas repris, et c'est dit`, () => {
    const a = phraseLue(pied);
    assert.deepEqual(a?.phrases, []);
    assert.match(a ? reserve(a) : "", /une phrase n’est pas reprise \(elle redisait la signature ou le numéro de page/);
  });
}

// **La validité, le paiement ou les pénalités écrits en phrase se
// reprennent** : sa décision du 17 décembre 2026 sur le bas de page (« La 1
// avec la possibilité de tout modifier ou supprimer »,
// `docs/lot-photo-d-un-devis.md`). La consigne les range dans les conditions ;
// un modèle qui en fait une phrase la pose, et il la retire d'un toucher.
for (const pied of [
  "Ce devis est valable 30 jours à compter de sa date de réalisation.",
  "Règlement à réception de la facture",
  "La facture devra être payée à réception.",
  "Pénalités de retard : trois fois le taux d'intérêt légal",
  "La présente commande est soumise aux conditions générales de vente présentes au verso.",
]) {
  cas(`« ${pied} » se pose : il la retire d'un toucher sur « Placer mon logo »`, () => {
    assert.equal(phraseLue(pied)?.phrases[0]?.valeur, pied);
  });
}

cas("une formule à lui, sans coordonnées, est reprise telle quelle", () => {
  assert.equal(phraseLue("Merci de votre confiance.")?.phrases[0]?.valeur, "Merci de votre confiance.");
});

console.log("\n=== Ses phrases, chacune à sa place ===\n");

cas("plusieurs phrases se lisent chacune, dans l'ordre, et la police inconnue reste celle du document", () => {
  const r = avecPhrases([
    { texte: "Votre jardin, notre métier", cadre: [60, 40, 400, 60], couleur: "vert", police: "Comic Sans" },
    { texte: "Pensez à l'arrosage avant l'hiver", cadre: [100, 700, 900, 720], couleur: "#1B5E20", italique: true },
  ]);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(
    r.allure.phrases.map((p) => [p.valeur, p.couleur, p.famille, p.italique, p.gras, p.centree]),
    [
      ["Votre jardin, notre métier", null, null, false, false, false],
      ["Pensez à l'arrosage avant l'hiver", "#1b5e20", null, true, false, false],
    ]
  );
  assert.doesNotMatch(reserve(r.allure), /phrase/);
});

cas("une phrase sans cadre lisible ne se pose pas au hasard, et se dit", () => {
  for (const cadre of [null, [10, 20], [900, 900, 100, 100], "partout"]) {
    const r = avecPhrases([{ texte: "Merci de votre confiance", cadre }]);
    assert.equal(r.ok, true);
    if (!r.ok) continue;
    assert.deepEqual(r.allure.phrases, [], JSON.stringify(cadre));
    assert.match(reserve(r.allure), /une phrase n’est pas reprise \(on ne voyait pas où elle était\)/);
  }
});

cas(`au plus ${TEXTES_AU_PLUS} phrases : les suivantes se disent, comptées`, () => {
  const r = avecPhrases(Array.from({ length: TEXTES_AU_PLUS + 2 }, (_, i) => ({ texte: `Phrase ${i + 1}`, cadre: [100, 100 + i * 50, 600, 130 + i * 50] })));
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.allure.phrases.length, TEXTES_AU_PLUS);
  assert.equal(r.allure.phrases.at(-1)?.valeur, `Phrase ${TEXTES_AU_PLUS}`, "les plus hautes d'abord");
  assert.match(reserve(r.allure), new RegExp(`2 phrases ne sont pas reprises \\(${TEXTES_AU_PLUS} au plus sur la page\\)`));
});

cas(`une phrase de plus de ${TEXTE_LONGUEUR_MAX} caractères ne se coupe pas : elle se dit`, () => {
  const longue = `Nous vous remercions ${"vraiment ".repeat(14)}de votre confiance.`;
  assert.ok(longue.length > TEXTE_LONGUEUR_MAX);
  const a = phraseLue(longue);
  assert.deepEqual(a?.phrases, []);
  assert.match(a ? reserve(a) : "", new RegExp(`elle passait ${TEXTE_LONGUEUR_MAX} caractères`));
  assert.equal(phraseLue("x".repeat(TEXTE_LONGUEUR_MAX))?.phrases.length, 1, "à la limite, elle passe");
});

cas("deux phrases refusées pour la même raison se disent une fois, comptées ; la TVA, une fois", () => {
  const r = avecPhrases([
    { texte: "SIRET 512 345 678 00021", cadre: CADRE },
    { texte: "Tél. 01 46 12 34 56", cadre: CADRE },
    { texte: "TVA non applicable, art. 293 B du CGI", cadre: CADRE },
    { texte: "TVA non applicable article 293B du Code général des impôts", cadre: CADRE },
    { texte: "Merci", cadre: CADRE },
  ]);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.allure.phrases.map((p) => p.valeur), ["Merci"]);
  assert.deepEqual(r.allure.reserves.filter((x) => /phrase|TVA/.test(x)), [
    "2 phrases ne sont pas reprises (elles portaient les coordonnées d’une entreprise)",
    "la mention de TVA n’est pas reprise (elle suit vos réglages de TVA)",
  ]);
});

cas("des phrases rendues de travers ne font pas tomber la lecture", () => {
  for (const phrases of [null, "Merci", 12, [null, 3, "x", { texte: 4, cadre: CADRE }, { cadre: CADRE }]]) {
    const r = avecPhrases(phrases);
    assert.equal(r.ok, true, JSON.stringify(phrases));
    if (r.ok) assert.deepEqual(r.allure.phrases, [], JSON.stringify(phrases));
  }
});

cas("les réserves des phrases valent pour la facture aussi : elles ne sont pas des mentions", () => {
  const a = phraseLue("SIRET 512 345 678 00021");
  assert.ok(a?.reserves.some((x) => /phrase/.test(x)));
  assert.ok(!a?.reservesDesMentions.some((x) => /phrase/.test(x)));
});

cas("la consigne demande ses phrases, et plus le bas de page", () => {
  assert.match(SYSTEME, /- phrases \(liste\)/);
  assert.doesNotMatch(SYSTEME, /"pied"/);
});

for (const [nom, moyens] of [
  ["un IBAN complet", "IBAN : FR76 3000 6000 0112 3456 7890 189 / BIC : AGRIFRPP"],
  ["des coordonnées bancaires vides", "Coordonnées bancaires : IBAN :"],
  ["« IBAN / BIC »", "IBAN / BIC"],
] as const) {
  cas(`« moyens de paiement » qui porte ${nom} ne s'écrit pas`, () => {
    const r = avec({ moyens_paiement: moyens });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.allure.conditions.moyensPaiement, null);
  });
}

cas("les moyens lus deviennent un choix de SA liste, jamais un texte recopié", () => {
  // La liste des réglages (`MOYENS_ACCEPTES`, sa décision du 18 septembre) :
  // la photo était la dernière porte qui écrivait un texte libre dans cette
  // case.
  const lus = (m: unknown) => {
    const r = avec({ moyens_paiement: m });
    return r.ok ? r.allure.conditions.moyensPaiement : "refus";
  };
  assert.equal(lus(["virement", "cheque"]), "virement, chèque");
  assert.equal(lus(["virement"]), "virement");
  assert.equal(lus(["especes", "cheque", "virement"]), "virement, chèque, espèces");
  assert.equal(lus("Virement, chèque"), "virement, chèque");
  assert.equal(lus("Virement bancaire : IBAN FR76 3000 6000 0112 3456 7890 189"), "virement");
  // Ce qui n'est pas dans sa liste ne s'invente pas : son réglage reste.
  assert.equal(lus(["cheque"]), null);
  assert.equal(lus(["carte"]), null);
  assert.equal(lus(null), null);
});

console.log("\n=== Rapprocher une police d'une des dix-sept ===\n");

// **Sa demande du 16 décembre 2026** : les familles de l'appli dans l'allure,
// pour qu'un devis fait sous Word retrouve sa police. Le modèle n'en nommait
// jamais aucune (100 réponses sur 100 « nom : null », la consigne exigeait la
// certitude) : il choisit désormais la plus proche DANS la liste, et un nom
// courant de Word mène à sa jumelle.
cas("la consigne propose chaque typographie de l'allure, par son nom", () => {
  for (const t of TYPOGRAPHIES) if (t.famille) assert.ok(SYSTEME.includes(t.famille), `absente : ${t.famille}`);
  assert.ok(!SYSTEME.includes("Arvo"), "Arvo n'habille pas un devis (pas de « € »)");
});

cas("les polices de Word mènent à leur jumelle", () => {
  assert.equal(typographieDepuisNom("Calibri"), "carlito");
  assert.equal(typographieDepuisNom("Calibri Light"), "carlito");
  assert.equal(typographieDepuisNom("Arial"), "arimo");
  assert.equal(typographieDepuisNom("Times New Roman"), "tinos");
  assert.equal(typographieDepuisNom("Cambria"), "caladea");
  assert.equal(typographieDepuisNom("Georgia"), "gelasio");
  assert.equal(typographieDepuisNom("Courier New"), "cousine");
  assert.equal(typographieDepuisNom("Carlito"), "carlito");
  assert.equal(typographieDepuisNom("Roboto"), "roboto");
});

cas("« Arial » n'est pas « Arial Narrow » : le nom exact passe avant le partiel", () => {
  assert.equal(typographieDepuisNom("Arial Narrow"), "archivo-narrow");
  assert.equal(typographieDepuisNom("arial"), "arimo");
});

cas("une famille qui n'habille pas un devis n'est pas posée", () => {
  assert.equal(typographieDepuisNom("Arvo"), null);
  assert.equal(typographieDepuisNom("Comic Sans"), null);
});



cas("un nom exact est reconnu", () => {
  assert.equal(typographieDepuisNom("Merriweather"), "merriweather");
  assert.equal(typographieDepuisNom("inter"), "inter");
});

cas("un nom partiel plausible est reconnu", () => {
  assert.equal(typographieDepuisNom("Garamond"), "eb-garamond");
  assert.equal(typographieDepuisNom("Archivo"), "archivo-narrow");
});

cas("une police RETIRÉE n'est pas approchée : elle se dit non reconnue", () => {
  // **Sa décision du 7 septembre 2026** : quatre familles retirées. Un devis
  // photographié dans l'une d'elles ne doit pas se voir attribuer la plus
  // ressemblante — ce serait repeindre ses documents d'après une photo, sans
  // qu'il l'ait choisi. La réserve le lui dit, et il choisit à la main.
  assert.equal(typographieDepuisNom("Playfair Display"), null);
  assert.equal(typographieDepuisNom("Libre Baskerville"), null);
});

// ─── CE QUI APPARTIENT À L'ENTREPRISE PHOTOGRAPHIÉE NE SE REPREND PAS ─────
//
// 16 décembre 2026, mesuré sur 25 vrais documents (`docs/essais-photo-reprend-
// le-logo.md` §5) : 8 bas de page rendaient le SIRET, l'adresse ou le RCS du
// document photographié, et 5 « moyens de paiement » un IBAN, dont un complet
// avec son BIC. L'action les écrit dans SES réglages, sans étape de plus : ses
// devis auraient porté l'identité d'une autre entreprise, et ses clients
// auraient payé sur le compte d'un autre.

const avecConditions = (conditions: Record<string, unknown>) => {
  const o = JSON.parse(BON) as Record<string, Record<string, unknown>>;
  return JSON.stringify({ ...o, conditions: { ...o.conditions, ...conditions } });
};
const lu = (conditions: Record<string, unknown>) => {
  const r = lireReponseAllure(avecConditions(conditions));
  assert.equal(r.ok, true);
  if (!r.ok) throw new Error("lecture refusée");
  return r.allure;
};

cas("un IBAN dans les moyens de paiement ne passe jamais : seul le choix reconnu reste", () => {
  for (const [moyens, attendu] of [
    ["Virement IBAN FR76 3000 6000 0112 3456 7890 189, BIC AGRIFRPP882", "virement"],
    ["Virement sur FR7630006000011234567890189", "virement"],
    ["Chèque ou virement (RIB sur demande : 30006 00001 12345678901 89)", "virement, chèque"],
    ["IBAN FR76 3000 6000 0112 3456 7890 189", null],
  ] as const) {
    assert.equal(lu({ moyens_paiement: moyens }).conditions.moyensPaiement, attendu, `« ${moyens} »`);
  }
});

cas("les moyens de paiement lus se rangent dans l'un des trois choix", () => {
  for (const [moyens, attendu] of [
    ["Virement, chèque", "virement, chèque"],
    ["Virement bancaire", "virement"],
    ["Virement, chèque ou espèces", "virement, chèque, espèces"],
  ] as const) {
    const a = lu({ moyens_paiement: moyens });
    assert.equal(a.conditions.moyensPaiement, attendu, `« ${moyens} »`);
    assert.doesNotMatch(reserve(a), /moyens de paiement/, `réserve inutile pour « ${moyens} »`);
  }
});

cas("des moyens hors des trois choix ne se reprennent pas, et se disent", () => {
  for (const moyens of ["Carte bancaire, virement à 30 jours", "Chèque à l'ordre de Les Jardins du Val", "Espèces"]) {
    const a = lu({ moyens_paiement: moyens });
    assert.equal(a.conditions.moyensPaiement, null, `repris : « ${moyens} »`);
    assert.match(reserve(a), /moyens de paiement/, `rien ne le dit pour « ${moyens} »`);
  }
});

cas("une phrase qui porte l'identité d'une entreprise n'est PAS reprise, et se dit", () => {
  for (const pied of [
    "SARL Les Jardins du Val, capital 10 000 €, RCS Nanterre 512 345 678",
    "SIRET 512 345 678 00021",
    "Les Jardins du Val, 12 rue des Lilas, 92000 Nanterre",
    "Tél. 01 46 12 34 56",
    "contact@jardins-du-val.fr",
    "N° TVA intracommunautaire FR12 512345678",
    "Merci de votre confiance. Jardins du Val, 06 12 34 56 78",
    "Les Jardins du Val, 3 allée des Pins",
    "Jardins du Val, 12 av. Foch",
    "Bien à vous, SARL Les Jardins du Val",
    "Jardins du Val, 78200 Mantes-la-Jolie",
  ]) {
    const a = phraseLue(pied);
    assert.deepEqual(a?.phrases, [], `reprise : « ${pied} »`);
    assert.match(a ? reserve(a) : "", /une phrase n’est pas reprise/, `rien ne le dit pour « ${pied} »`);
  }
});

cas("la mention de franchise de TVA ne se reprend pas d'une photo : elle suit ses réglages", () => {
  for (const pied of [
    "TVA non applicable, art. 293 B du CGI",
    "TVA non applicable article 293B du Code général des impôts",
    "TVA non applicable, article L. 233-3 du code des impositions sur les biens et services (CIBS).",
  ]) {
    const a = phraseLue(pied);
    assert.deepEqual(a?.phrases, [], `reprise : « ${pied} »`);
    assert.match(a ? reserve(a) : "", /TVA/, `rien ne le dit pour « ${pied} »`);
  }
});

cas("une phrase sans contenu (« Page 1 », « Signature ») tombe sans bruit", () => {
  for (const pied of ["Page 1", "Page 1/2", "page 2 sur 3", "Signature", "Bon pour accord", "Lu et approuvé"]) {
    const a = phraseLue(pied);
    assert.deepEqual(a?.phrases, [], `reprise : « ${pied} »`);
    assert.doesNotMatch(a ? reserve(a) : "", /phrase/, `réserve inutile pour « ${pied} »`);
  }
});

cas("une vraie formule se reprend telle quelle", () => {
  for (const pied of [
    "Bien à vous, Eden Nature",
    "Merci de votre confiance, à très bientôt",
    "Devis gratuit, valable un mois",
    "Nous restons à votre disposition pour tout renseignement.",
    // « sa », « ei », « entreprise » sont des mots de société pour un NOM
    // (`civilite.ts`) ; dans une phrase, ils n'en sont pas.
    "Merci de votre confiance et à bientôt pour sa réalisation",
    "Notre entreprise vous remercie de votre confiance",
    // Un mot qui CONTIENT « signée » n'est pas une signature, ni « 1/2 » au
    // milieu d'une phrase un numéro de page.
    "La date de passage désignée ensemble",
    "Entretien en 1/2 journée",
  ]) {
    assert.equal(phraseLue(pied)?.phrases[0]?.valeur, pied);
  }
});

cas("un genre seul (« serif ») n'est PAS une police : null", () => {
  assert.equal(typographieDepuisNom("serif"), null);
  assert.equal(typographieDepuisNom("une police avec empattements"), null);
  assert.equal(typographieDepuisNom(null), null);
});

// ─── Son devis en tableau (sa planche du 27 décembre 2026) ───────────────
const avecTableau = (tableau: unknown) => {
  const r = lireReponseAllure(JSON.stringify({ ...JSON.parse(BON), tableau }));
  assert.ok(r.ok);
  return r.allure.tableau;
};

cas("son tableau se lit partie par partie, ses intitulés tels qu'écrits, des millièmes aux points", () => {
  const t = avecTableau({
    cases: [{ titre: "N° devis", largeur: 150 }, { titre: "Date", largeur: 120 }],
    lignes: [{ titre: "Réf", largeur: 100 }, { titre: "Désignation", largeur: 500 }, { titre: "Montant H", largeur: 160 }],
    tva: null,
    totaux: [{ titre: "NET A PAYER", largeur: 200 }],
  });
  assert.ok(t);
  assert.deepEqual(t.lignes?.map((c) => c.titre), ["Réf", "Désignation", "Montant H"]);
  assert.ok(Math.abs((t.lignes?.[1].largeur ?? 0) - (500 * 595.28) / 1000) < 1e-6, "la largeur n'est pas ramenée en points");
  assert.equal(t.tva, undefined, "une case TVA absente s'invente");
  assert.deepEqual(t.totaux?.map((c) => c.titre), ["NET A PAYER"]);
});

cas("une case lue à la place de son intitulé se jette : jamais un montant pour titre", () => {
  const t = avecTableau({
    lignes: [{ titre: "Désignation", largeur: 500 }, { titre: "1 250,00 €", largeur: 150 }, { titre: "Qté", largeur: 80 }, { titre: "", largeur: 80 }],
  });
  assert.deepEqual(t?.lignes?.map((c) => c.titre), ["Désignation", "Qté"]);
});

cas("pas de tableau, des lignes d'une seule colonne, des largeurs absurdes : rien n'est repris", () => {
  assert.equal(avecTableau(null), null);
  assert.equal(avecTableau(undefined), null);
  assert.equal(avecTableau({ lignes: [{ titre: "Désignation", largeur: 900 }] }), null);
  assert.equal(avecTableau({ lignes: [{ titre: "A", largeur: -5 }, { titre: "B", largeur: 4000 }, { titre: "C", largeur: "80" }] }), null);
});

cas("la consigne demande les intitulés du tableau, jamais ce que les cases contiennent", () => {
  assert.match(SYSTEME, /tableau \(objet\|null\)/);
  assert.match(SYSTEME, /jamais ce que la case contient/);
});

cas("le cadre de chaque partie lue se relit comme celui du logo ; une partie non lue, ou un cadre illisible, n'en a pas", () => {
  const lignes = [{ titre: "Désignation", largeur: 500 }, { titre: "Montant H", largeur: 160 }];
  const cadresDe = (tableau: unknown) => {
    const r = lireReponseAllure(JSON.stringify({ ...JSON.parse(BON), tableau }));
    assert.ok(r.ok);
    return r.allure.cadresDuTableau;
  };
  assert.deepEqual(
    cadresDe({
      cases: [{ titre: "Date", largeur: 120 }],
      lignes,
      totaux: [{ titre: "NET A PAYER", largeur: 200 }],
      cadres: { cases: [60, 200, 550, 260], lignes: [60, 340, 940, 620], tva: [60, 660, 500, 740], totaux: [940, 660, 560, 740] },
    }),
    // La TVA n'a pas été lue ; le cadre des totaux est retourné.
    { cases: [0.06, 0.2, 0.55, 0.26], lignes: [0.06, 0.34, 0.94, 0.62] }
  );
  assert.deepEqual(cadresDe({ lignes, cadres: "partout" }), {});
  assert.deepEqual(cadresDe({ lignes }), {}, "une lecture sans cadres en invente");
  assert.deepEqual(cadresDe({ lignes: [lignes[0]], cadres: { lignes: [60, 340, 940, 620] } }), {}, "un tableau qui ne se reprend pas s'encadre");
  assert.match(SYSTEME, /"cadres" = le cadre qui serre chaque partie entière/);
});

if (echecs > 0) {
  console.error(`\n❌ ${echecs} échec(s).`);
  process.exit(1);
}
console.log("\n✅ Lecture d'allure — 0 échec(s).");
