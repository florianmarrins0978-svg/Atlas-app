/**
 * HIVERNER L'ARROSAGE — les règles, sans base ni écran.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * **Sa demande du 5 novembre 2026**, mot pour mot : *« Tous les clients où on
 * a facturé un arrosage automatique, il faudrait mettre une petite pastille à
 * côté du nom. Hiverner l'arrosage par exemple, à partir du mois de novembre
 * […] ça nous éviterait de les oublier. »* Planche
 * `appli/soignee/hiverner-l-arrosage.html`, sa réponse « la B » le 6 novembre ;
 * puis, le même jour : *« pour les contrats d'entretien, souvent, on fait
 * l'hivernage. Atlas demande s'il y a un arrosage automatique et si on fait
 * l'hivernage. »*
 *
 * ─────────────────────────────────────────────────────────────────────────
 * **ATLAS NE DEVINE PAS QUI A UN ARROSAGE.** Une ligne de facture n'est qu'un
 * texte : « arrosage de reprise » sur une plantation n'est pas un réseau, et
 * « 9 turbines et 2 électrovannes » en est un sans le mot. Une goutte posée
 * sur le mauvais client s'apprend à être ignorée. Le mot « arrosage » seul ne
 * sert donc qu'à POSER LA QUESTION ; la réponse, c'est lui qui la donne, une fois.
 *
 * **« ARROSAGE AUTOMATIQUE », ÉCRIT SUR UN DEVIS ACCEPTÉ, VAUT SA RÉPONSE**
 * — sa demande du 26 décembre 2026 : *« lorsque je rédige un devis avec un
 * arrosage automatique et que ce devis est accepté, qu'automatiquement tu
 * enregistres que c'est un client qui a un arrosage automatique et donc
 * potentiellement un hivernage, et que l'application me le propose d'elle-même
 * en temps et en heure. »* Ce n'est plus deviner : c'est lui qui a écrit le
 * mot (une ligne ou le titre), et le client qui a signé. La pièce est la
 * mémoire, et l'acceptation défaite l'emporte avec elle (`sonArrosage`). Sa
 * réponse donnée APRÈS l'accord passe devant : il garde le dernier mot. Une
 * facture, elle, ne fait toujours que poser la question, quel que soit le
 * mot : c'est sa « B » du 6 novembre, et sa demande ne parle que du devis.
 *
 * **Deux questions, l'une après l'autre** : a-t-il un arrosage automatique,
 * puis faites-vous son hivernage. **En saison, l'hivernage jamais demandé se
 * propose aussi** (même demande, « en temps et en heure ») : la goutte paraît,
 * et sa fiche pose la seconde question. Un « Non » la retire pour toujours ; un
 * client dont l'hivernage est fait par un autre n'a rien à oublier chez nous.
 *
 * **« Non » ne se redemande pas** (décision du 6 novembre 2026, plus simple que
 * la planche qui disait « pour cette facture ») : un client à qui l'on a
 * répondu non ne revoit plus la question. La case de ses coordonnées le
 * change.
 *
 * **LA SAISON : du 1er novembre à la fin février**, à l'heure de Paris (le
 * jour se reçoit déjà compté là, `jourIso`). Hors saison, rien ne paraît : une
 * goutte en juillet dirait « à hiverner » sur un réseau qui arrose.
 */
import { creneauxPoses, type Creneau, type JourIso } from "./disponibilites";
import type { QuandPoser } from "./planning-jour";
import { jourLisibleCourt, estWeekEndIso } from "./mois";
import { jourEtMois } from "./jour";
import { nomDuFerie } from "./jours-feries";
import { METIERS_DU_JARDIN } from "./metiers";

/** Ce que porte un chantier posé depuis « Le prévoir », et que le planning lit comme travaux. */
export const TRAVAUX_DE_L_HIVERNAGE = "Hivernage de l’arrosage";

/** Ce que l'on sait de son arrosage. `null` : jamais demandé. */
export type FaitsDArrosage = {
  arrosageAutomatique: boolean | null;
  /**
   * Le jour de sa réponse sur l'arrosage, pour la peser contre une pièce ; pour
   * une réponse donnée avant la migration 0260, le jour où elle est passée, un
   * plafond vrai. `null` : jour inconnu, et sa réponse garde alors le dernier
   * mot sur toute pièce.
   */
  arrosageReponduLe: JourIso | null;
  hivernageParNous: boolean | null;
  /** Le jour où l'hivernage a été fait (« C'est fait »). */
  hiverneLe: JourIso | null;
};

/** Ce qu'un texte dit de l'arrosage : un arrosage automatique nommé, le seul mot, ou rien. */
export type CeQueDitLeTexte = "arrosage-automatique" | "arrosage" | null;

/**
 * Une pièce du client qui parle d'arrosage : un devis qu'il a ACCEPTÉ, une
 * facture ÉMISE, une facture importée rangée. Le jour est celui où elle a été
 * acceptée, ou émise.
 */
export type PieceQuiParle = { piece: "devis" | "facture"; jour: JourIso; dit: NonNullable<CeQueDitLeTexte> };

/**
 * LES PIÈCES QUI RÉPONDENT À SA PLACE : un devis accepté, et lui seul (sa « B »
 * du 6 novembre pour la facture, sa demande du 26 décembre pour le devis).
 * `sonArrosage` ne pèse qu'elles, et Vos clients ne lit qu'elles : la goutte
 * n'a besoin de rien d'autre, et sa liste ne paie pas la lecture de toutes les
 * lignes de ses factures (sa plainte de lenteur du 24 décembre). Que la facture
 * réponde un jour, c'est ici qu'elle s'ajoute, pour les deux à la fois.
 */
export const PIECES_QUI_REPONDENT: readonly PieceQuiParle["piece"][] = ["devis"];

/**
 * Le 1er novembre qui ouvre la saison de ce jour, ou `null` hors saison.
 *
 * Janvier et février appartiennent à la saison ouverte l'année d'avant : un
 * hivernage fait le 20 décembre vaut encore le 10 février.
 */
export function debutDeLaSaison(jour: JourIso): JourIso | null {
  const [annee, mois] = jour.split("-").map(Number);
  if (!annee || !mois) return null;
  if (mois >= 11) return `${annee}-11-01`;
  if (mois <= 2) return `${annee - 1}-11-01`;
  return null;
}

/** Le dernier jour de la saison ouverte ce jour-là (le 28 ou le 29 février), ou `null` hors saison. */
export function finDeLaSaison(jour: JourIso): JourIso | null {
  const debut = debutDeLaSaison(jour);
  if (!debut) return null;
  const annee = Number(debut.slice(0, 4)) + 1;
  const dernier = new Date(Date.UTC(annee, 2, 0)).getUTCDate();
  return `${annee}-02-${String(dernier).padStart(2, "0")}`;
}

/**
 * CE QU'UNE LIGNE DIT DE L'ARROSAGE. Casse, accents et séparateurs ignorés.
 *
 * Deux degrés, et pas un mot de plus : **« arrosage automatique »** (au
 * singulier ou au pluriel) nomme le réseau, et vaut sa réponse ; **« arrosage »**
 * seul ne fait que POSER la question, parce que « arrosage de reprise » n'est
 * pas un réseau. « Turbines » ou « électrovannes » ne sont pas lus : ce serait
 * deviner à sa place, et une pièce qui pose un réseau sans le nommer garde la
 * question, comme avant.
 */
export function ceQueDitLeTexte(texte: string): CeQueDitLeTexte {
  const lu = texte
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
  if (/arrosages?[\s\-–'’]*automatiques?/.test(lu)) return "arrosage-automatique";
  return lu.includes("arrosage") ? "arrosage" : null;
}

/**
 * A-T-IL UN ARROSAGE AUTOMATIQUE ? `true`, `false`, ou `null` quand rien ne le
 * dit encore. **La seule règle qui le décide** : sa fiche (`ceQueLaFicheDit`),
 * sa porte (`porteDeLHivernage`), ce que ses réponses écrivent
 * (`ceQueSesReponsesEcrivent`), Vos clients (`aHiverner`) et la case de ses
 * coordonnées la lisent (`git grep -n -E "sonArrosage\(|aHiverner\(|ceQueLaFicheDit\(|porteDeLHivernage\(|ceQueSesReponsesEcrivent\(" -- src`).
 *
 * Un devis accepté qui nomme l'arrosage automatique le dit, sauf s'il a
 * répondu depuis : sa réponse du même jour, ou d'un jour qui n'est pas
 * enregistré, passe devant. Le seul mot « arrosage » ne décide jamais, ni
 * une facture.
 */
export function sonArrosage(faits: FaitsDArrosage, pieces: readonly PieceQuiParle[]): boolean | null {
  const nommePlusTard = pieces.some(
    (p) =>
      PIECES_QUI_REPONDENT.includes(p.piece) &&
      p.dit === "arrosage-automatique" &&
      (faits.arrosageAutomatique === null || (faits.arrosageReponduLe !== null && p.jour > faits.arrosageReponduLe))
  );
  return nommePlusTard ? true : faits.arrosageAutomatique;
}

/** Ce que la fiche et la liste savent de son arrosage, pour en décider. */
export type CeQuOnSait = { faits: FaitsDArrosage; pieces: readonly PieceQuiParle[] };

/**
 * CE CLIENT EST-IL À HIVERNER CE JOUR-LÀ ? C'est ce qui fait porter la goutte.
 *
 * Il faut un arrosage, la saison, aucun hivernage noté depuis le 1er novembre
 * qui l'ouvre, et un hivernage qui n'est pas refusé : fait par nous, ou **jamais
 * demandé** — sa demande du 26 décembre 2026, que l'application le propose
 * « en temps et en heure » ; sa fiche pose alors la question. **Un hivernage
 * PRÉVU ne compte pas** : prévu n'est pas fait, et c'est l'oubli que la goutte
 * évite.
 */
export function aHiverner(su: CeQuOnSait, jour: JourIso): boolean {
  if (sonArrosage(su.faits, su.pieces) !== true || su.faits.hivernageParNous === false) return false;
  const debut = debutDeLaSaison(jour);
  if (!debut) return false;
  const { hiverneLe } = su.faits;
  return !(hiverneLe && hiverneLe >= debut && hiverneLe <= jour);
}

/** « 1 arrosage à hiverner », « 2 arrosages à hiverner » : la ligne qui les rassemble. */
export function compteDesArrosages(n: number): string {
  return n === 1 ? "1 arrosage à hiverner" : `${n} arrosages à hiverner`;
}

/** Un hivernage posé au planning, tel que la fiche le lit. */
export type HivernagePose = { chantierId: string; jour: JourIso; moment: QuandPoser };

/**
 * Le moment d'un chantier posé, lu de son départ et de sa durée — les deux
 * colonnes que `poserUnClientAction` écrit.
 */
export function momentDuChantierPose(creneauDebut: string | null, dureeDemiJournees: number | null): QuandPoser {
  if ((dureeDemiJournees ?? 1) >= 2) return "journee";
  return creneauDebut === "apres_midi" ? "apres_midi" : "matin";
}

/**
 * L'HIVERNAGE PRÉVU QUE LA FICHE ANNONCE : dans la saison, le plus proche à
 * venir ; s'il n'y en a plus, le dernier passé (posé, pas encore noté fait).
 */
export function hivernagePrevu(poses: readonly HivernagePose[], jour: JourIso): HivernagePose | null {
  const debut = debutDeLaSaison(jour);
  const fin = finDeLaSaison(jour);
  if (!debut || !fin) return null;
  const saison = poses.filter((p) => p.jour >= debut && p.jour <= fin).sort((a, b) => a.jour.localeCompare(b.jour));
  return saison.find((p) => p.jour >= jour) ?? saison[saison.length - 1] ?? null;
}

/** « le matin », « l’après-midi », « toute la journée ». */
export function momentEnMots(moment: QuandPoser): string {
  return moment === "matin" ? "le matin" : moment === "apres_midi" ? "l’après-midi" : "toute la journée";
}

/** « Prévu le jeudi 12 novembre, le matin ». */
export function phraseDuPrevu(pose: { jour: JourIso; moment: QuandPoser }): string {
  return `Prévu le ${jourLisibleCourt(pose.jour).toLocaleLowerCase("fr")}, ${momentEnMots(pose.moment)}`;
}

/** Ce que la fiche du client dit de son arrosage. `null` : rien. */
export type CeQueLaFicheDit =
  | { genre: "question-arrosage"; pourquoi: string }
  /** `arrosageSu` : la question peut dire « Il a un arrosage automatique. ». */
  | { genre: "question-hivernage"; arrosageSu: boolean }
  | { genre: "a-hiverner"; prevu: HivernagePose | null }
  | { genre: "hiverne"; le: JourIso }
  | null;

/**
 * CE QUE LA FICHE DIT, dans l'ordre où les choses se savent.
 *
 * 1. L'arrosage que rien ne dit encore (`sonArrosage`) : la question,
 *    seulement si une pièce en parle ou s'il a un contrat d'entretien accepté.
 *    **La pièce passe d'abord**, la plus récente : « Sa facture du 10 octobre
 *    parle d'arrosage » dit d'où vient la question, quand le contrat ne fait
 *    que la rendre probable.
 * 2. Un arrosage, l'hivernage jamais demandé : la seconde question, toujours.
 * 3. Les deux « oui » : à hiverner en saison, ou hiverné cette saison.
 *
 * Les deux questions ne dépendent pas de la saison : elles posent un fait,
 * qui servira l'hiver venu.
 */
export function ceQueLaFicheDit(
  entree: CeQuOnSait & {
    /** Un contrat d'entretien qu'il a accepté. */
    aUnContrat: boolean;
    poses: readonly HivernagePose[];
  },
  jour: JourIso
): CeQueLaFicheDit {
  const { faits } = entree;
  const arrosage = sonArrosage(faits, entree.pieces);
  if (arrosage === null) {
    const piece = [...entree.pieces].sort((a, b) => b.jour.localeCompare(a.jour))[0];
    if (piece) {
      const sa = piece.piece === "devis" ? "Son devis" : "Sa facture";
      return { genre: "question-arrosage", pourquoi: `${sa} du ${dateDeLaPiece(piece.jour, jour)} parle d’arrosage.` };
    }
    if (entree.aUnContrat) return { genre: "question-arrosage", pourquoi: "Il a un contrat d’entretien." };
    return null;
  }
  if (arrosage === false) return null;
  if (faits.hivernageParNous === null) return { genre: "question-hivernage", arrosageSu: true };
  if (faits.hivernageParNous === false) return null;
  if (aHiverner(entree, jour)) return { genre: "a-hiverner", prevu: hivernagePrevu(entree.poses, jour) };
  const debut = debutDeLaSaison(jour);
  if (debut && faits.hiverneLe && faits.hiverneLe >= debut) return { genre: "hiverne", le: faits.hiverneLe };
  return null;
}

/** La ligne de son hivernage, sous son téléphone, et la question qu'elle ouvre. */
export type PorteDeLHivernage = {
  mot: "Ajouter son hivernage" | "Vous faites son hivernage";
  question: Extract<NonNullable<CeQueLaFicheDit>, { genre: "question-hivernage" }>;
};

/**
 * LA PORTE DE SON HIVERNAGE — sa demande du 26 décembre 2026, « la B »
 * (`appli/soignee/porte-de-l-hivernage.html`) : *« Il faut savoir qu'il faut
 * cliquer sur modifier les coordonnées pour ensuite ajouter le contrat
 * d'hivernage. Est-ce qu'on peut pas faire une porte plus simple, plus
 * visible? »*
 *
 * **Sur chaque fiche, en toute saison** : la question que `ceQueLaFicheDit` ne
 * pose que quand une pièce en parle s'ouvre ici pour tous ses clients. La ligne
 * dit « Vous faites son hivernage » exactement quand ses deux réponses le
 * disent ; sinon elle propose, et c'est par elle qu'un « Non » se reprend. Sa
 * question ne dit « Il a un arrosage automatique. » que quand c'est su : sinon,
 * c'est son « Oui » qui le notera (`ceQueSesReponsesEcrivent`).
 *
 * **Réservée aux métiers du jardin** (ses réponses du 27 décembre 2026,
 * `src/lib/metiers.ts`) : *« Faut la resserve au paysagiste et Elageur »*, puis
 * *« Oui pour le jardinier 2 oui »*. `metier` est celui de son entreprise ;
 * `null`, il n'a pas répondu, et la ligne reste. Un autre métier n'a pas de
 * ligne (`null`), mais la question que `ceQueLaFicheDit` pose d'elle-même,
 * quand un devis accepté dit l'arrosage, ne dépend pas de lui.
 */
export function porteDeLHivernage(su: CeQuOnSait, metier: string | null): PorteDeLHivernage | null {
  if (metier !== null && !METIERS_DU_JARDIN.includes(metier)) return null;
  const arrosageSu = sonArrosage(su.faits, su.pieces) === true;
  return {
    mot: arrosageSu && su.faits.hivernageParNous === true ? "Vous faites son hivernage" : "Ajouter son hivernage",
    question: { genre: "question-hivernage", arrosageSu },
  };
}

/** Ce que ses réponses écrivent sur le client : ces colonnes, et elles seules. */
export type CeQueSesReponsesEcrivent = Partial<
  Pick<FaitsDArrosage, "arrosageAutomatique" | "arrosageReponduLe" | "hivernageParNous">
>;

/**
 * CE QUE SES RÉPONSES ÉCRIVENT, sur sa fiche comme dans ses coordonnées : la
 * seule règle, et ce qu'elle rend est tout ce qui s'écrit.
 *
 *   - **Sa réponse sur l'arrosage est datée du jour où il la donne** : c'est ce
 *     jour qui la fait passer devant une pièce plus ancienne, ou derrière une
 *     plus récente (`sonArrosage`). Ses coordonnées n'envoient une case que
 *     s'il l'a touchée : chaque écriture est donc une vraie réponse.
 *   - **Son « Oui » à l'hivernage dit aussi l'arrosage** : on n'hiverne pas un
 *     arrosage qu'il n'a pas, et sa porte (`porteDeLHivernage`) pose la
 *     question à un client dont rien ne dit encore l'arrosage. Noté seul, ce
 *     « Oui » ne ferait paraître ni goutte ni carte (`aHiverner`), et
 *     l'arrosage que seul un devis disait partirait avec son acceptation
 *     défaite. Sa réponse sur l'arrosage, donnée du même geste, garde le
 *     dernier mot.
 *   - **Son « Non » ne note rien quand rien ne dit son arrosage ni son
 *     hivernage** : sa planche choisie, « la B » (*« Rien n'est noté. »*). Un
 *     devis accepté plus tard le lui proposera donc encore. Une fois son
 *     arrosage su, ou son hivernage noté, « Non » le retire.
 */
export function ceQueSesReponsesEcrivent(
  reponses: { arrosage?: boolean | null; hivernage?: boolean | null },
  su: CeQuOnSait,
  jour: JourIso
): CeQueSesReponsesEcrivent {
  const surLArrosage = reponses.arrosage === undefined ? {} : { arrosageAutomatique: reponses.arrosage, arrosageReponduLe: jour };
  if (reponses.hivernage === undefined) return surLArrosage;
  if (reponses.hivernage === true) {
    return { arrosageAutomatique: true, arrosageReponduLe: jour, ...surLArrosage, hivernageParNous: true };
  }
  const arrosageSu = (reponses.arrosage === undefined ? sonArrosage(su.faits, su.pieces) : reponses.arrosage) === true;
  const rienANoter = reponses.hivernage === false && !arrosageSu && su.faits.hivernageParNous !== true;
  return rienANoter ? surLArrosage : { ...surLArrosage, hivernageParNous: reponses.hivernage };
}

/** « 10 octobre », ou « 12 mai 2025 » quand ce n'est pas l'année de ce jour. */
function dateDeLaPiece(piece: JourIso, jour: JourIso): string {
  const annee = piece.slice(0, 4);
  return annee === jour.slice(0, 4) ? jourEtMois(piece) : `${jourEtMois(piece)} ${annee}`;
}

/** « Hiverné le 3 novembre ». */
export function phraseDuFait(le: JourIso): string {
  return `Hiverné le ${jourEtMois(le)}`;
}

/**
 * UN JOUR QUE « LE PRÉVOIR » PERMET DE CHOISIR : aujourd'hui ou après, en
 * semaine, hors férié, et dans la saison ouverte ce jour-là.
 *
 * **Le férié ne se choisit pas**, comme sur sa planche validée le 6 novembre
 * 2026 (`appli/soignee/hiverner-l-arrosage.html`, le 11 en bleu, éteint). Les
 * fériés sont arrivés sur `main` le même jour (`src/lib/jours-feries.ts`) :
 * c'est leur liste qui décide, Alsace et Moselle comprises, pas une seconde.
 */
export function jourChoisissable(jour: JourIso, aujourdHui: JourIso, alsaceMoselle = false): boolean {
  const fin = finDeLaSaison(aujourdHui);
  if (!fin) return false;
  return jour >= aujourdHui && jour <= fin && !estWeekEndIso(jour) && !nomDuFerie(jour, alsaceMoselle);
}

/** Les mois que la feuille de « Le prévoir » feuillette : de ce mois-ci à février. */
export function moisDuPrevoir(aujourdHui: JourIso): { annee: number; mois: number }[] {
  const fin = finDeLaSaison(aujourdHui);
  if (!fin) return [];
  const liste: { annee: number; mois: number }[] = [];
  let annee = Number(aujourdHui.slice(0, 4));
  let mois = Number(aujourdHui.slice(5, 7)) - 1;
  const finAnnee = Number(fin.slice(0, 4));
  while (annee < finAnnee || (annee === finAnnee && mois <= 1)) {
    liste.push({ annee, mois });
    mois += 1;
    if (mois > 11) {
      mois = 0;
      annee += 1;
    }
  }
  return liste;
}

/**
 * CE QUI EST DÉJÀ POSÉ À CE MOMENT-LÀ, en mots : « M. Lefèvre »,
 * « M. Lefèvre l’après-midi ». `null` : libre.
 *
 * Il ne refuse rien : le planning n'a pas de limite par jour (sa décision du
 * 21 août 2026). Il évite seulement de poser deux chantiers au même moment
 * sans le voir.
 */
export function ceQuiEstPose(matin: readonly string[], apres: readonly string[], moment: QuandPoser): string | null {
  const dire = (noms: readonly string[]) => [...new Set(noms)].join(", ");
  if (moment === "matin") return matin.length ? dire(matin) : null;
  if (moment === "apres_midi") return apres.length ? dire(apres) : null;
  if (!matin.length && !apres.length) return null;
  const memes = dire(matin) === dire(apres);
  if (memes) return `${dire(matin)} toute la journée`;
  return [matin.length ? `${dire(matin)} le matin` : null, apres.length ? `${dire(apres)} l’après-midi` : null]
    .filter(Boolean)
    .join(", ");
}

/** Une ligne du planning, ce qu'il faut pour savoir où elle est posée et qui elle nomme. */
export type ChantierDuPlanningLu = {
  nom: string;
  clientNom: string | null;
  datePlanifiee: string | null;
  creneauDebut: string | null;
  dureeDemiJournees: number | null;
  creneaux?: readonly Creneau[] | null;
};

/**
 * CE QUE LE PLANNING PORTE DÉJÀ, demi-journée par demi-journée, entre deux
 * jours : la clé est celle du planning, `2026-11-12:matin`, la valeur les noms.
 *
 * **Les lignes sont celles que la personne VOIT au planning**
 * (`contextePlanning`, son tamis compris) et la règle des places est la sienne
 * (`creneauxPoses`) : une seconde lecture montrerait libre un matin que le
 * planning dit pris, ou nommerait un chantier qu'elle n'a pas le droit de voir.
 */
export function cePlanningPorte(
  lignes: readonly ChantierDuPlanningLu[],
  debut: JourIso,
  fin: JourIso
): Record<string, string[]> {
  const porte: Record<string, string[]> = {};
  for (const c of lignes) {
    if (!c.datePlanifiee) continue;
    const places = creneauxPoses({
      jour: c.datePlanifiee,
      moment: c.creneauDebut === "apres_midi" ? "apres_midi" : "matin",
      dureeDemiJournees: c.dureeDemiJournees,
      creneaux: c.creneaux,
    });
    for (const p of places) {
      if (p.jour < debut || p.jour > fin) continue;
      const cle = `${p.jour}:${p.moment}`;
      (porte[cle] ??= []).push(c.clientNom ?? c.nom);
    }
  }
  return porte;
}
