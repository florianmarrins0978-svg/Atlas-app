import assert from "node:assert/strict";
import {
  forfaitDesLignes,
  lireLesLignesDuForfait,
  ordreApresLeForfait,
  ordreApresDelier,
  lireLesLignesDeFactureDuForfait,
  seDelieSurLaFacture,
  type LigneDuForfait,
  type LigneDeFactureDuForfait,
} from "../src/lib/lier-en-forfait";
import { mainDoeuvreDesLignes } from "../src/lib/main-doeuvre-devis";
import { formeDuLibelle, texteDeLaForme } from "../src/lib/mise-en-forme";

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

// ─── La mise en forme suit les lignes liées ────────────────────────────────
// Sa capture du 15 décembre 2026 : « Cyprès : » était en gras sur sa ligne,
// et le forfait l'a rendu en texte simple. Le texte était gardé, sa forme
// jetée : `forfaitDesLignes` ne rendait qu'un libellé.

const cypres = {
  id: "cy",
  libelle: "Cyprès :\nAbattage par démontage des trois cyprès côté garage",
  miseEnForme: {
    blocs: [
      { bouts: [{ texte: "Cyprès :", gras: true }] },
      { bouts: [{ texte: "Abattage par démontage des trois cyprès côté garage" }] },
    ],
  },
  quantite: "1",
  prixUnitaire: "800",
  tauxTva: null,
};
const chene = { id: "ch", libelle: "Abattage d'un chêne mort", quantite: "1", prixUnitaire: "200", tauxTva: null };

cas("le gras d'une ligne liée reste en gras dans le forfait", () => {
  const r = forfaitDesLignes([cypres, chene], "20.00");
  assert.ok(r.ok, !r.ok ? r.raison : "");
  assert.equal(r.forfait.libelle, "Cyprès :\nAbattage par démontage des trois cyprès côté garage\nAbattage d'un chêne mort");
  assert.deepEqual(r.forfait.miseEnForme, {
    blocs: [
      { bouts: [{ texte: "Cyprès :", gras: true }] },
      { bouts: [{ texte: "Abattage par démontage des trois cyprès côté garage" }] },
      { bouts: [{ texte: "Abattage d'un chêne mort" }] },
    ],
  });
  assert.deepEqual(formeDuLibelle(r.forfait.libelle, r.forfait.miseEnForme), r.forfait.miseEnForme);
});

cas("la forme d'une ligne placée après une ligne simple garde sa place", () => {
  const r = forfaitDesLignes([chene, cypres], "20.00");
  assert.ok(r.ok);
  assert.ok(r.forfait.miseEnForme);
  assert.deepEqual(r.forfait.miseEnForme.blocs[1], { bouts: [{ texte: "Cyprès :", gras: true }] });
  assert.equal(texteDeLaForme(r.forfait.miseEnForme), r.forfait.libelle);
});

cas("une description bordée d'espaces garde sa forme une fois rognée", () => {
  const r = forfaitDesLignes(
    [
      {
        ...cypres,
        libelle: "\n Cyprès :\nAbattage  ",
        miseEnForme: { blocs: [{ bouts: [] }, { bouts: [{ texte: " Cyprès :", gras: true }] }, { bouts: [{ texte: "Abattage  " }] }] },
      },
      chene,
    ],
    "20.00"
  );
  assert.ok(r.ok);
  assert.equal(r.forfait.libelle, "Cyprès :\nAbattage\nAbattage d'un chêne mort");
  assert.ok(r.forfait.miseEnForme);
  assert.deepEqual(r.forfait.miseEnForme.blocs[0], { bouts: [{ texte: "Cyprès :", gras: true }] });
  assert.equal(texteDeLaForme(r.forfait.miseEnForme), r.forfait.libelle);
});

cas("une liste à puces reste une liste dans le forfait", () => {
  const r = forfaitDesLignes(
    [{ ...chene, id: "p", libelle: "Taille\nRamassage", miseEnForme: { blocs: [{ liste: "puces", bouts: [{ texte: "Taille" }] }, { liste: "puces", bouts: [{ texte: "Ramassage" }] }] } }, chene],
    "20.00"
  );
  assert.ok(r.ok);
  assert.ok(r.forfait.miseEnForme);
  assert.equal(r.forfait.miseEnForme.blocs[0].liste, "puces");
  assert.equal(r.forfait.miseEnForme.blocs[2].liste, undefined);
});

cas("une forme qui ne redonne plus son texte ne s'applique pas : le texte gagne", () => {
  const r = forfaitDesLignes([{ ...cypres, libelle: "Cyprès réécrit par la dictée" }, chene], "20.00");
  assert.ok(r.ok);
  assert.equal(r.forfait.miseEnForme, null);
});

cas("sans aucune forme sur les lignes, le forfait n'en porte pas", () => {
  const r = forfaitDesLignes([taille, evacuation], "20.00");
  assert.ok(r.ok);
  assert.equal(r.forfait.miseEnForme, null);
});

cas("la ligne de main d'œuvre sans description garde sa place dans la forme", () => {
  const r = forfaitDesLignes([cypres, { ...mo, tauxTva: null }], "20.00");
  assert.ok(r.ok);
  assert.ok(r.forfait.miseEnForme);
  assert.equal(texteDeLaForme(r.forfait.miseEnForme), r.forfait.libelle);
  assert.deepEqual(r.forfait.miseEnForme.blocs.at(-1), { bouts: [{ texte: "Main d’œuvre" }] });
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
  reference: "HAI40",
  lignesDuForfait: null,
  prestations: ["p1"],
};

cas("une ligne liée avant la référence (migration 0260) se relit sans elle, elle ne se refuse pas", () => {
  const dAvant = Object.fromEntries(Object.entries(gardee).filter(([cle]) => cle !== "reference"));
  assert.deepEqual(lireLesLignesDuForfait([dAvant, dAvant]), [{ ...gardee, reference: null }, { ...gardee, reference: null }]);
  assert.deepEqual(lireLesLignesDuForfait([gardee, { ...gardee, reference: 12 }])?.[1], { ...gardee, reference: null }, "une référence illisible part seule");
});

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

// ─── SUR LA FACTURE — sa planche du 11 décembre 2026 ─────────────────────────

const deFacture: LigneDeFactureDuForfait = {
  libelle: "Remplacement de tuiles",
  miseEnForme: null,
  quantite: "12.00",
  prixUnitaire: "15.00",
  unite: "u",
  tauxTva: "10.00",
  reference: "TU-12",
  lignesDuForfait: null,
};

cas("facture : les lignes gardées se relisent telles quelles", () => {
  const lues = lireLesLignesDeFactureDuForfait(JSON.parse(JSON.stringify([deFacture, { ...deFacture, libelle: "Gouttière" }])));
  assert.ok(lues);
  assert.deepEqual(lues[0], deFacture);
  assert.equal(lues[1].libelle, "Gouttière");
  assert.ok(seDelieSurLaFacture([deFacture, deFacture]));
  // Un forfait lié avant la référence (migration 0277) se délie, sans elle.
  const { reference: _sans, ...dAvant } = deFacture;
  const anciennes = lireLesLignesDeFactureDuForfait([dAvant, dAvant]);
  assert.ok(anciennes, "un forfait d'avant la référence ne se délie plus");
  assert.equal(anciennes[0].reference, null);
});

cas("facture : un contenu abîmé ne se délie pas", () => {
  assert.equal(lireLesLignesDeFactureDuForfait(null), null);
  assert.equal(lireLesLignesDeFactureDuForfait([deFacture]), null);
  assert.equal(lireLesLignesDeFactureDuForfait([deFacture, { ...deFacture, prixUnitaire: 15 }]), null);
  assert.equal(lireLesLignesDeFactureDuForfait([deFacture, { ...deFacture, tauxTva: 10 }]), null);
  assert.equal(seDelieSurLaFacture(undefined), false);
});

cas("facture : un forfait dans un forfait se garde, et se relit", () => {
  const lues = lireLesLignesDeFactureDuForfait([{ ...deFacture, lignesDuForfait: [deFacture, deFacture] }, deFacture]);
  assert.ok(lues);
  assert.deepEqual(lues[0].lignesDuForfait, [deFacture, deFacture]);
});

cas("facture : la même règle donne le même total, au centime", () => {
  const r = forfaitDesLignes(
    [
      { id: "t", libelle: "Tuiles", quantite: "12", prixUnitaire: "15", tauxTva: "10.00" },
      { id: "g", libelle: "Gouttière", quantite: "1", prixUnitaire: "120", tauxTva: "10.00" },
      { id: "e", libelle: "Gravats", quantite: "1", prixUnitaire: "90", tauxTva: "10.00" },
    ],
    "10.00"
  );
  assert.ok(r.ok);
  assert.equal(r.forfait.prixUnitaire, "390.00");
  assert.equal(r.forfait.libelle, "Tuiles\nGouttière\nGravats");
});

if (echecs > 0) {
  console.log(`\n${echecs} cas en échec`);
  process.exit(1);
}
console.log("\nLier en forfait : tout est vert.");
