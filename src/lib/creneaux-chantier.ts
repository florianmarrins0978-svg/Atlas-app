import {
  accordeAuPluriel,
  creneauxPoses,
  dureeConnue,
  DUREE_PAR_DEFAUT_DEMI_JOURNEES,
  libelleDuree,
  type Creneau,
  type JourIso,
  type Moment,
} from "./disponibilites";
import { enCapitale } from "./capitale";
import { estFini, type JalonsDeFin } from "./chantier-etat";
import { lendemain } from "./dates-du-mois";
import { lePlusTot } from "./jour";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * OÙ UN CHANTIER EST POSÉ — et ce qui lui reste à poser
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * **Sa demande du 10 septembre 2026**, planche `appli/liberer-une-demi-journee`
 * essayée puis retenue : *« je clique sur le matin, il devient vert et le matin
 * du vendredi devient libre, et une demi-journée de Mr Julien sort ; à la place
 * on ajoute un chantier comme d'habitude, et la demi-journée retirée peut être
 * replacée. »*
 *
 * **DEUX QUESTIONS QUI SE RESSEMBLENT ET QU'IL NE FAUT PAS CONFONDRE :**
 *
 * | | |
 * |---|---|
 * | ce que le chantier **demande** | `dureeDemiJournees`, lu de la dictée ou du devis |
 * | où il est **posé** | les créneaux, une ligne par demi-journée (migration 0085) |
 *
 * Leur écart est exactement ce que le patron voit dans « Sans date » : une
 * demi-journée demandée qui n'est posée nulle part.
 *
 * **Ces règles vivent ici, sans base et sans écran** : c'est ce qui permet de
 * les éprouver seules, et c'est la couche la plus basse (`CLAUDE.md` §4 sexies).
 */

/** Le chantier tel que la base le rend — ses trois colonnes d'origine. */
export type ChantierPose = {
  jour: JourIso | null;
  moment: Moment | string | null;
  dureeDemiJournees: number | null;
};

/** La clé d'une demi-journée, pour comparer sans se tromper de format. */
export function cleDuCreneau(c: Creneau): string {
  return `${c.jour}:${c.moment}`;
}

/**
 * LES DEMI-JOURNÉES RÉELLEMENT OCCUPÉES par un chantier.
 *
 * **La règle de repli n'est pas une commodité, c'est la sécurité du planning.**
 * La migration 0085 n'a recopié aucun chantier existant : sans ligne, un
 * chantier vaut le bloc d'un seul tenant que ses trois colonnes décrivent, et
 * c'est ce que `creneauxDuChantier` calcule depuis toujours. Rendre une liste
 * vide à la place libérerait d'un coup **toutes** les demi-journées déjà
 * prises — et l'écran d'envoi proposerait au client un jour occupé, ce que le
 * patron a signalé le 22 août 2026 (« je peux proposer le 24 alors qu'un client
 * a validé le 24 »).
 */
export function creneauxOccupes(chantier: ChantierPose, poses: readonly Creneau[]): Creneau[] {
  if (!chantier.jour) return poses.length > 0 ? [...poses] : [];
  const moment: Moment = chantier.moment === "apres_midi" ? "apres_midi" : "matin";
  // **La règle du repli vit dans `creneauxPoses`**, et une seule fois : c'est
  // elle que l'occupation emploie de son côté, et deux façons de répondre à
  // « quelles demi-journées prend-il » finiraient par se contredire.
  return creneauxPoses({
    jour: chantier.jour,
    moment,
    dureeDemiJournees: chantier.dureeDemiJournees,
    creneaux: poses,
  });
}

/**
 * LE DERNIER JOUR OÙ LE CHANTIER EST POSÉ, ou rien s'il ne l'est pas.
 *
 * Sa question du 27 décembre 2026 : *« Si j'ai un chantier qui dure 4 jours,
 * est-ce qu'à partir du premier jour, il passe dans terminé ou pas ? »* Le
 * rangement lisait le premier jour (`datePlanifiee`) : un chantier de quatre
 * jours passait dans Terminés le lendemain de son premier. Son dernier jour se
 * lit sur ses demi-journées, posées ou, sans elles, son bloc d'origine ; la
 * date des travaux d'une facture le lit aussi (`dateDesTravauxProposee`).
 */
export function dernierJourDuChantier(chantier: ChantierPose, poses: readonly Creneau[]): JourIso | null {
  return dernierJourDe(creneauxOccupes(chantier, poses));
}

function dernierJourDe(creneaux: readonly Creneau[]): JourIso | null {
  return creneaux.reduce<JourIso | null>((max, c) => (max === null || c.jour > max ? c.jour : max), null);
}

/**
 * LA DATE DES TRAVAUX D'UNE FACTURE EN BROUILLON SUIT SES JOURS (sa 2 du
 * 28 décembre 2026). Ouverte avant son dernier jour, la facture laisse le
 * chantier au planning, où ses jours peuvent bouger : elle a proposé son
 * dernier jour (`dateDesTravauxProposee`), et sans quoi elle partirait avec un
 * jour où il n'a pas travaillé. **Une date qu'il a choisie reste la sienne** :
 * seule la date qui était le dernier jour d'avant suit. `null` : rien à écrire.
 * `avant` et `apres` sont les demi-journées qu'il occupait et qu'il occupe,
 * celles que l'écrivain des jours posés tient déjà (`ecrireLesCreneaux`).
 */
export function dateDesTravauxQuiSuit(
  dateDuBrouillon: string | null,
  avant: readonly Creneau[],
  apres: readonly Creneau[]
): JourIso | null {
  const dernierAvant = dernierJourDe(avant);
  const dernierApres = dernierJourDe(apres);
  if (dateDuBrouillon === null || dernierAvant === null || dernierApres === null) return null;
  return dateDuBrouillon === dernierAvant && dernierApres !== dernierAvant ? dernierApres : null;
}

/**
 * COMBIEN DE DEMI-JOURNÉES ATTENDENT ENCORE UNE PLACE.
 *
 * Jamais négatif : un chantier posé sur plus de demi-journées qu'il n'en
 * demande — il a duré plus longtemps que prévu, et c'est lui qui le sait —
 * n'attend rien. Rendre `-1` ferait écrire « −1 demi-journée à poser » quelque
 * part, et ce genre de chiffre se lit comme un défaut de l'application.
 *
 * **Fini, il n'attend plus rien** (`estFini`) : comme un chantier fini sans
 * date n'attend plus de jour, celui qu'il a déclaré terminé avant ses dernières
 * demi-journées ne les réclame plus (batterie commune du 28 décembre 2026).
 */
export function demiJourneesAPoser(chantier: ChantierPose & JalonsDeFin, poses: readonly Creneau[]): number {
  if (estFini(chantier)) return 0;
  const demande = chantier.dureeDemiJournees ?? DUREE_PAR_DEFAUT_DEMI_JOURNEES;
  return Math.max(0, demande - creneauxOccupes(chantier, poses).length);
}

/**
 * CE QUE LES TROIS COLONNES D'ORIGINE DOIVENT DIRE, une fois les créneaux posés.
 *
 * **Elles ne disparaissent pas, elles deviennent DÉRIVÉES.** Vingt fichiers les
 * lisent — la fiche de chantier, l'export d'agenda, le classement des terminés,
 * la fenêtre d'occupation. Les laisser diverger des créneaux, ce serait deux
 * vérités sur la même question (`CLAUDE.md` §3) ; une seule fonction les
 * recalcule donc, et c'est celle-ci.
 *
 * **Le premier créneau dans l'ordre du temps**, matin avant après-midi : c'est
 * ce que `datePlanifiee` a toujours voulu dire, « le jour où ça commence ».
 *
 * Plus aucun créneau : le chantier n'est plus posé. `jour` rend `null`, et
 * `chantier-etat.ts` le remet aussitôt dans « à planifier » — sans quoi il
 * resterait planifié un jour où il n'occupe rien.
 */
export function resumeDesCreneaux(poses: readonly Creneau[]): {
  jour: JourIso | null;
  moment: Moment | null;
  nombre: number;
} {
  if (poses.length === 0) return { jour: null, moment: null, nombre: 0 };
  const ordre = [...poses].sort(comparerCreneaux);
  return { jour: ordre[0].jour, moment: ordre[0].moment, nombre: ordre.length };
}

/** Le temps qui passe : le jour d'abord, puis le matin avant l'après-midi. */
export function comparerCreneaux(a: Creneau, b: Creneau): number {
  if (a.jour !== b.jour) return a.jour < b.jour ? -1 : 1;
  if (a.moment === b.moment) return 0;
  return a.moment === "matin" ? -1 : 1;
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * POSER LES MOITIÉS COCHÉES D'UN JOUR — sa version du 8 décembre 2026
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * **Sa remarque, devant la planche `appli/soignee/poser-et-la-duree.html`** :
 * *« si le client a déjà une durée, pourquoi je peux poser seulement la
 * demi-journée ? Ça risque d'induire en erreur »*. Puis sa version : le client
 * touché, sa durée se coche seule ; une moitié décochée reste à poser, et
 * l'écran le dit. Et *« un chantier de 3 jours, il faut le poser jour par
 * jour »*, *« pas forcément que des jours à la suite »*.
 *
 * **Ce qui change, et ce qui ne change pas.** La durée reste ce que le chantier
 * DEMANDE (§308, sa décision du 10 septembre) ; ce qui change, c'est qu'on ne
 * pose plus le bloc entier d'un coup : seules les moitiés cochées de CE jour
 * rejoignent ses créneaux, et l'écart attend dans la liste. Le « sans un mot »
 * que le 10 septembre reprochait au matin coché n'existe plus : le reste se
 * DIT (`ditLeResteAPoser`).
 *
 * **Une seule règle pour l'écran et pour le serveur** (`CLAUDE.md` §3) : les
 * cases cochées d'office, le bandeau du reste et le refus de « Poser » se
 * lisent ici, et le dépôt écrit ce que `poserLesMoities` rend. Elle remplace
 * `avecLaDemi`, qui reposait une moitié à la fois : reposer un morceau, c'est
 * poser une moitié cochée.
 */

/** Le chantier qui attend, tel que les règles de la pose le lisent. */
export type ChantierAPoser = Omit<ChantierPose, "dureeDemiJournees"> & {
  dureeDemiJournees: number | null;
  /** La durée dictée (« 3 jours »), quand la base n'en porte pas encore. */
  dureePrevue?: string | null;
};

/** Ce que « Poser » répond quand aucune case n'est cochée. */
export const MANQUE_LA_DUREE = "Il manque la durée : le matin, l’après-midi, ou les deux.";

const MOITIES: readonly Moment[] = ["matin", "apres_midi"];

/**
 * LA DURÉE AVEC LAQUELLE ON POSE, ou rien.
 *
 * Celle de la base ou de sa dictée (`dureeConnue`). Rien du tout : `null`, et
 * les cases la choisissent, comme pour un client cherché. **Sauf un chantier
 * déjà posé** : il occupe son bloc d'un seul tenant au repli
 * (`creneauxOccupes`), donc la journée par défaut ; lui ôter cette durée-là
 * ferait poser sans fin.
 */
function dureeDeLaPose(chantier: ChantierAPoser, occupes: readonly Creneau[]): number | null {
  return dureeConnue(chantier) ?? (occupes.length > 0 ? DUREE_PAR_DEFAUT_DEMI_JOURNEES : null);
}

function occupesDe(chantier: ChantierAPoser, poses: readonly Creneau[]): Creneau[] {
  return creneauxOccupes(
    { ...chantier, dureeDemiJournees: dureeConnue(chantier) },
    poses
  );
}

/**
 * LES CASES COCHÉES D'OFFICE quand il retient un chantier qui attend.
 *
 * Une journée ou plus à poser : les deux moitiés du jour touché, *« on lui met
 * matin, après-midi, on valide »*. Une demi-journée : la première moitié libre,
 * sa décision du 8 décembre, *« le matin, par exemple ; l'utilisateur décochera
 * et cochera l'après-midi »*. Ce que le chantier occupe déjà ce jour-là ne se
 * recoche pas ; sans durée connue, rien ne se coche : les cases la diront.
 *
 * `pleines` : les moitiés du jour où il n'y a plus de place. **Toutes pleines,
 * le matin quand même** : poser au-delà se fait (sa décision du 21 août 2026),
 * et une case vide ferait croire que la durée manque.
 */
export function moitiesDOffice(
  chantier: ChantierAPoser,
  poses: readonly Creneau[],
  jour: JourIso,
  pleines: readonly Moment[]
): Moment[] {
  const occupes = occupesDe(chantier, poses);
  const duree = dureeDeLaPose(chantier, occupes);
  if (duree === null) return [];
  const reste = Math.max(0, duree - occupes.length);
  const ouvertes = MOITIES.filter((m) => !occupes.some((c) => c.jour === jour && c.moment === m));
  if (reste >= 2) return ouvertes;
  if (reste === 0 || ouvertes.length === 0) return [];
  return [ouvertes.find((m) => !pleines.includes(m)) ?? ouvertes[0]];
}

/**
 * CE QUE « POSER » ÉCRIT, ou pourquoi il refuse.
 *
 * **Le refus se rend en mots** : l'écran l'affiche sous « Poser », et le
 * serveur, qui relit la même règle, rend le même. Trois refus, et pas un de
 * plus : rien de coché, une moitié qu'il occupe déjà ce jour-là (un double
 * appui ou un onglet resté ouvert ne doit pas occuper deux places), et plus
 * de moitiés que la durée n'en laisse (le calendrier compterait une charge que
 * personne ne fait).
 *
 * `duree` : celle qu'il faut écrire sur le chantier. Sans durée connue, les
 * cases cochées la font, comme pour un client posé sans devis.
 */
export function poserLesMoities(
  chantier: ChantierAPoser,
  poses: readonly Creneau[],
  jour: JourIso,
  moities: readonly Moment[]
): { refus: string } | { creneaux: Creneau[]; duree: number } {
  if (moities.length === 0) return { refus: MANQUE_LA_DUREE };
  const occupes = occupesDe(chantier, poses);
  const deja = moities.filter((m) => occupes.some((c) => c.jour === jour && c.moment === m));
  if (deja.length === moities.length) return { refus: "Déjà posé ce jour-là : touchez un autre jour." };
  if (deja.length > 0) {
    return { refus: `${deja[0] === "matin" ? "Le matin" : "L’après-midi"} est déjà posé ce jour-là.` };
  }
  const duree = dureeDeLaPose(chantier, occupes);
  const reste = duree === null ? moities.length : duree - occupes.length;
  if (moities.length > reste) {
    if (reste <= 0) return { refus: "Tout est déjà posé." };
    const l = libelleDuree(reste);
    return { refus: `Il ne reste ${/^u/.test(l) ? "qu’" : "que "}${l} à poser.` };
  }
  const creneaux = [...occupes, ...moities.map((moment) => ({ jour, moment }) as Creneau)].sort(
    comparerCreneaux
  );
  return { creneaux, duree: duree ?? moities.length };
}

/**
 * LE RESTE, SOUS LES CASES — *« il faut que ça soit bien visible »*.
 *
 * « 2 jours restent à poser. », « Une demi-journée reste à poser. », et
 * « Dernier jour à poser. » quand les cases finissent un chantier déjà
 * commencé. Rien quand tout se pose d'un coup, quand la durée n'est pas
 * connue, ou quand « Poser » refuserait : le refus parle alors à sa place.
 */
export function ditLeResteAPoser(
  chantier: ChantierAPoser,
  poses: readonly Creneau[],
  jour: JourIso,
  moities: readonly Moment[]
): string | null {
  if (dureeConnue(chantier) === null && occupesDe(chantier, poses).length === 0) return null;
  const pose = poserLesMoities(chantier, poses, jour, moities);
  if ("refus" in pose) return null;
  const reste = pose.duree - pose.creneaux.length;
  if (reste > 0) {
    const l = libelleDuree(reste);
    return `${enCapitale(l)} ${accordeAuPluriel(reste) ? "restent" : "reste"} à poser.`;
  }
  if (pose.creneaux.length === moities.length) return null;
  return moities.length === 2 ? "Dernier jour à poser." : "Dernière demi-journée à poser.";
}

/** Sous le nom d'une ligne qui attend : « 2 jours à poser ». */
export function ditCeQuiResteAPoser(demiJournees: number): string {
  return `${libelleDuree(demiJournees)} à poser`;
}

/**
 * LA DURÉE DU CHANTIER QUI ATTEND, telle qu'elle se lit : « 3 jours », ou
 * rien quand personne ne l'a dite (les cases la diront).
 */
export function dureeLue(chantier: ChantierAPoser, poses: readonly Creneau[]): string | null {
  const duree = dureeDeLaPose(chantier, occupesDe(chantier, poses));
  if (duree === null) return null;
  const l = libelleDuree(duree);
  return `${enCapitale(l)}`;
}

/**
 * LA DURÉE À CÔTÉ DU NOM — *« qu'on sache, avant d'avoir cliqué dessus,
 * combien de jours il dure »*. Ce que la base ne dit pas s'écrit « Sans
 * durée », jamais la journée par défaut (`docs/AGENT.md` §3).
 */
export function ditLaDureeDeLaLigne(chantier: ChantierAPoser, poses: readonly Creneau[]): string {
  return dureeLue(chantier, poses) ?? "Sans durée";
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * DÉPLACER CE QUE LE JOUR PORTE — sa décision du 17 septembre 2026
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * **Sa demande :** *« lorsque je clique sur déplacer ça me fait apparaître le
 * planning et je sélectionne un jour et le matin ou l'aprem ou journée pour
 * réellement déplacer mon client, parce que là c'est trop de clics à faire »*.
 * Puis, devant la planche `appli/deplacer-sur-le-calendrier.html` : *« je
 * choisis la deux, le planning au-dessus, et la A : on déplace que la
 * demi-journée du jour sélectionné »*.
 *
 * **CE QUE « LA A » VEUT DIRE, et c'est la moitié qui compte.** Mr. Julien dure
 * huit jours ; déplacer depuis le 30 septembre n'emmène QUE ce que le chantier
 * occupe LE 30. Les sept autres jours ne bougent pas — un chantier ne se
 * replie pas parce qu'on a corrigé une journée.
 *
 * **Ce qui part commande ce qui peut arriver.** Une demi-journée ne peut pas
 * devenir une journée : elle occuperait une place que le devis ne vend pas, et
 * le calendrier compterait une charge que personne ne fait. Une journée ne peut
 * pas devenir une demi-journée : l'autre moitié serait perdue sans que rien ne
 * le dise. `momentsOfferts` ne propose donc que ce qui tient, et la règle le
 * refuse à nouveau en dessous — l'écran peut changer, la règle non.
 */

/** Où le chantier ARRIVE : le moment touché sur le jour d'accueil. */
export type MomentDArrivee = Moment | "journee";

/**
 * LES MOMENTS QU'ON A LE DROIT DE LUI MONTRER, selon ce qui part.
 *
 * **Un bouton qui n'écrit rien est pire qu'un bouton absent** : il se touche,
 * il ne répond pas, et l'on croit l'application en panne. Ce qui ne peut pas
 * aboutir ne s'affiche pas.
 */
export function momentsOfferts(combienPartent: number): MomentDArrivee[] {
  // **Une journée entière garde ses trois mots — sa correction du 17 septembre
  // 2026 :** *« un chantier d'une journée, si je veux je dois pouvoir déplacer
  // soit le matin, soit l'aprem quand même ! »*. La première version n'offrait
  // que « Journée », de peur de perdre une moitié : elle lui retirait un geste
  // qu'il fait pour de bon — ne déplacer qu'une demi-journée et garder l'autre.
  // **Ce qui reste refusé, c'est d'INVENTER une moitié** : une demi-journée
  // seule ne devient pas une journée entière, le devis ne la vend pas.
  if (combienPartent === 1) return ["matin", "apres_midi"];
  if (combienPartent >= 2) return ["matin", "apres_midi", "journee"];
  return [];
}

/**
 * UNE JOURNÉE PART SANS QUESTION — sa demande du 1er novembre 2026.
 *
 * *« Si c'est un chantier d'une journée, pas besoin de me demander si je veux
 * déplacer le matin ou l'aprem »*, puis, le 6 novembre : *« si c'est une
 * demi-journée, l'utilisateur doit pouvoir choisir si on le met le matin ou
 * l'après-midi »*. Le jour touché déplace donc aussitôt ce que porte une
 * journée entière ; une demi-journée garde sa question (`momentsOfferts(1)`).
 *
 * Rend le moment à écrire sans rien demander, ou `null` quand la question
 * reste due. Le résultat passe encore par `deplacerCeQueLeJourPorte`, qui
 * revalide.
 */
export function departSansQuestion(partants: readonly Creneau[]): MomentDArrivee | null {
  return partants.length >= 2 ? "journee" : null;
}

/** Ce que le chantier occupe CE jour-là — ce qui partira, et rien d'autre. */
export function ceQueLeJourPorte(
  chantier: ChantierPose,
  poses: readonly Creneau[],
  jour: JourIso
): Creneau[] {
  return creneauxOccupes(chantier, poses)
    .filter((c) => c.jour === jour)
    .sort(comparerCreneaux);
}

/**
 * LE DÉPLACEMENT LUI-MÊME — rendu en créneaux, ou refusé AVEC SA PHRASE.
 *
 * **Un refus se rend, il ne se lève pas** : l'appelant finit dans un écran, et
 * le message d'une exception d'action serveur n'arrive jamais jusqu'au patron
 * (`AGENTS.md`). Et chaque refus porte SA phrase — un « réessayez » pour trois
 * causes envoie chercher au mauvais endroit.
 */
export function deplacerCeQueLeJourPorte(
  chantier: ChantierPose,
  poses: readonly Creneau[],
  jourSource: JourIso,
  vers: { jour: JourIso; moment: MomentDArrivee }
): { creneaux: Creneau[] } | { refus: string } {
  const occupes = creneauxOccupes(chantier, poses);
  const partants = occupes.filter((c) => c.jour === jourSource);
  if (partants.length === 0) {
    return { refus: "Ce chantier n'occupe rien ce jour-là." };
  }
  if (!momentsOfferts(partants.length).includes(vers.moment)) {
    return {
      refus: "Une demi-journée se repose sur une demi-journée, pas sur une journée entière.",
    };
  }

  // ─── CE QUI PART, ET CE QUI RESTE SUR PLACE ──────────────────────────────
  //
  // **Le mot désigne la MOITIÉ, aux deux bouts.** « Matin » emmène le matin du
  // jour de départ et le pose sur le matin du jour d'accueil ; « Journée »
  // emmène tout ce que le jour porte. C'est ce qu'il a demandé le 17 septembre :
  // sur un chantier d'une journée, pouvoir ne déplacer que la matinée.
  //
  // **Un chantier qui n'occupe qu'une moitié suit le mot quand même** : posé
  // l'après-midi, « Matin » l'emmène au matin du jour d'accueil. Sans cela, la
  // seule demi-journée qu'il tient ne pourrait jamais changer de moment.
  const partantsRetenus: Creneau[] =
    vers.moment === "journee"
      ? partants
      : partants.length === 1
        ? partants
        : partants.filter((c) => c.moment === vers.moment);

  const arrivants: Creneau[] =
    vers.moment === "journee"
      ? [
          { jour: vers.jour, moment: "matin" } as Creneau,
          { jour: vers.jour, moment: "apres_midi" } as Creneau,
        ]
      : [{ jour: vers.jour, moment: vers.moment } as Creneau];

  const partis = new Set(partantsRetenus.map(cleDuCreneau));
  const restants = occupes.filter((c) => !partis.has(cleDuCreneau(c)));
  const dejaPris = restants.filter((c) =>
    arrivants.some((a) => cleDuCreneau(a) === cleDuCreneau(c))
  );
  // **Sans ce refus, le chantier RÉTRÉCIT en silence** : deux demi-journées
  // partent, une seule arrive parce que l'autre place était déjà la sienne, et
  // c'est le jour du chantier qu'on découvre qu'il manque une moitié.
  if (dejaPris.length > 0) {
    return { refus: "Ce chantier occupe déjà ce moment-là." };
  }

  return { creneaux: [...restants, ...arrivants].sort(comparerCreneaux) };
}

/**
 * LA DATE DES TRAVAUX QU'UNE FACTURE PROPOSE — son choix 6A du 3 octobre 2026 :
 * *« Atlas la remplit d'après le planning, et vous pouvez la changer »*.
 *
 * Le dernier jour où le chantier est posé : c'est le jour où le travail
 * facturé s'achève. **Même encore à venir**, depuis sa 2 du 28 décembre 2026
 * (*« Je confirme la 2 »*) : ouvrir la facture au jour 1, pour la facture
 * d'acompte, ne dit plus que le chantier est fini (`laFactureOuverteLeTermine`).
 * Envoyée plus tôt, la date à venir devient celle de l'envoi
 * (`datesDeLaFactureQuiPart`). Sans pose, le jour où il le facture : c'est le
 * seul fait connu, et il le corrige d'un geste s'il le faut.
 *
 * **Dit réalisé** (« Le chantier est réalisé ? »), il a fini aujourd'hui au
 * plus tard : une date à venir prend ce jour, comme à l'envoi.
 */
export function dateDesTravauxProposee(
  chantier: ChantierPose,
  poses: readonly Creneau[],
  aujourdHui: JourIso,
  declareRealise: boolean
): JourIso {
  const proposee = dernierJourDuChantier(chantier, poses) ?? aujourdHui;
  return declareRealise ? lePlusTot(proposee, aujourdHui) : proposee;
}

/**
 * OUVRIR SA FACTURE TERMINE-T-IL LE CHANTIER ? — sa 2 du 28 décembre 2026.
 *
 * Sa question du 27 : un chantier de quatre jours dont il ouvre la facture au
 * jour 1, pour la facture d'acompte de sa cliente. La naissance de la facture
 * le déclarait fini : il quittait le planning et attendait dans Terminés trois
 * jours avant la fin. **Elle ne le termine plus avant son dernier jour** : il
 * reste au planning jusqu'au bout, son dernier jour passé le range
 * (`ongletDepuisJalons`), et l'envoi de la facture le termine s'il a fini plus
 * tôt (`emettreFacture`). Le dernier jour même, elle le termine, comme avant :
 * c'est le soir où il rentre et la prépare. Sans pose, rien n'attend : elle le
 * termine.
 *
 * **Sauf s'il le déclare réalisé** : « Le chantier est réalisé ? » puis
 * « Créer la facture », le « Fin de chantier » de sa 2, le termine quel que
 * soit le jour (sa règle du 3 août 2026 : il peut clôturer plus tôt que
 * prévu). « Créer une facture » par son nom et l'assistant qui la prépare
 * ouvrent la facture sans rien déclarer.
 */
export function laFactureOuverteLeTermine(
  chantier: ChantierPose,
  poses: readonly Creneau[],
  aujourdHui: JourIso,
  declareRealise: boolean
): boolean {
  if (declareRealise) return true;
  const dernier = dernierJourDuChantier(chantier, poses);
  return dernier === null || dernier <= aujourdHui;
}

/**
 * DEPUIS QUAND LE CHANTIER EST FINI, pour ce qui suit sa facture — sa 2 du
 * 28 décembre 2026.
 *
 * Déclaré fini (`termineAt`, posé par sa facture ouverte à partir du dernier
 * jour, ou par son envoi) : depuis ce moment-là. Sa facture ouverte avant son
 * dernier jour l'a laissé en cours (`laFactureOuverteLeTermine`) : il est fini
 * à la fin de ce dernier jour, lue comme un jour civil, comme l'échéance d'une
 * facture. Ni l'un ni l'autre : rien ne le dit fini ici (le rangement, lui,
 * suit sa date : `ongletDepuisJalons`). Le rappel « Chantier fini, pas
 * facturé » et la dernière prestation d'un client le lisent : sans lui, une
 * facture ouverte tôt puis oubliée ne serait jamais rappelée, et son chantier
 * jamais la dernière prestation avant l'envoi.
 */
export function finiDepuis(
  c: { termineAt: Date | null; aSaFacture: boolean },
  dernierJour: JourIso | null
): Date | null {
  if (c.termineAt !== null) return c.termineAt;
  if (!c.aSaFacture || dernierJour === null) return null;
  return new Date(`${lendemain(dernierJour)}T00:00:00Z`);
}
