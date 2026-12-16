import assert from "node:assert/strict";
import { lireReponseAllure, SYSTEME, typographieDepuisNom } from "../src/server/ai/services/lire-allure-devis";
import { TYPOGRAPHIES } from "../src/lib/allure-documents";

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

const BON = `{"fond":"#FAF9F5","accent":"#2F3B2F","police":{"empattements":true,"nom":"EB Garamond"},"conditions":{"validite_jours":30,"acompte_pourcent":30,"delai_paiement_jours":45,"moyens_paiement":"Virement, chèque","penalites":true,"pied":"Bien à vous, Eden Nature"}}`;

cas("un objet propre se lit entièrement", () => {
  const r = lireReponseAllure(BON);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.allure.fond, "#faf9f5");
  assert.equal(r.allure.accent, "#2f3b2f");
  assert.equal(r.allure.typographie, "eb-garamond");
  assert.equal(r.allure.conditions.validiteJours, 30);
  assert.equal(r.allure.conditions.acomptePourcent, "30");
  assert.equal(r.allure.conditions.delaiPaiementJours, 45);
  assert.equal(r.allure.conditions.moyensPaiement, "virement, chèque");
  assert.equal(r.allure.conditions.rappelerPenalites, true);
  assert.equal(r.allure.conditions.textePied, "Bien à vous, Eden Nature");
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
  assert.equal(fond({ present: false, cadre: [150, 300, 850, 700], meme_dessin_que_logo: true }), null, "pas de fond");
  // Pas de logo découpé, pas de dessin à poser en fond.
  assert.equal(fond({ present: true, cadre: [150, 300, 850, 700], meme_dessin_que_logo: true }, { etat: "emplacement" }), null);
});

cas("la réserve commence par une majuscule, finit par un point, et ne parle plus du logo", () => {
  const r = lireReponseAllure(`{"fond":null,"accent":null,"police":{"nom":"une linéale quelconque"},"conditions":{}}`);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.allure.reserve, "Les couleurs n’ont pas pu être lues, la police n’a pas été reconnue, à choisir à la main.");
  const propre = avecLogo({ etat: "logo", cadre: [60, 40, 290, 160] });
  assert.ok(propre.ok && propre.allure.reserve === null, `réserve : ${propre.ok && propre.allure.reserve}`);
});

cas("une police non reconnue ne pose AUCUNE typographie, et se dit", () => {
  const r = lireReponseAllure(
    `{"fond":"#ffffff","accent":"#333333","police":{"empattements":false,"nom":"une linéale quelconque"},"conditions":{}}`
  );
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.allure.typographie, null);
  assert.ok(r.allure.reserve && /police/i.test(r.allure.reserve), `réserve : ${r.allure.reserve}`);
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
  assert.ok(r.allure.reserve && /couleur/i.test(r.allure.reserve), `réserve : ${r.allure.reserve}`);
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
const piedLu = (pied: string) => {
  const r = avec({ pied });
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
  ["la mention de franchise", "TVA non applicable, art. 293 B du CGI"],
  ["l'assurance décennale", "Assurance décennale n° 123456, Axa"],
  ["des coordonnées bancaires à remplir", "Nom + Prénom entrepreneur Détails bancaires Directeur:"],
] as const) {
  cas(`un bas de page qui porte ${nom} n'est PAS repris, et c'est dit`, () => {
    const a = piedLu(pied);
    assert.equal(a?.conditions.textePied, null, `repris : ${a?.conditions.textePied}`);
    assert.ok(a?.reserve && /bas de page/i.test(a.reserve), `réserve : ${a?.reserve}`);
  });
}

// Ce que le devis de Cause imprime DÉJÀ, à sa place : l'encadré « Bon pour
// accord », la validité, le délai et les pénalités, le numéro de page. Recopié en
// bas de page, il se lirait deux fois, et parfois en se contredisant (une
// validité de 30 jours en bas, de 60 au-dessus). Relevé dans les vraies réponses
// du 16 décembre.
for (const pied of [
  "Page 1/2",
  "Page 1",
  "Devis D202402-2 | Page 1/1",
  "Signature du client",
  "Bon pour accord",
  "A Mention Nom Signature",
  "Veuillez retourner le devis signé, daté avec la mention : \"Bon pour accord\"",
  "Ce devis est valable 30 jours à compter de sa date de réalisation.",
  "Règlement à réception de la facture",
  "La facture devra être payée à réception.",
  "Pénalités de retard : trois fois le taux d'intérêt légal",
  "La présente commande est soumise aux conditions générales de vente présentes au verso.",
]) {
  cas(`« ${pied} » est déjà sur le devis : rien n'est repris`, () => {
    assert.equal(piedLu(pied)?.conditions.textePied, null);
  });
}

cas("une formule à lui, sans coordonnées, est reprise telle quelle", () => {
  assert.equal(piedLu("Merci de votre confiance.")?.conditions.textePied, "Merci de votre confiance.");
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

cas("un genre seul (« serif ») n'est PAS une police : null", () => {
  assert.equal(typographieDepuisNom("serif"), null);
  assert.equal(typographieDepuisNom("une police avec empattements"), null);
  assert.equal(typographieDepuisNom(null), null);
});

if (echecs > 0) {
  console.error(`\n❌ ${echecs} échec(s).`);
  process.exit(1);
}
console.log("\n✅ Lecture d'allure — 0 échec(s).");
