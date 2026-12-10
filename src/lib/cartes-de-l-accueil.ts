/**
 * LES CARTES DE L'ACCUEIL, mises en mots : une réponse de client, un lien
 * expiré, sa réponse à la question des 14 jours, un rappel.
 *
 * **Descendues de `src/app/Notifications.tsx` le 9 décembre 2026**, pour les
 * notifications sur le téléphone (sa planche du 8 décembre, choisie le 9) :
 * le téléphone doit dire « Correction demandée » avec les mots exacts de la
 * carte, et le serveur qui l'envoie ne peut pas appeler une fonction d'un
 * module client. Recopier les titres là-bas aurait fait deux listes qui
 * divergent au premier mot changé (`CLAUDE.md` §3) ; la règle descend donc
 * d'un étage, et l'écran comme le serveur la lisent ici.
 */
import { jourLisible, joursEnToutesLettres } from "./jour";
import { accepteSansDate } from "./etat-envoi";
import { suiteDeLaReponse, type SuiteDeLaReponse } from "./suite-de-la-reponse";
import { depuisCombien, joursEcoules, type GenreRappel, type GenreVu } from "./rappels";
import { enEuros } from "./euros";
import type { TonCarte } from "./ton-des-cartes";
import type { NotificationPatron, EnvoiCaduc } from "../server/repositories/envois-devis";
import type { AccordRecu } from "../server/repositories/accord-avant-le-delai";
import type { Rappel } from "../server/repositories/rappels";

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

/**
 * Un rappel du serveur, mis en mots pour sa carte.
 *
 * **Descendu de l'accueil le 9 décembre 2026** : la tournée des notifications
 * doit dire au téléphone ce que la carte dit sur l'accueil, et deux mises en
 * mots du même délai finiraient par en donner deux versions.
 */
export function rappelAffiche(r: Rappel, maintenant: Date): RappelAffiche {
  return {
    genre: r.genre,
    chantierId: r.chantierId,
    chantierNom: r.chantierNom,
    // Le délai est mis en mots ICI : l'écran n'a pas à recalculer une durée
    // et à en donner une seconde version.
    depuisTexte: depuisCombien(maintenant, r.depuis),
    depuisJours: joursEcoules(maintenant, r.depuis),
    // **Pour RANGER, jamais pour écrire.** L'accueil met le plus récent en
    // haut depuis le 26 août 2026, et il doit pouvoir comparer un rappel à une
    // réponse de client : sans cette date, les deux sortes n'ont rien de commun
    // et l'ordre ne peut se décider que par sorte, ce qu'il a signalé.
    quand: r.depuis.getTime(),
    // **Les montants sont mis en forme ICI.** Deux mises en forme du même
    // nombre finiraient par afficher deux sommes différentes sur la même
    // carte, et il chercherait laquelle est juste.
    facture: r.facture
      ? {
          id: r.facture.id,
          numero: r.facture.numero,
          resteDu: enEuros(r.facture.resteDuCts / 100),
          total: enEuros(r.facture.totalCts / 100),
          // Partielle : un règlement est déjà arrivé, donc le reste diffère du
          // total. C'est ce qui décide d'écrire « restant sur … » plutôt qu'un
          // montant seul.
          partielle: r.facture.resteDuCts !== r.facture.totalCts,
        }
      : undefined,
  };
}

/** Ce qui s'affiche, quelle qu'en soit l'origine. */
export type Carte = {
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
