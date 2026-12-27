// La hausse d'un devis repris, et la question du tarif du jour : les règles,
// sans base.
//
// **Ses décisions du 26 septembre 2026**, prises sur
// `appli/augmenter-un-devis-repris.html` : « + 5, 10, 30 % » ou un taux tapé,
// « l'arrondi », « équitablement aux lignes » ; puis « il faut reprendre les
// prix de l'ancien devis, à la limite demande s'il veut qu'on mette les prix à
// jour ». Ce qui se calcule ici part chez son client : un centime faux se
// relit sur un PDF qu'il ne peut plus retirer.

import assert from "node:assert/strict";
import {
  lireTauxDeHausse,
  prixAugmente,
  prixDeLaLigneReprise,
  lignesAMettreAJour,
  ligneApresSaReponse,
  partsAMettreAJour,
} from "../src/lib/hausse-du-devis";
import { memeValeur } from "../src/lib/euros";

let echecs = 0;
function essai(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

console.log("=== La hausse d'un devis repris ===\n");

// ─── Le taux qu'il tape ─────────────────────────────────────────────────────
essai("les trois pastilles et un taux tapé à la française se lisent", () => {
  assert.equal(lireTauxDeHausse("5"), 5);
  assert.equal(lireTauxDeHausse("10"), 10);
  assert.equal(lireTauxDeHausse(" 7,5 "), 7.5);
  assert.equal(lireTauxDeHausse("7.5"), 7.5);
  assert.equal(lireTauxDeHausse("100"), 100);
});

essai("une case vide veut dire « pas de hausse »", () => {
  assert.equal(lireTauxDeHausse(""), 0);
  assert.equal(lireTauxDeHausse("   "), 0);
});

// Au delà de 100 %, c'est une faute de frappe bien plus souvent qu'une
// intention, et un devis qui double sans qu'on le voie part chez le client.
essai("un taux illisible ou hors borne est REFUSÉ, jamais deviné", () => {
  for (const faux of ["150", "0", "-5", "7,55", "dix", "5%", "1e2", "0,0"]) {
    assert.equal(lireTauxDeHausse(faux), null, `« ${faux} » aurait dû être refusé`);
  }
});

// ─── L'arrondi ──────────────────────────────────────────────────────────────
// Le prix UNITAIRE s'arrondit au centime, demi vers le haut. Arrondir le seul
// montant laisserait un prix à trois décimales que le client ne recompte pas.
essai("le prix unitaire s'arrondit au centime, demi vers le haut", () => {
  assert.equal(prixAugmente("0.37", 5), "0.39"); // 0,3885
  assert.equal(prixAugmente("14.90", 7.5), "16.02"); // 16,0175
  assert.equal(prixAugmente("6.45", 10), "7.10"); // 7,095 : le demi monte
  assert.equal(prixAugmente("18.20", 7.5), "19.57"); // 19,565 : le demi monte
  assert.equal(prixAugmente("42", 30), "54.60");
});

// En flottants, 14,90 × 1,05 rend 15,645000000000001 ou 15,644999999999999
// selon l'ordre des opérations, et l'arrondi bascule d'un centime.
essai("aucun flottant ne décide d'un centime", () => {
  assert.equal(prixAugmente("14.90", 5), "15.65"); // 15,645 exact
  assert.equal(prixAugmente("1.005", 0), "1.01");
});

essai("sans hausse, le prix ne bouge pas", () => {
  assert.equal(prixAugmente("17.50", 0), "17.50");
});

// ─── La ligne reprise ───────────────────────────────────────────────────────
const haie = { prixAncien: "17.50", prixGrille: "18.20" };
const evacuation = { prixAncien: "90.00", prixGrille: null };

essai("sans réponse à la question, l'ancien prix reste", () => {
  assert.equal(prixDeLaLigneReprise(haie, null, 0), "17.50");
});

essai("« Garder les anciens » : l'ancien prix reste", () => {
  assert.equal(prixDeLaLigneReprise(haie, "non", 0), "17.50");
});

essai("« Mettre à jour » : le tarif du jour", () => {
  assert.equal(prixDeLaLigneReprise(haie, "oui", 0), "18.20");
  assert.equal(prixDeLaLigneReprise(evacuation, "oui", 0), "90.00");
});

// La hausse part du prix affiché APRÈS sa réponse : c'est lui qui a dit oui au
// tarif du jour, et les + 10 % s'appliquent à ce qu'il a sous les yeux.
essai("la hausse part du prix choisi, sur toutes les lignes reprises", () => {
  assert.equal(prixDeLaLigneReprise(haie, "oui", 10), "20.02");
  assert.equal(prixDeLaLigneReprise(haie, "non", 10), "19.25");
  assert.equal(prixDeLaLigneReprise(evacuation, null, 10), "99.00");
});

// Les taux ne s'additionnent pas : on repart toujours de la base.
essai("10 % après 5 % donne 10 %, jamais 15,5 %", () => {
  const apres5 = prixDeLaLigneReprise(evacuation, null, 5);
  assert.equal(apres5, "94.50");
  assert.equal(prixDeLaLigneReprise(evacuation, null, 10), "99.00");
});

// ─── La question ────────────────────────────────────────────────────────────
// Un avertissement qui parle à tort s'apprend à être ignoré : la question ne
// se pose que si un tarif du jour DIFFÈRE vraiment de l'ancien prix.
essai("la question liste les seules lignes dont le tarif a bougé", () => {
  const r = lignesAMettreAJour([
    { id: "a", libelle: "Taille de haie", prixAncien: "17.50", prixGrille: "18.20" },
    { id: "b", libelle: "Évacuation", prixAncien: "90.00", prixGrille: null },
    { id: "c", libelle: "Tonte", prixAncien: "0.37", prixGrille: "0.370" },
    { id: "d", libelle: "Saisie à la main", prixAncien: null, prixGrille: null },
  ]);
  assert.deepEqual(r.map((l) => l.id), ["a"]);
});

// L'écran renvoie le prix à chaque champ quitté, écrit à la française : ce
// n'est pas une retouche, et la ligne ne doit pas sortir de la reprise.
essai("« 17,5 » et « 17.50 » sont le même prix ; « 17,6 » ne l'est pas", () => {
  assert.equal(memeValeur("17,5", "17.50"), true);
  assert.equal(memeValeur(" 1 200,00 ", "1200"), true);
  assert.equal(memeValeur("17,6", "17.50"), false);
  assert.equal(memeValeur("", "17.50"), false);
  assert.equal(memeValeur("abc", "abc"), false);
  // Par LA lecture d'un nombre tapé (`chiffreCanonique`), la revue des oublis
  // du 27 décembre 2026 : sa lecture à elle refusait le point des milliers et
  // collait deux nombres séparés d'une espace.
  assert.equal(memeValeur("1.234,56", "1234.56"), true);
  assert.equal(memeValeur("8 €", "8.00"), true);
  assert.equal(memeValeur("12 50", "1250"), false);
});

// ─── SA DÉCISION DU 6 NOVEMBRE 2026 : la main d'œuvre répartie suit ───
// Sa haie : 25 ml, la taille à 12 € (13 € au tarif du jour), 400 € de main
// d'œuvre (420 € au prix du jour par homme d'aujourd'hui).
const HAIE = { quantite: "25", prixAncien: "12.00", prixGrille: "13.00", partAncienne: "400.00", partGrille: "420.00" };

essai("« Garder les anciens » : le devis de l'an dernier, main d'œuvre comprise", () => {
  assert.deepEqual(ligneApresSaReponse(HAIE, "non", 0), { prixUnitaire: "28.00", montant: "700.00", partMainDoeuvre: "400.00" });
});

essai("« Mettre à jour » : la taille au tarif du jour, la main d'œuvre au prix du jour", () => {
  assert.deepEqual(ligneApresSaReponse(HAIE, "oui", 0), { prixUnitaire: "29.80", montant: "745.00", partMainDoeuvre: "420.00" });
});

essai("« Mettre à jour » sans hausse du jour par homme : 325 € plus les 400 € (son image)", () => {
  assert.deepEqual(ligneApresSaReponse({ ...HAIE, partGrille: null }, "oui", 0), {
    prixUnitaire: "29.00",
    montant: "725.00",
    partMainDoeuvre: "400.00",
  });
});

// La hausse monte ses prix, main d'œuvre comprise, comme elle montait la ligne
// entière avant que la part se lise à part ; et la part reste ce que le prix
// a vraiment reçu, au centime, pour que « dont main d'œuvre HT » ne mente pas.
essai("une hausse de 10 % monte la taille et la main d'œuvre, sans s'empiler", () => {
  const r = ligneApresSaReponse(HAIE, "oui", 10);
  assert.deepEqual(r, { prixUnitaire: "32.78", montant: "819.50", partMainDoeuvre: "462.00" });
  assert.equal(Number(r.montant) - 25 * 14.3, Number(r.partMainDoeuvre), "la part ne dit pas ce que le prix a reçu");
});

essai("une ligne sans main d'œuvre ne change pas de calcul", () => {
  assert.deepEqual(
    ligneApresSaReponse({ quantite: "40", prixAncien: "17.50", prixGrille: "18.20", partAncienne: null, partGrille: null }, "oui", 0),
    { prixUnitaire: "18.20", montant: "728.00", partMainDoeuvre: null }
  );
});

essai("la question nomme la main d'œuvre qui a bougé, et elle seule", () => {
  const lignes = [
    { id: "a", ...HAIE },
    { id: "b", ...HAIE, partGrille: null },
    { id: "c", ...HAIE, partGrille: "400.00" },
  ];
  assert.deepEqual(partsAMettreAJour(lignes).map((l) => l.id), ["a"]);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Hausse d'un devis repris : ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
