import assert from "node:assert/strict";
import { lireReponseAllure, typographieDepuisNom } from "../src/server/ai/services/lire-allure-devis";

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
const reserve = (a: { reserves: readonly string[] }) => a.reserves.join(", ");

const BON = `{"fond":"#FAF9F5","accent":"#2F3B2F","police":{"empattements":true,"nom":"EB Garamond"},"conditions":{"validite_jours":30,"acompte_pourcent":30,"delai_paiement_jours":45,"moyens_paiement":"Virement, chèque","penalites":true,"pied":"Bien à vous, Eden Nature"}}`;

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
  assert.equal(r.allure.conditions.textePied, "Bien à vous, Eden Nature");
});

cas("le logo est TOUJOURS annoncé comme non repris", () => {
  const r = lireReponseAllure(BON);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.ok(/logo/i.test(reserve(r.allure)), `réserve : ${reserve(r.allure)}`);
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

console.log("\n=== Rapprocher une police d'une des cinq ===\n");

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

cas("un bas de page qui porte l'identité d'une entreprise n'est PAS repris, et se dit", () => {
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
    const a = lu({ pied });
    assert.equal(a.conditions.textePied, null, `repris : « ${pied} »`);
    assert.match(reserve(a), /bas de page/, `rien ne le dit pour « ${pied} »`);
  }
});

cas("la mention de franchise de TVA ne se reprend pas d'une photo : elle suit ses réglages", () => {
  for (const pied of [
    "TVA non applicable, art. 293 B du CGI",
    "TVA non applicable article 293B du Code général des impôts",
    "TVA non applicable, article L. 233-3 du code des impositions sur les biens et services (CIBS).",
  ]) {
    const a = lu({ pied });
    assert.equal(a.conditions.textePied, null, `repris : « ${pied} »`);
    assert.match(reserve(a), /TVA/, `rien ne le dit pour « ${pied} »`);
  }
});

cas("un bas de page sans contenu (« Page 1 », « Signature ») tombe sans bruit", () => {
  for (const pied of ["Page 1", "Page 1/2", "page 2 sur 3", "Signature", "Bon pour accord", "Lu et approuvé"]) {
    const a = lu({ pied });
    assert.equal(a.conditions.textePied, null, `repris : « ${pied} »`);
    assert.doesNotMatch(reserve(a), /bas de page/, `réserve inutile pour « ${pied} »`);
  }
});

cas("une vraie formule de bas de page se reprend telle quelle", () => {
  for (const pied of [
    "Bien à vous, Eden Nature",
    "Merci de votre confiance, à très bientôt",
    "Devis gratuit, valable un mois",
    "Nous restons à votre disposition pour tout renseignement.",
    // « sa », « ei », « entreprise » sont des mots de société pour un NOM
    // (`civilite.ts`) ; dans une phrase, ils n'en sont pas.
    "Merci de votre confiance et à bientôt pour sa réalisation",
    "Notre entreprise vous remercie de votre confiance",
  ]) {
    const a = lu({ pied });
    assert.equal(a.conditions.textePied, pied);
  }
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
