import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { creerAchatTva, listerAchatsTva } from "../src/server/repositories/achats-tva";
import { ajouterAchatAction } from "../src/app/termines/tva/actions";

/**
 * LES PETITS DÉFAUTS RELEVÉS, CÔTÉ BASE — sa demande du 19 décembre 2026 :
 * *« fais-moi les petits défauts relevés […] Tu vérifies bien tout. »*
 *
 * - **Le taux d'un ticket à « 1000 »** passait la lecture (sa borne était
 *   celle d'un montant) et l'écriture tombait : `taux_tva` est un
 *   `numeric(5, 2)`. Il se refuse désormais en le disant.
 * - **Un total négatif n'avait pas de garde en base** (`total_ttc`, sans
 *   contrainte depuis la 0036, quand `tva_ticket` et `tva_deductible` en ont
 *   une). La 0240 l'interdit à l'écriture, et seulement là : un achat négatif
 *   déjà enregistré reste tel quel, se retire et se complète, parce que rien
 *   ne s'efface sans lui (`TODO.md`, sa décision sur les anciens).
 *
 * La migration se joue ici sur une table HABITÉE (`.claude/rules/migrations.md`,
 * modèle `test-migration-0087-base-habitee.ts`) : le vrai fichier, sur
 * `achats_tva` reconstituée avec les colonnes qu'il touche et des lignes
 * négatives d'avant lui.
 */

const FICHIER_0240 = path.join(__dirname, "..", "drizzle", "0240_total_d_un_achat_jamais_negatif.sql");
const SCHEMA = `epreuve_0240_${process.pid}`;

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Le formulaire de la feuille d'achat, tel que l'écran l'envoie. */
function achat(champs: { fournisseur: string; totalTtc: string; tauxTva: string; tvaTicket: string }) {
  const fd = new FormData();
  fd.set("fournisseur", champs.fournisseur);
  fd.set("dateAchat", "2026-12-19");
  fd.set("totalTtc", champs.totalTtc);
  fd.set("tauxTva", champs.tauxTva);
  fd.set("tvaTicket", champs.tvaTicket);
  fd.set("nature", "autre");
  fd.set("saisie", "main");
  fd.set("moyen", "carte");
  return fd;
}

/** Le code PostgreSQL d'une écriture refusée, ou « passée ». */
async function refus(ecrire: () => Promise<unknown>): Promise<string> {
  try {
    await ecrire();
    return "passée";
  } catch (e) {
    const cause = (e as { cause?: { code?: string } }).cause;
    return (e as { code?: string }).code ?? cause?.code ?? (e as Error).message;
  }
}

async function main() {
  console.log("=== Les petits défauts relevés, côté base ===\n");

  // ── Par la porte du patron ─────────────────────────────────────────────
  const marque = Date.now();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Petits défauts ${marque}` },
    { email: `petits-defauts-${marque}@test.local`, nom: "Patron" }
  );
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;
  try {
    await essai("un taux de « 1000 » se refuse en le disant, aucun achat ne s'écrit", async () => {
      const r = await ajouterAchatAction(achat({ fournisseur: "Station du Val", totalTtc: "120", tauxTva: "1000", tvaTicket: "20" }));
      assert.deepEqual(r, { ok: false, raison: "« 1000 » est trop grand." });
      assert.equal((await listerAchatsTva(ctx, "2026-12-01", "2026-12-31")).length, 0, "un achat au taux de 1000 est entré au relevé");
    });

    await essai("un taux de 100 % s'écrit, la colonne le tient", async () => {
      const r = await ajouterAchatAction(achat({ fournisseur: "Station du Val", totalTtc: "120", tauxTva: "100", tvaTicket: "60" }));
      assert.equal(r.ok, true, JSON.stringify(r));
    });

    await essai("LA GARDE DE LA BASE : un total négatif ne s'écrit pas, même sans passer par l'écran", async () => {
      const code = await refus(() =>
        creerAchatTva(ctx, { dateAchat: "2026-12-19", fournisseur: "Requête forgée", totalTtc: -50, tvaTicket: 0, nature: "autre", saisie: "main" })
      );
      assert.equal(code, "23514", "un total de -50 € s'est écrit en base");
      const noms = (await listerAchatsTva(ctx, "2026-12-01", "2026-12-31")).map((a) => a.fournisseur);
      assert.ok(!noms.includes("Requête forgée"), "la ligne forgée est au relevé");
    });

    await essai("zéro et un total absent s'écrivent toujours", async () => {
      await creerAchatTva(ctx, { dateAchat: "2026-12-19", fournisseur: "Ticket à zéro", totalTtc: 0, tvaTicket: 0, nature: "autre", saisie: "main" });
      await creerAchatTva(ctx, { dateAchat: "2026-12-19", fournisseur: "Ticket sans total", totalTtc: null, tvaTicket: 2, nature: "autre", saisie: "main" });
    });
  } finally {
    delete process.env.AUTH_TEST_UTILISATEUR_ID;
  }

  // ── Sur une table habitée ──────────────────────────────────────────────
  const admin = new Pool({ connectionString: process.env.DATABASE_ADMIN_URL ?? process.env.DATABASE_URL });
  const c = await admin.connect();
  try {
    await c.query(`CREATE SCHEMA "${SCHEMA}"`);
    await c.query(`SET search_path TO "${SCHEMA}"`);
    // `achats_tva` telle que la 0236 la laisse, réduite aux colonnes que la
    // 0240 lit, et les lignes qu'une base vivante peut porter : un achat
    // négatif d'avant elle, un autre déjà retiré, un ordinaire, un sans total.
    await c.query(`CREATE TABLE achats_tva (
      id serial PRIMARY KEY,
      fournisseur text NOT NULL,
      total_ttc numeric(12, 2),
      avec_qui text,
      deleted_at timestamptz
    )`);
    await c.query(`INSERT INTO achats_tva (fournisseur, total_ttc, deleted_at) VALUES
      ('ancien négatif', -50, NULL), ('ancien retiré', -12.5, now()), ('ordinaire', 120, NULL), ('sans total', NULL, NULL)`);

    await essai("la 0240 passe sur une table qui porte déjà des totaux négatifs, sans toucher une ligne", async () => {
      await c.query(readFileSync(FICHIER_0240, "utf8"));
      const { rows } = await c.query(`SELECT fournisseur, total_ttc::text AS t FROM achats_tva ORDER BY id`);
      assert.deepEqual(
        rows.map((r) => [r.fournisseur, r.t]),
        [["ancien négatif", "-50.00"], ["ancien retiré", "-12.50"], ["ordinaire", "120.00"], ["sans total", null]]
      );
    });

    await essai("rejouée, elle ne change rien", async () => {
      await c.query(readFileSync(FICHIER_0240, "utf8"));
    });

    await essai("un achat négatif d'avant elle se complète et se retire : c'est son geste", async () => {
      await c.query(`UPDATE achats_tva SET avec_qui = 'M. Perrin' WHERE fournisseur = 'ancien négatif'`);
      await c.query(`UPDATE achats_tva SET deleted_at = now() WHERE fournisseur = 'ancien négatif'`);
      await c.query(`UPDATE achats_tva SET deleted_at = NULL WHERE fournisseur = 'ancien retiré'`);
    });

    await essai("après elle, un total négatif ne s'écrit plus, ni en ajout ni en retouche", async () => {
      assert.equal(await refus(() => c.query(`INSERT INTO achats_tva (fournisseur, total_ttc) VALUES ('neuf', -0.01)`)), "23514");
      assert.equal(await refus(() => c.query(`UPDATE achats_tva SET total_ttc = -5 WHERE fournisseur = 'ordinaire'`)), "23514");
      assert.equal(await refus(() => c.query(`INSERT INTO achats_tva (fournisseur, total_ttc) VALUES ('neuf à zéro', 0), ('neuf sans total', NULL)`)), "passée");
      assert.equal(await refus(() => c.query(`UPDATE achats_tva SET total_ttc = 130 WHERE fournisseur = 'ordinaire'`)), "passée");
    });
  } finally {
    await c.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    c.release();
    await admin.end();
  }

  await pool.end();
  console.log(`\nLes petits défauts, côté base — ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
