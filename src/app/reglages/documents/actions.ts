"use server";

import { getCurrentCtx } from "@/server/session-ctx";
import { exigerProprietaire } from "@/server/autorisation";
import { mettreAJourEntreprise, getEntreprise } from "@/server/repositories/entreprises";
import { conditionsDepuisEntreprise, type ConditionsLues } from "@/lib/conditions-documents";
import {
  refusDuMessage,
  GENRES,
  MESSAGES_PAR_DEFAUT,
  type GenreDocument,
} from "@/lib/message-client";
import { normaliserAllure, refusDuLogo, type Allure } from "@/lib/allure-documents";
import type { PlacesDuPapier } from "@/lib/places-du-papier";
import { FORMAT_PAR_DEFAUT } from "@/lib/numero-documents";
import { lireAllureDevis } from "@/server/ai/services/lire-allure-devis";
import { enregistrerObjet, supprimerObjet } from "@/server/storage";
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
 * Pose son logo — l'image d'abord, la ligne ensuite.
 *
 * **L'ancien fichier est supprimé APRÈS que le nouveau soit écrit en base.**
 * L'inverse — effacer puis écrire — laisse, si l'écriture tombe, une entreprise
 * qui pointe vers une image qui n'existe plus : le devis partirait sans logo et
 * personne ne saurait pourquoi.
 */
export async function poserLogoAction(
  formData: FormData
): Promise<{ ok: true; logo: string } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "changer le logo des documents");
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

    const avant = await getEntreprise(ctx);
    const objet = await enregistrerObjet(
      `entreprises/${ctx.entrepriseId}/logo`,
      prete.photo.octets,
      prete.photo.extension,
      prete.photo.mimeType
    );
    await mettreAJourEntreprise(ctx, {
      logo: { storageKey: objet.storageKey, mime: prete.photo.mimeType },
    });
    if (avant?.logoStorageKey) await supprimerObjet(avant.logoStorageKey);
    return { ok: true, logo: objet.storageKey };
  } catch (err) {
    logger.error("Enregistrement du logo impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Cette image n'a pas pu être enregistrée. Réessayez." };
  }
}

/**
 * Reprendre l'allure d'un devis PHOTOGRAPHIÉ — sa demande du 25 août 2026.
 *
 * **Ce qui est repris, et ce qui ne l'est pas** (tranché sur la maquette
 * `appli/photographier-mon-devis.html`) : les couleurs, la police reconnue et
 * les mentions/conditions. Jamais les lignes ni les prix. Le logo non plus — on
 * ne le découpe pas d'une photo —, et l'action le DIT dans sa réserve.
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
  | { ok: true; repris: string[]; reserve: string | null; allure: Allure }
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
    return { ok: true, repris, reserve: lu.allure.reserve, allure: allureRelue };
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

/** Retire son logo. Le fichier part avec la ligne : rien ne le lit plus. */
export async function retirerLogoAction(): Promise<{ ok: true } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "retirer le logo des documents");
    const avant = await getEntreprise(ctx);
    await mettreAJourEntreprise(ctx, { logo: null });
    if (avant?.logoStorageKey) await supprimerObjet(avant.logoStorageKey);
    return { ok: true };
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
 * l'écran qui le sait, il a l'image sous les yeux), sinon sa place.
 *
 * **Rien n'est cru sur parole** : `mettreAJourEntreprise` la relit par
 * `lirePlaces`, et ce qui ne se relit pas s'écrit `null`.
 */
export async function placerLogoAction(
  saisie: PlacesDuPapier | null
): Promise<{ ok: true } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "placer le logo sur les documents");
    await mettreAJourEntreprise(ctx, { places: saisie });
    return { ok: true };
  } catch (err) {
    logger.error("Enregistrement de la place du logo impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Cette place n'a pas pu être enregistrée. Réessayez dans un instant." };
  }
}
