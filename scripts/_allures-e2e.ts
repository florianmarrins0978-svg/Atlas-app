import type { Page } from "playwright";
import type { Pool } from "pg";
import type { Allure } from "../src/lib/allure-documents";
import type { FormeEnCases } from "../src/lib/tableau-en-cases";

/** Ce que l'écran de l'allure garde pour un document du compte de démonstration, ou `null` sans ligne (migration 0253). */
export async function allureReglee(pool: Pool, document: "devis" | "facture", etat: "brouillon" | "valide" = "brouillon") {
  const { rows } = await pool.query<{ reglages: { allure: Allure | null } }>(
    `SELECT reglages FROM allures_documents
      WHERE entreprise_id = (SELECT id FROM entreprises ORDER BY created_at LIMIT 1) AND document = $1 AND etat = $2`,
    [document, etat]
  );
  return rows[0]?.reglages.allure ?? null;
}

/**
 * Ses documents reviennent à l'allure du jour : aucun brouillon, aucune facture à part, aucune place.
 *
 * Une suite qui règle une allure l'appelle en entrant ET en sortant : la base est la même
 * pour toutes les suites navigateur. Le 22 décembre 2026, la facture restée en Merriweather
 * a fait rougir `test-entreprises-et-sous-traitance-e2e`, dont le lecteur (`_lecteur-pdf-protege.ts`)
 * ne lit pas une police embarquée : il accusait le SIRET, qui était bien sur le PDF.
 */
export async function sansAllure(pool: Pool): Promise<void> {
  await pool.query(`DELETE FROM allures_documents`);
  await pool.query(
    `UPDATE entreprises SET doc_typographie = NULL, doc_fond = NULL, doc_accent = NULL,
            doc_places = NULL, doc_forme = NULL, fond_storage_key = NULL, fond_mime = NULL`
  );
}

/**
 * Son devis dans ce tableau en cases (`null` : la forme Cause), sans passer par
 * « L'allure ». La base est la même pour toutes les suites : qui le pose le
 * rend en sortant.
 */
export async function sonDevisEnCases(pool: Pool, forme: FormeEnCases | null): Promise<void> {
  await pool.query(`UPDATE entreprises SET doc_forme = $1::jsonb WHERE id = (SELECT id FROM entreprises ORDER BY created_at LIMIT 1)`, [forme && JSON.stringify(forme)]);
}

/** Touche la barre du bas, qui doit porter ce mot, et attend que le serveur l'ait faite. */
export async function valider(page: Page, mot: string): Promise<void> {
  const barre = page.locator('[data-atlas="barre-enregistrer"] button');
  await barre.filter({ hasText: mot }).waitFor({ timeout: 20_000 });
  await barre.click();
  await barre.filter({ hasText: "Enregistré" }).waitFor({ timeout: 20_000 });
}
