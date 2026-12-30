// Disponibilités du patron — voir docs/AGENT.md §2.2 bis.
//
// **Il vit dans `src/lib/` depuis le 8 septembre 2026, et il n'y a rien perdu
// en route.** Il était rangé sous `src/server/`, où l'on met ce qui parle à la
// base — or ce fichier n'a jamais rien fait de tel : pas une requête, pas une
// fonction `async`, rien que des calculs. Quatre fichiers d'étages inférieurs
// devaient donc remonter jusqu'à `server` pour venir y chercher une durée ou un
// libellé, et c'est exactement le lien « dans tous les sens » que le patron
// refuse (`CLAUDE.md` §4 sexies). Le déménagement remet la règle là où elle se
// décide ; ce sont les dépôts qui l'importent, et plus l'inverse.
//
// Ce module ne fait qu'une chose, et c'est voulu : dire quels JOURS sont
// occupés. Il ne renvoie jamais ce qui les occupe. La page du client reçoit
// des dates, rien d'autre — aucun intitulé de chantier, aucun nom, aucune
// adresse, aucune durée. Le client apprend que le patron n'est pas libre le 24,
// exactement ce qu'il aurait appris en téléphonant.

// La liste des durées qu'il déroule pour choisir. Elle est importée plutôt que
// recopiée : l'écran du choix et la ligne du planning doivent dire le même mot,
// et deux copies finissent toujours par diverger — voir `libelleDureeCourt`.
import { DUREES } from "@/lib/durees-chantier";
import { placesPrises, type Effectif } from "@/lib/equipes";
import { enChiffres } from "@/lib/nombres-dictes";
import { jourDecale, jourIso, lendemain } from "@/lib/jour";

/** Fenêtre par défaut sur laquelle un client peut proposer une date. */
export const FENETRE_PROPOSITION_JOURS = 90;

/**
 * Jusqu'où le calendrier DU PATRON connaît ses jours déjà pris.
 *
 * **Sa réponse du 9 août 2026 :** *« tu peux aller jusqu'à douze mois
 * d'occupation. »* Il répondait à une réserve posée la veille : son calendrier
 * ne barrait ses journées complètes que sur trois mois, et au-delà il pouvait
 * proposer un jour déjà pris — le serveur le refusait ensuite, mais après coup.
 *
 * **À ne surtout pas confondre avec `FENETRE_PROPOSITION_JOURS`.** Celle-ci
 * borne ce que voit LE CLIENT, et elle ne bouge pas : lui livrer douze mois de
 * jours occupés reviendrait à lui donner le carnet de commandes
 * (`docs/AGENT.md` §2.2 bis). Les deux nombres décrivent deux personnes, et les
 * réunir un jour « pour simplifier » ouvrirait le planning à des inconnus.
 *
 * **Pourquoi douze et non dix-huit**, alors que l'horizon de proposition va à
 * dix-huit mois : c'est le chiffre qu'il a donné. Au-delà, le calendrier ne
 * barre rien et le serveur tranche — c'est le fonctionnement d'avant, conservé
 * pour la queue rare de l'horizon.
 */
export const HORIZON_OCCUPATION_PATRON_JOURS = 365;

/**
 * Jusqu'où LE PATRON peut proposer une date — dix-huit mois.
 *
 * **Le manque, dans ses mots, le 8 août 2026 :** *« la proposition des dates au
 * client, on a une visibilité que sur une semaine. Comment je fais si je dois
 * lui proposer une date dans six mois ? »* Il avait raison, et c'était pire
 * qu'il ne le disait : l'écran suggérait les six prochains jours ouvrés, et
 * **aucun autre choix n'existait**.
 *
 * Dix-huit mois, et pas six : l'élagage est saisonnier. Un client qui appelle
 * en août pour une haie « à la fin de l'hiver prochain » demande quatorze mois.
 * Un horizon qui s'arrête à douze le renverrait à un coup de téléphone —
 * exactement ce que ce parcours existe pour supprimer.
 *
 * **Ce n'est PAS ce que le client voit.** Les deux horizons sont volontairement
 * distincts : voir `fenetrePourDates`.
 */
export const HORIZON_PATRON_JOURS = 550;

/**
 * Marge laissée au client autour d'une date lointaine, pour en proposer une
 * autre.
 *
 * Trois semaines : assez pour « plutôt la semaine d'après », trop peu pour
 * livrer un semestre de planning à quelqu'un qui n'a rien signé.
 */
export const MARGE_AUTOUR_PROPOSITION_JOURS = 21;

/**
 * Délai en deçà duquel l'application ne propose **d'elle-même** aucune date.
 *
 * **Ce n'est plus une interdiction — sa règle du 31 août 2026 :** *« si
 * l'utilisateur veut choisir le 1ᵉʳ septembre il doit pouvoir ! »*. Elle ne
 * fait que reprendre, pour la proximité, la décision qu'il avait déjà prise le
 * 23 août pour les journées pleines : *« si l'utilisateur juge qu'il peut
 * rajouter un chantier, il doit pouvoir le faire quand même ; nous on prévient
 * juste »*.
 *
 * Ce que ce délai gouverne encore, et ce qu'il ne gouverne plus :
 *
 * | | |
 * |---|---|
 * | les six jours **suggérés** (`fenetreProposition`, `premiersJoursLibres`) | plancher à **+2** : l'application ne met jamais demain sous ses yeux d'elle-même |
 * | ce qu'il **choisit au calendrier** (`fenetrePatron`) | dès **aujourd'hui** — il connaît ses clients et ses camions |
 *
 * Ce partage n'est pas un détail de forme : suggérer, c'est décider à sa place ;
 * accepter son choix, c'est le laisser décider. La seule borne basse qui reste
 * est le passé, et ce n'en est pas une de jugement — un client ne peut pas
 * retenir un jour déjà écoulé.
 */
export const DELAI_MINIMAL_JOURS = 2;

/** Format `AAAA-MM-JJ`, celui de PostgreSQL pour le type `date`. */
export type JourIso = string;

export function versJourIso(d: Date): JourIso {
  return d.toISOString().slice(0, 10);
}

/**
 * Midi, en temps universel, du jour où l'on est CHEZ LUI (`jourIso`). Une
 * fenêtre se compte en jours, et elle partait de l'instant : entre minuit et
 * deux heures à Paris, c'était encore la veille à Greenwich, et le délai de
 * deux jours n'en faisait plus qu'un. Midi garde ensuite le même jour quel que
 * soit le nombre de jours ajoutés, changement d'heure compris.
 */
export function midiDuPatron(instant: Date): Date {
  return new Date(`${jourIso(instant)}T12:00:00Z`);
}

export function ajouterJours(depuis: Date, jours: number): Date {
  const d = new Date(depuis.getTime());
  d.setUTCDate(d.getUTCDate() + jours);
  return d;
}

export type FenetreProposition = { debut: JourIso; fin: JourIso };

/**
 * Bornes de la fenêtre pendant laquelle un client peut retenir une date.
 *
 * Bornée des deux côtés : sans borne haute, la liste des jours occupés
 * exposerait le planning du patron bien au-delà de toute utilité.
 */
export function fenetreProposition(
  aujourdHui: Date,
  fenetreJours: number = FENETRE_PROPOSITION_JOURS
): FenetreProposition {
  const midi = midiDuPatron(aujourdHui);
  return {
    debut: versJourIso(ajouterJours(midi, DELAI_MINIMAL_JOURS)),
    fin: versJourIso(ajouterJours(midi, fenetreJours)),
  };
}

/**
 * Ce que LE PATRON peut retenir : d'aujourd'hui à dix-huit mois.
 *
 * Sert à valider son choix, jamais à composer ce que le client verra.
 *
 * **Elle commençait après-demain, et c'est ce qui l'a bloqué le 31 août 2026**
 * — *« si l'utilisateur veut choisir le 1ᵉʳ septembre il doit pouvoir ! »*. Le
 * calendrier lui montrait le lendemain, la case s'ouvrait, et le verdict
 * refusait : un jour offert au doigt puis repris. Le délai de deux jours reste
 * là où il a un sens, sur ce que l'application propose d'elle-même
 * (`fenetreProposition`) ; ici, c'est LUI qui choisit.
 *
 * **Le passé, lui, reste dehors, et ce n'est pas un arbitrage** : son client
 * lira ce devis demain au plus tôt, et ne peut pas retenir un jour écoulé.
 */
export function fenetrePatron(aujourdHui: Date): FenetreProposition {
  const midi = midiDuPatron(aujourdHui);
  return {
    debut: versJourIso(midi),
    fin: versJourIso(ajouterJours(midi, HORIZON_PATRON_JOURS)),
  };
}

/**
 * Ce que LE CLIENT voit — et c'est délibérément autre chose.
 *
 * **Les deux horizons sont séparés, et c'est la décision qui compte ici.** Le
 * patron peut proposer à dix-huit mois ; livrer dix-huit mois de jours occupés
 * à quelqu'un qui n'a rien signé serait lui donner le carnet de commandes. La
 * règle de ce module tient en une phrase (`docs/AGENT.md` §2.2 bis) : le client
 * apprend ce qu'il aurait appris en téléphonant, pas davantage.
 *
 * Deux cas, et un seul change quelque chose :
 *
 * - **dates proches** (dans les trois mois) : fenêtre inchangée, de
 *   après-demain à trois mois. C'est le cas ordinaire, et il ne bouge pas ;
 * - **date lointaine** : la fenêtre se déplace AUTOUR de la proposition, trois
 *   semaines de part et d'autre. Le client peut répondre « plutôt la semaine
 *   suivante » sans qu'on lui montre le semestre.
 *
 * Un client qui voudrait bien plus tôt garde deux issues : refuser, ou l'écrire
 * dans sa précision — le patron la lit.
 */
export function bandesVisibles(
  aujourdHui: Date,
  datesProposees: readonly JourIso[]
): FenetreProposition[] {
  const retenues = [...datesProposees].filter(Boolean).sort();
  const ordinaire = fenetreProposition(aujourdHui);

  // ═══════════════════════════════════════════════════════════════════════
  // **UNE DATE PROPOSÉE EST TOUJOURS RETENABLE — DES DEUX CÔTÉS.**
  //
  // La bande s'étirait déjà vers le HAUT pour une date lointaine. Le bas n'en
  // avait pas besoin tant que le patron ne pouvait rien choisir avant
  // après-demain ; depuis sa règle du 31 août 2026, il le peut, et le trou
  // s'ouvre : un chantier proposé pour demain tombait sous `ordinaire.debut`,
  // et `jourRetenable` le refusait à SON CLIENT avec « date indisponible ».
  //
  // **Le devis se serait perdu là**, sur la date que l'artisan venait de lui
  // offrir, et sans que personne ne comprenne — l'écran du patron aurait dit
  // oui, la page du client non. C'est exactement le défaut que la borne haute
  // avait déjà coûté, dans l'autre sens.
  //
  // Le plancher ne descend jamais plus bas qu'une date qu'il a réellement
  // proposée : ce n'est pas une fenêtre élargie, c'est une fenêtre qui contient
  // ce qu'elle transporte.
  // ═══════════════════════════════════════════════════════════════════════
  if (retenues.length > 0 && retenues[0] < ordinaire.debut) ordinaire.debut = retenues[0];

  const lointaines = retenues.filter((d) => d > ordinaire.fin);

  // Rien de lointain : le cas ordinaire, et il ne bouge pas d'un jour.
  if (lointaines.length === 0) return [ordinaire];

  const marge = (jour: JourIso, sens: 1 | -1) =>
    jourDecale(jour, sens * MARGE_AUTOUR_PROPOSITION_JOURS);

  const bandes: FenetreProposition[] = [];
  // La bande ordinaire n'est conservée que si le patron a AUSSI proposé une
  // date proche : « soit jeudi, soit à la Toussaint ». S'il ne propose que la
  // Toussaint, montrer les trois prochains mois inviterait à une
  // contre-proposition qu'il n'a pas voulue — et livrerait un trimestre de
  // planning pour rien.
  if (retenues.some((d) => d <= ordinaire.fin)) bandes.push(ordinaire);

  for (const date of lointaines) {
    const debut = marge(date, -1);
    bandes.push({
      debut: debut < ordinaire.debut ? ordinaire.debut : debut,
      fin: marge(date, 1),
    });
  }

  // Deux bandes qui se touchent n'en font qu'une : sans cette fusion, un jour
  // situé dans les deux serait compté deux fois dans la liste des jours
  // occupés, et le client verrait la même date écrite en double.
  bandes.sort((a, b) => (a.debut < b.debut ? -1 : 1));
  const fusionnees: FenetreProposition[] = [];
  for (const bande of bandes) {
    const derniere = fusionnees[fusionnees.length - 1];
    if (derniere && bande.debut <= derniere.fin) {
      if (bande.fin > derniere.fin) derniere.fin = bande.fin;
      continue;
    }
    fusionnees.push({ ...bande });
  }
  return fusionnees;
}

/**
 * L'enveloppe des bandes : de la première à la dernière.
 *
 * C'est elle qui dit si une date **est recevable**. Elle peut être bien plus
 * large que ce que le client voit — « jeudi ou à la Toussaint » la fait courir
 * sur six mois — et c'est voulu : les deux dates proposées doivent rester
 * retenables, tandis que les jours occupés du milieu, eux, ne se montrent pas.
 */
export function fenetrePourDates(
  aujourdHui: Date,
  datesProposees: readonly JourIso[]
): FenetreProposition {
  const bandes = bandesVisibles(aujourdHui, datesProposees);
  return { debut: bandes[0].debut, fin: bandes[bandes.length - 1].fin };
}

/** Ce jour figure-t-il dans une bande montrable au client ? */
export function jourVisible(jour: JourIso, bandes: readonly FenetreProposition[]): boolean {
  return bandes.some((b) => jour >= b.debut && jour <= b.fin);
}

// ---------------------------------------------------------------------------
// Demi-journées et équipes
// ---------------------------------------------------------------------------
//
// **Ce que le patron a demandé, le 3 août 2026.**
//
// > « J'ai déjà un chantier le 6 août, donc on ne propose pas le 6 août. Mais si
// > mon 1er chantier du 6 ne dure que le matin, je ne peux pas caler une autre
// > demi-journée l'après-midi. »
// > « Si j'ai deux équipes dans ma boîte, je peux avoir deux chantiers, voire
// > plus, le 6 août. »
//
// Un jour n'est donc plus pris ou libre : il porte **deux demi-journées**, et
// chacune tient autant de chantiers que l'entreprise a d'équipes.
//
// **Et un troisième défaut que personne n'avait signalé** : la durée dictée
// (« 2 jours ») n'entrait nulle part dans la planification. Un chantier de deux
// jours calé le 6 laissait le 7 proposable au client suivant. Elle est
// désormais lue, et un chantier occupe autant de demi-journées qu'il en dure.
//
// **Ce que le client voit ne change pas d'un iota**, et c'est une consigne
// explicite du patron : « mon client ne doit pas être informé de la
// demi-journée, seulement moi ; lui verra le 6 août ». Toutes les fonctions
// ci-dessous vivent côté patron ; la page publique continue de ne recevoir que
// des DATES.

/**
 * Motif du refus, pour un message utile au client plutôt qu'un « date
 * invalide » qui ne lui apprend rien.
 *
 * `jour_occupe` recouvre désormais « plus de place ce jour-là pour ce
 * chantier » : ni le client ni le message ne distinguent une journée pleine
 * d'une demi-journée déjà prise — c'est la consigne du patron.
 */
export type MotifRefusDate = "hors_fenetre" | "jour_occupe";

/** Les deux moitiés d'une journée de travail. */
export type Moment = "matin" | "apres_midi";
export const MOMENTS: readonly Moment[] = ["matin", "apres_midi"];

/** Un chantier sans durée connue occupe une journée entière. */
export const DUREE_PAR_DEFAUT_DEMI_JOURNEES = 2;

export type Creneau = { jour: JourIso; moment: Moment };

/** Clé de comparaison d'un créneau — « 2026-08-06:matin ». */
export function cleCreneau(c: Creneau): string {
  return `${c.jour}:${c.moment}`;
}

function estWeekEnd(jour: JourIso): boolean {
  const j = new Date(`${jour}T12:00:00Z`).getUTCDay();
  return j === 0 || j === 6;
}

/** Le jour ouvré qui suit — les samedis et dimanches sautés, comme partout ici. */
export function jourSuivantOuvre(jour: JourIso): JourIso {
  let suivant = lendemain(jour);
  while (estWeekEnd(suivant)) {
    suivant = lendemain(suivant);
  }
  return suivant;
}

/**
 * Les créneaux qu'occupe un chantier, à partir de son départ et de sa durée.
 *
 * L'enchaînement **saute les samedis et dimanches** : un chantier de deux jours
 * commencé un vendredi matin se termine le lundi, pas le samedi. C'est la même
 * hypothèse que `premiersJoursLibres`, qui n'a jamais proposé de week-end — les
 * deux doivent dire la même chose, sinon un chantier réserverait un jour qu'on
 * ne propose jamais.
 */
export function creneauxDuChantier(depart: Creneau, dureeDemiJournees: number): Creneau[] {
  const total = Math.max(1, Math.trunc(dureeDemiJournees));
  const creneaux: Creneau[] = [];
  let jour = depart.jour;
  let moment = depart.moment;

  for (let i = 0; i < total; i++) {
    creneaux.push({ jour, moment });
    if (moment === "matin") {
      moment = "apres_midi";
    } else {
      moment = "matin";
      jour = jourSuivantOuvre(jour);
    }
  }
  return creneaux;
}

export type ChantierPlanifie = {
  jour: JourIso;
  /** Absent sur les chantiers planifiés avant l'existence des créneaux. */
  moment: Moment | null;
  /** Absente si jamais renseignée — une journée entière est alors supposée. */
  dureeDemiJournees: number | null;
  /**
   * Combien d'équipes ce chantier mobilise, par demi-journée.
   *
   * **Sa règle du 22 août 2026**, après la planche 89 : *« oui si c'est des
   * journées complètes, non si c'est des demi-journées »*. Il répondait à la
   * question « mettre toutes mes équipes sur un chantier doit-il fermer la
   * journée ? » — et sa réponse tombe d'elle-même dès qu'on compte **par
   * demi-journée** : un chantier d'une journée avec ses deux équipes prend les
   * deux créneaux, donc la journée se ferme ; le même chantier sur une
   * demi-journée ne prend que le matin, et l'après-midi reste ouvert.
   *
   * Absent = une équipe, comme avant. Un chantier sans affectation reste du
   * travail à faire : le compter zéro rendrait la journée vide.
   */
  equipesParDemi?: Partial<Record<Moment, number>> | null;
  /**
   * ET CEUX QUI NE VIENNENT QUE CERTAINS JOURS — migration 0093, sa plainte du
   * 15 septembre 2026 (« Julien à partir du 4e jour »). Par jour, par
   * demi-journée, **en plus** de `equipesParDemi` : une personne n'est jamais
   * comptée dans les deux (`equipesParChantier` y veille). Absent = personne
   * de daté, comme avant.
   */
  equipesParJour?: Record<JourIso, Partial<Record<Moment, number>>> | null;
  /**
   * LES DEMI-JOURNÉES RÉELLEMENT POSÉES, quand le chantier n'est plus d'un seul
   * tenant (migration 0085, sa demande du 10 septembre 2026).
   *
   * **Absent ou vide vaut le bloc calculé de `jour` + `moment` + `duree`**, et
   * ce repli n'est pas une commodité : rien n'a été recopié à la migration, et
   * lire « aucun créneau » comme « rien d'occupé » libérerait d'un coup toutes
   * les demi-journées déjà prises. L'écran d'envoi proposerait alors au client
   * un jour où quelqu'un travaille — la panne du 22 août 2026, en pire.
   */
  creneaux?: readonly Creneau[] | null;
};

/**
 * D'OÙ PART CE CHANTIER. **Un chantier posé avant la migration 0019 n'a pas de
 * créneau** : il se lit comme partant du matin, ce qu'il était, jamais comme
 * une valeur absente qui laisserait l'interrupteur de « Déplacer » sans
 * position tenue. Un départ n'a que ces deux valeurs : sa décision du
 * 10 septembre 2026 a retiré « Journée » de « Déplacer », qui décrivait une
 * étendue et réécrivait la durée en silence (§308). Écrite une fois : le
 * planning, l'hivernage, l'occupation et les absences la reprenaient chacun.
 */
export function departDuChantier(creneauDebut: Moment | null): Moment {
  return creneauDebut ?? "matin";
}

/**
 * OÙ CE CHANTIER EST POSÉ — ses créneaux s'il en a, son bloc sinon.
 *
 * **Écrite ici, et une seule fois.** Trois chemins comptent l'occupation —
 * l'écran d'envoi, la revérification de la réponse du client, le planning — et
 * deux façons de répondre à « quelles demi-journées prend-il » finiraient par
 * se contredire, ce que `CLAUDE.md` §3 interdit précisément pour ce genre de
 * question.
 */
export function creneauxPoses(p: {
  jour: JourIso;
  moment: Moment | null;
  dureeDemiJournees: number | null;
  creneaux?: readonly Creneau[] | null;
}): Creneau[] {
  if (p.creneaux && p.creneaux.length > 0) return [...p.creneaux];
  return creneauxDuChantier(
    { jour: p.jour, moment: departDuChantier(p.moment) },
    p.dureeDemiJournees ?? DUREE_PAR_DEFAUT_DEMI_JOURNEES
  );
}

/**
 * Combien d'équipes ce chantier prend sur cette demi-journée — **au moins une**.
 *
 * Le plancher n'est pas une précaution de style : jusqu'au 22 août 2026 aucune
 * affectation ne pesait sur la capacité, et la plupart des chantiers n'en
 * portent donc aucune. Les compter zéro viderait le planning d'un coup.
 */
export function salariesDuDemi(
  p: Pick<ChantierPlanifie, "equipesParDemi" | "equipesParJour">,
  creneau: Creneau
): number {
  // **Sans aucune affectation, une** — le plancher d'avant. Avec : ceux de
  // chaque jour, plus ceux de ce jour-là (0093), jamais moins d'une.
  const chaqueJour = p.equipesParDemi?.[creneau.moment] ?? 0;
  const ceJour = p.equipesParJour?.[creneau.jour]?.[creneau.moment] ?? 0;
  return Math.max(1, Math.trunc(chaqueJour + ceJour));
}

/**
 * Combien de places de chantier chaque demi-journée a prises.
 *
 * Un chantier planifié avant l'arrivée des créneaux n'a ni moment ni durée : il
 * est traité comme une **journée entière à partir du matin**, exactement le
 * comportement qu'il avait. Ne rien supposer d'autre est ce qui garantit qu'une
 * migration ne libère pas, du jour au lendemain, des après-midis déjà pris.
 */
export function compterOccupation(
  planifies: readonly ChantierPlanifie[],
  /**
   * La capacité ET le nombre de gens — **le paramètre est OBLIGATOIRE à
   * dessein**. Avec une valeur par défaut, un appelant oublié compterait
   * autrement que les autres, en silence : un jour annoncé libre au patron
   * serait refusé au client trois secondes plus tard (`CLAUDE.md` §3). Le
   * compilateur désigne donc chaque appelant, plutôt que la production.
   */
  effectif: Effectif,
  /**
   * Les salariés absents par demi-journée (`absentsParCreneau`). Obligatoire
   * pour la même raison : un absent est une personne prise, et il doit entrer
   * dans la règle AVANT qu'elle décide, jamais s'ajouter après.
   */
  absents: ReadonlyMap<string, number>
): Map<string, number> {
  const parDemi = new Map<string, { chantiers: number; gensSurLesChantiers: number }>();
  for (const p of planifies) {
    // **Ses créneaux s'il en a, son bloc sinon** — la règle vit dans
    // `creneauxPoses`, jamais recopiée ici (`CLAUDE.md` §3).
    for (const c of creneauxPoses(p)) {
      const cle = cleCreneau(c);
      const deja = parDemi.get(cle) ?? { chantiers: 0, gensSurLesChantiers: 0 };
      // **On compte les GENS, pas seulement les chantiers.** Sa question du
      // 22 août : ses deux gars étaient chez Mr. Eric et le planning annonçait
      // « incomplet ». Combien de places cela prend, `placesPrises` le décide,
      // la même pour le planning et pour l'écran d'envoi.
      parDemi.set(cle, {
        chantiers: deja.chantiers + 1,
        gensSurLesChantiers: deja.gensSurLesChantiers + salariesDuDemi(p, c),
      });
    }
  }
  const compte = new Map<string, number>();
  for (const cle of new Set([...parDemi.keys(), ...absents.keys()])) {
    const pose = parDemi.get(cle) ?? { chantiers: 0, gensSurLesChantiers: 0 };
    const places = placesPrises({ ...pose, absents: absents.get(cle) ?? 0 }, effectif);
    if (places > 0) compte.set(cle, places);
  }
  return compte;
}

/**
 * À quel moment de ce jour un chantier de cette durée peut-il commencer ?
 *
 * Renvoie `"matin"` de préférence — commencer tôt laisse la fin de journée
 * libre — puis `"apres_midi"`, puis `null` si le jour ne peut pas l'accueillir.
 * C'est cette fonction qui rend au patron l'après-midi du 6 août.
 */
export function departPossible(
  jour: JourIso,
  dureeDemiJournees: number,
  occupation: ReadonlyMap<string, number>,
  nombreEquipes: number
): Moment | null {
  const equipes = Math.max(1, Math.trunc(nombreEquipes));
  for (const moment of MOMENTS) {
    const tient = creneauxDuChantier({ jour, moment }, dureeDemiJournees).every(
      (c) => (occupation.get(cleCreneau(c)) ?? 0) < equipes
    );
    if (tient) return moment;
  }
  return null;
}

/**
 * Un jour est-il retenable pour un chantier de cette durée ?
 *
 * Elle sert à la fois à construire la liste proposée ET à revérifier la réponse
 * du client — une seule règle, jamais deux implémentations (`CLAUDE.md` §3).
 */
export function jourRetenable(
  jour: JourIso,
  dureeDemiJournees: number,
  occupation: ReadonlyMap<string, number>,
  nombreEquipes: number,
  fenetre: FenetreProposition
): boolean {
  if (jour < fenetre.debut || jour > fenetre.fin) return false;
  // **Le week-end n'est PAS refusé ici, et c'est délibéré.** Il est seulement
  // écarté des jours *suggérés* (`premiersJoursLibres`) : proposer un dimanche
  // à un particulier n'est presque jamais ce que veut l'artisan, mais un client
  // qui demande expressément un samedi doit pouvoir l'obtenir.
  //
  // L'avoir refusé ici a cassé deux suites d'un coup, sur des dates qui
  // tombaient un samedi. Le contrôle qui l'a vu n'était pas celui qui visait ce
  // comportement — raison de plus pour l'écrire noir sur blanc.
  return departPossible(jour, dureeDemiJournees, occupation, nombreEquipes) !== null;
}

/**
 * COMBIEN DE JOURS un chantier occupe : une demi-journée entamée compte pour
 * un jour — c'est ce que le calendrier lui demande de poser, et ce que sa
 * cliente lit.
 */
export function joursDuChantier(dureeDemiJournees: number): number {
  return Math.ceil(Math.max(1, Math.trunc(dureeDemiJournees)) / 2);
}

/**
 * LES JOURS D'UN BLOC D'AFFILÉE depuis un premier jour — ce que pose un seul
 * appui sur l'écran d'envoi, et ce que `creneauxDuChantier` étale depuis
 * toujours : les mêmes jours, dérivés du même enchaînement, pour qu'un jour
 * posé à l'écran soit un jour réservé à l'acceptation.
 */
export function joursDuBloc(premier: JourIso, dureeDemiJournees: number): JourIso[] {
  const jours: JourIso[] = [];
  for (const c of creneauxDuChantier({ jour: premier, moment: "matin" }, dureeDemiJournees)) {
    if (jours[jours.length - 1] !== c.jour) jours.push(c.jour);
  }
  return jours;
}

/**
 * Les jours qu'il a posés sont-ils exactement le bloc d'affilée ?
 *
 * Si oui, rien ne change pour l'acceptation : `departPossible` garde le droit
 * de commencer l'après-midi quand le matin est pris, comme avant le
 * 18 septembre 2026. Ce n'est que lorsqu'il a EFFACÉ un jour et posé le
 * suivant ailleurs que les créneaux s'écrivent jour par jour.
 */
export function estUnBlocDAffilee(jours: readonly JourIso[], dureeDemiJournees: number): boolean {
  if (jours.length === 0) return false;
  const tries = [...jours].sort();
  const bloc = joursDuBloc(tries[0], dureeDemiJournees);
  return tries.length === bloc.length && tries.every((j, i) => j === bloc[i]);
}

/**
 * LES CRÉNEAUX D'UN CHANTIER POSÉ SUR DES JOURS CHOISIS — sa règle du
 * 17 septembre 2026 : *« un chantier de deux jours, je veux lui proposer le
 * premier jour le 18 et on vient finir le chantier le 22 »*.
 *
 * Chaque jour donne son matin puis son après-midi, jusqu'à la durée ; une
 * durée impaire s'arrête au matin du dernier jour. Des jours en trop sont
 * ignorés, des jours en moins laissent des demi-journées sans place — c'est
 * `demiJourneesAPoser` qui le dira, pas cette fonction.
 */
export function creneauxSurLesJours(
  jours: readonly JourIso[],
  dureeDemiJournees: number
): Creneau[] {
  const total = Math.max(1, Math.trunc(dureeDemiJournees));
  const creneaux: Creneau[] = [];
  for (const jour of [...new Set(jours)].sort()) {
    for (const moment of MOMENTS) {
      if (creneaux.length >= total) return creneaux;
      creneaux.push({ jour, moment });
    }
  }
  return creneaux;
}

/**
 * Une proposition — les jours d'un chantier — tient-elle dans le planning ?
 *
 * Un bloc d'affilée se juge comme avant (`jourRetenable`, qui sait partir
 * l'après-midi). Des jours choisis un à un se jugent demi-journée par
 * demi-journée : chacune doit avoir une équipe de libre, et chaque jour être
 * dans la fenêtre.
 */
export function propositionRetenable(
  jours: readonly JourIso[],
  dureeDemiJournees: number,
  occupation: ReadonlyMap<string, number>,
  nombreEquipes: number,
  fenetre: FenetreProposition
): boolean {
  if (jours.length === 0) return false;
  if (jours.some((j) => j < fenetre.debut || j > fenetre.fin)) return false;
  if (estUnBlocDAffilee(jours, dureeDemiJournees)) {
    return jourRetenable([...jours].sort()[0], dureeDemiJournees, occupation, nombreEquipes, fenetre);
  }
  const equipes = Math.max(1, Math.trunc(nombreEquipes));
  return creneauxSurLesJours(jours, dureeDemiJournees).every(
    (c) => (occupation.get(cleCreneau(c)) ?? 0) < equipes
  );
}

const UNITE_DE_JOUR = "(?:journ[ée]es?|jours?)";

/**
 * **Une semaine de travail : cinq jours**, sa décision du 20 décembre 2026
 * (« une semaine c'est 5 jours »). Le calendrier de l'appli travaille du lundi
 * au vendredi (`jourOuvre`) : une semaine dite y occupe une semaine, ni plus ni
 * moins. Ce n'est donc pas un choix fait sur son cas.
 */
const JOURS_PAR_SEMAINE = 5;

/**
 * L'unité d'une durée dite, capturée : le jour, la semaine, la quinzaine.
 * **Écrite ici, et nulle part ailleurs** : la lecture mot à mot d'une dictée
 * (`REGEX_DUREE`) la reprend, pour garder entière la durée que celle-ci lit.
 */
export const UNITE_DITE = `(${UNITE_DE_JOUR}|semaines?|quinzaines?)`;

/**
 * Ce qui relie les deux bouts d'une fourchette dite : « 2 à 3 », « 2-3 »,
 * « 2/3 », « 2 ou 3 », « entre 2 et 3 ». Sa décision « compte deux jours » les
 * vaut tous : « deux ou trois jours » se lisait trois jours. Les trois lecteurs
 * d'une durée le reprennent (`dureeDictee`, `dureeDite`, `REGEX_DUREE`), qui
 * en écrivaient chacun une liste à eux.
 */
export const LIEN_DE_FOURCHETTE = "(?:[àa]|-|/|ou|et)";

/** Ce qui dit, derrière des jours, qu'ils sont travaillés : « 15 jours de travail » reste quinze. */
export const DE_TRAVAIL = "(?:de\\s+travail|ouvr[ée]s|ouvrables|travaill[ée]s)";

/**
 * Une quinzaine vaut deux semaines, comme « quinze jours » (sa décision du
 * 20 décembre 2026). Elle se lit à la relecture : aucune molette ne l'écrit,
 * elle ne peut donc vouloir dire autre chose.
 */
function joursParUnite(unite: string): number {
  if (/^quinzaine/.test(unite)) return 2 * JOURS_PAR_SEMAINE;
  return /^semaine/.test(unite) ? JOURS_PAR_SEMAINE : 1;
}

/**
 * La durée telle qu'il la DIT, ramenée aux jours de travail que l'appli compte.
 *
 * **« Quinze jours » se dit pour deux semaines**, sa décision du 20 décembre
 * 2026 : *« 15 jours (2 semaines) c'est 10 jours. Mais s'il dit 10 jours de
 * travail c'est 10 jours. »* L'expression devient « 2 semaines », que
 * `dureeDictee` lit dix jours ; « 15 jours de travail » reste tel quel.
 *
 * **Appelée là où la parole entre, et nulle part ailleurs** : la sortie du
 * modèle, la lecture mot à mot, la durée que l'assistant propose. La molette
 * écrit « 15 jours » pour quinze jours de travail (`libelleDuree`), et ce texte
 * enregistré se relit par `dureeDictee` : résoudre l'expression à la relecture
 * changerait en silence la durée de ses chantiers déjà posés.
 *
 * Dans une fourchette (« 10 à 15 jours »), « 15 jours » borne des jours :
 * l'expression ne s'y lit pas.
 *
 * **« Huit jours » reste huit jours de travail**, sa décision du 20 décembre
 * 2026 : *« Quand il parle de jour c'est des jours travaillés donc 8 jours. »*
 * Seul « quinze jours » se dit pour des semaines.
 */
export function dureeDite(phrase: string): string;
export function dureeDite(phrase: string | null): string | null;
export function dureeDite(phrase: string | null): string | null {
  if (phrase === null) return null;
  return phrase.replace(QUINZE_JOURS, (trouve, position: number, tout: string) =>
    BOUT_DE_FOURCHETTE.test(enChiffres(tout.slice(0, position))) ? trouve : "2 semaines"
  );
}

const QUINZE_JOURS = new RegExp(`\\b(?:quinze|15)\\s+jours?\\b(?!\\s+${DE_TRAVAIL}\\b)`, "giu");
/** Ce qui précède le second bout d'une fourchette : « 10 à », « entre 10 et ». */
const BOUT_DE_FOURCHETTE = new RegExp(`\\d\\s*${LIEN_DE_FOURCHETTE}\\s*$`, "i");

/**
 * La durée dictée (« 2 jours », « une demi-journée »), en demi-journées : les
 * deux bouts d'une fourchette (« 2 à 3 jours » : 4 et 6), égaux sans
 * fourchette.
 *
 * Renvoie `null` quand le texte ne dit aucun nombre de jours : l'appelant
 * décide alors, plutôt que de laisser cette fonction inventer un chiffre
 * (`CLAUDE.md` §4 : un champ sans source fiable reste vide).
 *
 * **La seule lecture d'une durée dictée.** Le planning en retient le haut
 * (`dureeEnDemiJournees`), le prix le bas (`joursDictes`). Le chiffrage la
 * lisait jusqu'au 19 décembre 2026 par un lecteur à lui, qui ne gardait que
 * l'entier : « une demi-journée » comptait une journée de main d'œuvre.
 */
export function dureeDictee(texte: string | null | undefined): { bas: number; haut: number } | null {
  if (!texte) return null;
  const t = texte.toLowerCase().replace(/ /g, " ");

  // « demi-journée », « une demi journée », « 1/2 journée », « ½ journée »
  //
  // **« ½ » a été ajouté le 16 août 2026, et ce n'était pas cosmétique.** C'est
  // le libellé que la molette affiche au patron (`src/lib/durees-chantier.ts`),
  // donc celui qu'il redit et qu'il dicte. Sans ce caractère, la phrase tombait
  // sur la règle suivante — « journée » sans chiffre reconnu — et rendait DEUX
  // demi-journées : une demi-journée dictée réservait la journée entière, sans
  // qu'aucun écran ne le signale.
  if (/(?:demi[\s-]*journ[ée]e|(?:1\s*\/\s*2|½)\s*journ[ée]e)/.test(t)) return { bas: 1, haut: 1 };

  // Les mots passent en chiffres par la lecture commune : « douze jours »
  // réservait UNE journée quand la table d'ici s'arrêtait à dix.
  const enClair = enChiffres(t);
  const nombre = (brut: string): number | null => {
    const n = Number(brut.replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  // « une journée et demie », « 2 jours ½ » : la demi-journée DERRIÈRE le
  // nombre de jours. C'est ce que la molette écrit (`libelleDuree`, et ses
  // libellés dans `DUREES`) ; sans elle, elle relisait « 2 jours ». Derrière
  // une semaine, la demie est celle de la semaine : « une semaine et demie »,
  // sept jours et demi.
  const enDemi = (n: number, etDemi: string | undefined, unite: string) =>
    Math.max(1, Math.round((n + (etDemi ? 0.5 : 0)) * joursParUnite(unite) * 2));

  const chiffre = "(\\d+(?:[.,]\\d+)?)";
  const demi = "(\\s*(?:et\\s+demie?\\b|½))?";

  // Fourchette : « 2 à 3 jours », « 2-3 jours », « deux ou trois semaines »,
  // « entre 10 et 15 jours ».
  const plage = enClair.match(new RegExp(`${chiffre}\\s*${LIEN_DE_FOURCHETTE}\\s*${chiffre}\\s*${UNITE_DITE}${demi}`));
  if (plage) {
    const un = nombre(plage[1]);
    const deux = nombre(plage[2]);
    const bouts = [
      un === null ? null : enDemi(un, undefined, plage[3]),
      deux === null ? null : enDemi(deux, plage[4], plage[3]),
    ].filter((n): n is number => n !== null);
    if (bouts.length > 0) return { bas: Math.min(...bouts), haut: Math.max(...bouts) };
  }

  const simple = enClair.match(new RegExp(`${chiffre}\\s*${UNITE_DITE}${demi}`));
  if (simple) {
    const n = nombre(simple[1]);
    if (n !== null) return { bas: enDemi(n, simple[3], simple[2]), haut: enDemi(n, simple[3], simple[2]) };
  }
  return null;
}

/**
 * La durée dictée que le planning réserve, en demi-journées.
 *
 * **Sur une fourchette, on retient le majorant.** « 2 à 3 jours » vaut six
 * demi-journées : sous-réserver ferait accepter au client une date où le patron
 * n'a pas la place, et c'est exactement ce que ce parcours doit supprimer.
 */
export function dureeEnDemiJournees(texte: string | null | undefined): number | null {
  const lue = dureeDictee(texte);
  if (lue) return lue.haut;
  // « une journée » sans chiffre reconnu par les motifs de `dureeDictee`.
  if (texte && new RegExp(`\\b${UNITE_DE_JOUR}\\b`).test(texte.toLowerCase())) return DUREE_PAR_DEFAUT_DEMI_JOURNEES;
  return null;
}

/**
 * Les jours que le prix de la main d'œuvre compte : « une journée et demie »
 * en vaut 1,5, « une demi-journée » 0,5.
 *
 * **Sur une fourchette, le bas** (« 2 à 3 jours » : 2), sa décision du
 * 20 décembre 2026 : « compte deux jours ». Le planning réserve le haut.
 * « Journée » sans nombre ne compte rien : le prix ne prête pas la journée par
 * défaut que le planning réserve. Une semaine compte cinq jours
 * (`JOURS_PAR_SEMAINE`).
 */
export function joursDictes(texte: string | null | undefined): number | null {
  const lue = dureeDictee(texte);
  return lue ? lue.bas / 2 : null;
}

/**
 * COMBIEN DE DEMI-JOURNÉES CE CHANTIER PREND — la seule lecture qui vaille.
 *
 * Deux colonnes portent la durée : `dureeDemiJournees`, réservée au moment de
 * la pose, et `dureePrevue`, la phrase dictée (« 2 jours »). La première prime,
 * la seconde la remplace tant que rien n'est posé, et la journée entière tranche
 * quand aucune des deux ne dit rien.
 *
 * **Écrit ici parce qu'il était écrit à trois endroits.** Le dépôt le déduisait
 * avant d'écrire en base (`planifierChantier`) ; l'écran du planning, lui,
 * lisait `dureeDemiJournees ?? 2` — donc « une journée » sur un chantier de
 * deux jours pas encore posé, au moment précis où le patron choisit où le
 * mettre. Deux lectures d'une même durée finissent toujours par diverger
 * (`CLAUDE.md` §3), et celle-ci divergeait déjà.
 */
export function dureeDuChantier(c: {
  dureeDemiJournees: number | null;
  dureePrevue?: string | null;
}): number {
  return dureeConnue(c) ?? DUREE_PAR_DEFAUT_DEMI_JOURNEES;
}

/**
 * LA DURÉE QU'ON SAIT, ou rien : jamais la journée par défaut.
 *
 * **Sa planche du 8 décembre 2026** (`appli/soignee/poser-et-la-duree.html`) :
 * à côté du client en attente, *« qu'on sache, avant d'avoir cliqué dessus,
 * combien de jours il dure »*. Un chantier dont ni la base ni la dictée ne
 * disent la durée l'écrit « Sans durée », et ses cases la choisissent : lui
 * prêter la journée par défaut, c'est afficher une durée que personne n'a dite
 * (`docs/AGENT.md` §3).
 */
export function dureeConnue(c: {
  dureeDemiJournees: number | null;
  dureePrevue?: string | null;
}): number | null {
  return c.dureeDemiJournees ?? dureeEnDemiJournees(c.dureePrevue ?? null);
}

/** Libellé lisible d'une durée, pour l'écran du patron. */
export function libelleDuree(demiJournees: number): string {
  if (demiJournees === 1) return "une demi-journée";
  if (demiJournees === 2) return "une journée";
  // « une journée et demie », pas « 1 jours et demi » : le cas d'une journée
  // et demie tombait dans la règle du pluriel et produisait une faute
  // d'accord, à côté d'un « 1 » qui n'a rien à faire là.
  if (demiJournees === 3) return "une journée et demie";
  if (demiJournees % 2 === 0) return `${demiJournees / 2} jours`;
  return `${Math.floor(demiJournees / 2)} jours et demi`;
}

/**
 * LE VERBE QUI SUIT UNE DURÉE : « 2 jours restent », « une journée reste ».
 *
 * Le nombre se lit sur le libellé lui-même : un seuil recopié à côté de
 * `libelleDuree` divergerait le jour où ses mots changent. Lu par l'écran
 * d'envoi et par le reste à poser du planning.
 */
export function accordeAuPluriel(demiJournees: number): boolean {
  return /^\d+ jours/.test(libelleDuree(demiJournees));
}

/**
 * Ce que l'écran d'envoi dit d'un jour complet qu'il touche quand même.
 *
 * **Vu à l'écran le 7 décembre 2026** : « 2 jours n'y tient pas ». La phrase
 * collait un verbe au singulier derrière `libelleDuree`, juste tant que la
 * durée tient en une journée. Le nombre se lit sur le libellé lui-même : un
 * seuil recopié ici divergerait le jour où ses mots changent.
 */
export function phraseJourComplet(demiJournees: number): string {
  const duree = libelleDuree(demiJournees);
  const verbe = accordeAuPluriel(demiJournees) ? "tiennent" : "tient";
  return `Ce jour est complet, ${duree} n'y ${verbe} pas. Vous pouvez le proposer quand même.`;
}

/**
 * La durée **en abrégé**, dans les mots de la liste où il la choisit.
 *
 * **Deux registres, et c'est délibéré.** `libelleDuree` écrit de la prose —
 * « une journée ne tient pas ce jour-là » — et se lit dans une phrase.
 * Celle-ci écrit une ÉTIQUETTE, sur une ligne de 204 px : « ½ journée »,
 * « 1 journée », « 3 jours ». Fondre les deux donnerait « une journée » sur une
 * ligne où l'on compte, ou « 1 journée » au milieu d'une phrase.
 *
 * **Les mots viennent de `DUREES`, jamais d'ici.** C'est la liste qu'il déroule
 * pour choisir la durée d'un chantier : l'écran de la ligne et l'écran du choix
 * doivent dire le même mot, sans quoi il choisit « 1 journée » et lit autre
 * chose le lendemain. Le 4 août 2026, il avait déjà corrigé « 1 jour » en
 * « 1 journée » ; le 15 août, une maquette écrivait de nouveau « ½ jour » et il
 * a dû le redire. Recopier ces mots à la main, c'est reprogrammer cet
 * aller-retour.
 *
 * **Le repli n'est pas décoratif.** `DUREES` s'arrête à 200 jours, mais une
 * durée dictée peut aller au-delà : une durée impossible à choisir reste
 * possible à recevoir, et une ligne muette vaudrait pire qu'un mot
 * approximatif.
 */
export function libelleDureeCourt(demiJournees: number): string {
  const n = Math.max(1, Math.trunc(demiJournees));
  const dansLaListe = DUREES.find((d) => d.demiJournees === n);
  if (dansLaListe) return dansLaListe.libelle;
  // Au-delà de la liste, seule une durée impaire a sa demi-journée : le repli
  // écrivait « 201 jours ½ » pour 402 demi-journées.
  const jours = Math.floor(n / 2);
  return n % 2 === 1 ? `${jours} jours ½` : `${jours} jours`;
}

/** Libellé du moment, pour l'écran du patron — jamais pour le client. */
export const LIBELLE_MOMENT: Record<Moment, string> = {
  matin: "matin",
  apres_midi: "après-midi",
};

/**
 * Ce qu'un chantier OCCUPE, dit en toutes lettres.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * **LE DÉFAUT QUE CETTE FONCTION REMPLACE, ET POURQUOI IL COMPTAIT.**
 *
 * La ligne du planning écrivait `creneauDebut` — la demi-journée de DÉPART —
 * et rien d'autre. Or `DUREE_PAR_DEFAUT_DEMI_JOURNEES` vaut 2 : un chantier
 * posé prend la journée entière. **Le cas le plus courant du produit était
 * donc celui qui mentait**, et un chantier de trois jours annonçait « matin ».
 *
 * Le patron, capture à l'appui le 13 août 2026 : *« ça laisse à penser que
 * juste le matin est bloqué alors que c'est la journée »*.
 *
 * **Ce qui n'était PAS en cause :** `compterOccupation()` parcourt déjà
 * `creneauxDuChantier(départ, durée)`. Les pastilles du calendrier et la
 * réservation ont toujours compté juste — seule la phrase se trompait. Aucune
 * donnée n'a été touchée, aucune migration.
 * ─────────────────────────────────────────────────────────────────────────
 *
 * **La règle vient des créneaux, jamais d'un calcul refait à côté.** On
 * demande à `creneauxDuChantier` ce que le chantier occupe vraiment — c'est
 * elle qui saute les week-ends — puis on compte les jours distincts. Refaire
 * l'arithmétique ici produirait deux vérités : celle de l'écran et celle de la
 * réservation, qui finiraient par diverger un vendredi.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * **CE QUE LE PATRON A ARRÊTÉ LE 15 AOÛT 2026, ET QUI REMPLACE LA VEILLE.**
 *
 * Sur `docs/maquettes/59-la-ligne-qui-dit-tout.html` : *« je veux journée et
 * toute la ligne »*, après avoir demandé *« il doit y avoir le nombre de jour,
 * le matin, l'après-midi et la journée comme infos possible »*.
 *
 * La ligne porte donc **le moment de départ ET la durée** :
 *
 *   · une journée pleine partie le matin → « journée », seule. Le mot porte la
 *     durée à lui seul ; « journée · 1 journée » aurait dit deux fois la même
 *     chose sur une ligne de 204 px ;
 *   · une vraie demi-journée → « matin · ½ journée » ;
 *   · tout le reste → « matin · 3 jours », « après-midi · 1 journée ».
 *
 * **« du 21 au 25 août » est retiré**, alors qu'il l'avait choisi la veille sur
 * la planche 53. Ce qui se perd est réel et doit être su : la ligne ne dit plus
 * QUAND le chantier finit, et « 3 jours » partis un vendredi finissent le mardi
 * — les week-ends étant sautés, il ne peut pas le recalculer de tête. Ce qui se
 * gagne est ce qu'il a demandé : le nombre de jours, qu'aucune plage de dates
 * ne donnait.
 *
 * **L'INVARIANT À NE JAMAIS PERDRE, et il n'est pas d'écriture.** « matin » ne
 * s'écrit JAMAIS sans sa durée. Seul, il redit exactement le défaut qu'il a
 * signalé le 13 août — *« ça laisse à penser que juste le matin est bloqué »*.
 * C'est le nombre accolé qui le rend honnête : « matin · 3 jours » ne se lit
 * pas comme une demi-journée. Alléger la ligne un jour en retirant la durée
 * rouvrirait ce défaut sans que rien ne le dise — `test-libelle-occupation.ts`
 * le garde.
 * ─────────────────────────────────────────────────────────────────────────
 */
export type Occupation = {
  /** « journée », « matin · ½ journée », « après-midi · 1 journée ». */
  texte: string;
};

export function libelleOccupation(
  jour: JourIso,
  moment: Moment | null,
  dureeDemiJournees: number | null
): Occupation {
  // Un chantier posé avant l'existence des créneaux n'a ni moment ni durée :
  // il est traité comme une journée entière à partir du matin, exactement le
  // comportement qu'il avait. C'est la même hypothèse que `compterOccupation`,
  // et elle doit le rester.
  const depart: Creneau = { jour, moment: departDuChantier(moment) };
  const duree = Math.max(1, Math.trunc(dureeDemiJournees ?? DUREE_PAR_DEFAUT_DEMI_JOURNEES));
  const creneaux = creneauxDuChantier(depart, duree);

  const jours = [...new Set(creneaux.map((c) => c.jour))];

  // **La journée pleine, et elle seule, se passe de durée** : le mot la porte.
  // Le test est bien « un seul jour ET deux créneaux » — deux demi-journées
  // parties l'APRÈS-MIDI n'en sont pas une : elles occupent cet après-midi et
  // la matinée du lendemain, et écrire « journée » ferait croire à l'artisan
  // que sa matinée du lendemain est libre.
  if (jours.length === 1 && creneaux.length === 2) return { texte: "journée" };

  return { texte: `${LIBELLE_MOMENT[depart.moment]}, ${libelleDureeCourt(duree)}` };
}
