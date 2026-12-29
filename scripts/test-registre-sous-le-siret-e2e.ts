// LA FICHE DU REGISTRE SOUS LE SIRET D'UN CLIENT — PAR SON PARCOURS À LUI.
//
// ═══════════════════════════════════════════════════════════════════════════
// Sa question du 28 décembre 2026 : *« Quand je tape le siret de l'entreprise
// ça serait bien qu'il remplisse automatiquement les infos qu'il connaît c'est
// possible ? Et pour public aussi non ? »*. Puis son choix sur la planche
// (`appli/soignee/siret-remplit-la-fiche-client.html`) : *« La A. Et oui »*.
//
//   · au quatorzième chiffre TAPÉ, la fiche du registre s'affiche sous la case,
//     et rien ne s'écrit sans « Reprendre ces informations » ;
//   · le geste prend le nom, l'adresse et le n° TVA confirmé ; un n° TVA déjà
//     tapé reste, l'adresse du chantier déjà tapée aussi (le registre va au
//     client) ;
//   · une mairie tapée sous Entreprise passe sur Public ; une entreprise tapée
//     sous Public ne reçoit pas de n° TVA, ni à l'écran ni sur sa fiche ;
//   · « Ses coordonnées » fait de même, et l'enregistrement le garde ;
//   · un SIRET posé par Cause (sa fiche reconnue) ne fait rien apparaître ;
//   · la case SIRET montre ses quatorze chiffres et leurs espaces, entiers,
//     sur l'écran de création comme dans la feuille de l'accueil.
//
// **Le registre est simulé au navigateur** (`page.route`), comme la Base
// Adresse Nationale dans `test-adresse-suggestions-e2e.ts` : la suite éprouve
// l'écran, pas un service public. La route elle-même est jouée pour de vrai
// sur ce qu'elle garde (personne sans compte, un SIRET mal formé), et le
// chemin serveur entier contre de faux registres dans
// `test-reprise-du-registre.ts`.
// ═══════════════════════════════════════════════════════════════════════════

import { mkdirSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import type { Page, Route } from "playwright";
import { Pool } from "pg";
import { lancerNavigateur } from "./e2e-browser";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";

const BASE = ADRESSE;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const DOSSIER_CAPTURES = process.env.ATLAS_CAPTURES ?? null;

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function capturer(page: Page, nom: string) {
  if (!DOSSIER_CAPTURES) return;
  mkdirSync(DOSSIER_CAPTURES, { recursive: true });
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(DOSSIER_CAPTURES, `${nom}.png`) });
}

const NOM_CASE = 'input[placeholder="Bernard"]';
const CASE_SIRET = 'input[aria-label="SIRET"]';
const CASE_TVA = 'input[aria-label="N° TVA intracommunautaire"]';
const CASE_CODE = 'input[aria-label="Code service"]';
const ADRESSE_CHANTIER = '[aria-label="Adresse du chantier"]';
const ADRESSE_CLIENT = '[aria-label="Adresse du client"]';
const FICHE = '[data-atlas="siret-au-registre"]';
const REPRENDRE = '[data-atlas="reprendre-le-registre"]';
const REPRIS = '[data-atlas="repris-du-registre"]';

// Les réponses de la route, données inventées (celles de la planche).
// Inventés, mais avec leurs clés de contrôle justes (`siretBienForme`) : un
// SIRET qui ne peut pas exister ne fait rien demander au registre.
const SIRET_SARL = "812 345 684 00011";
const SIRET_MAIRIE = "214 409 880 00017";
// Un nom unique par passage : la base n'est pas vidée entre deux, et un
// homonyme laissé par le précédent empêcherait la reconnaissance éprouvée plus bas.
const NOM_SARL = `LEROY ET FILS ${Date.now()}`;
const LEROY = { nom: NOM_SARL, adresse: "4 Rue des Tanneurs 44000 Nantes", forme: "SARL", administration: false, numeroTva: "FR43812345684" };
const VALCOURT = { nom: "COMMUNE DE VALCOURT", adresse: "1 Place de la Mairie 44190 Valcourt", forme: null, administration: true, numeroTva: null };

async function main() {
  console.log("=== La fiche du registre sous le SIRET d'un client ===\n");
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 900 } });
  const page = await contexte.newPage();

  await cas("la route ne répond rien à qui n'a pas de compte", async () => {
    const r = await contexte.request.get(`${BASE}/api/clients/registre?siret=81234568400011`, { maxRedirects: 0 });
    assert.notEqual(r.status(), 200, "la route a répondu sans compte");
    assert.doesNotMatch(await r.text(), /"fiche"/, "la route a rendu une fiche sans compte");
  });

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  await cas("la vraie route, connecté : un SIRET mal formé ne demande rien au registre", async () => {
    const r = await contexte.request.get(`${BASE}/api/clients/registre?siret=12345`);
    assert.equal(r.status(), 200);
    assert.deepEqual(await r.json(), { fiche: null });
  });

  // ── Le registre simulé : ce que la route rendrait ──────────────────────────
  const demandes: string[] = [];
  let reponses: Record<string, unknown> = {};
  await page.route("**/api/clients/registre**", async (route: Route) => {
    const siret = new URL(route.request().url()).searchParams.get("siret") ?? "";
    demandes.push(siret);
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ fiche: reponses[siret] ?? null }) });
  });
  reponses = { "81234568400011": LEROY, "21440988000017": VALCOURT };

  const ouvrir = async () => {
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.locator(NOM_CASE).waitFor({ state: "visible", timeout: 15_000 });
  };
  const pastille = (cle: string) => page.locator(`[data-atlas="civilite-${cle}"]`);
  // Chiffre par chiffre, comme son pouce : la fiche part au quatorzième.
  const taperLeSiret = (siret: string) => page.locator(CASE_SIRET).pressSequentially(siret, { delay: 15 });

  // ── Entreprise ─────────────────────────────────────────────────────────────
  const NOM_TAPE = `sarl leroy ${Date.now()}`;
  await ouvrir();
  await pastille("entreprise").click();
  await page.fill(NOM_CASE, NOM_TAPE);

  await cas("au quatorzième chiffre tapé, la fiche du registre s'affiche, et rien ne s'écrit", async () => {
    await taperLeSiret(SIRET_SARL);
    await page.locator(FICHE).waitFor({ state: "visible", timeout: 10_000 });
    const dit = await page.locator(FICHE).innerText();
    assert.match(dit, /Au registre des entreprises/);
    assert.ok(dit.includes(NOM_SARL), dit);
    assert.match(dit, /4 Rue des Tanneurs 44000 Nantes/);
    assert.match(dit, /SARL, TVA FR43812345684/);
    assert.deepEqual(demandes, ["81234568400011"], `demandes au registre : ${JSON.stringify(demandes)}`);
    assert.equal(await page.inputValue(NOM_CASE), NOM_TAPE, "le nom a changé sans son geste");
    assert.equal(await page.inputValue(CASE_TVA), "FR", "le n° TVA a été posé sans son geste");
    await capturer(page, "registre-01-fiche");
  });

  await cas("la case SIRET montre ses quatorze chiffres et leurs espaces, entiers", async () => {
    const coupe = await page.locator(CASE_SIRET).evaluate((c: HTMLInputElement) => c.scrollWidth > c.clientWidth);
    assert.equal(coupe, false, "la case SIRET coupe son dernier chiffre");
  });

  await cas("« Reprendre » pose le nom, l'adresse et le n° TVA, et le dit", async () => {
    await page.locator(REPRENDRE).click();
    await page.locator(REPRIS).waitFor({ state: "visible", timeout: 5_000 });
    assert.equal(await page.locator(REPRIS).innerText(), "Nom, adresse et n° TVA repris du registre.");
    assert.equal(await page.inputValue(NOM_CASE), NOM_SARL);
    assert.equal(await page.inputValue(CASE_TVA), "FR43812345684");
    assert.equal(await page.inputValue(ADRESSE_CHANTIER), "4 Rue des Tanneurs 44000 Nantes");
    assert.equal(await page.locator(FICHE).count(), 0, "la fiche est restée après le geste");
    await capturer(page, "registre-02-repris");
  });

  await cas("le chantier créé porte sur sa fiche ce que le registre a donné", async () => {
    const chantierId = await creerPuisFiche(page);
    await page.waitForURL(/\/chantiers\/[0-9a-f-]{36}/, { timeout: 20_000 });
    const { rows } = await pool.query(
      `SELECT c.nom, c.siret, c.numero_tva, c.civilite FROM clients c JOIN chantiers ch ON ch.client_id = c.id WHERE ch.id = $1`,
      [chantierId]
    );
    assert.equal(rows[0]?.nom, NOM_SARL);
    assert.equal(rows[0]?.siret, SIRET_SARL);
    assert.equal(rows[0]?.numero_tva, "FR43812345684");
    assert.equal(rows[0]?.civilite, "entreprise");
  });

  await cas("une adresse de chantier déjà tapée reste ; celle du registre va au client", async () => {
    await ouvrir();
    await pastille("entreprise").click();
    await page.fill(NOM_CASE, `chez leroy ${Date.now()}`);
    await page.fill(ADRESSE_CHANTIER, "12 rue des Lilas, Nantes");
    await page.fill(CASE_TVA, "FR99999999999");
    await taperLeSiret(SIRET_SARL);
    await page.locator(REPRENDRE).click();
    await page.locator(REPRIS).waitFor({ state: "visible", timeout: 5_000 });
    assert.equal(await page.inputValue(ADRESSE_CHANTIER), "12 rue des Lilas, Nantes", "l'adresse du chantier a été écrasée");
    assert.equal(await page.inputValue(ADRESSE_CLIENT), "4 Rue des Tanneurs 44000 Nantes", "l'adresse du registre n'est pas allée au client");
    assert.equal(await page.inputValue(CASE_TVA), "FR99999999999", "un n° TVA tapé a été remplacé");
    assert.equal(await page.locator(REPRIS).innerText(), "Nom et adresse repris du registre.");
  });

  await cas("un SIRET que le registre ne connaît pas n'affiche rien", async () => {
    await ouvrir();
    await pastille("entreprise").click();
    await taperLeSiret("123 456 782 00010");
    await page.waitForTimeout(800);
    assert.equal(await page.locator(FICHE).count(), 0);
  });

  await cas("la feuille de l'accueil : le même SIRET, la même fiche, la case entière", async () => {
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="nouveau-chantier"]').click();
    const feuille = page.locator('[inert] [data-atlas="civilite-entreprise"]');
    await page.locator('[data-atlas="civilite-entreprise"]').first().waitFor({ state: "visible", timeout: 15_000 });
    assert.equal(await feuille.count(), 0, "la feuille est encore inerte");
    await pastille("entreprise").click();
    await taperLeSiret(SIRET_SARL);
    await page.locator(FICHE).waitFor({ state: "visible", timeout: 10_000 });
    const coupe = await page.locator(CASE_SIRET).evaluate((c: HTMLInputElement) => c.scrollWidth > c.clientWidth);
    assert.equal(coupe, false, "dans la feuille, la case SIRET coupe son dernier chiffre");
  });

  // ── Public ─────────────────────────────────────────────────────────────────
  await cas("une entreprise tapée sous Public : la fiche ne montre pas de n° TVA, et le geste n'en pose pas", async () => {
    await ouvrir();
    await pastille("public").click();
    await taperLeSiret(SIRET_SARL);
    await page.locator(FICHE).waitFor({ state: "visible", timeout: 10_000 });
    const dit = await page.locator(FICHE).innerText();
    assert.match(dit, /SARL/);
    assert.doesNotMatch(dit, /TVA/, "sous Public, la fiche montre un n° TVA");
    await page.locator(REPRENDRE).click();
    assert.equal(await page.locator(REPRIS).innerText(), "Nom et adresse repris du registre.");
    await pastille("entreprise").click();
    assert.equal(await page.inputValue(CASE_TVA), "FR", "un n° TVA caché a été posé sous Public");
  });

  await cas("une mairie tapée sous Entreprise : la fiche dit « Client public », et le geste passe sur Public", async () => {
    await ouvrir();
    await pastille("entreprise").click();
    await taperLeSiret(SIRET_MAIRIE);
    await page.locator(FICHE).waitFor({ state: "visible", timeout: 10_000 });
    assert.match(await page.locator(FICHE).innerText(), /Client public/);
    await capturer(page, "registre-03-mairie-sous-entreprise");
    await page.locator(REPRENDRE).click();
    await page.locator(REPRIS).waitFor({ state: "visible", timeout: 5_000 });
    assert.equal(await pastille("public").getAttribute("aria-pressed"), "true", "la pastille n'est pas passée sur Public");
    assert.equal(await page.locator(CASE_CODE).count(), 1, "la case du code service n'est pas là");
    assert.equal(await page.locator(CASE_TVA).count(), 0, "une mairie garde une case TVA");
    assert.equal(await page.inputValue(NOM_CASE), "COMMUNE DE VALCOURT");
    assert.equal(await page.inputValue(CASE_SIRET), SIRET_MAIRIE, "le SIRET a bougé");
    assert.equal(await page.locator(REPRIS).innerText(), "Nom et adresse repris du registre. Client public.");
    await capturer(page, "registre-04-mairie-reprise");
  });

  await cas("une mairie sous Public : le nom et l'adresse, sans « Client public »", async () => {
    await ouvrir();
    await pastille("public").click();
    await taperLeSiret(SIRET_MAIRIE);
    await page.locator(FICHE).waitFor({ state: "visible", timeout: 10_000 });
    assert.doesNotMatch(await page.locator(FICHE).innerText(), /Client public/);
    const coupe = await page.locator(CASE_SIRET).evaluate((c: HTMLInputElement) => c.scrollWidth > c.clientWidth);
    assert.equal(coupe, false, "sous Public, la case SIRET coupe son dernier chiffre");
    await page.locator(REPRENDRE).click();
    assert.equal(await page.inputValue(ADRESSE_CHANTIER), "1 Place de la Mairie 44190 Valcourt");
    assert.equal(await page.locator(REPRIS).innerText(), "Nom et adresse repris du registre.");
  });

  // ── Un SIRET posé par Cause n'est pas une frappe ───────────────────────────
  await cas("sa fiche reconnue repose son SIRET : aucune fiche du registre ne s'affiche", async () => {
    const { rows } = await pool.query(`SELECT nom FROM clients WHERE nom = $1 AND siret IS NOT NULL AND deleted_at IS NULL LIMIT 1`, [NOM_SARL]);
    assert.ok(rows[0], "la SARL créée plus haut n'est pas en base");
    demandes.length = 0;
    await ouvrir();
    await page.fill(NOM_CASE, NOM_SARL);
    await page.locator('[data-atlas="client-reconnu"]').waitFor({ state: "visible", timeout: 15_000 });
    await page.locator(CASE_SIRET).waitFor({ state: "visible", timeout: 5_000 });
    assert.equal(await page.inputValue(CASE_SIRET), SIRET_SARL);
    await page.waitForTimeout(800);
    assert.equal(await page.locator(FICHE).count(), 0, "la fiche du registre s'affiche pour un SIRET qu'il n'a pas tapé");
    assert.deepEqual(demandes, [], "le registre a été appelé sans frappe");
  });

  // ── Ses coordonnées ────────────────────────────────────────────────────────
  await cas("« Ses coordonnées » : le SIRET tapé montre la fiche, « Reprendre » remplace, l'enregistrement garde", async () => {
    const { rows } = await pool.query(
      `INSERT INTO clients (entreprise_id, nom, civilite)
         SELECT entreprise_id, $1, 'entreprise' FROM clients WHERE nom = $2 AND deleted_at IS NULL LIMIT 1
       RETURNING id`,
      [`à compléter ${Date.now()}`, NOM_SARL]
    );
    const id = rows[0].id as string;
    await page.goto(`${BASE}/clients/${id}/coordonnees`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="siret-client"]').waitFor({ state: "visible", timeout: 15_000 });
    await page.locator('[data-atlas="siret-client"]').pressSequentially(SIRET_SARL, { delay: 15 });
    await page.locator(FICHE).waitFor({ state: "visible", timeout: 10_000 });
    const coupe = await page.locator('[data-atlas="siret-client"]').evaluate((c: HTMLInputElement) => c.scrollWidth > c.clientWidth);
    assert.equal(coupe, false, "sur « Ses coordonnées », la case SIRET coupe son dernier chiffre");
    await capturer(page, "registre-05-ses-coordonnees");
    await page.locator(REPRENDRE).click();
    assert.equal(await page.inputValue('input[aria-label="Nom du client"]'), NOM_SARL);
    assert.equal(await page.inputValue('[aria-label="Son adresse"]'), "4 Rue des Tanneurs 44000 Nantes");
    assert.equal(await page.inputValue('[data-atlas="tva-client-fiche"]'), "FR43812345684");
    await page.locator('[data-atlas="enregistrer-coordonnees"]').click();
    await page.waitForURL((u) => !u.pathname.endsWith("/coordonnees"), { timeout: 20_000 });
    const { rows: apres } = await pool.query(`SELECT nom, adresse, siret, numero_tva FROM clients WHERE id = $1`, [id]);
    assert.deepEqual(apres[0], { nom: NOM_SARL, adresse: "4 Rue des Tanneurs 44000 Nantes", siret: SIRET_SARL, numero_tva: "FR43812345684" });
  });

  await cas("« Ses coordonnées » : un n° TVA tapé, puis une mairie reprise, ne s'écrit pas sur un client public", async () => {
    const { rows } = await pool.query(
      `INSERT INTO clients (entreprise_id, nom, civilite)
         SELECT entreprise_id, $1, 'entreprise' FROM clients WHERE nom = $2 AND deleted_at IS NULL LIMIT 1
       RETURNING id`,
      [`mairie à compléter ${Date.now()}`, NOM_SARL]
    );
    const id = rows[0].id as string;
    await page.goto(`${BASE}/clients/${id}/coordonnees`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="tva-client-fiche"]').fill("FR43812345684");
    await page.locator('[data-atlas="siret-client"]').pressSequentially(SIRET_MAIRIE, { delay: 15 });
    await page.locator(REPRENDRE).click();
    assert.equal(await pastille("public").getAttribute("aria-pressed"), "true");
    await page.locator('[data-atlas="enregistrer-coordonnees"]').click();
    await page.waitForURL((u) => !u.pathname.endsWith("/coordonnees"), { timeout: 20_000 });
    const { rows: apres } = await pool.query(`SELECT nom, civilite, siret, numero_tva FROM clients WHERE id = $1`, [id]);
    assert.deepEqual(apres[0], { nom: "COMMUNE DE VALCOURT", civilite: "public", siret: SIRET_MAIRIE, numero_tva: null });
  });

  await cas("« Ses coordonnées » déjà remplies ne redemandent rien à l'ouverture", async () => {
    const { rows } = await pool.query(`SELECT id FROM clients WHERE nom = $1 AND siret IS NOT NULL AND deleted_at IS NULL ORDER BY created_at LIMIT 1`, [NOM_SARL]);
    demandes.length = 0;
    await page.goto(`${BASE}/clients/${rows[0].id}/coordonnees`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    assert.equal(await page.locator(FICHE).count(), 0);
    assert.deepEqual(demandes, []);
  });

  // **« Entreprise » allumée par le nom se fige à la reprise** (la revue du
  // 29 décembre 2026) : le nom du registre ne porte pas sa forme, et la case du
  // SIRET tapé partait avec la pastille.
  await cas("« SARL » tapée sans toucher la pastille : « Reprendre » garde « Entreprise » et le SIRET", async () => {
    const nomBis = `LEROY ET FILS BIS ${Date.now()}`;
    reponses["81234568400029"] = { ...LEROY, nom: nomBis };
    await ouvrir();
    await page.fill(NOM_CASE, `SARL Leroy ${Date.now()}`);
    await page.locator(ADRESSE_CHANTIER).click();
    assert.equal(await pastille("entreprise").getAttribute("aria-pressed"), "true", "« Entreprise » ne s'allume pas sur « SARL »");
    await taperLeSiret("812 345 684 00029");
    await page.locator(FICHE).waitFor({ state: "visible", timeout: 10_000 });
    await page.locator(REPRENDRE).click();
    await page.locator(REPRIS).waitFor({ state: "visible", timeout: 5_000 });
    assert.equal(await page.inputValue(NOM_CASE), nomBis, "le nom du registre n'est pas repris");
    assert.equal(await pastille("entreprise").getAttribute("aria-pressed"), "true", "« Entreprise » s'est éteinte sous le nom du registre");
    assert.equal((await page.inputValue(CASE_SIRET)).replace(/\D/g, ""), "81234568400029", "le SIRET tapé est parti");
  });

  await pool.end();
  await navigateur.close();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} La fiche du registre sous le SIRET — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
