// Refige TOUTE l'histoire de la visite guidée depuis l'appli d'aujourd'hui, en
// une commande : sa demande du 28 décembre 2026 (« corrige la visite guidée »,
// puis « regarde si il y a d'autre chose à corriger »). Les scripts qui avaient
// figé les écrans d'origine, du 20 au 22 novembre, sont restés sur la branche d'une
// autre session, jamais sur `main` (`claude/focused-gates-9m90x9`, s0 à s12) : la
// visite montrait encore « Travaux en plus », l'ancien devis, l'ancienne fiche du
// client et une dizaine de rubriques des Réglages d'avant. Leurs gestes sont repris
// ici, scène par scène.
//
// L'histoire se joue en novembre 2026, et chaque date de chaque écran doit être
// vraie : la base ET l'appli vivent au jour de chaque scène (`vivreLe`, sous
// `faketime`). Une date posée après coup en SQL ne rattrape pas tout ce que la base
// date elle-même (`now()` : un envoi, une ouverture, une lecture).
//
// Ne touche que la base de démonstration locale (`atlas_test`, qu'il réensemence)
// et `appli/visite-guidee.html`, plus le journal du serveur (`JOURNAL`) et, si on
// les demande, les images figées (`ATLAS_IMAGES_HISTOIRE`) ; ses dossiers
// temporaires partent avec lui. Mode d'emploi : `LISEZ-MOI.md`.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASE, ouvrir } from "../../../scripts/planche-figee/figer.mjs";
import { lireVerrou } from "../../../scripts/verrou-batterie.mjs";
import { ecrituresDeLEcran } from "../../../scripts/_reseau-du-telephone-e2e.ts";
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
// Elle arrête et relance la base locale à chaque scène, et la réensemence : une
// batterie (ou une suite) qui s'y joue perdrait ses connexions et ses données.
if (lireVerrou()) throw new Error("Une batterie tourne : l'histoire relance la base qu'elle mesure. Attendez qu'elle finisse.");

// ── Le jour de l'histoire ──
// Un décalage, et non un instant fixe : la base a plusieurs processus, et chacun
// partirait de l'instant fixe à sa naissance (deux connexions, deux horloges). Et
// LE MÊME pour la base et l'appli, calculé une fois par jour : calculé à chaque
// lancement, il les séparait de la seconde qui passe entre les deux, et la base
// refusait une ouverture de facture notée avant son envoi.
let decalage = null;
const fixerLeJour = (jour) => { decalage = jour ? Math.round((Date.parse(jour) - Date.now()) / 1000) : null; };
// L'horloge qui ne recule jamais (`CLOCK_MONOTONIC`) reste vraie pour la base et le
// serveur : décalée de plusieurs semaines en arrière, elle passerait sous zéro, et
// Node la lit sans signe. Le navigateur, lui, la veut décalée avec le reste : la
// laisser vraie le rendait vingt-cinq fois plus lent (mesuré le 28 décembre 2026,
// faketime 0.9.10 : l'accueil calme en 21 s au lieu de 1 s, le planning ouvert en
// 3 s au lieu de 66 ms ; même serveur, même base), et un lien touché sur l'accueil
// attendait derrière les pages demandées d'avance, au point de ne pas s'ouvrir en
// deux minutes.
const horloge = ({ navigateur = false } = {}) =>
  decalage === null ? {} : { LD_PRELOAD: FAUSSE_HEURE, FAKETIME: String(decalage), FAKETIME_DONT_FAKE_MONOTONIC: navigateur ? "0" : "1" };
const enLigne = (env) => Object.entries(env).map(([k, v]) => `${k}='${v}'`).join(" ");

function relancerLaBase() {
  execFileSync("su", ["postgres", "-c", `${PG.bin}/pg_ctl -D ${PG.donnees} -m fast -w stop`], { stdio: "ignore" });
  execFileSync("su", ["postgres", "-c", `${enLigne(horloge())} ${PG.bin}/pg_ctl -D ${PG.donnees} -o '-p 5432 -c listen_addresses=localhost' -l ${PG.donnees}/log -w start`], { stdio: "ignore" });
}

// Une histoire arrêtée en route (Ctrl+C, une tâche stoppée) ne passe pas par son
// `finally` : la base restait à l'heure de novembre, et la suite jouée ensuite sur
// cette base datait tout ce qu'elle écrit de ce jour-là.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.once(signal, () => {
    if (serveur) serveur.kill("SIGTERM");
    fixerLeJour(null);
    relancerLaBase();
    if (clePosee) rmSync(CLES, { recursive: true, force: true });
    process.exit(130);
  });
}

// La banque de démonstration se lit sans réseau : une clé posée (la page ne montre
// rien sans elle, `cleDeposee`), et une lecture récente (`lireLaBanque` ne relit
// pas dans la demi-heure). Une vraie clé ne s'écrase jamais.
const CLES = path.join(racine, "cles-banque");
let clePosee = false;
if (existsSync(CLES)) throw new Error(`${CLES} existe : l'histoire ne pose pas sa clé de démonstration à côté d'une vraie.`);

// ── L'IA, jointe à l'heure vraie ──
// L'appli vit en novembre : le certificat d'api.openai.com, émis après, lui paraît
// « pas encore valide », et elle a raison de refuser. Elle passe donc par un relais
// local, son proxy (`HTTPS_PROXY`), qui lui présente un certificat daté de janvier
// 2026 signé d'une autorité faite ici pour elle seule, puis rejoint le vrai
// fournisseur depuis ce script, à l'heure vraie, avec la vérification de toujours.
// Aucune autre adresse ne passe. L'adresse du fournisseur, elle, ne change pas :
// l'appli refuse en production qu'on la détourne (`env.ts`), et c'est voulu.
const HOTES_IA = ["api.openai.com", "api.anthropic.com"];
async function relaisIA() {
  const dossier = mkdtempSync(path.join(os.tmpdir(), "atlas-histoire-relais-"));
  const f = (n) => path.join(dossier, n);
  const enJanvier = (args) => execFileSync("faketime", ["-f", "@2026-01-01 00:00:00", "openssl", ...args], { stdio: "ignore" });
  enJanvier(["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", f("ac.key"), "-out", f("ac.pem"), "-days", "730", "-subj", "/CN=Relais de la visite guidee"]);
  writeFileSync(f("hote.ext"), `subjectAltName=${HOTES_IA.map((h) => `DNS:${h}`).join(",")}\nextendedKeyUsage=serverAuth\n`);
  enJanvier(["req", "-newkey", "rsa:2048", "-nodes", "-keyout", f("hote.key"), "-out", f("hote.csr"), "-subj", `/CN=${HOTES_IA[0]}`]);
  enJanvier(["x509", "-req", "-in", f("hote.csr"), "-CA", f("ac.pem"), "-CAkey", f("ac.key"), "-CAcreateserial", "-out", f("hote.pem"), "-days", "730", "-extfile", f("hote.ext")]);
  const tls = https.createServer({ key: readFileSync(f("hote.key")), cert: readFileSync(f("hote.pem")) }, async (req, res) => {
    try {
      const corps = await new Promise((ok) => { const m = []; req.on("data", (d) => m.push(d)); req.on("end", () => ok(Buffer.concat(m))); });
      const entetes = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !["host", "connection", "content-length", "accept-encoding"].includes(k)));
      const r = await fetch(`https://${req.headers.host}${req.url}`, { method: req.method, headers: entetes, body: corps.length ? corps : undefined });
      res.writeHead(r.status, Object.fromEntries([...r.headers].filter(([k]) => !["content-encoding", "content-length", "transfer-encoding", "connection"].includes(k))));
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      console.error("relais de l'IA :", e.cause?.code ?? e.message);
      res.writeHead(502).end();
    }
  });
  const proxy = http.createServer((_, res) => res.writeHead(403).end());
  proxy.on("connect", (req, socket) => {
    if (!HOTES_IA.includes(req.url.replace(/:443$/, ""))) return socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
    socket.write("HTTP/1.1 200 Connection established\r\n\r\n");
    tls.emit("connection", socket);
  });
  await new Promise((ok) => proxy.listen(0, "127.0.0.1", ok));
  // En minuscules aussi : c'est elle que Node lit d'abord, et celle du poste l'emportait.
  const adresse = `http://127.0.0.1:${proxy.address().port}`;
  const env = { HTTPS_PROXY: adresse, https_proxy: adresse, HTTP_PROXY: "", http_proxy: "", NO_PROXY: "localhost,127.0.0.1", no_proxy: "localhost,127.0.0.1", NODE_USE_ENV_PROXY: "1", NODE_EXTRA_CA_CERTS: f("ac.pem") };
  return { env, fermer: () => { proxy.close(); rmSync(dossier, { recursive: true, force: true }); } };
}
const relais = await relaisIA();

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
      ...relais.env,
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
  ({ nav, contexte, page } = await ouvrir({ largeur: 390, hauteur: 664, densite: 3, env: { ...process.env, ...horloge({ navigateur: true }) }, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] }));
  // Ce que la page dit d'elle-même : sans cela, un geste resté sans effet ne laissait
  // dans le journal qu'une attente dépassée.
  page.on("pageerror", (e) => console.log(`erreur de la page : ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") console.log(`console : ${m.text().slice(0, 300)}`); });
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
/** « Voir le dossier », une fois ses dates ouvertes (`ArretDuDossier`) : le lien vers son aperçu. */
const VOIR_LE_DOSSIER = '[data-atlas="dossier-en-cours"] a[href*="/apercu"]';
const QUESTION_A_L_ASSISTANT = "Dans le devis de Mme Costa à Vertou, il y avait une ligne de claustra. Retrouve-la avec son prix.";
// Dans l'aperçu, chaque morceau du PDF est un bouton qui porte sa clé : `totaux`, ou
// `ligne:<identifiant>` (`document-commun.ts`). Le tilleul se vise par son identifiant :
// sa place change avec la dictée lue (le ramassage réuni à la haie, ou sur sa ligne).
const LES_TOTAUX = '[data-atlas="ligne-a-couper"][data-cle="totaux"]';
const laLigne = (id) => `[data-atlas="ligne-a-couper"][data-cle="ligne:${id}"]`;
/** La tuile d'un moyen de paiement, par son moyen (`TuilesDuMoyen`), pas par son mot. */
const TUILE = (moyen) => `[data-atlas="tuile-moyen"][data-moyen="${moyen}"]`;
const aller = async (url, p = page) => { await p.goto(new URL(url, BASE).toString()); await p.waitForLoadState("networkidle"); };
const toucher = async (sel, p = page) => { await p.locator(sel).first().click(); await p.waitForLoadState("networkidle"); await p.waitForTimeout(500); };
/**
 * Un lien qui change de page : le réseau est calme avant que la page neuve soit là,
 * et l'on figeait encore l'ancienne (le planning figé sur l'accueil). On attend son
 * adresse. Pas `toucher` : « Nouveau chantier », un lien lui aussi, ouvre sa fiche
 * sur l'accueil sans changer d'adresse.
 */
const suivre = async (sel, p = page) => {
  const cible = p.locator(sel).first();
  const vers = new URL(await cible.getAttribute("href"), BASE).pathname;
  const demandes = [];
  const noter = (r) => { if (r.url().includes("_rsc")) demandes.push(`${r.headers()["next-router-prefetch"] ? "d'avance " : ""}${new URL(r.url()).pathname}`); };
  p.on("request", noter);
  await p.evaluate(() => {
    window.__gestes = [];
    const dire = (n) => n?.closest?.("a")?.getAttribute("href") ?? n?.tagName ?? String(n);
    for (const t of ["pointerdown", "mousedown", "mouseup", "click"])
      addEventListener(t, (e) => window.__gestes.push(`${t} ${dire(e.target)}${e.target.isConnected ? "" : " (détaché)"}`), { capture: true });
    addEventListener("click", (e) => setTimeout(() => window.__gestes.push(`click empêché : ${e.defaultPrevented}`)), { capture: true });
  });
  const boite = await cible.boundingBox();
  await cible.click();
  try {
    await p.waitForURL((u) => u.pathname === vers, { timeout: 30000 });
  } catch (e) {
    // Un lien qui ne mène nulle part se raconte : le clic reçu, ce qu'il a demandé.
    // Le 28 décembre 2026, aucun appui n'arrivait plus à la page, le lien sous le
    // doigt : un `sms:` resté en suspens (`RETENIR_LE_SAUT_VERS_LA_MESSAGERIE`).
    const etat = await p.evaluate(([x, y]) => ({ gestes: window.__gestes, sous_le_doigt: document.elementFromPoint(x, y)?.outerHTML.slice(0, 120), focus: document.hasFocus() }), [boite.x + boite.width / 2, boite.y + boite.height / 2]);
    if (IMAGES) await p.screenshot({ path: path.join(IMAGES, "echec-du-lien.png"), scale: "css" });
    throw new Error(`${vers} ne s'est pas ouvert : ${JSON.stringify({ boite, ...etat })}, demandes ${JSON.stringify(demandes)}`, { cause: e });
  } finally {
    p.off("request", noter);
  }
  await p.waitForLoadState("networkidle");
  await p.waitForTimeout(500);
};
/** Le 25 sur le planning : le mois voisin, glissé hors de l'écran, porte aussi ses jours. */
const LE_25 = 'button[aria-label^="25 novembre"]:visible';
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

/**
 * Le client choisit sa date, accepte, et signe au doigt. `ecrans` : les noms des
 * écrans à figer en chemin (la date choisie, la signature, l'accord), s'il en faut.
 */
async function leClientAccepte(p, date, ecrans = {}) {
  await p.locator(`label:has(input[name="choixDate"][value*="${date}"])`).first().click();
  // Une date dans ses quatorze jours de rétractation : il demande que les travaux commencent avant.
  const anticipe = p.locator('input[name="demarrageAnticipe"]:visible');
  if (await anticipe.count()) await anticipe.first().check();
  if (ecrans.date) await figer(ecrans.date, { p });
  await toucher('button:has-text("J\'accepte ce devis")', p);
  const toile = p.locator('[data-atlas="signature-devis"] canvas').first();
  await toile.scrollIntoViewIfNeeded();
  const b = await toile.boundingBox();
  await p.mouse.move(b.x + 20, b.y + b.height * 0.6);
  await p.mouse.down();
  for (const [x, y] of [[0.2, 0.3], [0.35, 0.7], [0.5, 0.35], [0.65, 0.65], [0.85, 0.4]]) await p.mouse.move(b.x + b.width * x, b.y + b.height * y, { steps: 6 });
  await p.mouse.up();
  if (ecrans.signe) await figer(ecrans.signe, { p });
  await toucher('[data-atlas="signature-devis"] button:has-text("J\'accepte")', p);
  if (ecrans.fini) await figer(ecrans.fini, { p, attendre: "text=Votre artisan est prévenu" });
}

/**
 * Un essai du devis : sa feuille, ce qu'elle pose, puis sa croix, comme lui : le
 * tiroir « Annuler » se ferme seul et le retrait s'écrit, puis le devis rouvert le
 * relit en base. Rouvert aussitôt, la page neuve écrivait le retrait laissé
 * (`useRetraits`, ses traces) pendant que le script cherchait déjà la croix
 * suivante, que l'écriture faisait partir. Le devis revient tel qu'avant l'essai,
 * et le script le vérifie plutôt que de le supposer.
 */
async function essayer(adresse, { ouvre, feuille, applique, remplir, pose, attendre, retirer, lire = lesTotaux }) {
  await aller(adresse);
  const avant = await stable(lire);
  await page.locator(ouvre).first().scrollIntoViewIfNeeded();
  await toucher(ouvre);
  if (feuille) {
    await figer(feuille, { attendre: applique });
    await toucher(applique);
  }
  if (remplir) await remplir();
  await figer(pose, { attendre });
  // Chaque croix que l'essai a fait paraître. Un retrait qui attend porte sa trace
  // dans le téléphone, du geste à son écriture : sa fin dit que le tiroir s'est fermé.
  for (let k = 0; k < 4 && (await page.locator(retirer).count()); k++) {
    await page.locator(retirer).last().click();
    await page.waitForFunction(() => !Object.keys(localStorage).some((c) => c.startsWith("atlas-retraits|")), null, { timeout: 30000 });
    await page.waitForLoadState("networkidle");
    await aller(adresse);
    await stable(lire);
  }
  const apres = await stable(lire);
  if (apres !== avant) throw new Error(`L'essai « ${pose} » n'est pas défait : ${avant} devenu ${apres}.`);
}
/**
 * Les lignes et les totaux du devis : un essai défait les rend tous deux, pas
 * seulement la somme. Les libellés se lisent dans leurs cases : le texte de la page
 * ne les porte qu'une fois leur hauteur mesurée, et la même page se lisait
 * autrement à une seconde d'écart.
 */
const lesTotaux = () => page.evaluate(() => {
  const t = document.body.innerText;
  // Une description est une case mise en forme (`DescriptionMiseEnForme`), une note une zone de texte.
  const lignes = [...document.querySelectorAll('textarea, [role="textbox"]')].map((c) => (c.value ?? c.textContent).replace(/\s+/g, " "));
  return JSON.stringify({ lignes, totaux: t.slice(t.indexOf("Total HT"), t.indexOf("NOTES")).replace(/\s+/g, " ") });
});
/** Ce que l'écran montre une fois posé : deux lectures pareilles, à une demi-seconde d'écart. */
async function stable(lire) {
  let avant = await lire();
  for (let k = 0; k < 20; k++) {
    await page.waitForTimeout(500);
    const apres = await lire();
    if (apres === avant) return apres;
    avant = apres;
  }
  throw new Error("L'écran ne se pose pas : sa lecture change encore après dix secondes.");
}
/** Tout le texte de l'écran : la facture et sa modification n'ont pas de bornes plus sûres. */
const leTexte = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
/** « 1 026,00 € » se dit « 1 026 € » dans la bulle, comme les autres montants ronds. */
const euros = (texte) => texte.replace(/\s+/g, " ").trim().replace(/,00 €$/, " €").replace(/ €$/, " €");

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
  await page.waitForSelector('[data-atlas="envoyer-la-facture"]', { timeout: 30000 });
  await toucher('[data-atlas="envoyer-la-facture"]');
  const facturee = await chezLeClient(await lienDeLaFacture(costa));
  await facturee.context().close();

  // ── Le samedi 21 novembre ──
  await vivreLe("2026-11-21T09:00:00+01:00");
  await aller("/");
  await figer("01-accueil");
  // L'assistant retrouve une ligne d'un devis ancien : avant le dernier devis repris,
  // qui en ferait un deuxième.
  await toucher('button[aria-label="Ouvrir l\'assistant"]');
  // Mme Costa a deux chantiers (Vertou, et la terrasse de Nantes) : sans la ville,
  // il demandait lequel, sous un guide qui disait « Il la retrouve ».
  await page.fill('input[placeholder="Votre question…"]', QUESTION_A_L_ASSISTANT);
  await figer("01c-assistant-question");
  await toucher('button[aria-label="Envoyer"]');
  await page.waitForFunction(() => /Sources/.test(document.body.innerText), null, { timeout: 120000 });
  const reponse = await page.locator('[data-atlas="bulle-assistant"]').last().innerText();
  // La ligne vaut 495 € hors taxes : une réponse qui dit TTC est fausse.
  if (!/claustra/i.test(reponse) || !/495|165/.test(reponse) || /TTC/i.test(reponse)) throw new Error(`L'assistant n'a pas retrouvé la ligne de claustra et son prix hors taxes : « ${reponse} »`);
  await figer("01d-assistant-reponse");
  await aller("/");
  await suivre('a[href="/clients"]');
  await figer("02-clients");
  await toucher('a:has-text("Costa"), button:has-text("Costa")');
  await figer("02b-client-devis");
  await toucher('[data-atlas="registre"]:has-text("Factures")');
  await figer("02c-client-factures");
  await toucher('button:has-text("Dernier devis")');
  await figer("02d-dernier-devis");
  await toucher('button:has-text("+ 10 %")');
  await figer("02e-dernier-devis-hausse");

  // M. Lefèvre, un nouveau client : sa fiche, puis son chantier dicté.
  await aller("/");
  await toucher('[data-atlas="nouveau-chantier"]');
  await figer("03-nouveau-mr");
  await toucher('[data-atlas="civilite-entreprise"]');
  await figer("04-nouveau-entreprise");
  await toucher('[data-atlas="civilite-public"]');
  await figer("05-nouveau-public");
  await toucher('[data-atlas="civilite-mr"]');
  // La transcription d'essai rend le chantier, pas ses coordonnées : la fiche se tape
  // comme la dictée l'aurait remplie.
  for (const [champ, valeur] of [["Bernard", "Lefèvre"], ["06 12 34 56 78", "06 39 98 12 34"], ["bernard@exemple.fr", "lefevre@example.com"], ["12 rue des Lilas, Nantes", "7 chemin du Verger, 44300 Nantes"]]) {
    await page.fill(`[placeholder="${champ}"]`, valeur);
  }
  await page.keyboard.press("Tab");
  await figer("06-nouveau-rempli");
  await toucher('[data-atlas="anneau-note-vocale"] button');
  await page.waitForSelector('[data-atlas="dictee-envoyer"]');
  await page.waitForTimeout(2500);
  await figer("07-dictee-ecoute");
  await toucher('[data-atlas="dictee-envoyer"]');
  await page.waitForSelector('[data-atlas="question-chiffrage"]', { timeout: 180000 });
  await figer("08-avant-de-chiffrer");
  await page.fill('[data-atlas="question-chiffrage"] input', "25");
  await figer("09-avant-de-chiffrer-rempli");
  await toucher('button:has-text("Continuer")');
  await page.waitForSelector('button[aria-label="Dicter dans le devis"]', { timeout: 180000 });
  await figer("10-devis");
  const lefevre = new URL(page.url()).pathname.split("/")[2];
  const devis = `/chantiers/${lefevre}/devis-complet`;

  // Corriger à la voix : l'écoute. Rien ne part tant qu'il ne l'arrête pas, et la page
  // rouverte l'oublie.
  await toucher('button[aria-label="Dicter dans le devis"]');
  await page.waitForSelector('button[aria-label="Arrêter la dictée"]');
  await page.waitForTimeout(1500);
  await figer("10b-devis-micro");
  await aller(devis);
  await page.locator('[data-atlas="poser-main-doeuvre"]').first().scrollIntoViewIfNeeded();
  await figer("11-devis-totaux");

  // Ses essais, chacun défait avant le suivant.
  await essayer(devis, { ouvre: '[data-atlas="poser-prix-accorde"]', feuille: "11-remise-feuille", applique: 'button:has-text("Appliquer la remise")', pose: "11-remise-pose", retirer: 'button[aria-label="Retirer la remise"]' });
  await essayer(devis, { ouvre: '[data-atlas="poser-main-doeuvre"]', feuille: "11-main-doeuvre-feuille", applique: 'button:has-text("Ajouter la main")', pose: "11-main-doeuvre-pose", retirer: 'button[aria-label="Retirer « Main d’œuvre »"]' });
  await essayer(devis, { ouvre: '[data-atlas="ajouter-acompte"]', feuille: "11-acompte-feuille", applique: 'button:has-text("Ajouter l’acompte")', pose: "11-acompte-pose", retirer: 'button[aria-label^="Retirer l\'acompte"]' });
  await essayer(devis, { ouvre: 'button:has-text("+ Ajouter une TVA")', feuille: "11-tva-feuille", applique: 'button:has-text("Ajouter la TVA")', pose: "11-tva-pose", retirer: 'button[aria-label^="Retirer la TVA à"]' });
  await essayer(devis, { ouvre: 'button:has-text("+ Ajouter une ligne")', pose: "11-ligne-pose", retirer: 'button[aria-label^="Retirer la ligne"]' });

  // L'aperçu : une nouvelle page avant le tilleul, un espace avant les totaux, puis
  // tout remis : le devis part sans ses coupures.
  await aller(devis);
  tilleul = sql(`SELECT id FROM lignes_prix WHERE chantier_id = '${lefevre}' AND libelle ILIKE '%tilleul%' ORDER BY ordre LIMIT 1`);
  if (!tilleul) throw new Error("Le devis de M. Lefèvre n'a pas de ligne pour le tilleul.");
  await toucher('[data-atlas="apercu-pdf"]');
  await figer("12-apercu-pdf", { attendre: '[data-atlas="page-pdf"]' });
  await toucher(laLigne(tilleul));
  await figer("12b-apercu-ligne", { attendre: '[data-atlas="nouvelle-page-ici"]' });
  await toucher('[data-atlas="nouvelle-page-ici"]');
  await figer("12c-apercu-nouvelle-page", { attendre: '[data-atlas="saut-de-page"]' });
  await toucher(LES_TOTAUX);
  await figer("12d-apercu-ligne-2", { attendre: '[data-atlas="un-espace-ici"]' });
  await toucher('[data-atlas="un-espace-ici"]');
  await figer("12e-apercu-espace", { attendre: '[data-atlas="espace-pose"]' });
  await toucher('[data-atlas="tout-remettre"]');
  await page.waitForFunction(() => !document.querySelector('[data-atlas="saut-de-page"], [data-atlas="espace-pose"]'));

  // Deux dates, le lundi 23 et le mercredi 25, et le devis part.
  await envoyerLeDevis(lefevre, "06 39 98 12 34", ["23 novembre"]);
  await figer("13-choisir-date");
  await toucher(LE_25);
  await figer("14-date-choisie");
  await toucher('button:has-text("Envoyer le devis")');
  await aller("/");
  await figer("15-devis-envoye");

  // Chez M. Lefèvre : il choisit le 25, accepte et signe.
  const client = await chezLeClient(await lienDuDevis(lefevre));
  await figer("16-client-devis", { p: client });
  await leClientAccepte(client, "2026-11-25", { date: "17-client-date", signe: "18-client-signe", fini: "19-client-accepte" });
  await client.context().close();

  // Chez lui : prévenu, puis le planning du 25, son équipe, sa fiche.
  await aller("/");
  await figer("19b-accueil-accepte");
  await suivre('nav a[href="/planning"]');
  await figer("20-planning");
  // Les gestes et les cadrages des scripts d'origine (`claude/focused-gates-9m90x9`,
  // `s6.mjs`) : la visite pointe ces endroits-là de l'écran.
  await toucher(LE_25);
  await page.locator('[data-atlas="carte-jour"]').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -60));
  await figer("21-planning-jour");
  await toucher('[data-atlas="equipe"]');
  await figer("22-planning-choisir");
  for (const demi of [0, 1]) {
    if (demi) await toucher('[data-atlas="equipe"][data-vide="1"]');
    for (const qui of ["Paul", "Kévin"]) await toucher(`[data-atlas="choisir"] button:has-text("${qui}")`);
    // « Valider » depuis sa planche A du 7 décembre 2026 : son repère, pas son mot.
    await toucher('[data-atlas="choisir"] button[data-fini]');
  }
  await figer("23-planning-salaries");
  await page.locator('[data-atlas="feuille"]').first().scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 180));
  await figer("24-planning-fiche");
  await toucher('[data-atlas="ouvrir-fiche-de-securite"]');
  await page.locator('[data-atlas="remplir-la-fiche"]').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 160));
  await figer("24b-fiche-securite");
  await aller(await page.locator('[data-atlas="remplir-la-fiche"]').getAttribute("href"));
  await figer("24c-fiche-decret");
  await aller("/planning");
  await toucher(LE_25);
  await toucher('[data-atlas="ouvrir-travaux"]');
  await page.locator('[data-atlas="travaux-a-faire"]').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  await figer("24d-travaux");
  // Il la remplit dans la journée, par la fonction d'enregistrement de son écran ;
  // quittée d'abord, la page ouverte ne réécrit pas par-dessus.
  await aller("/");
  donnees("remplir-la-fiche");

  // ── Le mercredi 25 novembre, 7 h 40, avant le départ : le croquis, puis les signatures ──
  await vivreLe("2026-11-25T07:40:00+01:00");
  const fiche = `/planning/fiche-de-securite/${lefevre}`;
  await aller(fiche);
  await figer("24e-fiche-croquis", { attendre: '[data-atlas="apercu-du-croquis"]' });
  await toucher('[data-atlas="modifier-le-croquis"]');
  await figer("24f-croquis-editeur", { attendre: '[data-atlas="editeur-du-croquis"]' });
  await aller("/");
  donnees("signer");
  await aller(fiche);
  await figer("24g-fiche-signee", { attendre: '[data-atlas="fiche-signee"]' });
  await toucher('[data-atlas="ouvrir-le-pdf-de-la-fiche"]');
  await figer("24h-fiche-pdf", { attendre: '[data-atlas="page-pdf"]' });

  // ── Le 25 au soir : l'équipe coche ce qui est fait, et le retour du jour part ──
  await vivreLe("2026-11-25T17:30:00+01:00");
  await aller("/planning");
  await toucher(LE_25);
  await toucher('[data-atlas="ouvrir-travaux"]');
  for (const tache of await page.locator('[data-atlas="tache-du-retour"]').all()) await tache.click();
  await page.fill('[data-atlas="a-signaler"]', "Le client garde le bois du tilleul, pour sa cheminée.");
  await toucher('[data-atlas="envoyer-le-retour"]');
  await page.waitForSelector('[data-atlas="retour-envoye"]', { timeout: 30000 });

  // ── Le jeudi 26 novembre : le chantier est passé, sa facture part ──
  await vivreLe("2026-11-26T08:30:00+01:00");
  await aller("/");
  await suivre('nav a[href="/termines"]');
  await figer("25-termines");
  await suivre('[data-atlas="onglet-retours"]');
  await figer("25b-retours");
  await toucher('[data-atlas="carte-de-retour"]');
  await figer("25c-retour");
  await aller("/termines");
  await suivre('[data-atlas="ligne-terminee"]:has-text("Lef")');
  const facture = `/chantiers/${lefevre}/facture`;
  if (new URL(page.url()).pathname !== facture) throw new Error(`Le chantier de Terminés ouvre ${page.url()}, pas sa facture.`);
  await toucher('button:has-text("Créer la facture")');
  await page.waitForSelector('[data-atlas="envoyer-la-facture"]', { timeout: 30000 });
  await figer("27-facture");

  // Ses essais, chacun défait avant le suivant : le PDF, « Facture acquittée »,
  // puis « Modifier la facture » et ce qui s'y pose.
  await toucher('[data-atlas="voir-facture"]');
  await figer("27-facture-pdf", { attendre: '[data-atlas="page-pdf"]' });
  // Acquittée : son moyen se touche, il ne se suppose pas (sa réponse du 20 décembre 2026).
  await essayer(facture, { ouvre: '[data-atlas="facture-acquittee"]', feuille: "27-facture-acquittee-moyen", applique: TUILE("cheque"), pose: "27-facture-acquittee", attendre: '[data-atlas="facture-acquittee"][aria-checked="true"]', remplir: () => page.locator('[data-atlas="reglements-recus"]').scrollIntoViewIfNeeded(), retirer: '[data-atlas="facture-acquittee"][aria-checked="true"]', lire: leTexte });
  await aller(facture);
  // Un bouton qui pousse son adresse : rien d'autre ne dit que la page neuve est là.
  const modifier = `${facture}/travaux-supplementaires`;
  await toucher('[data-atlas="ajouter-travaux-supplementaires"]');
  await page.waitForURL((u) => u.pathname === modifier, { timeout: 30000 });
  await page.waitForLoadState("networkidle");
  await figer("27-travaux-en-plus");
  // Chaque champ s'écrit au serveur, à la suite des autres (`aLaSuite`) : la page se
  // rouvre une fois TOUTES arrivées, et montre ce qui est gardé. Rouverte à la première
  // réponse, celle de la ligne née, elle coupait le prix en route (vu le 28 décembre
  // 2026 : le dessouchage à 0 €, et le guide qui annonçait le total d'avant).
  // Suivies dès le geste, sur la page rouverte (`aller` attend son calme) : celles
  // d'une page quittée ne sont plus les siennes.
  const enregistrer = async (geste) => { const ecritures = ecrituresDeLEcran(page, modifier); await geste(); await ecritures.auCalme(); await aller(modifier); };
  /** Ce que l'écran montre après le geste a changé : sinon, le geste ne s'est pas gardé. */
  const change = async (marque, geste, quoi) => {
    const avant = await page.locator(marque).innerText();
    await geste();
    const apres = await page.locator(marque).innerText();
    if (apres === avant) throw new Error(`${quoi} ne s'est pas gardé : ${marque} reste à ${avant.trim()}.`);
    return euros(apres);
  };
  let totalAvecLeDessouchage = null;
  await essayer(modifier, {
    ouvre: '[data-atlas="ajouter-ligne-supplement"]', pose: "27-travail-ajoute", attendre: '[data-atlas="retirer-supplement"]', retirer: '[data-atlas="retirer-supplement"]', lire: leTexte,
    remplir: async () => {
      // La case du devis, mise en forme comprise, depuis le 9 décembre 2026 : plus une zone de texte.
      await page.getByLabel("Description du travail supplémentaire 1", { exact: true }).fill("Dessouchage d'une souche de thuya");
      totalAvecLeDessouchage = await change('[data-atlas="total-ttc"]', () => enregistrer(async () => { await page.fill('input[aria-label="Prix unitaire du travail supplémentaire 1"]', "85"); await page.keyboard.press("Tab"); }), "Le prix du dessouchage");
    },
  });
  await essayer(modifier, { ouvre: '[data-atlas="poser-main-doeuvre"]', feuille: "27-main-doeuvre-feuille", applique: 'button:has-text("Ajouter la main")', pose: "27-main-doeuvre-pose", attendre: '[data-atlas="retirer-main-doeuvre"]', retirer: '[data-atlas="retirer-main-doeuvre"], [data-atlas="retirer-supplement"]', lire: leTexte });
  await essayer(modifier, { ouvre: '[data-atlas="ajouter-tva-supplement"]', feuille: "27-tva-feuille", applique: 'button:has-text("Ajouter la TVA")', pose: "27-tva-pose", retirer: '[data-atlas="retirer-supplement"]', lire: leTexte });
  let resteApresLAcompte = null;
  await essayer(modifier, {
    // Son moyen se touche dans sa feuille (sa règle du 22 décembre 2026) : il naît par virement.
    ouvre: '[data-atlas="poser-reglement"]', feuille: "27-reglement-feuille", applique: TUILE("virement"),
    pose: "27-reglement-recu", attendre: '[data-atlas="retirer-reglement"]', retirer: '[data-atlas="retirer-reglement"]', lire: leTexte,
    remplir: async () => {
      await page.locator('[data-atlas="retirer-reglement"]').waitFor({ timeout: 30000 });
      await aller(modifier);
      await enregistrer(() => page.fill('[data-atlas="date-reglement"]', "2026-11-23"));
      resteApresLAcompte = await change('[data-atlas="net-a-payer"]', () => enregistrer(async () => { await page.fill('[data-atlas="montant-reglement"]', "300"); await page.keyboard.press("Tab"); }), "Le montant de l'acompte");
    },
  });

  // Elle part, et M. Lefèvre la reçoit.
  await aller(facture);
  await page.locator('[data-atlas="envoyer-la-facture"]').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  await figer("28-facture-envoi");
  await toucher('[data-atlas="envoyer-la-facture"]');
  const partie = () => sql(`SELECT count(*) FROM envois_factures e JOIN factures f ON f.id = e.facture_id WHERE f.chantier_id = '${lefevre}'`) !== "0";
  for (let k = 0; k < 30 && !partie(); k++) await page.waitForTimeout(1000);
  if (!partie()) throw new Error("La facture de M. Lefèvre n'est pas partie.");
  await figer("29-facture-envoyee");
  const clientFacture = await chezLeClient(await lienDeLaFacture(lefevre));
  await figer("30-client-facture", { p: clientFacture });
  await toucher('button:has-text("J\'ai bien reçu")', clientFacture);
  await figer("31-client-facture-recue", { p: clientFacture });
  await clientFacture.context().close();

  // ── Le vendredi 27 novembre : son virement, sa TVA, son comptable, ses réglages ──
  // La clé de la banque de démonstration : sans elle, la page de la banque ne montre rien.
  clePosee = true;
  mkdirSync(CLES);
  execFileSync("openssl", ["genrsa", "-out", path.join(CLES, "00000000-0000-4000-8000-000000000000.pem"), "2048"], { stdio: "ignore" });
  await vivreLe("2026-11-27T09:00:00+01:00");
  donnees("banque");
  await aller("/");
  // Les nouvelles d'avant se rangent, une à une, jusqu'au virement.
  for (let k = 0; k < 8 && !(await page.locator('[data-atlas="carte-virement"]').first().isVisible()); k++) await toucher('[data-atlas="j-ai-vu"]');
  await figer("32-accueil-virement", { attendre: '[data-atlas="carte-virement"]' });
  await toucher('[data-atlas="carte-virement"] button:has-text("Oui")');
  await figer("33-accueil-virement-oui");
  await suivre('nav a[href="/termines"]');
  await figer("33b-termines");
  await suivre('[data-atlas="carte-tva"]');
  await figer("34-tva");
  const unAchat = async ({ ou, date, nature, total }) => {
    await page.getByPlaceholder("Station, magasin…").fill(ou);
    await page.locator('input[type="date"]').first().fill(date);
    await toucher(`[data-atlas="nature-achat"] button:has-text("${nature}")`);
    if (nature === "Carburant") await toucher('[data-atlas="vehicule-achat"] button:has-text("Utilitaire")');
    await page.getByPlaceholder("0,00 €").fill(total);
    await page.getByPlaceholder("0,00 €").blur();
    // Payés par carte, comme le relevé de sa banque le dit (`donnees.ts banque`) : rien
    // n'est choisi d'avance, et sans le moyen rien ne s'ajoute (sa règle du 22 décembre 2026).
    await toucher('[data-atlas="moyen-achat"] [data-moyen="carte"]');
    await page.waitForLoadState("networkidle");
  };
  await toucher('button:has-text("Écrire à la main")');
  await unAchat({ ou: "Pépinière des Saules", date: "2026-11-04", nature: "Matériel", total: "186" });
  await figer("35-tva-a-la-main");
  await toucher('[data-atlas="ajouter-aux-achats"]');
  await figer("36-tva-achat-ajoute");
  const dossierDuTicket = mkdtempSync(path.join(os.tmpdir(), "atlas-histoire-ticket-"));
  const ticket = path.join(dossierDuTicket, "ticket-carburant.jpg");
  execFileSync("python3", ["-I", path.join(ici, "ticket.py"), ticket]);
  // « Scanner un ticket » propose le scan automatique ou « Photo ou fichier » (ses choix
  // du 21 décembre 2026) ; le téléphone regarde ensuite la photo : gardée, ses coins à
  // poser, ou floue. Chaque feuille se passe par son geste, jusqu'à la lecture.
  await toucher('[data-atlas="gestes-deductible"] button:has-text("Scanner un ticket")');
  const lu = page.getByPlaceholder("Station, magasin…");
  try {
    const [choix] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="photo-ou-fichier"]').click()]);
    await choix.setFiles(ticket);
    const suite = page.locator('[data-atlas="continuer-le-ticket"], [data-atlas="garder-ce-ticket"], [data-atlas="garder-quand-meme"]');
    for (let k = 0; k < 3; k++) {
      await lu.or(suite).first().waitFor({ timeout: 30000 });
      if (await lu.isVisible()) break;
      await suite.first().click();
    }
    await lu.waitFor({ timeout: 120000 });
  } finally {
    rmSync(dossierDuTicket, { recursive: true, force: true });
  }
  await page.waitForLoadState("networkidle");
  await unAchat({ ou: "Station du Rond-Point", date: "2026-11-17", nature: "Carburant", total: "72,40" });
  await figer("37-tva-ticket-lu");
  await toucher('[data-atlas="ajouter-aux-achats"]');
  await page.evaluate(() => window.scrollTo(0, 0));
  await figer("38-tva-ticket-ajoute");
  await suivre('[data-atlas="montant-collectee-ouvrir"]');
  await figer("39-tva-collectee");
  await aller("/termines/tva");
  await suivre('[data-atlas="montant-deductible-ouvrir"]');
  await figer("40-tva-deductible");
  await aller("/reglages/banque");
  await figer("45-ma-banque");

  // Pour son comptable : le check up, une ligne justifiée d'un geste, puis le dossier arrêté.
  await aller("/termines/comptable");
  await figer("41-comptable", { attendre: '[data-atlas="ligne-a-regarder"]' });
  await toucher('[data-atlas="check-up"]');
  await figer("42-checkup");
  const aRegarder = (qui) => `[data-atlas="ligne-a-regarder"]:has-text("${qui}")`;
  await toucher(`${aRegarder("Quincaillerie")} [data-atlas="ticket-perdu"]`);
  await toucher('[data-atlas="valider-ticket-perdu"]');
  await toucher(`${aRegarder("Mutuelle")} [data-atlas="autre-chose"]`);
  await toucher('[data-atlas="choix-motif"]:has-text("Un fournisseur")');
  await toucher(`${aRegarder("Remise")} [data-atlas="autre-chose"]`);
  await toucher('[data-atlas="choix-motif"]');
  await aller("/termines/comptable");
  await figer("43-comptable-justifie");
  await suivre('[data-atlas="periode"]');
  await figer("44-releve-du-mois");
  await aller("/termines/comptable");
  // « Arrêter mon dossier » ouvre ses dates, puis « Voir le dossier » ses trois fichiers
  // (sa planche du 1er décembre 2026) : c'est là qu'il l'arrête et le range.
  await toucher('[data-atlas="arreter-mon-dossier"]');
  await figer("46-arreter", { attendre: VOIR_LE_DOSSIER });
  await suivre(VOIR_LE_DOSSIER);
  await page.locator('[data-atlas="arreter-et-ranger"]').scrollIntoViewIfNeeded();
  await figer("46b-apercu");
  await toucher('[data-atlas="arreter-et-ranger"]');
  await figer("47-dossier-range", { attendre: '[data-atlas="ouvrir-dossier"]' });
  await toucher('[data-atlas="ouvrir-dossier"]');
  await figer("49-dossier-pdf", { attendre: '[data-atlas="page-pdf"]' });

  // Ses réglages : ses fournisseurs et ses véhicules, entrés ce jour-là ; la banque,
  // lue de nouveau (`lireLaBanque` relirait chez le prestataire après une demi-heure).
  donnees("fournisseurs");
  donnees("vehicules");
  sql("UPDATE liaisons_bancaires SET lu_le = now()");
  await aller("/");
  await suivre('nav a[href="/reglages"]');
  await figer("50-reglages");
  await suivre('[data-atlas="porte-idee"]');
  await figer("r-idee");
  await toucher('button:has-text("J\'écris")');
  await page.locator("textarea").first().fill("Pouvoir envoyer le devis par WhatsApp.");
  await figer("r-idee-ecrite");
  await aller("/reglages/fournisseurs");
  const pepiniere = '[data-atlas="societe"]:has-text("Pépinière des Saules")';
  await figer("r-fournisseurs", { attendre: pepiniere });
  await toucher(pepiniere);
  await figer("r-fournisseurs-fiche", { attendre: '[data-atlas="fiche-societe"]' });
  await toucher('[data-atlas="augmenter-les-prix"]');
  const hausse = page.locator('[data-atlas="feuille-hausse"]');
  await hausse.getByRole("button", { name: "10 %", exact: true }).click();
  await hausse.getByText("Augmenter les 4 prix de 10 %").waitFor();
  await figer("r-fournisseurs-hausse");
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await hausse.waitFor({ state: "detached" });
  await aller("/reglages/vehicules");
  await figer("r-vehicules");
  for (const h of await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="/reglages/vehicules/"]')].map((a) => a.getAttribute("href")))])) {
    await aller(h);
    await figer(nomDeLaPorte(h));
    if (await page.getByText("Camion benne").count()) camion = nomDeLaPorte(h);
  }
  await aller("/");
  for (let k = 0; k < 8 && (await page.locator('[data-atlas="j-ai-vu"]').count()); k++) await toucher('[data-atlas="j-ai-vu"]');
  await aller("/");
  await figer("v-accueil-rappels", { attendre: '[data-atlas="rappel-vehicule"]' });

  // Les Réglages, libres : chaque porte de chaque rubrique ouvre son écran (le guide,
  // `ecranDe`). Celles d'aujourd'hui, et non une liste écrite ici : une rubrique neuve
  // (« Mes comptes ») y entre d'elle-même.
  const aOuvrir = ["/reglages"];
  for (let tour = 0; tour < 4 && aOuvrir.length; tour++) {
    const suivants = [];
    for (const depuis of aOuvrir.splice(0)) {
      await aller(depuis);
      const portes = await page.evaluate(() => [...new Set([...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")))]);
      for (const h of portes) {
        const nom = nomDeLaPorte(h);
        if (!nom || ecrans.some((e) => e.nom === nom)) continue;
        await aller(h);
        await figer(nom, { attendre: h.startsWith("/documents/pdf") ? '[data-atlas="page-pdf"]' : undefined });
        if (h.startsWith("/reglages/")) suivants.push(h);
      }
    }
    aOuvrir.push(...suivants);
  }
  return { totalAvecLeDessouchage, resteApresLAcompte };
}

/** L'écran qu'ouvre une porte des Réglages dans la visite : la règle de son guide (`ecranDe`). */
const AUTRES_PORTES = { "/catalogue": "r-catalogue", "/documents/pdf?fichier=%2Fapi%2Ffactures%2Fexemple%2Fpdf&de=Exemple&titre=La+facture": "r-exemple-facture" };
const nomDeLaPorte = (h) => AUTRES_PORTES[h] ?? (/^\/reglages\/[a-z0-9/-]+$/.test(h) ? "r-" + h.replace(/^\/reglages\//, "").replace(/\//g, "-") : null);
let camion = null;
let tilleul = null;

let montants = null;
try {
  montants = await histoire();
} catch (e) {
  if (!(e instanceof Fin)) throw e;
} finally {
  if (nav) await nav.close();
  await arreterLAppli();
  fixerLeJour(null);
  relancerLaBase();
  relais.fermer();
  if (clePosee) rmSync(CLES, { recursive: true, force: true });
}
if (!sansPoser && !jusqua) {
  let s = readFileSync(VISITE, "utf8");
  // Toute l'histoire est refigée : les écrans d'avant qu'elle n'a pas refigés ne sont
  // plus dans l'appli, et les feuilles des passages d'avant ne valent plus pour rien.
  const noms = new Set(ecrans.map((e) => e.nom));
  const partis = [];
  s = s
    .split("\n")
    .filter((l) => { const m = l.match(/^<div class="visite-ecran" data-ecran="([^"]+)"/); if (m && !noms.has(m[1])) partis.push(m[1]); return !m || noms.has(m[1]); })
    .join("\n")
    .replace(/<style data-visite="(?:neufs|fournisseurs)">[\s\S]*?<\/style>/g, "");
  s = await poserLesStyles(s, ecrans, "histoire");
  s = poserLesEcrans(s, ecrans, "histoire");

  const etapes = lireLesEtapes(s);
  const C = etapes.C;
  for (const e of [...C.etapes, ...Object.values(C.essais).flat()]) { delete e.neuf; delete e.fournisseurs; }
  delete C.ecransNeufs;
  // Les véhicules naissent à chaque histoire, avec un nouvel identifiant.
  C.etapes.find((e) => e.etat.startsWith("r-vehicules-")).etat = camion;
  // « Travaux en plus » est devenu « Modifier la facture » (sa réponse du 17 décembre 2026).
  const laFacture = C.etapes.find((e) => e.etat === "27-facture");
  laFacture.dit = laFacture.dit.replace("Travaux en plus", "Modifier la facture");
  const essai = (pose) => C.essais.facture.find((x) => x.pose === pose);
  Object.assign(essai("27-facture-acquittee"), { feuille: "27-facture-acquittee-moyen", applique: TUILE("cheque"), geste: "Touchez Chèque.", fait: "Payée sur place ? Son moyen, et elle part acquittée." });
  Object.assign(essai("27-travaux-en-plus"), { titre: "Modifier la facture", fait: "Un travail en plus, une ligne retirée, ce qu'il a déjà réglé. Touchez un bouton." });
  essai("27-travail-ajoute").fait = `Le dessouchage, ajouté sur place : le total passe à ${montants.totalAvecLeDessouchage}.`;
  Object.assign(essai("27-reglement-recu"), { feuille: "27-reglement-feuille", applique: TUILE("virement"), geste: "Touchez Virement.", fait: `300 € d'acompte par virement : il reste ${montants.resteApresLAcompte} à payer.` });
  // Le dossier s'arrête depuis son aperçu : une étape de plus, entre ses dates et son rangement.
  const arret = C.etapes.findIndex((e) => e.etat === "46-arreter");
  Object.assign(C.etapes[arret], { cible: VOIR_LE_DOSSIER, geste: "Touchez Voir le dossier." });
  if (C.etapes[arret + 1].etat !== "46b-apercu") {
    C.etapes.splice(arret + 1, 0, { etat: "46b-apercu", titre: "Avant de le ranger", dit: "Le PDF, l'Excel et le FEC, tels qu'ils partiront.", cible: '[data-atlas="arreter-et-ranger"]', geste: "Touchez Arrêter et ranger." });
  }
  // M. Lefèvre est un particulier : la fiche ne lui part pas, Cause la garde (l'écran le dit).
  Object.assign(C.etapes.find((e) => e.etat === "24g-fiche-signee"), { dit: "Par vous et par l'équipe. Un particulier n'a pas à la recevoir : Cause la garde deux ans.", voir: '[data-atlas="fiche-signee"]' });
  Object.assign(C.etapes.find((e) => e.etat === "24h-fiche-pdf"), { titre: "La fiche, en PDF", dit: "Son croquis et les signatures, gardés avec le chantier." });
  C.etapes.find((e) => e.etat === "01c-assistant-question").dit = `« ${QUESTION_A_L_ASSISTANT} »`;
  Object.assign(C.etapes.find((e) => e.etat === "12-apercu-pdf"), { cible: laLigne(tilleul) });
  Object.assign(C.etapes.find((e) => e.etat === "12c-apercu-nouvelle-page"), { cible: LES_TOTAUX, geste: "Touchez les totaux." });
  C.etapes.find((e) => e.etat === "12d-apercu-ligne-2").dit = "Pour aérer avant les totaux.";
  // La carte du haut est la réponse de Mme Costa, du 10 novembre : le devis parti est la ligne de M. Lefèvre.
  C.etapes.find((e) => e.etat === "15-devis-envoye").regard = '[data-atlas="etat-chantier"]:has-text("Devis envoyé")';
  const manquants = [...new Set([
    ...C.etapes.map((e) => e.etat),
    ...Object.values(C.essais).flat().flatMap((x) => [x.pose, x.feuille, x.depuis].filter(Boolean)),
    ...Object.values(C.portes),
  ])].filter((n) => !noms.has(n));
  if (manquants.length) throw new Error(`La visite nomme des écrans que l'histoire n'a pas figés : ${manquants.join(", ")}.`);
  s = etapes.ecrire(C);
  writeFileSync(VISITE, s);
  console.log(`écrans partis : ${partis.join(", ") || "aucun"}`);
}
console.log(`${ecrans.length} écrans figés`);
