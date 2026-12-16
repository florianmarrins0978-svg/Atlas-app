import { and, asc, count, eq } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import type { db } from "../db/client";
import { entreprises, logosDocuments } from "../db/schema";
import type { Ctx } from "./context";
import { apresLeRetrait, lirePlaces, LOGOS_AU_PLUS, type LogoPose, type PlacesDuPapier } from "@/lib/places-du-papier";

/**
 * LES LOGOS EN PLUS — sa demande du 9 décembre 2026, *« faut aussi la
 * possibilité d'ajouter plusieurs logo »* (planche `appli/logo-a-sa-place.html`).
 *
 * Le sien reste `entreprises.logo_storage_key`, le premier : celui que le
 * logo des services à la personne, l'export et l'écran du devis connaissent
 * déjà. Ceux qu'il ajoute vivent dans `logos_documents` (migration 0222), et
 * leur place dans `entreprises.doc_places`, sous leur identifiant.
 *
 * **L'image et la ligne sont deux gestes**, comme pour le sien : l'action
 * range l'image, puis ces fonctions écrivent la ligne et la place dans UNE
 * transaction ; l'ancien fichier ne s'efface qu'après. Une ligne qui pointe
 * vers une image effacée ferait partir un devis sans ce logo, sans que
 * personne sache pourquoi.
 *
 * **L'entreprise est écrite en toutes lettres dans chaque requête**, en plus
 * de la RLS de la table : `entreprises` n'en a pas (la fuite du logo du
 * 29 août 2026, `api/fichiers`).
 */

export type LogoEnPlus = { id: string; storageKey: string; mime: string };

type Lecteur = { select: typeof db.select };

/** Ses logos en plus, dans l'ordre où il les a ajoutés : celui du rail et des rangs. */
export async function logosEnPlusDans(tx: Lecteur, entrepriseId: string): Promise<LogoEnPlus[]> {
  return tx
    .select({ id: logosDocuments.id, storageKey: logosDocuments.storageKey, mime: logosDocuments.mime })
    .from(logosDocuments)
    .where(eq(logosDocuments.entrepriseId, entrepriseId))
    .orderBy(asc(logosDocuments.creeLe), asc(logosDocuments.id));
}

/** Ses logos en plus, pour une action qui doit les mesurer avant d'écrire. */
export async function logosEnPlusDe(ctx: Ctx): Promise<LogoEnPlus[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => logosEnPlusDans(tx, ctx.entrepriseId));
}

/**
 * Ses logos tels que les écrans les montrent, le sien d'abord, et leurs
 * places : **relus en base**, jamais ce que l'écran croit avoir envoyé.
 */
export async function sesLogos(
  ctx: Ctx
): Promise<{ logos: LogoPose[]; places: PlacesDuPapier | null; fond: string | null }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [e] = await tx
      .select({ cle: entreprises.logoStorageKey, places: entreprises.docPlaces, fond: entreprises.fondStorageKey })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    const enPlus = await logosEnPlusDans(tx, ctx.entrepriseId);
    const logos: LogoPose[] = [
      ...(e?.cle ? [{ id: null, cle: e.cle }] : []),
      ...enPlus.map((l) => ({ id: l.id, cle: l.storageKey })),
    ];
    // L'image propre du fond (migration 0227), ou rien : il porte alors son logo.
    return { logos, places: lirePlaces(e?.places), fond: e?.fond ?? null };
  });
}

/**
 * Ajoute un logo à côté du sien, et sa place (`placer`, qui reçoit les places
 * du moment et l'identifiant de la ligne neuve). Rend `false` quand il en a
 * déjà quatre : le compte se refait DANS la transaction, l'écran a pu en
 * ajouter un entre-temps.
 */
export async function ajouterUnLogoEnPlus(
  ctx: Ctx,
  logo: { storageKey: string; mime: string },
  placer: (places: PlacesDuPapier | null, id: string) => PlacesDuPapier | null
): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [{ n }] = await tx
      .select({ n: count() })
      .from(logosDocuments)
      .where(eq(logosDocuments.entrepriseId, ctx.entrepriseId));
    if (n >= LOGOS_AU_PLUS - 1) return false;
    const [ligne] = await tx
      .insert(logosDocuments)
      .values({ entrepriseId: ctx.entrepriseId, storageKey: logo.storageKey, mime: logo.mime })
      .returning({ id: logosDocuments.id });
    await reecrireLesPlaces(tx, ctx.entrepriseId, (places) => placer(places, ligne.id));
    return true;
  });
}

/**
 * Change l'image d'un logo en plus : la ligne et son identifiant restent, sa
 * place suit (`placer`). Rend l'ancienne clé, à effacer APRÈS, ou `null` si ce
 * logo n'est pas (ou plus) le sien.
 */
export async function changerUnLogoEnPlus(
  ctx: Ctx,
  id: string,
  logo: { storageKey: string; mime: string },
  placer: (places: PlacesDuPapier | null) => PlacesDuPapier | null
): Promise<string | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [avant] = await tx
      .select({ cle: logosDocuments.storageKey })
      .from(logosDocuments)
      .where(and(eq(logosDocuments.id, id), eq(logosDocuments.entrepriseId, ctx.entrepriseId)))
      .limit(1);
    if (!avant) return null;
    await tx
      .update(logosDocuments)
      .set({ storageKey: logo.storageKey, mime: logo.mime })
      .where(and(eq(logosDocuments.id, id), eq(logosDocuments.entrepriseId, ctx.entrepriseId)));
    await reecrireLesPlaces(tx, ctx.entrepriseId, placer);
    return avant.cle;
  });
}

/**
 * Retire un logo, et rend la clé de son image à effacer APRÈS (ou `null`).
 *
 * - un logo en plus (`id`) : la ligne part, et sa place ;
 * - le sien (`id` à `null`) : **le suivant prend sa place de premier**, là où
 *   il était (la planche : celui qui reste devient « le logo »). Sans suivant,
 *   la page revient à aujourd'hui (`apresLeRetrait`).
 */
export async function retirerUnLogo(ctx: Ctx, id: string | null): Promise<string | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    if (id !== null) {
      const [parti] = await tx
        .delete(logosDocuments)
        .where(and(eq(logosDocuments.id, id), eq(logosDocuments.entrepriseId, ctx.entrepriseId)))
        .returning({ cle: logosDocuments.storageKey });
      if (!parti) return null;
      await reecrireLesPlaces(tx, ctx.entrepriseId, (places) => apresLeRetrait(places, id, null));
      return parti.cle;
    }
    const [e] = await tx
      .select({ cle: entreprises.logoStorageKey })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    if (!e?.cle) return null;
    const [suivant] = await logosEnPlusDans(tx, ctx.entrepriseId);
    if (suivant) {
      await tx
        .delete(logosDocuments)
        .where(and(eq(logosDocuments.id, suivant.id), eq(logosDocuments.entrepriseId, ctx.entrepriseId)));
    }
    await tx
      .update(entreprises)
      .set({ logoStorageKey: suivant?.storageKey ?? null, logoMime: suivant?.mime ?? null })
      .where(eq(entreprises.id, ctx.entrepriseId));
    await reecrireLesPlaces(tx, ctx.entrepriseId, (places) => apresLeRetrait(places, null, suivant?.id ?? null));
    return e.cle;
  });
}

/**
 * « Prendre ce logo », le logo découpé d'une photo de devis (sa planche du
 * 16 décembre 2026) : il devient le sien, ses places suivent la photo
 * (`placer`), et, quand la photo le porte aussi en fond de page
 * (`fondSurLeLogo`), le fond reprend son logo au lieu d'une image à part. Le
 * tout dans UNE transaction ; rend les clés à effacer APRÈS, celle de l'ancien
 * logo et celle de l'image du fond qu'il ne porte plus.
 */
export async function prendreLeLogoDUnePhoto(
  ctx: Ctx,
  logo: { storageKey: string; mime: string },
  fondSurLeLogo: boolean,
  placer: (places: PlacesDuPapier | null) => PlacesDuPapier | null
): Promise<string[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [avant] = await tx
      .select({ logo: entreprises.logoStorageKey, fond: entreprises.fondStorageKey })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    await tx
      .update(entreprises)
      .set({
        logoStorageKey: logo.storageKey,
        logoMime: logo.mime,
        ...(fondSurLeLogo ? { fondStorageKey: null, fondMime: null } : {}),
      })
      .where(eq(entreprises.id, ctx.entrepriseId));
    await reecrireLesPlaces(tx, ctx.entrepriseId, placer);
    return [avant?.logo, fondSurLeLogo ? avant?.fond : null].filter((c): c is string => !!c && c !== logo.storageKey);
  });
}

/**
 * Les places que l'écran « Placer mon logo » envoie, gardées pour les seuls
 * logos qui existent encore : un écran resté ouvert pendant qu'un logo était
 * retiré ailleurs renverrait sa place, et `lirePlaces` n'en garde que trois.
 */
export async function placerLesLogos(ctx: Ctx, saisie: PlacesDuPapier | null): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const existants = new Set((await logosEnPlusDans(tx, ctx.entrepriseId)).map((l) => l.id));
    const [e] = await tx
      .select({ fond: entreprises.fondStorageKey })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    await reecrireLesPlaces(tx, ctx.entrepriseId, () => {
      if (!saisie) return null;
      // **Quelle image porte le fond, c'est la base qui le sait** : un écran
      // resté ouvert pendant que l'image changeait ailleurs renverrait l'ancien
      // choix. Le reste du fond et le texte passent, relus par `lirePlaces`.
      const avecSonImage = saisie.fond ? { ...saisie, fond: { ...saisie.fond, autre: !!e?.fond } } : saisie;
      if (!avecSonImage.autres) return avecSonImage;
      const { autres: envoyes, ...reste } = avecSonImage;
      const autres = Object.fromEntries(Object.entries(envoyes).filter(([id]) => existants.has(id)));
      return Object.keys(autres).length > 0 ? { ...reste, autres } : reste;
    });
  });
}

/**
 * L'image propre du fond (migration 0227) et sa place, écrites ENSEMBLE :
 * `image` à `null` le rend à son logo. Rend la clé de l'image qu'il portait,
 * que l'action efface APRÈS (la règle du logo : jamais une ligne qui pointe
 * vers un fichier parti).
 */
export async function poserLImageDuFond(
  ctx: Ctx,
  image: { storageKey: string; mime: string } | null,
  transformer: (places: PlacesDuPapier | null) => PlacesDuPapier | null
): Promise<string | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [e] = await tx
      .select({ cle: entreprises.fondStorageKey })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    await tx
      .update(entreprises)
      .set({ fondStorageKey: image?.storageKey ?? null, fondMime: image?.mime ?? null })
      .where(eq(entreprises.id, ctx.entrepriseId));
    await reecrireLesPlaces(tx, ctx.entrepriseId, transformer);
    return e?.cle ?? null;
  });
}

/**
 * Ses places transformées d'un geste qui n'envoie pas de places entières
 * (l'interrupteur du fond, sur L'allure) : relues, changées, relues encore.
 */
export async function changerLesPlaces(
  ctx: Ctx,
  transformer: (places: PlacesDuPapier | null) => PlacesDuPapier | null
): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => reecrireLesPlaces(tx, ctx.entrepriseId, transformer));
}

/** Les places relues, transformées, relues encore : rien n'est écrit tel quel. */
async function reecrireLesPlaces(
  tx: Parameters<Parameters<typeof withEntreprise>[2]>[0],
  entrepriseId: string,
  transformer: (places: PlacesDuPapier | null) => PlacesDuPapier | null
): Promise<void> {
  const [e] = await tx
    .select({ brutes: entreprises.docPlaces })
    .from(entreprises)
    .where(eq(entreprises.id, entrepriseId))
    .limit(1);
  await tx
    .update(entreprises)
    .set({ docPlaces: lirePlaces(transformer(lirePlaces(e?.brutes))) })
    .where(eq(entreprises.id, entrepriseId));
}
