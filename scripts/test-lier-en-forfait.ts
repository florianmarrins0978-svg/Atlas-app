import assert from "node:assert/strict";
import {
  forfaitDesLignes,
  lireLesLignesDuForfait,
  ordreApresLeForfait,
  ordreApresDelier,
  type LigneDuForfait,
} from "../src/lib/lier-en-forfait";
import { mainDoeuvreDesLignes } from "../src/lib/main-doeuvre-devis";

/**
 * LIER DES LIGNES EN UN FORFAIT : la règle, sans base ni navigateur.
 *
 * Sa planche du 9 décembre 2026 (`appli/soignee/devis-lier-en-forfait.html`),
 * et son « ta planche me va, ne me fais pas d'erreur en la codant ». Ce qui
 * ne doit jamais arriver : un total qui bouge, une main d'œuvre qui disparaît
 * du « dont », un prix inventé pour une ligne à chiffrer, deux TVA fondues
 * sans un mot.
 */

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

const taille = { id: "a", libelle: "Taille de la haie", quantite: "40", prixUnitaire: "12.50", tauxTva: null };
const evacuation = { id: "b", libelle: "Évacuation des déchets", quantite: "1", prixUnitaire: "180.00", tauxTva: "20.00" };
const mo = { id: "c", libelle: "", quantite: "1", prixUnitaire: "560.00", tauxTva: null, mainDoeuvre: true };

cas("le forfait vaut la somme exacte de ses lignes, une fois au forfait", () => {
  const r = forfaitDesLignes([taille, evacuation], "20.00");
  assert.ok(r.ok, !r.ok ? r.raison : "");
  assert.equal(r.forfait.quantite, "1");
  assert.equal(r.forfait.unite, "forfait");
  assert.equal(r.forfait.prixUnitaire, "680.00");
});

cas("chaque tâche garde sa ligne dans la description, dans l'ordre choisi", () => {
  const r = forfaitDesLignes([taille, evacuation], "20.00");
  assert.ok(r.ok);
  assert.equal(r.forfait.libelle, "Taille de la haie\nÉvacuation des déchets");
});

cas("la main d'œuvre liée reste comptée dans « dont main d'œuvre », au centime", () => {
  const avant = mainDoeuvreDesLignes([
    { montant: "500.00" },
    { montant: "180.00", partMainDoeuvre: "80.00" },
    { montant: "560.00", mainDoeuvre: true },
  ]);
  const r = forfaitDesLignes(
    [taille, { ...evacuation, partMainDoeuvre: "80.00" }, mo],
    "20.00"
  );
  assert.ok(r.ok);
  assert.equal(r.forfait.prixUnitaire, "1240.00");
  assert.equal(r.forfait.partMainDoeuvre, "640.00");
  assert.equal(mainDoeuvreDesLignes([{ montant: r.forfait.prixUnitaire, partMainDoeuvre: r.forfait.partMainDoeuvre }]), avant);
});

cas("une ligne de main d'œuvre sans description se nomme dans le forfait", () => {
  const r = forfaitDesLignes([taille, mo], "20.00");
  assert.ok(r.ok);
  assert.equal(r.forfait.libelle, "Taille de la haie\nMain d’œuvre");
});

cas("sans main d'œuvre, la part reste vide (rien d'inventé)", () => {
  const r = forfaitDesLignes([taille, evacuation], "20.00");
  assert.ok(r.ok);
  assert.equal(r.forfait.partMainDoeuvre, null);
});

cas("une ligne seule ne fait pas un forfait", () => {
  const r = forfaitDesLignes([taille], "20.00");
  assert.equal(r.ok, false);
});

cas("une ligne à chiffrer est refusée : son prix ne s'invente pas", () => {
  const r = forfaitDesLignes([taille, { ...evacuation, prixUnitaire: "0", aChiffrer: true }], "20.00");
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.raison : "", /Évacuation des déchets/);
});

cas("deux TVA différentes sont refusées, jamais fondues", () => {
  const r = forfaitDesLignes([taille, { ...evacuation, tauxTva: "10.00" }], "20.00");
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.raison : "", /TVA/);
});

cas("« suit le devis » et le taux du devis écrit en toutes lettres sont la même TVA", () => {
  const r = forfaitDesLignes([taille, evacuation], "20");
  assert.ok(r.ok, !r.ok ? r.raison : "");
  assert.equal(r.forfait.tauxTva, null);
});

cas("sans TVA (franchise, sous-traitance), les taux restés sur les lignes ne refusent rien", () => {
  const r = forfaitDesLignes([taille, { ...evacuation, tauxTva: "10.00" }], "0.00", true);
  assert.ok(r.ok, !r.ok ? r.raison : "");
  assert.equal(r.forfait.tauxTva, null);
});

cas("à 10 %, le forfait garde le taux de sa catégorie", () => {
  const r = forfaitDesLignes([{ ...taille, tauxTva: "10.00" }, { ...evacuation, tauxTva: "10" }], "20.00");
  assert.ok(r.ok, !r.ok ? r.raison : "");
  assert.equal(r.forfait.tauxTva, "10.00");
});

cas("la virgule du clavier se lit comme en base", () => {
  const r = forfaitDesLignes([{ ...taille, prixUnitaire: "12,5" }, evacuation], "20.00");
  assert.ok(r.ok);
  assert.equal(r.forfait.prixUnitaire, "680.00");
});

cas("le forfait prend la place de la première ligne choisie, les autres s'en vont", () => {
  assert.deepEqual(ordreApresLeForfait(["x", "a", "y", "b", "z"], ["b", "a"], "F"), ["x", "F", "y", "z"]);
});

cas("délier rend les lignes à la place du forfait, dans leur ordre", () => {
  assert.deepEqual(ordreApresDelier(["x", "F", "y"], "F", ["a", "b"]), ["x", "a", "b", "y"]);
});

const gardee: LigneDuForfait = {
  libelle: "Taille de la haie",
  miseEnForme: null,
  quantite: "40.00",
  prixUnitaire: "12.50",
  unite: "ml",
  aChiffrer: false,
  tauxTva: null,
  prixAncien: null,
  prixGrille: null,
  mainDoeuvre: false,
  partMainDoeuvre: "200.00",
  joursMainDoeuvre: "1.00",
  partAncienne: null,
  partGrille: null,
  hommesMainDoeuvre: null,
  achatRetenu: null,
  lignesDuForfait: null,
  prestations: ["p1"],
};

cas("les lignes gardées se relisent telles quelles", () => {
  const lues = lireLesLignesDuForfait(JSON.parse(JSON.stringify([gardee, { ...gardee, libelle: "Évacuation" }])));
  assert.ok(lues);
  assert.equal(lues.length, 2);
  assert.deepEqual(lues[0], gardee);
});

cas("un contenu abîmé ne se délie pas (rien de plausible inventé)", () => {
  assert.equal(lireLesLignesDuForfait(null), null);
  assert.equal(lireLesLignesDuForfait([gardee]), null);
  assert.equal(lireLesLignesDuForfait([gardee, { ...gardee, quantite: 3 }]), null);
  assert.equal(lireLesLignesDuForfait([gardee, { ...gardee, prestations: [1] }]), null);
  assert.equal(lireLesLignesDuForfait("[]"), null);
});

cas("un forfait dans un forfait se garde, et se relit", () => {
  const dedans = { ...gardee, lignesDuForfait: [gardee, gardee] };
  const lues = lireLesLignesDuForfait([dedans, gardee]);
  assert.ok(lues);
  assert.deepEqual(lues[0].lignesDuForfait, [gardee, gardee]);
});

if (echecs > 0) {
  console.log(`\n${echecs} cas en échec`);
  process.exit(1);
}
console.log("\nLier en forfait : tout est vert.");
