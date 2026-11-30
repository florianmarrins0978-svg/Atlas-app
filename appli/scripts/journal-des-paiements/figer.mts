// Fige les vrais écrans de la planche du journal des paiements
// (`appli/soignee/journal-des-paiements.html`) : une facture de 1 440 € en
// attente dans Ma TVA, le geste « J'ai reçu une partie » joué pour de vrai,
// l'acompte retiré, puis Réglages et Mes données. La facture se pose par les
// dépôts de l'appli. Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… npx tsx appli/scripts/journal-des-paiements/figer.mts <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { eq } from "drizzle-orm";
import { db, pool } from "../../../src/server/db/client";
import { users, membresEntreprise } from "../../../src/server/db/schema";
import * as clientsRepo from "../../../src/server/repositories/clients";
import * as chantiersRepo from "../../../src/server/repositories/chantiers";
import * as devisRepo from "../../../src/server/repositories/devis";
import * as prixRepo from "../../../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../../../src/server/repositories/factures";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });
const [demo] = await db.select().from(users).where(eq(users.email, "demo@atlas.local")).limit(1);
if (!demo) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
const [m] = await db.select({ e: membresEntreprise.entrepriseId }).from(membresEntreprise).where(eq(membresEntreprise.utilisateurId, demo.id)).limit(1);
const ctx = { utilisateurId: demo.id, entrepriseId: m!.e };
// Une seule facture en attente : celle de la planche, en tête de la liste.
const { rows: deja } = await pool.query("SELECT count(*)::int AS n FROM factures WHERE statut = 'emise' AND client_nom = 'M. Lefèvre'");
if (deja[0].n === 0) {
  const client = await clientsRepo.creerClient(ctx, { nom: "M. Lefèvre", telephone: "06 79 98 45 14" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Taille de haie, Lefèvre", clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de haie de thuyas", "456.00", { quantite: "38", prixUnitaire: "12.00", unite: "ml" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Évacuation des déchets verts", "744.00");
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  await emettreFacture(ctx, (await terminerChantier(ctx, chantier.id)).id);
}
// Rejouée, la planche repart d'une facture sans règlement ni trace.
await pool.query("DELETE FROM paiements_facture WHERE facture_id IN (SELECT id FROM factures WHERE client_nom = 'M. Lefèvre')");
await pool.query("DELETE FROM reglements_retires WHERE facture_id IN (SELECT id FROM factures WHERE client_nom = 'M. Lefèvre')");
await pool.end();

const { nav, contexte, page } = await ouvrir();
const garder = async (nom: string) => writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
try {
  await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
  const carte = page.locator("li", { hasText: "M. Lefèvre" }).filter({ has: page.locator('[data-atlas="noter-un-reglement"]') }).first();
  await carte.waitFor();
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await garder("1-attente");
  await carte.locator('[data-atlas="noter-un-reglement"]').click();
  await carte.locator('input[aria-label="Montant reçu, en euros"]').fill("500,00");
  await carte.locator('[data-atlas="moyen-du-reglement"]').selectOption("especes");
  await page.waitForTimeout(300);
  await garder("2-saisie");
  await carte.getByRole("button", { name: "Enregistrer ce règlement" }).click();
  await page.locator("li", { hasText: "Acompte payé le" }).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
  await garder("3-acompte");
  await page.locator('button[aria-label^="Retirer le règlement"]').first().click();
  await page.locator('[data-atlas="reglement-retire"]').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
  await garder("4-retire");
  await page.goto(`${BASE}/reglages`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  writeFileSync(`${S}/css-reglages.txt`, await feuilles(page, contexte));
  await garder("5-reglages");
  await page.goto(`${BASE}/reglages/donnees`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  writeFileSync(`${S}/css-donnees.txt`, await feuilles(page, contexte));
  await garder("6-donnees");
} finally {
  await nav.close();
}
