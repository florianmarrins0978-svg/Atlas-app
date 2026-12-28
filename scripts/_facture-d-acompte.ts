import assert from "node:assert/strict";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { noterAcompteDuChantier } from "../src/server/repositories/paiements-facture";
import type { Ctx } from "../src/server/repositories/context";
import { jourIso } from "../src/lib/jour";

// Le montage d'une facture d'acompte, pour ses suites base et navigateur.

export const AUJOURDHUI = jourIso(new Date());

/**
 * Un devis de 1 200 € TTC (1 000 HT à 20 %) parti, 30 % à la signature.
 * `dureeDemiJournees` : le chantier de plusieurs jours (sa 2 du 28 décembre 2026).
 */
export async function devisParti(
  ctx: Ctx,
  qui: { nom: string; civilite: "entreprise" | "mr"; adresse?: string },
  { dureeDemiJournees }: { dureeDemiJournees?: number } = {}
) {
  const client = await clientsRepo.creerClient(ctx, { ...qui, telephone: "0698765432" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Toiture", adresseChantier: "8 rue des Lilas, 84000 Avignon", clientId: client.id, dureeDemiJournees });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Reprise de la toiture", "1000.00", { quantite: "1", prixUnitaire: "1000.00", unite: "forfait", tauxTva: "20.00" });
  const d = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.poserAcompteSuivant(ctx, d.id);
  await devisRepo.envoyerDevis(ctx, d.id);
  const foi = await devisRepo.devisQuiFaitFoi(ctx, chantier.id);
  assert.ok(foi, "le devis n'est pas parti : le montage ne mesure rien");
  return { clientId: client.id, chantierId: chantier.id, devis: foi.numeroCommercial };
}

/** L'acompte de 360 € noté au planning : sa TVA se fige sur le devis parti (0255). */
export async function acompteNote(ctx: Ctx, chantierId: string) {
  const r = await noterAcompteDuChantier(ctx, chantierId, { date: AUJOURDHUI, montant: "360.00", moyen: "cheque" });
  if (!r.ok) throw new Error(`l'acompte n'a pas été noté : ${r.raison}`);
  const note = r.acomptes.notes.at(-1);
  assert.ok(note, "l'acompte noté n'est pas relu");
  return note.id;
}
