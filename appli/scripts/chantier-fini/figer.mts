// Fige les VRAIS écrans de `appli/soignee/chantier-fini.html`.
//
// Sa demande du 30 décembre 2026 : *« Fait moi une planche avec le bouton
// chantier fini »*. Depuis sa 2 (la facture ouverte avant le dernier jour ne
// termine plus le chantier, `claude/festive-fermi-ihaz9x`), un chantier fini
// plus tôt ne se termine que par l'envoi de sa facture : sans elle, il garde
// ses jours au planning jusqu'au dernier, et Terminés ne le montre pas.
//
// Un compte d'essai se crée (rien ne se vide) : « Atelier Démo », une cliente
// particulière, un devis parti, le chantier posé quatre jours dont aujourd'hui
// est le troisième. Sa facture s'ouvre à l'écran, comme il le ferait :
// « Créer une facture », son nom, « Facture d'acompte », 700 €, Virement. Puis
// les écrans d'aujourd'hui, et ceux que le bouton laisserait : le même
// chantier, fini aujourd'hui, ses jours à venir rendus, sa facture datée
// d'aujourd'hui (`CLAUDE.md` §3 bis : seul le changement s'ajoute).
//
// Le serveur sert la branche du lot de la facture d'acompte pour tous : sur
// `main`, « Facture d'acompte » n'existe pas encore, et le script s'arrête sur
// son attente.
// Usage (aujourd'hui doit être un mercredi ou un jeudi : quatre jours sans
// week-end, dont aujourd'hui est le troisième) :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… DATABASE_ADMIN_URL=… npx tsx appli/scripts/chantier-fini/figer.mts <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { and, eq, gt, sql } from "drizzle-orm";
import type { Page, BrowserContext } from "playwright";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import { creerClient } from "../../../src/server/repositories/clients";
import { creerChantier, planifierChantier } from "../../../src/server/repositories/chantiers";
import { ajouterLignePrix } from "../../../src/server/repositories/lignes-prix";
import { getOuCreerDevisBrouillon, envoyerDevis } from "../../../src/server/repositories/devis";
import { withEntreprise } from "../../../src/server/db/with-entreprise";
import { chantiers, creneauxChantier, factures } from "../../../src/server/db/schema";
import { jourIso } from "../../../src/lib/jour";
import { lendemain } from "../../../src/lib/dates-du-mois";
import { pool } from "../../../src/server/db/client";
import { Client } from "pg";
import { hash } from "bcryptjs";
import { mettreEnRegle } from "../../../scripts/_entreprise-en-regle";
import { lancer, feuilles, corps, BASE, entrer, aller, auRepos } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });

const AUJOURDHUI = jourIso(new Date());
const jourDeLaSemaine = new Date(`${AUJOURDHUI}T12:00:00Z`).getUTCDay();
if (jourDeLaSemaine !== 3 && jourDeLaSemaine !== 4) {
  throw new Error(`La planche raconte le troisième de quatre jours d'affilée (${AUJOURDHUI}) : à figer un mercredi ou un jeudi.`);
}
const avant = (jour: string, n: number) => {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return jourIso(d);
};
const PREMIER = avant(AUJOURDHUI, 2);
const JOURS = [PREMIER, avant(AUJOURDHUI, 1), AUJOURDHUI, lendemain(AUJOURDHUI)];

// ─── Le compte d'essai ──────────────────────────────────────────────────────
const proprietaire = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
await proprietaire.connect();
const email = `planche-chantier-fini-${Date.now()}@cause.test`;
const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Démo" }, { email });
const motDePasse = `planche-${utilisateurId}`;
// Sous le propriétaire : `atlas_app` n'a aucun droit sur le condensat (migration 0064).
await proprietaire.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hash(motDePasse, 4), utilisateurId]);
await proprietaire.end();
const ctx = { utilisateurId, entrepriseId: entreprise.id };
await entreprisesRepo.mettreAJourEntreprise(ctx, { regimeTva: "assujettie" });
// Une mention obligatoire absente arrête la pièce, la facture d'acompte comprise.
await mettreEnRegle(ctx);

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
// 2 000 € HT à 10 % et 666,67 € HT à 20 % : 3 000 € TTC, le chiffre de sa question du 27.
await ajouterLignePrix(ctx, chantier.id, "Terrassement et dalle béton, 25 m²", "2000.00", { quantite: "1", prixUnitaire: "2000.00", tauxTva: "10.00" });
await ajouterLignePrix(ctx, chantier.id, "Carrelage extérieur", "666.67", { quantite: "1", prixUnitaire: "666.67", tauxTva: "20.00" });
const devis = await getOuCreerDevisBrouillon(ctx, chantier.id);
await envoyerDevis(ctx, devis.id);
await planifierChantier(ctx, chantier.id, PREMIER, { demi: "matin" });

/**
 * Ce que le bouton écrirait : le chantier fini aujourd'hui, ses demi-journées
 * à venir rendues au planning (il a duré ce qu'il a occupé), sa facture datée
 * d'aujourd'hui.
 */
const commeLeBouton = () =>
  withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const rendus = await tx
      .delete(creneauxChantier)
      .where(and(eq(creneauxChantier.chantierId, chantier.id), gt(creneauxChantier.jour, AUJOURDHUI)))
      .returning({ jour: creneauxChantier.jour });
    const fini = await tx
      .update(chantiers)
      .set({ termineAt: sql`now()`, dureeDemiJournees: 6 })
      .where(eq(chantiers.id, chantier.id))
      .returning({ id: chantiers.id });
    const datee = await tx
      .update(factures)
      .set({ dateTravaux: AUJOURDHUI })
      .where(eq(factures.chantierId, chantier.id))
      .returning({ id: factures.id });
    return { rendus: rendus.length, fini: fini.length, datee: datee.length };
  });

// ─── Les écrans ─────────────────────────────────────────────────────────────
const nav = await lancer();
// Les feuilles de chaque écran, entières : une règle `@media` court sur plusieurs
// lignes, la couper en lignes la briserait.
const css = new Map<string, string>();
try {
  const contexte: BrowserContext = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page: Page = await contexte.newPage();
  await entrer(page, email, motDePasse);

  const figer = async (nom: string, pleinePage = true) => {
    // Chaque écran apporte ses feuilles : Next peut les découper par route.
    const siennes = await feuilles(page, contexte);
    if (!css.has(siennes)) css.set(siennes, nom);
    writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    await page.screenshot({ path: `${S}/${nom}.png`, fullPage: pleinePage });
  };
  const PLANNING = `${BASE}/planning`;
  const TERMINES = `${BASE}/termines`;
  const FACTURE = `${BASE}/chantiers/${chantier.id}/facture`;
  const ouvrirSaFeuille = async () => {
    const ligne = page.locator('button[aria-label^="Ouvrir le chantier"]').first();
    await ligne.scrollIntoViewIfNeeded();
    await ligne.click();
    await page.locator('[data-atlas="feuille-chantier-nom"]').waitFor({ timeout: 30_000 });
    await auRepos(page);
  };

  // 1. Sa facture, ouverte par son nom : « Facture d'acompte », 700, Virement.
  await aller(page, TERMINES, '[data-atlas="creer-une-facture"]', S);
  await page.click('[data-atlas="creer-une-facture"]');
  await page.waitForURL(/\/chantiers\/nouveau/, { timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  await page.fill('input[placeholder="Bernard"]', NOM_CLIENTE);
  await page.waitForSelector('[data-atlas="client-reconnu"]', { timeout: 30_000 });
  await page.click('[data-atlas="action-facture-directe"]');
  await page.waitForURL(/\/chantiers\/[^/]+\/facture$/, { timeout: 60_000 });
  await page.locator('[data-atlas="faire-une-facture-d-acompte"]').waitFor({ timeout: 60_000 });
  await page.waitForLoadState("networkidle");
  await page.locator('[data-atlas="faire-une-facture-d-acompte"]').scrollIntoViewIfNeeded();
  await page.click('[data-atlas="faire-une-facture-d-acompte"]');
  await auRepos(page);
  await page.fill('input[aria-label="Montant reçu"]', "700");
  await auRepos(page);
  await page.click('[data-atlas="tuile-moyen"][data-moyen="virement"]');
  try {
    await page.locator('[data-atlas="facture-d-acompte-du-reglement"]').waitFor({ timeout: 60_000 });
  } catch (e) {
    await page.screenshot({ path: `${S}/acompte-absent.png`, fullPage: true });
    throw e;
  }

  // 2. Aujourd'hui, son troisième jour : rien ne le dit fini.
  await aller(page, FACTURE, '[data-atlas="date-travaux-facture"]', S);
  await figer("facture-avant");
  await aller(page, PLANNING, '[data-atlas="ligne-planifiee"]', S);
  await figer("planning-avant");
  await ouvrirSaFeuille();
  await figer("portes-avant", false);
  await aller(page, TERMINES, '[data-atlas="creer-une-facture"]', S);
  await figer("termines-avant");

  // 3. Ce que le bouton laisserait.
  const fait = await commeLeBouton();
  if (fait.rendus !== 2 || fait.fini !== 1 || fait.datee !== 1) {
    throw new Error(`Le bouton simulé n'a pas touché ce qu'il devait (la RLS voit-elle les lignes ?) : ${JSON.stringify(fait)}`);
  }
  await aller(page, FACTURE, '[data-atlas="date-travaux-facture"]', S);
  await figer("facture-apres");
  await aller(page, PLANNING, 'h1:has-text("Planning")', S);
  await figer("planning-apres");
  await ouvrirSaFeuille();
  await figer("portes-apres", false);
  await aller(page, TERMINES, '[data-atlas="ligne-terminee"]', S);
  await figer("termines-apres");
} finally {
  await nav.close();
}
await pool.end();
writeFileSync(`${S}/css.txt`, [...css.keys()].join("\n"));
console.log(`Feuilles distinctes : ${[...css.values()].join(", ")}`);
writeFileSync(`${S}/donnees.json`, JSON.stringify({ jours: JOURS, chantier: "Terrasse Garnier", cliente: NOM_CLIENTE }));
console.log(`Figé : ${S} (${email})`);
