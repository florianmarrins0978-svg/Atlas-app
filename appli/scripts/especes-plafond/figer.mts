// Fige le vrai écran « Reçu un paiement » d'une facture de 1 440 € TTC, pour
// la planche des espèces au-delà de 1 000 € (`appli/soignee/especes-plafond.html`).
// La facture se pose par les dépôts de l'appli, comme `test-avoir-et-non-payee-e2e.ts`.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… npx tsx appli/scripts/especes-plafond/figer.mts <dossier>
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
const client = await clientsRepo.creerClient(ctx, { nom: "Mme Garnier", telephone: "06 79 98 45 14" });
const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Taille de haie, Garnier", clientId: client.id });
await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de haie de thuyas", "456.00", { quantite: "38", prixUnitaire: "12.00", unite: "ml" });
await prixRepo.ajouterLignePrix(ctx, chantier.id, "Évacuation des déchets verts", "744.00");
const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
await devisRepo.envoyerDevis(ctx, devis.id);
await emettreFacture(ctx, (await terminerChantier(ctx, chantier.id)).id);
await pool.end();

const { nav, contexte, page } = await ouvrir();
const garder = async (nom: string) => writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
try {
  await page.goto(`${BASE}/chantiers/${chantier.id}/facture/paiement`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-atlas="paiement-montant"]');
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await garder("1-cheque");
  await page.click('[data-atlas="paiement-moyen-especes"]');
  await page.waitForTimeout(500);
  await garder("2-especes");
} finally {
  await nav.close();
}
