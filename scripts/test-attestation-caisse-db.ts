import assert from "node:assert";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import { facturesAvecPaiements, noterPaiement, retirerPaiement } from "../src/server/repositories/paiements-facture";
import { etatDesPaiements, papierDeLAttestationDeCaisse, signerAttestation } from "../src/server/repositories/attestation-caisse";
import { composerAttestationDeCaisse } from "../src/server/pdf/attestation-caisse-pdf";
import { VOLET_1_SIGNE_LE } from "../src/lib/attestation-caisse";
import { fermerLimiteur } from "../src/server/rate-limit";
import { sql } from "drizzle-orm";

/**
 * L'ÉTAT DES PAIEMENTS ET L'ATTESTATION DE CAISSE (migration 0205 ; sa planche
 * `attestation-de-caisse.html`, validée le 30 novembre 2026), par les gestes de
 * l'appli, sous `atlas_app` et la RLS entière. **Elle ne vide pas la base** :
 * elle crée ses propres entreprises.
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

async function contexte(s: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom: `Atelier Caisse ${s}` }, { email: `caisse-${s}-${Date.now()}@t.test` });
  return { utilisateurId, entrepriseId: entreprise.id };
}

async function facture(ctx: Ctx, ht: string) {
  const client = await clientsRepo.creerClient(ctx, { nom: "Mme Leroy", telephone: "0612345678" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Gazon", clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Tonte", ht);
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  return emettreFacture(ctx, (await terminerChantier(ctx, chantier.id, MAINTENANT)).id, MAINTENANT);
}

const refusDeDroit = (e: unknown) => /permission denied/.test(String((e as { cause?: Error }).cause?.message ?? e));

async function main() {
  const A = await contexte("a");
  const B = await contexte("b");

  await test("le total cumulé suit le journal : noté, il monte ; retiré, il redescend", async () => {
    const f = await facture(A, "1000.00");
    assert.ok((await noterPaiement(A, f.id, { date: "2026-11-06", montant: "500.00", moyen: "especes" })).ok);
    assert.ok((await noterPaiement(A, f.id, { date: "2026-11-07", montant: "200.00", moyen: "cheque" })).ok);
    const avant = await etatDesPaiements(A);
    assert.deepStrictEqual({ total: avant.total, rompuAu: avant.rompuAu, lignes: avant.lignes }, { total: 700, rompuAu: null, lignes: 2 });
    const [avec] = await facturesAvecPaiements(A);
    await retirerPaiement(A, avec!.paiements.find((p) => p.montant === "200.00")!.id);
    assert.strictEqual((await etatDesPaiements(A)).total, 500);
  });

  await test("une autre entreprise ne compte rien des paiements de la première", async () => {
    assert.deepStrictEqual(await etatDesPaiements(B), { lignes: 0, rompuAu: null, total: 0, derniereCloture: null });
  });

  await test("tant que l'éditeur n'a pas signé, l'artisan ne peut pas contresigner", async () => {
    if (VOLET_1_SIGNE_LE !== null) return;
    assert.deepStrictEqual(await signerAttestation(A), { ok: false, raison: "L'éditeur n'a pas encore signé cette version." });
    const { signee, editeurASigne } = await papierDeLAttestationDeCaisse(A);
    assert.deepStrictEqual({ signee, editeurASigne }, { signee: false, editeurASigne: false });
  });

  await test("l'éditeur ayant signé, le patron signe au nom de son compte ; une seconde fois ne réécrit rien", async () => {
    if (VOLET_1_SIGNE_LE === null) return;
    await withEntreprise(A.utilisateurId, A.entrepriseId, (tx) => tx.execute(sql`UPDATE users SET prenom = 'Florian', nom = 'Martins' WHERE id = ${A.utilisateurId}`));
    assert.deepStrictEqual(await signerAttestation(A), { ok: true });
    assert.deepStrictEqual(await signerAttestation(A), { ok: true });
    const { contenu, signee, editeurASigne } = await papierDeLAttestationDeCaisse(A);
    assert.deepStrictEqual({ signee, editeurASigne }, { signee: true, editeurASigne: true });
    assert.match(contenu.volet2.signature ?? "", /^Signé par Florian Martins le \d{2}\/\d{2}\/\d{4}\.$/);
    assert.strictEqual(contenu.volet1.signature, `Signé par Florian Martins le ${VOLET_1_SIGNE_LE}.`);
    const n = await withEntreprise(A.utilisateurId, A.entrepriseId, (tx) => tx.execute(sql`SELECT count(*)::int AS n FROM attestations_caisse WHERE version = '2026.12'`));
    assert.strictEqual((n.rows[0] as { n: number }).n, 1, "la seconde signature a fait une seconde ligne");
  });

  await test("une signature s'écrit, ne se corrige pas, ne s'efface pas, et ne se lit que chez soi", async () => {
    const ecrire = (ctx: Ctx, nom: string) =>
      withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
        tx.execute(sql`INSERT INTO attestations_caisse (entreprise_id, version, signe_par, nom_du_signataire) VALUES (${ctx.entrepriseId}, 'essai', ${ctx.utilisateurId}, ${nom})`)
      );
    await ecrire(A, "Florian Martins");
    await assert.rejects(withEntreprise(A.utilisateurId, A.entrepriseId, (tx) => tx.execute(sql`UPDATE attestations_caisse SET nom_du_signataire = 'Autre'`)), refusDeDroit);
    await assert.rejects(withEntreprise(A.utilisateurId, A.entrepriseId, (tx) => tx.execute(sql`DELETE FROM attestations_caisse`)), refusDeDroit);
    const chezB = await withEntreprise(B.utilisateurId, B.entrepriseId, (tx) => tx.execute(sql`SELECT count(*)::int AS n FROM attestations_caisse`));
    assert.strictEqual((chezB.rows[0] as { n: number }).n, 0);
    await assert.rejects(ecrire(A, " "), (e: unknown) => /nom_du_signataire/.test(String((e as { cause?: Error }).cause?.message ?? e)));
  });

  await test("le papier nomme l'entreprise, et le PDF porte les deux volets", async () => {
    const { contenu } = await papierDeLAttestationDeCaisse(A);
    assert.match(contenu.volet2.phrase, /^Atelier Caisse a utilise le logiciel Cause/);
    const { octets, textes } = await composerAttestationDeCaisse(contenu);
    assert.ok(octets.length > 1000);
    const tout = textes.join(" ");
    assert.match(tout, /VOLET 1, L'ÉDITEUR/);
    assert.match(tout, /VOLET 2, L'UTILISATEUR/);
    assert.match(tout, /Inaltérable : Un paiement noté ne s'efface pas/);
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
