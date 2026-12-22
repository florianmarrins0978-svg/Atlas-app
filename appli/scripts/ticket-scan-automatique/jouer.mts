// Joue la planche du scan automatique (`appli/soignee/ticket-scan-automatique.html`)
// comme lui, dans un vrai Chromium, et dit chaque constat (✓ ou ✗) ; code 1
// si un seul manque. À relancer après chaque composition, avant de lui donner
// l'adresse (`CLAUDE.md` §3 bis : chaque bouton fait quelque chose). Usage :
//   npx tsx appli/scripts/ticket-scan-automatique/jouer.mts [dossier des images]
//
// Trois appareils : un téléphone (une fausse caméra qui filme un ticket), un
// ordinateur sans caméra (l'exemple filmé), et une caméra refusée.
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import type { Browser, Page } from "playwright";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";
import { filmDuTicket, optionsDeLaFausseCamera } from "../../../scripts/_photo-de-ticket";

const APPLI = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "");
const SOIGNEE = join(APPLI, "soignee");
const [IMAGES] = process.argv.slice(2);
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".jpg": "image/jpeg", ".js": "text/javascript", ".css": "text/css" };

let manques = 0;
let rang = 0;
function constat(ok: boolean, quoi: string) {
  console.log(`${ok ? "✓" : "✗"} ${quoi}`);
  if (!ok) manques++;
}

// Servie en http sur 127.0.0.1, la page a droit à la caméra comme sur Internet.
const serveur = createServer((req, res) => {
  const chemin = normalize(join(APPLI, decodeURIComponent(new URL(req.url ?? "/", "http://ici").pathname)));
  if (!chemin.startsWith(APPLI)) return void res.writeHead(403).end();
  if (!existsSync(chemin) || !statSync(chemin).isFile()) return void res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[extname(chemin)] ?? "application/octet-stream" }).end(readFileSync(chemin));
});
await new Promise<void>((r) => serveur.listen(0, "127.0.0.1", r));
const adresse = serveur.address();
if (!adresse || typeof adresse === "string") throw new Error("le serveur de la planche n'a pas d'adresse");
const PLANCHE = `http://127.0.0.1:${adresse.port}/soignee/ticket-scan-automatique.html`;

const films = mkdtempSync(join(tmpdir(), "planche-scan-"));
const floue = join(films, "floue.jpg");
writeFileSync(floue, await sharp(join(SOIGNEE, "ticket-sur-le-genou.jpg")).blur(9).jpeg({ quality: 90 }).toBuffer());

const navigateurs: Browser[] = [];
async function ouvrir(args: string[], permissions: string[]): Promise<{ page: Page; erreurs: string[] }> {
  const nav: Browser = await lancer(args);
  navigateurs.push(nav);
  const page = await (await nav.newContext({ viewport: { width: 390, height: 844 }, permissions })).newPage();
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  // Un fichier manquant se dit par son adresse (la console n'en donne pas) ;
  // l'icône d'onglet que le navigateur demande seul n'est pas la planche.
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && erreurs.push(m.text()));
  page.on("response", (r) => r.status() >= 400 && new URL(r.url()).pathname !== "/favicon.ico" && erreurs.push(`${r.status()} ${r.url()}`));
  await page.goto(PLANCHE, { waitUntil: "load" });
  return { page, erreurs };
}
/** Ce que la planche dit après un geste ; rien quand elle se tait. */
async function dit(page: Page): Promise<string> {
  const parole = page.locator(".planche-dit.visible");
  const parle = await parole.waitFor({ timeout: 3000 }).then(() => true, () => false);
  return parle ? parole.innerText() : "";
}
const voir = (page: Page, sel: string, ms = 10_000) =>
  page.locator(sel).first().waitFor({ timeout: ms }).then(() => true, () => false);
async function photo(page: Page, nom: string) {
  if (IMAGES) await page.screenshot({ path: join(IMAGES, `${String(++rang).padStart(2, "0")}-${nom}.png`) });
}
async function choisir(page: Page) {
  await page.click("[data-scan-auto]");
  return voir(page, '[data-atlas="feuille-choix-du-scan"]');
}
async function donner(page: Page, fichier: string) {
  const [menu] = await Promise.all([page.waitForEvent("filechooser", { timeout: 10_000 }), page.click('[data-atlas="photo-ou-fichier"]')]);
  await menu.setFiles(fichier);
}

try {
  {
    console.log("— un téléphone : la caméra filme un ticket");
    const { page, erreurs } = await ouvrir(optionsDeLaFausseCamera(await filmDuTicket(films, "ticket")), []);
    constat(await choisir(page), "« Scanner un ticket » ouvre le choix de l'appli");
    await photo(page, "choix");
    await page.click('[data-atlas="scan-automatique"]');
    constat(await voir(page, '[data-atlas="viseur-du-ticket"]'), "« Scan automatique » ouvre le viseur de l'appli");
    constat(!/ouvre « Scan automatique »/.test(await dit(page)), "un bouton de l'appli ne fait pas parler la planche");
    constat(await voir(page, '[data-atlas="feuille-ticket-garde"]', 20_000), "le viseur se déclenche seul, et « Le ticket gardé » s'ouvre");
    constat(/^Ce téléphone : image de \d+ × \d+\.$/.test(await page.locator("#planche-mesure").innerText()), "la mesure dit la taille de l'image du téléphone");
    await photo(page, "garde");
    await page.click('[data-atlas="continuer-le-ticket"]');
    constat(/la photo et le ticket gardé partent/.test(await dit(page)), "« Continuer » dit ce qui part dans l'appli");
    constat(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? " : " + erreurs.join(" | ") : ""}`);
  }
  {
    console.log("— un ordinateur sans caméra : l'exemple filmé, puis « Photo ou fichier »");
    const { page, erreurs } = await ouvrir([], ["camera"]);
    const muets = await page.evaluate(
      () => [...document.querySelectorAll("[data-planche] a, [data-planche] button")].filter((e) => !(e as HTMLElement).dataset.dit && !e.hasAttribute("data-scan-auto")).length
    );
    constat(muets === 0, `chaque autre bouton de l'écran figé dit ce qu'il ouvre (${muets} muet)`);
    await page.locator("[data-planche] [data-dit]").first().click();
    constat(/^Dans l'appli : ouvre/.test(await dit(page)), "un bouton figé le dit");
    await choisir(page);
    await page.click('[data-atlas="scan-automatique"]');
    // La main tremble trois secondes : le viseur se voit avant le déclic.
    await page.waitForTimeout(1500);
    await photo(page, "viseur");
    constat(await voir(page, '[data-atlas="feuille-ticket-garde"]', 25_000), "l'exemple filmé se déclenche seul, et « Le ticket gardé » s'ouvre");
    constat((await page.locator("#planche-mesure").innerText()) === "L'exemple : image de 1080 × 1920.", "la mesure dit que c'est l'exemple");
    await photo(page, "exemple-garde");
    await page.click('[data-atlas="reprendre-les-coins"]');
    constat(await voir(page, '[data-atlas="feuille-coins-du-ticket"]'), "« Reprendre les coins » ouvre les quatre coins");
    await photo(page, "coins");
    await page.click('[data-atlas="garder-ce-ticket"]');
    constat(await voir(page, '[data-atlas="feuille-ticket-garde"]'), "« Garder ce ticket » revient au ticket gardé");
    await page.click('[data-atlas="continuer-le-ticket"]');
    constat(/la photo et le ticket gardé partent/.test(await dit(page)), "« Continuer » dit ce qui part");

    await choisir(page);
    await donner(page, join(SOIGNEE, "ticket-et-carte.jpg"));
    constat(await voir(page, '[data-atlas="feuille-coins-du-ticket"]', 20_000), "deux papiers qui se touchent : le téléphone doute, les coins s'ouvrent");
    await page.click('[data-atlas="garder-la-photo-entiere"]');
    constat(/le fichier part tel quel/.test(await dit(page)), "« Garder la photo entière » dit que la photo part telle quelle");

    await choisir(page);
    await donner(page, floue);
    constat(await voir(page, '[data-atlas="feuille-photo-floue"]', 20_000), "une photo floue ouvre « Photo floue »");
    await photo(page, "floue");
    await page.click('[data-atlas="garder-quand-meme"]');
    constat(/la photo et le ticket gardé partent/.test(await dit(page)), "« Garder quand même » envoie ce qu'il a vu");
    constat(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? " : " + erreurs.join(" | ") : ""}`);
  }
  {
    console.log("— une caméra refusée");
    const { page, erreurs } = await ouvrir(["--use-fake-device-for-media-stream"], []);
    await choisir(page);
    await page.click('[data-atlas="scan-automatique"]');
    constat(await voir(page, '[data-atlas="viseur-sans-camera"]'), "le viseur dit que la caméra n'est pas accessible");
    constat(await page.locator("#planche-mesure").isHidden(), "la mesure ne s'invente pas");
    await photo(page, "refusee");
    const [menu] = await Promise.all([
      page.waitForEvent("filechooser", { timeout: 10_000 }).catch(() => null),
      page.click('[data-atlas="viseur-photo-ou-fichier"]'),
    ]);
    constat(menu !== null, "« Photo ou fichier » ouvre le menu du téléphone");
    constat(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? " : " + erreurs.join(" | ") : ""}`);
  }
} finally {
  for (const n of navigateurs) await n.close();
  serveur.close();
  rmSync(films, { recursive: true, force: true });
}
console.log(manques ? `\n${manques} constat(s) manqué(s)` : "\nTout répond.");
process.exit(manques ? 1 : 0);
