import { nomAvecForme } from "@/lib/formes-juridiques";
import { ligneDeTvaFranchise, sousFranchise } from "@/lib/franchise-tva";
import type { CiviliteClient } from "../../lib/civilite";
import { dansDelaiRetractation, jourIso } from "@/lib/jour";
import { accordAttendu, interventionPourLeClient, type InterventionPourLeClient } from "@/lib/accord-avant-le-delai";
import { randomBytes, createHash } from "node:crypto";
import { and, asc, desc, eq, gte, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { db, type DbOrTx } from "../db/client";
import { withEntreprise } from "../db/with-entreprise";
import { fusionnerOccupationExterne, type PeriodeOccupee } from "../../lib/agenda-externe";
import { effectifDe } from "../../lib/equipes";
import { absentsParCreneau } from "../../lib/absences-equipe";
import {
  periodesOccupeesPourEntreprise,
} from "./agendas-externes";
import { configurationGoogle } from "../agenda/google";
import { periodesOccupeesExterieures } from "./agendas-externes";
import { absencesEquipe, chantiers, creneauxChantier, devis, entreprises, envoisDevis, lignesDevis } from "../db/schema";
import { creneauxOccupes } from "../../lib/creneaux-chantier";
import { datesHorsFenetre, nombreDeDatesRecevable, partiSansDate, type RefusDate } from "../../lib/dates-envoi";
import { VALIDITE_LIEN_JOURS } from "../../lib/etat-envoi";
import type { Ctx } from "./context";
import {
  creneauxParChantier,
  encoreEnCoursDepuis,
  equipesParChantier,
} from "./occupation-chantiers";
import { enregistrerObjet, lireObjet } from "../storage";
import { signatureAuDoigtValable } from "../../lib/signature-au-doigt";
import { composerLeDevisSigne } from "./devis";
// Le seul écrivain de « où le chantier est posé » — partagé avec le planning.
import { ecrireLesCreneaux } from "./creneaux-poses";
import { deplanifierDansLaTransaction, DeplanificationImpossibleError } from "./chantiers";
import {
  compterOccupation,
  departPossible,
  dureeEnDemiJournees,
  fenetrePatron,
  fenetrePourDates,
  bandesVisibles,
  jourRetenable,
  DUREE_PAR_DEFAUT_DEMI_JOURNEES,
  versJourIso,
  creneauxDuChantier,
  creneauxSurLesJours,
  estUnBlocDAffilee,
  joursDuBloc,
  joursDuChantier,
  propositionRetenable,
  type ChantierPlanifie,
  type FenetreProposition,
  type JourIso,
  type Moment,
} from "@/lib/disponibilites";

// Envoi d'un devis au client et recueil de sa réponse — docs/AGENT.md §2.1
// à §2.2 ter.


/**
 * Jeton du lien public : 256 bits d'aléa cryptographique, encodés sans
 * caractère ambigu pour l'URL.
 *
 * Jamais dérivé d'un identifiant existant — sinon un seul lien reçu rendrait
 * les autres devinables.
 */
export function genererJeton(): string {
  return randomBytes(32).toString("base64url");
}

/** Empreinte du devis exact envoyé — ce que le client accepte réellement. */
export function empreinteDevis(contenu: string): string {
  return createHash("sha256").update(contenu, "utf8").digest("hex");
}

export type CanalCommunication = "sms" | "email";

/**
 * Jours déjà occupés par un chantier planifié, sur une fenêtre bornée.
 *
 * Ne renvoie que des dates. Volontairement : c'est cette liste qui est
 * transmise à la page publique.
 */
export async function joursOccupes(
  ctx: Ctx,
  debut: JourIso,
  fin: JourIso
): Promise<JourIso[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select({ jour: chantiers.datePlanifiee })
      .from(chantiers)
      .where(
        and(
          eq(chantiers.entrepriseId, ctx.entrepriseId),
          isNull(chantiers.deletedAt),
          gte(chantiers.datePlanifiee, debut),
          lte(chantiers.datePlanifiee, fin)
        )
      );
    return lignes.map((l) => l.jour).filter((j): j is string => j !== null);
  });
}

/**
 * Ce que les chantiers déjà posés occupent, à la demi-journée près, et de
 * combien d'équipes dispose l'entreprise.
 *
 * Une seule requête pour les trois chemins qui doivent dire la même chose :
 * l'écran d'envoi, la création de l'envoi, et la revérification de la réponse
 * du client. `exclureChantierId` évite qu'un chantier se refuse sa propre date
 * lors d'un renvoi.
 *
 * `tx` est passé de l'extérieur parce que deux de ces chemins n'ont pas de
 * session : la page du client pose son contexte par jeton (voir `lireParJeton`).
 */
export async function contrainteDuPlanning(
  tx: DbOrTx,
  entrepriseId: string,
  fenetre: FenetreProposition,
  exclureChantierId?: string,
  /**
   * Les rendez-vous de l'agenda extérieur, s'il y en a un.
   *
   * Passés de l'extérieur, jamais lus ici : cette fonction tourne DANS une
   * transaction, et un appel HTTP à Google en tiendrait une ouverte pendant
   * toute la durée d'un service qu'on ne maîtrise pas. L'appelant les lit
   * avant d'ouvrir la sienne.
   */
  periodesExterieures: readonly PeriodeOccupee[] = []
): Promise<{ occupation: Map<string, number>; nombreEquipes: number }> {
  const lignes = await tx
    .select({
      id: chantiers.id,
      jour: chantiers.datePlanifiee,
      moment: chantiers.creneauDebut,
      duree: chantiers.dureeDemiJournees,
    })
    .from(chantiers)
    .where(
      and(
        eq(chantiers.entrepriseId, entrepriseId),
        isNull(chantiers.deletedAt),
        // **La borne qui garde le planning.** C'est cette occupation-ci qui
        // revérifie la réponse du client : bornée sur la date de départ, elle
        // laissait passer un chantier commencé avant la fenêtre et encore en
        // cours dedans — donc deux chantiers le même jour, sans que rien ne
        // s'en aperçoive avant le terrain (`encoreEnCoursDepuis`).
        encoreEnCoursDepuis(fenetre.debut),
        lte(chantiers.datePlanifiee, fenetre.fin)
      )
    );

  // Les équipes cochées comptent dans la place prise : sans elles, un jour où
  // ses deux équipes travaillent déjà partirait chez un client (22 août 2026).
  const equipes = await equipesParChantier(tx, entrepriseId);
  const creneauxPoses = await creneauxParChantier(tx, entrepriseId);
  const planifies: ChantierPlanifie[] = lignes
    .filter((l) => l.jour !== null && l.id !== exclureChantierId)
    .map((l) => ({
      jour: l.jour as JourIso,
      moment: l.moment === "matin" || l.moment === "apres_midi" ? l.moment : null,
      dureeDemiJournees: l.duree,
      ...(equipes.get(l.id) ?? {}),
      creneaux: creneauxPoses.get(l.id) ?? null,
    }));

  const [entreprise] = await tx
    .select({
      nombreEquipes: entreprises.nombreEquipes,
      nombreSalaries: entreprises.nombreSalaries,
      patronSurLesChantiers: entreprises.patronSurLesChantiers,
    })
    .from(entreprises)
    .where(eq(entreprises.id, entrepriseId))
    .limit(1);

  const nombreEquipes = entreprise?.nombreEquipes ?? 1;

  // **Les salariés qui ne sont pas là, comptés comme des personnes prises.**
  //
  // *Le patron, le 14 août 2026 : « une équipe qui doit partir en déplacement
  // pour cinq jours ».* Une absence entre ici, dans la carte que les trois
  // chemins partagent déjà, et `placesPrises` dit ce qu'elle retire
  // (`src/lib/absences-equipe.ts`).
  //
  // Lues dans la même transaction que les chantiers : deux lectures séparées
  // pourraient tomber de part et d'autre d'une écriture, et la date proposée au
  // client ne serait alors plus celle que la revérification accepterait.
  const absences = await tx
    .select({
      equipeId: absencesEquipe.equipeId,
      premierJour: absencesEquipe.premierJour,
      dernierJour: absencesEquipe.dernierJour,
      // **Les demi-journées comptent ICI aussi, et c'est le chemin qui va
      // jusqu'au client** (8 septembre 2026). Les oublier laisserait une
      // absence d'un matin bloquer l'après-midi dans les dates proposées :
      // une demi-journée de travail perdue à chaque rendez-vous médical, et
      // invisible — personne ne voit une date qu'on n'a pas offerte.
      premierDemi: absencesEquipe.premierDemi,
      dernierDemi: absencesEquipe.dernierDemi,
    })
    .from(absencesEquipe)
    .where(
      and(
        eq(absencesEquipe.entrepriseId, entrepriseId),
        isNull(absencesEquipe.deletedAt),
        // Ce qui croise la fenêtre, et rien d'autre : une absence de l'an
        // dernier n'a rien à faire dans ce calcul.
        lte(absencesEquipe.premierJour, fenetre.fin),
        gte(absencesEquipe.dernierJour, fenetre.debut)
      )
    );

  // **Une seule carte d'occupation, jamais deux.** Les trois chemins qui
  // passent ici — l'écran d'envoi, la création de l'envoi, la revérification
  // de la réponse du client — voient donc exactement la même chose, agenda
  // extérieur et absences compris. Sans agenda relié ni absence notée, les deux
  // listes sont vides et la carte est exactement celle d'avant.
  //
  // **L'ordre compte.** Les absences d'abord, dans le compte lui-même : un
  // absent est une personne prise. L'agenda ensuite, qui pose
  // `Math.max(…, nombreEquipes)` parce qu'il ne sait pas qui part et bloque donc
  // tout le monde.
  return {
    occupation: fusionnerOccupationExterne(
      compterOccupation(
        planifies,
        effectifDe({
          nombreEquipes,
          nombreSalaries: entreprise?.nombreSalaries ?? 0,
          patronSurLesChantiers: entreprise?.patronSurLesChantiers ?? false,
        }),
        absentsParCreneau(absences)
      ),
      periodesExterieures,
      nombreEquipes
    ),
    nombreEquipes,
  };
}

export type CreationEnvoi = {
  chantierId: string;
  devisId: string;
  canal: CanalCommunication;
  /**
   * Aucune, une ou deux dates — la forme est tranchée par le patron à la
   * validation. Aucune depuis sa demande du 8 décembre 2026 : le devis part
   * sans date (`nombreDeDatesRecevable`).
   */
  datesProposees: JourIso[];
  /**
   * LES JOURS DE CHAQUE PROPOSITION, dans l'ordre de `datesProposees` — sa règle
   * du 17 septembre 2026 (« le 18 et le 22 »). Chaque liste compte les jours de
   * la durée, et commence par sa date proposée : le client répond toujours par
   * ce premier jour. Absente, chaque date vaut un bloc d'affilée, comme avant.
   */
  joursProposes?: JourIso[][];
  /**
   * Le client peut-il proposer une AUTRE date ? Sa demande du 17 août 2026.
   *
   * Absent : `true`, c'est-à-dire ce que faisait l'application depuis toujours.
   * Un défaut à `false` changerait sans un mot ce que le patron croit envoyer.
   */
  autreDateAutorisee?: boolean;
  contenuDevis: string;
  /**
   * Durée à réserver, en demi-journées. Absente : elle se déduit de la dictée,
   * et à défaut vaut une journée entière.
   */
  dureeDemiJournees?: number;
};

export class DatesProposeesInvalidesError extends Error {
  constructor(public readonly motifs: RefusDate[]) {
    super(`Dates proposées invalides : ${motifs.map((m) => `${m.date} (${m.motif})`).join(", ")}`);
    this.name = "DatesProposeesInvalidesError";
  }
}

/**
 * Crée l'envoi et son jeton.
 *
 * Les dates proposées sont validées ici, contre les mêmes règles que celles
 * appliquées à la contre-proposition du client : proposer un jour déjà occupé
 * relancerait précisément l'aller-retour que tout ce parcours supprime.
 */
export async function creerEnvoi(
  ctx: Ctx,
  creation: CreationEnvoi,
  maintenant: Date = new Date()
) {
  if (!nombreDeDatesRecevable(creation.datesProposees.length)) {
    throw new Error("Il faut proposer deux dates au plus.");
  }

  // **Deux fenêtres, et les confondre était le défaut.** Celle du patron va à
  // dix-huit mois — c'est elle qui dit si sa date est recevable, et c'est la
  // seule dont l'envoi ait besoin. Celle du client, plus étroite, ne se calcule
  // pas ici : elle se déduit à la LECTURE du lien, de la date d'envoi et des
  // dates retenues (`fenetrePourDates`, migration 0027). La poser ici aussi en
  // ferait une seconde vérité, qui dériverait le jour où l'une des deux
  // changerait.
  const horizon = fenetrePatron(maintenant);

  // **L'occupation se lit encore, mais pour MÉMORISER — plus pour refuser.**
  //
  // Depuis sa règle du 23 août 2026, un jour plein ne bloque plus l'envoi. Il
  // faut pourtant savoir, plus tard, s'il l'a forcé en connaissance de cause :
  // c'est ce que `dates_forcees` retient, et c'est la seule chose qui permette
  // de tenir ses deux règles à la fois (voir la migration 0059).
  const periodesExterieures = await periodesOccupeesExterieures(
    ctx,
    new Date(`${horizon.debut}T00:00:00Z`),
    new Date(`${horizon.fin}T23:59:59Z`)
  );

  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const { occupation, nombreEquipes } = await contrainteDuPlanning(
      tx,
      ctx.entrepriseId,
      horizon,
      creation.chantierId,
      periodesExterieures
    );
    // La durée que ce chantier réservera. Le patron a pu la corriger à l'écran ;
    // sinon elle se déduit de sa dictée, et à défaut vaut une journée.
    const [chantier] = await tx
      .select({ duree: chantiers.dureeDemiJournees, dureePrevue: chantiers.dureePrevue })
      .from(chantiers)
      .where(and(eq(chantiers.id, creation.chantierId), eq(chantiers.entrepriseId, ctx.entrepriseId)))
      .limit(1);
    // Le même ordre que `preparerEnvoi` : ce que l'écran envoie, sinon ce que
    // le chantier porte déjà (le premier envoi), sinon la dictée, sinon une
    // journée. Deux ordres différents finiraient par se contredire (§3).
    const duree =
      creation.dureeDemiJournees ??
      chantier?.duree ??
      dureeEnDemiJournees(chantier?.dureePrevue ?? null) ??
      DUREE_PAR_DEFAUT_DEMI_JOURNEES;

    // **Seule la FENÊTRE refuse encore ; le planning, lui, prévient.**
    //
    // *Sa règle du 23 août 2026 :* « si l'utilisateur juge qu'il peut rajouter
    // un chantier, il doit pouvoir le faire quand même ». Une date arrivée ici
    // a été choisie au calendrier, sous une phrase qui disait « ce jour est
    // complet » : la refuser une seconde fois, c'est lui reprendre la décision
    // qu'on vient de lui donner.
    //
    // Hors fenêtre reste un refus, et ce n'en est pas un de jugement : une date
    // passée ou à plus de dix-huit mois n'est pas un arbitrage d'artisan.
    // **La MÊME fonction que l'action, qui l'a déjà consultée avant de figer**
    // le devis (`src/lib/dates-envoi.ts`). Ce contrôle-ci reste : ce dépôt est
    // appelable ailleurs, et un envoi hors fenêtre poserait au client une date
    // qu'il ne peut pas retenir. Mais il ne décide plus seul, et il ne peut
    // plus surprendre un devis déjà parti.
    const motifs = datesHorsFenetre(creation.datesProposees, horizon);
    if (motifs.length > 0) throw new DatesProposeesInvalidesError(motifs);

    // **Les listes disent ce que dit la durée, ou elles ne passent pas.** Une
    // liste venue de l'écran qui compterait un jour de trop réserverait ce
    // jour chez le client sans que la durée le porte ; un jour de moins
    // laisserait une demi-journée sans place. Et son premier jour EST la date
    // proposée : c'est par elle que le client répond.
    const joursProposes = creation.joursProposes?.map((jours) => [...new Set(jours)].sort()) ?? null;
    if (joursProposes) {
      if (joursProposes.length !== creation.datesProposees.length) {
        throw new Error("Chaque date proposée doit porter ses jours de chantier.");
      }
      const attendus = joursDuChantier(duree);
      joursProposes.forEach((jours, i) => {
        if (jours.length !== attendus) {
          throw new Error(
            `Une proposition doit compter ${attendus} jour(s) de chantier ; celle du ${creation.datesProposees[i]} en porte ${jours.length}.`
          );
        }
        if (jours[0] !== creation.datesProposees[i]) {
          throw new Error("Le premier jour d'une proposition doit être sa date proposée.");
        }
        const horsFenetre = datesHorsFenetre(jours, horizon);
        if (horsFenetre.length > 0) throw new DatesProposeesInvalidesError(horsFenetre);
      });
    }

    // **Ce qu'il a forcé, retenu ici et nulle part ailleurs.** Calculé au
    // serveur, à l'instant de l'envoi : l'écran l'a prévenu (« ce jour est
    // complet »), et c'est cette photographie-là qui autorisera son client à
    // prendre la date. Une valeur venue du navigateur ferait de cette colonne
    // un moyen de forcer n'importe quel jour. Une liste de jours se juge
    // demi-journée par demi-journée ; une date seule, comme avant.
    const datesForcees = creation.datesProposees.filter((date, i) => {
      const jours = joursProposes?.[i];
      return jours
        ? !propositionRetenable(jours, duree, occupation, nombreEquipes, horizon)
        : !jourRetenable(date, duree, occupation, nombreEquipes, horizon);
    });

    const expireAt = new Date(maintenant.getTime() + VALIDITE_LIEN_JOURS * 86400_000);
    const [envoi] = await tx
      .insert(envoisDevis)
      .values({
        entrepriseId: ctx.entrepriseId,
        chantierId: creation.chantierId,
        devisId: creation.devisId,
        datesForcees,
        jeton: genererJeton(),
        expireAt,
        // **Posé explicitement, et pas laissé au `now()` de la base.** C'est
        // désormais l'ANCRE de la fenêtre montrée au client : la laisser
        // diverger de `maintenant` ferait calculer les bandes autour d'un autre
        // jour que celui où les dates ont été validées — et un envoi rejoué
        // dans le passé (une suite de tests, une reprise) verrait ses propres
        // dates tomber hors fenêtre.
        envoyeAt: maintenant,
        canal: creation.canal,
        datesProposees: creation.datesProposees,
        joursProposes,
        autreDateAutorisee: creation.autreDateAutorisee ?? true,
        empreinteDevis: empreinteDevis(creation.contenuDevis),
      })
      .returning();

    // Le chantier passe « en attente de réponse » : ni planifié, ni facturable.
    // La durée réservée est écrite maintenant : c'est elle qui servira à poser
    // le créneau quand le client aura choisi sa date, et elle doit être celle
    // sur laquelle les dates proposées ont été calculées — pas celle qu'une
    // dictée modifiée entre-temps donnerait.
    await tx
      .update(chantiers)
      .set({ devisEnvoyeAt: maintenant, dureeDemiJournees: duree, updatedAt: maintenant })
      .where(and(eq(chantiers.id, creation.chantierId), eq(chantiers.entrepriseId, ctx.entrepriseId)));

    return envoi;
  });
}

/**
 * Ce que la page publique reçoit — et rien de plus.
 *
 * Le devis, ses lignes, l'entreprise qui l'émet et le client concerné : autant
 * d'informations que ce client détient déjà, ou qui lui sont destinées. En
 * revanche, aucun autre chantier, aucun autre client, aucun historique de prix,
 * et des jours occupés réduits à des DATES.
 */
export type EnvoiPourClient = {
  id: string;
  jeton: string;
  devisId: string;
  chantierId: string;
  datesProposees: JourIso[];
  /** Les jours derrière chaque date, dans le même ordre ; `null` sur un envoi d'avant la migration 0095. */
  joursProposes: JourIso[][] | null;
  /** Le calendrier « une autre date » n'est offert que si le patron l'a permis. */
  autreDateAutorisee: boolean;
  /**
   * Jours indisponibles dans la fenêtre — **des dates, rien d'autre**.
   *
   * La durée de réservation a été ajoutée ici le 16 août 2026, puis retirée le
   * jour même : la batterie l'a refusée (*« la durée du chantier a fuité vers
   * la page du client »*), et elle avait raison — c'est une consigne du patron,
   * pas une préférence de style. La page du client dit donc « ne peuvent pas
   * accueillir votre chantier », sans jamais chiffrer (`src/lib/jours-barres.ts`).
   */
  joursOccupes: JourIso[];
  /**
   * COMBIEN DE JOURS LE CHANTIER PREND — des jours, jamais des demi-journées.
   *
   * La page le lisait sur les jours proposés. Un envoi parti SANS DATE (sa
   * demande du 8 décembre 2026) n'en porte aucun, et son client qui propose la
   * sienne doit pourtant en retenir autant que le chantier en prend, sans quoi
   * `enregistrerReponse` le refuse (`jours_incomplets`). Ce compte ne lui
   * apprend rien de plus que les jours qu'il aurait lus.
   */
  nombreDeJours: number;
  fenetre: { debut: JourIso; fin: JourIso };
  reponse: "acceptee" | "refusee" | "correction" | null;
  dateRetenue: JourIso | null;
  /**
   * Tous les jours qu'elle a retenus — pour l'écran de RETOUR, celui qu'elle
   * rouvre depuis son SMS. `dateRetenue` n'en porte qu'un, et sur un chantier
   * de quatre jours cela lui redisait un jour sur quatre.
   *
   * `null` sur une réponse d'avant la migration 0097 : l'écran retombe alors
   * sur la date, comme il l'a toujours fait.
   */
  joursRetenus: JourIso[] | null;
  /**
   * LES JOURS OÙ LE PATRON L'A POSÉ — son choix B du 7 octobre 2026.
   *
   * Présents : le lien n'offre plus de dates, il dit celles-ci et ne demande
   * que l'accord. `null` sinon, et la page reste celle d'avant. Des jours, et
   * jamais des demi-journées : le client n'apprend rien du planning de son
   * artisan (`test-creneaux-planning.ts`).
   */
  joursFixes: JourIso[] | null;
  /**
   * « Votre intervention » sur la page de son devis accepté : la question des
   * 14 jours que son artisan lui pose, ou ce qu'elle y a répondu (sa planche
   * du 8 décembre 2026, `interventionPourLeClient`). `null` sinon.
   */
  intervention: InterventionPourLeClient | null;
  expire: boolean;
  devis: {
    numeroCommercial: string;
    dateEmission: string;
    totalHt: string;
    totalTva: string;
    totalTtc: string;
    tauxTva: string;
    /** En sous-traitance, sans TVA (migration 0119) : ni ligne de TVA, ni 14 jours. */
    autoliquidation: boolean;
    /**
     * En franchise, la phrase qui tient lieu de TVA, au jour du devis
     * (« TVA non applicable, art. 293 B du CGI ») ; `null` hors franchise.
     */
    franchise: string | null;
    entrepriseNom: string;
    clientNom: string | null;
    /** Recopiée sur le devis à son établissement (migration 0038). */
    clientCivilite: CiviliteClient | null;
    adresseChantier: string | null;
    lignes: { libelle: string; quantite: string; prixUnitaire: string; montant: string }[];
    /**
     * Ce que le patron a écrit dans « Notes / conditions », figé avec le devis
     * envoyé ; `null` s'il n'a rien écrit. Le PDF l'imprimait seul : le client
     * acceptait depuis sa page sans l'avoir lu (sa planche du 3 novembre 2026).
     */
    note: string | null;
  };
};


/**
 * De quoi consulter l'agenda extérieur AVANT d'ouvrir la transaction du client.
 *
 * **Pourquoi un aller-retour de plus.** Les deux chemins publics — lire le lien,
 * enregistrer la réponse — dérivent l'entreprise du jeton, et cette dérivation
 * se fait forcément en base. Mais l'appel à Google ne doit pas se faire dans la
 * transaction qui suit : elle immobiliserait une connexion du pool pendant la
 * durée d'un service extérieur, et une lenteur de Google deviendrait une panne
 * d'Atlas.
 *
 * On paie donc une requête minuscule pour libérer la connexion pendant l'appel.
 *
 * **L'entreprise vient du jeton, jamais d'une donnée envoyée par le client** —
 * c'est la même règle qu'ailleurs sur ces chemins, et elle est ce qui empêche
 * quelqu'un de faire consulter l'agenda d'une autre entreprise en changeant un
 * paramètre.
 */
async function agendaDuJeton(jeton: string): Promise<PeriodeOccupee[]> {
  // **Sortir AVANT la requête quand il n'y a rien à consulter.**
  //
  // Sans cette ligne, chaque ouverture de lien client payait un aller-retour en
  // base pour finir par constater qu'aucun agenda n'est configuré. Sur une
  // installation qui n'en a pas — c'est-à-dire toutes, aujourd'hui — c'est une
  // transaction gratuite sur le chemin le plus public de l'application.
  //
  // Trouvé parce qu'une suite navigateur a expiré sur un serveur de
  // développement chargé : le coût était réel, pas théorique.
  if (!configurationGoogle()) return [];

  const repere = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.jeton_envoi', ${jeton}, true)`);
    const [e] = await tx
      .select({
        entrepriseId: envoisDevis.entrepriseId,
        envoyeAt: envoisDevis.envoyeAt,
        datesProposees: envoisDevis.datesProposees,
      })
      .from(envoisDevis)
      .where(eq(envoisDevis.jeton, jeton))
      .limit(1);
    return e ?? null;
  });
  if (!repere) return [];

  // La même fenêtre que celle du calcul qui suit — ancrée au jour de l'envoi,
  // pas à aujourd'hui. Interroger Google sur une autre fenêtre rendrait des
  // rendez-vous hors sujet, ou en oublierait.
  const fenetre = fenetrePourDates(repere.envoyeAt, repere.datesProposees);
  return periodesOccupeesPourEntreprise(
    repere.entrepriseId,
    new Date(`${fenetre.debut}T00:00:00Z`),
    new Date(`${fenetre.fin}T23:59:59Z`)
  );
}

/**
 * Lecture par jeton, pour la page publique.
 *
 * Contourne withEntreprise() — le client n'a pas de session, donc pas
 * d'entrepriseId. L'accès est borné par la politique RLS dédiée au jeton
 * (migration 0015) : sans jeton exact, aucune ligne. Aucune énumération
 * n'est possible.
 */
export async function lireParJeton(
  jeton: string,
  maintenant: Date = new Date()
): Promise<EnvoiPourClient | null> {
  if (!jeton) return null;

  const periodesExterieures = await agendaDuJeton(jeton);

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.jeton_envoi', ${jeton}, true)`);

    const [envoi] = await tx
      .select()
      .from(envoisDevis)
      .where(eq(envoisDevis.jeton, jeton))
      .limit(1);
    if (!envoi) return null;

    const expire = envoi.expireAt.getTime() <= maintenant.getTime();

    // **La fenêtre s'ancre au jour de l'ENVOI, jamais à aujourd'hui.**
    //
    // Recalculée depuis la date du jour, elle glissait sous les pieds du
    // client : un devis parti un lundi et ouvert trois semaines plus tard
    // n'offrait plus les mêmes jours. Le défaut ne se voyait pas tant qu'on ne
    // proposait qu'à quelques jours ; avec une date à six mois, elle serait
    // carrément sortie de la fenêtre — le client aurait lu « plus disponible »
    // pour un jour que personne n'avait pris.
    //
    // `envoyeAt` et `datesProposees` sont tous deux immuables : la fenêtre se
    // recalcule donc à l'identique à chaque ouverture, sans colonne de plus.
    // Réserve assumée : changer la règle des bandes déplacerait ce que voient
    // les liens déjà partis. C'est le prix d'une seule source de vérité, et il
    // est plus faible que celui de deux qui divergent (`CLAUDE.md` §3).
    const bandes = bandesVisibles(envoi.envoyeAt, envoi.datesProposees);
    const fenetre: FenetreProposition = {
      debut: bandes[0].debut,
      fin: bandes[bandes.length - 1].fin,
    };

    // Les jours occupés sont lus ici, dans le contexte de l'entreprise
    // propriétaire de l'envoi — jamais depuis une entrée du client.
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${envoi.entrepriseId}, true)`);
    const { occupation, nombreEquipes } = await contrainteDuPlanning(
      tx,
      envoi.entrepriseId,
      fenetre,
      envoi.chantierId,
      periodesExterieures
    );
    const [chantierRow] = await tx
      .select({ duree: chantiers.dureeDemiJournees, dureePrevue: chantiers.dureePrevue })
      .from(chantiers)
      .where(eq(chantiers.id, envoi.chantierId))
      .limit(1);
    const dureeReservee =
      chantierRow?.duree ??
      dureeEnDemiJournees(chantierRow?.dureePrevue ?? null) ??
      DUREE_PAR_DEFAUT_DEMI_JOURNEES;

    // Les jours où CE chantier ne tient pas — des dates, et rien d'autre.
    // Le client ne saura jamais qu'un 6 août refusé l'est parce que le matin est
    // pris, ni qu'un autre l'est parce que les deux équipes sont sorties : c'est
    // la consigne du patron, et c'est aussi ce qu'il apprendrait au téléphone.
    // **Seulement les jours des BANDES, jamais tout l'intervalle.**
    //
    // « Soit jeudi, soit à la Toussaint » fait courir la fenêtre sur six mois —
    // il le faut, pour que les deux dates restent retenables. Énumérer les
    // jours occupés de bout en bout aurait alors livré un semestre de carnet de
    // commandes à quelqu'un qui n'a rien signé. Le client voit donc les trois
    // prochains mois ET les trois semaines autour de la Toussaint ; le milieu
    // ne le regarde pas.
    const joursSansPlace: JourIso[] = [];
    for (const bande of bandes) {
      for (let d = 0; ; d++) {
        const jour = versJourIso(new Date(new Date(`${bande.debut}T12:00:00Z`).getTime() + d * 86_400_000));
        if (jour > bande.fin) break;
        if (!jourRetenable(jour, dureeReservee, occupation, nombreEquipes, fenetre)) {
          joursSansPlace.push(jour);
        }
      }
    }

    const [d] = await tx.select().from(devis).where(eq(devis.id, envoi.devisId)).limit(1);
    if (!d) return null;

    const lignesDevisRows = await tx
      .select({
        libelle: lignesDevis.libelle,
        quantite: lignesDevis.quantite,
        prixUnitaire: lignesDevis.prixUnitaire,
        montant: lignesDevis.montant,
        ordre: lignesDevis.ordre,
      })
      .from(lignesDevis)
      .where(eq(lignesDevis.devisId, envoi.devisId))
      .orderBy(asc(lignesDevis.ordre));

    return {
      id: envoi.id,
      jeton: envoi.jeton,
      devisId: envoi.devisId,
      chantierId: envoi.chantierId,
      datesProposees: envoi.datesProposees,
      joursProposes: envoi.joursProposes ?? null,
      autreDateAutorisee: envoi.autreDateAutorisee,
      joursOccupes: joursSansPlace,
      nombreDeJours: joursDuChantier(dureeReservee),
      fenetre,
      reponse: envoi.reponse,
      dateRetenue: envoi.dateRetenue,
      /**
       * Les jours qu'elle a retenus, pour l'écran de RETOUR — celui qu'elle
       * rouvre depuis son SMS le lendemain. Sur un chantier de quatre jours,
       * `dateRetenue` seule lui redirait un jour sur quatre.
       *
       * `null` sur une réponse d'avant la migration 0097 : l'écran retombe
       * alors sur la date, comme il l'a toujours fait.
       */
      joursRetenus: envoi.joursRetenus ?? null,
      joursFixes: await joursFixesDeLEnvoi(tx, envoi),
      // **Lue au planning à chaque ouverture**, comme les jours fixés : un
      // chantier déplacé montre son nouveau jour, et retiré, plus rien.
      intervention:
        envoi.reponse === "acceptee"
          ? interventionPourLeClient(
              { ...envoi, sousTraitance: d.autoliquidation },
              (await joursOuLeChantierEstPose(tx, envoi.chantierId))[0] ?? null,
              jourIso(maintenant)
            )
          : null,
      expire,
      devis: {
        numeroCommercial: d.numeroCommercial,
        dateEmission: d.dateEmission,
        totalHt: d.totalHt,
        totalTva: d.totalTva,
        totalTtc: d.totalTtc,
        tauxTva: d.tauxTva,
        autoliquidation: d.autoliquidation,
        franchise:
          !d.autoliquidation && sousFranchise(d.entrepriseRegimeTva, d.tauxTva)
            ? ligneDeTvaFranchise(d.dateEmission)
            : null,
        // « … EI » pour un entrepreneur individuel (R526-27), comme sur le PDF.
        entrepriseNom: nomAvecForme(d.entrepriseNom, d.entrepriseFormeJuridique),
        clientNom: d.clientNom,
        clientCivilite: d.clientCivilite,
        adresseChantier: d.adresseChantier,
        lignes: lignesDevisRows.map(({ libelle, quantite, prixUnitaire, montant }) => ({
          libelle,
          quantite,
          prixUnitaire,
          montant,
        })),
        note: d.conditionsPaiement?.trim() || null,
      },
    };
  });
}

/**
 * Le PDF du devis, servi au client par son jeton — sans compte.
 *
 * **Pourquoi cette fonction existe.** Le patron a demandé que sa page ne montre
 * que les trois totaux, « de toute façon le client aura le détail dans le PDF
 * joint au mail ». Or rien n'est joint : le partage n'envoie que du texte, et un
 * `mailto:` ne peut porter aucune pièce. Le client ne reçoit qu'un **lien**.
 *
 * Sans ce chemin, retirer le détail de la page l'aurait laissé accepter un
 * total sans pouvoir consulter ce qu'il paie nulle part — alors que son accord
 * porte sur le contenu exact, et qu'un devis de travaux doit détailler chaque
 * prestation (arrêté du 2 mars 1990).
 *
 * **Mêmes garanties que la page** : le jeton pose le contexte RLS, un lien
 * expiré ne rend rien, et seul le PDF **archivé à l'envoi** est servi — jamais
 * une reconstruction, qui pourrait ne plus être la pièce acceptée.
 */
/**
 * LA CLÉ DU DEVIS SIGNÉ de cet envoi, composé une fois puis gardé — sa planche
 * du 17 novembre 2026.
 *
 * `null` quand rien n'est signé : un envoi sans réponse, un refus, un accord
 * papier ou d'avant la migration 0182. Le PDF de l'envoi sert alors, tel quel.
 *
 * **Composé à la première demande, jamais deux fois** : l'action qui reçoit
 * l'accord l'appelle aussitôt, et le lien du client comme l'écran du patron
 * rattrapent un accord dont la composition aurait échoué. L'écriture ne vise
 * que `pdf_signe_cle IS NULL` : deux ouvertures simultanées ne remplacent pas
 * l'exemplaire déjà rangé.
 *
 * Le contexte de l'entreprise doit être posé par l'appelant (`devis` n'a pas
 * de politique par jeton).
 */
export async function cleDuDevisSigne(
  tx: DbOrTx,
  envoi: Pick<
    typeof envoisDevis.$inferSelect,
    "id" | "entrepriseId" | "chantierId" | "devisId" | "reponse" | "responduAt" | "signaturePng" | "pdfSigneCle"
  >
): Promise<string | null> {
  if (envoi.reponse !== "acceptee" || !envoi.signaturePng || !envoi.responduAt) return null;
  if (envoi.pdfSigneCle) return envoi.pdfSigneCle;
  const png = Buffer.from(envoi.signaturePng.slice(envoi.signaturePng.indexOf(",") + 1), "base64");
  const octets = await composerLeDevisSigne(tx, envoi.entrepriseId, envoi.devisId, {
    png: new Uint8Array(png),
    jour: jourIso(envoi.responduAt),
  });
  if (!octets) return null;
  const objet = await enregistrerObjet(`chantiers/${envoi.chantierId}/devis`, Buffer.from(octets), ".pdf");
  const [ecrit] = await tx
    .update(envoisDevis)
    .set({ pdfSigneCle: objet.storageKey })
    .where(and(eq(envoisDevis.id, envoi.id), isNull(envoisDevis.pdfSigneCle)))
    .returning({ cle: envoisDevis.pdfSigneCle });
  if (ecrit?.cle) return ecrit.cle;
  // Une autre ouverture l'a rangé pendant ce temps : c'est le sien qui fait foi.
  const [deja] = await tx
    .select({ cle: envoisDevis.pdfSigneCle })
    .from(envoisDevis)
    .where(eq(envoisDevis.id, envoi.id))
    .limit(1);
  return deja?.cle ?? null;
}

/**
 * Le dernier accord signé en ligne d'un devis : celui dont l'exemplaire signé
 * fait foi. Une seule lecture pour le PDF et pour l'écran, sans quoi l'un
 * montrerait une signature que l'autre n'a pas.
 */
async function dernierAccordSigne(tx: DbOrTx, devisId: string) {
  const [envoi] = await tx
    .select()
    .from(envoisDevis)
    .where(and(eq(envoisDevis.devisId, devisId), eq(envoisDevis.reponse, "acceptee"), isNotNull(envoisDevis.signaturePng)))
    .orderBy(desc(envoisDevis.responduAt))
    .limit(1);
  return envoi ?? null;
}

/**
 * L'exemplaire signé d'un devis, pour l'écran du patron et le dossier du
 * client : celui du dernier accord signé, s'il y en a un. Sous
 * `withEntreprise` : la RLS ne laisse voir que ses envois.
 */
export async function cleSigneeDuDevis(tx: DbOrTx, devisId: string): Promise<string | null> {
  const envoi = await dernierAccordSigne(tx, devisId);
  return envoi ? cleDuDevisSigne(tx, envoi) : null;
}

/**
 * Le trait du client et le jour de son accord, pour le cadre de l'écran du
 * devis (sa capture du 7 décembre 2026) : le même accord que l'exemplaire
 * signé que « Aperçu du PDF » ouvre. `null` sans accord signé en ligne.
 */
export async function signatureDuDevis(ctx: Ctx, devisId: string): Promise<{ png: string; jour: string } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const envoi = await dernierAccordSigne(tx, devisId);
    if (!envoi?.signaturePng || !envoi.responduAt) return null;
    return { png: envoi.signaturePng, jour: jourIso(envoi.responduAt) };
  });
}

/**
 * Compose le devis signé juste après l'accord, depuis le lien du client. Rien
 * ne s'y joue de l'accord lui-même : s'il échoue, l'accord tient et le PDF se
 * compose à la prochaine ouverture (`cleDuDevisSigne`).
 */
export async function deposerLeDevisSigne(jeton: string): Promise<void> {
  if (!jeton) return;
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.jeton_envoi', ${jeton}, true)`);
    const [envoi] = await tx.select().from(envoisDevis).where(eq(envoisDevis.jeton, jeton)).limit(1);
    if (!envoi) return;
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${envoi.entrepriseId}, true)`);
    await cleDuDevisSigne(tx, envoi);
  });
}

export async function pdfDevisParJeton(
  jeton: string,
  maintenant: Date = new Date()
): Promise<{ octets: Buffer; nom: string } | null> {
  if (!jeton) return null;

  const cle = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.jeton_envoi', ${jeton}, true)`);
    const [envoi] = await tx
      .select()
      .from(envoisDevis)
      .where(eq(envoisDevis.jeton, jeton))
      .limit(1);
    if (!envoi) return null;
    if (envoi.expireAt.getTime() <= maintenant.getTime()) return null;

    // **Le contexte d'entreprise, déduit du jeton** — sans lui, la lecture de
    // `devis` ne rend rien sous le rôle applicatif : `envois_devis` porte une
    // politique par jeton, `devis` n'en porte pas.
    //
    // Le défaut, trouvé le 8 août 2026 : la PAGE du devis s'affichait (elle
    // pose ce contexte, plus bas dans `lireParJeton`) mais **le téléchargement
    // du PDF échouait en silence**, renvoyant le client vers « ce lien n'est
    // plus valable ». Or le PDF est ce que `docs/A-FAIRE.md` §5 lui promet :
    // « il voit son devis, télécharge le PDF s'il le veut ».
    //
    // Invisible partout : les suites navigateur tournent sous un rôle qui
    // traverse la RLS. Voir `scripts/test-facture-jeton-rls.ts`.
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${envoi.entrepriseId}, true)`);

    const [d] = await tx.select().from(devis).where(eq(devis.id, envoi.devisId)).limit(1);
    if (!d?.pdfStorageKey) return null;
    // **Signé, il télécharge l'exemplaire signé** : c'est celui qu'il vient de
    // voir à l'écran, encadré rempli.
    const signe = await cleDuDevisSigne(tx, envoi);
    return { storageKey: signe ?? d.pdfStorageKey, numero: d.numeroCommercial, signe: signe !== null };
  });

  if (!cle) return null;
  try {
    return { octets: await lireObjet(cle.storageKey), nom: `devis-${cle.numero}${cle.signe ? "-signe" : ""}.pdf` };
  } catch {
    // Le fichier a disparu du stockage : on le dit par un 404, sans reconstruire
    // un document qui ne serait plus celui que le client a reçu.
    return null;
  }
}

/**
 * La durée que le chantier réserve, en demi-journées : celle qu'il porte, sinon
 * celle de sa dictée, sinon une journée. Une seule lecture, pour l'acceptation
 * comme pour la correction : deux calculs finiraient par étaler différemment
 * le même jour.
 */
async function dureeDuChantier(
  tx: DbOrTx,
  envoi: { chantierId: string; entrepriseId: string }
): Promise<number> {
  await tx.execute(sql`SELECT set_config('app.entreprise_id', ${envoi.entrepriseId}, true)`);
  const [chantierRow] = await tx
    .select({ duree: chantiers.dureeDemiJournees, dureePrevue: chantiers.dureePrevue })
    .from(chantiers)
    .where(eq(chantiers.id, envoi.chantierId))
    .limit(1);
  return (
    chantierRow?.duree ??
    dureeEnDemiJournees(chantierRow?.dureePrevue ?? null) ??
    DUREE_PAR_DEFAUT_DEMI_JOURNEES
  );
}

/**
 * LES JOURS OÙ LE CHANTIER EST POSÉ, triés, sans les demi-journées.
 *
 * Lus au planning, jamais recopiés dans l'envoi : c'est ce que le patron voit,
 * et un chantier déplacé après coup montre sa nouvelle place. Le repli des
 * chantiers jamais morcelés est celui de partout (`creneauxOccupes`).
 */
export async function joursOuLeChantierEstPose(tx: DbOrTx, chantierId: string): Promise<JourIso[]> {
  const [pose] = await tx
    .select({
      jour: chantiers.datePlanifiee,
      moment: chantiers.creneauDebut,
      dureeDemiJournees: chantiers.dureeDemiJournees,
    })
    .from(chantiers)
    .where(and(eq(chantiers.id, chantierId), isNull(chantiers.deletedAt)))
    .limit(1);
  if (!pose?.jour) return [];
  const lignes = await tx
    .select({ jour: creneauxChantier.jour, demi: creneauxChantier.demi })
    .from(creneauxChantier)
    .where(eq(creneauxChantier.chantierId, chantierId));
  const occupes = creneauxOccupes(
    pose,
    lignes.map((l) => ({ jour: l.jour, moment: l.demi }) as { jour: JourIso; moment: Moment })
  );
  return [...new Set(occupes.map((c) => c.jour))].sort() as JourIso[];
}

/**
 * Les jours que le lien montre à la place des dates — `null` s'il en offre.
 *
 * **Un drapeau ET une place**, jamais l'un sans l'autre : retiré du planning
 * après coup, le chantier n'a plus de jours à montrer, et le lien redevient ce
 * qu'il était (ses dates proposées, revérifiées comme toujours). Lui montrer
 * une liste vide l'empêcherait de répondre du tout.
 */
async function joursFixesDeLEnvoi(
  tx: DbOrTx,
  envoi: { datesFixeesParArtisan: boolean; chantierId: string; entrepriseId: string }
): Promise<JourIso[] | null> {
  if (!envoi.datesFixeesParArtisan) return null;
  await tx.execute(sql`SELECT set_config('app.entreprise_id', ${envoi.entrepriseId}, true)`);
  const jours = await joursOuLeChantierEstPose(tx, envoi.chantierId);
  return jours.length > 0 ? jours : null;
}

export type ReponseClient = {
  /**
   * Ce que le client a décidé.
   *
   * `correction` est la troisième issue, celle qui manquait : il veut le même
   * devis, corrigé. Sans elle, un client qui repère une coquille touche
   * « Je ne donne pas suite », et le patron lit un refus.
   */
  decision: "accepte" | "refuse" | "correction";
  /**
   * Requise si accepte : l'une des dates proposées, ou une contre-proposition.
   * Sauf sur un envoi parti sans date (8 décembre 2026) : il se signe sans.
   * Facultative sur une correction : le souhait du client, gardé à part.
   */
  dateRetenue?: JourIso;
  /**
   * LES JOURS QU'ELLE A POSÉS, quand elle propose les siens — sa demande du
   * 20 septembre 2026.
   *
   * Absente : le comportement d'avant, inchangé — le chantier prend le bloc
   * d'affilée depuis `dateRetenue`. C'est ce que font encore les envois partis
   * avant, et les clients qui retiennent une date offerte.
   *
   * **Elle ne remplace pas `dateRetenue`** : le premier jour reste ce par quoi
   * tout le reste du produit désigne cette réponse (le planning, la
   * notification, l'écran de retour).
   */
  joursRetenus?: readonly JourIso[];
  precision?: string | null;
  demarrageAnticipe?: boolean;
  adresseIp?: string | null;
  agentUtilisateur?: string | null;
  /**
   * SA SIGNATURE AU DOIGT, exigée pour accepter — sa planche du 17 novembre
   * 2026. Le trait (PNG `data:`) et le nombre de points tracés, tels que le
   * formulaire les poste : rien n'est cru, `signatureAuDoigtValable` juge.
   * Ignorée sur un refus ou une correction, qui ne s'engagent à rien.
   */
  signature?: { png: unknown; points: unknown } | null;
};

export type ResultatReponse =
  | { succes: true; dateRetenue: JourIso | null; contreProposee: boolean }
  | {
      succes: false;
      motif:
        | "introuvable"
        | "expire"
        | "deja_repondu"
        | "date_indisponible"
        | "date_manquante"
        /**
         * Elle a retenu moins de jours que le chantier n'en prend — trois sur
         * quatre. Accepté tel quel, l'artisan n'aurait pas eu de quoi faire le
         * travail, et personne ne l'aurait su avant le chantier.
         */
        | "jours_incomplets"
        | "message_manquant"
        /** Le patron n'a pas autorisé d'autre date sur CET envoi (17 août 2026). */
        | "autre_date_refusee"
        /**
         * La date tombe dans ses 14 jours de rétractation et il n'a pas coché la
         * demande expresse (L221-25, son choix 3A du 3 octobre 2026).
         */
        | "demarrage_non_demande"
        /** Il accepte sans avoir signé au doigt (sa planche du 17 novembre 2026). */
        | "signature_manquante";
    };

/**
 * Enregistre la réponse du client.
 *
 * La disponibilité est REVÉRIFIÉE ici, jamais tenue pour acquise depuis
 * l'affichage : des heures peuvent séparer l'ouverture de la page du clic, et
 * deux clients pourraient viser le même jour. Sans cette revérification,
 * l'aller-retour supprimé reviendrait en pire — après coup, quand le patron
 * croit son planning fait.
 *
 * Si la date vient d'être prise, l'acceptation du devis n'est PAS perdue pour
 * autant côté produit : l'appelant doit redemander une date, le prix ne
 * dépendant pas du calendrier (docs/AGENT.md §2.2 bis).
 */
/** Le devis de cet envoi est-il en sous-traitance (migration 0119) ? */
export async function devisEnSousTraitance(tx: DbOrTx, devisId: string): Promise<boolean> {
  const [d] = await tx.select({ autoliquidation: devis.autoliquidation }).from(devis).where(eq(devis.id, devisId)).limit(1);
  return d?.autoliquidation ?? false;
}

export async function enregistrerReponse(
  jeton: string,
  reponse: ReponseClient,
  maintenant: Date = new Date()
): Promise<ResultatReponse> {
  if (!jeton) return { succes: false, motif: "introuvable" };

  // Lu avant la transaction, comme à la lecture du lien : c'est la
  // revérification qui fait foi, et elle doit voir le même agenda que l'écran
  // qui a montré les jours au client. Deux vues différentes rendraient
  // « indisponible » un jour affiché libre trente secondes plus tôt.
  const periodesExterieures = await agendaDuJeton(jeton);

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.jeton_envoi', ${jeton}, true)`);

    const [envoi] = await tx
      .select()
      .from(envoisDevis)
      .where(eq(envoisDevis.jeton, jeton))
      .limit(1);
    if (!envoi) return { succes: false, motif: "introuvable" as const };
    if (envoi.reponse !== null) return { succes: false, motif: "deja_repondu" as const };
    if (envoi.expireAt.getTime() <= maintenant.getTime()) {
      return { succes: false, motif: "expire" as const };
    }

    // Une correction demandée sans message ne dit rien au patron : il saurait
    // qu'il y a un problème sans savoir lequel, et devrait rappeler son client —
    // exactement l'aller-retour que ce parcours supprime. La base le refuse
    // aussi (contrainte 0020) ; ici on le dit avec des mots.
    const precision = reponse.precision?.trim() || null;
    if (reponse.decision === "correction" && !precision) {
      return { succes: false, motif: "message_manquant" as const };
    }

    /**
     * **ACCEPTER, C'EST SIGNER** — sa planche du 17 novembre 2026, approuvée
     * le 18. L'écran éteint « J'accepte ce devis » tant que le cadre est vide,
     * mais cette page est publique et son formulaire se rejoue : la règle vit
     * ici, une seule fois (`CLAUDE.md` §3). Sans elle, un accord sans trait
     * laisserait l'encadré du devis vide, et c'est ce qu'il a voulu finir.
     */
    const signaturePng =
      reponse.decision === "accepte" && signatureAuDoigtValable(reponse.signature?.png, reponse.signature?.points)
        ? reponse.signature!.png as string
        : null;
    if (reponse.decision === "accepte" && !signaturePng) {
      return { succes: false, motif: "signature_manquante" as const };
    }

    /**
     * **LE PATRON L'A POSÉ LUI-MÊME — son choix B du 7 octobre 2026.**
     *
     * Ce sont alors SES jours qui comptent, quoi que le formulaire poste : la
     * page est publique et se rejoue, et un jour posté d'ailleurs déplacerait
     * le chantier qu'il vient de placer. Une correction ou un refus ne portent
     * aucun souhait de date : elle n'en a choisi aucune.
     */
    const joursFixes = await joursFixesDeLEnvoi(tx, envoi);

    // **Lue AVANT la décision** : une correction porte aussi les jours que le
    // client a touchés (sa plainte du 27 septembre 2026), et ils se jugent par
    // les mêmes règles qu'à l'acceptation, écrites une seule fois ci-dessous.
    const date = joursFixes
      ? reponse.decision === "accepte"
        ? joursFixes[0]
        : undefined
      : reponse.dateRetenue;

    /**
     * **LES JOURS QU'ELLE A POSÉS — sa demande du 20 septembre 2026.**
     *
     * Sur un chantier de quatre jours, elle pose les quatre au calendrier, et
     * ils peuvent ne pas se suivre. Jusque-là elle envoyait UNE date que le
     * serveur étalait en bloc d'affilée derrière elle : le chantier tombait sur
     * des jours qu'elle n'avait jamais vus.
     *
     * `dateRetenue` reste le PREMIER de ses jours — c'est par lui que le
     * planning, la notification et l'écran de retour désignent cette réponse —
     * et ce lien est vérifié plutôt que supposé : deux vérités sur la même
     * réponse, et le planning dirait autre chose que l'écran qu'elle rouvre.
     */
    const joursDuClient =
      !joursFixes && reponse.joursRetenus && reponse.joursRetenus.length > 0
        ? [...new Set(reponse.joursRetenus)].sort()
        : null;
    if (joursDuClient && joursDuClient[0] !== date) {
      return { succes: false, motif: "date_manquante" as const };
    }

    const rangProposee = date ? envoi.datesProposees.indexOf(date) : -1;
    /**
     * `null`, et surtout PAS `[date]`, sur un envoi d'avant la migration 0095 :
     * une liste d'un seul jour ferait poser un chantier de deux jours sur un
     * seul (`creneauxSurLesJours` n'étale que sur les jours qu'on lui donne),
     * là où l'absence de liste doit rendre le bloc d'affilée d'autrefois.
     * C'est ce qu'a attrapé `test-envoi-jours-pas-colles-db`.
     */
    const joursProposesPourCeJour =
      rangProposee >= 0 ? (envoi.joursProposes?.[rangProposee] ?? null) : null;

    /**
     * **CE QUI FAIT D'UNE RÉPONSE UNE CONTRE-PROPOSITION : les JOURS, pas le
     * premier d'entre eux.**
     *
     * Le raccourci d'avant — « la date n'est pas dans celles proposées » — a
     * cessé d'être vrai le jour où elle a pu déplacer UN jour sur quatre : en
     * gardant le premier et en poussant le quatrième, elle envoyait une date
     * proposée avec des jours qui ne le sont pas. Sa liste aurait été jetée au
     * profit de celle du patron, sans que rien ne le dise.
     */
    const memesJoursQueProposes =
      joursDuClient !== null &&
      joursProposesPourCeJour !== null &&
      joursDuClient.length === joursProposesPourCeJour.length &&
      joursDuClient.every((j, i) => j === [...joursProposesPourCeJour].sort()[i]);
    const contreProposee =
      !joursFixes &&
      date !== undefined &&
      (rangProposee < 0 || (joursDuClient !== null && !memesJoursQueProposes));

    // **Le refus se fait ICI, pas seulement à l'écran** (17 août 2026). La page
    // du client est publique : elle s'ouvre sans compte, et son formulaire se
    // rejoue. Cacher le calendrier suffit à l'usage, jamais à la règle — un
    // envoi où le patron n'a pas autorisé d'autre date ne doit pas pouvoir en
    // recevoir une, quoi qu'on lui poste. C'est la règle du dépôt : jamais de
    // règle dupliquée entre l'affichage et la vérification (`CLAUDE.md` §3).
    if (contreProposee && !envoi.autreDateAutorisee) {
      return { succes: false, motif: "autre_date_refusee" as const };
    }

    // **La demande expresse BLOQUE, elle ne se contente plus d'être notée** —
    // son choix 3A du 3 octobre 2026. La case existait, et un client pouvait
    // accepter une date dans ses 14 jours sans la cocher : l'artisan ne pouvait
    // alors pas commencer sans s'exposer à une rétractation après travaux. La
    // même règle que celle qui montre la case (`dansDelaiRetractation`), au même
    // jour : celui de l'accord.
    //
    // **Sauf en sous-traitance** (migration 0119) : l'entreprise qui le
    // sous-traite achète dans son propre métier, elle n'a pas les 14 jours du
    // consommateur. Lui faire cocher une demande qui ne la concerne pas
    // bloquerait un accord valable.
    if (
      reponse.decision === "accepte" &&
      date &&
      dansDelaiRetractation(date, jourIso(maintenant)) &&
      !reponse.demarrageAnticipe &&
      !(await devisEnSousTraitance(tx, envoi.devisId))
    ) {
      return { succes: false, motif: "demarrage_non_demande" as const };
    }

    // Revérification côté serveur — la seule qui fasse foi.
    //
    // **Contre la fenêtre de l'ENVOI, pas celle d'aujourd'hui.** C'est le même
    // ancrage que la lecture du lien, et il n'est pas facultatif : validée
    // contre une fenêtre glissante de trois mois, une date à six mois se serait
    // fait refuser « date indisponible » — au client qui accepte la date que le
    // patron vient de lui proposer. Le devis se serait perdu là, sans que
    // personne comprenne pourquoi.
    // **Les jours qu'il a posés derrière la date choisie** — sa règle du
    // 17 septembre 2026. Une contre-proposition n'en a pas : elle vaut un bloc
    // d'affilée depuis le jour du client, comme toujours. Et un bloc d'affilée
    // posé à l'écran se juge et s'écrit comme avant, pour que `departPossible`
    // garde le droit de commencer l'après-midi quand le matin est pris.
    const joursChoisis = joursDuClient ?? joursProposesPourCeJour;

    if (reponse.decision !== "accepte") {
      /**
       * **SES JOURS, GARDÉS AVEC LA CORRECTION** — sa plainte du 27 septembre
       * 2026 : *« je ne vois pas les dates qu'il a proposées, donc je lui
       * repropose les mêmes »*. Ils partaient avec le formulaire, et cette
       * branche rendait la main avant de les lire. Un SOUHAIT, jamais une date
       * retenue : rien ne se pose au planning, et `date_retenue` reste vide
       * (migration 0109). Un refus n'en porte pas.
       */
      // La page est publique et son formulaire se rejoue : un souhait se garde
      // tel quel, mais jamais autre chose qu'une liste de jours.
      const joursSouhaites =
        reponse.decision === "correction" && date && /^\d{4}-\d{2}-\d{2}$/.test(date)
          ? (joursChoisis ?? joursDuBloc(date as JourIso, await dureeDuChantier(tx, envoi))).filter((j) =>
              /^\d{4}-\d{2}-\d{2}$/.test(j)
            )
          : null;
      await tx
        .update(envoisDevis)
        .set({
          reponse: reponse.decision === "correction" ? "correction" : "refusee",
          responduAt: maintenant,
          precisionClient: precision,
          joursSouhaites: joursSouhaites ? [...joursSouhaites] : null,
          adresseIp: reponse.adresseIp ?? null,
          agentUtilisateur: reponse.agentUtilisateur ?? null,
        })
        .where(eq(envoisDevis.jeton, jeton));
      return { succes: true as const, dateRetenue: null, contreProposee: false };
    }
    if (!date) {
      if (!partiSansDate(envoi.datesProposees)) return { succes: false, motif: "date_manquante" as const };
      /**
       * **PARTI SANS DATE, SIGNÉ SANS DATE — sa demande du 8 décembre 2026.**
       * L'accord s'écrit, et rien ne se pose au planning : le chantier y
       * attend son jour sous « Sans date », que le patron posera. Sur un envoi
       * qui proposait des dates, la ligne juste au-dessus refuse toujours, et
       * la base aussi (migration 0219).
       */
      await tx
        .update(envoisDevis)
        .set({
          reponse: "acceptee",
          responduAt: maintenant,
          dateRetenue: null,
          joursRetenus: null,
          dateContreProposee: false,
          precisionClient: precision,
          demarrageAnticipe: reponse.demarrageAnticipe ?? false,
          adresseIp: reponse.adresseIp ?? null,
          agentUtilisateur: reponse.agentUtilisateur ?? null,
          signaturePng,
        })
        .where(eq(envoisDevis.jeton, jeton));
      return { succes: true as const, dateRetenue: null, contreProposee: false };
    }

    /**
     * **SUR LES JOURS DU PATRON, ON N'ÉCRIT QUE L'ACCORD.** La place est déjà
     * prise au planning, demi-journées comprises : la revérifier se jugerait
     * contre lui-même, et réécrire les créneaux en bloc d'affilée défairait
     * le matin ou l'après-midi qu'il a choisi.
     */
    if (joursFixes) {
      await tx
        .update(envoisDevis)
        .set({
          reponse: "acceptee",
          responduAt: maintenant,
          dateRetenue: date,
          joursRetenus: joursFixes,
          dateContreProposee: false,
          precisionClient: precision,
          demarrageAnticipe: reponse.demarrageAnticipe ?? false,
          adresseIp: reponse.adresseIp ?? null,
          agentUtilisateur: reponse.agentUtilisateur ?? null,
          signaturePng,
        })
        .where(eq(envoisDevis.jeton, jeton));
      return { succes: true as const, dateRetenue: date, contreProposee: false };
    }

    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${envoi.entrepriseId}, true)`);
    const fenetre = fenetrePourDates(envoi.envoyeAt, [
      ...envoi.datesProposees,
      ...(envoi.joursProposes?.flat() ?? []),
    ]);
    const { occupation, nombreEquipes } = await contrainteDuPlanning(
      tx,
      envoi.entrepriseId,
      fenetre,
      envoi.chantierId,
      periodesExterieures
    );

    const duree = await dureeDuChantier(tx, envoi);

    // **Ce que le PATRON a proposé, le client peut le prendre.**
    //
    // Une date figurant dans l'envoi a été choisie par lui, au calendrier, sous
    // la phrase « ce jour est complet » (sa règle du 23 août 2026). La refuser
    // au client, c'est perdre le devis sur une décision que l'artisan a déjà
    // prise — et le client, lui, n'y comprendrait rien : il a reçu cette date.
    //
    // **La contre-proposition, elle, garde ses limites.** Quand le client ouvre
    // le calendrier et choisit un jour que le patron n'a PAS offert, personne
    // n'a jugé quoi que ce soit : c'est là que la place doit être vérifiée.
    // « Un client n'a pas à forcer une journée, ni même à savoir qu'on le
    // peut. »
    // **Seul un jour qu'il a FORCÉ échappe à la vérification.**
    //
    // « Proposée » ne suffisait pas, et ce contrôle-ci l'a montré : une date
    // proposée alors qu'elle était LIBRE, puis remplie entre-temps, serait
    // passée sans que personne n'ait rien décidé — c'est-à-dire le double
    // chantier du 22 août, dans sa version course.
    //
    // Ce qui autorise, c'est `dates_forcees` : la photographie prise à l'envoi
    // de ce qui était déjà plein ce jour-là. Elle distingue « il a choisi » de
    // « le planning a bougé depuis ».
    /**
     * **ELLE NE RETIENT PAS MOINS DE JOURS QUE LE CHANTIER N'EN PREND.**
     *
     * L'écran le refuse déjà — « Il manque 1 jour » —, mais cette page est
     * publique et son formulaire se rejoue : la règle vit ici, une seule fois
     * (`CLAUDE.md` §3). Sans elle, `creneauxSurLesJours` poserait trois
     * demi-journées là où le chantier en demande huit, et personne ne l'aurait
     * su avant le jour des travaux.
     */
    if (joursDuClient && joursDuClient.length !== joursDuChantier(duree)) {
      return { succes: false, motif: "jours_incomplets" as const };
    }

    const surDesJoursChoisis = joursChoisis !== null && !estUnBlocDAffilee(joursChoisis, duree);
    const forcee = envoi.datesForcees.includes(date);
    const tient = surDesJoursChoisis
      ? propositionRetenable(joursChoisis, duree, occupation, nombreEquipes, fenetre)
      : jourRetenable(date, duree, occupation, nombreEquipes, fenetre);
    if (!forcee && !tient) {
      return { succes: false, motif: "date_indisponible" as const };
    }

    // Le créneau est décidé ici, jamais par le client : il choisit un jour, le
    // planning choisit la demi-journée. C'est la consigne du patron — « mon
    // client ne doit pas être informé de la demi-journée ». Sur des jours
    // choisis un à un, chaque jour se prend entier, matin puis après-midi.
    const moment: Moment = departPossible(date, duree, occupation, nombreEquipes) ?? "matin";
    const creneaux = surDesJoursChoisis
      ? creneauxSurLesJours(joursChoisis, duree)
      : creneauxDuChantier({ jour: date as JourIso, moment }, duree);

    await tx
      .update(envoisDevis)
      .set({
        reponse: "acceptee",
        responduAt: maintenant,
        dateRetenue: date,
        /**
         * Les jours qu'elle a réellement retenus — les siens quand elle les a
         * posés, ceux du patron sinon. Écrits même dans le second cas : une
         * réponse qui se redit toute seule vaut mieux qu'une réponse qu'il faut
         * recroiser avec `jours_proposes` pour comprendre (migration 0097).
         */
        joursRetenus: joursChoisis ?? joursDuBloc(date as JourIso, duree),
        dateContreProposee: contreProposee,
        precisionClient: precision,
        demarrageAnticipe: reponse.demarrageAnticipe ?? false,
        adresseIp: reponse.adresseIp ?? null,
        agentUtilisateur: reponse.agentUtilisateur ?? null,
        signaturePng,
      })
      .where(eq(envoisDevis.jeton, jeton));

    // Le chantier est débloqué et planifié à la date retenue, sur le créneau
    // que le planning vient de lui trouver.
    //
    // **La DURÉE d'abord, la PLACE ensuite — et par la même porte que le
    // planning.** Jusqu'au 10 septembre 2026, cette ligne écrivait
    // `date_planifiee` sans toucher aux créneaux du chantier : celui qui en
    // portait déjà restait affiché à son ANCIENNE place, et la date que le
    // client venait de choisir n'apparaissait nulle part au planning. C'est
    // exactement la divergence que `ecrireLesCreneaux` existe pour rendre
    // impossible (`ARCHITECTURE.md` §322).
    await tx
      .update(chantiers)
      .set({ dureeDemiJournees: duree, updatedAt: maintenant })
      .where(
        and(eq(chantiers.id, envoi.chantierId), eq(chantiers.entrepriseId, envoi.entrepriseId))
      );
    // **Un bloc d'un seul tenant, et c'est juste ici** : le client accepte un
    // jour, pas un morcellement. Ce que le patron rendra ensuite depuis son
    // planning se réécrira par la même fonction.
    await ecrireLesCreneaux(tx, { entrepriseId: envoi.entrepriseId }, envoi.chantierId, creneaux);

    return { succes: true as const, dateRetenue: date, contreProposee };
  });
}

/**
 * SA RÉPONSE À LA QUESTION DES 14 JOURS — sa planche du 8 décembre 2026.
 *
 * Son artisan a posé le chantier dans son délai de rétractation et lui a
 * demandé son accord ; elle répond depuis la page de son devis :
 *
 * - **« Je confirme cette date »**, la case cochée : c'est sa demande expresse
 *   (L221-25). `demarrage_anticipe` passe à vrai, comme si elle l'avait cochée
 *   en acceptant, et son instant et sa preuve s'écrivent à part : ceux de
 *   l'acceptation ne changent pas ;
 * - **« Je préfère attendre »** : le chantier revient dans « Sans date », et
 *   son artisan lui proposera un jour après la fin de son délai.
 *
 * **Tout se revérifie ici**, jamais tenu pour acquis depuis l'affichage : des
 * heures séparent l'ouverture de sa page de l'appui, et son artisan a pu
 * déplacer le chantier, ou passer outre. Elle confirme le jour qu'elle a lu,
 * et seulement s'il est encore celui du planning.
 */
export type ReponseALAccord = {
  choix: "oui" | "attendre";
  /** Le jour que sa page lui montrait. */
  jour: string;
  adresseIp: string | null;
  agentUtilisateur: string | null;
};

export type ResultatAccordClient =
  | { succes: true }
  | { succes: false; motif: "introuvable" | "expire" | "plus_de_question" | "date_changee" };

export async function enregistrerLAccordDuClient(
  jeton: string,
  reponse: ReponseALAccord,
  maintenant: Date = new Date()
): Promise<ResultatAccordClient> {
  if (!jeton) return { succes: false, motif: "introuvable" };
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.jeton_envoi', ${jeton}, true)`);
    // **Verrouillé** : « Continuer sans son accord » peut partir au même
    // instant du téléphone de son artisan (`continuerSansAccordEnBase`).
    const [envoi] = await tx.select().from(envoisDevis).where(eq(envoisDevis.jeton, jeton)).limit(1).for("update");
    if (!envoi) return { succes: false as const, motif: "introuvable" as const };
    if (envoi.expireAt.getTime() <= maintenant.getTime()) return { succes: false as const, motif: "expire" as const };

    // Le planning et le devis se lisent dans le contexte de l'entreprise qui
    // possède cet envoi, jamais depuis une entrée du client.
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${envoi.entrepriseId}, true)`);
    const premierJour = (await joursOuLeChantierEstPose(tx, envoi.chantierId))[0] ?? null;
    const enAttente = accordAttendu(
      { ...envoi, sousTraitance: await devisEnSousTraitance(tx, envoi.devisId) },
      premierJour,
      jourIso(maintenant)
    );
    if (!enAttente) return { succes: false as const, motif: "plus_de_question" as const };
    if (premierJour !== reponse.jour) return { succes: false as const, motif: "date_changee" as const };

    const preuve = {
      accordReponse: reponse.choix,
      accordReponduAt: maintenant,
      accordAdresseIp: reponse.adresseIp,
      accordAgentUtilisateur: reponse.agentUtilisateur,
    };
    if (reponse.choix === "oui") {
      await tx
        .update(envoisDevis)
        .set({ ...preuve, demarrageAnticipe: true })
        .where(eq(envoisDevis.id, envoi.id));
      return { succes: true as const };
    }

    await tx.update(envoisDevis).set(preuve).where(eq(envoisDevis.id, envoi.id));
    try {
      await deplanifierDansLaTransaction(tx, { entrepriseId: envoi.entrepriseId }, envoi.chantierId);
    } catch (e) {
      // **Sa réponse ne se perd pas pour autant** : une facture déjà préparée
      // garde sa date (sa décision du 21 septembre 2026). La carte « Préfère
      // attendre » lui dit le reste, à lui de voir avec elle.
      if (!(e instanceof DeplanificationImpossibleError)) throw e;
    }
    return { succes: true as const };
  });
}

/** Envois sans réponse — la liste « en attente », du plus ancien au plus récent. */
export async function envoisEnAttente(ctx: Ctx) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    tx
      .select()
      .from(envoisDevis)
      .where(and(eq(envoisDevis.entrepriseId, ctx.entrepriseId), isNull(envoisDevis.reponse)))
      .orderBy(asc(envoisDevis.envoyeAt))
  );
}

/**
 * Réponses que le patron n'a pas encore vues — refus comme dates
 * contre-proposées. C'est la source de la notification « devis retourné ».
 */
export async function reponsesNonVues(ctx: Ctx) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    tx
      .select()
      .from(envoisDevis)
      .where(
        and(
          eq(envoisDevis.entrepriseId, ctx.entrepriseId),
          isNull(envoisDevis.vuParPatronAt),
          sql`${envoisDevis.reponse} IS NOT NULL`
        )
      )
      .orderBy(desc(envoisDevis.responduAt))
  );
}

/**
 * Un lien est-il RÉELLEMENT parti pour ce devis-là ?
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * **L'écran affirmait « parti chez votre client » sans jamais le vérifier.**
 *
 * Il lisait le statut du devis, et le statut se pose en deux temps :
 * `envoyerDevis` fige le document, `creerEnvoi` crée le lien. Entre les deux,
 * il existe un état où le devis est immuable et où le client n'a rien reçu.
 * L'écran y annonçait pourtant l'envoi — et sur une pièce comptable qui ne se
 * réécrit pas, une phrase fausse coûte le chantier.
 *
 * **Par DEVIS et non par chantier**, contrairement à `dernierEnvoi` : un devis
 * figé sans lien, suivi d'une version 2 réellement envoyée, laisse un envoi sur
 * le chantier. Interroger le chantier redirait donc « parti » sur la version
 * qui, elle, n'est jamais partie.
 * ═══════════════════════════════════════════════════════════════════════════
 */
export async function unLienExistePourLeDevis(ctx: Ctx, devisId: string): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [row] = await tx
      .select({ id: envoisDevis.id })
      .from(envoisDevis)
      .where(and(eq(envoisDevis.devisId, devisId), eq(envoisDevis.entrepriseId, ctx.entrepriseId)))
      .limit(1);
    return row !== undefined;
  });
}

/**
 * Le dernier envoi d'un chantier, ou `null` s'il n'en a jamais eu.
 *
 * Le dernier, et lui seul : un devis refusé puis corrigé et renvoyé laisse
 * plusieurs envois derrière lui. Les précédents racontent la négociation ; c'est
 * le dernier qui dit où en est le devis aujourd'hui.
 */
export async function dernierEnvoi(ctx: Ctx, chantierId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [row] = await tx
      .select()
      .from(envoisDevis)
      .where(
        and(eq(envoisDevis.chantierId, chantierId), eq(envoisDevis.entrepriseId, ctx.entrepriseId))
      )
      .orderBy(desc(envoisDevis.envoyeAt))
      .limit(1);
    return row ?? null;
  });
}

export type NotificationPatron = {
  envoiId: string;
  chantierId: string;
  chantierNom: string;
  reponse: "acceptee" | "refusee" | "correction";
  responduAt: Date | null;
  dateRetenue: string | null;
  dateContreProposee: boolean;
  /**
   * Ce que le client a écrit. Il était enregistré depuis le début et
   * **n'apparaissait sur aucun écran** : le patron voyait « le client n'a pas
   * donné suite » sans jamais lire pourquoi.
   */
  precisionClient: string | null;
  /** Les jours proposés avec une correction (migration 0109), ou `null`. */
  joursSouhaites: string[] | null;
  /** Le jour posé au planning : un devis signé sans date a pu le recevoir depuis. */
  datePlanifiee: string | null;
};

/**
 * Ce que le patron doit apprendre, avec de quoi le lui dire.
 *
 * `reponsesNonVues` ne renvoie que des envois : un identifiant de chantier ne
 * fait pas une notification lisible. On y joint le nom, parce qu'une alerte qui
 * oblige à ouvrir une fiche pour savoir de quoi elle parle ne sera pas lue.
 *
 * Deux nouvelles y passent : un refus — le devis est retourné, il peut être
 * repris — et une acceptation sur une date que le client a proposée lui-même.
 * La seconde n'est pas un problème, mais elle change l'agenda du patron sans
 * qu'il ait rien décidé : il doit le savoir.
 */
export async function notificationsPatron(ctx: Ctx): Promise<NotificationPatron[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const rows = await tx
      .select({
        envoiId: envoisDevis.id,
        chantierId: envoisDevis.chantierId,
        chantierNom: chantiers.nom,
        reponse: envoisDevis.reponse,
        responduAt: envoisDevis.responduAt,
        dateRetenue: envoisDevis.dateRetenue,
        dateContreProposee: envoisDevis.dateContreProposee,
        precisionClient: envoisDevis.precisionClient,
        joursSouhaites: envoisDevis.joursSouhaites,
        datePlanifiee: chantiers.datePlanifiee,
      })
      .from(envoisDevis)
      .innerJoin(chantiers, eq(envoisDevis.chantierId, chantiers.id))
      .where(
        and(
          eq(envoisDevis.entrepriseId, ctx.entrepriseId),
          isNull(envoisDevis.vuParPatronAt),
          isNull(chantiers.deletedAt),
          sql`${envoisDevis.reponse} IS NOT NULL`,
          // **TOUTE réponse d'un client remonte — sa demande du 7 septembre
          // 2026 :** *« il faut aussi rajouter une notification lorsqu'un client
          // accepte un devis, elle doit apparaître en haut dans les retours
          // client ! »*
          //
          // **Ce que cela renverse, et je l'écris parce que c'était une
          // décision délibérée :** une acceptation sur une date proposée était
          // TUE ici, au motif qu'elle « ne surprend personne » et noierait les
          // nouvelles qui appellent un geste. Le raisonnement tenait sur le
          // papier ; il oubliait que c'est la nouvelle qu'il ATTEND. Un
          // chantier gagné ne s'apprend pas en ouvrant une fiche.
          //
          // Le bruit qu'on craignait est borné par ailleurs : la carte
          // s'acquitte, et l'accueil n'en montre qu'une à la fois
          // (`VISIBLES_PAR_DEFAUT`).
        )
      )
      .orderBy(desc(envoisDevis.responduAt));

    return rows.map((r) => ({ ...r, reponse: r.reponse as "acceptee" | "refusee" | "correction" }));
  });
}

export type EnvoiCaduc = {
  envoiId: string;
  chantierId: string;
  chantierNom: string;
  envoyeAt: Date;
  expireAt: Date;
};

/**
 * Les devis dont le lien a expiré sans que le client dise quoi que ce soit.
 *
 * Ni oui, ni non : juste le temps qui a passé. Sans cette liste, le patron ne
 * l'apprend qu'en ouvrant la fiche du chantier — c'est-à-dire jamais, puisque
 * rien ne l'y ramène. Le devis dort, et le chantier avec lui.
 */
export async function envoisCaducs(
  ctx: Ctx,
  maintenant: Date = new Date()
): Promise<EnvoiCaduc[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    tx
      .select({
        envoiId: envoisDevis.id,
        chantierId: envoisDevis.chantierId,
        chantierNom: chantiers.nom,
        envoyeAt: envoisDevis.envoyeAt,
        expireAt: envoisDevis.expireAt,
      })
      .from(envoisDevis)
      .innerJoin(chantiers, eq(envoisDevis.chantierId, chantiers.id))
      .where(
        and(
          eq(envoisDevis.entrepriseId, ctx.entrepriseId),
          isNull(envoisDevis.reponse),
          isNull(envoisDevis.vuParPatronAt),
          isNull(chantiers.deletedAt),
          lte(envoisDevis.expireAt, maintenant)
        )
      )
      .orderBy(asc(envoisDevis.expireAt))
  );
}

/**
 * Marque l'issue d'un envoi comme connue du patron.
 *
 * Sert aux réponses du client comme aux liens expirés : dans les deux cas, ce
 * qu'on note est que le patron a pris connaissance de ce qu'est devenu son
 * devis. Le nom de la colonne (`vu_par_patron_at`) dit exactement cela.
 */
export async function marquerReponseVue(ctx: Ctx, envoiId: string, maintenant: Date = new Date()) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(envoisDevis)
      .set({ vuParPatronAt: maintenant })
      .where(and(eq(envoisDevis.id, envoiId), eq(envoisDevis.entrepriseId, ctx.entrepriseId)));
  });
}

/**
 * Le jour du jour, celui du patron : à l'heure de Paris (`jourIso`).
 *
 * **Le même jour que le refus de l'accord** (`enregistrerReponse`), et c'est
 * tout ce qui compte. En temps universel, la page du client comptait les 14
 * jours de rétractation avec un jour de retard entre minuit et 2 h : la case à
 * cocher ne s'affichait pas, et l'accord était refusé quand même. Trouvé par
 * la batterie commune du 5 octobre 2026, jouée à 1 h 30.
 */
export function aujourdHuiIso(maintenant: Date = new Date()): JourIso {
  return jourIso(maintenant) as JourIso;
}
