import type { Page } from "playwright";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE, ACCUEIL_EXACT } from "./_adresse";

const BASE = ADRESSE;

/**
 * Un chantier à la suite, son devis parti, puis l'écran de sa facture, créée
 * et pas encore envoyée. Rend l'identifiant du chantier.
 *
 * **Pourquoi la suite ne prend plus un chantier de démonstration — 15 décembre
 * 2026.** Depuis « Envoyer en PDF », le premier appui sur la pastille du PDF
 * ARRÊTE la facture, et l'arrêt fait passer son chantier dans « Terminés ».
 * Neuf suites empruntent un chantier du jeu de démonstration au devis parti
 * (`statut = 'envoye' LIMIT 1`) : l'arrêter sous leurs pieds les ferait
 * tomber, dans l'ordre de la batterie et jamais jouées seules.
 *
 * Le client a un numéro et le chantier une adresse : c'est une mention de la
 * facture, sans laquelle l'arrêt refuse (242 nonies A, I-2°). **Sans code
 * postal par défaut** : une Factur-X exige le sien, et la suite qui la juge
 * (`test-facture-x-de-l-ecran-e2e.ts`) le donne.
 *
 * `surLeDevis` joue sur le devis écrit, avant qu'il parte, et y laisse la page
 * rechargée : la case Réf. d'une ligne s'y tape (`test-facture-en-cases-e2e`).
 */
export async function factureNeuve(
  page: Page,
  nomClient: string,
  { adresse = "10 rue des Lilas, Nantes", surLeDevis }: { adresse?: string; surLeDevis?: (chantierId: string) => Promise<void> } = {}
): Promise<string> {
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.getByLabel(/Nom du client/i).fill(nomClient);
  await page.fill('input[placeholder="06 12 34 56 78"]', "06 55 44 33 22");
  await page.fill('[placeholder="12 rue des Lilas, Nantes"]', adresse);
  const chantierId = await creerPuisFiche(page, BASE);

  await page.goto(`${BASE}/chantiers/${chantierId}/devis-complet`, { waitUntil: "networkidle" });
  await page.waitForSelector("text=Total TTC", { timeout: 60_000 });
  await page.getByLabel("Description 1").fill("Tonte et ramassage");
  await page.getByLabel("Prix unitaire 1").fill("420");
  await page.getByLabel("Description 1").click();
  await page.waitForTimeout(1200);
  await page.goto(`${BASE}/chantiers/${chantierId}/devis-complet`, { waitUntil: "networkidle" });
  if (surLeDevis) await surLeDevis(chantierId);
  await page.getByRole("button", { name: "Choisir la date" }).click();
  await page.waitForSelector('[data-atlas="invite-dates"]', { timeout: 30_000 });
  await page.getByRole("button", { name: "Envoyer le devis" }).click();
  await page.waitForURL(ACCUEIL_EXACT, { timeout: 30_000 });

  await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
  const creer = page.getByRole("button", { name: /Créer la facture/i });
  if (await creer.count()) await creer.click();
  await page.waitForSelector('[data-atlas="telecharger-facture"]', { timeout: 60_000 });
  return chantierId;
}
