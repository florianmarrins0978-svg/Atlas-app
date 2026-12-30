// Fige les VRAIS écrans de `appli/soignee/chantier-fini.html`.
//
// Sa demande du 30 décembre 2026 : *« Fait moi une planche avec le bouton
// chantier fini »*. Depuis sa 2 (la facture ouverte avant le dernier jour ne
// termine plus le chantier, `claude/festive-fermi-ihaz9x`), un chantier fini
// plus tôt garde ses jours au planning, et reste hors de Terminés, jusqu'à son
// dernier jour, à moins que sa facture ne parte.
//
// Un compte d'essai se crée, ses conditions acceptées en base comme le font
// les suites (rien ne se vide) : « Atelier Démo », une cliente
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
import { documentsAAccepter, enregistrerAcceptations } from "../../../src/server/repositories/documents-legaux";
import { creerClient } from "../../../src/server/repositories/clients";
import { creerChantier, planifierChantier } from "../../../src/server/repositories/chantiers";
import { ajouterLignePrix } from "../../../src/server/repositories/lignes-prix";
import { getOuCreerDevisBrouillon, envoyerDevis } from "../../../src/server/repositories/devis";
import { withEntreprise } from "../../../src/server/db/with-entreprise";
import { chantiers, creneauxChantier, factures } from "../../../src/server/db/schema";
import { jourIso, jourDeLaSemaine, numeroDuJour } from "../../../src/lib/jour";
import { lendemain } from "../../../src/lib/dates-du-mois";
import { ajouterJours } from "../../../src/lib/disponibilites";
import { enCapitale } from "../../../src/lib/capitale";
import { pool } from "../../../src/server/db/client";
import { mettreEnRegle } from "../../../scripts/_entreprise-en-regle";
import { poserLeMotDePasse } from "../../../scripts/_test-db";
import { lancer, feuilles, corps, BASE, entrer, aller, auRepos } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });

const AUJOURDHUI = jourIso(new Date());
const rangDuJour = new Date(`${AUJOURDHUI}T12:00:00Z`).getUTCDay();
if (rangDuJour !== 3 && rangDuJour !== 4) {
  throw new Error(`La planche raconte le troisième de quatre jours d'affilée (${AUJOURDHUI}) : à figer un mercredi ou un jeudi.`);
}
const avant = (jour: string, n: number) => jourIso(ajouterJours(new Date(`${jour}T12:00:00Z`), -n));
const PREMIER = avant(AUJOURDHUI, 2);
const JOURS = [PREMIER, avant(AUJOURDHUI, 1), AUJOURDHUI, lendemain(AUJOURDHUI)];
// Les mots des jours, écrits par `src/lib` : le composeur, en JavaScript seul,
// les reçoit tout faits plutôt que de recopier la table des jours.
const enMots = (jour: string) => ({ jour: jourDeLaSemaine(jour), court: `${jourDeLaSemaine(jour)} ${numeroDuJour(jour)}` });
const MOTS = {
  premier: enMots(JOURS[0]),
  aujourdhui: { ...enMots(AUJOURDHUI), capitale: enCapitale(jourDeLaSemaine(AUJOURDHUI)) },
  dernier: { ...enMots(JOURS[3]), capitale: enCapitale(jourDeLaSemaine(JOURS[3])), courtCapitale: enCapitale(enMots(JOURS[3]).court) },
};

// ─── Le compte d'essai ──────────────────────────────────────────────────────
// Le chemin des suites (`creerEntreprise`), sans abonnement : la porte
// d'inscription pose un essai, que la base d'essai peut juger fini.
const email = `planche-chantier-fini-${Date.now()}@cause.test`;
const motDePasse = "trois-mots-tres-courts";
const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Démo" }, { email });
await poserLeMotDePasse(utilisateurId, motDePasse);
const ctx = { utilisateurId, entrepriseId: entreprise.id };
await entreprisesRepo.mettreAJourEntreprise(ctx, { regimeTva: "assujettie" });
const aAccepter = await documentsAAccepter(ctx.utilisateurId);
if (aAccepter.length) {
  await enregistrerAcceptations(ctx.utilisateurId, aAccepter.map((d) => d.id), {
    adresseIp: "127.0.0.1", agentUtilisateur: "planche", formuleAcceptee: null,
  });
}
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
 * Les écrans qui suivraient le bouton, obtenus du code d'aujourd'hui : le
 * chantier fini aujourd'hui et sa facture datée d'aujourd'hui, ce que
 * `terminerChantier(…, { realise: true })` écrit déjà sur la branche de sa 2
 * (« Le chantier est réalisé ? ») ; ce dossier part de `main`, qui ne l'a pas,
 * d'où l'écriture à la main. Ses demi-journées à venir sont retirées et sa durée
 * ramenée à ce qu'il a occupé, parce que le code d'aujourd'hui peint encore
 * tous les jours d'un chantier commencé : le bouton codé ne les effacera pas,
 * il cessera de les peindre et de les compter, pour que le geste se défasse
 * (`docs/lot-planche-chantier-fini.md`).
 */
const commeApresLeBouton = () =>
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
  const fait = await commeApresLeBouton();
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
writeFileSync(`${S}/donnees.json`, JSON.stringify({ jours: JOURS, mots: MOTS, chantier: "Terrasse Garnier", cliente: NOM_CLIENTE }));
console.log(`Figé : ${S} (${email})`);
