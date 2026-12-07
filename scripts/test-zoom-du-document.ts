import assert from "node:assert/strict";
import {
  PIXELS_MAX_PAR_TOILE,
  ZOOM_MAX,
  borne,
  defilementPourGarder,
  definitionDeLaToile,
  facteurDeLaMolette,
  pointSousLeDoigt,
  souple,
} from "../src/lib/zoom-du-document";

// **Le zoom à deux doigts sur un document** — sa capture du 7 décembre 2026 sur
// « Voir un exemple » (*« je peux pas zoomer »*), et sa planche
// (`appli/soignee/zoom-sur-la-facture.html`). Cette suite tient les règles du
// geste, sans écran : ce qui reste sous le doigt, jusqu'où ça grandit, et la
// toile qu'un iPhone accepte de peindre.

let echecs = 0;
function cas(nom: string, verifier: () => void) {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

console.log("=== Le zoom du document ===\n");

cas("la page ne rapetisse pas sous sa taille et ne dépasse pas quatre fois", () => {
  assert.equal(borne(0.4), 1);
  assert.equal(borne(2.2), 2.2);
  assert.equal(borne(9), ZOOM_MAX);
});

cas("au-delà des bornes, le doigt sent du jeu, jamais un mur ni un saut", () => {
  assert.equal(souple(2), 2);
  assert.ok(souple(0.5) < 1 && souple(0.5) > 0.5, "en dessous de 1, la page rapetisse moins que le doigt");
  assert.ok(souple(6) > ZOOM_MAX && souple(6) < 6, "au-dessus de 4, la page grandit moins que le doigt");
  assert.ok(Math.abs(souple(1 - 1e-9) - 1) < 1e-6 && Math.abs(souple(ZOOM_MAX + 1e-9) - ZOOM_MAX) < 1e-6, "pas de saut aux bornes");
});

// Le cadre à 24 points du bord, à 300 points du haut de la page défilée de 0.
const CADRE = { gauche: 24, haut: 300 };

cas("le point touché reste sous le doigt quand la page grandit", () => {
  const doigt = { x: 250, y: 520 };
  const a = pointSousLeDoigt({ doigtX: doigt.x, doigtY: doigt.y, ...CADRE, defileDeCote: 0, z: 1 });
  for (const z of [1.5, 2.5, 4]) {
    const v = defilementPourGarder({ ...a, z, doigtX: doigt.x, doigtY: doigt.y, gauche: CADRE.gauche, hautDansLaPage: CADRE.haut });
    // Où le point est-il maintenant à l'écran ?
    const x = CADRE.gauche - v.deCote + a.dx * z;
    const y = CADRE.haut - v.enHauteur + a.dy * z;
    assert.ok(Math.abs(x - doigt.x) < 1e-9 && Math.abs(y - doigt.y) < 1e-9, `à ${z} fois, le point a glissé en ${x}, ${y}`);
  }
});

cas("le point se retrouve sur une page déjà agrandie et défilée", () => {
  // Agrandie deux fois, défilée de 100 de côté et de 400 en hauteur.
  const z = 2;
  const defilee = { haut: CADRE.haut - 400 };
  const a = pointSousLeDoigt({ doigtX: 200, doigtY: 300, gauche: CADRE.gauche, haut: defilee.haut, defileDeCote: 100, z });
  assert.deepEqual(a, { dx: (200 - 24 + 100) / 2, dy: (300 + 100) / 2 });
  const v = defilementPourGarder({ ...a, z, doigtX: 200, doigtY: 300, gauche: CADRE.gauche, hautDansLaPage: CADRE.haut });
  assert.deepEqual(v, { deCote: 100, enHauteur: 400 }, "à taille égale, rien ne doit bouger");
});

cas("revenue à sa taille, la page ne défile plus de côté", () => {
  const a = { dx: 300, dy: 200 };
  const v = defilementPourGarder({ ...a, z: 1, doigtX: 330, doigtY: 500, gauche: 24, hautDansLaPage: 300 });
  assert.equal(v.deCote, 0);
});

cas("un cran de molette agrandit d'une fois et demie au plus ; le pavé, en douceur", () => {
  assert.ok(facteurDeLaMolette(-100) <= 1.5 && facteurDeLaMolette(-100) > 1.4);
  assert.ok(facteurDeLaMolette(100) >= 1 / 1.5 && facteurDeLaMolette(100) < 1);
  assert.ok(Math.abs(facteurDeLaMolette(-3) - 1.03) < 0.01);
});

const A4 = Math.SQRT2;

cas("à taille normale, la toile garde la définition de l'écran", () => {
  assert.equal(definitionDeLaToile({ densite: 3, z: 1, largeur: 342, rapport: A4, pixelsMax: PIXELS_MAX_PAR_TOILE }), 3);
});

cas("agrandie, la toile se peint plus fine, sans dépasser ce qu'un iPhone accepte", () => {
  const d = definitionDeLaToile({ densite: 2, z: 2, largeur: 342, rapport: A4, pixelsMax: PIXELS_MAX_PAR_TOILE });
  assert.equal(d, 4, "deux fois plus grande sur un écran de densité 2 : quatre points par point");
  for (const z of [2.5, 4]) {
    const dd = definitionDeLaToile({ densite: 3, z, largeur: 342, rapport: A4, pixelsMax: PIXELS_MAX_PAR_TOILE });
    const largeur = 342 * dd;
    assert.ok(largeur * largeur * A4 <= PIXELS_MAX_PAR_TOILE + 1, `à ${z} fois, la toile ferait ${Math.round(largeur * largeur * A4)} points`);
    assert.ok(dd >= 3, "jamais moins fine qu'à taille normale");
  }
});

if (echecs) {
  console.error(`\n${echecs} cas en échec.`);
  process.exit(1);
}
console.log("\nToutes les règles du zoom tiennent.");
