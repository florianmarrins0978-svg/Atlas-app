import { lancerNavigateur } from "./e2e-browser";
import { devices, type Page } from "playwright";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import { ecrituresDeLEcran } from "./_reseau-du-telephone-e2e";

// **« Heures des rappels », dans Réglages, Notifications.**
//
// ─────────────────────────────────────────────────────────────────────────────
// Sa demande du 16 décembre 2026 : *« je veux bien un réglage heure des rappels
// dans réglage notification, comme ça eux ils choisiront. Sinon par défaut tu
// peux laisser 20h 8h »*. Sa planche (`appli/heures-des-rappels.html`), puis le
// 20 : *« je veux pas de limite de temps pour les rappels, les utilisateurs
// choisiront d'eux même »*. Codé le 21.
//
// `test-notifications-telephone.ts` tient la règle, `-db` la tournée ; celui-ci
// tient le RACCORD, par ses gestes à lui :
//   1. la ligne n'existe pas tant que la tournée n'a rien à faire sonner ;
//   2. dès qu'un rappel sonne, elle est là, la dernière de « Ce que vous
//      réglez », de 8 h à 20 h, et la phrase dit qu'ils attendent 8 h ;
//   3. un « plus tôt » depuis 0 h donne 23 h : aucune limite ;
//   4. ce qu'il règle tient au rechargement, et en base ;
//   5. une fin égale au début dit « Toute la journée. » ;
//   6. des touches rapides, sans attendre le serveur, ne perdent aucun pas :
//      ni sur les heures, ni sur le délai d'un rappel (vu le 21 décembre 2026,
//      douze « plus tard » menaient à 0 h au lieu de 8 h) ;
//   7. le rappel coupé, la ligne s'efface.
//
// **Le choix des types se pose en base, pas par l'interrupteur
// « Notification »** : le banc des suites n'a pas de clés de notification
// (`env.vapid`), si bien que cet interrupteur y reste grisé, comme sur un
// serveur sans clés. Ce que ce lot ajoute, les heures et l'apparition de leur
// ligne, se joue entièrement par l'écran.

const BASE = ADRESSE;
const ECRAN_DU_PATRON = devices["iPhone 13"];
const LIGNE = '[data-atlas="heures-des-rappels"]';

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

async function heuresEnBase(entreprise: string): Promise<{ debut: number; fin: number }> {
  const { rows } = await pool.query(
    "SELECT rappels_heure_debut AS debut, rappels_heure_fin AS fin FROM entreprises WHERE id = $1",
    [entreprise]
  );
  if (rows.length !== 1) throw new Error("l'entreprise de démonstration est introuvable en base");
  return rows[0];
}

/** Ce que la ligne affiche, lu à l'écran. */
async function lue(page: Page) {
  const ligne = page.locator(LIGNE);
  return {
    debut: (await ligne.locator('[data-atlas="heure-debut"]').innerText()).replace(/\s+/g, " "),
    fin: (await ligne.locator('[data-atlas="heure-fin"]').innerText()).replace(/\s+/g, " "),
    phrase: (await ligne.locator('[data-atlas="heures-phrase"]').innerText()).replace(/\s+/g, " ").trim(),
  };
}

/** Un geste, puis l'écriture du serveur : la ligne ne se relit qu'une fois l'action revenue. */
async function toucher(page: Page, libelle: string, fois = 1) {
  for (let i = 0; i < fois; i++) {
    const reponse = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/reglages/notifications"));
    await page.getByRole("button", { name: libelle, exact: true }).click();
    await reponse;
  }
}

async function main() {
  console.log("=== Les heures des rappels ===\n");

  const { rows } = await pool.query(
    `SELECT m.entreprise_id AS id, e.notifications_telephone AS choix, e.rappel_devis_sans_reponse_jours AS delai
       FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id JOIN entreprises e ON e.id = m.entreprise_id
      WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  if (rows.length !== 1) throw new Error("Montage : le compte de démonstration n'a pas d'entreprise.");
  const entreprise: string = rows[0].id;
  const avant = { choix: rows[0].choix as string[], delai: rows[0].delai as number | null, ...(await heuresEnBase(entreprise)) };

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await contexte.newPage();
  const ecritures = ecrituresDeLEcran(page, "/reglages/notifications");
  try {
    // Le point de départ de tout le monde : seules les réponses sonnent, et
    // « Devis sans réponse » est allumé.
    await pool.query(
      `UPDATE entreprises SET notifications_telephone = ARRAY['reponse-devis']::text[],
              rappel_devis_sans_reponse_jours = 7, rappels_heure_debut = 8, rappels_heure_fin = 20
        WHERE id = $1`,
      [entreprise]
    );

    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    await page.goto(`${BASE}/reglages/notifications`, { waitUntil: "networkidle" });
    await cas("par défaut, seules les réponses sonnent, à l'instant : pas de ligne des heures", async () => {
      if ((await page.locator('[data-atlas="rappel-nom"]').count()) === 0) throw new Error("l'écran des rappels ne s'est pas ouvert");
      if ((await page.locator(LIGNE).count()) !== 0) throw new Error("la ligne des heures est là alors que rien ne sonne en tournée");
    });

    await pool.query(
      `UPDATE entreprises SET notifications_telephone = ARRAY['reponse-devis', 'devis-sans-reponse']::text[] WHERE id = $1`,
      [entreprise]
    );
    await page.reload({ waitUntil: "networkidle" });
    await cas("un rappel sonne : la ligne est la dernière de « Ce que vous réglez », de 8 h à 20 h", async () => {
      if ((await page.locator(LIGNE).count()) !== 1) throw new Error("la ligne des heures n'est pas apparue");
      const place = await page.locator(LIGNE).evaluate((ligne) => ({
        derniere: ligne.nextElementSibling === null,
        paquet: ligne.closest("section")?.querySelector("h2")?.textContent?.trim() ?? null,
      }));
      if (place.paquet !== "Ce que vous réglez") throw new Error(`la ligne est sous « ${place.paquet} »`);
      if (!place.derniere) throw new Error("la ligne n'est pas la dernière du paquet");
      const vu = await lue(page);
      if (vu.debut !== "8 h" || vu.fin !== "20 h") throw new Error(`« ${vu.debut} » à « ${vu.fin} » au lieu de 8 h à 20 h`);
      if (vu.phrase !== "Hors de ces heures, ils attendent 8 h.") throw new Error(`la phrase dit « ${vu.phrase} »`);
    });

    await cas("aucune limite : neuf « plus tôt » depuis 8 h font le tour par 0 h jusqu'à 23 h", async () => {
      await toucher(page, "Commencer une heure plus tôt", 9);
      const vu = await lue(page);
      if (vu.debut !== "23 h") throw new Error(`le début affiche « ${vu.debut} »`);
      if (vu.phrase !== "Hors de ces heures, ils attendent 23 h.") throw new Error(`la phrase dit « ${vu.phrase} »`);
      const enBase = await heuresEnBase(entreprise);
      if (enBase.debut !== 23 || enBase.fin !== 20) throw new Error(`la base garde ${JSON.stringify(enBase)}`);
    });

    await cas("ce qu'il a réglé tient au rechargement", async () => {
      await page.reload({ waitUntil: "networkidle" });
      const vu = await lue(page);
      if (vu.debut !== "23 h" || vu.fin !== "20 h") throw new Error(`« ${vu.debut} » à « ${vu.fin} » après rechargement`);
    });

    await cas("une fin égale au début : « Toute la journée. »", async () => {
      await toucher(page, "Finir une heure plus tard", 3);
      const vu = await lue(page);
      if (vu.fin !== "23 h") throw new Error(`la fin affiche « ${vu.fin} »`);
      if (vu.phrase !== "Toute la journée.") throw new Error(`la phrase dit « ${vu.phrase} »`);
      const enBase = await heuresEnBase(entreprise);
      if (enBase.debut !== 23 || enBase.fin !== 23) throw new Error(`la base garde ${JSON.stringify(enBase)}`);
    });

    await cas("douze « plus tard » d'affilée, sans attendre le serveur : de 23 h à 11 h, aucun pas perdu", async () => {
      await ecritures.ralentir();
      const plusTard = page.getByRole("button", { name: "Finir une heure plus tard", exact: true });
      for (let i = 0; i < 12; i++) await plusTard.click();
      await ecritures.auCalme();
      const vu = await lue(page);
      if (vu.fin !== "11 h") throw new Error(`la fin affiche « ${vu.fin} » au lieu de 11 h : des touches se sont perdues`);
      const enBase = await heuresEnBase(entreprise);
      if (enBase.fin !== 11) throw new Error(`la base garde ${JSON.stringify(enBase)}`);
    });

    await cas("douze « Un jour de plus » d'affilée sur « Devis sans réponse » : de 7 à 19 jours", async () => {
      const rangee = page.locator("div.relative.pb-4", {
        has: page.locator('[data-atlas="rappel-nom"]', { hasText: /^Devis sans réponse$/ }),
      });
      const plus = rangee.getByRole("button", { name: "Un jour de plus", exact: true });
      for (let i = 0; i < 12; i++) await plus.click();
      await ecritures.auCalme();
      const champ = await rangee.locator('input[inputmode="numeric"]').inputValue();
      if (champ !== "19") throw new Error(`le délai affiche ${champ} au lieu de 19 : des touches se sont perdues`);
      const { rows } = await pool.query("SELECT rappel_devis_sans_reponse_jours AS n FROM entreprises WHERE id = $1", [entreprise]);
      if (rows[0].n !== 19) throw new Error(`la base garde ${rows[0].n} jours`);
    });

    await cas("le rappel coupé, plus rien ne sonne en tournée : la ligne s'efface", async () => {
      const reponse = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/reglages/notifications"));
      await page.getByRole("switch", { name: "Devis sans réponse", exact: true }).click();
      await reponse;
      if ((await page.locator(LIGNE).count()) !== 0) throw new Error("la ligne des heures reste alors qu'aucun rappel ne sonne");
    });
  } finally {
    await contexte.close();
    await navigateur.close();
    await pool.query(
      `UPDATE entreprises SET notifications_telephone = $2::text[], rappel_devis_sans_reponse_jours = $3,
              rappels_heure_debut = $4, rappels_heure_fin = $5
        WHERE id = $1`,
      [entreprise, avant.choix, avant.delai, avant.debut, avant.fin]
    );
  }

  await pool.end();
  if (echecs > 0) {
    console.error(`\n${echecs} échec(s)`);
    process.exit(1);
  }
  console.log("\nTout est vert.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
