import assert from "node:assert/strict";
import { fichesAMontrer } from "../src/lib/fiche-securite";

// **Chercher une fiche de sécurité par le nom du client.**
//
// Sa demande du 22 septembre 2026, capture de l'écran à l'appui (Pagnol,
// Julien, septembre 2026) : *« faut pouvoir faire une recherche par nom aussi
// et il te sort toutes les fiches de ce client »*. TOUTES : le mois choisi en
// tête ne borne plus rien dès qu'un nom est tapé — une fiche de juin se
// cherche en septembre.

// Des instants, en UTC : le filtre les lit à l'heure de Paris, quel que soit le
// fuseau de la machine qui joue la suite.
const fiche = (client: string, chantierNom: string, iso: string, nomsDuJour: string | null = null) => ({ client, chantierNom, nomsDuJour, signeeLe: new Date(iso) });
const FICHES = [
  fiche("Pagnol", "Mr. Pagnol", "2026-09-22T09:00:00Z"),
  fiche("Julien", "Mr. Julien", "2026-09-21T08:00:00Z"),
  fiche("Pagnol", "Mr. Pagnol, la haie", "2026-06-03T09:00:00Z"),
  fiche("Moréau", "Mme Moréau", "2025-11-14T09:00:00Z"),
  // 0 h 30 le 1er octobre à Paris, 22 h 30 le 30 septembre à Greenwich.
  fiche("Lebrun", "Mr. Lebrun", "2026-09-30T22:30:00Z"),
  // Signée sous un nom que le client a changé depuis (sa règle du 26 décembre
  // 2026 : signée, elle garde les noms de sa signature).
  fiche("Mme Garnier", "Mme Garnier, le verger", "2026-05-12T09:00:00Z", "Mme Garnier-Leroy Mme Garnier, le verger"),
];
const noms = (l: { chantierNom: string }[]) => l.map((f) => f.chantierNom);

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : e}`);
  }
}

cas("sans saisie, le mois choisi et lui seul", () => {
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-09", saisie: "" })), ["Mr. Pagnol", "Mr. Julien"]);
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-06", saisie: "  " })), ["Mr. Pagnol, la haie"]);
  assert.deepEqual(fichesAMontrer(FICHES, { periode: "2026-01", saisie: "" }), []);
});

// L'ANNÉE, le cran le plus large — sa demande du 23 septembre 2026 : *« pouvoir
// filtrer aussi par mois ou par année ou par jour mois année »*. Une fiche se
// garde deux ans : l'année est la seule portée qui les montre ensemble.
cas("une année choisie : ses douze mois, et elle seule", () => {
  assert.deepEqual(
    noms(fichesAMontrer(FICHES, { periode: "2026", saisie: "" })),
    // L'ordre est celui que le dépôt rend : le filtre garde, il ne range pas.
    ["Mr. Pagnol", "Mr. Julien", "Mr. Pagnol, la haie", "Mr. Lebrun", "Mme Garnier, le verger"]
  );
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2025", saisie: "" })), ["Mme Moréau"]);
  assert.deepEqual(fichesAMontrer(FICHES, { periode: "2024", saisie: "" }), []);
});

cas("un jour choisi : ce jour-là, et lui seul", () => {
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-09-22", saisie: "" })), ["Mr. Pagnol"]);
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-09-21", saisie: "" })), ["Mr. Julien"]);
  assert.deepEqual(fichesAMontrer(FICHES, { periode: "2026-09-23", saisie: "" }), []);
});

cas("signée à 0 h 30 le 1er octobre, elle est au 1er octobre — pas au 30 septembre", () => {
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-10-01", saisie: "" })), ["Mr. Lebrun"]);
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-09", saisie: "" })), ["Mr. Pagnol", "Mr. Julien"]);
});

cas("un nom tapé passe aussi par-dessus le jour", () => {
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-09-21", saisie: "pagnol" })), ["Mr. Pagnol", "Mr. Pagnol, la haie"]);
});

cas("un nom tapé rend TOUTES les fiches du client, tous mois confondus", () => {
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-09", saisie: "pagnol" })), ["Mr. Pagnol", "Mr. Pagnol, la haie"]);
});

cas("sans accent ni casse, comme la recherche des clients", () => {
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-09", saisie: "MOREAU" })), ["Mme Moréau"]);
});

cas("le nom du chantier se cherche aussi", () => {
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-09", saisie: "haie" })), ["Mr. Pagnol, la haie"]);
});

cas("un nom inconnu ne rend rien", () => {
  assert.deepEqual(fichesAMontrer(FICHES, { periode: "2026-09", saisie: "dupont" }), []);
});

cas("signée sous un nom changé depuis, elle se trouve sous les deux noms, et nulle autre ne sort", () => {
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-09", saisie: "garnier" })), ["Mme Garnier, le verger"]);
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-09", saisie: "leroy" })), ["Mme Garnier, le verger"]);
  assert.deepEqual(noms(fichesAMontrer(FICHES, { periode: "2026-09", saisie: "garnier leroy verger" })), ["Mme Garnier, le verger"]);
});

if (echecs) {
  console.error(`\n${echecs} cas rouge(s).`);
  process.exit(1);
}
console.log("\nRecherche des fiches de sécurité : vert.");
