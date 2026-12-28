// Refige TOUTE l'histoire de la visite guidée depuis l'appli d'aujourd'hui, en
// une commande : sa demande du 28 décembre 2026 (« corrige la visite guidée »,
// puis « regarde si il y a d'autre chose à corriger »). Le script qui avait figé
// les écrans d'origine, les 20 et 22 novembre, n'avait jamais été enregistré : la
// visite montrait encore « Travaux en plus », l'ancien devis, l'ancienne fiche du
// client et une dizaine de rubriques des Réglages d'avant.
//
// L'histoire se joue en novembre 2026, et chaque date de chaque écran doit être
// vraie : la base ET l'appli vivent au jour de chaque scène (`vivreLe`, sous
// `faketime`). Une date posée après coup en SQL ne rattrape pas tout ce que la base
// date elle-même (`now()` : un envoi, une ouverture, une lecture).
//
// Ne touche que la base de démonstration locale (`atlas_test`, qu'il réensemence)
// et `appli/visite-guidee.html`. Mode d'emploi : `LISEZ-MOI.md`.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASE, ouvrir } from "../../../scripts/planche-figee/figer.mjs";
import { figerLaPage, lireLesEtapes, poserLesEcrans, poserLesStyles } from "./_poser.mjs";

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.join(ici, "../../..");
const VISITE = path.join(racine, "appli/visite-guidee.html");
const BASE_DE_DEMO = "postgresql://postgres@localhost:5432/atlas_test";
const PG = { bin: "/usr/lib/postgresql/16/bin", donnees: process.env.PGDATA_LOCAL ?? "/tmp/atlas-pgdata" };
const FAUSSE_HEURE = "/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1";
const JOURNAL = process.env.ATLAS_JOURNAL_HISTOIRE ?? "/tmp/atlas-histoire-serveur.log";
const jusqua = process.argv.includes("--jusqu-a") ? process.argv[process.argv.indexOf("--jusqu-a") + 1] : null;
const sansPoser = process.argv.includes("--sans-poser");
const IMAGES = process.env.ATLAS_IMAGES_HISTOIRE;
if (IMAGES) mkdirSync(IMAGES, { recursive: true });

if (!process.env.AUTH_SECRET) throw new Error("Lancez d'abord : source scripts/monter-base-locale.sh");
if (!existsSync(FAUSSE_HEURE)) throw new Error("faketime manque : apt-get install -y faketime.");
if (!existsSync(path.join(racine, ".next/BUILD_ID"))) throw new Error("L'appli n'est pas construite (next build, LISEZ-MOI.md).");
if (new URL(BASE).hostname !== "localhost") throw new Error(`L'histoire se joue sur l'appli locale, pas sur ${BASE}.`);

// ── Le jour de l'histoire ──
// Un décalage, et non un instant fixe : la base a plusieurs processus, et chacun
// partirait de l'instant fixe à sa naissance (deux connexions, deux horloges). Et
// LE MÊME pour la base et l'appli, calculé une fois par jour : calculé à chaque
// lancement, il les séparait de la seconde qui passe entre les deux, et la base
// refusait une ouverture de facture notée avant son envoi.
let decalage = null;
const fixerLeJour = (jour) => { decalage = jour ? Math.round((Date.parse(jour) - Date.now()) / 1000) : null; };
const horloge = () => (decalage === null ? {} : { LD_PRELOAD: FAUSSE_HEURE, FAKETIME: String(decalage), FAKETIME_DONT_FAKE_MONOTONIC: "1" });
const enLigne = (env) => Object.entries(env).map(([k, v]) => `${k}='${v}'`).join(" ");

function relancerLaBase() {
  execFileSync("su", ["postgres", "-c", `${PG.bin}/pg_ctl -D ${PG.donnees} -m fast -w stop`], { stdio: "ignore" });
  execFileSync("su", ["postgres", "-c", `${enLigne(horloge())} ${PG.bin}/pg_ctl -D ${PG.donnees} -o '-p 5432 -c listen_addresses=localhost' -l ${PG.donnees}/log -w start`], { stdio: "ignore" });
}

// La banque de démonstration se lit sans réseau : une clé posée (la page ne montre
// rien sans elle, `cleDeposee`), et une lecture récente (`lireLaBanque` ne relit
// pas dans la demi-heure). Une vraie clé ne s'écrase jamais.
const CLES = path.join(racine, "cles-banque");
if (existsSync(CLES)) throw new Error(`${CLES} existe : l'histoire ne pose pas sa clé de démonstration à côté d'une vraie.`);

let serveur = null;
async function arreterLAppli() {
  if (serveur) { const fin = new Promise((r) => serveur.once("exit", r)); serveur.kill("SIGTERM"); await fin; serveur = null; }
}

async function lancerLAppli() {
  const journal = openSync(JOURNAL, "a");
  serveur = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", new URL(BASE).port], {
    cwd: racine,
    stdio: ["ignore", journal, journal],
    env: {
      ...process.env,
      ...horloge(),
      DATABASE_URL: BASE_DE_DEMO,
      ATLAS_DIST_DIR: ".next",
      ATLAS_PROFIL: "banc",
      // Une adresse du web, comme chez lui : sur une adresse locale, l'appli refuse
      // d'envoyer un lien que le téléphone du client n'ouvrirait pas. Le client, lui,
      // ouvre ici le même chemin (`chezLeClient`).
      ATLAS_URL_PUBLIQUE: "https://atlas-suites.test",
      ATLAS_EDITEUR_EMAIL: "",
      AUTH_TRUST_HOST: "true",
      // Le texte fixe d'un chantier de paysagiste : la haie de thuyas, le ramassage,
      // le tilleul (`essai.ts`). L'IA qui l'écrit en devis vient de l'environnement.
      TRANSCRIPTION_PROVIDER: "essai",
    },
  });
  for (let k = 0; ; k++) {
    try { if ((await fetch(`${BASE}/login`)).ok) break; } catch { /* le serveur démarre */ }
    if (k > 120) throw new Error(`L'appli ne répond pas (${JOURNAL}).`);
    await new Promise((r) => setTimeout(r, 500));
  }
}

const sql = (requete) => execFileSync("psql", [BASE_DE_DEMO, "-tAc", requete]).toString().trim();
const donnees = (phase) => execFileSync("npx", ["tsx", path.join(ici, "donnees.ts"), phase], { cwd: racine, stdio: "inherit", env: { ...process.env, ...horloge(), DATABASE_URL: BASE_DE_DEMO } });

// ── Les écrans ──
const ecrans = [];
let nav = null;
let contexte = null;
let page = null;

/** La base et l'appli au jour dit, et le patron connecté ce jour-là. */
async function vivreLe(jour) {
  if (nav) await nav.close();
  await arreterLAppli();
  fixerLeJour(jour);
  relancerLaBase();
  await lancerLAppli();
  // À la densité d'un téléphone récent : un PDF figé à celle d'un vieil écran se lisait
  // flou (sa remarque du 20 novembre sur l'aperçu du devis).
  // Le navigateur aussi : il juge un cookie à son horloge, et jetait la session que
  // le serveur datait de novembre, expirée pour lui depuis trente jours.
  ({ nav, contexte, page } = await ouvrir({ largeur: 390, hauteur: 664, densite: 3, env: { ...process.env, ...horloge() }, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] }));
  console.log(`— le ${jour}`);
}

class Fin extends Error {}
async function figer(nom, { attendre, p = page } = {}) {
  await p.waitForLoadState("networkidle");
  if (attendre) await p.waitForSelector(attendre, { timeout: 30000 });
  await p.waitForTimeout(700);
  // Pour le relire : son image et son texte, à la taille du téléphone.
  if (IMAGES) {
    await p.screenshot({ path: path.join(IMAGES, `${nom}.png`), scale: "css" });
    writeFileSync(path.join(IMAGES, `${nom}.txt`), await p.evaluate(() => `${location.pathname}\n${[...new Set([...document.querySelectorAll("[data-atlas]")].map((e) => e.dataset.atlas))].join(" ")}\n${document.body.innerText.replace(/\s+/g, " ")}`));
  }
  ecrans.push({ nom, ...(await figerLaPage(p, p.context())) });
  console.log(`figé : ${nom}`);
  if (nom === jusqua) throw new Fin();
}
const aller = async (url, p = page) => { await p.goto(new URL(url, BASE).toString()); await p.waitForLoadState("networkidle"); };
const toucher = async (sel, p = page) => { await p.locator(sel).first().click(); await p.waitForLoadState("networkidle"); await p.waitForTimeout(500); };
const idDe = (nom) => sql(`SELECT id FROM chantiers WHERE nom = '${nom}' AND deleted_at IS NULL LIMIT 1`);

/** Le client, sur son téléphone, sans compte : la page que son lien ouvre. */
async function chezLeClient(url) {
  const c = await nav.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 3 });
  const p = await c.newPage();
  await aller(url, p);
  return p;
}

/** Le devis du chantier, envoyé par SMS avec ses dates proposées. */
async function envoyerLeDevis(chantier, telephone, dates) {
  await aller(`/chantiers/${chantier}/devis-complet`);
  await toucher('button:has-text("Choisir la date")');
  if (await page.locator('[data-atlas="coordonnee-client"]').count()) {
    await page.fill('[data-atlas="coordonnee-client"]', telephone);
    await toucher('button:has-text("Enregistrer et continuer")');
  }
  for (const d of dates) await toucher(`button[aria-label^="${d}"]`);
}

async function lienDeLaFacture(chantier) {
  return `/factures/${sql(`SELECT e.jeton FROM envois_factures e JOIN factures f ON f.id = e.facture_id WHERE f.chantier_id = '${chantier}' ORDER BY e.envoye_at DESC LIMIT 1`)}`;
}

async function lienDuDevis(chantier) {
  return `/devis/${sql(`SELECT jeton FROM envois_devis WHERE chantier_id = '${chantier}' ORDER BY envoye_at DESC LIMIT 1`)}`;
}

/** Le client choisit sa date, accepte, et signe au doigt. */
async function leClientAccepte(p, date) {
  await p.locator(`label:has(input[name="choixDate"][value*="${date}"])`).first().click();
  // Une date dans ses quatorze jours de rétractation : il demande que les travaux commencent avant.
  const anticipe = p.locator('input[name="demarrageAnticipe"]:visible');
  if (await anticipe.count()) await anticipe.first().check();
  await toucher('button:has-text("J\'accepte ce devis")', p);
  const toile = p.locator('[data-atlas="signature-devis"] canvas').first();
  await toile.scrollIntoViewIfNeeded();
  const b = await toile.boundingBox();
  await p.mouse.move(b.x + 20, b.y + b.height * 0.6);
  await p.mouse.down();
  for (const [x, y] of [[0.2, 0.3], [0.35, 0.7], [0.5, 0.35], [0.65, 0.65], [0.85, 0.4]]) await p.mouse.move(b.x + b.width * x, b.y + b.height * y, { steps: 6 });
  await p.mouse.up();
  await toucher('[data-atlas="signature-devis"] button:has-text("J\'accepte")', p);
}

async function histoire() {
  // ── Le 2 novembre : le devis de Mme Costa part, elle l'accepte ──
  fixerLeJour("2026-11-02T08:55:00+01:00");
  relancerLaBase();
  execFileSync("npm", ["run", "db:seed"], { cwd: racine, stdio: "ignore", env: { ...process.env, ...horloge(), DATABASE_URL: BASE_DE_DEMO } });
  donnees("debut");
  await vivreLe("2026-11-02T09:00:00+01:00");
  const costa = idDe("Plantation de la haie");
  await envoyerLeDevis(costa, "06 39 98 00 22", ["10 novembre"]);
  await toucher('button:has-text("Envoyer le devis")');
  const clienteCosta = await chezLeClient(await lienDuDevis(costa));
  await leClientAccepte(clienteCosta, "2026-11-10");
  await clienteCosta.context().close();

  // ── Le 10 novembre au soir : la haie est plantée, Mme Costa reçoit sa facture ──
  await vivreLe("2026-11-10T18:00:00+01:00");
  await aller(`/chantiers/${costa}/facture`);
  await toucher('button:has-text("Créer la facture")');
  await figer("x-costa-facture", { attendre: '[data-atlas="envoyer-la-facture"]' });
  await toucher('[data-atlas="envoyer-la-facture"]');
  const facturee = await chezLeClient(await lienDeLaFacture(costa));
  await facturee.context().close();

  // ── Le samedi 21 novembre ──
  await vivreLe("2026-11-21T09:00:00+01:00");
  await aller("/");
  await figer("01-accueil");
  await toucher('a[href="/clients"]');
  await figer("02-clients");
  await toucher('a:has-text("Costa"), button:has-text("Costa")');
  await figer("02b-client-devis");
  await toucher('[data-atlas="registre"]:has-text("Factures")');
  await figer("02c-client-factures");
  await toucher('button:has-text("Dernier devis")');
  await figer("02d-dernier-devis");
  await toucher('button:has-text("+ 10 %")');
  await figer("02e-dernier-devis-hausse");
}

try {
  await histoire();
} catch (e) {
  if (!(e instanceof Fin)) throw e;
} finally {
  if (nav) await nav.close();
  await arreterLAppli();
  fixerLeJour(null);
  relancerLaBase();
}
if (!sansPoser && !jusqua) {
  let s = readFileSync(VISITE, "utf8");
  s = await poserLesStyles(s, ecrans, "histoire");
  s = poserLesEcrans(s, ecrans, "histoire");
  writeFileSync(VISITE, s);
}
writeFileSync("/tmp/atlas-histoire-ecrans.json", JSON.stringify(ecrans.map((e) => ({ nom: e.nom, defile: e.defile }))));
console.log(`${ecrans.length} écrans figés`);
