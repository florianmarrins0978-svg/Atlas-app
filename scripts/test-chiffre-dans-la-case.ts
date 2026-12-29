import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import LigneAcompte from "../src/app/chantiers/[id]/devis-complet/LigneAcompte";
import { ChiffreSaisi } from "../src/app/chantiers/[id]/devis-complet/ChampsDuDevis";
import { LigneRemise } from "../src/components/atlas/Remise";
import { chiffreLisible } from "../src/lib/chiffre-saisi";

// ═══════════════════════════════════════════════════════════════════════════
// UN CHIFFRE SE LIT EN ENTIER DANS SA CASE, ET COMME IL L'AURAIT ÉCRIT
// ═══════════════════════════════════════════════════════════════════════════
//
// Sa capture du 7 décembre 2026, sur l'écran du devis : « Acompte 30.0( % »,
// « Acompte à mi-parcours 50.0( % ». La base rend « 30.00 » (deux décimales),
// la case de l'acompte le montrait tel quel, et ses 36 px coupaient le
// dernier zéro. *« C'est des trucs qu'on avait déjà corrigés »* : la TVA et la
// remise relisaient leur chiffre, l'acompte, posé après, avait oublié.
//
// Ce que la suite tient :
//   A. la règle : « 30.00 » se relit « 30 », « 5.50 » « 5,5 » ;
//   B. la case de l'acompte montre « 30 », jamais « 30.00 » ;
//   C. un taux à virgule (« 33,33 ») tient dans sa case ;
//   D. la case de la remise, pareil ;
//   E. la quantité et le prix d'une ligne relisent « 45.00 » rendu par une
//      action (la main d'œuvre ajoutée le posait brut) ;
//   F. AUCUNE case chiffrée de l'appli n'a plus de largeur fixe sans dire
//      ici le plus long chiffre qu'elle porte, et ce chiffre y tient.
//
// **Sait échouer** : sur les cases d'avant (« 30.00 » tel quel, 36 px fixes),
// B, C, D et E tombent, et F nomme les huit cases de 36 à 80 px.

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

/** La case d'un rendu : sa valeur, et la largeur qu'elle se donne en `ch`. */
function caseDe(html: string, repere: string): { valeur: string; largeurCh: number | null; classes: string } {
  const balise = html.match(new RegExp(`<input[^>]*data-atlas="${repere}"[^>]*>`));
  assert.ok(balise, `aucune case data-atlas="${repere}"`);
  const valeur = balise[0].match(/value="([^"]*)"/)?.[1] ?? "";
  const largeur = balise[0].match(/width:\s*max\([^,]+,\s*([\d.]+)ch\)/);
  const classes = balise[0].match(/class="([^"]*)"/)?.[1] ?? "";
  return { valeur, largeurCh: largeur ? Number(largeur[1]) : null, classes };
}

/** Assez de place pour chaque signe : un chiffre ne dépasse pas un `ch`, une virgule moins. */
function tientDansSaCase(c: { valeur: string; largeurCh: number | null; classes: string }) {
  assert.ok(!/\bw-(\d+|\[[^\]]+\])/.test(c.classes), `la case garde une largeur fixe (${c.classes}) : « ${c.valeur} » y est coupé`);
  assert.ok(c.largeurCh !== null, "la case ne se donne aucune largeur à la mesure de son chiffre");
  assert.ok(c.largeurCh >= c.valeur.length, `« ${c.valeur} » dans ${c.largeurCh}ch : il est coupé`);
}

function acompte(tauxSaisi: string): string {
  return renderToStaticMarkup(
    React.createElement(LigneAcompte, {
      ligne: { rang: 1, moment: "à la signature", tauxCumule: "30", montant: "378.00" },
      tauxSaisi,
      fige: false,
      onChange: () => {},
      onFini: () => {},
      onRetirer: () => {},
    })
  );
}

test("A. la règle : « 30.00 » se relit « 30 », « 5.50 » « 5,5 », « 522.23 » « 522,23 »", () => {
  assert.equal(chiffreLisible("30.00"), "30");
  assert.equal(chiffreLisible("5.50"), "5,5");
  assert.equal(chiffreLisible("522.23"), "522,23");
  assert.equal(chiffreLisible(""), "");
  assert.equal(chiffreLisible("douze"), "douze", "ce qui n'est pas un chiffre ne se réécrit pas");
});

test("B. la case de l'acompte montre « 30 », jamais « 30.00 »", () => {
  const c = caseDe(acompte("30.00"), "taux-acompte");
  assert.equal(c.valeur, "30", `la case montre « ${c.valeur} »`);
});

test("C. un acompte de 33,33 % tient dans sa case", () => {
  tientDansSaCase(caseDe(acompte("33.33"), "taux-acompte"));
});

test("D. la case de la remise relit son chiffre, et il y tient", () => {
  const html = renderToStaticMarkup(
    React.createElement(LigneRemise, {
      pourcent: "12.50",
      montantRetire: "125.00",
      onChange: () => {},
      onFini: () => {},
    })
  );
  const c = caseDe(html, "taux-prix-accorde");
  assert.equal(c.valeur, "12,5", `la case montre « ${c.valeur} »`);
  tientDansSaCase(c);
});

test("E. la quantité et le prix d'une ligne relisent le chiffre rendu par une action", () => {
  const html = renderToStaticMarkup(
    React.createElement(ChiffreSaisi, {
      valeur: "45.00",
      onChange: () => {},
      onFini: () => {},
      placeholder: "0",
      aria: "Prix unitaire",
      fige: false,
      marqueLigne: "ligne-1",
    })
  );
  const valeur = html.match(/<input[^>]*data-prix-ligne="ligne-1"[^>]*value="([^"]*)"|<input[^>]*value="([^"]*)"[^>]*data-prix-ligne="ligne-1"/);
  assert.ok(valeur, "la case du prix est introuvable");
  assert.equal(valeur[1] ?? valeur[2], "45");
});

// ─── F. LES CASES DE LARGEUR FIXE, TOUTES ────────────────────────────────────
//
// Une case chiffrée qui grandit avec son chiffre, c'est `ChampChiffre` avec
// sa `largeurMinimum`. Les autres ont une largeur fixe ; chacune est déclarée
// ici avec le plus long chiffre qu'elle doit montrer, et la suite le mesure.
// Une case neuve qui n'y est pas fait rougir : on la passe par `ChampChiffre`,
// ou l'on dit ici ce qu'elle porte au plus. Ainsi la case de 36 px qui coupait
// « 30.00 » ne peut plus naître sans qu'on l'ait regardée.
//
// La mesure est prudente : un chiffre compte 0,6 de sa taille de police (ou
// un `ch`), une virgule, un point ou une espace 0,32 (ou un demi `ch`).

type CaseFixe = { fichier: string; repere: string; plusLong: string; pourquoi: string };

const CASES_FIXES: CaseFixe[] = [
  { fichier: "src/app/chantiers/[id]/DevisDepuisDictee.tsx", repere: "aria-label={q.question}", plusLong: "99999", pourquoi: "une réponse à la dictée : un nombre de pieds, de mètres" },
  { fichier: "src/app/chantiers/[id]/devis-complet/ChampsDuDevis.tsx", repere: "data-prix-ligne={marqueLigne}", plusLong: "99999,99", pourquoi: "la quantité ou le prix d'une ligne, au téléphone ; au-delà, toute la colonne" },
  { fichier: "src/app/chantiers/[id]/devis-complet/RepriseDuDevis.tsx", repere: 'aria-label="Autre pourcentage"', plusLong: "99,9", pourquoi: "une hausse de reprise, une décimale (numeric(4,1))" },
  { fichier: "src/app/chantiers/[id]/prix/PrixClient.tsx", repere: 'aria-label="Montant de la ligne, en euros"', plusLong: "99 999,99", pourquoi: "le montant d'une ligne, écrit par `enMontant`" },
  { fichier: "src/app/clients/[id]/contrat/ContratClient.tsx", repere: "Prix du passage de", plusLong: "9999,99", pourquoi: "le prix d'un passage d'entretien" },
  { fichier: "src/app/design/prix/page.tsx", repere: 'type="number"', plusLong: "99999", pourquoi: "la page de démonstration du dessin, des montants entiers" },
  { fichier: "src/app/reglages/documents/pieces.tsx", repere: "bornes.min", plusLong: "365", pourquoi: "un pourcentage ou un nombre de jours entier, borné" },
  { fichier: "src/app/reglages/equipe/zones/ZonesDeDeplacement.tsx", repere: "jusqu’à combien de km", plusLong: "999", pourquoi: "des kilomètres" },
  { fichier: "src/app/reglages/fournisseurs/FournisseursPartenaires.tsx", repere: "aria-label={ariaLabel}", plusLong: "999", pourquoi: "une marge en pour cent, entière" },
  { fichier: "src/app/reglages/notifications/NotificationsClient.tsx", repere: "Délai du rappel", plusLong: "999", pourquoi: "un délai entier, en jours" },
  { fichier: "src/app/termines/comptable/jours-travailles/JoursTravailles.tsx", repere: 'data-atlas="jours-saisis"', plusLong: "31,5", pourquoi: "des jours d'un mois, à la demi-journée" },
  { fichier: "src/app/termines/tva/EnAttenteDePaiement.tsx", repere: 'aria-label="Montant reçu, en euros"', plusLong: "99999,99", pourquoi: "un virement reçu" },
  { fichier: "src/components/atlas/FeuilleMainDoeuvre.tsx", repere: "Prix du jour par homme", plusLong: "9999,99", pourquoi: "le prix d'une journée" },
  // La feuille du devis et la carte de la dictée les montent toutes deux (16 décembre 2026).
  { fichier: "src/components/atlas/PartenairesDeLaMainOeuvre.tsx", repere: "Quantité, en", plusLong: "999,5", pourquoi: "des heures ou des jours d'un partenaire" },
  { fichier: "src/components/atlas/PartenairesDeLaMainOeuvre.tsx", repere: "Votre marge sur ce partenaire", plusLong: "999", pourquoi: "une marge en pour cent, entière" },
];

/**
 * Une classe nommée une fois dans le fichier (`const CASE_DE_LIGNE = "w-24 …"`,
 * `ChampsDuDevis.tsx`, que la case Réf. partage depuis le 28 décembre 2026) se
 * lit comme si elle était écrite dans la case : la mesure suit la largeur là où
 * elle est déclarée, au lieu d'exiger sa copie.
 */
function avecSesClassesNommees(corps: string, source: string): string {
  let lu = corps;
  for (const [, nom, classes] of source.matchAll(/^const ([A-Z][A-Z0-9_]*) = "([^"]*)";$/gm)) lu = lu.replace(new RegExp(`\\b${nom}\\b`, "g"), `"${classes}"`);
  return lu;
}

/** Les cases chiffrées d'un fichier : `<input>` numériques, et `ChampChiffre` laissées à la mise en page. */
function casesChiffrees(source: string): string[] {
  const cases: string[] = [];
  for (const m of source.matchAll(/<(input|ChampChiffre)\b([\s\S]*?)\/>/g)) {
    const corps = avecSesClassesNommees(m[2], source);
    if (m[1] === "input" && !/inputMode="(decimal|numeric)"|type="number"/.test(corps)) continue;
    if (m[1] === "ChampChiffre" && !/largeurMinimum=\{null\}/.test(corps)) continue;
    cases.push(corps);
  }
  return cases;
}

/** La largeur fixe d'une case au téléphone (sans préfixe `sm:`), en px ou en ch. */
function largeurFixe(corps: string): { px: number } | { ch: number } | null {
  const m = corps.match(/(?<![\w:-])w-(\d+(?:\.\d+)?|\[(\d+(?:\.\d+)?)(px|ch|rem)\])/);
  if (!m) return null;
  if (!m[2]) return { px: Number(m[1]) * 4 };
  const n = Number(m[2]);
  return m[3] === "ch" ? { ch: n } : { px: m[3] === "rem" ? n * 16 : n };
}

function taillePolice(corps: string): number {
  const m = corps.match(/text-\[(\d+(?:\.\d+)?)px\]|fontSize:\s*"?(\d+(?:\.\d+)?)/);
  return m ? Number(m[1] ?? m[2]) : 16;
}

function margeInterieure(corps: string): number {
  const px = corps.match(/(?<![\w:-])(?:px|p)-(\d+(?:\.\d+)?)/);
  return px ? Number(px[1]) * 4 * 2 : 0;
}

function placeNecessaire(texte: string, unite: "em" | "ch"): number {
  return [...texte].reduce((t, c) => t + (/[0-9A-Za-z]/.test(c) ? (unite === "em" ? 0.6 : 1) : unite === "em" ? 0.32 : 0.5), 0);
}

test("F. aucune case chiffrée de largeur fixe ne coupe le plus long chiffre qu'elle porte", () => {
  const fichiers = execSync("git ls-files 'src/app/*.tsx' 'src/components/*.tsx'", { encoding: "utf8" }).trim().split("\n");
  const vues = new Set<CaseFixe>();
  const fautes: string[] = [];
  let mesurees = 0;
  for (const fichier of fichiers) {
    for (const corps of casesChiffrees(readFileSync(fichier, "utf8"))) {
      const largeur = largeurFixe(corps);
      if (!largeur) continue;
      mesurees++;
      const declarees = CASES_FIXES.filter((c) => c.fichier === fichier && corps.includes(c.repere));
      if (declarees.length !== 1) {
        fautes.push(
          `${fichier} : une case chiffrée de largeur fixe ${declarees.length ? "déclarée deux fois" : "non déclarée"} (${corps.trim().split("\n")[0]}…). Passe-la par ChampChiffre, ou déclare ici le plus long chiffre qu'elle porte.`
        );
        continue;
      }
      const d = declarees[0];
      vues.add(d);
      const tient =
        "ch" in largeur
          ? largeur.ch >= placeNecessaire(d.plusLong, "ch")
          : largeur.px - margeInterieure(corps) >= placeNecessaire(d.plusLong, "em") * taillePolice(corps);
      if (!tient) fautes.push(`${fichier} : « ${d.plusLong} » (${d.pourquoi}) est coupé dans sa case.`);
    }
  }
  for (const d of CASES_FIXES) if (!vues.has(d)) fautes.push(`${d.fichier} : la case « ${d.repere} » est déclarée mais introuvable.`);
  assert.ok(mesurees >= CASES_FIXES.length, `${mesurees} case(s) mesurée(s) : le relevé ne lit plus les fichiers`);
  assert.deepEqual(fautes, []);
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed > 0) process.exit(1);
