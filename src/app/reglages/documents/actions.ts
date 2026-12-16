"use server";

import { revalidatePath } from "next/cache";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerProprietaire } from "@/server/autorisation";
import { mettreAJourEntreprise, getEntreprise } from "@/server/repositories/entreprises";
import {
  ajouterUnLogoEnPlus,
  changerLesPlaces,
  changerUnLogoEnPlus,
  logosEnPlusDe,
  placerLesLogos,
  poserLImageDuFond,
  prendreLeLogoDUnePhoto,
  retirerUnLogo,
  sesLogos,
} from "@/server/repositories/logos-documents";
import type { Ctx } from "@/server/repositories/context";
import { tailleDuLogo } from "@/server/pdf/document-commun";
import { conditionsDepuisEntreprise, type ConditionsLues } from "@/lib/conditions-documents";
import {
  refusDuMessage,
  GENRES,
  MESSAGES_PAR_DEFAUT,
  type GenreDocument,
} from "@/lib/message-client";
import { logoCouche, normaliserAllure, REFUS_LOGO_COUCHE, refusDuLogo, type Allure } from "@/lib/allure-documents";
import {
  apresLeChangementDe,
  avecUnLogoEnPlus,
  boitesAllumees,
  estUnIdentifiantDeLogo,
  fondAvecUneAutreImage,
  fondDuJour,
  lirePlaces,
  LOGOS_AU_PLUS,
  placeDuJour,
  placeDUnNouveau,
  type LogoPose,
  type PlacesDuPapier,
  type TailleImage,
} from "@/lib/places-du-papier";
import { FORMAT_PAR_DEFAUT } from "@/lib/numero-documents";
import { cadreDeLaPage, placesDeLaPhoto, type CadreDeLaPage } from "@/lib/logo-de-la-photo";
import { lireAllureDevis } from "@/server/ai/services/lire-allure-devis";
import { enregistrerObjet, lireObjet, supprimerObjet } from "@/server/storage";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { preparerPhotoEntrante } from "@/server/photo-entrante";
import { preparerDocumentALire } from "@/server/document-a-lire";
import { logger } from "@/server/logger";

/**
 * Enregistre les conditions imprimées sur le devis.
 *
 * **Le refus se rend en VALEUR DE RETOUR, jamais en exception.** Le message
 * d'une exception levée par une action serveur n'arrive jamais jusqu'au patron
 * — Next.js le remplace en production par un identifiant opaque, et son banc
 * sert une version bâtie (`AGENTS.md`). Il lirait « une erreur est survenue »
 * sans aucun moyen de comprendre.
 *
 * **Elle rend les conditions RELUES en base**, jamais celles qu'on lui a
 * demandé d'écrire : c'est ce qui permet à l'écran d'afficher une valeur bornée
 * plutôt que la saisie aberrante qu'il vient de taper.
 */
export async function majConditionsAction(
  saisie: ConditionsLues
): Promise<{ ok: true; conditions: ConditionsLues } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  try {
    // Ces conditions engagent l'entreprise sur un document que le client garde :
    // elles appartiennent au patron (`docs/QUESTIONS.md` §10).
    await exigerProprietaire(ctx, "modifier les conditions des documents");
    // **LE MESSAGE NE PASSE PLUS PAR ICI — 7 septembre 2026.** Il voyageait avec
    // les conditions parce que les deux vivaient sur le même écran et
    // partageaient un bouton ; l'écran a été coupé en quatre, et chacun
    // enregistre ce qu'il montre. Les mêler obligerait maintenant à réécrire
    // trois messages pour changer un pourcentage.
    await mettreAJourEntreprise(ctx, { conditions: saisie });
    const e = await getEntreprise(ctx);
    const c = conditionsDepuisEntreprise(e);
    return {
      ok: true,
      conditions: {
        validiteJours: c.validiteJours,
        acomptePourcent: c.acomptePourcent,
        delaiPaiementJours: c.delaiPaiementJours,
        moyensPaiement: c.moyensPaiement,
        rappelerPenalites: c.rappelerPenalites,
        textePied: c.textePied,
        conditionsGenerales: c.conditionsGenerales,
      },
    };
  } catch (err) {
    // **Une panne imprévue se journalise AVANT d'être rendue.** Sans cela, le
    // patron lit « ça n'a pas été enregistré » et personne ne peut savoir
    // pourquoi — c'est le défaut muet du 11 août (`AGENTS.md`).
    logger.error("Enregistrement des conditions impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return {
      ok: false,
      raison: "Ces conditions n'ont pas pu être enregistrées. Réessayez dans un instant.",
    };
  }
}

/**
 * Enregistre SES TROIS MESSAGES au client — devis, facture, compte rendu.
 *
 * **Les trois d'un coup, et par un seul bouton.** Ils vivent sur le même écran
 * et se lisent ensemble : trois enregistrements séparés, c'est deux messages
 * corrigés et un troisième oublié parce qu'on a quitté l'écran.
 *
 * **Le refus est rendu ICI, en clair, message par message.**
 * `mettreAJourEntreprise` ignore en silence un message sans lien ou sans le mot
 * du document — c'est ce qu'il faut au plus près de la base —, mais un silence
 * à cet endroit lui laisserait croire que c'est enregistré. On le dit avec ses
 * mots, et sans lever (`AGENTS.md`).
 *
 * **Elle rend ce que la base porte**, jamais ce qu'on lui a demandé d'écrire :
 * `null` veut dire « celui d'Atlas », et l'écran doit alors réafficher ce texte
 * plutôt qu'un cadre vide qu'il croirait avoir effacé.
 */
export async function majMessagesAction(
  saisie: Partial<Record<GenreDocument, string>>
): Promise<
  | { ok: true; messages: Record<GenreDocument, string | null> }
  | { ok: false; raison: string }
> {
  const ctx = await getCurrentCtx();
  try {
    // Ce texte part au nom de l'entreprise, chez ses clients : il appartient au
    // patron, comme les conditions (`docs/QUESTIONS.md` §10).
    await exigerProprietaire(ctx, "modifier les messages au client");
    for (const genre of GENRES) {
      const texte = saisie[genre];
      if (texte === undefined) continue;
      const refus = refusDuMessage(texte.trim() || MESSAGES_PAR_DEFAUT[genre], genre);
      if (refus) return { ok: false, raison: refus };
    }
    await mettreAJourEntreprise(ctx, { messages: saisie });
    const e = await getEntreprise(ctx);
    return {
      ok: true,
      messages: {
        devis: e?.messageClient ?? null,
        facture: e?.messageClientFacture ?? null,
        passage: e?.messageClientPassage ?? null,
      },
    };
  } catch (err) {
    logger.error("Enregistrement des messages impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return {
      ok: false,
      raison: "Vos messages n'ont pas pu être enregistrés. Réessayez dans un instant.",
    };
  }
}

/**
 * Enregistre L'ALLURE de ses documents — typographie, fond, accent.
 *
 * **Séparée de celle des conditions, et c'est voulu.** Les conditions engagent
 * l'entreprise ; l'allure ne fait que peindre. Les mêler obligerait à
 * réenregistrer des conditions pour changer une couleur, et une erreur sur
 * l'une ferait perdre l'autre.
 *
 * **Elle rend l'allure RELUE en base**, jamais celle qu'on lui a demandé
 * d'écrire : une couleur mal formée retombe sur le défaut, et l'écran doit
 * montrer ce qui s'imprimera, pas ce qu'il a tapé.
 */
export async function majAllureAction(
  saisie: Allure | null
): Promise<{ ok: true; allure: Allure } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "modifier l'allure des documents");
    await mettreAJourEntreprise(ctx, { allure: saisie });
    const e = await getEntreprise(ctx);
    return {
      ok: true,
      allure: normaliserAllure({
        typographie: e?.docTypographie ?? undefined,
        fond: e?.docFond ?? undefined,
        accent: e?.docAccent ?? undefined,
      }),
    };
  } catch (err) {
    logger.error("Enregistrement de l'allure impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return {
      ok: false,
      raison: "Cette allure n'a pas pu être enregistrée. Réessayez dans un instant.",
    };
  }
}

/**
 * Enregistre le format des numéros de devis et de factures.
 *
 * **Elle rend le format RELU en base**, comme `majAllureAction` : une clef
 * inconnue y est restée celle d'avant, et l'écran doit montrer ce qui
 * s'imprimera réellement — pas ce qu'on vient de lui demander.
 *
 * *Ce que le format change ne se rattrape pas :* les documents déjà émis
 * gardent leur numéro, et la suite reprend à partir de là.
 */
export async function majFormatNumeroAction(
  clef: string
): Promise<{ ok: true; format: string } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "modifier le format des numéros");
    await mettreAJourEntreprise(ctx, { formatNumero: clef });
    const e = await getEntreprise(ctx);
    return { ok: true, format: e?.formatNumero ?? FORMAT_PAR_DEFAUT };
  } catch (err) {
    logger.error("Enregistrement du format de numéro impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return {
      ok: false,
      raison: "Ce format n'a pas pu être enregistré. Réessayez dans un instant.",
    };
  }
}

/**
 * SES LOGOS : le sien, et ceux qu'il ajoute à côté (sa demande du 9 décembre
 * 2026, *« faut aussi la possibilité d'ajouter plusieurs logo »*, planche
 * `appli/logo-a-sa-place.html`). Chaque geste rend ses logos et leurs places
 * **relus en base**, jamais ce que l'écran croit avoir envoyé.
 */
export type EtatDesLogos =
  | {
      ok: true;
      logos: LogoPose[];
      places: PlacesDuPapier | null;
      /** L'image propre du fond de page (migration 0227), ou `null` : il porte son logo. */
      fond: string | null;
    }
  | { ok: false; raison: string };

const IMAGE_ILLISIBLE = "Cette image ne s'ouvre pas. Essayez un PNG ou un JPEG.";
const QUATRE_AU_PLUS = "Quatre logos au plus.";
/** Un écran resté ouvert sur un logo retiré ailleurs. */
const LOGO_PARTI = "Ce logo n'est plus là. Rechargez l'écran.";
const NON_ENREGISTREE = "Cette image n'a pas pu être enregistrée. Réessayez.";

type ImageRecue = { octets: Buffer; extension: string; mime: string; taille: TailleImage };

/**
 * L'image reçue, refusée ou prête : le format, la limite, le nettoyage, et sa
 * taille **lue par le lecteur du PDF** (`tailleDuLogo`). Une image qu'il ne
 * lit pas partirait sans logo sur le devis du client ; elle se refuse ici,
 * pendant qu'il peut en choisir une autre.
 */
async function imageRecue(
  ctx: Ctx,
  formData: FormData
): Promise<({ ok: true } & ImageRecue) | { ok: false; raison: string }> {
  const fichier = formData.get("fichier");
  if (!(fichier instanceof File)) return { ok: false, raison: "Aucune image reçue." };

  // **Le refus vient de la même fonction que l'écran** (`refusDuLogo`) : un
  // format que le PDF ne sait pas embarquer doit être dit ici, pendant qu'il
  // peut encore en choisir un autre — pas découvert sur le devis du client.
  const refus = refusDuLogo(fichier.type, fichier.size);
  if (refus) return { ok: false, raison: refus };

  const limite = await verifierLimite(
    `televersement:${ctx.entrepriseId}`,
    LIMITES.televersementFichier
  );
  if (!limite.autorise) return { ok: false, raison: limite.message };

  /**
   * **LE LOGO EST NETTOYÉ, LUI AUSSI — et il partait le plus loin de tous.**
   *
   * Trouvé le 24 août 2026 en recensant les chemins d'image pour M3 : ce
   * chemin-ci n'était dans aucun des six points du brief, et c'est celui qui
   * expose le plus. Un logo choisi dans la photothèque — une enseigne
   * photographiée au téléphone, ce que fait un artisan — porte les
   * coordonnées GPS de l'endroit où la photo a été prise. Et ce fichier est
   * **embarqué dans chaque devis et chaque facture** envoyés aux clients :
   * les métadonnées voyageaient avec, chez des tiers, indéfiniment.
   *
   * `refusDuLogo` reste AVANT : son message parle du PDF (« ce format ne
   * s'imprime pas sur un devis »), ce que la porte commune ne saurait pas
   * dire. Elle vient ensuite, pour nettoyer et pour refuser un fichier qui
   * n'est pas ce qu'il prétend être.
   */
  const prete = await preparerPhotoEntrante(fichier, "logo d'entreprise");
  if (!prete.ok) return { ok: false, raison: prete.raison };

  const { octets, extension, mimeType } = prete.photo;
  // Couchée, elle partirait de côté sur chaque devis : l'écran la repeint
  // debout (`logoPret`), et une autre porte n'a pas à en ranger une.
  if (logoCouche(octets, mimeType)) return { ok: false, raison: REFUS_LOGO_COUCHE };
  const taille = await tailleDuLogo({ octets, mime: mimeType });
  if (!taille) return { ok: false, raison: IMAGE_ILLISIBLE };
  return { ok: true, octets, extension, mime: mimeType, taille };
}

/**
 * La taille d'un logo déjà rangé, ou `null` : illisible, sa place ne suit pas
 * le changement, et le document le pose comme avant. Le défaut se journalise
 * (`AGENTS.md` : un défaut muet se rend d'abord bavard).
 */
async function tailleDe(storageKey: string | null, mime: string | null): Promise<TailleImage | null> {
  if (!storageKey || !mime) return null;
  const octets = await lireObjet(storageKey).catch((err: unknown) => {
    logger.warn("Logo illisible : sa place n'a pas pu suivre", {
      storageKey,
      erreur: err instanceof Error ? err.message : String(err),
    });
    return null;
  });
  return octets ? tailleDuLogo({ octets, mime }) : null;
}

async function etatDesLogos(ctx: Ctx): Promise<EtatDesLogos> {
  return { ok: true, ...(await sesLogos(ctx)) };
}

/**
 * « Ajouter un logo ». Sans logo encore, c'est le sien. Sinon il se pose à
 * droite du dernier allumé, à son haut, à la taille du jour
 * (`placeDUnNouveau`). Quatre au plus.
 *
 * **L'image d'abord, la ligne ensuite** ; un refus (déjà quatre) efface
 * l'image rangée pour rien.
 */
export async function ajouterLogoAction(formData: FormData): Promise<EtatDesLogos> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "ajouter un logo aux documents");
    const recue = await imageRecue(ctx, formData);
    if (!recue.ok) return recue;

    const entreprise = await getEntreprise(ctx);
    if (!entreprise?.logoStorageKey) {
      const objet = await enregistrerObjet(
        `entreprises/${ctx.entrepriseId}/logo`,
        recue.octets,
        recue.extension,
        recue.mime
      );
      await mettreAJourEntreprise(ctx, { logo: { storageKey: objet.storageKey, mime: recue.mime } });
      return etatDesLogos(ctx);
    }

    const enPlus = await logosEnPlusDe(ctx);
    if (enPlus.length >= LOGOS_AU_PLUS - 1) return { ok: false, raison: QUATRE_AU_PLUS };
    const tailleDuSien = await tailleDe(entreprise.logoStorageKey, entreprise.logoMime);
    const tailles = [
      { id: null, taille: tailleDuSien },
      ...(await Promise.all(
        enPlus.map(async (l) => ({ id: l.id, taille: await tailleDe(l.storageKey, l.mime) }))
      )),
    ];
    const place = placeDUnNouveau(
      boitesAllumees(lirePlaces(entreprise.docPlaces), tailles),
      recue.taille.largeur,
      recue.taille.hauteur
    );
    // Le sien s'écrit à la place du jour s'il n'en avait pas : le nouveau a
    // besoin d'une page où se tenir. Illisible, le sien ne se dessine pas, et
    // n'importe quelle taille fait l'affaire.
    const sienDuJour = placeDuJour(
      tailleDuSien?.largeur ?? recue.taille.largeur,
      tailleDuSien?.hauteur ?? recue.taille.hauteur
    );

    const objet = await enregistrerObjet(
      `entreprises/${ctx.entrepriseId}/logos`,
      recue.octets,
      recue.extension,
      recue.mime
    );
    const ajoute = await ajouterUnLogoEnPlus(
      ctx,
      { storageKey: objet.storageKey, mime: recue.mime },
      (places, id) => avecUnLogoEnPlus(places, sienDuJour, id, place)
    );
    if (!ajoute) {
      await supprimerObjet(objet.storageKey);
      return { ok: false, raison: QUATRE_AU_PLUS };
    }
    return etatDesLogos(ctx);
  } catch (err) {
    logger.error("Ajout d'un logo impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: NON_ENREGISTREE };
  }
}

/**
 * « Changer » : le sien (pas de champ `logo`) ou un logo en plus (son
 * identifiant). **Il garde sa place et sa hauteur ; sa largeur suit l'image**
 * (la planche, `apresLeChangementDe`).
 *
 * **L'ancien fichier est supprimé APRÈS que le nouveau soit écrit en base.**
 * L'inverse — effacer puis écrire — laisse, si l'écriture tombe, une entreprise
 * qui pointe vers une image qui n'existe plus : le devis partirait sans logo et
 * personne ne saurait pourquoi.
 */
export async function changerLogoAction(formData: FormData): Promise<EtatDesLogos> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "changer le logo des documents");
    const id = formData.get("logo");
    if (id !== null && !estUnIdentifiantDeLogo(id)) return { ok: false, raison: LOGO_PARTI };
    const recue = await imageRecue(ctx, formData);
    if (!recue.ok) return recue;

    if (id === null) {
      const avant = await getEntreprise(ctx);
      const tailleAvant = await tailleDe(avant?.logoStorageKey ?? null, avant?.logoMime ?? null);
      const places = lirePlaces(avant?.docPlaces);
      const objet = await enregistrerObjet(
        `entreprises/${ctx.entrepriseId}/logo`,
        recue.octets,
        recue.extension,
        recue.mime
      );
      await mettreAJourEntreprise(ctx, {
        logo: { storageKey: objet.storageKey, mime: recue.mime },
        ...(places && tailleAvant
          ? { places: apresLeChangementDe(places, null, tailleAvant, recue.taille) }
          : {}),
      });
      if (avant?.logoStorageKey) await supprimerObjet(avant.logoStorageKey);
      return etatDesLogos(ctx);
    }

    const avant = (await logosEnPlusDe(ctx)).find((l) => l.id === id);
    if (!avant) return { ok: false, raison: LOGO_PARTI };
    const tailleAvant = await tailleDe(avant.storageKey, avant.mime);
    const objet = await enregistrerObjet(
      `entreprises/${ctx.entrepriseId}/logos`,
      recue.octets,
      recue.extension,
      recue.mime
    );
    const ancienne = await changerUnLogoEnPlus(
      ctx,
      id,
      { storageKey: objet.storageKey, mime: recue.mime },
      (places) => (tailleAvant ? apresLeChangementDe(places, id, tailleAvant, recue.taille) : places)
    );
    if (ancienne === null) {
      await supprimerObjet(objet.storageKey);
      return { ok: false, raison: LOGO_PARTI };
    }
    await supprimerObjet(ancienne);
    return etatDesLogos(ctx);
  } catch (err) {
    logger.error("Enregistrement du logo impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: NON_ENREGISTREE };
  }
}

/**
 * LE FOND DE PAGE, « Changer » (sa planche du 8 décembre 2026, lot 2) : il
 * prend une image à lui, au lieu de son logo.
 *
 * **Même largeur, même centre, son propre rapport** (`fondAvecUneAutreImage`,
 * la planche) ; sans fond encore, il se pose à sa place du jour, allumé (le
 * bouton ne se montre que fond allumé). Une image d'avant illisible ne dit
 * plus son rapport : la place reste, l'image seule change.
 *
 * **L'image passe par la porte du logo** (`imageRecue`) : elle part sur chaque
 * page de chaque devis, ses métadonnées n'ont pas à voyager avec. L'ancien
 * fichier s'efface APRÈS l'écriture, comme pour le logo.
 */
export async function changerFondAction(formData: FormData): Promise<EtatDesLogos> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "changer l'image du fond des documents");
    const recue = await imageRecue(ctx, formData);
    if (!recue.ok) return recue;

    const avant = await getEntreprise(ctx);
    const places = lirePlaces(avant?.docPlaces);
    // L'image que le fond portait jusqu'ici : la sienne propre, ou son logo.
    const tailleAvant =
      places?.fond?.autre && avant?.fondStorageKey
        ? await tailleDe(avant.fondStorageKey, avant.fondMime)
        : await tailleDe(avant?.logoStorageKey ?? null, avant?.logoMime ?? null);
    const rapportApres = recue.taille.largeur / recue.taille.hauteur;

    const objet = await enregistrerObjet(
      `entreprises/${ctx.entrepriseId}/fond`,
      recue.octets,
      recue.extension,
      recue.mime
    );
    const ancienne = await poserLImageDuFond(ctx, { storageKey: objet.storageKey, mime: recue.mime }, (lues) => {
      const fond = lues?.fond;
      const place = !fond
        ? fondDuJour(rapportApres, true)
        : tailleAvant
          ? fondAvecUneAutreImage(fond, tailleAvant.largeur / tailleAvant.hauteur, rapportApres, true)
          : { ...fond, autre: true };
      return { ...(lues ?? {}), fond: { ...place, visible: true } };
    });
    if (ancienne && ancienne !== objet.storageKey) await supprimerObjet(ancienne);
    return etatDesLogos(ctx);
  } catch (err) {
    logger.error("Enregistrement de l'image du fond impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: NON_ENREGISTREE };
  }
}

/**
 * « Mon logo » : le fond reprend son logo, à la même largeur et au même
 * centre, et l'image qu'il lui avait donnée s'efface (rien ne la lit plus).
 */
export async function fondSurMonLogoAction(): Promise<EtatDesLogos> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "rendre son logo au fond des documents");
    const avant = await getEntreprise(ctx);
    if (!avant?.logoStorageKey) return { ok: false, raison: "Choisissez d'abord votre logo." };
    const tailleDuSien = await tailleDe(avant.logoStorageKey, avant.logoMime);
    const tailleAvant = await tailleDe(avant.fondStorageKey, avant.fondMime);

    const ancienne = await poserLImageDuFond(ctx, null, (lues) => {
      const fond = lues?.fond;
      if (!fond) return lues;
      const place =
        tailleAvant && tailleDuSien
          ? fondAvecUneAutreImage(
              fond,
              tailleAvant.largeur / tailleAvant.hauteur,
              tailleDuSien.largeur / tailleDuSien.hauteur,
              false
            )
          : { ...fond, autre: false };
      return { ...lues, fond: place };
    });
    if (ancienne) await supprimerObjet(ancienne);
    return etatDesLogos(ctx);
  } catch (err) {
    logger.error("Retour du fond sur son logo impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Le fond n'a pas pu reprendre votre logo. Réessayez." };
  }
}

/**
 * L'interrupteur « En fond de page » de L'allure. Cet écran n'a pas les
 * tailles des images sous la main : c'est ici qu'elles se lisent.
 *
 * Allumé pour la première fois, le fond se pose à sa place du jour, au rapport
 * de l'image qu'il porte : la sienne propre s'il en a une, sinon son logo
 * (illisible : un carré, que le PDF rebornera à la vraie image). Allumé ou
 * éteint avec une place, seule la visibilité change : sa place, son angle et
 * son intensité l'attendent.
 */
export async function basculerFondAction(visible: boolean): Promise<EtatDesLogos> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "allumer le fond des documents");
    if (typeof visible !== "boolean") return { ok: false, raison: NON_ENREGISTREE };
    const e = await getEntreprise(ctx);
    const deja = lirePlaces(e?.docPlaces)?.fond;
    let premiere: PlacesDuPapier["fond"] | undefined;
    if (!deja && visible) {
      const autre = !!e?.fondStorageKey;
      const taille = autre
        ? await tailleDe(e?.fondStorageKey ?? null, e?.fondMime ?? null)
        : await tailleDe(e?.logoStorageKey ?? null, e?.logoMime ?? null);
      premiere = fondDuJour(taille ? taille.largeur / taille.hauteur : 1, autre);
    }
    await changerLesPlaces(ctx, (lues) => {
      const fond = lues?.fond ?? premiere;
      return fond ? { ...(lues ?? {}), fond: { ...fond, visible } } : lues;
    });
    // L'aperçu de L'allure se relit, comme après « Placer mon logo ».
    revalidatePath("/reglages/documents/allure");
    return etatDesLogos(ctx);
  } catch (err) {
    logger.error("Bascule du fond de page impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Le fond n'a pas pu changer. Réessayez dans un instant." };
  }
}

/**
 * Reprendre l'allure d'un devis PHOTOGRAPHIÉ — sa demande du 25 août 2026.
 *
 * **Ce qui est repris, et ce qui ne l'est pas** (tranché sur la maquette
 * `appli/photographier-mon-devis.html`) : les couleurs, la police reconnue et
 * les mentions/conditions. Jamais les lignes ni les prix.
 *
 * **Le logo se PROPOSE, il ne se pose pas** (sa planche du 16 décembre 2026,
 * `appli/soignee/photo-reprend-le-logo.html`) : l'action rend où la photo le
 * montre, et le fond de page qui le reprend ; le téléphone le découpe, le lui
 * montre, et « Prendre ce logo » (`prendreLeLogoDeLaPhotoAction`) seul le pose.
 *
 * **On ne remplace que ce qui a été LU.** Un champ que la lecture n'a pas su
 * tirer (`null`) laisse la valeur d'avant : photographier un devis ne doit pas
 * effacer une couleur qu'il avait posée à la main et que la photo n'a pas vue.
 *
 * **La photo est nettoyée comme le logo** (`preparerPhotoEntrante`) : un devis
 * photographié porte les coordonnées GPS du lieu de la prise, et ce fichier ne
 * doit pas traîner. Le refus se rend en valeur, jamais en exception
 * (`AGENTS.md`).
 *
 * **Et un PDF passe aussi** (sa demande du 8 décembre 2026) : son devis d'un
 * autre logiciel est un PDF reçu par courriel. La porte des documents
 * (`document-a-lire.ts`) tient les deux, et la photo y passe toujours par
 * celle des images.
 */
export async function reprendreAllurePhotoAction(
  formData: FormData
): Promise<
  | {
      ok: true;
      repris: string[];
      reserve: string | null;
      allure: Allure;
      /** Où la page montre le logo, à découper sur le téléphone ; `null` : aucun. */
      logo: CadreDeLaPage | null;
      /** Où la page le reprend en fond, ou `null`. */
      fondDeLaPage: CadreDeLaPage | null;
    }
  | { ok: false; raison: string }
> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "reprendre l'allure d'un document photographié");

    const fichier = formData.get("fichier");
    if (!(fichier instanceof File)) return { ok: false, raison: "Aucune image reçue." };

    const limite = await verifierLimite(
      `televersement:${ctx.entrepriseId}`,
      LIMITES.televersementFichier
    );
    if (!limite.autorise) return { ok: false, raison: limite.message };

    const pret = await preparerDocumentALire(fichier, "devis dont on reprend l'allure");
    if (!pret.ok) return { ok: false, raison: pret.raison };

    const lu = await lireAllureDevis(pret.document.octets.toString("base64"), pret.document.mimeType);
    if (!lu.ok) return { ok: false, raison: lu.raison };

    // **On fusionne : le lu prime, l'existant comble.** Un champ non lu (`null`)
    // ne doit pas écraser ce qu'il avait posé.
    const e = await getEntreprise(ctx);
    const actuelle = normaliserAllure({
      typographie: e?.docTypographie ?? undefined,
      fond: e?.docFond ?? undefined,
      accent: e?.docAccent ?? undefined,
    });
    const allure: Allure = {
      typographie: lu.allure.typographie ?? actuelle.typographie,
      fond: lu.allure.fond ?? actuelle.fond,
      accent: lu.allure.accent ?? actuelle.accent,
    };

    // **Ce que la photo n'a pas lu (`null`) ne s'ENVOIE pas**, et c'est le dépôt
    // qui garde le reste tel quel (`normaliserConditions`, 14 septembre 2026).
    // Cette action renvoyait les six réglages relus autour de ceux de la
    // photo — et n'avait pas appris la clef née le 13 (0090) : ses conditions
    // générales repartaient à « effacé », plus rien ne s'imprimait au dos du
    // devis. Une relecture ici ne peut que retomber dans cet oubli.
    const cl = lu.allure.conditions;
    const conditions: ConditionsLues = {
      ...(cl.validiteJours !== null ? { validiteJours: cl.validiteJours } : {}),
      ...(cl.acomptePourcent !== null ? { acomptePourcent: cl.acomptePourcent } : {}),
      ...(cl.delaiPaiementJours !== null ? { delaiPaiementJours: cl.delaiPaiementJours } : {}),
      ...(cl.moyensPaiement !== null ? { moyensPaiement: cl.moyensPaiement } : {}),
      ...(cl.rappelerPenalites !== null ? { rappelerPenalites: cl.rappelerPenalites } : {}),
      ...(cl.textePied !== null ? { textePied: cl.textePied } : {}),
    };

    await mettreAJourEntreprise(ctx, { allure, conditions });

    // **On relit la base, jamais ce qu'on vient de demander.** Une couleur mal
    // formée y est retombée sur le défaut, et l'écran doit montrer ce qui
    // s'imprimera — c'est la règle des deux autres actions de cet écran.
    const apres = await getEntreprise(ctx);
    const allureRelue = normaliserAllure({
      typographie: apres?.docTypographie ?? undefined,
      fond: apres?.docFond ?? undefined,
      accent: apres?.docAccent ?? undefined,
    });
    // Ce qui a réellement été repris — pour que l'écran le montre, et ne
    // laisse pas croire qu'il a pris ce que la photo n'a pas vu.
    const repris: string[] = [];
    if (lu.allure.fond !== null || lu.allure.accent !== null) repris.push("vos couleurs");
    if (lu.allure.typographie !== null) repris.push("votre police");
    const aDesConditions =
      cl.validiteJours !== null ||
      cl.acomptePourcent !== null ||
      cl.delaiPaiementJours !== null ||
      cl.moyensPaiement !== null ||
      cl.rappelerPenalites !== null ||
      cl.textePied !== null;
    if (aDesConditions) repris.push("vos mentions");

    // Les mentions relues ne repartent pas vers l'écran : celui de l'allure ne
    // les montre plus depuis le découpage du 7 septembre, et un retour que
    // personne ne lit finit par mentir — celui-ci ignorait déjà les conditions
    // générales.
    return {
      ok: true,
      repris,
      reserve: lu.allure.reserve,
      allure: allureRelue,
      logo: lu.allure.logo,
      fondDeLaPage: lu.allure.fondDeLaPage,
    };
  } catch (err) {
    logger.error("Reprise de l'allure depuis une photo impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return {
      ok: false,
      raison: "Cette photo n'a pas pu être lue. Réessayez dans un instant.",
    };
  }
}

/**
 * « PRENDRE CE LOGO » — le logo découpé d'une photo de devis (sa planche du
 * 16 décembre 2026, `appli/soignee/photo-reprend-le-logo.html`). Il remplace
 * le sien, se pose à la place que la photo montre (`cadre`, en fractions de la
 * page), et, quand la photo le porte en fond de page (`fond`), le fond le
 * reprend à sa place, en filigrane.
 *
 * **L'image passe par la porte du logo** (`imageRecue`) : le format, la
 * limite, le nettoyage, la taille lue par le PDF. **Les cadres se relisent**
 * (`cadreDeLaPage`), et les places se bornent comme sur « Placer mon logo »
 * (`placesDeLaPhoto`) : rien n'est cru sur parole. Les anciens fichiers
 * s'effacent APRÈS l'écriture, la règle du logo.
 */
export async function prendreLeLogoDeLaPhotoAction(formData: FormData): Promise<EtatDesLogos> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "prendre le logo d'un document photographié");
    const enCadre = (v: FormDataEntryValue | null) => (typeof v === "string" ? cadreDeLaPage(v.split(",").map(Number)) : null);
    const cadre = enCadre(formData.get("cadre"));
    const fondEnvoye = formData.get("fond");
    const fond = enCadre(fondEnvoye);
    if (!cadre || (fondEnvoye !== null && !fond)) {
      logger.warn("Logo d'une photo : cadre illisible", { cadre: formData.get("cadre"), fond: fondEnvoye });
      return { ok: false, raison: NON_ENREGISTREE };
    }
    const recue = await imageRecue(ctx, formData);
    if (!recue.ok) return recue;

    const objet = await enregistrerObjet(
      `entreprises/${ctx.entrepriseId}/logo`,
      recue.octets,
      recue.extension,
      recue.mime
    );
    const anciennes = await prendreLeLogoDUnePhoto(ctx, { storageKey: objet.storageKey, mime: recue.mime }, fond !== null, (lues) =>
      placesDeLaPhoto(lues, recue.taille.largeur / recue.taille.hauteur, cadre, fond)
    );
    for (const cle of anciennes) await supprimerObjet(cle);
    // L'aperçu de L'allure se relit, comme après « Placer mon logo ».
    revalidatePath("/reglages/documents/allure");
    return etatDesLogos(ctx);
  } catch (err) {
    logger.error("Le logo de la photo n'a pas pu être pris", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: NON_ENREGISTREE };
  }
}

/**
 * « Retirer » : le sien (`id` à `null`) ou un logo en plus. Le fichier part
 * avec la ligne : rien ne le lit plus. Le sien retiré, le suivant devient le
 * premier, là où il était (`retirerUnLogo`).
 */
export async function retirerLogoAction(id: string | null): Promise<EtatDesLogos> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "retirer le logo des documents");
    if (id !== null && !estUnIdentifiantDeLogo(id)) return { ok: false, raison: LOGO_PARTI };
    const ancienne = await retirerUnLogo(ctx, id);
    if (ancienne) await supprimerObjet(ancienne);
    return etatDesLogos(ctx);
  } catch (err) {
    logger.error("Retrait du logo impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Ce logo n'a pas pu être retiré. Réessayez." };
  }
}

/**
 * LE LOGO À SA PLACE — sa planche du 8 décembre 2026, codée le 9.
 *
 * L'écran « Placer mon logo » enregistre au fur et à mesure, à la fin de
 * chaque geste : `null` quand il revient à la place d'aujourd'hui (c'est
 * l'écran qui le sait, il a les images sous les yeux), sinon leurs places.
 *
 * **Rien n'est cru sur parole** : `placerLesLogos` ne garde que les logos qui
 * existent, et relit le tout par `lirePlaces` ; ce qui ne se relit pas
 * s'écrit `null`.
 */
export async function placerLogoAction(
  saisie: PlacesDuPapier | null
): Promise<{ ok: true } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "placer le logo sur les documents");
    await placerLesLogos(ctx, saisie);
    // **L'aperçu de L'allure se relit au retour** (9 décembre 2026). La flèche
    // y ramène en reculant (`FlecheRetour`), et Next rend alors la page telle
    // qu'il l'avait gardée : le logo y restait à son ancienne place, ou caché.
    revalidatePath("/reglages/documents/allure");
    return { ok: true };
  } catch (err) {
    logger.error("Enregistrement de la place du logo impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Cette place n'a pas pu être enregistrée. Réessayez dans un instant." };
  }
}
