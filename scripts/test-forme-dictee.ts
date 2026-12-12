// CE QU'IL DICTE DE MISE EN FORME ARRIVE SUR LA LIGNE DU DEVIS.
//
// **Sa demande du 12 décembre 2026 :** *« si je dis remise en état, tu me le
// surlignes, tu me le mets en gras, police 20, ensuite deux petits points à la
// ligne, tout ça il faut qu'ils comprennent »*.
//
// Le modèle écrit des balises fermées ; `lireLaFormeDictee` les relit en texte
// simple et en forme, au format des lignes du devis. Ce contrôle tient la
// lecture, sans modèle : ce que le modèle écrit vraiment se joue sur son
// espace, avec les clés.

import assert from "node:assert/strict";
import { habillerLeLibelle, lireLaFormeDictee } from "../src/lib/forme-dictee";
import { formeDuLibelle } from "../src/lib/mise-en-forme";
import { SYSTEME as systemeExtraction } from "../src/server/ai/services/extraction-service";
import { systeme as systemeRetouches } from "../src/server/ai/services/retouches-devis-service";
import { lireRetouchesDuModele, changementApplicable } from "../src/lib/retouches-devis";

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

cas("son exemple : surligné, gras, police 20, deux points, à la ligne", () => {
  const lu = lireLaFormeDictee(
    "[surligne][gras][taille=20]Remise en état[/taille][/gras][/surligne] :\nFauchage de l'ensemble du terrain\nNettoyage des murs"
  );
  assert.equal(lu.texte, "Remise en état :\nFauchage de l'ensemble du terrain\nNettoyage des murs");
  assert.deepEqual(lu.forme, {
    blocs: [
      { bouts: [{ texte: "Remise en état", gras: true, surligne: true, taille: 20 }, { texte: " :" }] },
      { bouts: [{ texte: "Fauchage de l'ensemble du terrain" }] },
      { bouts: [{ texte: "Nettoyage des murs" }] },
    ],
  });
  // Le dépôt ne garde une forme que si son texte redonne le libellé.
  assert.deepEqual(formeDuLibelle(lu.texte, lu.forme), lu.forme);
});

cas("sans balise, aucune forme : le texte simple suffit", () => {
  const lu = lireLaFormeDictee("Remise en état :\nFauchage du terrain");
  assert.equal(lu.texte, "Remise en état :\nFauchage du terrain");
  assert.equal(lu.forme, null);
});

cas("souligné, italique, barré, accents ou non dans la balise", () => {
  const lu = lireLaFormeDictee("[souligné]Taille[/souligné] [italique]de[/italique] [barre]haie[/barre]");
  assert.equal(lu.texte, "Taille de haie");
  assert.deepEqual(lu.forme?.blocs[0].bouts, [
    { texte: "Taille", souligne: true },
    { texte: " " },
    { texte: "de", italique: true },
    { texte: " " },
    { texte: "haie", barre: true },
  ]);
});

cas("une ligne sautée reste une ligne vide", () => {
  const lu = lireLaFormeDictee("[gras]Entretien[/gras]\n\nTonte");
  assert.equal(lu.texte, "Entretien\n\nTonte");
  assert.equal(lu.forme?.blocs.length, 3);
});

cas("puces et numéros deviennent des listes", () => {
  const lu = lireLaFormeDictee("Remise en état :\n[puce]Fauchage\n[numéro]Nettoyage");
  assert.equal(lu.texte, "Remise en état :\nFauchage\nNettoyage");
  assert.equal(lu.forme?.blocs[1].liste, "puces");
  assert.equal(lu.forme?.blocs[2].liste, "numeros");
});

cas("une taille hors de Word va à la plus proche, une police se dit par son nom connu", () => {
  const lu = lireLaFormeDictee("[taille=19]A[/taille] [police=Arial]B[/police] [police=Times New Roman]C[/police]");
  assert.deepEqual(lu.forme?.blocs[0].bouts, [
    { texte: "A", taille: 18 },
    { texte: " " },
    { texte: "B", police: "arimo" },
    { texte: " " },
    { texte: "C", police: "tinos" },
  ]);
});

cas("ses couleurs seulement ; le noir est l'encre ; une autre couleur reste du texte", () => {
  const lu = lireLaFormeDictee("[couleur=bordeaux]A[/couleur][couleur=noir]B[/couleur]");
  assert.deepEqual(lu.forme?.blocs[0].bouts, [{ texte: "A", couleur: "#6e2433" }, { texte: "B" }]);
  // Ce qu'on ne sait pas lire ne se jette pas : il le relira et le corrigera.
  assert.equal(lireLaFormeDictee("[couleur=rouge]A[/couleur]").texte, "[couleur=rouge]A");
});

cas("une balise inconnue reste du texte, une balise ouverte habille jusqu'au bout", () => {
  assert.equal(lireLaFormeDictee("Pose [lot 2]").texte, "Pose [lot 2]");
  const lu = lireLaFormeDictee("[gras]Remise\nen état");
  assert.deepEqual(lu.forme?.blocs.map((b) => b.bouts), [[{ texte: "Remise", gras: true }], [{ texte: "en état", gras: true }]]);
});

cas("un tiret dicté en tête de ligne reste un tiret", () => {
  const lu = lireLaFormeDictee("Remise en état :\n- Fauchage\n- Nettoyage");
  assert.equal(lu.texte, "Remise en état :\n- Fauchage\n- Nettoyage");
  assert.equal(lu.forme, null);
});

cas("la dictée dans le devis transmet la forme jusqu'au changement appliqué", () => {
  const [ajout] = lireRetouchesDuModele({
    retouches: [{ type: "ajouter", libelle: "[gras]Remise en état[/gras] :\nFauchage", quantite: null, unite: null, prixUnitaire: null }],
  });
  assert.equal(ajout.type, "ajouter");
  if (ajout.type !== "ajouter") return;
  assert.equal(ajout.libelle, "Remise en état :\nFauchage");
  const c = changementApplicable({ retouche: ajout, etat: "ok", ligne: null } as never);
  assert.ok(c && c.type === "ajouter" && c.miseEnForme, "la forme se perd avant l'enregistrement");
  assert.deepEqual(formeDuLibelle(c.libelle, c.miseEnForme), c.miseEnForme);
});

cas("la ligne du devis reprend la forme de ses prestations, détail et quantité compris", () => {
  const forme = lireLaFormeDictee("[gras]Remise en état[/gras] :\nFauchage").forme;
  const libelle = "Remise en état :\nFauchage (20 ml)\nSuppression du lierre.";
  const habit = habillerLeLibelle(libelle, [forme, null]);
  assert.ok(habit, "aucune forme reprise");
  assert.deepEqual(habit.blocs[0].bouts, [{ texte: "Remise en état", gras: true }, { texte: " :" }]);
  assert.deepEqual(formeDuLibelle(libelle, habit), habit);
  assert.equal(habillerLeLibelle("Taille de haie", [null, undefined]), null);
});

cas("sans ordre dicté, chaque travail garde sa ligne : la consigne le dit aux deux dictées", () => {
  // Sa question du 12 décembre 2026 : « si je dicte normalement, ça continue
  // de me faire chaque tâche bien séparée ».
  for (const consigne of [systemeExtraction, systemeRetouches()]) {
    assert.match(consigne, /SANS ces mots, rien ne change : chaque travail dicté garde sa propre ligne/);
  }
});

console.log(`\n${echecs === 0 ? "✅ Toutes les vérifications passent." : `❌ ${echecs} échec(s).`}`);
process.exit(echecs === 0 ? 0 : 1);
