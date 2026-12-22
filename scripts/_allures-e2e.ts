import type { Page } from "playwright";
import type { Pool } from "pg";
import type { Allure } from "../src/lib/allure-documents";

/** Ce que l'écran de l'allure garde pour un document du compte de démonstration, ou `null` sans ligne (migration 0253). */
export async function allureReglee(pool: Pool, document: "devis" | "facture", etat: "brouillon" | "valide" = "brouillon") {
  const { rows } = await pool.query<{ reglages: { allure: Allure | null } }>(
    `SELECT reglages FROM allures_documents
      WHERE entreprise_id = (SELECT id FROM entreprises ORDER BY created_at LIMIT 1) AND document = $1 AND etat = $2`,
    [document, etat]
  );
  return rows[0]?.reglages.allure ?? null;
}

/** Touche la barre du bas, qui doit porter ce mot, et attend que le serveur l'ait faite. */
export async function valider(page: Page, mot: string): Promise<void> {
  const barre = page.locator('[data-atlas="barre-enregistrer"] button');
  await barre.filter({ hasText: mot }).waitFor({ timeout: 20_000 });
  await barre.click();
  await barre.filter({ hasText: "Enregistré" }).waitFor({ timeout: 20_000 });
}
