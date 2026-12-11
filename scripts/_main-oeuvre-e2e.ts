import type { Page } from "playwright";

/**
 * Oublier le choix de main d'œuvre que le compte a retenu, pour que la carte
 * « main d'œuvre » de la dictée se rouvre.
 *
 * **La question ne se pose plus après trois fois le même choix** (`modeRetenu`,
 * `src/lib/main-oeuvre-dictee.ts`) : c'est sa règle, et elle est juste. Mais
 * les suites de la batterie y répondent toutes sur le même compte de
 * démonstration : à la troisième réponse « Répartis » d'affilée, la carte ne
 * s'ouvrait plus, et `test-main-oeuvre-sur-une-ligne-e2e` attendait soixante
 * secondes une carte qui ne viendrait jamais. Rouge dans chaque batterie, verte
 * jouée seule : elle dépendait de ce que les suites d'avant avaient répondu
 * (reproduit le 11 décembre 2026 : trois fois `test-main-oeuvre-barre-e2e`,
 * puis elle).
 *
 * Toute suite qui a besoin de la carte appelle ceci avant de la demander : une
 * seule écriture de la règle, sinon la suivante oubliera la copie.
 */
export async function oublierLeChoixDeMainOeuvre(
  base: { query: (texte: string, valeurs: unknown[]) => Promise<unknown> },
  entrepriseId: string
): Promise<void> {
  await base.query(`DELETE FROM precisions_chantier WHERE entreprise_id = $1 AND sujet = 'main-oeuvre'`, [entrepriseId]);
}

/**
 * Poser, par la feuille « Main d'œuvre » du devis (planche du 1er novembre
 * 2026), une main d'œuvre d'UNE journée d'UN homme au prix donné : le montant
 * de la ligne vaut alors ce prix, et les suites qui comptaient sur « main
 * d'œuvre 500 € » gardent leur arithmétique. La feuille doit être ouverte.
 *
 * Écrit une fois pour les suites qui en ont besoin : deux boucles recopiées
 * divergent au premier remaniement de la feuille (`CLAUDE.md` §3).
 */
export async function poserUneJourneeA(page: Page, prix: string): Promise<void> {
  await page.locator('[data-atlas="feuille-mo"]').waitFor();
  const moinsHommes = page.locator('[data-atlas="mo-hommes-moins"]');
  while (await moinsHommes.isEnabled()) await moinsHommes.click();
  const duree = page.locator('[data-atlas="mo-duree"]');
  for (let essai = 0; essai < 400; essai++) {
    const lue = ((await duree.textContent()) ?? "").trim();
    if (lue === "1 journée") break;
    await page.click(lue.startsWith("½") ? '[data-atlas="mo-duree-plus"]' : '[data-atlas="mo-duree-moins"]');
  }
  await page.fill('[data-atlas="mo-tarif"]', prix);
  await page.click('[data-atlas="mo-valider"]');
}
