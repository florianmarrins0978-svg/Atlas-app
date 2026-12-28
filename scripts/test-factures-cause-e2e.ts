// LES FACTURES CAUSE, FERMÉES À QUI N'EST PAS L'ÉDITEUR — dans un vrai
// navigateur (sa réponse « A » du 28 décembre 2026,
// `appli/soignee/factures-cause.html`).
//
// Le banc tourne sans `ATLAS_EDITEUR_EMAIL` (`run-e2e-tests.ts`) : le compte de
// démonstration est un abonné ordinaire, et c'est le cas qui se joue ici. Une
// facture Cause porte le SIRET, l'adresse et le montant d'un autre abonné : ni
// la porte, ni l'écran, ni le PDF, ni le fichier du comptable ne doivent
// s'ouvrir à lui. Le côté de l'éditeur est éprouvé en base
// (`test-relances-facture-cause-db.ts`) et à la main
// (`scripts/eprouver-factures-cause-editeur.mts`).
//
// **Par l'adresse et l'identifiant, pas par le libellé** (`CLAUDE.md` §5 bis).

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { devices } from "playwright";
import { Pool } from "pg";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";

const BASE = ADRESSE;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  // Une vraie facture Cause en base, celle d'un abonné quelconque : son
  // identifiant est ce qu'un curieux taperait. Le banc n'en a pas toujours
  // (une facture Cause ne s'efface pas : la suite n'en pose pas) ; sans elle,
  // un identifiant au hasard, et la sortie le dit.
  const { rows } = await pool.query<{ id: string; numero: string }>("SELECT id, numero FROM factures_atlas ORDER BY created_at DESC LIMIT 1");
  const reelle = rows.length > 0;
  const facture = reelle ? rows[0] : { id: randomUUID(), numero: null };

  const navigateur = await lancerNavigateur();
  try {
    const page = await (await navigateur.newContext({ ...devices["iPhone 13"] })).newPage();
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    // 1. La porte n'est pas en bas des Réglages : celle des idées, oui.
    await page.goto(`${BASE}/reglages`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="porte-idee"]').waitFor({ timeout: 15_000 });
    assert.equal(await page.locator('[data-atlas="porte-factures-cause"]').count(), 0, "un abonné ordinaire voit la porte des factures Cause");
    assert.equal(await page.locator('a[href="/reglages/factures-cause"]').count(), 0);

    // 2. L'adresse tapée ne montre rien. Le code HTTP n'y prouve rien (une page
    // des Réglages part en flux, `test-idees-e2e.ts`) : on lit ce qui arrive.
    await page.goto(`${BASE}/reglages/factures-cause`, { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    assert.equal(await page.locator('[data-atlas="onglet-en-attente"], [data-atlas="factures-en-attente"], [data-atlas="factures-emises"]').count(), 0);
    const contenu = await page.locator("body").innerText();
    if (facture.numero) assert.ok(!contenu.includes(facture.numero), "le numéro d'une facture Cause se lit à l'adresse de l'éditeur");
    assert.doesNotMatch(contenu, /accès refusé|réservé à l'éditeur|non autorisé/i, "la page dit qu'elle existe et qu'elle est refusée");

    // 3. Le PDF et le fichier du comptable : 404, sans un octet de la pièce.
    // Une route d'API ne part pas en flux : là, le code fait foi.
    for (const adresse of [`/api/factures-cause/${facture.id}/pdf`, `/api/factures-cause/${facture.id}/pdf?telecharger=1`, "/api/factures-cause/comptable"]) {
      const r = await page.request.get(`${BASE}${adresse}`);
      assert.equal(r.status(), 404, `${adresse} répond ${r.status()} à un abonné ordinaire`);
      const corps = await r.body();
      assert.ok(!corps.subarray(0, 5).equals(Buffer.from("%PDF-")) && !corps.subarray(0, 2).equals(Buffer.from("PK")), `${adresse} rend une pièce`);
      // **Quelle porte a refusé.** Sans facture en base, un 404 viendrait aussi
      // d'une recherche vide : seule la garde de l'éditeur, en tête de la route,
      // répond « Introuvable » sans avoir rien cherché.
      assert.deepEqual(JSON.parse(corps.toString()), { error: "Introuvable" }, `${adresse} n'a pas été refusée par la garde de l'éditeur : ${corps.toString().slice(0, 120)}`);
    }

    console.log(`✅ Les factures Cause, fermées à un abonné ordinaire : ni porte, ni écran, ni PDF, ni fichier (${reelle ? `sur ${facture.numero}` : "aucune facture Cause en base : un identifiant au hasard"})`);
  } finally {
    await navigateur.close();
    await pool.end();
  }
}

main().catch((e) => {
  console.error("❌", e instanceof Error ? e.message : e);
  process.exit(1);
});
