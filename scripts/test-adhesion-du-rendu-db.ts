import assert from "node:assert/strict";
import { eq, sql } from "drizzle-orm";
import { nettoyerBase } from "./_test-db";
import { creerSonCompte } from "../src/server/repositories/creation-compte";
import { creerChantier, listerChantiers } from "../src/server/repositories/chantiers";
import { LectureSeuleError } from "../src/server/db/with-entreprise";
import { abonnements } from "../src/server/db/schema";
import { db, fermerPool } from "../src/server/db/client";
import type { Ctx } from "../src/server/repositories/context";

/**
 * L'ADHÉSION GARDÉE LE TEMPS D'UN RENDU, ET PAS UNE MILLISECONDE DE PLUS.
 *
 * Sa plainte du 24 décembre 2026 (`docs/lot-ecrans-sans-ceremonie.md`) : la
 * même adhésion se relisait dans chaque transaction d'un écran. Elle se garde
 * désormais pendant un rendu (`adhesionDuRendu`, `src/server/db/with-
 * entreprise.ts`), par la mémoire de React, qui ne vit que pendant un rendu.
 *
 * Ce que cette suite tient, hors rendu, comme une action serveur ou un script :
 * chaque transaction relit l'adhésion. C'est l'objection du 7 décembre 2026,
 * « une action qui change l'abonnement puis relit verrait l'ancien » : elle
 * doit rester impossible. Sous `atlas_app` : la RLS s'applique.
 *
 * **Ce qu'elle ne peut pas voir.** Sous `tsx`, `cache()` vient de la version
 * cliente de React, qui ne garde jamais rien : la suite rougit sur une mémoire
 * écrite à la main (essayé le 24 décembre 2026, une `Map` de module à la place
 * de `cache()`), pas sur le comportement de React dans Next. Celui-là se tient
 * par la porte d'entrée : `test-essai-e2e` (un essai fini refuse d'écrire, dans
 * le vrai serveur).
 */

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).stack ?? (e as Error).message}`);
  }
}

async function finirLEssai(ctx: Ctx) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${ctx.entrepriseId}, true)`);
    await tx.update(abonnements).set({ periodeFin: new Date(Date.now() - 86_400_000) }).where(eq(abonnements.entrepriseId, ctx.entrepriseId));
  });
}

async function main() {
  await nettoyerBase();
  const r = await creerSonCompte({
    civilite: "mme",
    prenom: "Berthe",
    nom: "Bosc",
    email: "berthe@adhesion-du-rendu.fr",
    motDePasse: "un mot de passe assez long",
    entreprise: "Bosc Jardins",
    forme: "Micro-entreprise",
    tva: "franchise",
  });
  assert.ok(r.ok);
  const ctx: Ctx = { utilisateurId: r.utilisateurId, entrepriseId: r.entrepriseId };

  console.log("\n=== Hors rendu, chaque transaction relit l'adhésion ===\n");

  await essai("l'essai fini entre deux gestes : le second est refusé en lecture seule", async () => {
    await creerChantier(ctx, { nom: "Avant la fin" });
    await finirLEssai(ctx);
    await assert.rejects(creerChantier(ctx, { nom: "Après la fin" }), LectureSeuleError);
    assert.equal((await listerChantiers(ctx)).length, 1, "le chantier d'après la fin s'est écrit");
  });

  if (echecs > 0) {
    console.error(`\n${echecs} échec(s).`);
    process.exitCode = 1;
  } else {
    console.log("\nToutes les vérifications passent.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => fermerPool());
