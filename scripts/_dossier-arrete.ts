import assert from "node:assert/strict";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { lireLeDossierArrete, listerDossiers } from "../src/server/repositories/dossiers-comptables";
import { creerLienComptable, poserVerdictParJeton } from "../src/server/repositories/verification-comptable";
import { arreterLeDossier, emporterLeDossier } from "../src/server/dossier-comptable";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { jourIso } from "../src/lib/jour";
import { arrondi, composer, ecartsDeLaBalance, fautesDeFormat, lireFec, type Ctx, type LigneFec } from "./_simulation-du-dossier";

/**
 * UN ARTISAN, SES DOSSIERS ARRÊTÉS, ET CE QUE SA COMPTABLE EN FAIT : ce que
 * partagent les suites qui corrigent une ligne après l'arrêt, par le patron
 * (`test-rectifications-db`) ou par sa comptable (`test-corriger-chez-la-
 * comptable-db`).
 */

export const MAINTENANT = new Date();
export const j = (jours: number) => jourIso(new Date(MAINTENANT.getTime() + jours * 86_400_000));
/** Deux dossiers arrêtés, puis celui d'aujourd'hui. */
export const UN = [j(-70), j(-41)] as const;
export const DEUX = [j(-40), j(-11)] as const;
export const COURANT = [j(-10), j(0)] as const;
export const SUIVANT = [j(1), j(2)] as const;

export async function atelier(nom: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom: `Atelier ${nom}` }, { email: `${nom.replace(/\W/g, "").toLowerCase()}-${Date.now()}@t.test` });
  process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  // Un exercice qui finit à six mois d'ici : aucun de ces dossiers ne passe sa fin, quel que soit le jour où la suite tourne.
  await entreprisesRepo.mettreAJourEntreprise(ctx, { moisFinExercice: ((MAINTENANT.getUTCMonth() + 6) % 12) + 1 });
  return ctx;
}

/**
 * Arrête un dossier que quelqu'un emporte aussitôt, et rend le FEC qu'il a
 * écrit avec la porte de sa comptable. `chezLui` : personne ne l'a emporté.
 */
export async function arreter(ctx: Ctx, [du, au]: readonly [string, string], maintenant = MAINTENANT, chezLui = false): Promise<{ id: string; fec: LigneFec[]; jeton: string }> {
  const { fec } = await composer(ctx, du, au, jourIso(maintenant));
  const r = await arreterLeDossier(ctx, { du, au, maintenant });
  assert.ok(r.ok, `le dossier du ${du} ne s'arrête pas : ${!r.ok ? r.raison : ""}`);
  const id = (await listerDossiers(ctx)).find((d) => d.du === du)!.id;
  const lien = await creerLienComptable(ctx, id, new Date());
  assert.ok(lien.ok);
  if (!chezLui) assert.ok(await emporterLeDossier(ctx, id, "fec"));
  return { id, fec: lireFec(fec), jeton: lien.jeton };
}
/** Ce que la base garde de sa sortie : sorti ou non, refait ou non. */
export async function sortie(ctx: Ctx, id: string): Promise<{ sorti: boolean; refait: boolean }> {
  const d = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireLeDossierArrete(tx, id));
  return { sorti: d!.sortiLe !== null, refait: d!.composeLe !== null };
}
export const emporte = async (ctx: Ctx, id: string) => lireFec(Buffer.from((await emporterLeDossier(ctx, id, "fec"))!.contenu).toString("latin1"));
export const rejeter = async (jeton: string, entree: string, motif: string) => assert.ok((await poserVerdictParJeton(jeton, entree, "rejete", motif)).ok, "le rejet est refusé");

/** Ce que des FEC mettent sur chaque compte, débit moins crédit : un compte à zéro n'y est pas. */
export function comptes(...fecs: LigneFec[][]): Record<string, number> {
  const par: Record<string, number> = {};
  for (const l of fecs.flat()) par[String(l.CompteNum)] = arrondi((par[String(l.CompteNum)] ?? 0) + l.debit - l.credit);
  return Object.fromEntries(Object.entries(par).filter(([, v]) => v !== 0).sort(([a], [b]) => a.localeCompare(b)));
}
export const od = (fec: LigneFec[]) => fec.filter((l) => /^(Correction|Retrait) de /.test(String(l.EcritureLib)));

/** Le dossier d'aujourd'hui, juste dans sa forme : son FEC, sa balance, ses totaux. */
export async function courant(ctx: Ctx, [du, au] = COURANT as readonly [string, string]) {
  const d = await composer(ctx, du, au, au);
  assert.deepEqual(d.desequilibrees, []);
  // Un achat saisi en retard garde son jour, même arrêté : la forme se mesure depuis le premier dossier.
  assert.deepEqual(fautesDeFormat(d.fec, UN[0], au), []);
  const fec = lireFec(d.fec);
  if (fec.length > 0) assert.deepEqual(ecartsDeLaBalance(d, fec), []);
  return { d, fec };
}
