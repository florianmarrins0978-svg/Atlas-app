import assert from "node:assert/strict";
import { bandesDeLaCapture } from "../src/lib/bandes-d-une-capture";

// LES BANDES SOMBRES D'UNE CAPTURE D'ÉCRAN, retirées à l'affichage.
//
// Sa capture du 16 décembre 2026 : *« le devis s'affiche en noir »*. Le devis
// était une capture d'écran de son téléphone, un PDF ouvert sur le fond gris
// très sombre de la visionneuse du téléphone (41, 42, 47) : un tiers de
// l'image était ce fond. Ces cas tiennent la règle sans navigateur ; la
// visionneuse l'applique (`VisionneusePdf.tsx`), et la suite navigateur
// `test-fournisseurs-devis-e2e.ts` regarde le résultat.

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

type Rgb = [number, number, number];
const FOND: Rgb = [41, 42, 47];
const PAPIER: Rgb = [255, 255, 255];

/** Une image RGBA : `peindre(x, y)` donne la couleur de chaque point. */
function image(largeur: number, hauteur: number, peindre: (x: number, y: number) => Rgb): Uint8ClampedArray {
  const px = new Uint8ClampedArray(largeur * hauteur * 4);
  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      const [r, g, b] = peindre(x, y);
      const i = (y * largeur + x) * 4;
      px[i] = r;
      px[i + 1] = g;
      px[i + 2] = b;
      px[i + 3] = 255;
    }
  }
  return px;
}

/** Une page de devis : du papier, et quelques lignes d'encre. */
const page = (x: number, y: number): Rgb => (y % 9 === 4 && x % 7 !== 0 ? [20, 20, 20] : PAPIER);
const proche = (a: number, b: number) => Math.abs(a - b) < 0.011;

test("une capture de PDF sur fond sombre perd ses bandes du haut et du bas", () => {
  // 108 × 234 comme son écran 1080 × 2340 ; la page A4 au milieu, 153 de haut.
  const px = image(108, 234, (x, y) => (y < 40 || y >= 193 ? FOND : page(x, y)));
  const b = bandesDeLaCapture(px, 108, 234);
  assert.ok(proche(b.haut, 40 / 234), `haut ${b.haut}`);
  assert.ok(proche(b.bas, 41 / 234), `bas ${b.bas}`);
  assert.equal(b.gauche, 0);
  assert.equal(b.droite, 0);
});

test("le grain d'un JPEG (quelques points d'écart) n'empêche pas de reconnaître la bande", () => {
  const px = image(108, 234, (x, y) =>
    y < 40 || y >= 193 ? [FOND[0] + ((x * 7 + y) % 5) - 2, FOND[1] + ((x + y * 3) % 5) - 2, FOND[2] + ((x * y) % 5) - 2] : page(x, y)
  );
  const b = bandesDeLaCapture(px, 108, 234);
  assert.ok(proche(b.haut, 40 / 234) && proche(b.bas, 41 / 234), JSON.stringify(b));
});

test("la rangée qui mêle la bande et la page part avec la bande : aucun fil sombre au bord", () => {
  // Réduite pour l'analyse, l'image a une rangée grise entre le fond et la
  // page. Gardée, elle laissait un fil sombre en haut de la page.
  const mele: Rgb = [148, 148, 151];
  const px = image(108, 234, (x, y) => (y < 40 || y >= 193 ? FOND : y === 40 || y === 192 ? mele : page(x, y)));
  const b = bandesDeLaCapture(px, 108, 234);
  assert.ok(Math.round(b.haut * 234) >= 41, `haut ${b.haut * 234} rangées`);
  assert.ok(Math.round(b.bas * 234) >= 42, `bas ${b.bas * 234} rangées`);
});

test("une capture d'écran couchée perd ses bandes de côté", () => {
  const px = image(234, 108, (x, y) => (x < 30 || x >= 204 ? FOND : page(x, y)));
  const b = bandesDeLaCapture(px, 234, 108);
  assert.ok(proche(b.gauche, 30 / 234) && proche(b.droite, 30 / 234), JSON.stringify(b));
  assert.equal(b.haut, 0);
  assert.equal(b.bas, 0);
});

test("les marges blanches du papier restent : c'est le document", () => {
  const px = image(100, 140, (x, y) => (x < 10 || x >= 90 || y < 12 || y >= 128 ? PAPIER : page(x, y)));
  assert.deepEqual(bandesDeLaCapture(px, 100, 140), { haut: 0, bas: 0, gauche: 0, droite: 0 });
});

test("une vraie photo de devis posé sur une table ne perd rien", () => {
  // Le bois a du grain : aucune ligne n'est d'une seule couleur.
  const px = image(100, 140, (x, y) =>
    x < 12 || x >= 88 || y < 15 || y >= 125 ? [110 + ((x * 13 + y * 7) % 40), 90 + ((x * 5 + y * 11) % 30), 70] : page(x, y)
  );
  assert.deepEqual(bandesDeLaCapture(px, 100, 140), { haut: 0, bas: 0, gauche: 0, droite: 0 });
});

test("un trait d'un point au bord n'est pas une bande", () => {
  const px = image(100, 140, (x, y) => (y === 0 || y === 139 ? FOND : page(x, y)));
  assert.deepEqual(bandesDeLaCapture(px, 100, 140), { haut: 0, bas: 0, gauche: 0, droite: 0 });
});

test("une image presque toute sombre se montre entière : rien ne se coupe à l'aveugle", () => {
  const nuit = image(100, 140, (x, y) => (y >= 65 && y < 75 && x >= 40 && x < 60 ? PAPIER : FOND));
  assert.deepEqual(bandesDeLaCapture(nuit, 100, 140), { haut: 0, bas: 0, gauche: 0, droite: 0 });
  const vide = image(10, 10, () => FOND);
  assert.deepEqual(bandesDeLaCapture(vide, 10, 10), { haut: 0, bas: 0, gauche: 0, droite: 0 });
});

test("une image vide ou mal formée ne fait rien tomber", () => {
  assert.deepEqual(bandesDeLaCapture(new Uint8ClampedArray(0), 0, 0), { haut: 0, bas: 0, gauche: 0, droite: 0 });
  assert.deepEqual(bandesDeLaCapture(new Uint8ClampedArray(8), 10, 10), { haut: 0, bas: 0, gauche: 0, droite: 0 });
});

console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
if (failed > 0) process.exit(1);
