import { lancerNavigateur } from "./e2e-browser";
import { devices, type Page } from "playwright";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import { entrepriseDeDemonstration, poserEffectif } from "./_effectif-e2e";
import { ecrituresDeLEcran } from "./_reseau-du-telephone-e2e";

// **Les deux compteurs de Réglages, Équipe**, touchés vite.
//
// ─────────────────────────────────────────────────────────────────────────────
// Trouvé le 21 décembre 2026 par la revue du lot « heures des rappels » : le
// défaut que ce lot venait de corriger dans Notifications (douze « plus tard »
// menaient à 0 h au lieu de 8 h) vivait aussi dans « Combien de chantiers par
// jour ? » et « Combien de salariés ? ». Chaque réponse du serveur remettait à
// l'écran le chiffre de SON geste ; le geste suivant repartait de ce chiffre
// périmé, et des pas se perdaient, à l'écran comme en base.
//
// Ce que la suite tient, par ses gestes à lui, sur le réseau d'un téléphone :
//   1. douze « Une équipe de plus » d'affilée, de 1 à 13 ;
//   2. douze « Un salarié de plus » d'affilée, de 0 à 12.
// L'effectif de l'entreprise de démonstration est rendu tel qu'il était.

const BASE = ADRESSE;
// En clair : c'est ainsi que le calcul du niveau sait quelles suites ouvrent cet écran.
const EQUIPE = "/reglages/equipe";
const ECRAN_DU_PATRON = devices["iPhone 13"];

let echecs = 0;

async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Le chiffre que montre le compteur dont « plus » porte ce libellé. */
async function chiffreDuCompteur(page: Page, libellePlus: string): Promise<string> {
  const plus = page.getByRole("button", { name: libellePlus, exact: true });
  return (await plus.locator("..").locator('[aria-live="polite"]').innerText()).trim();
}

async function effectifEnBase(entreprise: string): Promise<{ equipes: number; salaries: number }> {
  const { rows } = await pool.query(
    "SELECT nombre_equipes AS equipes, nombre_salaries AS salaries FROM entreprises WHERE id = $1",
    [entreprise]
  );
  if (rows.length !== 1) throw new Error("l'entreprise de démonstration est introuvable en base");
  return rows[0];
}

async function main() {
  console.log("=== Les compteurs de l'équipe, touchés vite ===\n");

  const entreprise = await entrepriseDeDemonstration(pool);
  const rendreEffectif = await poserEffectif(pool, entreprise, { equipes: 1, salaries: 0 });

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await contexte.newPage();
  const ecritures = ecrituresDeLEcran(page, EQUIPE);
  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    await page.goto(`${BASE}${EQUIPE}`, { waitUntil: "networkidle" });
    await ecritures.ralentir();

    await cas("douze « Une équipe de plus » d'affilée : de 1 à 13, aucun pas perdu", async () => {
      const avant = await chiffreDuCompteur(page, "Une équipe de plus");
      if (avant !== "1") throw new Error(`le compteur part de ${avant} au lieu de 1 : le décor n'a pas pris`);
      const plus = page.getByRole("button", { name: "Une équipe de plus", exact: true });
      for (let i = 0; i < 12; i++) await plus.click();
      await ecritures.auCalme();
      const vu = await chiffreDuCompteur(page, "Une équipe de plus");
      if (vu !== "13") throw new Error(`le compteur affiche ${vu} au lieu de 13 : des touches se sont perdues`);
      const enBase = await effectifEnBase(entreprise);
      if (enBase.equipes !== 13) throw new Error(`la base garde ${enBase.equipes} équipes`);
    });

    await cas("douze « Un salarié de plus » d'affilée : de 0 à 12, aucun pas perdu", async () => {
      const avant = await chiffreDuCompteur(page, "Un salarié de plus");
      if (avant !== "0") throw new Error(`le compteur part de ${avant} au lieu de 0 : le décor n'a pas pris`);
      const plus = page.getByRole("button", { name: "Un salarié de plus", exact: true });
      for (let i = 0; i < 12; i++) await plus.click();
      await ecritures.auCalme();
      const vu = await chiffreDuCompteur(page, "Un salarié de plus");
      if (vu !== "12") throw new Error(`le compteur affiche ${vu} au lieu de 12 : des touches se sont perdues`);
      const enBase = await effectifEnBase(entreprise);
      if (enBase.salaries !== 12) throw new Error(`la base garde ${enBase.salaries} salariés`);
    });
  } finally {
    await contexte.close();
    await navigateur.close();
    await rendreEffectif();
  }

  await pool.end();
  console.log(echecs === 0 ? "\nTout est vert." : `\n${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (err) => {
  console.error("❌", err);
  await pool.end().catch(() => {});
  process.exit(1);
});
