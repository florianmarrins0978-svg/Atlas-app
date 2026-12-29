import assert from "node:assert/strict";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { ajouterDevisRecu, ajouterPrixAchat, creerSociete, getDevisRecu, prixDeLaSociete } from "../src/server/repositories/fournisseurs-partenaires";
import { jourIso } from "../src/lib/jour";
import { fermerLimiteur } from "../src/server/rate-limit";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import type { Ctx } from "./_simulation-du-dossier";

// ═══════════════════════════════════════════════════════════════════════════
// LE JOUR D'UNE PIÈCE REÇUE EST CELUI DU PATRON
// ═══════════════════════════════════════════════════════════════════════════
//
// `devis_recus.recu_le` et `prix_achat.releve_le` prenaient le jour de
// l'horloge de la base, dans le fuseau de sa session : une facture déposée le
// 1er janvier à 0 h 30, heure de Paris, tombait le 31 décembre en UTC, et son
// achat (`entrerLaFactureAuxAchats`, daté de `recu_le`) changeait de mois, et
// d'exercice. Trouvé par la revue du 21 décembre 2026 ; 0241 avait corrigé le
// même défaut pour l'échéance de conservation.
//
// **Le fuseau de la session est mis là où le jour diffère de celui de Paris**,
// à l'instant où la suite se joue (node-postgres lit PGOPTIONS à chaque
// connexion, et aucune n'est encore ouverte) : douze heures derrière UTC ou
// quatorze devant, l'un des deux tombe toujours un autre jour. Sinon la suite
// ne mesurerait rien. Le jour se compare par `jourIso`, jamais par une heure
// relue en texte : « 01 h » se lit NaN, et la suite choisissait toujours
// Kiritimati, au même jour que Paris chaque matin (batterie du 22 décembre 2026).

const lancee = new Date();
process.env.PGOPTIONS = `-c timezone=${["Etc/GMT+12", "Pacific/Kiritimati"].find((f) => jourIso(lancee, f) !== jourIso(lancee))}`;

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message.split("\n").join("\n   ") : err}`);
    failed++;
  }
}

async function main() {
  await nettoyerBase();
  const { rows } = await pool.query<{ jour: string }>("SELECT current_date::text AS jour");
  const aParis = jourIso(new Date());
  assert.notEqual(rows[0]!.jour, aParis, "la base et Paris sont au même jour : la suite ne mesure rien");

  const marque = Date.now();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom: "Atelier du Fuseau" }, { email: `fuseau-${marque}@t.test` });
  const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };
  const societe = await creerSociete(ctx, "fournisseur", "Pépinière du Fuseau");

  await test("une facture déposée est reçue au jour du patron, pas à celui de l'horloge de la base", async () => {
    const d = await ajouterDevisRecu(ctx, societe.id, { nom: "Arbustes", fichierCle: `${entreprise.id}/fuseau.pdf`, fichierNom: null, nature: "pdf", genre: "facture" });
    assert.equal((await getDevisRecu(ctx, d.id))?.recuLe, aParis);
  });

  await test("un prix noté sans date est relevé au jour du patron", async () => {
    await ajouterPrixAchat(ctx, societe.id, { nom: "Terreau", unite: "sac", prixHt: "8.50", tauxTva: null, source: "main" });
    assert.deepEqual((await prixDeLaSociete(ctx, societe.id)).map((p) => p.releveLe), [aParis]);
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  await fermerLimiteur();
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await fermerLimiteur();
  await pool.end();
  process.exit(1);
});
