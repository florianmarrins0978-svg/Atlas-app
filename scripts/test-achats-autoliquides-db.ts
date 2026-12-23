import assert from "node:assert";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { creerAchatTva, fournisseursAutoliquides, listerAchatsTva, tvaDesAchats } from "../src/server/repositories/achats-tva";
import { fermerLimiteur } from "../src/server/rate-limit";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { sql } from "drizzle-orm";

/**
 * L'AUTOLIQUIDATION D'UN ACHAT, ENREGISTRÉE (migration 0203 ; sa planche
 * `appli/soignee/autoliquidation.html`, validée le 30 novembre 2026).
 *
 * Ce que tient cette suite, sous `atlas_app` et la RLS entière : le serveur
 * calcule la TVA due et la part déduite, la franchise lue sur l'entreprise ;
 * Ma TVA en lit les totaux ; la facture suivante du même fournisseur sait que
 * la dernière l'était.
 *
 * **Elle ne vide pas la base** : elle crée ses propres entreprises (sa règle
 * du 5 novembre 2026).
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

async function contexte(nom: string, franchise: boolean) {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom }, { email: `auto-${Date.now()}-${Math.random()}@t.test` });
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  if (franchise) await entreprisesRepo.mettreAJourEntreprise(ctx, { regimeTva: "franchise" });
  return ctx;
}

const facture = { fournisseur: "Terrassement Martin", totalTtc: 2400, tvaTicket: 999, tauxTva: 10, nature: "autre" as const, saisie: "main" as const, autoliquidation: 20 as const };

async function main() {
  const assujettie = await contexte("Atelier Auto", false);
  const franchise = await contexte("Atelier Franchise", true);

  await test("à la TVA : 480 € dus et 480 € déduits, la TVA payée et le taux du navigateur ignorés", async () => {
    const a = await creerAchatTva(assujettie, { ...facture, dateAchat: "2026-10-29" });
    assert.strictEqual(a.autoliquidation, true);
    assert.strictEqual(a.tvaAutoliquidee, "480.00");
    assert.strictEqual(a.tvaDeductible, "480.00");
    assert.strictEqual(a.tvaTicket, "0.00", "une facture autoliquidée ne porte aucune TVA payée");
    assert.strictEqual(a.tauxTva, "20.00");
  });

  await test("en franchise : 480 € dus, rien de déduit", async () => {
    const a = await creerAchatTva(franchise, { ...facture, dateAchat: "2026-10-29" });
    assert.strictEqual(a.tvaAutoliquidee, "480.00");
    assert.strictEqual(a.tvaDeductible, "0.00");
  });

  await test("Ma TVA en lit les totaux : 480 € dus sur une base de 2 400 €, déduits du même montant", async () => {
    const auto = (await tvaDesAchats(assujettie, "2026-10-01", "2026-10-31")).autoliquide;
    assert.deepStrictEqual(auto, { tva: 48000, base: 240000, parTaux: [{ taux: 20, tva: 48000 }] });
    assert.strictEqual((await tvaDesAchats(assujettie, "2026-10-01", "2026-10-31")).deductible / 100, 480);
    assert.deepStrictEqual((await tvaDesAchats(assujettie, "2026-11-01", "2026-11-30")).autoliquide, { tva: 0, base: 0, parTaux: [] }, "elle se compte au mois du paiement");
    const [ligne] = await listerAchatsTva(assujettie, "2026-10-01", "2026-10-31");
    assert.strictEqual(ligne?.autoliquidation, true);
  });

  await test("la suivante sait que la dernière l'était ; une dernière éteinte n'insiste pas", async () => {
    assert.deepStrictEqual(await fournisseursAutoliquides(assujettie), ["TERRASSEMENT MARTIN"]);
    await creerAchatTva(assujettie, { fournisseur: "TERRASSEMENT  martin", dateAchat: "2026-11-05", totalTtc: 120, tvaTicket: 20, tauxTva: 20, nature: "autre", saisie: "main" });
    assert.deepStrictEqual(await fournisseursAutoliquides(assujettie), []);
  });

  await test("une autre entreprise ne voit rien de ces achats", async () => {
    assert.deepStrictEqual(await fournisseursAutoliquides(franchise), ["TERRASSEMENT MARTIN"]);
    assert.deepStrictEqual((await tvaDesAchats(franchise, "2026-10-01", "2026-10-31")).autoliquide, { tva: 48000, base: 240000, parTaux: [{ taux: 20, tva: 48000 }] });
  });

  await test("la base refuse une autoliquidation sans sa TVA, et une TVA sans autoliquidation", async () => {
    const ecrire = (auto: boolean, tva: string | null) =>
      withEntreprise(assujettie.utilisateurId, assujettie.entrepriseId, (tx) =>
        tx.execute(sql`INSERT INTO achats_tva (entreprise_id, date_achat, fournisseur, tva_deductible, saisie, autoliquidation, tva_autoliquidee)
                       VALUES (${assujettie.entrepriseId}, '2026-10-30', 'X', 0, 'main', ${auto}, ${tva})`)
      );
    const refus = (e: unknown) => /achats_tva_autoliquidation_check/.test(String((e as { cause?: Error }).cause?.message ?? e));
    await assert.rejects(ecrire(true, null), refus);
    await assert.rejects(ecrire(false, "10.00"), refus);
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
