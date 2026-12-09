// Son logo en PDF, peint en PNG sur le téléphone — sa demande du 8 décembre
// 2026 : *« pouvoir importer en PDF et pouvoir aller dans Fichiers, même pour
// le logo »*.
//
// Ce que cette suite tient, sans navigateur :
//   1. le cadre se pose sur ce qui est DESSINÉ, que la page soit transparente
//      ou peinte en blanc (un logo exporté dans le coin d'un A4) ;
//   2. une page vide n'est pas un logo ;
//   3. la toile reste dans la mémoire d'un téléphone, et le logo gardé sous
//      2 000 pixels ;
//   4. les DEUX choix de logo proposent le PDF (donc « Fichiers ») et passent
//      par le même chemin, qui garde la règle du serveur (`refusDuLogo`).
//
// La peinture elle-même (pdf.js, la toile) se joue dans un vrai navigateur :
// `scripts/test-logo-pdf-au-navigateur.ts`.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  COTE_LOGO_MAX,
  PIXELS_RENDU_MAX,
  cadreDuDessin,
  echelleDuRendu,
  tailleDuLogo,
} from "../src/lib/logo-depuis-un-pdf";
import { estUnPdf } from "../src/lib/type-de-fichier";
import { ACCEPT_LOGO, LOGOS_ACCEPTES } from "../src/lib/allure-documents";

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

/** Une page de `l` × `h` pixels, d'un fond donné, avec un pavé dessiné. */
function page(l: number, h: number, fond: [number, number, number, number], pave?: { x: number; y: number; l: number; h: number }) {
  const px = new Uint8ClampedArray(l * h * 4);
  for (let i = 0; i < l * h; i++) px.set(fond, i * 4);
  if (pave) {
    for (let y = pave.y; y < pave.y + pave.h; y++) {
      for (let x = pave.x; x < pave.x + pave.l; x++) px.set([30, 80, 140, 255], (y * l + x) * 4);
    }
  }
  return px;
}

const RACINE = path.join(__dirname, "..");
const code = (chemin: string) => readFileSync(path.join(RACINE, chemin), "utf-8");

console.log("=== Son logo en PDF ===\n");

essai("sur une page TRANSPARENTE, le cadre tient le dessin et sa petite marge", () => {
  const c = cadreDuDessin(page(400, 300, [0, 0, 0, 0], { x: 100, y: 50, l: 200, h: 80 }), 400, 300);
  assert.ok(c, "aucun cadre trouvé");
  // Marge : 1 % du grand côté du dessin, deux pixels au moins.
  assert.deepEqual(c, { x: 98, y: 48, largeur: 204, hauteur: 84 });
});

essai("sur une page PEINTE EN BLANC, le blanc compte comme du vide", () => {
  const c = cadreDuDessin(page(400, 300, [255, 255, 255, 255], { x: 10, y: 20, l: 50, h: 30 }), 400, 300);
  assert.deepEqual(c, { x: 8, y: 18, largeur: 54, hauteur: 34 });
});

essai("la marge ne sort jamais de la page", () => {
  const c = cadreDuDessin(page(100, 100, [0, 0, 0, 0], { x: 0, y: 0, l: 100, h: 100 }), 100, 100);
  assert.deepEqual(c, { x: 0, y: 0, largeur: 100, hauteur: 100 });
});

essai("une page vide, ou toute blanche, n'est pas un logo", () => {
  assert.equal(cadreDuDessin(page(50, 50, [0, 0, 0, 0]), 50, 50), null);
  assert.equal(cadreDuDessin(page(50, 50, [255, 255, 255, 255]), 50, 50), null);
});

essai("une page A4 se peint dans la mémoire d'un téléphone", () => {
  const e = echelleDuRendu(595, 842);
  assert.ok(595 * e * 842 * e <= PIXELS_RENDU_MAX + 1, "la toile dépasse ce qu'on s'autorise");
  assert.ok(e > 3.5, `un A4 peint trop petit pour un logo net : ${e.toFixed(2)} pixel(s) par point`);
});

essai("un petit PDF de logo est peint finement, sans démesure", () => {
  assert.equal(echelleDuRendu(200, 80), 8);
});

essai("le logo gardé ne dépasse pas 2 000 pixels, à proportion gardée", () => {
  assert.deepEqual(tailleDuLogo({ x: 0, y: 0, largeur: 4000, hauteur: 1000 }), { largeur: COTE_LOGO_MAX, hauteur: 500 });
  assert.deepEqual(tailleDuLogo({ x: 0, y: 0, largeur: 400, hauteur: 100 }), { largeur: 400, hauteur: 100 });
  assert.deepEqual(tailleDuLogo({ x: 0, y: 0, largeur: 400, hauteur: 100 }, 0.5), { largeur: 200, hauteur: 50 });
});

essai("un PDF se reconnaît à son type, ou à son nom quand le type manque", () => {
  assert.ok(estUnPdf("application/pdf", "logo"));
  assert.ok(estUnPdf("", "Logo SAP.PDF"));
  assert.ok(estUnPdf("application/octet-stream", "logo.pdf"));
  assert.ok(!estUnPdf("image/png", "logo.pdf"), "un PNG mal nommé reste un PNG");
  assert.ok(!estUnPdf("", "logo.png"));
});

essai("le choix propose le PDF, et le serveur ne reçoit toujours que PNG ou JPEG", () => {
  assert.ok(ACCEPT_LOGO.split(",").includes("application/pdf"));
  assert.deepEqual([...LOGOS_ACCEPTES], ["image/png", "image/jpeg"]);
});

essai("les DEUX choix de logo proposent le PDF, et passent par le même chemin", () => {
  for (const ecran of ["src/app/reglages/documents/allure/AllureClient.tsx", "src/app/reglages/identite/ServicesALaPersonne.tsx"]) {
    const c = code(ecran);
    assert.match(c, /accept=\{ACCEPT_LOGO\}/, `${ecran} : le choix ne propose pas le PDF`);
    assert.match(c, /await logoPret\(/, `${ecran} : le logo ne passe pas par logoPret`);
    assert.ok(!/refusDuLogo\(/.test(c), `${ecran} : une seconde vérification à côté de logoPret`);
  }
  assert.match(code("src/components/atlas/logo-pret.ts"), /refusDuLogo\(/, "logoPret ne garde plus la règle du serveur");
});

console.log("");
console.log(`Logo en PDF — ${echecs} échec(s).`);
process.exit(echecs > 0 ? 1 : 0);
