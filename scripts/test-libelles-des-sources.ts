/* =======================================================================
   Sous « Sources », l'assistant parle la langue du patron.

   **Vu le 28 décembre 2026, en refigeant la visite guidée** : la réponse
   de l'assistant finissait par « Sources : • RechercherChantier • Devis ».
   L'écran tenait sa propre table de libellés, qui nommait 13 outils sur
   34 ; les vingt et un autres s'affichaient sous leur nom de code. Le libellé
   vit maintenant sur l'outil (`Outil.libelle`), et l'action le donne à
   l'écran (`libellesDesSources`).

   Ce qu'on tient : chaque outil du registre a un libellé qui n'est pas un
   nom de code ; deux outils qui disent la même chose ne s'affichent
   qu'une fois ; un nom hors du registre ne passe pas en silence.
   ======================================================================= */
import assert from "node:assert";
import { libellesDesSources, outilsDisponibles } from "../src/server/ai/tools/registre";

const NOM_DE_CODE = /^[A-Z][a-z]+[A-Z]/;
let passes = 0;
const cas = (nom: string, f: () => void) => {
  f();
  passes++;
  console.log(`  ✓ ${nom}`);
};

cas("chaque outil du registre porte un libellé lisible", () => {
  assert.ok(outilsDisponibles.length >= 30, `registre trop court pour être le vrai : ${outilsDisponibles.length}`);
  const fautifs = outilsDisponibles.filter((o) => !o.libelle?.trim() || o.libelle === o.nom || NOM_DE_CODE.test(o.libelle));
  assert.deepStrictEqual(fautifs.map((o) => o.nom), []);
});

cas("tous les outils servis : aucun nom de code à l'écran", () => {
  const vus = libellesDesSources(outilsDisponibles.map((o) => o.nom));
  assert.deepStrictEqual(vus.filter((l) => NOM_DE_CODE.test(l)), []);
});

cas("la recherche d'un chantier se lit « Chantiers »", () => {
  assert.deepStrictEqual(libellesDesSources(["RechercherChantier", "LireDevis"]), ["Chantiers", "Devis"]);
});

cas("deux outils de tarifs ne disent « Tarifs » qu'une fois", () => {
  assert.deepStrictEqual(libellesDesSources(["LireTarifs", "RechercherTarifsCompatibles", "LireTarifs"]), ["Tarifs"]);
});

cas("un nom hors du registre ne passe pas en silence", () => {
  assert.throws(() => libellesDesSources(["OutilInconnu"]), /hors du registre/);
});

console.log(`\n${passes}/5 cas verts`);
process.exit(0);
