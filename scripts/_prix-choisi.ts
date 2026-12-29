import assert from "node:assert/strict";
import { choisirUnPrixDAchatAction } from "../src/app/chantiers/[id]/devis-complet/actions";
import { prixAchatCandidats } from "../src/server/repositories/fournisseurs-partenaires";

type Compte = { utilisateurId: string; entrepriseId: string };

/**
 * Un prix d'achat touché sous une ligne, par la porte de l'écran :
 * `choisirUnPrixDAchatAction`, sous son compte (`AUTH_TEST_UTILISATEUR_ID`,
 * `src/server/session-ctx.ts`). Elle lit sa marge, son régime et le prix en
 * base, et rend ce que la ligne garde, ou son refus.
 */
export async function essayerUnPrix(ctx: Compte, ligneId: string, nom: string) {
  const prix = (await prixAchatCandidats(ctx)).find((c) => c.nom === nom);
  assert.ok(prix, `aucun prix d'achat « ${nom} »`);
  process.env.AUTH_TEST_UTILISATEUR_ID = ctx.utilisateurId;
  try {
    return await choisirUnPrixDAchatAction(ligneId, prix.id);
  } finally {
    delete process.env.AUTH_TEST_UTILISATEUR_ID;
  }
}

/** Le même geste, qui doit passer : la ligne telle que l'action la rend. */
export async function choisirUnPrix(ctx: Compte, ligneId: string, nom: string) {
  const r = await essayerUnPrix(ctx, ligneId, nom);
  assert.ok(r.ok, `« ${nom} » ne chiffre pas la ligne : ${r.ok ? "" : r.raison}`);
  return r.ligne;
}
