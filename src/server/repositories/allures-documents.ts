import { and, asc, eq } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { alluresDocuments, entreprises, logosDocuments } from "../db/schema";
import type { Ctx } from "./context";
import { allureDepuisColonnes } from "@/lib/allure-documents";
import type { FormeEnCases } from "@/lib/tableau-en-cases";
import {
  aLImpression,
  alluresMontrees,
  avecLeBrouillon,
  clesDesEtats,
  clesDesReglages,
  commeLeDevis,
  DOCUMENTS_HABILLES,
  factureDuDevis,
  lesDeuxCourants,
  lireReglages,
  reglagesCourants,
  reglagesPareils,
  valides,
  type AlluresMontrees,
  type DocumentHabille,
  type EtatsDuPapier,
  type ReglagesDuPapier,
} from "@/lib/reglages-du-papier";

/**
 * L'ALLURE DU DEVIS ET CELLE DE LA FACTURE (sa demande du 22 décembre 2026,
 * planche `appli/soignee/la-meme-chose-pour-la-facture.html`).
 *
 * | ce qu'on lit | où |
 * |---|---|
 * | le devis, validé | `entreprises` et `logos_documents`, comme avant ce lot |
 * | la facture, validée | `allures_documents` ; sans ligne, le devis (`factureDuDevis`) |
 * | ce qu'il règle, pas encore validé | `allures_documents`, `brouillon` |
 *
 * **Tout s'écrit par `changer`, et rien qu'elle** : elle relit les deux
 * documents sous verrou, applique une règle pure de `reglages-du-papier.ts`,
 * range ce qui a bougé, et rend les images que PLUS AUCUN des deux ne porte.
 * Le devis et la facture partagent leurs fichiers : effacer l'image d'un logo
 * parce qu'un seul des deux l'a quittée laisserait l'autre sans logo.
 *
 * **L'image et la ligne sont deux gestes** : l'action range l'image, puis
 * appelle ici ; les images rendues s'effacent APRÈS. Une ligne qui pointe vers
 * une image effacée ferait partir un devis sans ce logo, sans que personne
 * sache pourquoi.
 *
 * **L'entreprise est écrite en toutes lettres dans chaque requête**, en plus
 * de la RLS : `entreprises` n'en a eu qu'au 27 décembre 2026 (migration 0272),
 * et la fuite du logo du 29 août 2026 est venue de ce manque ; le filtre reste
 * en second rempart.
 */

type Tx = Pick<DbOrTx, "select">;

/** Le devis tel qu'il s'imprime. */
async function devisValide(tx: Tx, entrepriseId: string): Promise<ReglagesDuPapier> {
  const [e] = await tx
    .select({
      typographie: entreprises.docTypographie,
      fond: entreprises.docFond,
      accent: entreprises.docAccent,
      places: entreprises.docPlaces,
      forme: entreprises.docForme,
      logoCle: entreprises.logoStorageKey,
      logoMime: entreprises.logoMime,
      fondCle: entreprises.fondStorageKey,
      fondMime: entreprises.fondMime,
    })
    .from(entreprises)
    .where(eq(entreprises.id, entrepriseId))
    .limit(1);
  // Ses logos en plus, dans l'ordre où il les a ajoutés : celui du rail et des rangs.
  const enPlus = await tx
    .select({ id: logosDocuments.id, cle: logosDocuments.storageKey, mime: logosDocuments.mime })
    .from(logosDocuments)
    .where(eq(logosDocuments.entrepriseId, entrepriseId))
    .orderBy(asc(logosDocuments.creeLe), asc(logosDocuments.id));
  // Par la même lecture que les lignes d'`allures_documents` : les deux se
  // comparent, et deux écritures d'un même réglage ne feraient pas un brouillon.
  return lireReglages({
    allure: e && allureDepuisColonnes(e),
    logos: [...(e?.logoCle && e.logoMime ? [{ id: null, cle: e.logoCle, mime: e.logoMime }] : []), ...enPlus],
    places: e?.places,
    fond: { cle: e?.fondCle, mime: e?.fondMime },
    forme: e?.forme,
  }, "devis");
}

/**
 * Ce que ce document porte quand il part : jamais un brouillon. Sa forme est
 * celle qu'il imprime : la facture « comme le devis » porte celle du devis
 * validé (`aLImpression`).
 */
export async function reglagesValides(tx: Tx, entrepriseId: string, document: DocumentHabille): Promise<ReglagesDuPapier> {
  const devis = await devisValide(tx, entrepriseId);
  if (document === "devis") return devis;
  const [sienne] = await tx
    .select({ reglages: alluresDocuments.reglages })
    .from(alluresDocuments)
    .where(
      and(
        eq(alluresDocuments.entrepriseId, entrepriseId),
        eq(alluresDocuments.document, "facture"),
        eq(alluresDocuments.etat, "valide")
      )
    )
    .limit(1);
  return aLImpression({ devis, facture: sienne ? lireReglages(sienne.reglages, "facture") : factureDuDevis(devis) }, "facture");
}

/**
 * La forme que ce document imprime aujourd'hui (`reglagesValides`) : ce que
 * l'écran de ses lignes en tire (la case « Réf. », `montreLaReference`).
 */
export async function formeQuiSImprime(ctx: Ctx, document: DocumentHabille): Promise<FormeEnCases | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => (await reglagesValides(tx, ctx.entrepriseId, document)).forme);
}

const lesLignes = (tx: Tx, entrepriseId: string) =>
  tx.select().from(alluresDocuments).where(eq(alluresDocuments.entrepriseId, entrepriseId));

async function lireLesEtats(tx: Tx, entrepriseId: string): Promise<EtatsDuPapier> {
  const devis = await devisValide(tx, entrepriseId);
  const lignes = await lesLignes(tx, entrepriseId);
  const lue = (document: DocumentHabille, etat: "brouillon" | "valide") => {
    const l = lignes.find((x) => x.document === document && x.etat === etat);
    return l ? lireReglages(l.reglages, document) : null;
  };
  const facture = lue("facture", "valide");
  const brouillon: EtatsDuPapier["brouillon"] = {};
  for (const d of DOCUMENTS_HABILLES) {
    const b = lue(d, "brouillon");
    if (b) brouillon[d] = b;
  }
  return { valide: { devis, facture: facture ?? factureDuDevis(devis) }, brouillon };
}

/** Les deux documents tels qu'il les règle : ce que ses écrans montrent. */
export async function sesAllures(ctx: Ctx): Promise<AlluresMontrees> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => alluresMontrees(await lireLesEtats(tx, ctx.entrepriseId)));
}

/**
 * Un document tel qu'il le règle, brouillon compris, images comprises, et la
 * forme qu'il imprimera (`aLImpression`) : ce que ses aperçus dessinent.
 */
export const reglagesARegler = async (tx: Tx, entrepriseId: string, document: DocumentHabille): Promise<ReglagesDuPapier> =>
  aLImpression(lesDeuxCourants(await lireLesEtats(tx, entrepriseId)), document);

/** Le même, pour une action qui doit mesurer les images avant d'écrire. */
export async function sesReglages(ctx: Ctx, document: DocumentHabille): Promise<ReglagesDuPapier> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => reglagesARegler(tx, ctx.entrepriseId, document));
}

/** Toutes les images que ces lignes portent : la route des fichiers, l'export et la fermeture du compte. */
export async function imagesDesAllures(tx: Tx, entrepriseId: string): Promise<string[]> {
  const lignes = await lesLignes(tx, entrepriseId);
  return [...new Set(lignes.flatMap((l) => clesDesReglages(lireReglages(l.reglages, l.document))))];
}

/** Ce qu'un changement a donné, et les images que plus rien ne porte, à effacer APRÈS. */
export type Changement = { allures: AlluresMontrees; aEffacer: string[] };

async function changer(ctx: Ctx, regle: (e: EtatsDuPapier) => EtatsDuPapier | null): Promise<Changement | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // Deux gestes rapprochés (deux couleurs touchées de suite) se suivent : le
    // second relit ce que le premier a écrit.
    await tx.select({ id: entreprises.id }).from(entreprises).where(eq(entreprises.id, ctx.entrepriseId)).for("update");
    const avant = await lireLesEtats(tx, ctx.entrepriseId);
    const apres = regle(avant);
    if (!apres) return null;

    if (!reglagesPareils(avant.valide.devis, apres.valide.devis)) await ecrireLeDevis(tx, ctx.entrepriseId, apres.valide.devis);
    // **La facture prend sa ligne à la première validation, même inchangée** :
    // sans elle, valider le seul devis changerait aussi la facture.
    const valide = apres.valide !== avant.valide;
    if (valide) await ranger(tx, ctx.entrepriseId, "facture", "valide", apres.valide.facture);
    for (const d of DOCUMENTS_HABILLES) {
      const b = apres.brouillon[d];
      if (b) await ranger(tx, ctx.entrepriseId, d, "brouillon", b);
      else if (avant.brouillon[d]) {
        await tx
          .delete(alluresDocuments)
          .where(
            and(
              eq(alluresDocuments.entrepriseId, ctx.entrepriseId),
              eq(alluresDocuments.document, d),
              eq(alluresDocuments.etat, "brouillon")
            )
          );
      }
    }
    const gardees = new Set(clesDesEtats(apres));
    return { allures: alluresMontrees(apres), aEffacer: [...new Set(clesDesEtats(avant))].filter((c) => !gardees.has(c)) };
  });
}

type Ecriture = Parameters<Parameters<typeof withEntreprise>[2]>[0];

async function ranger(tx: Ecriture, entrepriseId: string, document: DocumentHabille, etat: "brouillon" | "valide", reglages: ReglagesDuPapier) {
  await tx
    .insert(alluresDocuments)
    .values({ entrepriseId, document, etat, reglages })
    .onConflictDoUpdate({
      target: [alluresDocuments.entrepriseId, alluresDocuments.document, alluresDocuments.etat],
      set: { reglages, majLe: new Date() },
    });
}

async function ecrireLeDevis(tx: Ecriture, entrepriseId: string, r: ReglagesDuPapier) {
  const sien = r.logos.find((l) => l.id === null) ?? null;
  await tx
    .update(entreprises)
    .set({
      docTypographie: r.allure?.typographie ?? null,
      docFond: r.allure?.fond ?? null,
      docAccent: r.allure?.accent ?? null,
      docPlaces: r.places,
      docForme: r.forme,
      logoStorageKey: sien?.cle ?? null,
      logoMime: sien?.mime ?? null,
      fondStorageKey: r.fond?.cle ?? null,
      fondMime: r.fond?.mime ?? null,
    })
    .where(eq(entreprises.id, entrepriseId));
  await tx.delete(logosDocuments).where(eq(logosDocuments.entrepriseId, entrepriseId));
  const enPlus = r.logos.flatMap((l) => (l.id === null ? [] : [{ ...l, id: l.id }]));
  if (enPlus.length === 0) return;
  // `cree_le` porte l'ordre du rail : une milliseconde entre deux le garde.
  const debut = Date.now();
  await tx
    .insert(logosDocuments)
    .values(enPlus.map((l, rang) => ({ id: l.id, entrepriseId, storageKey: l.cle, mime: l.mime, creeLe: new Date(debut + rang) })));
}

/**
 * Change ce qu'il règle pour UN document. `transformer` reçoit les réglages
 * RELUS dans la transaction ; `null` refuse, et rien ne s'écrit (un cinquième
 * logo, un logo retiré ailleurs entre-temps).
 */
export async function reglerUnDocument(
  ctx: Ctx,
  document: DocumentHabille,
  transformer: (r: ReglagesDuPapier) => ReglagesDuPapier | null
): Promise<Changement | null> {
  return changer(ctx, (e) => {
    const r = transformer(reglagesCourants(e, document));
    return r && avecLeBrouillon(e, document, r);
  });
}

const changerToujours = async (ctx: Ctx, regle: (e: EtatsDuPapier) => EtatsDuPapier): Promise<Changement> => {
  const c = await changer(ctx, regle);
  if (!c) throw new Error("Un changement qui ne se refuse pas a été refusé.");
  return c;
};

/** « La même chose pour la facture. » */
export const reprendreLeDevis = (ctx: Ctx) => changerToujours(ctx, commeLeDevis);

/** « Valider les deux », ou celui qui a changé. */
export const validerLesAllures = (ctx: Ctx) => changerToujours(ctx, valides);
