import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { factures } from "../src/server/db/schema";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { arreterLeDossier } from "../src/server/dossier-comptable";
import { listerDossiers } from "../src/server/repositories/dossiers-comptables";
import { facturesAvecPaiements, noterAcompteDuChantier, retirerAcompteDuChantier, retirerPaiement } from "../src/server/repositories/paiements-facture";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import * as devisRepo from "../src/server/repositories/devis";
import { jourIso } from "../src/lib/jour";
import { noter, vendre, type Ctx } from "./_simulation-du-dossier";

/**
 * L'ANNULATION QUE LES ÉCRANS DE LA COMPTABLE MONTRENT, par les gestes du
 * patron : un acompte par chèque noté, son dossier arrêté, l'acompte retiré.
 * Commun à `test-annulations-chez-la-comptable-db.ts` (l'isolation, sous
 * `atlas_app`) et à sa suite navigateur (les deux écrans).
 */

/** Un jour compté depuis aujourd'hui : la suite se rejoue n'importe quand. */
export const ilYA = (jours: number) => jourIso(new Date(Date.now() - jours * 86_400_000));

export async function arreter(ctx: Ctx, du: string, au: string): Promise<string> {
  const r = await arreterLeDossier(ctx, { du, au, maintenant: new Date() });
  assert.ok(r.ok, `le dossier du ${du} ne s'arrête pas : ${!r.ok ? r.raison : ""}`);
  const range = (await listerDossiers(ctx)).find((d) => d.du === du);
  assert.ok(range, `le dossier du ${du} n'est pas rangé`);
  return range.id;
}

/** La clé du PDF que l'émission a rangé : ce que la comptable ouvre. */
export async function cleDuPdf(ctx: Ctx, factureId: string): Promise<string> {
  const [f] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => tx.select({ cle: factures.pdfStorageKey }).from(factures).where(eq(factures.id, factureId)));
  assert.ok(f?.cle, "l'émission n'a pas rangé de PDF : rien à ouvrir");
  return f.cle;
}

/** 1 200,00 € facturés à Mme Durand, 600,00 € par chèque au dossier arrêté, retirés ensuite. */
export async function acompteAnnule(ctx: Ctx) {
  // Un exercice qui finit à six mois d'aujourd'hui : aucun arrêt n'en passe la fin.
  await entreprisesRepo.mettreAJourEntreprise(ctx, { moisFinExercice: ((new Date().getUTCMonth() + 6) % 12) + 1 });
  const durand = await vendre(ctx, "Mme Durand", [{ ht: "1000", taux: "20" }], ilYA(40));
  await noter(ctx, durand.id, { date: ilYA(35), montant: "600.00", moyen: "cheque" });
  await arreter(ctx, ilYA(45), ilYA(30));
  const lue = (await facturesAvecPaiements(ctx)).find((f) => f.id === durand.id);
  assert.equal(lue?.paiements.length, 1, "l'acompte n'est pas noté : rien à annuler");
  await retirerPaiement(ctx, lue!.paiements[0]!.id);
  return durand;
}

/**
 * Le même geste sur un acompte qu'aucune facture n'a encore repris : noté sur
 * le chantier d'un devis parti (sa TVA se fige sur le devis, 0255), son
 * dossier arrêté, puis retiré. Son annulation porte le numéro du devis.
 */
export async function acompteSousSonDevisAnnule(ctx: Ctx) {
  await entreprisesRepo.mettreAJourEntreprise(ctx, { moisFinExercice: ((new Date().getUTCMonth() + 6) % 12) + 1 });
  const c = await clientsRepo.creerClient(ctx, { nom: "M. Leroy", telephone: "0612345678" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Chez M. Leroy", adresseChantier: "5 rue des Lilas", clientId: c.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Travaux", "1000.00", { tauxTva: "20" });
  const brouillon = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, brouillon.id);
  const devis = await devisRepo.devisQuiFaitFoi(ctx, chantier.id);
  assert.ok(devis, "le devis n'est pas parti : l'acompte ne fige rien");
  const note = await noterAcompteDuChantier(ctx, chantier.id, { date: ilYA(35), montant: "300.00", moyen: "cheque" });
  assert.ok(note.ok, `l'acompte n'est pas noté : ${note.ok ? "" : note.raison}`);
  await arreter(ctx, ilYA(45), ilYA(30));
  const retire = await retirerAcompteDuChantier(ctx, note.acomptes.notes[0]!.id);
  assert.ok(retire.ok, `l'acompte ne se retire pas : ${retire.ok ? "" : retire.raison}`);
  return { devis: devis.numeroCommercial };
}
