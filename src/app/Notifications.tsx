"use client";

import { useState, useTransition } from "react";
import { ordonnerLesCartes } from "@/lib/ordre-notifications";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { colors, font } from "@/lib/design-tokens";
import { jourLisible, joursEnToutesLettres } from "@/lib/jour";
import { accepteSansDate } from "@/lib/etat-envoi";
import { suiteDeLaReponse, type SuiteDeLaReponse } from "@/lib/suite-de-la-reponse";
import {
  marquerReponseVueAction,
  marquerReceptionVueAction,
  corrigerDevisAction,
  repousserRappelFactureAction,
  marquerRappelVuAction,
  marquerAttestationVueAction,
  marquerRetourVuAction,
  marquerAccordVuAction,
} from "./actions";
import type { GenreRappel, GenreVu } from "@/lib/rappels";
import { couleurDuGeste, couleursDuTon, type TonCarte } from "@/lib/ton-des-cartes";
import TitreDeCarte from "@/components/atlas/TitreDeCarte";
import type { QuestionDeVirement } from "@/lib/virement-en-mots";
import ReponseVirement from "./ReponseVirement";
import type { NotificationPatron, EnvoiCaduc } from "@/server/repositories/envois-devis";
import type { AccordRecu } from "@/server/repositories/accord-avant-le-delai";
import { MOT_DE_LA_CONCLUSION, TON_DE_LA_CONCLUSION, texteDeLaCarte, type Conclusion } from "@/lib/attestation-comptable";

/** Un rappel, déjà mis en mots par le serveur — voir `src/lib/rappels.ts`. */
export type RappelAffiche = {
  genre: GenreRappel;
  chantierId: string;
  chantierNom: string;
  /** « depuis 8 jours » — formulé au serveur, pour que l'écran n'ait pas à
   *  recalculer un délai et à en donner une seconde version. */
  depuisTexte: string;
  /** Le nombre de jours seul — « 14 » —, pour l'étiquette du rappel qu'il a
   *  retenu (proposition B, 16 août 2026). Même source que `depuisTexte` :
   *  deux calculs du même délai finiraient par se contredire. */
  depuisJours: number;
  /**
   * QUAND cette situation a commencé, en millisecondes.
   *
   * **Sert à ORDONNER, jamais à écrire.** Le délai reste mis en mots au serveur
   * (`depuisTexte`) : deux calculs du même délai finiraient par se contredire à
   * l'écran. Celui-ci ne s'affiche nulle part — il ne fait que ranger.
   *
   * Sans lui, l'accueil ne pouvait pas comparer un rappel à une réponse de
   * client : les deux sortes n'avaient aucune date commune, et l'ordre se
   * décidait par SORTE. Sa demande du 26 août 2026 : *« le plus récent en
   * haut »*.
   */
  quand: number;
  /**
   * Ce que porte le seul rappel d'impayé.
   *
   * **Le montant est ce qu'il cherche**, et c'est le RESTE dû : sur une facture
   * partiellement réglée, afficher le total ferait réclamer une somme déjà
   * encaissée. Le total l'accompagne pour qu'elle ne passe pas pour une petite
   * facture (sa planche du 16 août 2026, écran 1).
   */
  facture?: { id: string; numero: string; resteDu: string; total: string; partielle: boolean };
  /** « vendredi 25 septembre », sur le seul « Retour pas reçu » : mis en mots
   *  au serveur, comme le délai. */
  jourManque?: string;
};

// Ce qu'est devenu un devis parti, porté au patron (docs/AGENT.md §2.2).
//
// Sans cet écran, un refus vivait uniquement en base : le devis « envoyé »
// restait envoyé pour toujours, et le chantier disparaissait doucement du champ
// de vision de son patron. Un lien expiré, lui, ne se signalait nulle part —
// personne n'ayant rien fait, rien ne le rappelait.

/** Ce qui s'affiche, quelle qu'en soit l'origine. */
type Carte = {
  envoiId: string;
  /** Le montant dû, sur le seul rappel d'impayé. `sur` : le total, quand un
   *  acompte est déjà arrivé — sans quoi la facture passerait pour petite. */
  montant?: { du: string; sur: string | null };
  /** L'identifiant de la facture à repousser, sur ce même rappel. */
  repousser?: string;
  /**
   * Un RAPPEL, pas une nouvelle.
   *
   * Une réponse de client s'acquitte pour de bon : elle est lue, elle ne revient
   * jamais. Un rappel décrit une situation qui dure — « J'ai vu » le fait taire
   * le temps de son délai réglé, puis il revient si rien n'a bougé (`vu`
   * ci-dessous).
   */
  rappel?: boolean;
  /**
   * De quoi acquitter un rappel — sa demande du 30 août 2026.
   *
   * *« Pour chaque notification je dois pouvoir cliquer sur vu pour les faire
   * disparaître ; pourquoi certaines n'ont pas cette fonction ? »* Trois des
   * quatre rappels n'avaient aucun geste : la carte restait sous les yeux
   * jusqu'à ce que la situation cesse, et la pile grossissait sans qu'il puisse
   * la ranger.
   *
   * Absent sur la facture impayée : celle-là se tait par `repousser`, son
   * moteur d'origine — deux mécaniques pour une idée se contrediraient.
   */
  vu?: { genre: GenreVu; chantierId: string };
  /**
   * Une réception de facture confirmée (9 septembre 2026).
   *
   * Un troisième acquittement, parce qu'il écrit ailleurs : `vu_par_patron_at`
   * sur l'ENVOI de la facture, là où `vu` touche un rappel et `repousser` un
   * délai. Le doigt, lui, fait le même geste et lit le même mot.
   */
  reception?: true;
  /**
   * Sa réponse à la question des 14 jours (sa planche du 8 décembre 2026).
   * Un quatrième acquittement, qui écrit `accord_vu_par_patron_at` : la carte
   * « Devis accepté » du même envoi s'acquitte à part, et sa clé à l'écran
   * (`envoiId`, préfixé) ne doit pas la faire partir avec celle-ci.
   */
  accordDuClient?: { envoiId: string };
  chantierId: string;
  chantierNom: string;
  /**
   * QUAND cette carte est apparue dans son monde, en millisecondes.
   *
   * **C'est ce qui range l'accueil depuis le 26 août 2026** — sa demande, une
   * capture à l'appui : *« je viens de recevoir un devis retourné, il devrait
   * apparaître en premier. Le plus récent en haut. »*
   *
   * Il ne s'affiche nulle part : le délai reste mis en mots au serveur.
   */
  quand: number;
  /**
   * Sa famille, donc sa couleur : ce qu'il a à faire, lu d'un coup d'œil
   * (`src/lib/ton-des-cartes.ts`, sa planche du 23 octobre 2026).
   */
  ton: TonCarte;
  titre: string;
  /**
   * La phrase de la carte, ou rien quand le titre dit déjà tout.
   *
   * **`null` sur une correction sans date — sa planche du 25 octobre 2026**
   * (`appli/soignee/accueil.html`). « Le client veut ce devis corrigé avant de
   * l'accepter. » redisait « Correction demandée » juste au-dessus, et la carte
   * coûtait alors un chantier de moins dans le premier écran. Ses dates, elles,
   * restent : elles ne sont écrites nulle part ailleurs.
   */
  texte: string | null;
  /**
   * Ce que le client a écrit, mot pour mot.
   *
   * Il était enregistré depuis le premier jour et **n'apparaissait sur aucun
   * écran**. Le patron lisait « le client n'a pas donné suite » sans jamais
   * savoir qu'il avait écrit « le devis comprend une faute ». Le message est
   * donc DANS la carte, pas derrière une pastille : c'est la seule chose qui
   * lui dise quoi faire, et un geste de plus pour la lire, c'est un geste de
   * trop.
   */
  messageClient?: string | null;
  /**
   * Où mène la carte, et ce que le lien annonce.
   *
   * **Les quatre cartes menaient toutes à la fiche du chantier**, alors qu'elles
   * n'appellent pas le même geste — et que leur propre texte disait déjà le
   * contraire (« le devis peut être repris et renvoyé »). Le patron l'a relevé
   * le 12 août 2026. La règle vit dans `src/lib/suite-de-la-reponse.ts`, pas
   * ici : elle est éprouvable sans navigateur.
   */
  suite: SuiteDeLaReponse;
};

/**
 * Combien de réponses s'affichent avant qu'on propose de déplier.
 *
 * Au-delà, la pile de cartes repousse les chantiers hors de l'écran : le patron
 * ouvre son application pour voir son travail, pas pour faire défiler des
 * alertes. Les autres ne sont pas cachées — elles sont annoncées et à un appui.
 */
/**
 * **UN SEUL depuis le 6 septembre 2026**, et non deux.
 *
 * Sur un matin à trois réponses, deux cartes repoussaient la liste des
 * chantiers à 770 px dans une fenêtre qui en fait 596 : l'écran s'appelait
 * « Vos chantiers » et n'en montrait aucun — pas même le nom du premier.
 * Mesuré, pas estimé, sur la planche `appli/l-accueil-a-bout-de-bras.html`
 * qu'il a retenue.
 *
 * Avec une seule, il lit le nom, le lieu et l'état du premier chantier. Les
 * autres ne sont pas cachées : elles sont annoncées et à un appui — et
 * **depuis ce même jour, elles se replient**, ce qui n'était pas le cas.
 */
const VISIBLES_PAR_DEFAUT = 1;

/**
 * Une réponse de client, mise en carte. **Exportée, comme `caducVersCarte`,
 * pour « Réglages › Notifications »**, qui montre ce qui est toujours signalé
 * avec les titres et les couleurs d'ici : les recopier là-bas, ce serait deux
 * listes qui divergent au premier titre changé.
 */
export function versCarte(n: NotificationPatron): Carte {
  const refus = n.reponse === "refusee";
  const correction = n.reponse === "correction";

  // **« Devis accepté » est un titre à part entière depuis le 7 septembre
  // 2026.** Une acceptation simple ne remontait pas jusqu'ici ; la seule
  // qui passait était celle où le client avait proposé SA date, d'où un titre
  // qui parlait de la date plutôt que de la nouvelle. Le garder pour les deux
  // aurait annoncé « Autre date proposée » sur un devis accepté tel quel.
  const titre = correction
    ? "Correction demandée"
    : refus
      ? "Devis retourné"
      : n.dateContreProposee
        ? "Autre date proposée"
        : "Devis accepté";
  // Ses dates dans la même phrase, pas sur une ligne à part : sa réponse du
  // 27 septembre 2026, « je veux voir ses dates ». La carte ne bouge pas.
  const texte = correction
    ? n.joursSouhaites && n.joursSouhaites.length > 0
      ? `${n.joursSouhaites.length > 1 ? "Ses dates" : "Sa date"} : ${joursEnToutesLettres(n.joursSouhaites)}.`
      : null
    : refus
      ? "Le client n'a pas donné suite. Le devis peut être repris et renvoyé."
      : n.dateRetenue
        ? `Le client a accepté, et retenu le ${jourLisible(n.dateRetenue)}.`
        : // Signé sans date : l'envoi n'en proposait aucune (8 décembre 2026).
          accepteSansDate(n.datePlanifiee);

  return {
    envoiId: n.envoiId,
    chantierId: n.chantierId,
    chantierNom: n.chantierNom,
    // **L'instant où le CLIENT a répondu**, pas celui où le devis est parti :
    // c'est la nouvelle qui vient d'arriver chez lui.
    //
    // **Sans date, la carte passe en TÊTE et non à la fin.** `responduAt` est
    // posé en même temps que la réponse elle-même — il ne manque jamais en
    // pratique. S'il manquait quand même, la ranger comme très ancienne
    // l'enverrait derrière « N autres devis à regarder », c'est-à-dire nulle
    // part : une réponse de client ne se perd pas pour une date absente.
    quand: n.responduAt ? n.responduAt.getTime() : Number.MAX_SAFE_INTEGER,
    // Une correction attend SA réponse : le chantier est presque acquis, il ne
    // tient qu'à une reprise. Un refus, lui, est un chantier qui part. Une
    // autre date bouge le planning (« en bleu », sa demande du 23 octobre).
    ton: correction ? "ambre" : refus ? "rouge" : n.dateContreProposee ? "bleu" : "vert",
    titre,
    texte,
    messageClient: n.precisionClient,
    suite: suiteDeLaReponse(n.chantierId, n.reponse),
  };
}

/**
 * Ce que l'accueil reçoit quand un client confirme avoir reçu sa facture.
 *
 * Sa demande du 9 septembre 2026. Le geste d'acquittement est le MÊME que pour
 * une réponse au devis — « J'ai vu » —, et c'est voulu : nommer autrement un
 * geste identique ferait chercher une différence là où il n'y en a pas.
 */
export type ReceptionAffichee = {
  envoiId: string;
  chantierId: string;
  chantierNom: string;
  numeroCommercial: string;
  clientNom: string | null;
  accuseLe: Date;
};

function receptionVersCarte(r: ReceptionAffichee): Carte {
  return {
    envoiId: r.envoiId,
    chantierId: r.chantierId,
    chantierNom: r.chantierNom,
    // L'instant de la CONFIRMATION, pas celui de l'envoi : c'est elle qui est
    // la nouvelle, et c'est elle qui doit remonter en tête.
    quand: r.accuseLe.getTime(),
    // **Une bonne nouvelle, et elle se peint comme telle** : en vert, jamais
    // comme une alerte. Une bonne nouvelle peinte en alerte apprend à ignorer
    // les alertes.
    ton: "vert",
    titre: "Facture reçue",
    texte: `${r.clientNom ?? "Votre client"} a confirmé avoir reçu la facture ${r.numeroCommercial}.`,
    reception: true,
    // **Vers les factures qui attendent, et non vers le document.** C'est là
    // que vivent les deux dates, et c'est le seul geste qui reste : voir si
    // elle est payée. Une carte qui mène ailleurs que là où est la suite fait
    // chercher — le patron l'a relevé le 12 août 2026.
    suite: {
      href: "/termines/tva",
      libelle: "Voir les factures qui attendent",
      reprendreAvant: false,
    },
  };
}

/**
 * « Date confirmée » ou « Préfère attendre » : la réponse du client à la
 * question des 14 jours, mise en carte (sa planche du 8 décembre 2026).
 */
export function accordVersCarte(a: AccordRecu): Carte {
  const oui = a.reponse === "oui";
  return {
    envoiId: `accord-${a.envoiId}`,
    accordDuClient: { envoiId: a.envoiId },
    chantierId: a.chantierId,
    chantierNom: a.chantierNom,
    quand: a.reponduAt.getTime(),
    ton: oui ? "vert" : "ambre",
    titre: oui ? "Date confirmée" : "Préfère attendre",
    texte: oui
      ? `${a.qui} donne son accord pour commencer le ${jourLisible(a.jour)}.`
      : `${a.qui} attend la fin de son délai, le ${jourLisible(a.fin)}. Le chantier revient dans « Sans date ».`,
    suite: {
      href: `/planning?chantier=${a.chantierId}`,
      libelle: "Voir au planning",
      reprendreAvant: false,
    },
  };
}

export function caducVersCarte(e: EnvoiCaduc): Carte {
  return {
    envoiId: e.envoiId,
    chantierId: e.chantierId,
    chantierNom: e.chantierNom,
    // **L'instant de l'EXPIRATION**, pas celui de l'envoi : c'est l'expiration
    // qui est la nouvelle. Trier sur l'envoi mettrait en tête un devis parti
    // hier dont le lien court encore.
    quand: e.expireAt.getTime(),
    // Un chantier qui part sans un mot : ça peut coûter.
    ton: "rouge",
    titre: "Devis caduc",
    texte:
      "Le lien a expiré sans réponse. Le client n'a rien dit, ni oui, ni non. " +
      "Le devis peut être repris et renvoyé.",
    // Personne n'a répondu : le silence appelle la même reprise qu'un refus.
    suite: suiteDeLaReponse(e.chantierId, null),
  };
}

/**
 * Un rappel réglé dans « Notifications » — un devis qui dort, une facture qui
 * n'est pas partie.
 *
 * **Il ne mène pas au même endroit selon son genre**, et c'est la même règle
 * que pour les réponses : une carte qui mène ailleurs que là où est le geste
 * fait chercher (`suite-de-la-reponse.ts`, relevé par le patron le 12 août).
 *
 * **Exportée pour « Réglages › Notifications »** (sa planche soignée du
 * 26 octobre 2026) : sous chaque rappel, la carte qu'il fera naître ici. Elle
 * est lue dans cette fonction, jamais réécrite là-bas : deux rédactions des
 * mêmes mots finiraient par montrer dans les Réglages une carte qui n'arrive
 * plus sur l'accueil.
 */
export function rappelVersCarte(r: RappelAffiche): Carte {
  const sansDevis = r.genre === "chantier-sans-devis";
  const devis = r.genre === "devis-sans-reponse";
  const impayee = r.genre === "facture-impayee";
  if (impayee && r.facture) {
    return {
      envoiId: `rappel-${r.genre}-${r.facture.id}`,
      chantierId: r.chantierId,
      chantierNom: r.chantierNom,
      quand: r.quand,
      // **Rouge depuis le 23 octobre 2026** : c'est de l'argent qui ne rentre
      // pas, la famille « ça peut coûter » de sa planche.
      ton: "rouge",
      rappel: true,
      titre: "Facture impayée",
      texte: `Échéance dépassée ${r.depuisTexte}.`,
      montant: r.facture.partielle
        ? { du: r.facture.resteDu, sur: r.facture.total }
        : { du: r.facture.resteDu, sur: null },
      // **« J'ai vu » ne classe rien ici non plus** : il espace le rappel du
      // rythme réglé, et la facture reste dans l'endroit en attente. Le mot est
      // celui des autres cartes depuis le 30 août 2026 — un même geste ne
      // s'appelle pas « Plus tard » ici et « J'ai vu » trois lignes plus bas —,
      // mais la mécanique reste la sienne (migration 0051).
      repousser: r.facture.id,
      suite: {
        href: `/termines/tva`,
        // Le geste attendu est de SOLDER, et il se fait à l'endroit en attente.
        // Les mêmes mots que les deux boutons de cet endroit (16 septembre
        // 2026) : un même geste ne s'appelle pas autrement sur la carte.
        libelle: r.facture.partielle ? "J'ai reçu une partie" : "J'ai reçu le paiement",
        reprendreAvant: false,
      },
    };
  }
  // **« Retour pas reçu », sa planche du 26 septembre 2026.** Il ne crie pas :
  // le travail est fait, c'est le récit qui manque. « J'ai vu » le range
  // (migration 0104), et la suite mène au chantier dans le planning, là où le
  // retour se lit et s'envoie.
  if (r.genre === "retour-pas-recu") {
    return {
      envoiId: `rappel-${r.genre}-${r.chantierId}`,
      chantierId: r.chantierId,
      chantierNom: r.chantierNom,
      quand: r.quand,
      ton: "blanc",
      rappel: true,
      vu: { genre: r.genre, chantierId: r.chantierId },
      titre: "Retour pas reçu",
      texte: `Le retour du ${r.jourManque} n'est pas arrivé.`,
      suite: {
        href: `/planning?chantier=${r.chantierId}`,
        libelle: "Ouvrir le chantier",
        reprendreAvant: false,
      },
    };
  }
  return {
    // Aucun envoi derrière un rappel : la clé se fabrique, et elle porte le
    // genre — un même chantier peut dormir sur son devis un mois, puis sur sa
    // facture le mois suivant.
    envoiId: `rappel-${r.genre}-${r.chantierId}`,
    chantierId: r.chantierId,
    chantierNom: r.chantierNom,
    quand: r.quand,
    // Acquittable : ces trois-là visent un chantier, et c'est lui qu'on retient
    // (`rappels_vus`). Le genre voyage avec, car un même chantier peut dormir
    // sur son devis un mois, puis sur sa facture le mois suivant.
    vu: { genre: r.genre as GenreVu, chantierId: r.chantierId },
    // **Les deux rappels d'origine ne crient pas.** Le fond teinté était
    // réservé à ce qui appelle une décision : un refus, un lien mort. Un rappel
    // de confort qui crierait aussi fort ferait baisser le volume des autres.
    //
    // **Celui du devis jamais parti fait exception, et c'est SA décision** du
    // 16 août 2026 — la proposition B, devant les deux tons dessinés : *« la B
    // et 4 »*. Sa raison, écrite sur la planche : au quatorzième jour, ça ne
    // doit pas se rater. Et il est le seul des trois où RIEN n'est encore
    // parti au client : les deux autres décrivent un travail déjà fait qui
    // attend, celui-ci un travail pas commencé.
    // Le devis jamais parti est à LUI de faire : ambre. Les deux autres sont
    // pour mémoire.
    ton: sansDevis ? "ambre" : "blanc",
    rappel: true,
    titre: sansDevis
      // **Le compte des jours DANS l'étiquette**, avant le nom — l'autre moitié
      // de la proposition B. Le nombre se lit avant qu'on ait lu le chantier.
      ? `Devis en attente depuis ${r.depuisJours} jour${r.depuisJours > 1 ? "s" : ""}`
      : devis
        ? "Devis sans réponse"
        : "À facturer",
    texte: sansDevis
      ? `Chantier ouvert ${r.depuisTexte}, et aucun devis n'est parti.`
      : devis
        ? `Parti ${r.depuisTexte}, sans un mot du client. Vous pouvez le relancer vous-même.`
        : `Chantier terminé ${r.depuisTexte}, et aucune facture n'est partie.`,
    suite: {
      // **CHAQUE RAPPEL MÈNE OÙ SON LIBELLÉ LE DIT — 4 septembre 2026.**
      //
      // Les deux premiers menaient à la fiche du chantier, pour ne pas choisir
      // entre dicter, chiffrer et rédiger à la main. Cette fiche est retirée
      // (`ARCHITECTURE.md` §254), et les trois chemins n'y étaient plus depuis
      // longtemps : la chaîne va de la dictée au devis d'un seul tenant.
      //
      //   · « Faire le devis » : le devis. Il s'y dicte ET s'y écrit à la main,
      //     donc rien n'est choisi à sa place ;
      //   · « Ouvrir le chantier » — un devis parti sans réponse : `/export`,
      //     qui porte le lien du client et la relance. C'est la règle du
      //     20 août 2026, parti → export, pas une nouvelle.
      href: sansDevis
        ? `/chantiers/${r.chantierId}/devis-complet`
        : devis
          ? `/chantiers/${r.chantierId}/export`
          : `/chantiers/${r.chantierId}/facture`,
      libelle: sansDevis ? "Faire le devis" : devis ? "Ouvrir le chantier" : "Créer la facture",
      reprendreAvant: false,
    },
  };
}

/**
 * La fin de l'accord donné à la banque, quand elle approche (sept jours).
 *
 * Mise en mots au serveur, comme les délais des rappels : l'écran n'en
 * recalcule rien.
 */
export type AccordBancaireAffiche = {
  /** « Votre accord se termine dans 7 jours », ou « … est terminé ». */
  titre: string;
  texte: string;
  quand: number;
};

/** L'attestation que le comptable vient de signer (sa planche du 27 octobre 2026). */
export type AttestationAffichee = {
  id: string;
  conclusion: Conclusion;
  signataireNom: string;
  lignes: number;
  rejetees: number;
  quand: number;
};

/** Le comptable renvoie le dossier à corriger (sa planche du 27 octobre 2026). */
export type RetourAffiche = { id: string; message: string | null; rejetees: number; quand: number };

/** Ce que l'accueil range : une carte, une question de virement, l'accord bancaire, ou ce que dit le comptable. */
type Element =
  | { sorte: "carte"; carte: Carte; quand: number }
  | { sorte: "virement"; question: QuestionDeVirement; quand: number }
  | { sorte: "accord"; accord: AccordBancaireAffiche; quand: number }
  | { sorte: "attestation"; attestation: AttestationAffichee; quand: number }
  | { sorte: "retour"; retour: RetourAffiche; quand: number };

export default function Notifications({
  initiales,
  caducs,
  rappels = [],
  receptions = [],
  accordsDuClient = [],
  virements = [],
  accord = null,
  attestations = [],
  retours = [],
}: {
  initiales: NotificationPatron[];
  caducs: EnvoiCaduc[];
  /** Réglés dans « Notifications » — vide quand les deux sont éteints. */
  rappels?: RappelAffiche[];
  /** Les clients qui viennent de confirmer avoir reçu leur facture. */
  receptions?: ReceptionAffichee[];
  /** Ses réponses à la question des 14 jours, pas encore vues. */
  accordsDuClient?: AccordRecu[];
  /** Les virements reçus qui attendent sa réponse (sa planche du 23 octobre 2026). */
  virements?: QuestionDeVirement[];
  /** La fin de l'accord bancaire, quand elle approche. */
  accord?: AccordBancaireAffiche | null;
  /** Les attestations du comptable qu'il n'a pas encore vues. */
  attestations?: AttestationAffichee[];
  /** Les corrections que son comptable demande, pas encore vues. */
  retours?: RetourAffiche[];
}) {
  // Retirée à l'écran dès l'appui, sans attendre le serveur : le patron a fait
  // son geste, lui laisser la carte sous les yeux le ferait douter.
  const [masquees, setMasquees] = useState<string[]>([]);
  const [toutVoir, setToutVoir] = useState(false);
  const [, demarrer] = useTransition();
  const router = useRouter();
  /** Le chantier dont la reprise est en cours, pour ne pas la lancer deux fois. */
  const [enCours, setEnCours] = useState<string | null>(null);
  /**
   * Ce que le serveur a refusé, dit en toutes lettres.
   *
   * **Jamais un `catch {}`.** Le 11 août 2026, « Impossible d'enregistrer la
   * note pour l'instant » ne pouvait être expliqué par personne : quatre refus
   * possibles, et l'écran les jetait tous. Un refus attendu se rend en valeur
   * et s'affiche (`AGENTS.md`).
   */
  const [refus, setRefus] = useState<{ chantierId: string; message: string } | null>(null);

  // **LE PLUS RÉCENT EN HAUT, ET RIEN D'AUTRE — sa demande du 26 août 2026.**
  //
  // *« Je viens de recevoir un devis retourné, il devrait apparaître en premier.
  // L'ordre doit être dernier arrivé en tête de liste. »* Sur sa capture, la
  // nouvelle du jour était deuxième, sous un rappel vieux de treize jours.
  //
  // **Deux arrangements par SORTE l'ont précédée, et chacun avait son défaut.**
  // D'abord les réponses devant : dès deux réponses en attente, son rappel
  // passait derrière « N autres devis à regarder ». Puis les rappels devant
  // avec une place garantie (16 août) : trois chantiers sans devis suffisaient
  // à masquer toutes les réponses, d'où la place réservée.
  //
  // **La date répond aux deux, et par la règle plutôt que par l'exception :**
  // une réponse qui vient d'arriver est la plus récente, donc la première. Ce
  // que le tressage obtenait en réservant, l'ordre chronologique l'obtient tout
  // seul — et il s'explique en une phrase, ce qu'aucun tressage ne faisait.
  //
  // **La règle vit dans `src/lib/ordre-notifications.ts`**, pure et éprouvée
  // sur les cas limites : ici on ne fait que lui donner les deux sortes.
  //
  // **On range APRÈS avoir retiré les cartes acquittées** : ranger d'abord
  // ferait compter une réponse que le patron vient de marquer « J'ai vu ».
  const lesRappels = rappels.map(rappelVersCarte).filter((n) => !masquees.includes(n.envoiId));
  // Les réceptions voyagent avec les réponses : ce sont toutes des nouvelles
  // venues du client, et l'ordre chronologique les départage tout seul.
  const lesReponses = [
    ...initiales.map(versCarte),
    ...caducs.map(caducVersCarte),
    ...receptions.map(receptionVersCarte),
    ...accordsDuClient.map(accordVersCarte),
  ].filter((n) => !masquees.includes(n.envoiId));
  // **Les virements et l'accord bancaire se rangent avec les autres, à leur
  // date** : le fil n'a qu'un ordre (`ARCHITECTURE.md` §477). C'est leur
  // couleur, verte ou ambre, qui les fait voir, pas une place réservée.
  const enElement = (carte: Carte): Element => ({ sorte: "carte", carte, quand: carte.quand });
  const restantes = ordonnerLesCartes<Element>(
    lesRappels.map(enElement),
    lesReponses.map(enElement),
    virements.map((question) => ({ sorte: "virement" as const, question, quand: question.quand })),
    accord ? [{ sorte: "accord" as const, accord, quand: accord.quand }] : [],
    attestations
      .filter((a) => !masquees.includes(`attestation-${a.id}`))
      .map((attestation) => ({ sorte: "attestation" as const, attestation, quand: attestation.quand })),
    retours.filter((r) => !masquees.includes(`retour-${r.id}`)).map((retour) => ({ sorte: "retour" as const, retour, quand: retour.quand }))
  );
  if (restantes.length === 0) return null;

  const visibles = toutVoir ? restantes : restantes.slice(0, VISIBLES_PAR_DEFAUT);
  const enPlus = restantes.length - visibles.length;

  function marquerVue(envoiId: string) {
    setMasquees((v) => [...v, envoiId]);
    demarrer(() => {
      void marquerReponseVueAction(envoiId);
    });
  }

  /**
   * « J'ai vu » sur une réception de facture — le même geste, une autre écriture.
   *
   * La carte part de l'écran tout de suite, comme les autres : le doigt a fait
   * son geste. Ce qui s'écrit derrière, lui, ne le regarde pas — et les deux
   * dates de la facture, elles, ne bougent pas.
   */
  function marquerReception(envoiId: string) {
    setMasquees((v) => [...v, envoiId]);
    demarrer(() => {
      void marquerReceptionVueAction(envoiId);
    });
  }

  /** « J'ai vu » sur sa réponse à la question des 14 jours. */
  function marquerAccord(cleALEcran: string, envoiId: string) {
    setMasquees((v) => [...v, cleALEcran]);
    demarrer(() => {
      void marquerAccordVuAction(envoiId);
    });
  }

  /**
   * « Corriger le devis » : rouvrir le document, puis y aller.
   *
   * **Sa demande du 13 août 2026** — arriver directement sur le devis, prêt à
   * être corrigé. Un devis parti étant immuable, il faut le reprendre AVANT
   * d'ouvrir la page, sans quoi il tomberait sur un document qui refuse la
   * première frappe.
   *
   * L'attente est montrée, et ce n'est pas de la décoration : la reprise
   * traverse le réseau, et un bouton qui ne répond pas se presse deux fois.
   */
  /**
   * Repousser le rappel d'une facture.
   *
   * La carte disparaît tout de suite : le doigt a fait son geste, et la laisser
   * sous les yeux le ferait douter. Sur refus, elle revient avec le message —
   * jamais un `catch {}` muet (`AGENTS.md`).
   */
  function repousser(carte: Carte) {
    if (!carte.repousser || enCours) return;
    setEnCours(carte.repousser);
    setRefus(null);
    setMasquees((v) => [...v, carte.envoiId]);
    demarrer(async () => {
      const r = await repousserRappelFactureAction(carte.repousser!);
      setEnCours(null);
      if (!r.ok) {
        setMasquees((v) => v.filter((id) => id !== carte.envoiId));
        setRefus({ chantierId: carte.chantierId, message: r.raison });
      }
    });
  }

  /**
   * « J'ai vu » sur un rappel — sa demande du 30 août 2026.
   *
   * La carte part de l'écran tout de suite : le doigt a fait son geste. Sur
   * refus, elle revient AVEC le message — jamais un `catch {}` muet, sans quoi
   * il croirait le geste passé alors que rien n'est écrit (`AGENTS.md`).
   */
  function marquerRappel(carte: Carte) {
    if (!carte.vu || enCours) return;
    setEnCours(carte.envoiId);
    setRefus(null);
    setMasquees((v) => [...v, carte.envoiId]);
    demarrer(async () => {
      const r = await marquerRappelVuAction(carte.vu!.genre, carte.vu!.chantierId);
      setEnCours(null);
      if (!r.ok) {
        setMasquees((v) => v.filter((id) => id !== carte.envoiId));
        setRefus({ chantierId: carte.chantierId, message: r.raison });
      }
    });
  }

  function corriger(carte: Carte) {
    if (enCours) return;
    setEnCours(carte.chantierId);
    setRefus(null);
    demarrer(async () => {
      const r = await corrigerDevisAction(carte.chantierId);
      if (!r.ok) {
        setEnCours(null);
        setRefus({ chantierId: carte.chantierId, message: r.message });
        return;
      }
      router.push(carte.suite.href);
    });
  }

  return (
    // **8 px sous « Créer un devis », et non 28** — sa planche du 25 octobre
    // 2026 : un matin où un client a répondu, le premier chantier doit entrer
    // dans l'écran.
    <div className="mt-2 flex flex-col gap-2.5 px-6">
      {visibles.map((e) => {
        if (e.sorte === "virement") return <CarteVirement key={`virement-${e.question.virementId}`} question={e.question} />;
        if (e.sorte === "accord") return <CarteAccord key="accord-bancaire" accord={e.accord} />;
        if (e.sorte === "retour") {
          const id = e.retour.id;
          return (
            <CarteRetour
              key={`retour-${id}`}
              retour={e.retour}
              vu={() => {
                setMasquees((v) => [...v, `retour-${id}`]);
                demarrer(() => {
                  void marquerRetourVuAction(id);
                });
              }}
            />
          );
        }
        if (e.sorte === "attestation") {
          const id = e.attestation.id;
          return (
            <CarteAttestation
              key={`attestation-${id}`}
              attestation={e.attestation}
              vu={() => {
                setMasquees((v) => [...v, `attestation-${id}`]);
                demarrer(() => {
                  void marquerAttestationVueAction(id);
                });
              }}
            />
          );
        }
        const n = e.carte;
        const couleurs = couleursDuTon(n.ton);
        return (
          <div
            key={n.envoiId}
            // **Une étiquette de code, pas un libellé.** Le nom du chantier
            // apparaît AUSSI dans la liste en dessous : une suite qui vise le
            // nom attrape la ligne de la liste et croit lire la carte. Vécu le
            // 12 août 2026, sur le contrôle de ce lien même.
            data-atlas="carte-reponse"
            // Le TON, lisible de l'extérieur : une famille ne se prouve qu'à la
            // couleur RENDUE, et un champ dans le code n'en dit rien
            // (`test-devis-qui-tarde-e2e`).
            data-atlas-ton={n.ton}
            data-chantier={n.chantierId}
            className="rounded-[18px] px-5 pb-1 pt-3.5"
            style={{ backgroundColor: couleurs.fond }}
          >
            <TitreDeCarte ton={n.ton}>{n.titre}</TitreDeCarte>
            <p className="mt-1 text-[20px] leading-[1.2]" style={{ fontFamily: font.display, color: colors.ink }}>
              {n.chantierNom}
            </p>
            {n.texte && (
              <p className="mt-1 text-[15px] leading-[1.45]" style={{ color: couleurs.texte }}>
                {n.texte}
              </p>
            )}

            {/* **Le montant est ce qu'il cherche, et il est écrit gros.** Sur
                une facture partiellement réglée c'est le RESTE dû — réclamer le
                total ferait redemander une somme déjà encaissée —, et le total
                l'accompagne pour qu'elle ne passe pas pour une petite facture. */}
            {n.montant && (
              <p className="mt-2" style={{ fontFamily: font.display, fontSize: 19, lineHeight: 1.2, color: colors.ink }}>
                {n.montant.du}
                {n.montant.sur && (
                  <span className="ml-2 text-[12.5px]" style={{ fontFamily: font.body, color: colors.muted }}>
                    restant sur {n.montant.sur}
                  </span>
                )}
              </p>
            )}

            {/* Le message du client, tel qu'il l'a écrit — jamais résumé, jamais
                reformulé. C'est une citation : les guillemets et l'italique
                disent que ces mots ne sont pas ceux de l'application. **Le filet
                de gauche est parti** avec sa planche du 25 octobre 2026 : un
                trait noir devant une phrase se lisait comme une alerte. */}
            {n.messageClient && (
              <blockquote
                className="mt-2 whitespace-pre-wrap break-words text-[17px] italic leading-[1.4]"
                style={{ fontFamily: font.display, color: colors.ink }}
              >
                « {n.messageClient} »
              </blockquote>
            )}

            {/* **44 px de haut, et la rangée reprend ses marges — 6 septembre
                2026.** Ces deux gestes n'avaient aucun rembourrage : mesurés à
                21 px, sur un écran qu'il touche debout, d'une main, avec un
                doigt épais. Le remboursement intérieur donne la cible, la marge
                négative la reprend à l'affichage — les deux mots restent où ils
                étaient, et l'écart entre eux ne bouge pas. */}
            <div className="-mx-2 mt-1 flex flex-wrap items-center gap-x-3">
              {/* **Le lien mène là où est le geste**, et l'annonce. Voir
                  `suite-de-la-reponse.ts` : un devis accepté s'ouvre figé, tel
                  que le client l'a reçu ; un devis à corriger mène à l'écran
                  qui sait le reprendre — le document, lui, refuserait la
                  première frappe sans dire pourquoi. */}
              {n.suite.reprendreAvant ? (
                // Un bouton, et non un lien : il y a un geste avant l'écran —
                // rouvrir le devis. Un lien mènerait à un document figé.
                <button
                  type="button"
                  onClick={() => corriger(n)}
                  disabled={enCours !== null}
                  className="min-h-[48px] px-2 text-[16px] font-bold disabled:opacity-60"
                  style={{ color: couleurDuGeste(n.ton) }}
                >
                  {enCours === n.chantierId ? "Ouverture…" : n.suite.libelle}
                </button>
              ) : (
                <Link
                  href={n.suite.href}
                  className="inline-flex min-h-[48px] items-center px-2 text-[16px] font-bold"
                  style={{ color: couleurDuGeste(n.ton) }}
                >
                  {n.suite.libelle}
                </Link>
              )}
              {/* **« Plus tard » n'est pas « J'ai vu ».** Il ne classe rien :
                  il espace le rappel du rythme réglé dans « Notifications », et
                  la facture reste dans l'endroit en attente. C'est le seul
                  moteur du rythme — sans geste, la carte RESTE, parce qu'une
                  carte qui s'endort seule peut passer un jour où il n'ouvre pas
                  l'application. */}
              {/* **« J'AI VU » SUR CHAQUE CARTE — sa demande du 30 août 2026**,
                  capture à l'appui : « pourquoi certaines n'ont pas cette
                  fonction ? Mets la fonction pour toutes ».

                  **Un seul mot, parce que c'est un seul geste** : la carte
                  s'en va. Ce qui se passe derrière diffère, et cela ne regarde
                  pas son doigt — une réponse de client est acquittée pour de
                  bon ; un rappel se tait le temps de son délai réglé, puis
                  revient si la situation n'a pas bougé. Nommer le même geste
                  « Plus tard » ici et « J'ai vu » deux cartes plus bas ferait
                  chercher la différence là où il n'y en a pas. */}
              <button
                type="button"
                data-atlas="j-ai-vu"
                onClick={() =>
                  n.reception
                    ? marquerReception(n.envoiId)
                    : n.accordDuClient
                      ? marquerAccord(n.envoiId, n.accordDuClient.envoiId)
                      : n.repousser
                      ? repousser(n)
                      : n.vu
                        ? marquerRappel(n)
                        : marquerVue(n.envoiId)
                }
                disabled={enCours !== null}
                className="min-h-[48px] px-2 text-[16px] font-medium disabled:opacity-60"
                style={{ color: colors.inkSoft }}
              >
                J&apos;ai vu
              </button>
            </div>

            {/* Le refus se lit ici, sous le geste qui l'a provoqué — et il dit
                quoi faire à la place. Un message ailleurs se cherche ; un
                message absent se devine. */}
            {refus?.chantierId === n.chantierId && (
              <p
                className="mt-3 rounded-lg px-3 py-2 text-[13px]"
                style={{ backgroundColor: colors.rustTint, color: colors.rust }}
              >
                {refus.message}
              </p>
            )}
          </div>
        );
      })}

      {/* ── UNE PORTE QUI S'OUVRE DOIT SE REFERMER ────────────────────────
          **Trouvé par le patron le 6 septembre 2026 :** *« les autres devis à
          regarder, on peut cliquer dessus pour agrandir la fenêtre mais on
          peut pas la refermer »*.

          Il avait raison, et ce n'était pas un défaut de maquette : l'appui
          posait `setToutVoir(true)` sans retour, et le bouton DISPARAISSAIT
          une fois déplié — il ne restait plus rien à toucher, et la seule
          façon de replier était de quitter l'écran et d'y revenir.

          C'est sa règle du 5 septembre, « une erreur se rattrape » : un geste
          sans retour en est une. « Replier » — un verbe, un mot. */}
      {enPlus > 0 ? (
        <button
          type="button"
          onClick={() => setToutVoir(true)}
          className="flex min-h-[48px] items-center justify-center gap-1.5 text-[15.5px] font-semibold"
          style={{ color: colors.ink }}
        >
          {enPlus === 1 ? "1 autre devis à regarder" : `${enPlus} autres devis à regarder`}
          <ChevronDuPli ouvert={false} />
        </button>
      ) : (
        toutVoir &&
        restantes.length > VISIBLES_PAR_DEFAUT && (
          <button
            type="button"
            onClick={() => setToutVoir(false)}
            className="flex min-h-[48px] items-center justify-center gap-1.5 text-[15.5px] font-semibold"
            style={{ color: colors.ink }}
          >
            Replier
            <ChevronDuPli ouvert />
          </button>
        )
      )}
    </div>
  );
}

/**
 * Le chevron de « N autres devis à regarder » : il dit que la pile se déplie,
 * et il se retourne sur « Replier ». Dessiné, et non un caractère : il porte
 * un geste, pas un ornement de libellé.
 */
function ChevronDuPli({ ouvert }: { ouvert: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px]"
      style={{ transform: ouvert ? "rotate(180deg)" : undefined }}
      fill="none"
      stroke={colors.inkSoft}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5.5 9l6.5 6.5L18.5 9" />
    </svg>
  );
}

/**
 * « Virement reçu » — sa planche du 23 octobre 2026, en vert (variante A).
 *
 * Le montant se lit avant le reste, puis ce que la banque écrit, puis POURQUOI
 * cette facture : le numéro lu, le nom, ou le seul montant. La réponse est la
 * même que dans Ma banque (`ReponseVirement`) ; dans Ma TVA, la ligne de la
 * facture garde ses deux boutons, remplis par la banque (sa B du 28 octobre).
 */
function CarteVirement({ question }: { question: QuestionDeVirement }) {
  const couleurs = couleursDuTon("vert");
  return (
    <div data-atlas="carte-virement" data-atlas-ton="vert" className="rounded-[18px] px-5 py-4" style={{ backgroundColor: couleurs.fond }}>
      <TitreDeCarte ton="vert">Virement reçu</TitreDeCarte>
      <p className="mt-1 text-[20px] leading-[1.2]" style={{ fontFamily: font.display, color: colors.ink }}>
        {question.qui}
      </p>
      <p className="mt-2 tabular-nums" style={{ fontFamily: font.display, fontSize: 19, lineHeight: 1.2, color: colors.ink }}>
        {question.montant}
      </p>
      <p className="mt-1 text-[15px] leading-[1.45]" style={{ color: couleurs.texte }}>
        {question.quandEtLibelle} {question.raison}
      </p>
      <ReponseVirement virementId={question.virementId} question={question.question} oui={question.oui} choix={question.choix} />
    </div>
  );
}

/** La fin de l'accord bancaire : à lui de le renouveler, donc ambre. */
function CarteAccord({ accord }: { accord: AccordBancaireAffiche }) {
  const couleurs = couleursDuTon("ambre");
  return (
    <div data-atlas="carte-accord-bancaire" data-atlas-ton="ambre" className="rounded-[18px] px-5 pb-1 pt-3.5" style={{ backgroundColor: couleurs.fond }}>
      <TitreDeCarte ton="ambre">Votre banque</TitreDeCarte>
      <p className="mt-1 text-[20px] leading-[1.2]" style={{ fontFamily: font.display, color: colors.ink }}>
        {accord.titre}
      </p>
      <p className="mt-1 text-[15px] leading-[1.45]" style={{ color: couleurs.texte }}>
        {accord.texte}
      </p>
      <div className="-mx-2 mt-1 flex items-center gap-2">
        <Link href="/reglages/banque" className="inline-flex min-h-[48px] items-center px-2 text-[16px] font-bold" style={{ color: couleurDuGeste("ambre") }}>
          Renouveler
        </Link>
      </div>
    </div>
  );
}

/**
 * « Votre comptable a signé » — sa planche du 27 octobre 2026. La couleur est
 * celle de la conclusion : vert conforme, ambre avec réserves, rouge non
 * conforme. Une seule carte par signature, jamais une par ligne cochée.
 */
function CarteAttestation({ attestation: a, vu }: { attestation: AttestationAffichee; vu: () => void }) {
  const ton = TON_DE_LA_CONCLUSION[a.conclusion];
  const couleurs = couleursDuTon(ton);
  return (
    <div data-atlas="carte-attestation" data-atlas-ton={ton} className="rounded-[18px] px-5 pb-1 pt-3.5" style={{ backgroundColor: couleurs.fond }}>
      <TitreDeCarte ton={ton}>Votre comptable a signé</TitreDeCarte>
      <p className="mt-1 text-[20px] leading-[1.2]" style={{ fontFamily: font.display, color: colors.ink }}>
        {MOT_DE_LA_CONCLUSION[a.conclusion]}
      </p>
      <p className="mt-1 text-[15px] leading-[1.45]" style={{ color: colors.ink }}>
        {texteDeLaCarte({ nom: a.signataireNom, lignes: a.lignes, rejetees: a.rejetees })}
      </p>
      <div className="-mx-2 mt-1 flex items-center gap-[22px]">
        <Link href="/termines/comptable/dossiers" className="inline-flex min-h-[48px] items-center px-2 text-[16px] font-bold" style={{ color: couleurDuGeste(ton) }}>
          {a.rejetees > 0 ? "Reprendre les lignes" : "Ouvrir l’attestation"}
        </Link>
        <button type="button" onClick={vu} className="inline-flex min-h-[48px] items-center px-2 text-[16px] font-medium" style={{ color: colors.inkSoft }}>
          J’ai vu
        </button>
      </div>
    </div>
  );
}

/**
 * « Correction demandée » par son comptable — sa planche du 27 octobre 2026,
 * la même carte que le client qui demande une correction de devis : ambre,
 * son mot dessus, et ce qu'il y a à reprendre.
 */
function CarteRetour({ retour: r, vu }: { retour: RetourAffiche; vu: () => void }) {
  const couleurs = couleursDuTon("ambre");
  return (
    <div data-atlas="carte-correction-comptable" data-atlas-ton="ambre" className="rounded-[18px] px-5 pb-1 pt-3.5" style={{ backgroundColor: couleurs.fond }}>
      <TitreDeCarte ton="ambre">Correction demandée</TitreDeCarte>
      <p className="mt-1 text-[20px] leading-[1.2]" style={{ fontFamily: font.display, color: colors.ink }}>
        Votre dossier justifié
      </p>
      {r.message && (
        <p className="mt-2 text-[17px] italic leading-[1.4]" style={{ fontFamily: font.display, color: colors.ink }}>
          «&nbsp;{r.message}&nbsp;»
        </p>
      )}
      <p className="mt-1 text-[15px] leading-[1.45]" style={{ color: colors.ink }}>
        Votre comptable a rejeté {r.rejetees === 1 ? "1 ligne" : `${r.rejetees} lignes`}.
      </p>
      <div className="-mx-2 mt-1 flex items-center gap-[22px]">
        <Link href="/termines/comptable/dossiers" className="inline-flex min-h-[48px] items-center px-2 text-[16px] font-bold" style={{ color: couleurDuGeste("ambre") }}>
          Corriger les lignes
        </Link>
        <button type="button" onClick={vu} className="inline-flex min-h-[48px] items-center px-2 text-[16px] font-medium" style={{ color: colors.inkSoft }}>
          J’ai vu
        </button>
      </div>
    </div>
  );
}
