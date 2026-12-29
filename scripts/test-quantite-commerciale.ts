import assert from "node:assert/strict";
import { auTauxSiJuste, mesureDuTravail, quantiteCommerciale, prevenirQuantiteNonMultipliee } from "../src/lib/quantite-commerciale";

// **La quantité PHYSIQUE et la quantité COMMERCIALE ne se synchronisent pas.**
//
// Le devis du 26 août 2026 portait « Haie (tout genre) (800 ml) — Qté 1 —
// 14 000 € ». Le total était juste, sa décomposition mentait : le « 1 » n'était
// pas un forfait décidé, c'était une colonne que ce chemin ne renseignait
// jamais.
//
// L'excès inverse serait pire : faire descendre la quantité d'une prestation
// sur une ligne qui en réunit trois donnerait un « 800 × 750 € » que personne
// n'a décidé.

let reussites = 0;
let echecs = 0;
function cas(nom: string, verifier: () => void): void {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
    reussites++;
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

console.log("\n=== Une prestation mesurée : sa quantité devient celle de la ligne ===\n");

cas("800 ml de haie donnent une ligne de 800 ml", () => {
  const q = quantiteCommerciale([{ quantite: "800.00", unite: "ml" }]);
  assert.deepEqual(q, { quantite: "800", unite: "ml", origine: "prestation" });
});

cas("2 souches donnent une ligne de 2 souches", () => {
  assert.deepEqual(quantiteCommerciale([{ quantite: "2.00", unite: "souche" }]), {
    quantite: "2",
    unite: "souche",
    origine: "prestation",
  });
});

console.log("\n=== Une ligne qui réunit plusieurs travaux se vend au FORFAIT ===\n");

cas("abattage + broyage + évacuation : un forfait, pas une somme", () => {
  // Additionner serait le pire des cas : 800 ml de haie plus 2 souches ne font
  // pas 802 de quoi que ce soit.
  const q = quantiteCommerciale([
    { quantite: null, unite: null },
    { quantite: "3.00", unite: "arbre" },
    { quantite: null, unite: null },
  ]);
  assert.deepEqual(q, { quantite: "1", unite: null, origine: "forfait" });
});

cas("une prestation sans mesure se vend au forfait", () => {
  assert.equal(quantiteCommerciale([{ quantite: null, unite: null }]).origine, "forfait");
});

cas("une quantité sans son unité ne devient jamais une quantité de ligne", () => {
  // « 800 » tout seul se lit 800 mètres, 800 m² ou 800 heures selon qui regarde.
  assert.equal(quantiteCommerciale([{ quantite: "800", unite: null }]).origine, "forfait");
  assert.equal(quantiteCommerciale([{ quantite: "800", unite: "   " }]).origine, "forfait");
});

cas("une quantité aberrante se vend au forfait plutôt que d'être écrite", () => {
  assert.equal(quantiteCommerciale([{ quantite: "0", unite: "ml" }]).origine, "forfait");
  assert.equal(quantiteCommerciale([{ quantite: "-5", unite: "ml" }]).origine, "forfait");
});

cas("aucune prestation : forfait", () => {
  assert.deepEqual(quantiteCommerciale([]), { quantite: "1", unite: null, origine: "forfait" });
});

console.log("\n=== Ce qu'on ne décide pas à sa place, on le lui DIT ===\n");

cas("deux souches à un prix de grille : la question est posée", () => {
  const avis = prevenirQuantiteNonMultipliee([
    { quantite: "2", unite: "souche", libelle: "Dessouchage de deux souches" },
  ]);
  assert.ok(avis, "rien n'a été signalé : le devis facturerait une souche pour deux");
  assert.match(avis, /multipli/i);
});

cas("une longueur ne pose pas la question — elle est déjà multipliée", () => {
  assert.equal(prevenirQuantiteNonMultipliee([{ quantite: "800", unite: "ml" }]), null);
  assert.equal(prevenirQuantiteNonMultipliee([{ quantite: "6", unite: "tonne" }]), null);
});

cas("un seul exemplaire ne pose aucune question", () => {
  assert.equal(prevenirQuantiteNonMultipliee([{ quantite: "1", unite: "souche" }]), null);
});

// **Un montant qu'il a dit, décomposé par sa mesure — 15 décembre 2026.**
// « 30 m², 1 500 € » s'écrivait « 1 × 1 500 € » : le client lisait un forfait,
// et le tarif qu'on en tirait vendait 1 500 € n'importe quelle allée.

cas("30 m² pour 1 500 € : 30 m² × 50 €", () => {
  assert.deepEqual(auTauxSiJuste("1500.00", { quantite: "30", unite: "m²" }), { quantite: "30", unite: "m²", prixUnitaire: "50.00" });
});

cas("12,5 m² pour 105 € : 12,5 × 8,40 €", () => {
  assert.deepEqual(auTauxSiJuste("105.00", { quantite: "12,5", unite: "m²" }), { quantite: "12.5", unite: "m²", prixUnitaire: "8.40" });
});

cas("1 m³ pour 80 € : une mesure garde son unité même à 1", () => {
  assert.deepEqual(auTauxSiJuste("80", { quantite: "1", unite: "m³" }), { quantite: "1", unite: "m³", prixUnitaire: "80.00" });
});

cas("30 m² pour 1 000 € : 33,33 € ferait 999,90 €, la ligne reste au forfait", () => {
  assert.equal(auTauxSiJuste("1000.00", { quantite: "30", unite: "m²" }), null);
});

cas("un forfait sans unité reste un forfait", () => {
  assert.equal(auTauxSiJuste("150.00", { quantite: "1", unite: null }), null);
});

// **Le défaut vu le 28 décembre 2026, en refigeant la visite guidée.** « Avant
// de chiffrer » lui demande « Quelle longueur ? » pour sa haie ; il répond 25 ml.
// La réponse se rangeait dans les mesures (`longueurMl`), jamais dans la
// quantité : son tarif « Taille de haie, 12 € le ml » sortait « 1 × 12 € ».
cas("la longueur qu'il a répondue à l'arrêt est la quantité de sa haie", () => {
  const q = quantiteCommerciale([{ nature: "haie", quantite: null, unite: null, caracteristiques: { longueurMl: 25 } }]);
  assert.deepEqual(q, { quantite: "25", unite: "ml", origine: "prestation" });
});

cas("le tonnage répondu est la quantité de ses grumes", () => {
  const q = quantiteCommerciale([{ nature: "grumes", caracteristiques: { tonnageT: 6 } }]);
  assert.deepEqual(q, { quantite: "6", unite: "tonne", origine: "prestation" });
});

cas("sa réponse passe avant la quantité dictée, comme pour le prix (`mesuresResolues`)", () => {
  const q = quantiteCommerciale([{ nature: "haie", quantite: "20", unite: "ml", caracteristiques: { longueurMl: 25 } }]);
  assert.deepEqual(q, { quantite: "25", unite: "ml", origine: "prestation" });
});

cas("une mesure qui n'est pas l'unité de la nature ne devient pas une quantité", () => {
  // Le diamètre d'un arbre fait son prix, il ne se vend pas au centimètre.
  const q = quantiteCommerciale([{ nature: "abattage", caracteristiques: { diametreCm: 60 } }]);
  assert.deepEqual(q, { quantite: "1", unite: null, origine: "forfait" });
});

cas("une longueur répondue sur une ligne qui réunit plusieurs travaux reste un forfait", () => {
  const q = quantiteCommerciale([
    { nature: "haie", caracteristiques: { longueurMl: 25 } },
    { nature: "evacuation", quantite: "1", unite: "forfait" },
  ]);
  assert.deepEqual(q, { quantite: "1", unite: null, origine: "forfait" });
});

cas("la mesure du travail : une haie et son ramassage se multiplient par les 25 ml de la haie", () => {
  const q = mesureDuTravail([
    { nature: "haie", caracteristiques: { longueurMl: 25 } },
    { nature: "evacuation", quantite: "1", unite: "forfait" },
  ]);
  assert.deepEqual(q, { quantite: "25", unite: "ml", origine: "prestation" });
});

cas("la mesure du travail : deux travaux, ou des accessoires seuls, restent un forfait", () => {
  const forfait = { quantite: "1", unite: null, origine: "forfait" };
  assert.deepEqual(mesureDuTravail([{ nature: "haie", caracteristiques: { longueurMl: 25 } }, { nature: "elagage", quantite: "1", unite: "u" }]), forfait);
  assert.deepEqual(mesureDuTravail([{ nature: "evacuation", quantite: "3", unite: "t" }, { nature: "broyage", quantite: "2", unite: "m³" }]), forfait);
});

cas("la mesure du travail : un accessoire seul garde la sienne", () => {
  assert.deepEqual(mesureDuTravail([{ nature: "evacuation", quantite: "3", unite: "t" }]), { quantite: "3", unite: "t", origine: "prestation" });
});

cas("une quantité ou un montant illisibles, nuls ou négatifs : aucune décomposition", () => {
  assert.equal(auTauxSiJuste("1500", { quantite: "trente", unite: "m²" }), null);
  assert.equal(auTauxSiJuste("1500", { quantite: "0", unite: "m²" }), null);
  assert.equal(auTauxSiJuste("0", { quantite: "30", unite: "m²" }), null);
  assert.equal(auTauxSiJuste("-1500", { quantite: "30", unite: "m²" }), null);
});

console.log(`\n${reussites} réussite(s), ${echecs} échec(s).`);
if (echecs > 0) process.exitCode = 1;
