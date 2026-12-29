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
import sharp from "sharp";
import type { Page, Request } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";
import { sansAllure, valider } from "./_allures-e2e";
import { imagesRognees } from "./_images-entieres";
import { creerClient } from "../src/server/repositories/clients";
import { creerChantier } from "../src/server/repositories/chantiers";
import { ajouterLignePrix } from "../src/server/repositories/lignes-prix";
import { envoyerDevis, getOuCreerDevisBrouillon } from "../src/server/repositories/devis";
import { terminerChantier } from "../src/server/repositories/factures";
import {
  commeAujourdhui,
  ECART_EN_TETE,
  HAUT_DU_PIED_DE_PAGE,
  HAUTEUR_PAGE,
  LARGEUR_PAGE,
  MARGE_PAGE,
  opaciteDuCurseur,
  type PlacesDuPapier,
} from "../src/lib/places-du-papier";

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

// Le compte de démonstration : la première entreprise. **Ce qu'il règle vit
// dans un brouillon jusqu'à « Valider »** (migration 0253) : on lit donc le
// brouillon du devis, sinon ce que le devis porte.
type Regles = { logos: { id: string | null; cle: string }[]; places: PlacesDuPapier | null; fond: { cle: string } | null };
const reglesEnBase = async (): Promise<Regles> => {
  const { rows } = await pool.query<{ brouillon: Regles | null; places: PlacesDuPapier | null; logo: string | null; fond: string | null }>(
    `SELECT a.reglages AS brouillon, e.doc_places AS places, e.logo_storage_key AS logo, e.fond_storage_key AS fond
       FROM entreprises e
       LEFT JOIN allures_documents a ON a.entreprise_id = e.id AND a.document = 'devis' AND a.etat = 'brouillon'
      ORDER BY e.created_at LIMIT 1`
  );
  const r = rows[0];
  return (
    r.brouillon ?? { logos: r.logo ? [{ id: null, cle: r.logo }] : [], places: r.places, fond: r.fond ? { cle: r.fond } : null }
  );
};
const placesEnBase = async () => (await reglesEnBase()).places;
/** Son premier texte, en base : celui que les cas d'avant le 27 décembre 2026 posaient seul. */
const premier = (p: PlacesDuPapier | null | undefined) => p?.textes?.[0];
const sienEnBase = async () => (await reglesEnBase()).logos.find((l) => l.id === null)?.cle ?? null;
const fondEnBase = async () => (await reglesEnBase()).fond?.cle ?? null;

/** Ses mots à lui, pour l'essai : l'écran n'en invente aucun. */
const SES_MOTS = "Jardins et terrasses";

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

/**
 * Un devis court envoyé au compte de démonstration. « Placer » se règle sur
 * son dernier devis envoyé (`papierPourPlacerLeLogo`) : sans celui-ci, la
 * suite se réglait sur le dernier qu'une autre suite avait envoyé, et celui de
 * `papier-facture` met son total au bas de la page, sans place dessous.
 */
async function envoyerUnDevisCourt(nom: string) {
  const { rows } = await pool.query<{ utilisateurId: string; entrepriseId: string }>(
    `SELECT u.id AS "utilisateurId", m.entreprise_id AS "entrepriseId"
       FROM users u JOIN membres_entreprise m ON m.utilisateur_id = u.id WHERE u.email = 'demo@atlas.local'`
  );
  const ctx = rows[0];
  assert.ok(ctx, "le compte de démonstration est absent : la base n'est pas amorcée");
  const client = await creerClient(ctx, { nom, telephone: "0612345678" });
  const chantier = await creerChantier(ctx, { nom: "Taille", adresseChantier: "5 rue des Lilas", clientId: client.id });
  await ajouterLignePrix(ctx, chantier.id, "Taille de haie", "300.00");
  await envoyerDevis(ctx, (await getOuCreerDevisBrouillon(ctx, chantier.id)).id);
  return { ctx, chantier };
}

/** Une facture au compte de démonstration : « Placer mon logo » s'ouvre sur la sienne, jamais sur un exemple. */
async function faireUneFacture() {
  const { ctx, chantier } = await envoyerUnDevisCourt("Mme Facture");
  await terminerChantier(ctx, chantier.id);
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

/** « Arquer » amène la page sous les yeux, en douceur : on mesure une fois posée. */
async function attendreLaFinDuDefilement(page: Page) {
  let avant = -1;
  for (let i = 0; i < 40; i++) {
    const y = await page.evaluate(() => window.scrollY);
    if (y === avant) return;
    avant = y;
    await page.waitForTimeout(120);
  }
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
  // Ce que l'écran a répondu sous « Changer » : une image qui ne se range pas
  // doit dire pourquoi, pas seulement qu'elle manque en base.
  const ceQueDitLeFond = async () => {
    const refus = page.locator('[data-atlas="placer-fond-refus"]');
    return (await refus.count()) ? `l'écran répond « ${await refus.innerText()} »` : "aucun refus à l'écran";
  };

  console.log("=== Placer mon logo, de bout en bout ===\n");

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  // Un point de départ connu : la place d'aujourd'hui, et son devis.
  await sansAllure(pool);
  await envoyerUnDevisCourt("M. Place");

  await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-atlas="logo-ajouter"], [data-atlas="logo-assez"]', { timeout: 30_000 });

  // **Sans logo, l'écran reste** (lots 2 et 3) : le texte et le fond s'y
  // posent sans lui.
  await cas("sans logo, « Placer sur la page » reste, et le texte s'y pose", async () => {
    // Tous ses logos partent, un par un : le suivant prend la place du premier.
    for (let n = await page.locator('[data-atlas="logo-retirer"]').count(); n > 0; n--) {
      await page.locator('[data-atlas="logo-retirer"]').first().click();
      await page.waitForFunction(
        (reste) => document.querySelectorAll('[data-atlas="logo-retirer"]').length === reste,
        n - 1,
        { timeout: 20_000 }
      );
    }
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
    await page.waitForSelector('[data-atlas="placer-ajouter-texte"]', { timeout: 30_000 });
    assert.equal(await page.locator('[data-atlas="placer-logo"]').count(), 0, "un logo est sur la page alors qu'il n'en a aucun");
    await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-atlas="logo-ajouter"]', { timeout: 30_000 });
  });

  await page.setInputFiles('[data-atlas="logo-fichier"]', { name: "logo.png", mimeType: "image/png", buffer: pngEnLargeur() });
  await page.waitForSelector('[data-atlas="logo-case"] img', { timeout: 30_000 });

  await cas("« Placer sur la page » mène à l'écran du logo", async () => {
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
    await attendreLaPage(page);
  });

  await cas("la page n'est pas noire : ce que le devis laisse vide montre le fond", async () => {
    // **Son patron, le 9 décembre 2026, en agrandissant le logo** : *« tout le
    // contour du logo était devenu foncé, très noir »*. pdf.js 5 peint sur une
    // toile OPAQUE quand on lui passe la toile seule (`alpha: false`) : le fond
    // transparent demandé devenait noir, sur tout téléphone. Aucun cas ne
    // regardait une couleur, et le geste marchait.
    //
    // On lit les morceaux eux-mêmes, pas une capture : un pixel vide du corps
    // (le coin bas gauche, sous les notes) doit être TRANSPARENT.
    const alphas = await page.evaluate(async () => {
      const imgs = [...document.querySelectorAll<HTMLImageElement>('[data-atlas="placer-page"] img')].filter((i) =>
        i.src.startsWith("data:")
      );
      return imgs.map((i) => {
        const c = document.createElement("canvas");
        c.width = i.naturalWidth;
        c.height = i.naturalHeight;
        const ctx = c.getContext("2d");
        if (!ctx || c.width < 4 || c.height < 4) return -1;
        ctx.drawImage(i, 0, 0);
        return ctx.getImageData(1, c.height - 2, 1, 1).data[3];
      });
    });
    assert.equal(alphas.length, 4, `quatre morceaux attendus, ${alphas.length} lus : rien n'est mesuré`);
    assert.deepEqual(alphas, [0, 0, 0, 0], "un morceau de la page est opaque : elle s'affiche noire");
  });

  await cas("ouvrir l'écran n'enregistre rien", async () => {
    await page.waitForTimeout(1_200);
    assert.equal(await placesEnBase(), null, "l'ouverture a écrit une place qu'il n'a pas choisie");
  });

  await cas("glissé vers le bas, le logo pousse le nom, et sa place part en base", async () => {
    // Tout droit : il reste au-dessus du nom, qui doit donc descendre avec lui.
    const avant = await hautDuNom(page);
    await glisser(page, 0, 50);
    const lu = await attendreEnBase(placesEnBase, (p) => (p?.tete?.t ?? 0) > MARGE_PAGE + 20);
    assert.ok(lu, "la place glissée n'est pas arrivée en base");
    // La règle du PDF, sur l'écran : le nom passe sous le logo descendu.
    assert.ok((await hautDuNom(page)) > avant, "le nom n'est pas passé sous le logo");
  });

  await cas("glissé vers la droite, il prend sa nouvelle place en base", async () => {
    await glisser(page, 120, 0);
    const lu = await attendreEnBase(placesEnBase, (p) => (p?.tete?.x ?? 0) > MARGE_PAGE + 60);
    assert.ok((lu?.tete?.x ?? 0) > MARGE_PAGE + 60, `x en base : ${lu?.tete?.x}`);
  });

  await cas("au clavier, un crochet le tourne de cinq degrés", async () => {
    await page.focus('[data-atlas="placer-logo"]');
    await page.keyboard.press("]");
    const lu = await attendreEnBase(placesEnBase, (p) => Math.abs((p?.tete?.a ?? 0) - 5) < 0.01);
    assert.ok(Math.abs((lu?.tete?.a ?? 0) - 5) < 0.01, `angle en base : ${lu?.tete?.a}`);
    const transforme = await page.locator('[data-atlas="placer-logo"]').evaluate((n) => (n as HTMLElement).style.transform);
    assert.match(transforme, /rotate\(5deg\)/);
  });

  await cas("le curseur « Visibilité » pâlit le logo, à l'écran et en base", async () => {
    const curseur = page.locator('[data-atlas="placer-visibilite"]');
    await curseur.focus();
    await page.keyboard.press("Home");
    for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowRight");
    const voulue = opaciteDuCurseur(40);
    const lu = await attendreEnBase(placesEnBase, (p) => Math.abs((p?.tete?.intensite ?? 1) - voulue) < 0.005);
    assert.ok(Math.abs((lu?.tete?.intensite ?? 1) - voulue) < 0.005, `intensité en base : ${lu?.tete?.intensite}, voulue ${voulue}`);
    const opacite = await page.locator('[data-atlas="placer-logo"]').evaluate((n) => Number((n as HTMLElement).style.opacity));
    assert.ok(Math.abs(opacite - voulue) < 0.005, `opacité à l'écran : ${opacite}`);
  });

  mkdirSync(CAPTURES, { recursive: true });
  await page.screenshot({ path: `${CAPTURES}/placer-mon-logo.png`, fullPage: true });

  await cas("« En tête de page » décoché : le logo quitte la page, et la base le dit", async () => {
    await page.click('[data-atlas="bascule-logo-en-tete"]');
    await page.locator('[data-atlas="placer-logo"]').waitFor({ state: "detached", timeout: 10_000 });
    const lu = await attendreEnBase(placesEnBase, (p) => p?.tete?.visible === false);
    assert.equal(lu?.tete?.visible, false);
  });

  await cas("caché, il n'est plus sur l'écran où il rédige son devis", async () => {
    // Le PDF ne le porte plus : l'écran qui montre le devis comme il partira
    // ne doit pas le montrer non plus. « Valider », d'ici même, l'y met.
    await valider(page, "Valider le devis");
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `M. Place ${Date.now()}`);
    const idChantier = await creerPuisFiche(page, BASE);
    await page.goto(`${BASE}/chantiers/${idChantier}/devis-complet`, { waitUntil: "networkidle" });
    await page.locator('[aria-label="Nom de l\'entreprise"]').first().waitFor({ timeout: 30_000 });
    assert.equal(await page.locator('[data-atlas="logo-devis"]').count(), 0, "le logo caché est encore sur l'écran du devis");
  });

  // **Par son chemin à lui, L'allure puis « Placer sur la page »** (9 décembre
  // 2026). La flèche ramène à la page d'avant (`FlecheRetour`) : ouvert à
  // l'adresse au sortir du devis, l'écran renvoyait au devis, et le cas suivant
  // accusait la flèche de suivre sa règle.
  await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
  await page.click('[data-atlas="logo-placer"]');
  await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
  await page.waitForSelector('[data-atlas="bascule-logo-en-tete"]', { timeout: 30_000 });

  await cas("recoché, il revient à la place qu'il avait", async () => {
    await page.click('[data-atlas="bascule-logo-en-tete"]');
    await attendreLaPage(page);
    const lu = await attendreEnBase(placesEnBase, (p) => p?.tete?.visible === true);
    assert.ok((lu?.tete?.x ?? 0) > MARGE_PAGE + 60, "recoché, le logo a perdu sa place");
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

  // ── LE TEXTE ET LE FOND, lots 2 et 3 de la même planche ───────────────
  await cas("« Ajouter un texte » : rien d'inventé, et ses mots partent en base", async () => {
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
    await attendreLaPage(page);
    await page.click('[data-atlas="placer-ajouter-texte"]');
    const champ = page.locator('[data-atlas="placer-texte-valeur"]');
    await champ.waitFor({ timeout: 10_000 });
    assert.equal(await champ.inputValue(), "", "un texte d'exemple s'est écrit à sa place");
    await champ.fill(SES_MOTS);
    const lu = await attendreEnBase(placesEnBase, (p) => premier(p)?.visible === true && premier(p)!.valeur === SES_MOTS);
    assert.equal(premier(lu)?.valeur, SES_MOTS, "ses mots ne sont pas arrivés en base");
    await page.locator('[data-atlas="placer-texte"]').waitFor({ timeout: 10_000 });
  });

  await cas("gras, centré, en Arvo : le style part en base", async () => {
    await page.click('[data-atlas="placer-texte-gras"]');
    await page.click('[data-atlas="placer-texte-centre"]');
    await page.click('[data-atlas="placer-texte-police"]');
    await page.locator(".tx-polices").getByRole("button", { name: /^Arvo\b/ }).click();
    const lu = await attendreEnBase(placesEnBase, (p) => !!premier(p)?.gras && premier(p)!.aligne === "centre" && premier(p)!.famille === "arvo");
    assert.ok(premier(lu)?.gras, "le gras n'est pas en base");
    assert.equal(premier(lu)?.aligne, "centre");
    assert.equal(premier(lu)?.famille, "arvo");
    assert.equal(await page.getAttribute('[data-atlas="placer-texte-gras"]', "aria-pressed"), "true");
  });

  // **Un texte posé ne fait plus tomber le rendu du serveur** (17 décembre
  // 2026). La chasse d'une lettre se lit sur la toile du navigateur ; composée
  // au serveur, elle levait « document is not defined » à chaque ouverture, et
  // le téléphone refaisait l'écran seul. Le navigateur recolle les morceaux :
  // seule la page que le serveur rend le montre.
  await cas("un texte posé, L'allure et « Placer sur la page » se rendent au serveur", async () => {
    for (const [chemin, repere] of [
      ["/reglages/documents/allure", "logo-placer"],
      ["/reglages/documents/allure/placer", "placer-page"],
    ]) {
      const reponse = await page.request.get(`${BASE}${chemin}`);
      const html = await reponse.text();
      const tombe = html.includes("__next_error__") ? "une page d'erreur" : `sans « ${repere} »`;
      assert.ok(reponse.ok() && html.includes(`data-atlas="${repere}"`), `${chemin} : le serveur rend ${reponse.status()}, ${tombe}`);
    }
  });

  await cas("« Arquer » : le doigt qui monte bombe le texte, sans le déplacer", async () => {
    const avant = premier(await placesEnBase());
    assert.ok(avant, "pas de texte en base à arquer");
    await page.click('[data-atlas="placer-arquer"]');
    assert.equal(await page.getAttribute('[data-atlas="placer-arquer"]', "aria-pressed"), "true");
    assert.match(await page.locator('[data-atlas="placer-aide"]').innerText(), /arquer le texte/);
    await attendreLaFinDuDefilement(page);
    // **Ce que la page relue ne reprend plus** (9 décembre 2026). Chaque
    // enregistrement fait relire la page ; elle remettait les logos à leur
    // place de départ, ce qui enregistrait de nouveau, sans fin, et ramenait
    // le doigt sur le premier logo : « Arquer » se lâchait sous ses yeux. Ce
    // qui ne doit PAS arriver se compte sur une fenêtre, sans geste.
    const envois: string[] = [];
    const compter = (r: Request) => {
      if (r.method() === "POST") envois.push(r.url());
    };
    page.on("request", compter);
    await page.waitForTimeout(2500);
    page.off("request", compter);
    assert.equal(envois.length, 0, `sans un geste, la page a enregistré ${envois.length} fois en 2,5 s`);
    assert.equal(
      await page.getAttribute('[data-atlas="placer-arquer"]', "aria-pressed"),
      "true",
      "la page relue a lâché « Arquer » et repris le premier logo"
    );
    const b = await page.locator('[data-atlas="placer-texte"]').boundingBox();
    assert.ok(b && b.width > 4, "le texte ne se mesure pas : rien à arquer");
    const x = b.x + b.width / 2;
    const y = b.y + b.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(x, y - 7 * i);
    await page.mouse.up();
    const lu = await attendreEnBase(placesEnBase, (p) => (premier(p)?.arc ?? 0) > 30);
    assert.ok((premier(lu)?.arc ?? 0) > 30, `arc en base : ${premier(lu)?.arc}`);
    // « Sans le déplacer » : l'arc se courbe autour du MILIEU de la boîte
    // (`restylerTexte`). Son coin, lui, bouge forcément : la boîte courbée
    // n'a plus la même hauteur.
    const apres = await page.locator('[data-atlas="placer-texte"]').boundingBox();
    assert.ok(apres, "le texte arqué ne se mesure plus");
    const ecart = Math.hypot(apres.x + apres.width / 2 - x, apres.y + apres.height / 2 - y);
    assert.ok(ecart < 1.5, `arquer a déplacé le milieu du texte de ${ecart.toFixed(1)} px`);
    // **Il se relâche avec le doigt** (sa demande du 14 décembre 2026). Resté
    // enfoncé, son bouton sous la page, hors de sa vue : le doigt suivant
    // courbait encore le texte, et il croyait qu'on ne pouvait pas le déplacer.
    assert.equal(
      await page.getAttribute('[data-atlas="placer-arquer"]', "aria-pressed"),
      "false",
      "« Arquer » est resté enfoncé : le doigt suivant courberait encore le texte"
    );
  });

  await cas("l'arc fait, le doigt suivant déplace le texte sans le courber", async () => {
    const avant = premier(await placesEnBase());
    assert.ok(avant, "pas de texte en base à déplacer");
    const b = await page.locator('[data-atlas="placer-texte"]').boundingBox();
    assert.ok(b && b.width > 4, "le texte ne se mesure pas : rien à glisser");
    const x = b.x + b.width / 2;
    const y = b.y + b.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(x - 4 * i, y);
    await page.mouse.up();
    const lu = await attendreEnBase(placesEnBase, (p) => Math.abs((premier(p)?.x ?? avant.x) - avant.x) > 5);
    assert.ok(Math.abs((premier(lu)?.x ?? avant.x) - avant.x) > 5, `le texte n'a pas bougé : x ${avant.x} puis ${premier(lu)?.x}`);
    assert.equal(premier(lu)?.arc, avant.arc, "le doigt a courbé le texte au lieu de le déplacer");
  });

  // Sa demande du 14 décembre 2026 : *« le sortir du cadre s'il faut, pour
  // n'en voir que la moitié »*. La règle du logo (`garderUnMorceau`).
  await cas("arqué, le texte se tire hors du papier par la gauche, et la base garde sa place", async () => {
    const avant = premier(await placesEnBase());
    assert.ok(avant, "pas de texte en base à déplacer");
    const papier = await page.locator('[data-atlas="placer-page"]').boundingBox();
    const b = await page.locator('[data-atlas="placer-texte"]').boundingBox();
    assert.ok(papier && b && b.width > 4, "la page ou le texte ne se mesure pas");
    const x = b.x + b.width / 2;
    const y = b.y + b.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(x + ((papier.x - x) * i) / 10, y);
    await page.mouse.up();
    const lu = await attendreEnBase(placesEnBase, (p) => (premier(p)?.x ?? 0) < 0);
    assert.ok((premier(lu)?.x ?? 0) < 0, `le texte est resté dans le papier : x ${premier(lu)?.x}`);
    assert.equal(premier(lu)?.arc, avant.arc, "le doigt a courbé le texte au lieu de le déplacer");
    // À l'écran aussi : il dépasse de la page, qui le coupe.
    const coupe = await page.locator('[data-atlas="placer-texte"]').boundingBox();
    assert.ok(coupe && coupe.x < papier.x, "à l'écran, le texte est resté dans la page");
    await page.locator('[data-atlas="placer-page"]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${CAPTURES}/placer-texte-coupe.png` });
  });

  // ── PLUSIEURS TEXTES, sa planche validée du 27 décembre 2026 ───────────
  // `appli/soignee/reprendre-son-devis.html` : chaque phrase gardée ou
  // retirée, et celle qu'il veut sous les lignes du devis.
  const SA_PHRASE = "Pensez à couper l'arrosage";
  await cas("un second texte s'ajoute sous le premier ; retiré, il quitte la page et garde sa ligne", async () => {
    await page.click('[data-atlas="placer-ajouter-texte"]');
    const champ = page.locator('[data-atlas="placer-texte-valeur"]');
    await champ.waitFor({ timeout: 10_000 });
    assert.equal(await champ.inputValue(), "", "le second texte n'a pas son champ vide");
    await champ.fill(SA_PHRASE);
    const lu = await attendreEnBase(placesEnBase, (p) => p?.textes?.[1]?.valeur === SA_PHRASE);
    assert.equal(lu?.textes?.length, 2, `${lu?.textes?.length} textes en base`);
    assert.equal(lu?.textes?.[0]?.valeur, SES_MOTS, "le premier a perdu ses mots");
    await page.locator('[data-atlas="placer-texte-2"]').waitFor({ timeout: 10_000 });
    assert.equal(await page.getAttribute('[data-atlas="placer-texte-choisir-2"]', "aria-pressed"), "true", "le texte ajouté n'est pas celui qu'on écrit");

    await page.click('[data-atlas="bascule-placer-texte-2"]');
    const eteint = await attendreEnBase(placesEnBase, (p) => p?.textes?.[1]?.visible === false);
    assert.equal(eteint?.textes?.[1]?.valeur, SA_PHRASE, "retiré, il a perdu ses mots");
    await page.locator('[data-atlas="placer-texte-2"]').waitFor({ state: "detached", timeout: 10_000 });
    assert.equal(await page.locator('[data-atlas="placer-texte-choisir-2"]').innerText(), SA_PHRASE, "sa ligne est partie avec lui");
    await page.locator('[data-atlas="placer-texte"]').waitFor({ timeout: 10_000 });

    await page.click('[data-atlas="bascule-placer-texte-2"]');
    await attendreEnBase(placesEnBase, (p) => p?.textes?.[1]?.visible === true);
    await page.locator('[data-atlas="placer-texte-2"]').waitFor({ timeout: 10_000 });
  });

  await cas("glissé au bas de la page, il passe sous les lignes, au-dessus du numéro de page, et l'aperçu le montre sous le total", async () => {
    // La page entière sous le doigt : après les interrupteurs de la carte,
    // l'écran est descendu, et le doigt ne glisse pas hors de la fenêtre.
    await page.locator('[data-atlas="placer-page"]').evaluate((n) => n.scrollIntoView({ block: "start" }));
    const papier = await page.locator('[data-atlas="placer-page"]').boundingBox();
    const b = await page.locator('[data-atlas="placer-texte-2"]').boundingBox();
    assert.ok(papier && b && b.width > 4, "la page ou le second texte ne se mesure pas");
    const x = b.x + b.width / 2;
    const y = b.y + b.height / 2;
    const vers = papier.y + papier.height * 0.85;
    assert.ok(vers < (page.viewportSize()?.height ?? 0), `le bas de la page est hors de la fenêtre (${vers})`);
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(x, y + ((vers - y) * i) / 12);
    await page.mouse.up();
    const lu = await attendreEnBase(placesEnBase, (p) => (p?.textes?.[1]?.t ?? 0) > HAUTEUR_PAGE / 2);
    const t = lu?.textes?.[1];
    assert.ok(t && t.t > HAUTEUR_PAGE / 2, `le texte est resté en haut : t ${t?.t}`);
    assert.ok(t && t.t < HAUT_DU_PIED_DE_PAGE, `le texte passe sur le numéro de page : t ${t?.t}`);
    assert.equal(premier(lu)?.valeur, SES_MOTS, "le doigt a pris le premier texte");
    await page.locator('[data-atlas="placer-page"]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${CAPTURES}/placer-texte-sous-les-lignes.png` });

    await page.click('[aria-label="Retour"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure`, { timeout: 30_000 });
    await page.locator('[data-atlas="allure-feuille-texte-bas"]').waitFor({ timeout: 30_000 });
    await page.screenshot({ path: `${CAPTURES}/allure-texte-sous-les-lignes.png`, fullPage: true });
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
    await attendreLaPage(page);
  });

  // Sa réponse du 27 décembre 2026 : « La phrase sous le total mais de toute
  // façon l'utilisateur peux la déplacer et la mettre où il voudra ».
  await cas("posé sous les lignes plus haut que le total, il se range sous lui, à l'écran et en base", async () => {
    const lu0 = await page.evaluate(async () => {
      const r = await fetch("/api/reglages/papier-a-placer?document=devis", { credentials: "same-origin", cache: "no-store" });
      return (await r.json()) as { basDuPied: number | null; enTete: { trait: number } };
    });
    assert.ok(lu0.basDuPied !== null, "l'aperçu ne dit pas où finit son total");
    // Revenu sur l'écran, le doigt déplace le logo : il prend son second texte.
    await page.click('[data-atlas="placer-choisir-texte"]');
    await page.click('[data-atlas="placer-texte-choisir-2"]');
    // Le bas de la page au bas de la fenêtre : le texte, posé tout en bas, et
    // le milieu de la page sont tous deux sous le doigt.
    await page.locator('[data-atlas="placer-page"]').evaluate((n) => n.scrollIntoView({ block: "end" }));
    const papier = await page.locator('[data-atlas="placer-page"]').boundingBox();
    const corps = await page.locator('[data-atlas="placer-corps"]').boundingBox();
    assert.ok(papier && corps, "la page ou son corps ne se mesure pas");
    // Son total tel que l'écran le montre : le corps descend sous l'en-tête
    // que ses logos et son premier texte poussent.
    const k = papier.width / LARGEUR_PAGE;
    const totalALEcran = (corps.y - papier.y) / k + (lu0.basDuPied - (lu0.enTete.trait - 3));
    const voulu = totalALEcran + ECART_EN_TETE;
    const glisser = async (fraction: number) => {
      const r = await page.locator('[data-atlas="placer-texte-2"]').boundingBox();
      assert.ok(r, "le second texte ne se mesure pas");
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      const vers = papier.y + papier.height * fraction;
      const haut = page.viewportSize()?.height ?? 0;
      assert.ok(vers > 0 && vers < haut && y < haut, `le texte (${y}) ou sa destination (${vers}) est hors de la fenêtre (${haut})`);
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let i = 1; i <= 12; i++) await page.mouse.move(x, y + ((vers - y) * i) / 12);
      await page.mouse.up();
    };
    // D'abord tout en bas, plus bas que la place sous le total : l'essai
    // part d'ailleurs que de ce qu'il attend.
    await glisser(0.99);
    const enBas = await attendreEnBase(placesEnBase, (p) => (p?.textes?.[1]?.t ?? 0) > voulu + 4);
    assert.ok((enBas?.textes?.[1]?.t ?? 0) > voulu + 4, `tout en bas, il ne descend pas sous sa place : t ${enBas?.textes?.[1]?.t}, voulu ${voulu}`);
    // Puis juste sous le milieu de la page : au-dessus de son total.
    assert.ok(0.53 * HAUTEUR_PAGE < totalALEcran, "la destination n'est pas au-dessus du total");
    await glisser(0.53);
    const lu = await attendreEnBase(placesEnBase, (p) => Math.abs((p?.textes?.[1]?.t ?? 0) - voulu) < 2);
    const t = lu?.textes?.[1];
    assert.ok(t && Math.abs(t.t - voulu) < 2, `le texte n'est pas rangé sous le total : t ${t?.t}, voulu ${voulu}`);
    assert.ok(t.t < HAUT_DU_PIED_DE_PAGE, `le texte passe sur le numéro de page : t ${t.t}`);
    const ecran = await page.locator('[data-atlas="placer-texte-2"]').boundingBox();
    assert.ok(ecran && Math.abs((ecran.y - papier.y) / k - t.t) < 3, `l'écran ne le montre pas où la base le garde (${ecran && (ecran.y - papier.y) / k})`);
    await page.screenshot({ path: `${CAPTURES}/placer-texte-sous-le-total.png` });
  });

  // ── SUPPRIMER UN TEXTE, sa planche du 27 décembre 2026 (`appli/soignee/supprimer-un-texte.html`,
  // « oui ça me va ») : il quitte la page, sa ligne reste barrée avec
  // « Remettre » jusqu'à « Valider », même l'écran quitté.
  const supprime = page.locator('[data-atlas="placer-texte-supprime"]');
  const remettre = page.locator('[data-atlas="placer-texte-remettre"]');
  let placeDuSecond = 0;
  await cas("allumé et choisi, « Supprimer le texte » l'ôte de la page ; sa ligne reste barrée", async () => {
    await page.click('[data-atlas="placer-texte-choisir-2"]');
    placeDuSecond = (await placesEnBase())?.textes?.[1]?.t ?? 0;
    assert.ok(placeDuSecond > 0, "le second texte n'est pas en base");
    await page.click('[data-atlas="placer-texte-supprimer"]');
    const lu = await attendreEnBase(placesEnBase, (p) => p?.supprimes?.length === 1);
    assert.deepEqual(lu?.textes?.map((t) => t.valeur), [SES_MOTS], "le texte supprimé est resté parmi ses textes");
    assert.equal(lu?.supprimes?.[0]?.texte.valeur, SA_PHRASE, "le brouillon n'a pas gardé le texte supprimé");
    assert.equal(lu?.supprimes?.[0]?.rang, 1);
    await page.locator('[data-atlas="placer-texte-2"]').waitFor({ state: "detached", timeout: 10_000 });
    assert.equal(await page.locator('[data-atlas="placer-texte-choisir-2"]').count(), 0, "sa ligne de texte vivant est restée");
    assert.equal(await supprime.innerText(), SA_PHRASE);
    assert.equal(await supprime.evaluate((n) => getComputedStyle(n).textDecorationLine), "line-through", "ses mots ne sont pas barrés");
    // Sa ligne garde son rang : sous le premier texte.
    const ordre = await page.evaluate(() =>
      [...document.querySelectorAll('[data-atlas="placer-texte-choisir"], [data-atlas="placer-texte-supprime"]')].map((n) => n.getAttribute("data-atlas"))
    );
    assert.deepEqual(ordre, ["placer-texte-choisir", "placer-texte-supprime"], `les lignes ne sont pas dans l'ordre : ${ordre.join(", ")}`);
    await remettre.waitFor({ timeout: 10_000 });
    await supprime.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${CAPTURES}/placer-texte-supprime.png` });
  });

  await cas("l'écran quitté puis rouvert, « Remettre » le rend tel qu'il était, à sa place", async () => {
    await page.click('[aria-label="Retour"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure`, { timeout: 30_000 });
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
    await attendreLaPage(page);
    assert.equal(await supprime.innerText(), SA_PHRASE, "rouvert, l'écran a perdu sa ligne barrée");
    await remettre.click();
    const lu = await attendreEnBase(placesEnBase, (p) => p?.textes?.length === 2);
    assert.equal(lu?.supprimes, undefined, "remis, il attend encore parmi les supprimés");
    assert.equal(lu?.textes?.[1]?.valeur, SA_PHRASE);
    assert.equal(lu?.textes?.[1]?.visible, true, "remis éteint alors qu'il était allumé");
    assert.ok(Math.abs((lu?.textes?.[1]?.t ?? 0) - placeDuSecond) < 0.01, `il n'est pas revenu à sa place : ${lu?.textes?.[1]?.t}, avant ${placeDuSecond}`);
    await page.locator('[data-atlas="placer-texte-2"]').waitFor({ timeout: 10_000 });
    assert.equal(await page.getAttribute('[data-atlas="placer-texte-choisir-2"]', "aria-pressed"), "true", "remis, il n'est pas sous le doigt");
    assert.equal(await supprime.count(), 0, "sa ligne barrée est restée");
  });

  await cas("« Remettre le logo comme aujourd'hui » éteint ses textes et garde la ligne barrée", async () => {
    await page.click('[data-atlas="placer-texte-choisir-2"]');
    await page.click('[data-atlas="placer-texte-supprimer"]');
    await attendreEnBase(placesEnBase, (p) => p?.supprimes?.length === 1);
    await page.click('[data-atlas="placer-remettre"]');
    const lu = await attendreEnBase(placesEnBase, (p) => !(p?.textes ?? []).some((t) => t.visible));
    assert.ok(!(lu?.textes ?? []).some((t) => t.visible), "un texte est resté allumé");
    assert.equal(lu?.supprimes?.[0]?.texte.valeur, SA_PHRASE, "« comme aujourd'hui » a perdu son « Remettre »");
    assert.equal(await supprime.innerText(), SA_PHRASE, "« comme aujourd'hui » a ôté sa ligne barrée");
    // Remis allumé, comme il était supprimé ; le premier rallumé : la suite
    // repart des deux textes allumés.
    await remettre.click();
    const remis = await attendreEnBase(placesEnBase, (p) => p?.textes?.length === 2 && !p?.supprimes);
    assert.equal(remis?.textes?.[1]?.visible, true, "remis, il n'est pas revenu allumé");
    await page.click('[data-atlas="bascule-placer-texte"]');
    await attendreEnBase(placesEnBase, (p) => (p?.textes ?? []).every((t) => t.visible));
  });

  await cas("éteint, il se choisit et se supprime aussi ; « Valider le devis » sur cet écran l'ôte pour de bon", async () => {
    await page.click('[data-atlas="bascule-placer-texte-2"]');
    await attendreEnBase(placesEnBase, (p) => p?.textes?.[1]?.visible === false);
    await page.click('[data-atlas="placer-texte-choisir-2"]');
    assert.equal(await page.locator('[data-atlas="placer-texte-gras"]').count(), 0, "éteint, il porte ses outils");
    await page.click('[data-atlas="placer-texte-supprimer"]');
    const lu = await attendreEnBase(placesEnBase, (p) => p?.supprimes?.length === 1);
    assert.equal(lu?.supprimes?.[0]?.texte.visible, false, "supprimé éteint, il attend allumé");
    await remettre.waitFor({ timeout: 10_000 });
    await valider(page, "Valider le devis");
    const valide = await attendreEnBase(placesEnBase, (p) => !p?.supprimes);
    assert.equal(valide?.supprimes, undefined, "« Valider » a gardé le texte supprimé");
    assert.deepEqual(valide?.textes?.map((t) => t.valeur), [SES_MOTS]);
    await supprime.waitFor({ state: "detached", timeout: 10_000 });
    // Le geste suivant ne renvoie pas ce que « Valider » a ôté.
    const angle = valide?.tete?.a ?? 0;
    await page.focus('[data-atlas="placer-logo"]');
    await page.keyboard.press("[");
    const apres = await attendreEnBase(placesEnBase, (p) => Math.abs((p?.tete?.a ?? 0) - (angle - 5)) < 0.01);
    assert.ok(Math.abs((apres?.tete?.a ?? 0) - (angle - 5)) < 0.01, `le geste n'est pas arrivé en base : ${apres?.tete?.a}`);
    assert.equal(apres?.supprimes, undefined, "le geste après « Valider » a renvoyé le texte supprimé");
    await page.keyboard.press("]");
    await attendreEnBase(placesEnBase, (p) => Math.abs((p?.tete?.a ?? 0) - angle) < 0.01);
  });

  await cas("« En fond de page » allumé : son logo, derrière tout, et la base le porte", async () => {
    await page.click('[data-atlas="bascule-placer-fond"]');
    await page.locator('[data-atlas="placer-fond"] img').waitFor({ timeout: 10_000 });
    const lu = await attendreEnBase(placesEnBase, (p) => p?.fond?.visible === true);
    assert.equal(lu?.fond?.visible, true, "le fond allumé n'est pas en base");
    assert.equal(lu?.fond?.autre, false, "le fond n'a pas pris son logo");
    // Derrière tout : la page le peint avant le reste.
    assert.equal(await page.locator('[data-atlas="placer-page"] > *').first().getAttribute("data-atlas"), "placer-fond");
  });

  await cas("le curseur du fond le pâlit, à l'écran et en base", async () => {
    await page.locator('[data-atlas="placer-visibilite-fond"]').focus();
    await page.keyboard.press("Home");
    for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowRight");
    const voulue = opaciteDuCurseur(20, "fond");
    const lu = await attendreEnBase(placesEnBase, (p) => Math.abs((p?.fond?.intensite ?? 1) - voulue) < 0.005);
    assert.ok(Math.abs((lu?.fond?.intensite ?? 1) - voulue) < 0.005, `intensité du fond en base : ${lu?.fond?.intensite}, voulue ${voulue}`);
    const opacite = await page.locator('[data-atlas="placer-fond"] img').evaluate((n) => Number(getComputedStyle(n).opacity));
    assert.ok(Math.abs(opacite - voulue) < 0.005, `opacité du fond à l'écran : ${opacite}`);
  });

  /**
   * LE REFUS SOUS « CHANGER » (sa plainte du 14 décembre 2026 : *« je clique
   * sur changer, ajouter le fichier, et il n'y a rien qui se passe »*). Il
   * s'écrivait au bas de l'écran, sous « Remettre le logo comme aujourd'hui »,
   * loin du bouton qu'il venait de toucher.
   */
  await cas("une image que le devis n'embarque pas : le refus s'écrit sous « Changer »", async () => {
    await page.setInputFiles('[data-atlas="placer-fond-fichier"]', { name: "fond.webp", mimeType: "image/webp", buffer: Buffer.from("RIFF0000WEBPVP8 ") });
    const refus = page.locator('[data-atlas="placer-fond-refus"]');
    await refus.waitFor({ timeout: 10_000 });
    assert.match(await refus.innerText(), /PNG ou un JPEG/);
    const bouton = await page.locator('[data-atlas="placer-fond-changer"]').boundingBox();
    const ecrit = await refus.boundingBox();
    assert.ok(bouton && ecrit, "le bouton ou le refus ne se mesure pas");
    const ecart = ecrit.y - (bouton.y + bouton.height);
    assert.ok(ecart >= 0 && ecart < 40, `le refus s'écrit à ${Math.round(ecart)} px sous « Changer »`);
    await page.locator('[data-atlas="placer-fond-changer"]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${CAPTURES}/placer-fond-refus.png` });
  });

  await cas("« Changer » range une image à lui pour le fond ; « Mon logo » la rend", async () => {
    await page.setInputFiles('[data-atlas="placer-fond-fichier"]', { name: "fond.png", mimeType: "image/png", buffer: pngEnLargeur() });
    await page.locator('[data-atlas="placer-fond-refus"]').waitFor({ state: "detached", timeout: 10_000 });
    const lu = await attendreEnBase(placesEnBase, (p) => p?.fond?.autre === true);
    assert.equal(lu?.fond?.autre, true, `le fond ne dit pas qu'il porte une autre image (${await ceQueDitLeFond()})`);
    const cle = await fondEnBase();
    assert.ok(cle, "l'image du fond n'est pas rangée");
    assert.notEqual(cle, await sienEnBase(), "l'image du fond a remplacé son logo");
    await page.click('[data-atlas="placer-fond-mon-logo"]');
    const apres = await attendreEnBase(placesEnBase, (p) => p?.fond?.autre === false);
    assert.equal(apres?.fond?.autre, false, "« Mon logo » n'a pas rendu son logo au fond");
    assert.equal(await fondEnBase(), null, "l'image du fond est restée rangée alors que rien ne la lit plus");
    await page.locator('[data-atlas="placer-fond-mon-logo"]').waitFor({ state: "detached", timeout: 10_000 });
  });

  // Trouvé par la batterie de types de logo du 16 décembre 2026 : une photo de
  // téléphone, pixels couchés et EXIF qui dit de la redresser, était debout à
  // l'écran et couchée sur le devis. Elle se range telle quelle, étiquette
  // comprise, et c'est le papier qui la suit (`image-du-pdf.ts`) : l'écran et
  // le devis la lisent alors dans le même sens.
  await cas("une photo couchée par son téléphone se range avec son étiquette, et l'écran la pose debout", async () => {
    const couchee = await sharp({ create: { width: 300, height: 400, channels: 3, background: { r: 40, g: 110, b: 60 } } })
      .rotate(-90)
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    await page.setInputFiles('[data-atlas="placer-fond-fichier"]', { name: "photo.jpg", mimeType: "image/jpeg", buffer: couchee });
    const lu = await attendreEnBase(placesEnBase, (p) => p?.fond?.autre === true);
    assert.equal(lu?.fond?.autre, true, `la photo n'a pas été rangée pour le fond (${await ceQueDitLeFond()})`);
    const cle = await fondEnBase();
    assert.ok(cle, "la photo n'est pas rangée");
    const rangee = await sharp(`${process.cwd()}/.storage/${cle}`).metadata();
    assert.deepEqual([rangee.width, rangee.height, rangee.orientation ?? 1], [400, 300, 6], "la photo n'est pas rangée telle qu'elle est arrivée");
    const fond = await page.locator('[data-atlas="placer-fond"]').boundingBox();
    assert.ok(fond && fond.width < fond.height, `à l'écran, le fond n'est pas debout (${fond?.width} × ${fond?.height})`);
    // Debout, elle est plus haute que sa case carrée : elle s'y voit entière,
    // ici et dans L'allure (`_images-entieres.ts`).
    const ici = await imagesRognees(page);
    assert.ok(ici.mesurees >= 1 && ici.rognees.length === 0, `Placer : ${ici.mesurees} mesurée(s), rognée(s) : ${ici.rognees.join(" ; ")}`);
    await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
    const allure = await imagesRognees(page);
    assert.ok(allure.mesurees >= 2 && allure.rognees.length === 0, `L'allure : ${allure.mesurees} mesurée(s), rognée(s) : ${allure.rognees.join(" ; ")}`);
    await page.goto(`${BASE}/reglages/documents/allure/placer`, { waitUntil: "networkidle" });
    await attendreLaPage(page);
    await page.click('[data-atlas="placer-fond-mon-logo"]');
    await attendreEnBase(placesEnBase, (p) => p?.fond?.autre === false);
    await page.locator('[data-atlas="placer-fond-mon-logo"]').waitFor({ state: "detached", timeout: 10_000 });
  });

  // Sa planche du 16 décembre 2026 : *« un bouton on off pour sélectionner si
  // on a envie qu'il s'affiche seulement sur les pages du devis ou notes et
  // conditions »*. L'écran garde le fond à placer, quels que soient ses choix.
  await cas("ses trois pages s'allument et s'éteignent, partent en base, et l'écran garde le fond", async () => {
    const bascule = (genre: string) => page.locator(`[data-atlas="bascule-placer-fond-${genre}"]`);
    for (const genre of ["document", "conditions", "retractation"]) {
      assert.equal(await bascule(genre).getAttribute("aria-checked"), "true", `« ${genre} » n'est pas allumé d'office`);
    }
    await bascule("conditions").click();
    const sansConditions = await attendreEnBase(placesEnBase, (p) => p?.fond?.pages?.conditions === false);
    assert.deepEqual(sansConditions?.fond?.pages, { document: true, conditions: false, retractation: true });
    await bascule("document").click();
    const lu = await attendreEnBase(placesEnBase, (p) => p?.fond?.pages?.document === false);
    assert.deepEqual(lu?.fond?.pages, { document: false, conditions: false, retractation: true });
    assert.equal(lu?.fond?.visible, true, "éteindre une page a éteint le fond");
    assert.equal(await bascule("document").getAttribute("aria-checked"), "false");
    await page.locator('[data-atlas="placer-fond"] img').waitFor({ timeout: 10_000 });
    await bascule("retractation").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${CAPTURES}/placer-fond-pages.png` });

    // L'aperçu de L'allure est la page du devis : il suit « Sur le devis ».
    await page.click('[aria-label="Retour"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure`, { timeout: 30_000 });
    await page.locator('[data-atlas="allure-feuille-texte"]').waitFor({ timeout: 30_000 });
    assert.equal(await page.locator('[data-atlas="allure-feuille-fond"]').count(), 0, "l'aperçu montre le fond retiré du devis");
    assert.equal(await page.getAttribute('[data-atlas="bascule-fond-de-page"]', "aria-checked"), "true");

    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
    await attendreLaPage(page);
    await bascule("document").click();
    await bascule("conditions").click();
    const rallume = await attendreEnBase(placesEnBase, (p) => p?.fond?.pages?.document === true && p?.fond?.pages?.conditions === true);
    assert.deepEqual(rallume?.fond?.pages, { document: true, conditions: true, retractation: true });
  });

  await cas("l'aperçu de L'allure porte le texte et le fond ; son interrupteur éteint le fond", async () => {
    await page.click('[aria-label="Retour"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure`, { timeout: 30_000 });
    await page.locator('[data-atlas="allure-feuille-texte"]').waitFor({ timeout: 30_000 });
    await page.locator('[data-atlas="allure-feuille-fond"]').waitFor({ timeout: 30_000 });
    await page.screenshot({ path: `${CAPTURES}/allure-texte-et-fond.png`, fullPage: true });
    assert.equal(await page.getAttribute('[data-atlas="bascule-fond-de-page"]', "aria-checked"), "true");
    await page.click('[data-atlas="bascule-fond-de-page"]');
    const lu = await attendreEnBase(placesEnBase, (p) => p?.fond?.visible === false);
    assert.equal(lu?.fond?.visible, false, "éteint dans L'allure, le fond est resté allumé en base");
    await page.locator('[data-atlas="allure-feuille-fond"]').waitFor({ state: "detached", timeout: 10_000 });
  });

  // Sa demande du 9 décembre 2026 : *« couper mon logo en deux parce que je
  // veux le mettre trop en haut »*. Son geste : tirer au-delà du coin du papier.
  await cas("tiré au-delà du haut et de la gauche, il sort du papier, et la base garde sa place", async () => {
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
    await attendreLaPage(page);
    const papier = await page.locator('[data-atlas="placer-page"]').boundingBox();
    const logo = await page.locator('[data-atlas="placer-logo"]').boundingBox();
    assert.ok(papier && logo, "la page ou le logo ne se mesure pas");
    await glisser(page, 4 - (logo.x + logo.width / 2), Math.max(2, papier.y - 30) - (logo.y + logo.height / 2));
    const lu = await attendreEnBase(placesEnBase, (p) => (p?.tete?.x ?? 0) < 0 && (p?.tete?.t ?? 0) < 0);
    assert.ok((lu?.tete?.x ?? 0) < 0 && (lu?.tete?.t ?? 0) < 0, `place en base : x ${lu?.tete?.x}, t ${lu?.tete?.t}`);
    // À l'écran aussi : il dépasse de la page, qui le coupe.
    const coupe = await page.locator('[data-atlas="placer-logo"]').boundingBox();
    assert.ok(coupe && coupe.x < papier.x && coupe.y < papier.y, "à l'écran, le logo est resté dans la page");
    await page.screenshot({ path: `${CAPTURES}/placer-logo-coupe.png` });
    await page.click('[aria-label="Retour"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure`, { timeout: 30_000 });
  });

  // **Ses mots et son image se gardent** (`placesAEcrire`) : la place ne
  // s'efface plus en `null`, mais la page redevient celle d'aujourd'hui.
  await cas("« Remettre le logo comme aujourd'hui » rend la page du jour, garde ses mots, et le bouton s'en va", async () => {
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
    await attendreLaPage(page);
    await page.click('[data-atlas="placer-remettre"]');
    // Le PNG de l'essai : 400 × 100 pixels.
    const lu = await attendreEnBase(placesEnBase, (p) => commeAujourdhui(p, 400, 100));
    assert.ok(commeAujourdhui(lu, 400, 100), "la page n'est pas redevenue celle d'aujourd'hui");
    assert.equal(premier(lu)?.valeur, SES_MOTS, "« Remettre » a effacé ses mots");
    await page.locator('[data-atlas="placer-remettre"]').waitFor({ state: "detached", timeout: 10_000 });
  });

  // ── PLUSIEURS LOGOS, sa demande du 9 décembre 2026 ─────────────────────
  // *« faut aussi la possibilité d'ajouter plusieurs logo »*. Le même fil :
  // il ajoute, il choisit au rail, il éteint, il retire, et la base suit.
  const seulAutre = (p: PlacesDuPapier | null) => Object.entries(p?.autres ?? {})[0] ?? null;

  await cas("un second logo s'ajoute à droite du premier, et sa place part en base", async () => {
    await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-atlas="logo-ajouter"]', { timeout: 30_000 });
    // En hauteur, celui-là : un écusson, un blason. Il se voit entier dans sa
    // case comme celui en largeur (`_images-entieres.ts`).
    const enHauteur = await sharp({ create: { width: 120, height: 360, channels: 3, background: { r: 150, g: 60, b: 40 } } }).png().toBuffer();
    await page.setInputFiles('[data-atlas="logo-fichier"]', { name: "second.png", mimeType: "image/png", buffer: enHauteur });
    await page.waitForFunction(() => document.querySelectorAll('[data-atlas="logo-case"] img').length === 2, null, { timeout: 30_000 });
    const cases = await imagesRognees(page);
    assert.ok(cases.mesurees >= 2 && cases.rognees.length === 0, `${cases.mesurees} mesurée(s), rognée(s) : ${cases.rognees.join(" ; ")}`);
    const lu = await attendreEnBase(placesEnBase, (p) => !!seulAutre(p));
    const autre = seulAutre(lu);
    assert.ok(lu?.tete && autre, "le second logo n'a pas de place en base : le PDF ne le poserait pas");
    assert.equal(autre[1].visible, true);
    assert.ok(autre[1].x > lu.tete.x, "le second logo n'est pas à droite du premier");
    await page.screenshot({ path: `${CAPTURES}/allure-deux-logos.png` });
  });

  await cas("à deux sur la page, le rail dit lequel le doigt déplace", async () => {
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer`, { timeout: 30_000 });
    await attendreLaPage(page);
    await page.waitForSelector('[data-atlas="placer-choix"]', { timeout: 30_000 });
    const vignettes = await imagesRognees(page);
    assert.ok(vignettes.mesurees >= 2 && vignettes.rognees.length === 0, `${vignettes.mesurees} mesurée(s), rognée(s) : ${vignettes.rognees.join(" ; ")}`);
    await page.click('[data-atlas="placer-choisir-2"]');
    assert.equal(await page.getAttribute('[data-atlas="placer-choisir-2"]', "aria-pressed"), "true");
    const placesAvant = await placesEnBase();
    const avant = seulAutre(placesAvant);
    await page.focus('[data-atlas="placer-logo-2"]');
    for (let i = 0; i < 5; i++) await page.keyboard.press("Shift+ArrowDown");
    const lu = await attendreEnBase(placesEnBase, (p) => (seulAutre(p)?.[1].t ?? 0) > (avant?.[1].t ?? 0) + 20);
    assert.ok((seulAutre(lu)?.[1].t ?? 0) > (avant?.[1].t ?? 0) + 20, "le logo 2 n'a pas bougé en base");
    assert.ok(Math.abs((lu?.tete?.t ?? NaN) - (placesAvant?.tete?.t ?? NaN)) < 0.01, "le premier a bougé avec le second");
    await page.screenshot({ path: `${CAPTURES}/placer-deux-logos.png` });
  });

  await cas("éteint, le logo 2 garde sa place, et le rail s'en va", async () => {
    await page.click('[data-atlas="bascule-logo-en-tete-2"]');
    const lu = await attendreEnBase(placesEnBase, (p) => seulAutre(p)?.[1].visible === false);
    assert.equal(seulAutre(lu)?.[1].visible, false, "le logo 2 éteint n'est pas écrit éteint");
    await page.locator('[data-atlas="placer-choix"]').waitFor({ state: "detached", timeout: 10_000 });
  });

  await cas("le premier retiré, le second devient le sien", async () => {
    await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
    await valider(page, "Valider le devis");
    const second = (await pool.query<{ cle: string }>(`SELECT storage_key AS cle FROM logos_documents ORDER BY cree_le LIMIT 1`)).rows[0]?.cle;
    assert.ok(second, "le second logo n'est pas dans logos_documents");
    await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="logo-retirer"]').first().click();
    await page.waitForFunction(() => document.querySelectorAll('[data-atlas="logo-case"] img').length === 1, null, { timeout: 30_000 });
    await valider(page, "Valider le devis");
    assert.equal(await sienEnBase(), second, "le second n'a pas pris la place du premier");
    const reste = await pool.query(`SELECT 1 FROM logos_documents`);
    assert.equal(reste.rowCount, 0, "la ligne du second est restée dans logos_documents");
    assert.equal(seulAutre(await placesEnBase()), null, "une place sans logo est restée en base");
  });

  // ── ET SUR LA FACTURE, sa demande du 22 décembre 2026 ───────────────────
  // *« si on veut déplacer les logos, les fonds de forme, voilà, la même
  // chose »*. Les mêmes gestes, sur l'autre papier : le devis n'en bouge pas.
  await cas("sur la facture : le logo se déplace, le fond s'allume, et « Valider » les y met sans toucher au devis", async () => {
    const placesDeLaFacture = async (etat: "brouillon" | "valide") =>
      (
        await pool.query<{ places: PlacesDuPapier | null }>(
          `SELECT reglages->'places' AS places FROM allures_documents
            WHERE entreprise_id = (SELECT id FROM entreprises ORDER BY created_at LIMIT 1) AND document = 'facture' AND etat = $1`,
          [etat]
        )
      ).rows[0]?.places ?? null;
    await page.click('[data-atlas="allure-meme-chose"]');
    await page.locator('[data-atlas="allure-pareils"]').waitFor({ timeout: 20_000 });
    const devis = JSON.stringify(await placesEnBase());

    // Sans facture faite, aucune ne s'invente : l'écran le dit. La réponse du serveur se pose ici,
    // parce qu'en batterie d'autres suites ont déjà fait des factures à ce compte ; que le serveur
    // la rende sans facture, `test-allure-de-la-facture-db.ts` le tient.
    const papier = "**/api/reglages/papier-a-placer?document=facture";
    await page.route(papier, (route) => route.fulfill({ json: { aucun: true } }));
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer?document=facture`, { timeout: 30_000 });
    await page.getByText("Faites d'abord une facture").waitFor({ timeout: 30_000 });
    await page.unroute(papier);
    await faireUneFacture();
    await page.reload({ waitUntil: "networkidle" });
    // Le logo qui reste avait été éteint plus haut : la facture l'a repris éteint.
    const enTete = page.locator('[data-atlas="bascule-logo-en-tete"]');
    await enTete.waitFor({ timeout: 30_000 });
    if ((await enTete.getAttribute("aria-checked")) !== "true") await enTete.click();
    await attendreLaPage(page);
    const avant = (await placesDeLaFacture("brouillon"))?.tete?.t ?? 0;
    await glisser(page, 0, 60);
    const pose = await attendreEnBase(() => placesDeLaFacture("brouillon"), (p) => (p?.tete?.t ?? 0) > avant + 20);
    assert.ok((pose?.tete?.t ?? 0) > avant + 20, "le logo de la facture n'a pas bougé en base");

    if ((await page.getAttribute('[data-atlas="bascule-placer-fond"]', "aria-checked")) !== "true") {
      await page.click('[data-atlas="bascule-placer-fond"]');
    }
    await attendreEnBase(() => placesDeLaFacture("brouillon"), (p) => p?.fond?.visible === true);
    // La page de la facture, et elle seule : les deux autres sont au devis.
    assert.equal(await page.locator('[data-atlas="bascule-placer-fond-document"]').count(), 1);
    assert.equal(await page.locator('[data-atlas="bascule-placer-fond-conditions"]').count(), 0, "« Notes et conditions » s'offre sur la facture");
    await page.screenshot({ path: `${CAPTURES}/placer-sur-la-facture.png`, fullPage: true });

    await valider(page, "Valider la facture");
    const imprimee = await placesDeLaFacture("valide");
    assert.ok((imprimee?.tete?.t ?? 0) > avant + 20 && imprimee?.fond?.visible === true, "« Valider » n'a pas mis les places sur la facture");
    assert.equal(JSON.stringify(await placesEnBase()), devis, "régler la facture a déplacé le devis");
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
