import assert from "node:assert/strict";
import { espacerNumero, genreDuNumero, numeroEnregistre, numeroInternational, telephoneLu } from "../src/lib/numero-telephone";

// **« Les dix chiffres à la suite, avec les bons espaces »** — sa demande du
// 21 août 2026. Devant le client, on ne s'arrête pas toutes les deux touches.
//
// Ce que cette suite tient, et qui n'est pas une affaire de forme : les deux
// règles qui ne se devinent pas — l'international qu'on ne découpe pas, et le
// curseur qui reste où l'on corrige.

let echecs = 0;
function cas(nom: string, verifier: () => void): void {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

console.log("=== Le numéro s'espace tout seul ===\n");

cas("dix chiffres d'affilée deviennent 06 79 98 45 14", () => {
  assert.equal(espacerNumero("0679984514").valeur, "06 79 98 45 14");
});

cas("un numéro déjà espacé ne bouge pas", () => {
  assert.equal(espacerNumero("06 79 98 45 14").valeur, "06 79 98 45 14");
});

cas("les points, tirets et lettres tombent — c'est un numéro, pas une note", () => {
  assert.equal(espacerNumero("06.79-98x45y14").valeur, "06 79 98 45 14");
});

cas("on s'arrête à dix chiffres, on n'en invente pas et on n'en garde pas plus", () => {
  assert.equal(espacerNumero("06799845149999").valeur, "06 79 98 45 14");
});

cas("une case vide reste vide", () => {
  assert.equal(espacerNumero("").valeur, "");
  assert.equal(espacerNumero("   ").valeur, "");
});

cas("la frappe s'espace à mesure, sans jamais reculer", () => {
  const attendus = ["0", "06", "06 7", "06 79", "06 79 9", "06 79 98"];
  for (let i = 0; i < attendus.length; i++) {
    assert.equal(espacerNumero("0679984514".slice(0, i + 1)).valeur, attendus[i]);
  }
});

// **L'international n'est pas un cas tordu : c'est le client belge ou suisse.**
// Espacé par paires, « +33679984514 » rendrait « +33 67 99 84 51 4 » — le
// numéro de personne.
cas("un numéro international part intact", () => {
  assert.equal(espacerNumero("+33679984514").valeur, "+33679984514");
  assert.equal(espacerNumero("+32 475 12 34 56").valeur, "+32 475 12 34 56");
});

// Le geste le plus courant après la frappe : corriger un chiffre au milieu.
cas("le curseur reste où l'on corrige, il ne saute pas à la fin", () => {
  // « 06 7|9 98 45 14 » : trois chiffres à gauche, on en insère un quatrième.
  const r = espacerNumero("06 75" + "9 98 45 14".slice(0), 5);
  assert.equal(r.curseur, 5, "le curseur doit rester juste après le chiffre inséré");
});

cas("le curseur se repose après le n-ième chiffre, espaces refaits", () => {
  // Deux chiffres à gauche du curseur dans la saisie brute…
  const r = espacerNumero("0679984514", 2);
  // …et deux chiffres à gauche du curseur dans la valeur espacée.
  assert.equal((r.valeur.slice(0, r.curseur).match(/\d/g) ?? []).length, 2);
});

cas("sans curseur donné, il se pose à la fin", () => {
  const r = espacerNumero("0679984514");
  assert.equal(r.curseur, r.valeur.length);
});

// ── Ce qui part en base ────────────────────────────────────────────────────
//
// **La jolie forme est un AFFICHAGE.** En base, le numéro est comparé, composé
// et envoyé : y écrire les espaces obligerait chaque consommateur à savoir les
// retirer, et il suffirait qu'un seul l'oublie pour qu'un client cesse d'être
// reconnu — en silence.

console.log("\n— Ce qui s'enregistre —");

cas("ce qu'il voit est espacé, ce qui part en base ne l'est pas", () => {
  const affiche = espacerNumero("0679984514").valeur;
  assert.equal(affiche, "06 79 98 45 14");
  assert.equal(numeroEnregistre(affiche), "0679984514");
});

cas("un numéro déjà nu reste nu", () => {
  assert.equal(numeroEnregistre("0679984514"), "0679984514");
});

cas("une case vide reste vide, elle ne devient pas une chaîne de rien", () => {
  assert.equal(numeroEnregistre(""), "");
  assert.equal(numeroEnregistre("   "), "");
});

cas("un numéro international garde ses espaces à lui", () => {
  assert.equal(numeroEnregistre("+32 475 12 34 56"), "+32 475 12 34 56");
});

// **« 85 45 » passait** — sa capture du 7 octobre 2026 : un devis commençait
// avec quatre chiffres pour téléphone, qui ne joignent personne et partent
// pourtant en SMS.
console.log("\n=== Un numéro incomplet se refuse ===\n");

cas("quatre chiffres ne sont pas un numéro", () => {
  assert.equal(telephoneLu("85 45"), null);
});

cas("neuf chiffres non plus, ni onze", () => {
  assert.equal(telephoneLu("06 79 98 45 1"), null);
  assert.equal(telephoneLu("067998451400"), null);
});

cas("dix chiffres qui ne commencent pas par 0 ne sont pas un numéro français", () => {
  assert.equal(telephoneLu("1679984514"), null);
});

cas("dix chiffres commençant par 0 se lisent, sans leurs espaces", () => {
  assert.equal(telephoneLu("06 79 98 45 14"), "0679984514");
});

cas("une case vide n'est pas une faute", () => {
  assert.equal(telephoneLu(""), "");
  assert.equal(telephoneLu("   "), "");
});

cas("l'international se lit s'il porte de 8 à 15 chiffres, intact", () => {
  assert.equal(telephoneLu("+32 475 12 34 56"), "+32 475 12 34 56");
  assert.equal(telephoneLu("+33 85"), null);
});

console.log("\n=== Le numéro que WhatsApp attend : l'indicatif, sans le zéro ===\n");

// WhatsApp n'ouvre une conversation que sur un numéro international. Un
// « 06… » laissé tel quel, ou un « 33 » collé devant un numéro de la Réunion,
// ouvre une conversation avec personne, et il ne le voit que dans WhatsApp.

cas("un numéro de métropole prend 33 et perd son zéro", () => {
  assert.equal(numeroInternational("0679984514"), "33679984514");
  assert.equal(numeroInternational("06 79 98 45 14"), "33679984514");
  assert.equal(numeroInternational("01 23 45 67 89"), "33123456789");
});

cas("un numéro d'outre-mer prend l'indicatif de son département, jamais 33", () => {
  assert.equal(numeroInternational("0690123456"), "590690123456"); // Guadeloupe
  assert.equal(numeroInternational("0590123456"), "590590123456");
  assert.equal(numeroInternational("0696123456"), "596696123456"); // Martinique
  assert.equal(numeroInternational("0596123456"), "596596123456");
  assert.equal(numeroInternational("0694123456"), "594694123456"); // Guyane
  assert.equal(numeroInternational("0594123456"), "594594123456");
  assert.equal(numeroInternational("0692123456"), "262692123456"); // La Réunion
  assert.equal(numeroInternational("0262123456"), "262262123456");
  assert.equal(numeroInternational("0639123456"), "262639123456"); // Mayotte
  assert.equal(numeroInternational("0269123456"), "262269123456");
});

cas("un numéro international garde ses chiffres, sans le + ni ses espaces", () => {
  assert.equal(numeroInternational("+32 475 12 34 56"), "32475123456");
  assert.equal(numeroInternational("+33 6 79 98 45 14"), "33679984514");
  assert.equal(numeroInternational("0032 475 12 34 56"), "32475123456");
});

cas("ce qui ne joint personne ne devient pas un numéro", () => {
  assert.equal(numeroInternational(""), null);
  assert.equal(numeroInternational(null), null);
  assert.equal(numeroInternational("85 45"), null);
  assert.equal(numeroInternational("+33 85"), null);
});

cas("06 et 07 sont des portables ; 01 à 05, 08 et 09 des fixes ; le reste ne se classe pas", () => {
  for (const n of ["06 12 34 56 78", "0712345678", "+33 6 12 34 56 78", "06.12.34.56.78", "0692123456"]) assert.equal(genreDuNumero(n), "portable", n);
  for (const n of ["01 23 45 67 89", "02 48 54 02 61", "0512345678", "0800123456", "09 48 54 02 61", "+33248540261"]) assert.equal(genreDuNumero(n), "fixe", n);
  for (const n of ["+44 7700 900123", "3949", "85 45", "", null, undefined, "00 12 34 56 78"]) assert.equal(genreDuNumero(n), "autre", String(n));
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
