// ═══════════════════════════════════════════════════════════════════════════
// REGARDER UN ÉCRAN — une commande, n'importe quel écran
// ═══════════════════════════════════════════════════════════════════════════
//
// **Sa colère du 14 septembre 2026 :** *« ça arrive trop souvent que tu me
// donnes une info fausse parce que t'es pas vraiment allé regarder les écrans
// de l'appli ! »*
//
// Il avait raison, et le même jour : j'avais affirmé que la porte du devis
// avait disparu du planning. Elle était là. Mon `grep` cherchait
// `data-atlas="porte-devis"` en toutes lettres, alors que le repère se compose
// — `porte-${porte.cle}`. J'ai conclu d'une recherche vide, pas d'un écran.
//
// ─── LA RACINE, ET ELLE N'EST PAS LA PARESSE ───────────────────────────────
//
// Ce dépôt porte QUATRE-VINGTS scripts `capture-*.mts`, un par écran, écrits
// au coup par coup. Regarder un écran demandait donc d'en écrire un
// quatre-vingt-unième : soixante lignes, un navigateur, une connexion, une
// attente. Grep coûte cinq secondes. **C'est l'écart entre les deux qui
// fabrique les affirmations fausses**, pas la bonne volonté de la session.
//
// D'où cette commande. Elle rend une IMAGE et le TEXTE de n'importe quel écran,
// derrière la connexion, sans rien écrire :
//
//     npm run voir -- /planning
//     npm run voir -- /chantiers/<id>/devis-complet --large
//     npm run voir -- /reglages --dossier /tmp/mes-captures
//
// **Elle ne remplace pas les captures existantes** : celles-là mesurent (une
// largeur, un débordement, un ordre) et restent dans la batterie. Celle-ci sert
// à VOIR avant d'affirmer — c'est un autre métier.
// ═══════════════════════════════════════════════════════════════════════════
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, devices } from "playwright";
import { cheminDuNavigateur } from "./_navigateur.mjs";

const args = process.argv.slice(2);
const chemin = args.find((a) => a.startsWith("/"));
if (!chemin) {
  console.error(`usage: npm run voir -- <chemin de l'écran> [--large] [--dossier <où>]

  npm run voir -- /planning
  npm run voir -- /reglages --large

Le serveur doit tourner (npm run dev). L'image et le texte sortent dans
/tmp/atlas-vu par défaut.`);
  process.exit(1);
}

const large = args.includes("--large");
// **`indexOf` rend -1 quand l'option est absente, et `args[0]` est alors pris
// pour un dossier.** La première capture a atterri dans « /planning/ » — un
// dossier créé à la racine du disque. Trouvé en jouant la commande.
const rangDossier = args.indexOf("--dossier");
const dossier = rangDossier >= 0 && args[rangDossier + 1] ? args[rangDossier + 1] : "/tmp/atlas-vu";
// `localhost`, jamais `127.0.0.1` : Next refuse ses ressources de développement
// à une origine étrangère, et la page n'arrive alors jamais hydratée.
//
// **Et l'attente est `domcontentloaded`, jamais `networkidle`.** Sur le banc,
// l'écran interroge `/api/health/banc/etat` sans fin : le réseau n'est donc
// JAMAIS au repos, et `networkidle` finit en délai dépassé — la commande
// annonçait alors « le serveur ne répond pas » sur un serveur qui répondait.
// Trouvé en jouant cette commande, pas en la relisant.
const BASE = process.env.ATLAS_ADRESSE ?? "http://localhost:3000";
mkdirSync(dossier, { recursive: true });

const navigateur = await chromium.launch({ executablePath: cheminDuNavigateur() });
const contexte = await navigateur.newContext({ ...devices["iPhone 13"], isMobile: true, hasTouch: true });
const page = await contexte.newPage();

// **Ce que le serveur écrit est rendu, lui aussi.** Un écran qui tombe le dit
// dans son journal, pas à l'image : sans cette ligne on regarde une page
// d'erreur sans savoir ce qu'elle cache.
const pannes: string[] = [];
page.on("pageerror", (e) => pannes.push(`page : ${e.message.split("\n")[0]}`));
page.on("response", (r) => {
  if (r.status() >= 500) pannes.push(`${r.status()} sur ${new URL(r.url()).pathname}`);
});

// **Un échec dit ce que le serveur a dit.** Une connexion qui répond 500 ou une
// page qui lève une erreur sont déjà relevées ci-dessus : sans elles, le
// message n'accuserait que l'étape, jamais sa cause.
async function echouer(message: string): Promise<never> {
  console.error(message);
  if (pannes.length > 0) console.error(`⚠ le serveur a signalé : ${[...new Set(pannes)].join(" ; ")}`);
  await navigateur.close();
  process.exit(1);
}

try {
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded", timeout: 60_000 });
} catch {
  await echouer(`Le serveur ne répond pas sur ${BASE}. Lancez « npm run dev » d'abord.`);
}

// La connexion, puis le mur qui intercepte tout écran : les documents à
// accepter. Les franchir fait partie du geste du patron ; s'arrêter là revient
// à photographier une porte.
if (page.url().includes("/login")) {
  await page.fill('input[name="email"], input[type="email"]', process.env.ATLAS_EMAIL ?? "demo@atlas.local");
  await page.fill('input[name="password"], input[type="password"]', process.env.ATLAS_MDP_DEMO ?? "demo1234");
  await page.click('button[type="submit"]');
  // **On attend ce qu'on affirme, pas une durée (17 décembre 2026).** La
  // connexion est un envoi en arrière-plan : `waitForLoadState` rend la main
  // tout de suite, et les 800 ms qui suivaient ne suffisaient pas sur un
  // serveur froid (2,8 s mesurées). L'écran demandé partait alors sans cookie,
  // et la commande photographiait la porte en annonçant un succès. Ce qui
  // tranche : l'adresse quitte /login, ou l'écran écrit son refus.
  const refus = page.locator('[role="alert"]', { hasText: /\S/ }).first();
  await Promise.race([
    page.waitForURL((u) => u.pathname !== "/login", { timeout: 60_000 }),
    refus.waitFor({ timeout: 60_000 }),
  ]).catch((e: Error) => console.error(`La connexion n'a rien rendu : ${e.message.split("\n")[0]}`));
  const apres = new URL(page.url()).pathname;
  // Le mot de passe est bon, c'est le code qui manque : la commande ne sait
  // pas le saisir, et elle le dit au lieu d'attendre (`src/app/login/actions.ts:177`).
  if (apres === "/login/code") {
    await echouer("Ce compte demande le code de la double vérification : la commande ne sait pas le saisir. Rien n'est photographié.");
  }
  if (apres === "/login") {
    const message = (await refus.textContent({ timeout: 1_000 }).catch(() => null))?.trim();
    await echouer(
      `La connexion n'a pas abouti${message ? ` : « ${message} »` : ""}. Rien n'est photographié : l'image serait celle de la porte, pas de ${chemin}.`,
    );
  }
}
const sansBarreFinale = (p: string) => p.replace(/(.)\/$/, "$1");
const demande = sansBarreFinale(new URL(chemin, BASE).pathname);
const atteint = () => sansBarreFinale(new URL(page.url()).pathname);

async function allerALEcran() {
  await page.goto(`${BASE}${chemin}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  // **On attend que l'écran soit POSÉ.** Mesurer ou lire trop tôt rend des zéros
  // et des « CHARGEMENT… » — et un zéro n'est pas une mesure (`CLAUDE.md` §5).
  await page
    .waitForFunction(() => !document.body.innerText.includes("CHARGEMENT"), null, { timeout: 20_000 })
    .catch(() => {});
  await page.waitForTimeout(700);
}

// **Les documents à accepter se franchissent là où l'appli les pose : sur le
// chemin de l'écran demandé (17 décembre 2026).** La boucle d'avant les
// cherchait juste après la connexion, quand l'adresse est encore « / » :
// l'appli n'y renvoie qu'un instant plus tard, la boucle ne voyait rien, et
// l'écran demandé tombait sur le mur. On demande l'écran ; s'il mène à un
// bouton « Accepter », on coche, on appuie, on attend que l'adresse change, et
// l'on redemande l'écran.
await allerALEcran();
for (let essai = 0; essai < 3 && atteint() !== demande; essai++) {
  const avant = page.url();
  const accepter = page.getByRole("button", { name: /^accepter$|^j'accepte/i }).first();
  if ((await accepter.count()) === 0) break;
  const cases = page.locator('input[type="checkbox"]');
  for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check().catch(() => {});
  const franchi = await accepter
    .click()
    .then(() => page.waitForURL((u) => u.href !== avant, { timeout: 30_000 }))
    .then(() => true, () => false);
  if (!franchi) break;
  await allerALEcran();
}

// **L'écran atteint doit être celui qu'on a demandé, ou la commande échoue.**
// La porte, la connexion, les documents à accepter, l'adresse à vérifier, ou
// tout autre renvoi : rendu sous le nom de l'écran demandé, son texte se
// lisait comme celui de cet écran, et rien ne le signalait (17 décembre 2026,
// `/bienvenue` rendu pour `/reglages/documents/conditions`). Aucune liste de
// murs à tenir à jour : on compare l'adresse demandée à l'adresse atteinte.
if (atteint() !== demande) {
  await echouer(`L'écran demandé ${demande} a mené à ${atteint()}. Rien n'est photographié : demandez ${atteint()} si c'est lui qu'il faut voir.`);
}

const nom = chemin.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "accueil";
const image = path.join(dossier, `${nom}.png`);
await page.screenshot({ path: image, fullPage: large });

const texte = (await page.locator("body").innerText()).replace(/\n{3,}/g, "\n\n");
console.log(`── ${chemin} ── ${page.url()}\n`);
console.log(texte.slice(0, 1800));
if (pannes.length > 0) console.log(`\n⚠ le serveur a signalé : ${[...new Set(pannes)].join(" ; ")}`);
console.log(`\nImage : ${image}${large ? " (écran entier)" : ""}`);

await navigateur.close();
