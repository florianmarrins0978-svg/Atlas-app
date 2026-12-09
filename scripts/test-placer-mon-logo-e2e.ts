// « PLACER MON LOGO », DE SON DOIGT JUSQU'À LA BASE — sa planche du 8 décembre
// 2026 (`appli/logo-a-sa-place.html`), codée sur son « coder cette planche-là ».
//
// `test-places-du-papier.ts` tient la règle, `test-logo-a-sa-place-pdf.ts` le
// papier, `test-places-du-papier-db.ts` la colonne. Chacune resterait verte si
// l'écran n'enregistrait rien, ou si le bouton qui y mène n'existait pas. Ce
// qui compte ici est le FIL : il glisse son logo, et la base porte sa place.
//
// Les gestes sont joués comme lui les joue : le doigt sur le logo, le curseur
// au clavier, l'interrupteur touché. Jamais une action serveur appelée à sa
// place (`CLAUDE.md` §5 quater : éprouver le geste du patron).
//
// Usage : npm run test:e2e -- --seulement placer-mon-logo
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { Pool } from "pg";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";
import { MARGE_PAGE, opaciteDuCurseur, type PlacesDuPapier } from "../src/lib/places-du-papier";

const CAPTURES = process.env.CAPTURES_E2E ?? "/tmp/captures-atlas";
const BASE = ADRESSE;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

let echecs = 0;
const cas = async (nom: string, verifier: () => Promise<void>) => {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
};

/** Attend que la BASE porte la valeur, jamais un délai fixe. */
async function attendreEnBase<T>(lire: () => Promise<T>, tient: (v: T) => boolean, msMax = 20_000) {
  const fin = Date.now() + msMax;
  let dernier = await lire();
  while (!tient(dernier) && Date.now() < fin) {
    await new Promise((r) => setTimeout(r, 200));
    dernier = await lire();
  }
  return dernier;
}

// Le compte de démonstration : la première entreprise.
const placesEnBase = async () =>
  ((await pool.query<{ doc_places: PlacesDuPapier | null }>(`SELECT doc_places FROM entreprises ORDER BY created_at LIMIT 1`))
    .rows[0]?.doc_places ?? null);

/** Un PNG de 400 × 100 pixels, en largeur comme la plupart des logos. */
function pngEnLargeur(): Buffer {
  const largeur = 400;
  const hauteur = 100;
  const crc32 = (donnees: Buffer) => {
    let c = 0xffffffff;
    for (const octet of donnees) {
      c ^= octet;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const morceau = (nom: string, corps: Buffer) => {
    const entete = Buffer.alloc(8);
    entete.writeUInt32BE(corps.length, 0);
    entete.write(nom, 4, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(nom, "ascii"), corps])), 0);
    return Buffer.concat([entete, corps, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largeur, 0);
  ihdr.writeUInt32BE(hauteur, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const ligne = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: largeur * 3 }, (_, i) => (i % 3 === 1 ? 110 : 60)))]);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    morceau("IHDR", ihdr),
    morceau("IDAT", deflateSync(Buffer.concat(Array.from({ length: hauteur }, () => ligne)))),
    morceau("IEND", Buffer.alloc(0)),
  ]);
}

/** La page posée pour de bon : chaque morceau chargé, le logo dessus. */
async function attendreLaPage(page: Page) {
  await page.waitForSelector('[data-atlas="placer-logo"]', { timeout: 30_000 });
  await page.waitForFunction(
    () => {
      const imgs = [...document.querySelectorAll<HTMLImageElement>('[data-atlas="placer-page"] img')];
      return imgs.length >= 5 && imgs.every((i) => i.complete && i.naturalWidth > 0);
    },
    undefined,
    { timeout: 30_000 }
  );
}

/** Le haut du morceau du nom, en pixels : il descend quand le logo le touche. */
const hautDuNom = (page: Page) =>
  page.locator('[data-atlas="placer-page"] > img').first().evaluate((n) => parseFloat((n as HTMLElement).style.top));

async function glisser(page: Page, dx: number, dy: number) {
  const b = await page.locator('[data-atlas="placer-logo"]').boundingBox();
  assert.ok(b && b.width > 4, "le logo ne se mesure pas : rien à glisser");
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + (dx * i) / 10, y + (dy * i) / 10);
  await page.mouse.up();
}

async function main() {
  const navigateur = await lancerNavigateur();
  // Un téléphone : c'est là qu'il le place, du doigt.
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();

  console.log("=== Placer mon logo, de bout en bout ===\n");

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  // Un point de départ connu : la place d'aujourd'hui.
  await pool.query(`UPDATE entreprises SET doc_places = NULL`);

  await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-atlas="logo-choisir"]', { timeout: 30_000 });

  await cas("sans logo, rien à placer : le bouton n'est pas là", async () => {
    if ((await page.locator('[data-atlas="logo-retirer"]').count()) > 0) {
      await page.click('[data-atlas="logo-retirer"]');
      await page.locator('[data-atlas="logo-retirer"]').waitFor({ state: "detached", timeout: 20_000 });
    }
    assert.equal(await page.locator('[data-atlas="logo-placer"]').count(), 0);
  });

  await page.setInputFiles('[data-atlas="logo-fichier"]', { name: "logo.png", mimeType: "image/png", buffer: pngEnLargeur() });
  await page.waitForSelector('[data-atlas="logo-case"] img', { timeout: 30_000 });

  await cas("« Placer sur la page » mène à l'écran du logo", async () => {
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
    await attendreLaPage(page);
  });

  await cas("ouvrir l'écran n'enregistre rien", async () => {
    await page.waitForTimeout(1_200);
    assert.equal(await placesEnBase(), null, "l'ouverture a écrit une place qu'il n'a pas choisie");
  });

  await cas("glissé vers le bas, le logo pousse le nom, et sa place part en base", async () => {
    // Tout droit : il reste au-dessus du nom, qui doit donc descendre avec lui.
    const avant = await hautDuNom(page);
    await glisser(page, 0, 50);
    const lu = await attendreEnBase(placesEnBase, (p) => !!p && p.tete.t > MARGE_PAGE + 20);
    assert.ok(lu, "la place glissée n'est pas arrivée en base");
    // La règle du PDF, sur l'écran : le nom passe sous le logo descendu.
    assert.ok((await hautDuNom(page)) > avant, "le nom n'est pas passé sous le logo");
  });

  await cas("glissé vers la droite, il prend sa nouvelle place en base", async () => {
    await glisser(page, 120, 0);
    const lu = await attendreEnBase(placesEnBase, (p) => !!p && p.tete.x > MARGE_PAGE + 60);
    assert.ok(lu && lu.tete.x > MARGE_PAGE + 60, `x en base : ${lu?.tete.x}`);
  });

  await cas("au clavier, un crochet le tourne de cinq degrés", async () => {
    await page.focus('[data-atlas="placer-logo"]');
    await page.keyboard.press("]");
    const lu = await attendreEnBase(placesEnBase, (p) => !!p && Math.abs(p.tete.a - 5) < 0.01);
    assert.ok(lu && Math.abs(lu.tete.a - 5) < 0.01, `angle en base : ${lu?.tete.a}`);
    const transforme = await page.locator('[data-atlas="placer-logo"]').evaluate((n) => (n as HTMLElement).style.transform);
    assert.match(transforme, /rotate\(5deg\)/);
  });

  await cas("le curseur « Visibilité » pâlit le logo, à l'écran et en base", async () => {
    const curseur = page.locator('[data-atlas="placer-visibilite"]');
    await curseur.focus();
    await page.keyboard.press("Home");
    for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowRight");
    const voulue = opaciteDuCurseur(40);
    const lu = await attendreEnBase(placesEnBase, (p) => !!p && Math.abs(p.tete.intensite - voulue) < 0.005);
    assert.ok(lu && Math.abs(lu.tete.intensite - voulue) < 0.005, `intensité en base : ${lu?.tete.intensite}, voulue ${voulue}`);
    const opacite = await page.locator('[data-atlas="placer-logo"]').evaluate((n) => Number((n as HTMLElement).style.opacity));
    assert.ok(Math.abs(opacite - voulue) < 0.005, `opacité à l'écran : ${opacite}`);
  });

  mkdirSync(CAPTURES, { recursive: true });
  await page.screenshot({ path: `${CAPTURES}/placer-mon-logo.png`, fullPage: true });

  await cas("« En tête de page » décoché : le logo quitte la page, et la base le dit", async () => {
    await page.click('[data-atlas="bascule-logo-en-tete"]');
    await page.locator('[data-atlas="placer-logo"]').waitFor({ state: "detached", timeout: 10_000 });
    const lu = await attendreEnBase(placesEnBase, (p) => !!p && p.tete.visible === false);
    assert.equal(lu?.tete.visible, false);
  });

  await cas("caché, il n'est plus sur l'écran où il rédige son devis", async () => {
    // Le PDF ne le porte plus : l'écran qui montre le devis comme il partira
    // ne doit pas le montrer non plus.
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `M. Place ${Date.now()}`);
    const idChantier = await creerPuisFiche(page, BASE);
    await page.goto(`${BASE}/chantiers/${idChantier}/devis-complet`, { waitUntil: "networkidle" });
    await page.locator('[aria-label="Nom de l\'entreprise"]').first().waitFor({ timeout: 30_000 });
    assert.equal(await page.locator('[data-atlas="logo-devis"]').count(), 0, "le logo caché est encore sur l'écran du devis");
  });

  await page.goto(`${BASE}/reglages/documents/allure/placer`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-atlas="bascule-logo-en-tete"]', { timeout: 30_000 });

  await cas("recoché, il revient à la place qu'il avait", async () => {
    await page.click('[data-atlas="bascule-logo-en-tete"]');
    await attendreLaPage(page);
    const lu = await attendreEnBase(placesEnBase, (p) => !!p && p.tete.visible === true);
    assert.ok(lu && lu.tete.x > MARGE_PAGE + 60, "recoché, le logo a perdu sa place");
  });

  await cas("l'aperçu de L'allure le montre à sa place, tourné et pâli", async () => {
    await page.click('[aria-label="Retour"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure`, { timeout: 30_000 });
    const logo = page.locator('[data-atlas="allure-feuille"] img').first();
    await logo.waitFor({ timeout: 30_000 });
    // La marge est un `calc` : seule la valeur CALCULÉE se mesure.
    await page.waitForFunction(() => {
      const i = document.querySelector<HTMLImageElement>('[data-atlas="allure-feuille"] img');
      return !!i && i.complete && i.naturalWidth > 0 && parseFloat(getComputedStyle(i).marginLeft) > 0;
    });
    const style = await logo.evaluate((n) => ({ marge: getComputedStyle(n).marginLeft, transform: (n as HTMLElement).style.transform, opacite: Number((n as HTMLElement).style.opacity) }));
    assert.ok(parseFloat(style.marge) > 10, `le logo de l'aperçu est resté à gauche (marge ${style.marge})`);
    assert.match(style.transform, /rotate\(5deg\)/);
    assert.ok(style.opacite < 1);
    await page.screenshot({ path: `${CAPTURES}/allure-logo-place.png` });
  });

  await cas("« Remettre le logo comme aujourd'hui » efface sa place, et le bouton s'en va", async () => {
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
    await attendreLaPage(page);
    await page.click('[data-atlas="placer-remettre"]');
    const lu = await attendreEnBase(placesEnBase, (p) => p === null);
    assert.equal(lu, null, "la place du jour s'est écrite en clair");
    await page.locator('[data-atlas="placer-remettre"]').waitFor({ state: "detached", timeout: 10_000 });
  });

  await contexte.close();
  await navigateur.close();
  await pool.end();

  console.log(
    echecs === 0
      ? "\n✅ Son logo va de son doigt jusqu'à la base, et l'aperçu le suit."
      : `\n❌ Placer mon logo : ${echecs} échec(s).`
  );
  if (echecs > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
