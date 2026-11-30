/**
 * LA SCÈNE 3D NE REDESSINE RIEN QUAND RIEN NE BOUGE — le défaut vu le
 * 30 novembre 2026 en contrôlant la planche du réducteur nickelé.
 *
 * Nourrice de 3 voies dont 1 en goutte-à-goutte, éclatée, « De face » puis
 * « De biais », sur une toile de 358 × 447 points (un téléphone de 390 points
 * de large, la vue bornée à 76 % d'un écran de 588) : l'appareil photo ne bougeait plus et les images continuaient,
 * neuf en quatre secondes sans carte graphique, soixante par seconde sur un
 * téléphone. Les commandes de three (`appli/vendor/three/OrbitControls.js`,
 * `target.clampLength`) font osciller leur cible d'un dernier chiffre, leur test
 * est strict, et elles disaient « change » à chaque image ; la scène les
 * croyait, et croyait qu'on tournait la vue.
 *
 * Deux preuves, et chacune sait rougir contre la scène d'avant :
 *
 * 1. **le cadrage du défaut**, joué au doigt sur la planche de la nourrice
 *    (`appli/arrosage-nourrice-3d.html`, la même scène que l'écran du plan) :
 *    zéro image en trois secondes une fois la scène posée ;
 * 2. **un « change » qui ne déplace rien**, envoyé à chaque image pendant trois
 *    secondes : il ne doit faire dessiner aucune image. Le cadrage du défaut
 *    dépend de la taille de la toile et des pièces ; celui-ci ne dépend de rien.
 *
 * Et l'inverse, sans quoi la scène pourrait simplement ne plus jamais
 * redessiner : un vrai déplacement de l'appareil photo fait dessiner.
 *
 * N'occupe ni le port 3000 ni la base : un petit serveur de fichiers sur un
 * port libre, pour la seule planche.
 */
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Page } from "playwright";
import { cheminDuNavigateur } from "./_navigateur.mjs";

const RACINE = path.resolve(__dirname, "..", "appli");
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json" };

type Scene = {
  etat(): { images: number; enMouvement: boolean };
  interne: {
    camera: { position: { x: number; y: number; z: number; set(x: number, y: number, z: number): void } };
    commandes: { dispatchEvent(e: { type: string }): void; target: { x: number; y: number; z: number } };
  };
};
type Planche = { __nourrice3d?: { scene: Scene } };

let echecs = 0;
const dire = (bon: boolean, quoi: string) => { console.log(`${bon ? "  ✓" : "  ✗"} ${quoi}`); if (!bon) echecs++; };

async function principal() {
  const serveur = http.createServer(async (req, res) => {
    const fichier = path.join(RACINE, decodeURIComponent(new URL(req.url ?? "/", "http://ici").pathname));
    if (!fichier.startsWith(RACINE + path.sep)) { res.writeHead(403); res.end(); return; }
    const octets = await readFile(fichier).catch((e: NodeJS.ErrnoException) => {
      // Une ressource absente (l'icône de l'onglet) n'empêche pas la mesure ; une autre panne se dit.
      if (e.code !== "ENOENT") console.error(`le petit serveur ne lit pas ${fichier} : ${e.message}`);
      return null;
    });
    if (!octets) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": TYPES[path.extname(fichier)] ?? "application/octet-stream" });
    res.end(octets);
  });
  await new Promise<void>((ok) => serveur.listen(0, "127.0.0.1", ok));
  const ecoute = serveur.address();
  if (!ecoute || typeof ecoute === "string") throw new Error("le petit serveur de la planche n'écoute pas");

  // WebGL 2 sans carte graphique : le moteur logiciel de Chromium.
  const navigateur = await chromium.launch({ executablePath: cheminDuNavigateur(), args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    const page = await navigateur.newPage({ viewport: { width: 390, height: 588 }, deviceScaleFactor: 1 });
    const erreurs: string[] = [];
    page.on("pageerror", (e) => erreurs.push(String(e)));
    await page.goto(`http://127.0.0.1:${ecoute.port}/arrosage-nourrice-3d.html`);
    await page.waitForFunction(() => ((window as unknown as Planche).__nourrice3d?.scene.etat().images ?? 0) > 0, null, { timeout: 120_000 });
    dire(erreurs.length === 0, `la planche s'ouvre${erreurs.length ? " : " + erreurs.join(" ; ") : ""}`);

    const toile = await page.evaluate(() => { const c = document.querySelector(".vue canvas") as HTMLCanvasElement; return [c.clientWidth, c.clientHeight]; });
    // Le cadrage du défaut dépend de la taille de la toile : une autre taille ne prouverait rien.
    dire(toile[0] === 358 && toile[1] === 447, `la toile du défaut, 358 × 447 points (${toile.join(" × ")})`);

    await page.click('[data-voies="3"]');
    await page.click('[data-goutte="1"]');
    await page.click('[data-montage="eclatee"]');
    await calme(page);
    await page.click('[data-vue="face"]');
    await calme(page);
    await page.click('[data-vue="biais"]');
    await calme(page);
    const auRepos = await imagesPendant(page, 3000, false);
    dire(auRepos === 0, `1. le cadrage du défaut, posé : ${auRepos} image(s) en trois secondes, il en faut zéro`);

    const sansBouger = await imagesPendant(page, 3000, true);
    dire(sansBouger === 0, `2. un « change » à chaque image sans que rien ne bouge : ${sansBouger} image(s) en trois secondes, il en faut zéro`);

    // L'inverse : un vrai déplacement se redessine.
    const avant = await page.evaluate(() => (window as unknown as Planche).__nourrice3d!.scene.etat().images);
    await page.evaluate(() => {
      const { camera, commandes } = (window as unknown as Planche).__nourrice3d!.scene.interne;
      const p = camera.position, t = commandes.target;
      camera.position.set(t.x + (p.x - t.x) * 0.98 + 20, p.y, t.z + (p.z - t.z) * 0.98);
      commandes.dispatchEvent({ type: "change" });
    });
    await page.waitForTimeout(600);
    const apres = await page.evaluate(() => (window as unknown as Planche).__nourrice3d!.scene.etat().images);
    dire(apres > avant, `l'appareil photo déplacé se redessine (${apres - avant} image(s))`);
  } finally {
    await navigateur.close();
    serveur.close();
  }
}

/** Attendre que les pièces aient fini de bouger, puis que la scène ait fini d'affiner l'image (borné). */
async function calme(page: Page) {
  await page.waitForFunction(() => !(window as unknown as Planche).__nourrice3d!.scene.etat().enMouvement, null, { timeout: 60_000 });
  // La qualité revient entière une douzaine d'images après le dernier mouvement : on lui laisse le temps.
  await page.waitForTimeout(1500);
}

/** Le nombre d'images dessinées pendant `duree` ms ; `secouer` envoie un « change » à chaque image, sans rien déplacer. */
async function imagesPendant(page: Page, duree: number, secouer: boolean): Promise<number> {
  // Sans fonction nommée dans la page : tsx les enrobe d'un `__name` que la page ne connaît pas.
  return page.evaluate(({ duree, secouer }) => new Promise<number>((ok) => {
    const S = (window as unknown as Planche).__nourrice3d!.scene, debut = S.etat().images;
    const secousse = setInterval(() => { if (secouer) S.interne.commandes.dispatchEvent({ type: "change" }); }, 16);
    setTimeout(() => { clearInterval(secousse); ok(S.etat().images - debut); }, duree);
  }), { duree, secouer });
}

console.log("\n=== La scène 3D au repos ===\n");
principal().then(
  () => {
    console.log(echecs ? `\n✗ ${echecs} échec(s).\n` : "\n✓ Rien ne se redessine quand rien ne bouge.\n");
    process.exit(echecs ? 1 : 0);
  },
  (e) => { console.error(e); process.exit(1); }
);
