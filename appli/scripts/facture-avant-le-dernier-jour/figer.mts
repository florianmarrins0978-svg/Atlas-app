// Fige les VRAIS écrans de `appli/soignee/facture-avant-le-dernier-jour.html`.
//
// Sa question du 27 décembre 2026 : *« Si j'ai un chantier qui dure 4 jours,
// est-ce qu'à partir du premier jour, il passe dans terminé ou pas ? »* Puis,
// devant les trois options de la question qui en est sortie, le 28 :
// *« Fait une planche pour le 2 mais je pense que c la bonne idée »*. La 2 :
// ouvrir la facture avant le dernier jour du chantier ne le termine plus.
// Aujourd'hui, la naissance de la facture le déclare fini
// (`poserLaFactureBrouillon`, `termine_at`), et un chantier fini à venir quitte
// le planning (`estAuCalendrier`).
//
// Un compte d'essai se crée (rien ne se vide) : « Atelier Démo », une cliente
// particulière, un devis parti, le chantier posé quatre jours à partir
// d'aujourd'hui. Ses gestes se jouent à l'écran, comme il les jouerait :
// « Créer une facture », son nom, sa facture, « Facture d'acompte », 700 €,
// Virement. Puis le planning et Terminés tels qu'ils sont aujourd'hui, et tels
// que la 2 les laisserait : le même chantier, sa date de fin effacée, ce que la
// 2 écrirait (`CLAUDE.md` §3 bis : seul le changement s'ajoute).
//
// La planche a été figée sur la branche du lot de la facture d'acompte pour
// tous (sa A), avant sa 2. Les deux sont sur `main` depuis le 29 décembre
// 2026 : figés là, les écrans « Aujourd'hui » montreraient déjà la 2.
// Usage (aujourd'hui doit être un lundi ou un mardi : quatre jours sans
// week-end) :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… DATABASE_ADMIN_URL=… npx tsx appli/scripts/facture-avant-le-dernier-jour/figer.mts <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { eq } from "drizzle-orm";
import type { Page, BrowserContext } from "playwright";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import { creerClient } from "../../../src/server/repositories/clients";
import { creerChantier, planifierChantier } from "../../../src/server/repositories/chantiers";
import { ajouterLignePrix } from "../../../src/server/repositories/lignes-prix";
import { getOuCreerDevisBrouillon, envoyerDevis } from "../../../src/server/repositories/devis";
import { withEntreprise } from "../../../src/server/db/with-entreprise";
import { chantiers } from "../../../src/server/db/schema";
import { jourIso } from "../../../src/lib/jour";
import { pool } from "../../../src/server/db/client";
import { Client } from "pg";
import { hash } from "bcryptjs";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });

const AUJOURDHUI = jourIso(new Date());
const jourDeLaSemaine = new Date(`${AUJOURDHUI}T12:00:00Z`).getUTCDay();
if (jourDeLaSemaine !== 1 && jourDeLaSemaine !== 2) {
  throw new Error(`La planche raconte quatre jours d'affilée à partir d'aujourd'hui (${AUJOURDHUI}) : à figer un lundi ou un mardi.`);
}
const JOURS = [0, 1, 2, 3].map((n) => {
  const d = new Date(`${AUJOURDHUI}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return jourIso(d);
});

// ─── Le compte d'essai ──────────────────────────────────────────────────────
const proprietaire = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
await proprietaire.connect();
const email = `planche-dernier-jour-${Date.now()}@cause.test`;
const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Démo" }, { email });
const motDePasse = `planche-${utilisateurId}`;
// Sous le propriétaire : `atlas_app` n'a aucun droit sur le condensat (migration 0064).
await proprietaire.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hash(motDePasse, 4), utilisateurId]);
await proprietaire.end();
const ctx = { utilisateurId, entrepriseId: entreprise.id };
await entreprisesRepo.mettreAJourEntreprise(ctx, { regimeTva: "assujettie" });

const ADRESSE = "14 rue des Chênes, 44300 Nantes";
const NOM_CLIENTE = "Sophie Garnier";
const client = await creerClient(ctx, {
  nom: NOM_CLIENTE,
  civilite: "mme",
  adresse: ADRESSE,
  telephone: "06 00 00 00 02",
  email: "sophie.garnier@exemple.test",
});
// Quatre jours pleins, huit demi-journées : la pose en tire ses créneaux.
const chantier = await creerChantier(ctx, { nom: "Terrasse Garnier", clientId: client.id, adresseChantier: ADRESSE, dureeDemiJournees: 8 });
// 2 000 € HT à 10 % et 666,67 € HT à 20 % : 3 000 € TTC, le chiffre de sa question.
await ajouterLignePrix(ctx, chantier.id, "Terrassement et dalle béton, 25 m²", "2000.00", { quantite: "1", prixUnitaire: "2000.00", tauxTva: "10.00" });
await ajouterLignePrix(ctx, chantier.id, "Carrelage extérieur", "666.67", { quantite: "1", prixUnitaire: "666.67", tauxTva: "20.00" });
const devis = await getOuCreerDevisBrouillon(ctx, chantier.id);
await envoyerDevis(ctx, devis.id);
await planifierChantier(ctx, chantier.id, AUJOURDHUI, { demi: "matin" });

/** Ce que la 2 écrirait : la facture née avant le dernier jour ne pose pas la fin du chantier. */
const commeLaDeux = () =>
  withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.update(chantiers).set({ termineAt: null }).where(eq(chantiers.id, chantier.id)).returning({ id: chantiers.id })
  );

// ─── Les écrans ─────────────────────────────────────────────────────────────
const nav = await lancer();
// Les feuilles de chaque écran, entières : une règle `@media` court sur plusieurs
// lignes, la couper en lignes la briserait.
const css = new Map<string, string>();
try {
  const contexte: BrowserContext = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page: Page = await contexte.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', motDePasse);
  await page.click('button[type="submit"]');
  await page.waitForURL((u: URL) => !u.pathname.startsWith("/login"), { timeout: 90_000 });
  await page.waitForLoadState("networkidle");

  const aller = async (adresse: string, attendre: string) => {
    await page.goto(adresse, { waitUntil: "networkidle", timeout: 180_000 });
    // Un compte neuf accepte d'abord les conditions, puis revient où il allait.
    for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
      const cases = page.locator('input[type="checkbox"]');
      for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
      await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(800);
      await page.goto(adresse, { waitUntil: "networkidle", timeout: 180_000 });
    }
    // Absent, l'écran se garde : il dit ce qui manquait.
    await page.locator(attendre).first().waitFor({ timeout: 60_000 }).catch(async (e: Error) => {
      await page.screenshot({ path: `${S}/attendu-absent.png`, fullPage: true });
      throw e;
    });
    await page.waitForTimeout(900);
  };
  const figer = async (nom: string, pleinePage = true) => {
    // Chaque écran apporte ses feuilles : Next peut les découper par route.
    const siennes = await feuilles(page, contexte);
    if (!css.has(siennes)) css.set(siennes, nom);
    writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    await page.screenshot({ path: `${S}/${nom}.png`, fullPage: pleinePage });
  };
  const PLANNING = `${BASE}/planning`;
  const TERMINES = `${BASE}/termines`;
  const ligneDuChantier = () => page.locator('button[aria-label^="Ouvrir le chantier"]').first();
  const ouvrirSaFeuille = async () => {
    await ligneDuChantier().scrollIntoViewIfNeeded();
    await ligneDuChantier().click();
    await page.locator('[data-atlas="feuille-chantier-nom"]').waitFor({ timeout: 30_000 });
    await page.waitForTimeout(900);
  };

  // 1. Lundi, jour 1 : le chantier au planning, sur ses quatre jours.
  await aller(PLANNING, '[data-atlas="ligne-planifiee"]');
  await figer("planning-avant");
  await ouvrirSaFeuille();
  await figer("portes-avant", false);

  // 2. Terminés, « Créer une facture », son nom : Cause la reconnaît.
  await aller(TERMINES, '[data-atlas="creer-une-facture"]');
  await figer("termines-avant");
  await page.click('[data-atlas="creer-une-facture"]');
  await page.waitForURL(/\/chantiers\/nouveau/, { timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  await page.fill('input[placeholder="Bernard"]', NOM_CLIENTE);
  await page.waitForSelector('[data-atlas="client-reconnu"]', { timeout: 30_000 });
  await page.waitForTimeout(900);
  await figer("creer");

  // 3. Sa facture, née du devis : « Facture d'acompte », 700, Virement.
  await page.click('[data-atlas="action-facture-directe"]');
  await page.waitForURL(/\/chantiers\/[^/]+\/facture$/, { timeout: 60_000 });
  await page.locator('[data-atlas="faire-une-facture-d-acompte"]').waitFor({ timeout: 60_000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(900);
  await figer("facture");
  await page.locator('[data-atlas="faire-une-facture-d-acompte"]').scrollIntoViewIfNeeded();
  await page.click('[data-atlas="faire-une-facture-d-acompte"]');
  await page.fill('input[aria-label="Montant reçu"]', "700");
  await page.waitForTimeout(900);
  await figer("feuille", false);
  await page.click('[data-atlas="tuile-moyen"][data-moyen="virement"]');
  await page.locator('[data-atlas="facture-d-acompte-du-reglement"]').waitFor({ timeout: 60_000 });
  await page.waitForTimeout(900);
  await figer("facture-faite");

  // 4. Aujourd'hui : la facture née a terminé le chantier.
  await aller(PLANNING, 'h1:has-text("Planning")');
  await figer("planning-auj");
  await aller(TERMINES, '[data-atlas="creer-une-facture"]');
  await figer("termines-auj");

  // 5. La 2 : le même chantier, sa fin pas posée.
  const remis = await commeLaDeux();
  if (remis.length !== 1) throw new Error("La fin du chantier ne s'efface pas : la RLS ne voit pas la ligne.");
  await aller(PLANNING, '[data-atlas="ligne-planifiee"]');
  await figer("planning-deux");
  await ouvrirSaFeuille();
  await figer("portes-deux", false);
  await aller(TERMINES, '[data-atlas="creer-une-facture"]');
  await figer("termines-deux");
} finally {
  await nav.close();
}
await pool.end();
writeFileSync(`${S}/css.txt`, [...css.keys()].join("\n"));
console.log(`Feuilles distinctes : ${[...css.values()].join(", ")}`);
writeFileSync(`${S}/donnees.json`, JSON.stringify({ jours: JOURS, chantier: "Terrasse Garnier", cliente: NOM_CLIENTE }));
console.log(`Figé : ${S} (${email})`);
