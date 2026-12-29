"use server";

import { randomUUID } from "node:crypto";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerProprietaire } from "@/server/autorisation";
import { mettreAJourEntreprise, getEntreprise } from "@/server/repositories/entreprises";
import {
  reglerUnDocument,
  reprendreLeDevis,
  sesReglages,
  validerLesAllures,
  type Changement,
} from "@/server/repositories/allures-documents";
import {
  allureAEcrire,
  avecLeLogoDeLaPhoto,
  avecSonLogo,
  avecUnAutreLogo,
  avecLaForme,
  avecLaFormeDuDevis,
  avecUneAutreImage,
  avecUneImageDeFond,
  estUnDocumentHabille,
  fondBascule,
  fondSurSonLogo,
  placesGardees,
  sansCeLogo,
  sonLogo,
  type AlluresMontrees,
  type DocumentHabille,
  type ImageRangee,
  type ReglagesDuPapier,
} from "@/lib/reglages-du-papier";
import type { Ctx } from "@/server/repositories/context";
import { tailleDuLogo } from "@/server/pdf/document-commun";
import { conditionsDepuisEntreprise, type ConditionsLues } from "@/lib/conditions-documents";
import {
  refusDuMessage,
  GENRES,
  MESSAGES_PAR_DEFAUT,
  type GenreDocument,
} from "@/lib/message-client";
import { refusDuLogo, type Allure } from "@/lib/allure-documents";
import {
  boitesAllumees,
  estUnIdentifiantDeLogo,
  LOGOS_AU_PLUS,
  placeDuJour,
  placeDUnNouveau,
  type PlacesDuPapier,
  type TailleImage,
} from "@/lib/places-du-papier";
import { FORMAT_PAR_DEFAUT } from "@/lib/numero-documents";
import { lireForme } from "@/lib/tableau-en-cases";
import { cadreDeLaPage, pageRecue, type CadreDeLaPage, type CadreLu } from "@/lib/logo-de-la-photo";
import { lireAllureDevis, reprendreAllureLue } from "@/server/ai/services/lire-allure-devis";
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
    declarerLEcriture();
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
    declarerLEcriture();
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
 * Enregistre L'ALLURE d'un de ses documents — typographie, fond, accent.
 *
 * **Séparée de celle des conditions, et c'est voulu.** Les conditions engagent
 * l'entreprise ; l'allure ne fait que peindre. Les mêler obligerait à
 * réenregistrer des conditions pour changer une couleur, et une erreur sur
 * l'une ferait perdre l'autre.
 *
 * **Elle rend l'allure RELUE**, jamais celle qu'on lui a demandé d'écrire : une
 * couleur mal formée retombe sur le défaut, et l'écran doit montrer ce qui
 * s'imprimera, pas ce qu'il a tapé.
 */
export async function majAllureAction(document: DocumentHabille, saisie: Allure | null): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "modifier l'allure des documents");
    const allure = allureAEcrire(saisie);
    return repondre(await reglerUnDocument(ctx, exigerUnDocument(document), (r) => ({ ...r, allure })));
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

/** « La même chose pour la facture » : elle reprend tout du devis, tel qu'il est réglé. */
export async function memeChosePourLaFactureAction(): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "donner à la facture l'allure du devis");
    return repondre(await reprendreLeDevis(ctx));
  } catch (err) {
    logger.error("Reprise de l'allure du devis par la facture impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "La facture n'a pas pu reprendre le devis. Réessayez dans un instant." };
  }
}

/** « Valider » : ce qu'il a réglé s'imprime désormais. Avant ce geste, aucun document ne change. */
export async function validerLesAlluresAction(): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "valider l'allure des documents");
    return repondre(await validerLesAllures(ctx));
  } catch (err) {
    logger.error("Validation de l'allure des documents impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Rien n'a été validé. Réessayez dans un instant." };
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
    declarerLEcriture();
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
 * CHAQUE GESTE NE RÈGLE QU'UN DOCUMENT, le devis ou la facture, et rend les
 * deux **relus en base**, jamais ce que l'écran croit avoir envoyé : leurs
 * réglages, et ceux qui attendent « Valider » (migration 0253).
 */
export type EtatDesAllures = ({ ok: true } & AlluresMontrees) | { ok: false; raison: string };

/** Le document qu'un geste désigne ; autre chose n'est pas venu de l'écran. */
function exigerUnDocument(v: unknown): DocumentHabille {
  if (!estUnDocumentHabille(v)) throw new Error(`Document inconnu : ${String(v)}`);
  return v;
}

/**
 * La fin commune de chaque geste : les images que plus rien ne porte
 * s'effacent, APRÈS l'écriture, et l'écran reçoit les deux documents.
 * `null` : le geste est refusé, rien n'a été écrit ; `raison` le dit.
 */
async function repondre(changement: Changement | null, raison = NON_ENREGISTREE): Promise<EtatDesAllures> {
  if (!changement) return { ok: false, raison };
  for (const cle of changement.aEffacer) await supprimerObjet(cle);
  declarerLEcriture();
  return { ok: true, ...changement.allures };
}

/** Range l'image, règle le document, et reprend l'image si le geste est refusé (`null`). */
async function avecSonImage(
  ctx: Ctx,
  document: DocumentHabille,
  dossier: "logo" | "logos" | "fond",
  recue: ImageRecue,
  transformer: (r: ReglagesDuPapier, image: ImageRangee) => ReglagesDuPapier | null
): Promise<Changement | null> {
  const objet = await enregistrerObjet(`entreprises/${ctx.entrepriseId}/${dossier}`, recue.octets, recue.extension, recue.mime);
  const image = { cle: objet.storageKey, mime: recue.mime };
  const changement = await reglerUnDocument(ctx, document, (r) => transformer(r, image));
  if (!changement) await supprimerObjet(objet.storageKey);
  return changement;
}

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

  // **Chaque refus d'ici se journalise** (`AGENTS.md` : un défaut muet se rend
  // d'abord bavard). La photo couchée du fond rougissait dans chaque batterie,
  // jamais seule, et le journal ne disait pas ce qui l'avait renvoyée.
  // `preparerPhotoEntrante` journalise déjà les siens.
  const refuser = (raison: string, cause: string) => {
    logger.info("Image du logo refusée", { cause, type: fichier.type, octets: fichier.size });
    return { ok: false as const, raison };
  };

  // **Le refus vient de la même fonction que l'écran** (`refusDuLogo`) : un
  // format que le PDF ne sait pas embarquer doit être dit ici, pendant qu'il
  // peut encore en choisir un autre — pas découvert sur le devis du client.
  const refus = refusDuLogo(fichier.type, fichier.size);
  if (refus) return refuser(refus, "format ou poids");

  const limite = await verifierLimite(
    `televersement:${ctx.entrepriseId}`,
    LIMITES.televersementFichier
  );
  if (!limite.autorise) return refuser(limite.message, "limite de téléversement");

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
  const taille = await tailleDuLogo({ octets, mime: mimeType });
  if (!taille) return refuser(IMAGE_ILLISIBLE, "illisible par le lecteur du PDF");
  return { ok: true, octets, extension, mime: mimeType, taille };
}

/**
 * La taille d'une image déjà rangée, ou `null` : illisible, sa place ne suit
 * pas le changement, et le document la pose comme avant. Le défaut se
 * journalise (`AGENTS.md` : un défaut muet se rend d'abord bavard).
 */
async function tailleDe(image: ImageRangee | null | undefined): Promise<TailleImage | null> {
  if (!image) return null;
  const octets = await lireObjet(image.cle).catch((err: unknown) => {
    logger.warn("Logo illisible : sa place n'a pas pu suivre", {
      storageKey: image.cle,
      erreur: err instanceof Error ? err.message : String(err),
    });
    return null;
  });
  return octets ? tailleDuLogo({ octets, mime: image.mime }) : null;
}

/**
 * « Ajouter un logo ». Sans logo encore, c'est le sien. Sinon il se pose à
 * droite du dernier allumé, à son haut, à la taille du jour
 * (`placeDUnNouveau`). Quatre au plus.
 *
 * **L'image d'abord, la ligne ensuite** ; un refus (déjà quatre) efface
 * l'image rangée pour rien.
 */
export async function ajouterLogoAction(formData: FormData): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "ajouter un logo aux documents");
    const document = exigerUnDocument(formData.get("document"));
    const recue = await imageRecue(ctx, formData);
    if (!recue.ok) return recue;

    const avant = await sesReglages(ctx, document);
    if (!sonLogo(avant)) return repondre(await avecSonImage(ctx, document, "logo", recue, avecSonLogo));
    if (avant.logos.length >= LOGOS_AU_PLUS) return { ok: false, raison: QUATRE_AU_PLUS };
    const tailles = await Promise.all(avant.logos.map(async (l) => ({ id: l.id, taille: await tailleDe(l) })));
    const place = placeDUnNouveau(boitesAllumees(avant.places, tailles), recue.taille.largeur, recue.taille.hauteur);
    // Le sien s'écrit à la place du jour s'il n'en avait pas : le nouveau a
    // besoin d'une page où se tenir. Illisible, le sien ne se dessine pas, et
    // n'importe quelle taille fait l'affaire.
    const tailleDuSien = tailles.find((t) => t.id === null)?.taille ?? recue.taille;
    const sienDuJour = placeDuJour(tailleDuSien.largeur, tailleDuSien.hauteur);
    const id = randomUUID();
    // Le compte se refait DANS la transaction : l'écran a pu en ajouter un entre-temps.
    return repondre(
      await avecSonImage(ctx, document, "logos", recue, (r, image) => avecUnAutreLogo(r, id, image, sienDuJour, place)),
      QUATRE_AU_PLUS
    );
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
 */
export async function changerLogoAction(formData: FormData): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "changer le logo des documents");
    const document = exigerUnDocument(formData.get("document"));
    const id = formData.get("logo");
    if (id !== null && !estUnIdentifiantDeLogo(id)) return { ok: false, raison: LOGO_PARTI };
    const recue = await imageRecue(ctx, formData);
    if (!recue.ok) return recue;

    const avant = (await sesReglages(ctx, document)).logos.find((l) => l.id === id);
    if (!avant) return { ok: false, raison: LOGO_PARTI };
    const tailleAvant = await tailleDe(avant);
    return repondre(
      await avecSonImage(ctx, document, id === null ? "logo" : "logos", recue, (r, image) =>
        avecUneAutreImage(r, id, image, tailleAvant, recue.taille)
      ),
      LOGO_PARTI
    );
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
 * page de chaque document, ses métadonnées n'ont pas à voyager avec.
 */
export async function changerFondAction(formData: FormData): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "changer l'image du fond des documents");
    const document = exigerUnDocument(formData.get("document"));
    const recue = await imageRecue(ctx, formData);
    if (!recue.ok) return recue;

    const avant = await sesReglages(ctx, document);
    // L'image que le fond portait jusqu'ici : la sienne propre, ou son logo.
    const tailleAvant = await tailleDe(avant.fond ?? sonLogo(avant));
    return repondre(
      await avecSonImage(ctx, document, "fond", recue, (r, image) => avecUneImageDeFond(r, image, tailleAvant, recue.taille))
    );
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
export async function fondSurMonLogoAction(document: DocumentHabille): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "rendre son logo au fond des documents");
    exigerUnDocument(document);
    const avant = await sesReglages(ctx, document);
    const sien = sonLogo(avant);
    if (!sien) return { ok: false, raison: "Choisissez d'abord votre logo." };
    const tailleDuSien = await tailleDe(sien);
    const tailleAvant = await tailleDe(avant.fond);
    return repondre(await reglerUnDocument(ctx, document, (r) => fondSurSonLogo(r, tailleAvant, tailleDuSien)));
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
export async function basculerFondAction(document: DocumentHabille, visible: boolean): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "allumer le fond des documents");
    exigerUnDocument(document);
    if (typeof visible !== "boolean") return { ok: false, raison: NON_ENREGISTREE };
    const avant = await sesReglages(ctx, document);
    // L'image ne se lit que pour la première place, la seule qui en dépende.
    const image = visible && !avant.places?.fond ? await tailleDe(avant.fond ?? sonLogo(avant)) : null;
    return repondre(await reglerUnDocument(ctx, document, (r) => fondBascule(r, visible, image)));
  } catch (err) {
    logger.error("Bascule du fond de page impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Le fond n'a pas pu changer. Réessayez dans un instant." };
  }
}

/**
 * LE DEVIS ET LA FACTURE EN CASES : la forme qu'il règle sur « Votre
 * tableau », ou `null` pour « Garder la forme Cause » (sa planche du
 * 27 décembre 2026, et sa B du 28 pour la facture). Elle attend « Valider »,
 * comme le reste. L'écran calcule chaque geste avec les règles de
 * `tableau-en-cases.ts` ; ici rien n'est cru sur parole : `lireForme` relit ce
 * qui arrive pour CE document, et ce qu'elle ne relit pas n'est pas venu de
 * l'écran. Ce qu'une pièce doit porter, la page l'ajoute toujours
 * (`tableauImprime`).
 */
export async function reglerLaFormeAction(forme: unknown, document: DocumentHabille): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "régler le tableau des documents");
    const quoi = exigerUnDocument(document);
    const lue = forme === null ? null : lireForme(forme, quoi);
    if (forme !== null && !lue) return { ok: false, raison: NON_ENREGISTREE };
    return repondre(await reglerUnDocument(ctx, quoi, (r) => avecLaForme(r, lue)));
  } catch (err) {
    logger.error("Réglage du tableau des devis impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Le tableau n'a pas pu changer. Réessayez dans un instant." };
  }
}

/**
 * « Comme le devis » (sa A du 28 décembre 2026) : la facture imprime le
 * tableau du devis, un seul à régler. Le sien, s'il en avait un, reste sous la
 * main jusqu'à « Valider » (`avecLaFormeDuDevis`).
 */
export async function formeDuDevisPourLaFactureAction(): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "régler le tableau des factures");
    return repondre(await reglerUnDocument(ctx, "facture", avecLaFormeDuDevis));
  } catch (err) {
    logger.error("Tableau de la facture comme le devis impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Le tableau n'a pas pu changer. Réessayez dans un instant." };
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
  | ({
      ok: true;
      repris: string[];
      reserve: string | null;
      /** Où la page montre le logo, à découper sur le téléphone ; `null` : aucun. */
      logo: CadreDeLaPage | null;
      /** Où la page reprend le logo en fond, à prendre avec lui, ou `null`. */
      fondDeLaPage: CadreDeLaPage | null;
      /** Ce que la lecture a trouvé, à encadrer sur la photo (l'étape « Lu »). */
      cadres: CadreLu[];
    } & AlluresMontrees)
  | { ok: false; raison: string }
> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "reprendre l'allure d'un document photographié");

    const document = exigerUnDocument(formData.get("document"));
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

    // Les cadres se posent sur la page que son téléphone montre, à sa proportion.
    const page = pageRecue(formData);
    const { repris, reserve, changement, cadres } = await reprendreAllureLue(ctx, document, lu.allure, page);
    const etat = await repondre(changement);
    if (!etat.ok) return etat;
    // Une page sans fond s'est déjà dite dans le brouillon : seul un cadre se
    // prend avec le logo.
    const fond = lu.allure.fondDeLaPage;
    return { ...etat, repris, reserve, logo: lu.allure.logo, fondDeLaPage: fond === "aucun" ? null : fond, cadres };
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
 * (`placesDeLaPhoto`) : rien n'est cru sur parole.
 */
export async function prendreLeLogoDeLaPhotoAction(formData: FormData): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "prendre le logo d'un document photographié");
    const document = exigerUnDocument(formData.get("document"));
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

    return repondre(
      await avecSonImage(ctx, document, "logo", recue, (r, image) => avecLeLogoDeLaPhoto(r, image, recue.taille, cadre, fond))
    );
  } catch (err) {
    logger.error("Le logo de la photo n'a pas pu être pris", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: NON_ENREGISTREE };
  }
}

/**
 * « Retirer » : le sien (`id` à `null`) ou un logo en plus. Le sien retiré, le
 * suivant devient le premier, là où il était (`sansCeLogo`).
 */
export async function retirerLogoAction(document: DocumentHabille, id: string | null): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "retirer le logo des documents");
    exigerUnDocument(document);
    if (id !== null && !estUnIdentifiantDeLogo(id)) return { ok: false, raison: LOGO_PARTI };
    // Déjà retiré ailleurs : rien à faire, et l'écran reçoit ce que la base porte.
    return repondre(await reglerUnDocument(ctx, document, (r) => sansCeLogo(r, id)));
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
 * L'écran « Placer mon logo » envoie à la fin de chaque geste : `null` quand
 * il revient à la place d'aujourd'hui (c'est l'écran qui le sait, il a les
 * images sous les yeux), sinon leurs places. Rien n'est cru sur parole
 * (`placesGardees`).
 */
export async function placerLogoAction(document: DocumentHabille, saisie: PlacesDuPapier | null): Promise<EtatDesAllures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "placer le logo sur les documents");
    exigerUnDocument(document);
    // **L'aperçu de L'allure se relit au retour** (9 décembre 2026). La flèche
    // y ramène en reculant (`FlecheRetour`), et Next rend alors la page telle
    // qu'il l'avait gardée : `repondre` déclare l'écriture.
    return repondre(await reglerUnDocument(ctx, document, (r) => ({ ...r, places: placesGardees(saisie, r) })));
  } catch (err) {
    logger.error("Enregistrement de la place du logo impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Cette place n'a pas pu être enregistrée. Réessayez dans un instant." };
  }
}
