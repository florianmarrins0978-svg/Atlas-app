/**
 * ─── TOUT ÉCRAN REVIENT TEL QU'IL L'A LAISSÉ, PAS SEULEMENT LE DEVIS ────────
 *
 * **Sa demande du 16 décembre 2026 :** *« Il faut corriger le point 1, 2, 3 et
 * 4. En veillant bien à ne pas faire de rustine et à tout corriger à la
 * racine. »* Le point 1 : le défaut du retour, corrigé ce jour-là sur le devis,
 * la facture et l'envoi (`ARCHITECTURE.md` §712, §713), restait entier partout
 * ailleurs. Au RETOUR, Next.js ressort l'écran tel qu'il avait été rendu, tant
 * qu'aucune écriture ne l'a déclaré changé (§391) ; et deux cents actions de
 * l'appli ne déclaraient rien.
 *
 * Deux écrans, pris parmi ceux qui se taisaient, et tous deux vus rouges sur
 * le code d'avant :
 *
 * - **le catalogue** : un mot posé sur une prestation, un autre onglet, le
 *   geste du téléphone, et le mot n'était plus sur sa carte ;
 * - **le message au client** (Réglages) : au retour, l'écran ressortait
 *   l'ancien message du devis, et enregistrer celui de la facture RÉÉCRIVAIT
 *   en base l'ancien message du devis. Une perte en base, sans un mot.
 *
 * La suite fixe la PROMESSE (l'écran et la base au retour), jamais le
 * mécanisme qui la tient : la règle elle-même est tenue sur toutes les actions
 * par `test-ecritures-declarees.ts`.
 */
import assert from "node:assert/strict";
import type { Page } from "playwright";
import { devices } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";
import { MESSAGES_PAR_DEFAUT } from "../src/lib/message-client";

const BASE = ADRESSE;

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Attend que la base ait rattrapé l'écran : l'écriture part à la suite du geste. */
async function quand<T>(lire: () => Promise<T>, vrai: (v: T) => boolean): Promise<T> {
  let v = await lire();
  for (let i = 0; i < 50 && !vrai(v); i++) {
    await new Promise((r) => setTimeout(r, 200));
    v = await lire();
  }
  return v;
}

/**
 * Il quitte l'écran par un onglet du bas, puis revient par le geste du
 * téléphone : c'est le retour du navigateur, celui qui ressort la page gardée.
 */
async function ailleursPuisRetour(page: Page, onglet: string, ici: string) {
  await page.locator(`nav[aria-label="Navigation principale"] a[href="${onglet}"]`).click();
  await page.waitForURL((u) => u.pathname === onglet, { timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  await page.goBack();
  await page.waitForURL((u) => u.pathname === ici, { timeout: 30_000 });
}

/** Écrit dans le cadre d'un message : un `contenteditable`, comme son doigt le fait. */
async function ecrireMessage(page: Page, rang: number, texte: string) {
  await page.evaluate(
    ([r, t]) => {
      const el = document.querySelectorAll('[data-atlas="message-client"]')[r as number];
      if (!el) throw new Error("le cadre du message est introuvable");
      el.textContent = t as string;
      el.dispatchEvent(new InputEvent("input", { bubbles: true }));
    },
    [rang, texte]
  );
}

async function messagesEnBase(): Promise<{ devis: string | null; facture: string | null }> {
  const { rows } = await pool.query<{ devis: string | null; facture: string | null }>(
    `SELECT message_client AS devis, message_client_facture AS facture FROM entreprises WHERE nom = 'Atelier Démo'`
  );
  return rows[0]!;
}

async function main() {
  console.log("=== Tout écran revient tel qu'il l'a laissé ===\n");
  const marque = Date.now().toString(36);

  const mot = `motretour${marque}`;
  const avant = await messagesEnBase();

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...devices["iPhone 13"] });
  const page = await contexte.newPage();

  try {
    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    await cas("le catalogue : un mot posé, un autre onglet, retour, et le mot est sur sa carte", async () => {
      await page.goto(`${BASE}/catalogue`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Ajouter un mot", exact: true }).first().click();
      await page.locator('input[placeholder*="Par exemple"]').first().fill(mot);
      await page.getByRole("button", { name: "Ajouter", exact: true }).first().click();
      await page.locator('[data-atlas="mes-mots"]', { hasText: mot }).first().waitFor({ timeout: 15_000 });
      const enBase = await pool.query(`SELECT 1 FROM mots_catalogue WHERE mot = $1`, [mot]);
      assert.equal(enBase.rowCount, 1, "le mot n'est pas parti en base : le cas ne mesure rien");

      await ailleursPuisRetour(page, "/planning", "/catalogue");
      await page.getByRole("button", { name: "Ajouter un mot", exact: true }).first().waitFor({ timeout: 30_000 });
      assert.ok(
        (await page.locator('[data-atlas="mes-mots"]', { hasText: mot }).count()) > 0,
        `Au retour, le mot « ${mot} » n'est plus sur sa carte : il le croirait perdu, et le reposerait.`
      );
    });

    await cas("le message au client : enregistré, un autre onglet, retour, et le message est là, en base comme à l'écran", async () => {
      // Le message d'Atlas, signé de la marque : il passe la règle du serveur
      // (le lien, sa durée, le mot du document), et il se reconnaît en base.
      const DEVIS = `${MESSAGES_PAR_DEFAUT.devis} ${marque}`;
      await page.goto(`${BASE}/reglages/documents/message`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="message-client"]').first().waitFor({ timeout: 30_000 });
      await ecrireMessage(page, 0, DEVIS);
      await page.locator('[data-atlas="barre-enregistrer"] button').click();
      const ecrit = await quand(messagesEnBase, (m) => (m.devis ?? "").includes(marque));
      assert.ok((ecrit.devis ?? "").includes(marque), "le message du devis n'est pas parti en base : le cas ne mesure rien");

      await ailleursPuisRetour(page, "/planning", "/reglages/documents/message");
      await page.locator('[data-atlas="message-client"]').first().waitFor({ timeout: 30_000 });
      const vu = await page.locator('[data-atlas="message-client"]').first().innerText();

      // Puis il retouche le message de la FACTURE, et enregistre : c'est ce
      // geste-là qui réécrivait l'ancien message du devis en base.
      await page.locator('[data-atlas="message-ligne-facture"]').click();
      await ecrireMessage(page, 1, `${MESSAGES_PAR_DEFAUT.facture} ${marque}`);
      await page.locator('[data-atlas="barre-enregistrer"] button').click();
      const apres = await quand(messagesEnBase, (m) => (m.facture ?? "").includes(marque));
      assert.ok((apres.facture ?? "").includes(marque), "le message de la facture n'est pas parti en base : le cas ne mesure rien");

      const fautes: string[] = [];
      if (!vu.includes(marque)) fautes.push("Au retour, l'écran montre l'ancien message du devis.");
      if (!(apres.devis ?? "").includes(marque))
        fautes.push("Enregistrer la facture a remis en base l'ancien message du devis : son message est perdu.");
      if (fautes.length) throw new Error(fautes.join("\n    "));
    });
  } finally {
    await pool.query(`UPDATE entreprises SET message_client = $1, message_client_facture = $2 WHERE nom = 'Atelier Démo'`, [
      avant.devis,
      avant.facture,
    ]);
    await pool.query(`DELETE FROM mots_catalogue WHERE mot = $1`, [mot]);
    await navigateur.close();
    await pool.end();
  }

  console.log(echecs === 0 ? "\n✅ Tout écran revient tel qu'il l'a laissé — 0 échec(s)." : `\n❌ ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
