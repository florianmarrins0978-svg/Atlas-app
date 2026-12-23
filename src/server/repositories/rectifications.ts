import { and, asc, eq, gt, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { DbOrTx } from "../db/client";
import { achatsTva, dossiersComptables, dossiersRefaits, mouvementsBancaires, rectifications, virementsRecus } from "../db/schema";
import { dernieresRectifications, estDansLArrete, memeEtat, type EtatEcrit, type Rectification } from "@/lib/rectifications";
import type { Ctx } from "./context";
import { ligneDuVirement, lireLesArrets } from "./dossiers-comptables";
import { etatsDansLesDossiersRanges, piecesDesDossiersRanges, type EntreesTouchees } from "./lignes-comptables";
import { lignesDesTickets } from "./pour-mon-comptable";

/**
 * CORRIGER UNE LIGNE D'UN DOSSIER ARRÊTÉ (migration 0258), le passage obligé
 * de chaque geste qui peut en changer une. Ce que ces corrections écrivent se
 * décide dans `src/lib/rectifications.ts`.
 */

/** Toutes les corrections de l'entreprise, dans l'ordre où elles ont été faites, et où chacune s'écrit. */
export async function lireLesRectifications(tx: DbOrTx): Promise<Rectification[]> {
  const lues = await tx
    .select({
      id: rectifications.id,
      dossierId: rectifications.dossierId,
      mouvementId: rectifications.mouvementId,
      achatId: rectifications.achatId,
      avant: rectifications.avant,
      apres: rectifications.apres,
      comptable: rectifications.comptable,
      ailleursLe: rectifications.ailleursLe,
      jour: rectifications.jour,
      saisieLe: rectifications.saisieLe,
      sortiLe: dossiersComptables.sortiLe,
      composeLe: dossiersRefaits.composeLe,
    })
    .from(rectifications)
    .innerJoin(dossiersComptables, eq(dossiersComptables.id, rectifications.dossierId))
    .leftJoin(dossiersRefaits, eq(dossiersRefaits.dossierId, rectifications.dossierId))
    .orderBy(asc(rectifications.saisieLe));
  return lues.map(({ sortiLe, composeLe, ...r }) => ({ ...r, dansLArrete: estDansLArrete({ sortiLe, composeLe }, r.saisieLe) }));
}

/** Qui corrige : le patron, ou son comptable depuis sa page (`comptable`, son nom). */
export type AuteurDeLaCorrection = { entrepriseId: string; utilisateurId: string | null; comptable: string | null };

/** Une ligne et son ticket vont ensemble : toucher l'un change ce que l'autre écrit. */
async function avecLeursLiens(tx: DbOrTx, t: EntreesTouchees): Promise<{ mouvements: string[]; achats: string[] }> {
  const relies = t.mouvements.length
    ? await tx
        .select({ achatId: mouvementsBancaires.achatId })
        .from(mouvementsBancaires)
        .where(and(inArray(mouvementsBancaires.id, [...t.mouvements]), eq(mouvementsBancaires.justification, "ticket"), isNotNull(mouvementsBancaires.achatId)))
    : [];
  const achats = [...new Set([...t.achats, ...relies.map((r) => r.achatId!)])];
  const lignes = await lignesDesTickets(tx, achats);
  return { mouvements: [...new Set([...t.mouvements, ...[...lignes.values()].map((l) => l.id)])], achats };
}

/**
 * **CHAQUE GESTE QUI CHANGE UNE LIGNE OU UN TICKET PASSE ICI**, dans sa
 * transaction : ce que les dossiers arrêtés écrivaient de l'entrée se lit avant
 * lui, puis après lui, et la différence laisse sa trace. Le dossier de ce
 * jour l'écrira. Un geste sur une entrée qu'aucun dossier arrêté n'a reçue ne
 * laisse rien ; un geste refusé non plus, puisqu'il ne change rien.
 *
 * `touchees` : ce que le geste change, la pièce qu'il va relier comprise ; ce
 * qui leur est déjà relié se lit ici.
 *
 * **Une pièce ne tombe jamais, après coup, dans un dossier arrêté qui ne l'a
 * pas écrite** : un ticket détaché de sa ligne arrêtée, ou daté d'un autre
 * mois arrêté, entre au dossier d'aujourd'hui (`libere_le`), un paiement aussi
 * (`paye_note_le`), comme s'ils venaient d'être saisis. Relié à nouveau avant
 * qu'aucun dossier ne l'ait écrit là, le ticket reprend sa place.
 */
export async function enRectifiant<R>(tx: DbOrTx, auteur: AuteurDeLaCorrection, touchees: EntreesTouchees, geste: () => Promise<R>): Promise<R> {
  const arrets = touchees.mouvements.length + touchees.achats.length > 0 ? await lireLesArrets(tx) : [];
  if (arrets.length === 0) return geste();
  // Ses fichiers sortent peut-être à cet instant : la correction y entre, ou
  // elle attend qu'ils soient partis (`sortirLeDossier` prend la même ligne).
  await tx.select({ id: dossiersComptables.id }).from(dossiersComptables).where(isNull(dossiersComptables.sortiLe)).for("share");
  const entrees = await avecLeursLiens(tx, touchees);
  const lire = (deja: ReadonlyMap<string, EtatEcrit> | null) => etatsDansLesDossiersRanges(tx, auteur.entrepriseId, entrees, arrets, deja);
  const tracesDAvant = await lireLesRectifications(tx);
  const { parDossier: pieces } = await piecesDesDossiersRanges(tx, "9999-12-31", arrets, tracesDAvant);
  const lusAvant = await lire(null);

  const r = await geste();

  // Corrigée, une entrée dit ce que sa dernière trace dit, et c'est d'elle que
  // part la suivante. Lues après le geste : il peut en contenir un autre.
  const traces = dernieresRectifications(await lireLesRectifications(tx));
  const avant = new Map([...lusAvant].filter(([cle]) => !traces.has(cle)));
  const ids = new Set([...entrees.mouvements, ...entrees.achats]);
  for (const [cle, t] of traces) if (t.apres && ids.has(idDeLEntree(cle))) avant.set(cle, t.apres);

  if (entrees.achats.length > 0) {
    const dernierArret = new Date(Math.max(...arrets.map((a) => a.arreteLe.getTime())));
    await tx.update(achatsTva).set({ libereLe: null }).where(and(inArray(achatsTva.id, entrees.achats), gt(achatsTva.libereLe, dernierArret)));
  }
  let apres = await lire(avant);
  const jamaisEcrits = [...apres].filter(([cle]) => !avant.has(cle) && !traces.has(cle));
  if (jamaisEcrits.length > 0) {
    const ceux = (sonAchat: boolean) => jamaisEcrits.filter(([, e]) => (e.achat !== null) === sonAchat).map(([cle]) => idDeLEntree(cle));
    await tx.update(achatsTva).set({ libereLe: sql`clock_timestamp()` }).where(inArray(achatsTva.id, ceux(true)));
    await tx.update(achatsTva).set({ payeNoteLe: sql`clock_timestamp()`, payeCorrigeLe: null }).where(inArray(achatsTva.id, ceux(false)));
    apres = await lire(avant);
  }

  for (const cle of new Set([...avant.keys(), ...apres.keys()])) {
    const id = idDeLEntree(cle);
    const dossierId = cle.slice(0, cle.indexOf(":"));
    const ref = traces.get(cle)?.ref ?? pieces.get(dossierId)?.[id]?.ref;
    if (ref === undefined) throw new Error(`L'entrée ${id} n'a pas de numéro de pièce dans le dossier ${dossierId}.`);
    const nomme = (e: EtatEcrit | undefined): EtatEcrit | null => (e ? { ...e, ref } : null);
    const [a, b] = [nomme(avant.get(cle)), nomme(apres.get(cle))];
    if (memeEtat(a, b)) continue;
    const estUneLigne = entrees.mouvements.includes(id);
    await tx.insert(rectifications).values({
      entrepriseId: auteur.entrepriseId,
      dossierId,
      mouvementId: estUneLigne ? id : null,
      achatId: estUneLigne ? null : id,
      avant: a,
      apres: b,
      comptable: auteur.comptable,
      faitePar: auteur.utilisateurId,
    });
  }
  return r;
}

const idDeLEntree = (cle: string) => cle.slice(cle.indexOf(":") + 1);

/** Le même passage, pour un geste du patron. */
export function lePatronRectifie<R>(tx: DbOrTx, ctx: Ctx, touchees: EntreesTouchees, geste: () => Promise<R>): Promise<R> {
  return enRectifiant(tx, { entrepriseId: ctx.entrepriseId, utilisateurId: ctx.utilisateurId, comptable: null }, touchees, geste);
}

/** Le même, quand le geste change la réponse d'un virement : sa ligne de banque, si elle est au relevé, est ce qu'il change. */
export async function lePatronRectifieLeVirement<R>(tx: DbOrTx, ctx: Ctx, virement: { cle: string } | null, geste: () => Promise<R>): Promise<R> {
  const ligne = virement === null ? null : await ligneDuVirement(tx, virement.cle);
  return lePatronRectifie(tx, ctx, { mouvements: ligne ? [ligne.id] : [], achats: [] }, geste);
}

/**
 * « OUI » : ce virement apporte ce règlement. Les quatre portes finissent ici :
 * l'accueil et la ligne du dossier, la remise du Check up, l'acompte, et
 * « Remettre ». `rattache` : le règlement était déjà noté, défaire la réponse
 * le laisse.
 */
export async function relierLeVirement(tx: DbOrTx, ctx: Ctx, virement: { id: string; cle: string }, r: { factureId: string | null; paiementId: string | null; rattache: boolean }): Promise<void> {
  await lePatronRectifieLeVirement(tx, ctx, virement, () =>
    tx
      .update(virementsRecus)
      .set({ ...r, etat: "confirme", reponduAt: new Date() })
      .where(eq(virementsRecus.id, virement.id))
  );
}
