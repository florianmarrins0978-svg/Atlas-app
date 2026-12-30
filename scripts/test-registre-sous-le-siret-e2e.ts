// LE SIRET D'UN CLIENT REMPLIT SA FICHE — PAR SON PARCOURS À LUI.
//
// ═══════════════════════════════════════════════════════════════════════════
// Sa question du 28 décembre 2026 : *« Quand je tape le siret de l'entreprise
// ça serait bien qu'il remplisse automatiquement les infos qu'il connaît c'est
// possible ? Et pour public aussi non ? »*. Puis sa demande du 30 décembre :
// *« à partir du moment où je tape le siret, toutes les informations de la
// fiche qui peuvent être remplies automatiquement, qu'elles se remplissent.
// J'ai pas besoin de planche pour ça. »*
//
//   · au quatorzième chiffre TAPÉ, le nom, l'adresse et le n° TVA confirmé se
//     posent sans geste dans les cases vides, et une ligne le dit, avec
//     « Annuler » ; ce qu'il a tapé reste, même pendant l'attente ;
//   · « Annuler » rend chaque case ; un autre SIRET tapé à la place défait
//     d'abord ce que le premier avait mis, et sa réponse tardive ne remplit rien ;
//   · l'adresse du chantier déjà tapée reste (le registre va au client) ;
//   · une mairie tapée sous Entreprise passe sur Public, avec son téléphone et
//     son e-mail ; une entreprise tapée sous Public ne reçoit pas de n° TVA ;
//   · « Ses coordonnées » fait de même, et l'enregistrement le garde ;
//   · un SIRET posé par Cause (sa fiche reconnue) ne fait rien demander ;
//   · la case SIRET montre ses quatorze chiffres et leurs espaces, entiers,
//     sur l'écran de création comme dans la feuille de l'accueil.
//
// **Le registre est simulé au navigateur** (`page.route`), comme la Base
// Adresse Nationale dans `test-adresse-suggestions-e2e.ts` : la suite éprouve
// l'écran, pas un service public. La route elle-même est jouée pour de vrai
// sur ce qu'elle garde (personne sans compte, un SIRET mal formé), et le
// chemin serveur entier contre de faux registres et un faux annuaire dans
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
const REPRIS = '[data-atlas="repris-du-registre"]';
const ANNULER = '[data-atlas="annuler-le-registre"]';
const TELEPHONE = 'input[aria-label="Téléphone"]';
const EMAIL = 'input[aria-label="E-mail"]';

// Les réponses de la route, données inventées (celles de la planche).
// Inventés, mais avec leurs clés de contrôle justes (`siretBienForme`) : un
// SIRET qui ne peut pas exister ne fait rien demander au registre.
const SIRET_SARL = "812 345 684 00011";
const SIRET_MAIRIE = "214 409 880 00017";
// Un nom unique par passage : la base n'est pas vidée entre deux, et un
// homonyme laissé par le précédent empêcherait la reconnaissance éprouvée plus bas.
const NOM_SARL = `LEROY ET FILS ${Date.now()}`;
const LEROY = { nom: NOM_SARL, adresse: "4 Rue des Tanneurs 44000 Nantes", administration: false, numeroTva: "FR43812345684", telephone: null, email: null };
const VALCOURT = {
  nom: "COMMUNE DE VALCOURT",
  adresse: "1 Place de la Mairie 44190 Valcourt",
  administration: true,
  numeroTva: null,
  telephone: "0240123456",
  email: "mairie@valcourt.fr",
};

async function main() {
  console.log("=== Le SIRET d'un client remplit sa fiche ===\n");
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
    const tva = await contexte.request.get(`${BASE}/api/clients/registre?siret=12345&tva`);
    assert.deepEqual(await tva.json(), { numeroTva: null });
  });

  // ── Le registre simulé : ce que la route rendrait ──────────────────────────
  // Deux questions, comme la vraie route : la fiche, puis son n° TVA (`?tva`),
  // que le vrai VIES met cinq à six secondes à confirmer (`numeroTvaConfirme`).
  const demandes: string[] = [];
  const demandesDeTva: string[] = [];
  let reponses: Record<string, { numeroTva: string | null } & Record<string, unknown>> = {};
  // Une réponse qui tarde laisse le temps d'une frappe, ou d'un autre SIRET.
  const retards: Record<string, number> = {};
  const retardsDeTva: Record<string, number> = {};
  await page.route("**/api/clients/registre**", async (route: Route) => {
    const parametres = new URL(route.request().url()).searchParams;
    const siret = parametres.get("siret") ?? "";
    const tva = parametres.has("tva");
    (tva ? demandesDeTva : demandes).push(siret);
    const retard = (tva ? retardsDeTva : retards)[siret];
    if (retard) await new Promise((fini) => setTimeout(fini, retard));
    const fiche = reponses[siret];
    const corps = tva ? { numeroTva: fiche?.numeroTva ?? null } : { fiche: fiche ? { ...fiche, numeroTva: null } : null };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(corps) });
  });
  reponses = { "81234568400011": LEROY, "21440988000017": VALCOURT };

  const ouvrir = async () => {
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.locator(NOM_CASE).waitFor({ state: "visible", timeout: 15_000 });
  };
  const pastille = (cle: string) => page.locator(`[data-atlas="civilite-${cle}"]`);
  // Chiffre par chiffre, comme son pouce : la fiche part au quatorzième.
  const taperLeSiret = (siret: string) => page.locator(CASE_SIRET).pressSequentially(siret, { delay: 15 });
  const ligneVerte = async () => {
    await page.locator(REPRIS).waitFor({ state: "visible", timeout: 10_000 });
    return page.locator(REPRIS).innerText();
  };
  // La ligne change quand le n° TVA arrive après la fiche : on lit la dernière.
  const laLigneDit = async (attendu: string) => {
    const fin = Date.now() + 10_000;
    let lu = await ligneVerte();
    while (lu !== attendu && Date.now() < fin) {
      await page.waitForTimeout(100);
      lu = await page.locator(REPRIS).innerText();
    }
    return lu;
  };

  // ── Entreprise ─────────────────────────────────────────────────────────────
  await ouvrir();
  await pastille("entreprise").click();

  await cas("au quatorzième chiffre tapé, le nom, l'adresse et le n° TVA se posent sans geste, et la ligne le dit", async () => {
    await taperLeSiret(SIRET_SARL);
    assert.equal(await laLigneDit("Repris du SIRET : nom, adresse et n° TVA."), "Repris du SIRET : nom, adresse et n° TVA.");
    assert.deepEqual(demandes, ["81234568400011"], `demandes au registre : ${JSON.stringify(demandes)}`);
    assert.deepEqual(demandesDeTva, ["81234568400011"], `demandes du n° TVA : ${JSON.stringify(demandesDeTva)}`);
    assert.equal(await page.inputValue(NOM_CASE), NOM_SARL);
    assert.equal(await page.inputValue(CASE_TVA), "FR43812345684");
    assert.equal(await page.inputValue(ADRESSE_CHANTIER), "4 Rue des Tanneurs 44000 Nantes");
    assert.equal(await page.locator(ANNULER).count(), 1, "aucun retour sous un remplissage sans geste");
    await capturer(page, "registre-01-rempli");
  });

  await cas("la case SIRET montre ses quatorze chiffres et leurs espaces, entiers", async () => {
    const coupe = await page.locator(CASE_SIRET).evaluate((c: HTMLInputElement) => c.scrollWidth > c.clientWidth);
    assert.equal(coupe, false, "la case SIRET coupe son dernier chiffre");
  });

  await cas("« Annuler » rend chaque case, et le même SIRET retapé remplit de nouveau", async () => {
    await page.locator(ANNULER).click();
    await page.locator(REPRIS).waitFor({ state: "detached", timeout: 5_000 });
    assert.equal(await page.inputValue(NOM_CASE), "", "le nom posé est resté");
    assert.equal(await page.inputValue(CASE_TVA), "FR", "le n° TVA posé est resté");
    assert.equal(await page.inputValue(ADRESSE_CHANTIER), "", "l'adresse posée est restée");
    assert.equal((await page.inputValue(CASE_SIRET)).replace(/\D/g, ""), "81234568400011", "le SIRET tapé est parti");
    // Comme son pouce : au bout de la case, il efface le dernier chiffre et le
    // retape. La fiche reçue se repose : le registre n'est pas redemandé.
    const avant = demandes.length;
    const avantTva = demandesDeTva.length;
    await page.locator(CASE_SIRET).press("End");
    await page.locator(CASE_SIRET).press("Backspace");
    await page.locator(CASE_SIRET).pressSequentially("1", { delay: 15 });
    assert.equal(await laLigneDit("Repris du SIRET : nom, adresse et n° TVA."), "Repris du SIRET : nom, adresse et n° TVA.");
    assert.equal(await page.inputValue(NOM_CASE), NOM_SARL);
    assert.equal(demandes.length, avant, "les mêmes chiffres retapés ont été redemandés au registre");
    assert.equal(demandesDeTva.length, avantTva, "les mêmes chiffres retapés ont redemandé leur n° TVA");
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

  await cas("le nom, l'adresse du chantier et le n° TVA tapés restent ; l'adresse du registre va au client", async () => {
    const nomTape = `chez leroy ${Date.now()}`;
    await ouvrir();
    await pastille("entreprise").click();
    await page.fill(NOM_CASE, nomTape);
    await page.fill(ADRESSE_CHANTIER, "12 rue des Lilas, Nantes");
    await page.fill(CASE_TVA, "FR99999999999");
    await taperLeSiret(SIRET_SARL);
    assert.equal(await ligneVerte(), "Repris du SIRET : adresse.");
    assert.equal(await page.inputValue(NOM_CASE), nomTape, "le nom tapé a été remplacé");
    assert.equal(await page.inputValue(ADRESSE_CHANTIER), "12 rue des Lilas, Nantes", "l'adresse du chantier a été écrasée");
    assert.equal(await page.inputValue(ADRESSE_CLIENT), "4 Rue des Tanneurs 44000 Nantes", "l'adresse du registre n'est pas allée au client");
    assert.equal(await page.inputValue(CASE_TVA), "FR99999999999", "un n° TVA tapé a été remplacé");
    await page.locator(ANNULER).click();
    assert.equal(await page.locator(ADRESSE_CLIENT).count(), 0, "« Annuler » laisse dépliée une adresse du client vide");
    assert.equal(await page.inputValue(ADRESSE_CHANTIER), "12 rue des Lilas, Nantes");
  });

  // Sans quoi le n° TVA du premier, resté dans sa case, ne serait plus vide pour
  // le second, et partirait sur la fiche d'une mairie repassée sur Entreprise.
  await cas("un autre SIRET tapé à la place défait d'abord ce que le premier avait mis", async () => {
    await ouvrir();
    await pastille("entreprise").click();
    await taperLeSiret(SIRET_SARL);
    await laLigneDit("Repris du SIRET : nom, adresse et n° TVA.");
    assert.equal(await page.inputValue(CASE_TVA), "FR43812345684");
    await page.locator(CASE_SIRET).fill("");
    await page.locator(REPRIS).waitFor({ state: "detached", timeout: 5_000 });
    assert.equal(await page.inputValue(CASE_TVA), "FR", "le n° TVA du premier SIRET est resté");
    assert.equal(await page.inputValue(NOM_CASE), "", "le nom du premier SIRET est resté");
    await taperLeSiret(SIRET_MAIRIE);
    assert.match(await ligneVerte(), /Client public/);
    await pastille("entreprise").click();
    assert.equal(await page.inputValue(CASE_TVA), "FR", "le n° TVA d'une SARL est resté sur une mairie");
  });

  // La raison d'être d'un remplissage écrit À L'ARRIVÉE de la fiche (la revue
  // du 30 décembre 2026 : aucun cas ne la jouait, la route répondait tout de suite).
  await cas("la fiche arrive après une frappe : le n° TVA tapé pendant l'attente reste", async () => {
    await ouvrir();
    await pastille("entreprise").click();
    retards["81234568400011"] = 1500;
    await taperLeSiret(SIRET_SARL);
    await page.fill(CASE_TVA, "FR11111111111");
    assert.equal(await page.locator(REPRIS).count(), 0, "la fiche est arrivée avant la frappe : le cas ne prouve rien");
    assert.equal(await ligneVerte(), "Repris du SIRET : nom et adresse.");
    assert.equal(await page.inputValue(CASE_TVA), "FR11111111111", "le n° TVA tapé pendant l'attente a été remplacé");
    delete retards["81234568400011"];
  });

  // La fiche n'attend plus VIES (relevé du 30 décembre 2026 : ses réponses
  // arrivaient en 4,7 à 6,2 s, et le nom et l'adresse avec elles). **Une
  // entreprise que la base ne connaît pas** : LEROY ET FILS y est depuis « le
  // chantier créé », et sa reconnaissance poserait son n° TVA avant VIES.
  const SIRET_ATTENTE = "81234568400037";
  const enAttente = () => (reponses[SIRET_ATTENTE] = { ...LEROY, nom: `EN ATTENTE ${Date.now()}` });
  await cas("le nom et l'adresse n'attendent pas le n° TVA ; il suit, et « Annuler » défait tout", async () => {
    enAttente();
    await ouvrir();
    await pastille("entreprise").click();
    retardsDeTva[SIRET_ATTENTE] = 2000;
    await taperLeSiret(SIRET_ATTENTE);
    assert.equal(await ligneVerte(), "Repris du SIRET : nom et adresse.");
    assert.equal(await page.inputValue(NOM_CASE), reponses[SIRET_ATTENTE].nom);
    assert.equal(await page.inputValue(CASE_TVA), "FR", "le n° TVA est arrivé avec la fiche : le cas ne prouve rien");
    assert.equal(await laLigneDit("Repris du SIRET : nom, adresse et n° TVA."), "Repris du SIRET : nom, adresse et n° TVA.");
    assert.equal(await page.inputValue(CASE_TVA), "FR43812345684");
    await page.locator(ANNULER).click();
    assert.equal(await page.inputValue(NOM_CASE), "", "« Annuler » a laissé le nom");
    assert.equal(await page.inputValue(CASE_TVA), "FR", "« Annuler » a laissé le n° TVA venu après");
    delete retardsDeTva[SIRET_ATTENTE];
  });

  await cas("pendant l'attente du n° TVA : tapé, il reste ; « Annuler », il ne vient pas, et revient avec les mêmes chiffres", async () => {
    enAttente();
    await ouvrir();
    await pastille("entreprise").click();
    retardsDeTva[SIRET_ATTENTE] = 1500;
    await taperLeSiret(SIRET_ATTENTE);
    await ligneVerte();
    await page.fill(CASE_TVA, "FR11111111111");
    await page.waitForTimeout(2000);
    assert.equal(await page.inputValue(CASE_TVA), "FR11111111111", "le n° TVA tapé pendant l'attente a été remplacé");
    assert.equal(await page.locator(REPRIS).innerText(), "Repris du SIRET : nom et adresse.");

    enAttente();
    await ouvrir();
    await pastille("entreprise").click();
    await taperLeSiret(SIRET_ATTENTE);
    await ligneVerte();
    await page.locator(ANNULER).click();
    await page.waitForTimeout(2000);
    assert.equal(await page.inputValue(CASE_TVA), "FR", "le n° TVA est venu après « Annuler »");
    assert.equal(await page.locator(REPRIS).count(), 0, "la ligne est revenue après « Annuler »");
    const avant = demandes.length;
    await page.locator(CASE_SIRET).press("End");
    await page.locator(CASE_SIRET).press("Backspace");
    await page.locator(CASE_SIRET).pressSequentially(SIRET_ATTENTE.slice(-1), { delay: 15 });
    assert.equal(await laLigneDit("Repris du SIRET : nom, adresse et n° TVA."), "Repris du SIRET : nom, adresse et n° TVA.");
    assert.equal(demandes.length, avant, "la fiche entière ne s'est pas reposée");
    delete retardsDeTva[SIRET_ATTENTE];
  });

  await cas("un chiffre effacé pendant l'attente du n° TVA : les mêmes chiffres redemandent la fiche, et le n° TVA vient", async () => {
    enAttente();
    await ouvrir();
    await pastille("entreprise").click();
    retardsDeTva[SIRET_ATTENTE] = 1500;
    await taperLeSiret(SIRET_ATTENTE);
    await ligneVerte();
    const avant = demandes.length;
    await page.locator(CASE_SIRET).press("End");
    await page.locator(CASE_SIRET).press("Backspace");
    await page.locator(CASE_SIRET).pressSequentially(SIRET_ATTENTE.slice(-1), { delay: 15 });
    assert.equal(await laLigneDit("Repris du SIRET : nom, adresse et n° TVA."), "Repris du SIRET : nom, adresse et n° TVA.");
    assert.equal(await page.inputValue(CASE_TVA), "FR43812345684", "le n° TVA abandonné n'est jamais venu");
    assert.equal(demandes.length, avant + 1);
    delete retardsDeTva[SIRET_ATTENTE];
  });

  await cas("un n° TVA arrivé après un autre SIRET ne remplit rien", async () => {
    reponses["81234568400029"] = { ...LEROY, nom: "AUTRE ENTREPRISE", numeroTva: null };
    enAttente();
    await ouvrir();
    await pastille("entreprise").click();
    retardsDeTva[SIRET_ATTENTE] = 1500;
    await taperLeSiret(SIRET_ATTENTE);
    await ligneVerte();
    await page.locator(CASE_SIRET).fill("");
    await taperLeSiret("81234568400029");
    assert.equal(await ligneVerte(), "Repris du SIRET : nom et adresse.");
    await page.waitForTimeout(2000);
    assert.equal(await page.inputValue(NOM_CASE), "AUTRE ENTREPRISE");
    assert.equal(await page.inputValue(CASE_TVA), "FR", "le n° TVA du premier SIRET a rempli la fiche du second");
    delete retardsDeTva[SIRET_ATTENTE];
    delete reponses["81234568400029"];
  });

  await cas("une réponse arrivée après un autre SIRET ne remplit rien", async () => {
    await ouvrir();
    await pastille("entreprise").click();
    retards["81234568400011"] = 1500;
    await taperLeSiret(SIRET_SARL);
    await page.locator(CASE_SIRET).fill("");
    await taperLeSiret(SIRET_MAIRIE);
    assert.match(await ligneVerte(), /Client public/);
    await page.waitForTimeout(2000);
    assert.equal(await page.inputValue(NOM_CASE), "COMMUNE DE VALCOURT", "la réponse du premier SIRET a rempli la fiche du second");
    assert.equal(await pastille("public").getAttribute("aria-pressed"), "true");
    // Tardive, elle prendrait aussi la place du remplissage de la mairie : la
    // ligne et son « Annuler » partiraient, sans retour.
    assert.equal(await page.locator(ANNULER).count(), 1, "la réponse du premier SIRET a emporté le retour du second");
    await page.locator(ANNULER).click();
    assert.equal(await page.inputValue(NOM_CASE), "", "« Annuler » n'a pas rendu la fiche d'avant la mairie");
    delete retards["81234568400011"];
  });

  await cas("un SIRET que le registre ne connaît pas ne remplit rien", async () => {
    await ouvrir();
    await pastille("entreprise").click();
    await page.fill(NOM_CASE, "Inconnu");
    await taperLeSiret("123 456 782 00010");
    await page.waitForTimeout(800);
    assert.equal(await page.locator(REPRIS).count(), 0);
    assert.equal(await page.inputValue(NOM_CASE), "Inconnu");
  });

  await cas("la feuille de l'accueil : le même SIRET remplit, la case reste entière", async () => {
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="nouveau-chantier"]').click();
    const feuille = page.locator('[inert] [data-atlas="civilite-entreprise"]');
    await page.locator('[data-atlas="civilite-entreprise"]').first().waitFor({ state: "visible", timeout: 15_000 });
    assert.equal(await feuille.count(), 0, "la feuille est encore inerte");
    await pastille("entreprise").click();
    await taperLeSiret(SIRET_SARL);
    assert.equal(await laLigneDit("Repris du SIRET : nom, adresse et n° TVA."), "Repris du SIRET : nom, adresse et n° TVA.");
    const coupe = await page.locator(CASE_SIRET).evaluate((c: HTMLInputElement) => c.scrollWidth > c.clientWidth);
    assert.equal(coupe, false, "dans la feuille, la case SIRET coupe son dernier chiffre");
  });

  // ── Public ─────────────────────────────────────────────────────────────────
  await cas("une entreprise tapée sous Public : ni n° TVA posé, ni pastille changée", async () => {
    await ouvrir();
    await pastille("public").click();
    await taperLeSiret(SIRET_SARL);
    assert.equal(await ligneVerte(), "Repris du SIRET : nom et adresse.");
    assert.equal(await pastille("public").getAttribute("aria-pressed"), "true");
    await pastille("entreprise").click();
    assert.equal(await page.inputValue(CASE_TVA), "FR", "un n° TVA caché a été posé sous Public");
  });

  await cas("une mairie tapée sous Entreprise passe sur Public, avec son téléphone et son e-mail", async () => {
    await ouvrir();
    await pastille("entreprise").click();
    await taperLeSiret(SIRET_MAIRIE);
    assert.equal(await ligneVerte(), "Repris du SIRET : nom, adresse, téléphone et e-mail. Client public.");
    assert.equal(await pastille("public").getAttribute("aria-pressed"), "true", "la pastille n'est pas passée sur Public");
    assert.equal(await page.locator(CASE_CODE).count(), 1, "la case du code service n'est pas là");
    assert.equal(await page.locator(CASE_TVA).count(), 0, "une mairie garde une case TVA");
    assert.equal(await page.inputValue(NOM_CASE), "COMMUNE DE VALCOURT");
    assert.equal(await page.inputValue(TELEPHONE), "02 40 12 34 56");
    assert.equal(await page.inputValue(EMAIL), "mairie@valcourt.fr");
    // Son standard est un fixe (`canalDevine`) : l'envoi part par e-mail.
    assert.equal(await page.locator('[data-atlas="canal-email"]').getAttribute("aria-pressed"), "true", "l'envoi d'une mairie devine le SMS vers son standard");
    assert.equal(await page.inputValue(CASE_SIRET), SIRET_MAIRIE, "le SIRET a bougé");
    await capturer(page, "registre-02-mairie");
    await page.locator(ANNULER).click();
    assert.equal(await pastille("entreprise").getAttribute("aria-pressed"), "true", "« Annuler » n'a pas rendu « Entreprise »");
    assert.equal(await page.inputValue(TELEPHONE), "");
    assert.equal(await page.inputValue(EMAIL), "");
  });

  await cas("une mairie sous Public : son téléphone tapé reste, sans « Client public »", async () => {
    await ouvrir();
    await pastille("public").click();
    await page.fill(TELEPHONE, "06 11 22 33 44");
    await taperLeSiret(SIRET_MAIRIE);
    assert.equal(await ligneVerte(), "Repris du SIRET : nom, adresse et e-mail.");
    const coupe = await page.locator(CASE_SIRET).evaluate((c: HTMLInputElement) => c.scrollWidth > c.clientWidth);
    assert.equal(coupe, false, "sous Public, la case SIRET coupe son dernier chiffre");
    assert.equal(await page.inputValue(ADRESSE_CHANTIER), "1 Place de la Mairie 44190 Valcourt");
    assert.equal(await page.inputValue(TELEPHONE), "06 11 22 33 44", "le téléphone tapé a été remplacé");
  });

  // ── Un SIRET posé par Cause n'est pas une frappe ───────────────────────────
  await cas("sa fiche reconnue repose son SIRET : rien ne se demande au registre", async () => {
    const { rows } = await pool.query(`SELECT nom FROM clients WHERE nom = $1 AND siret IS NOT NULL AND deleted_at IS NULL LIMIT 1`, [NOM_SARL]);
    assert.ok(rows[0], "la SARL créée plus haut n'est pas en base");
    demandes.length = 0;
    await ouvrir();
    await page.fill(NOM_CASE, NOM_SARL);
    await page.locator('[data-atlas="client-reconnu"]').waitFor({ state: "visible", timeout: 15_000 });
    await page.locator(CASE_SIRET).waitFor({ state: "visible", timeout: 5_000 });
    assert.equal(await page.inputValue(CASE_SIRET), SIRET_SARL);
    await page.waitForTimeout(800);
    assert.equal(await page.locator(REPRIS).count(), 0, "un SIRET qu'il n'a pas tapé a rempli la fiche");
    assert.deepEqual(demandes, [], "le registre a été appelé sans frappe");
  });

  await cas("« Annuler » rend sa pastille au client reconnu, et « Ce n'est pas lui » la retire encore", async () => {
    const nom = `Paysages Martin ${Date.now()}`;
    await pool.query(
      `INSERT INTO clients (entreprise_id, nom, civilite)
         SELECT entreprise_id, $1, 'entreprise' FROM clients WHERE nom = $2 AND deleted_at IS NULL LIMIT 1`,
      [nom, NOM_SARL]
    );
    await ouvrir();
    await page.fill(NOM_CASE, nom);
    await page.locator('[data-atlas="client-reconnu"]').waitFor({ state: "visible", timeout: 15_000 });
    assert.equal(await pastille("entreprise").getAttribute("aria-pressed"), "true", "la reconnaissance n'a pas posé « Entreprise »");
    await taperLeSiret(SIRET_MAIRIE);
    assert.match(await ligneVerte(), /Client public/);
    await page.locator(ANNULER).click();
    assert.equal(await pastille("entreprise").getAttribute("aria-pressed"), "true", "« Annuler » n'a pas rendu « Entreprise »");
    await page.locator('[data-atlas="ce-n-est-pas-lui"]').click();
    assert.equal(await pastille("entreprise").getAttribute("aria-pressed"), "false", "« Ce n'est pas lui » ne retire plus la pastille rendue par « Annuler »");
  });

  // ── Ses coordonnées ────────────────────────────────────────────────────────
  const clientACompleter = async (nom: string) => {
    const { rows } = await pool.query(
      `INSERT INTO clients (entreprise_id, nom, civilite)
         SELECT entreprise_id, $1, 'entreprise' FROM clients WHERE nom = $2 AND deleted_at IS NULL LIMIT 1
       RETURNING id`,
      [nom, NOM_SARL]
    );
    return rows[0].id as string;
  };

  await cas("« Ses coordonnées » : le SIRET tapé remplit l'adresse et le n° TVA, le nom reste, l'enregistrement garde", async () => {
    const nom = `à compléter ${Date.now()}`;
    const id = await clientACompleter(nom);
    await page.goto(`${BASE}/clients/${id}/coordonnees`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="siret-client"]').waitFor({ state: "visible", timeout: 15_000 });
    await page.locator('[data-atlas="siret-client"]').pressSequentially(SIRET_SARL, { delay: 15 });
    assert.equal(await laLigneDit("Repris du SIRET : adresse et n° TVA."), "Repris du SIRET : adresse et n° TVA.");
    const coupe = await page.locator('[data-atlas="siret-client"]').evaluate((c: HTMLInputElement) => c.scrollWidth > c.clientWidth);
    assert.equal(coupe, false, "sur « Ses coordonnées », la case SIRET coupe son dernier chiffre");
    await capturer(page, "registre-03-ses-coordonnees");
    assert.equal(await page.inputValue('input[aria-label="Nom du client"]'), nom);
    assert.equal(await page.inputValue('[aria-label="Son adresse"]'), "4 Rue des Tanneurs 44000 Nantes");
    assert.equal(await page.inputValue('[data-atlas="tva-client-fiche"]'), "FR43812345684");
    await page.locator('[data-atlas="enregistrer-coordonnees"]').click();
    await page.waitForURL((u) => !u.pathname.endsWith("/coordonnees"), { timeout: 20_000 });
    const { rows: apres } = await pool.query(`SELECT nom, adresse, siret, numero_tva FROM clients WHERE id = $1`, [id]);
    assert.deepEqual(apres[0], { nom, adresse: "4 Rue des Tanneurs 44000 Nantes", siret: SIRET_SARL, numero_tva: "FR43812345684" });
  });

  await cas("« Ses coordonnées » : une mairie, son téléphone et son e-mail enregistrés, aucun n° TVA", async () => {
    const nom = `mairie à compléter ${Date.now()}`;
    const id = await clientACompleter(nom);
    await page.goto(`${BASE}/clients/${id}/coordonnees`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="tva-client-fiche"]').fill("FR43812345684");
    await page.locator('[data-atlas="siret-client"]').pressSequentially(SIRET_MAIRIE, { delay: 15 });
    assert.equal(await ligneVerte(), "Repris du SIRET : adresse, téléphone et e-mail. Client public.");
    assert.equal(await pastille("public").getAttribute("aria-pressed"), "true");
    await page.locator('[data-atlas="enregistrer-coordonnees"]').click();
    await page.waitForURL((u) => !u.pathname.endsWith("/coordonnees"), { timeout: 20_000 });
    const { rows: apres } = await pool.query(`SELECT nom, civilite, siret, numero_tva, telephone, email FROM clients WHERE id = $1`, [id]);
    assert.deepEqual(apres[0], {
      nom,
      civilite: "public",
      siret: SIRET_MAIRIE,
      numero_tva: null,
      telephone: "0240123456",
      email: "mairie@valcourt.fr",
    });
  });

  await cas("« Ses coordonnées » déjà remplies ne redemandent rien à l'ouverture", async () => {
    const { rows } = await pool.query(`SELECT id FROM clients WHERE nom = $1 AND siret IS NOT NULL AND deleted_at IS NULL ORDER BY created_at LIMIT 1`, [NOM_SARL]);
    demandes.length = 0;
    await page.goto(`${BASE}/clients/${rows[0].id}/coordonnees`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    assert.equal(await page.locator(REPRIS).count(), 0);
    assert.deepEqual(demandes, []);
  });

  // **« Entreprise » allumée par le nom se fige** (la revue du 29 décembre
  // 2026) : le nom du registre ne porte pas sa forme, et la case du SIRET tapé
  // partait avec la pastille.
  await cas("« SARL » tapée sans toucher la pastille : le remplissage garde le nom, « Entreprise » et le SIRET", async () => {
    const nomTape = `SARL Leroy ${Date.now()}`;
    reponses["81234568400029"] = { ...LEROY, nom: `LEROY ET FILS BIS ${Date.now()}` };
    await ouvrir();
    await page.fill(NOM_CASE, nomTape);
    await page.locator(ADRESSE_CHANTIER).click();
    assert.equal(await pastille("entreprise").getAttribute("aria-pressed"), "true", "« Entreprise » ne s'allume pas sur « SARL »");
    await taperLeSiret("812 345 684 00029");
    await ligneVerte();
    assert.equal(await page.inputValue(NOM_CASE), nomTape, "le nom tapé a été remplacé");
    assert.equal(await pastille("entreprise").getAttribute("aria-pressed"), "true", "« Entreprise » s'est éteinte sous le nom du registre");
    assert.equal((await page.inputValue(CASE_SIRET)).replace(/\D/g, ""), "81234568400029", "le SIRET tapé est parti");
  });

  await pool.end();
  await navigateur.close();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} Le SIRET d'un client remplit sa fiche — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
