import assert from "node:assert";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import {
  facturesAvecPaiements,
  majReglementRecu,
  noterPaiement,
  poserReglementRecu,
  reglementsRecus,
  remettrePaiement,
  retirerPaiement,
  retirerReglementRecu,
} from "../src/server/repositories/paiements-facture";
import { exporterEntreprise } from "../src/server/repositories/export-entreprise";
import { fermerLimiteur } from "../src/server/rate-limit";
import { sql } from "drizzle-orm";

/**
 * LE JOURNAL DES PAIEMENTS, PAR LES GESTES DE L'APPLI (migration 0202).
 *
 * L'épreuve de la migration (`test-migration-0202-base-habitee.ts`) tient le
 * déclencheur sur des tables nues. Celle-ci passe par les fonctions que ses
 * écrans appellent, sous `atlas_app` et la RLS entière : noter, retirer,
 * remettre un paiement ; poser, corriger, retirer un acompte sur une facture
 * en brouillon. Chaque geste doit laisser sa ligne, et l'écran rien de plus.
 *
 * **Elle ne vide pas la base** : elle crée ses propres entreprises et n'efface
 * rien d'autre (sa règle du 5 novembre 2026).
 */

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

type Ctx = { utilisateurId: string; entrepriseId: string };
const MAINTENANT = new Date("2026-11-05T09:00:00Z");

async function contexte(suffixe: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Atelier Journal" },
    { email: `journal-${suffixe}-${Date.now()}@t.test` }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

async function factureBrouillon(ctx: Ctx, montantHt: string) {
  const client = await clientsRepo.creerClient(ctx, { nom: "Mme Leroy", telephone: "0612345678" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Gazon", clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Tonte", montantHt);
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  return terminerChantier(ctx, chantier.id, MAINTENANT);
}

type Ligne = { rang: number; geste: string; montant: string; paiement_id: string };

async function journal(ctx: Ctx): Promise<Ligne[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const r = await tx.execute(
      sql`SELECT rang::int AS rang, geste, montant::text AS montant, paiement_id FROM journal_des_paiements ORDER BY rang`
    );
    return r.rows as Ligne[];
  });
}

/** Drizzle enveloppe l'erreur de la base : c'est sa cause qui dit le refus. */
const refusDeDroit = (e: unknown) => /permission denied/.test(String((e as { cause?: Error }).cause?.message ?? e));

async function main() {
  const A = await contexte("a");
  const B = await contexte("b");

  await test("noter, retirer, remettre un paiement : trois lignes, dans l'ordre", async () => {
    const brouillon = await factureBrouillon(A, "1000.00");
    const facture = await emettreFacture(A, brouillon.id, MAINTENANT);
    assert.ok((await noterPaiement(A, facture.id, { date: "2026-11-06", montant: "500.00", moyen: "especes" })).ok);
    const [avec] = await facturesAvecPaiements(A);
    const id = avec!.paiements[0]!.id;
    await retirerPaiement(A, id);
    const [apres] = await facturesAvecPaiements(A);
    assert.ok((await remettrePaiement(A, apres!.retires[0]!.id)).ok);
    const lignes = await journal(A);
    assert.deepStrictEqual(
      lignes.map((l) => [l.rang, l.geste, l.montant, l.paiement_id === id]),
      [[1, "ajoute", "500.00", true], [2, "retire", "500.00", true], [3, "ajoute", "500.00", true]]
    );
  });

  await test("un acompte posé, corrigé de 500 à 300, puis retiré : la saisie d'origine reste au journal", async () => {
    const brouillon = await factureBrouillon(A, "2000.00");
    const pose = await poserReglementRecu(A, brouillon.id, { date: "2026-11-07", montant: "500,00", moyen: "cheque", numero: "1806028" });
    assert.ok(pose.ok, pose.ok ? "" : pose.raison);
    const id = pose.reglements[0]!.id;
    const corrige = await majReglementRecu(A, id, { montant: "300" });
    assert.ok(corrige.ok, corrige.ok ? "" : corrige.raison);
    assert.ok((await retirerReglementRecu(A, id)).ok);
    assert.strictEqual((await reglementsRecus(A, brouillon.id)).length, 0, "l'écran montre encore l'acompte retiré");
    const siens = (await journal(A)).filter((l) => l.paiement_id === id);
    assert.deepStrictEqual(siens.map((l) => [l.geste, l.montant]), [["ajoute", "500.00"], ["modifie", "300.00"], ["retire", "300.00"]]);
  });

  await test("la chaîne n'a ni trou ni doublon de rang", async () => {
    const lignes = await journal(A);
    assert.deepStrictEqual(lignes.map((l) => l.rang), lignes.map((_, i) => i + 1));
  });

  await test("une autre entreprise ne lit rien du journal de la première", async () => {
    assert.strictEqual((await journal(B)).length, 0);
  });

  await test("l'application ne peut ni écrire, ni effacer une ligne du journal", async () => {
    await assert.rejects(
      withEntreprise(A.utilisateurId, A.entrepriseId, (tx) => tx.execute(sql`DELETE FROM journal_des_paiements`)),
      refusDeDroit
    );
    await assert.rejects(
      withEntreprise(A.utilisateurId, A.entrepriseId, (tx) =>
        tx.execute(sql`INSERT INTO journal_des_paiements (entreprise_id, rang, geste, paiement_id, facture_id, date_paiement, montant, solde, origine, ecrit_le, empreinte_precedente, empreinte)
                       VALUES (${A.entrepriseId}, 99, 'ajoute', gen_random_uuid(), gen_random_uuid(), '2026-01-01', 1, false, 'saisi', now(), 'x', 'y')`)
      ),
      refusDeDroit
    );
  });

  await test("le journal part dans Mes données, dans l'ordre de sa chaîne", async () => {
    const e = await exporterEntreprise(A);
    const lignes = e.tables.journal_des_paiements as { rang: number }[] | undefined;
    assert.ok(lignes && lignes.length === (await journal(A)).length, "le journal manque à l'export");
    assert.deepStrictEqual(lignes.map((l) => Number(l.rang)), lignes.map((_, i) => i + 1));
  });

  // Migration 0204 : qui a fait le geste, et la relecture de la chaîne.
  await test("chaque geste porte son auteur : celui de la session qui l'a fait", async () => {
    const auteurs = await withEntreprise(A.utilisateurId, A.entrepriseId, async (tx) => {
      const r = await tx.execute(sql`SELECT DISTINCT ecrit_par::text AS auteur FROM journal_des_paiements`);
      return r.rows.map((x) => (x as { auteur: string | null }).auteur);
    });
    assert.deepStrictEqual(auteurs, [A.utilisateurId]);
  });

  await test("l'auteur n'ouvre rien : aucune politique de la base ne lit app.auteur_id", async () => {
    const { rows } = await pool.query(`SELECT policyname FROM pg_policies WHERE coalesce(qual, '') || coalesce(with_check, '') LIKE '%app.auteur_id%'`);
    assert.deepStrictEqual(rows, []);
  });

  await test("la base relit la chaîne et la dit intacte ; l'export porte le contrôle, les clôtures et l'heure exacte", async () => {
    const n = (await journal(A)).length;
    const e = await exporterEntreprise(A);
    const [controle] = e.tables.controle_du_journal as { lignes: number; rompuAu: null; raison: null; totalEncaisse: string }[];
    assert.deepStrictEqual({ ...controle, totalEncaisse: undefined }, { lignes: n, rompuAu: null, raison: null, totalEncaisse: undefined });
    assert.ok(Array.isArray(e.tables.clotures_du_journal), "les clôtures manquent à l'export");
    const [premiere] = e.tables.journal_des_paiements as { ecritLeExact: string }[];
    assert.match(premiere!.ecritLeExact, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/, "l'heure à la microseconde manque : la chaîne ne se recalculerait pas hors de Cause");
  });

  await fermerLimiteur();
  await pool.end();
  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
