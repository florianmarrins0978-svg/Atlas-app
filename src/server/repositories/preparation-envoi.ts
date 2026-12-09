import { manquesDuDevis, rappelsDuDevis, type Manque } from "@/lib/mentions-manquantes";
import { jourIso } from "@/lib/jour";
import { conditionsDepuisEntreprise } from "@/lib/conditions-documents";
import { and, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { fusionnerOccupationExterne } from "../../lib/agenda-externe";
import { absentsParCreneau } from "../../lib/absences-equipe";
import { effectifDe, type Effectif } from "../../lib/equipes";
import { periodesOccupeesExterieures } from "./agendas-externes";
import { reconfirmerLeSiret } from "./entreprises";
import {
  creneauxParChantier,
  encoreEnCoursDepuis,
  equipesParChantier,
} from "./occupation-chantiers";
import { absencesEquipe, chantiers, clients, devis, entreprises, envoisDevis, lignesDevis } from "../db/schema";
import { devisEnvoyable } from "../../lib/devis-envoyable";
import type { Ctx } from "./context";
import {
  fenetreProposition,
  fenetrePatron,
  HORIZON_OCCUPATION_PATRON_JOURS,
  phraseJourComplet,
  type FenetreProposition,
  versJourIso,
  ajouterJours,
  compterOccupation,
  jourRetenable,
  dureeEnDemiJournees,
  DUREE_PAR_DEFAUT_DEMI_JOURNEES,
  type ChantierPlanifie,
  type JourIso,
} from "@/lib/disponibilites";
import type { CanalCommunication } from "./envois-devis";

// Ce que l'écran d'envoi doit savoir avant de poser au patron son unique
// question : « une date, ou deux ? » (docs/AGENT.md §2.2).
//
// Tout est calculé ici, côté serveur, pour que l'écran n'ait rien à décider.

/** Nombre de créneaux proposés au patron parmi lesquels il choisira. */
const CRENEAUX_SUGGERES = 6;

export type PreparationEnvoi = {
  /** Canal convenu avec le client. Sans lui, l'envoi est impossible. */
  canal: CanalCommunication | null;
  clientNom: string | null;
  /**
   * L'identifiant du client, pour que l'écran d'envoi puisse RÉPARER un envoi
   * bloqué au lieu de s'y arrêter.
   *
   * **Le 11 août 2026, cet écran était un cul-de-sac.** Faute de canal, il
   * affichait « Indiquez d'abord comment joindre ce client — sur sa fiche » et
   * grisait le bouton. Or l'écran « Informations » a quitté le tiroir de la
   * fiche le soir même, à la demande du patron : la fiche en question n'offrait
   * plus rien à indiquer. Un chantier né d'une dictée, dont le client reste
   * « non renseigné », ne pouvait donc plus jamais partir.
   *
   * Le dépôt avait déjà tranché ce point le 4 août, pour l'écran d'après :
   * *« si la coordonnée manque, elle se saisit sur place — il n'existe aucun
   * autre écran pour la renseigner, et renvoyer le patron sur la fiche du
   * client l'enverrait vers une porte qui n'existe pas »*
   * (`TransmettreAuClient.tsx`). La règle valait ici aussi ; elle y est.
   */
  clientId: string | null;
  /** Coordonnée qui servira à l'envoi, pour que le patron la vérifie d'un coup d'œil. */
  destinataire: string | null;
  /** Premiers jours libres, dans l'ordre — la liste où le patron pioche. */
  joursLibres: JourIso[];
  joursOccupes: JourIso[];
  fenetre: { debut: JourIso; fin: JourIso };
  /**
   * Jusqu'où LE PATRON peut aller chercher une date — dix-huit mois.
   *
   * Distinct de `fenetre`, qui est ce que le CLIENT verra. Les confondre
   * reviendrait soit à lui interdire de proposer l'automne prochain, soit à
   * livrer un an et demi de planning à quelqu'un qui n'a rien signé.
   */
  horizon: { debut: JourIso; fin: JourIso };
  /** Nombre d'équipes de l'entreprise — combien de chantiers tiennent le même jour. */
  nombreEquipes: number;
  /** Combien de salariés on coche sur les chantiers : `placesPrises` en a besoin. */
  nombreSalaries: number;
  /** Le patron se coche-t-il aussi (migration 0216) : `effectifDe` le compte. */
  patronSurLesChantiers: boolean;
  /**
   * Durée que ce chantier va réserver, en demi-journées. Elle commande les
   * jours proposables : une demi-journée tient là où une journée entière ne
   * tient plus. Le patron peut la corriger avant d'envoyer.
   */
  dureeDemiJournees: number;
  /** La durée a-t-elle été déduite de la dictée, ou faute de mieux ? */
  dureeDeduiteDeLaDictee: boolean;
  /**
   * Les jours que le client a proposés en demandant une correction, quand le
   * dernier envoi en porte ; `null` sinon. Sa plainte du 27 septembre 2026 :
   * sans eux, il renvoyait le devis corrigé avec les mêmes dates, sans avoir vu
   * les siennes. La feuille les pose d'office (planche
   * `appli/dates-du-client-au-renvoi.html`, proposition A).
   */
  joursDuClient: JourIso[] | null;
  /**
   * Les mentions obligatoires qui manquent, chacune avec l'écran où la poser
   * (son choix 1A du 3 octobre 2026, `manquesDuDevis`). Vide : rien ne manque.
   */
  manques: Manque[];
  /**
   * La décennale et le médiateur, rappelés sans bloquer l'envoi (sa règle du
   * 7 octobre 2026, `rappelsDuDevis`). Vide : rien à lui rappeler.
   */
  rappels: Manque[];
  /** Motif rendant l'envoi impossible, à afficher tel quel au patron. */
  blocage:
    | "canal_absent"
    | "coordonnee_absente"
    | "devis_absent"
    | "devis_vide"
    | "mentions_manquantes"
    | null;
};

/**
 * Rassemble tout ce qu'il faut pour l'écran d'envoi.
 *
 * Les jours libres sont calculés ici plutôt que dans l'écran : c'est la même
 * règle que celle appliquée à la création de l'envoi et à la réponse du client.
 * Trois calculs distincts finiraient par diverger.
 */
export async function preparerEnvoi(
  ctx: Ctx,
  chantierId: string,
  maintenant: Date = new Date(),
  /**
   * Durée imposée par le patron, s'il l'a corrigée à l'écran. Sinon elle se
   * déduit de la dictée, et à défaut vaut une journée.
   */
  dureeImposee?: number
): Promise<PreparationEnvoi> {
  // Avant de dire ce qui manque : le registre a peut-être confirmé depuis.
  await reconfirmerLeSiret(ctx);
  const fenetre = fenetreProposition(maintenant);

  // **Deux fenêtres, et les confondre ouvrirait le planning.** `fenetre` est
  // celle du client : elle borne ce qu'on lui montrera, et les jours suggérés.
  // `fenetreOccupationPatron` ne sert QU'À l'écran du patron, pour barrer ses
  // journées complètes sur douze mois — son chiffre, le 9 août 2026.
  const fenetreOccupationPatron: FenetreProposition = {
    debut: fenetre.debut,
    fin: versJourIso(ajouterJours(maintenant, HORIZON_OCCUPATION_PATRON_JOURS)),
  };

  // **L'agenda extérieur, s'il y en a un.** Lu AVANT d'ouvrir la transaction :
  // il part sur le réseau, et tenir une transaction PostgreSQL ouverte pendant
  // un appel HTTP immobilise une connexion du pool pour la durée d'un service
  // qu'on ne maîtrise pas.
  //
  // Rend une liste vide dans tous les cas ordinaires — pas d'identifiants
  // Google, rien de relié, raccordement coupé — et aussi quand Google tombe.
  // L'échec n'est pas avalé pour autant : il s'écrit et l'écran des réglages le
  // montre (`periodesOccupeesExterieures`).
  const periodesExterieures = await periodesOccupeesExterieures(
    ctx,
    new Date(`${fenetre.debut}T00:00:00Z`),
    new Date(`${fenetreOccupationPatron.fin}T23:59:59Z`)
  );

  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [chantier] = await tx
      .select()
      .from(chantiers)
      .where(and(eq(chantiers.id, chantierId), eq(chantiers.entrepriseId, ctx.entrepriseId)))
      .limit(1);

    const client = chantier?.clientId
      ? (
          await tx
            .select()
            .from(clients)
            .where(eq(clients.id, chantier.clientId))
            .limit(1)
        )[0]
      : null;

    const [devisRow] = await tx
      .select({ id: devis.id })
      .from(devis)
      .where(and(eq(devis.chantierId, chantierId), eq(devis.entrepriseId, ctx.entrepriseId)))
      .limit(1);

    // Le DERNIER envoi, et lui seul : c'est lui que le patron est en train de
    // corriger. Une correction plus ancienne a déjà reçu sa réponse.
    const [envoiPrecedent] = await tx
      .select({ reponse: envoisDevis.reponse, joursSouhaites: envoisDevis.joursSouhaites })
      .from(envoisDevis)
      .where(and(eq(envoisDevis.chantierId, chantierId), eq(envoisDevis.entrepriseId, ctx.entrepriseId)))
      .orderBy(desc(envoisDevis.envoyeAt))
      .limit(1);
    const joursDuClient =
      envoiPrecedent?.reponse === "correction" && envoiPrecedent.joursSouhaites?.length
        ? (envoiPrecedent.joursSouhaites as JourIso[])
        : null;

    // **Compter les lignes, parce qu'un devis vide part sinon sans un mot.**
    //
    // Son défaut du 23 août 2026 : *« le devis part à zéro euro chez la
    // cliente, alors qu'il y a un arbre à tailler et un à démonter »*. Les
    // lignes du devis viennent des lignes de PRIX, jamais des prestations : deux
    // arbres décrits mais jamais chiffrés donnent un document authentiquement
    // vide, et sa cliente avait « J'accepte ce devis » sous ce vide.
    const [compte] = devisRow
      ? await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(lignesDevis)
          .where(eq(lignesDevis.devisId, devisRow.id))
      : [{ n: 0 }];

    // Les chantiers déjà posés, avec leur créneau et leur durée : c'est ce qui
    // permet de savoir qu'un 6 août pris le matin reste libre l'après-midi.
    // Le chantier courant est exclu — sa propre date ne doit pas se refuser
    // elle-même lors d'un renvoi.
    const occupesRows = await tx
      .select({
        id: chantiers.id,
        jour: chantiers.datePlanifiee,
        moment: chantiers.creneauDebut,
        duree: chantiers.dureeDemiJournees,
      })
      .from(chantiers)
      .where(
        and(
          eq(chantiers.entrepriseId, ctx.entrepriseId),
          isNull(chantiers.deletedAt),
          // Bornée sur la fenêtre LA PLUS LARGE des deux : une occupation
          // absente ne se voit pas — le jour s'affiche simplement libre, et le
          // patron le propose. C'est exactement le défaut qu'on répare.
          //
          // **Et pas sur la date de DÉPART.** Un chantier commencé avant la
          // fenêtre peut encore l'occuper ; borner sur son premier jour le
          // rendait invisible (`encoreEnCoursDepuis`).
          encoreEnCoursDepuis(fenetre.debut),
          lte(chantiers.datePlanifiee, fenetreOccupationPatron.fin)
        )
      );
    const equipesPosees = await equipesParChantier(tx, ctx.entrepriseId);
    // **Où chacun est POSÉ** — un chantier morcelé n'occupe plus son bloc.
    const creneauxPoses = await creneauxParChantier(tx, ctx.entrepriseId);
    const planifies: ChantierPlanifie[] = occupesRows
      .filter((r) => r.jour !== null && r.id !== chantierId)
      .map((r) => ({
        jour: r.jour as JourIso,
        moment: r.moment === "matin" || r.moment === "apres_midi" ? r.moment : null,
        dureeDemiJournees: r.duree,
        ...(equipesPosees.get(r.id) ?? {}),
        creneaux: creneauxPoses.get(r.id) ?? null,
      }));
    const [entreprise] = await tx
      .select({
        nombreEquipes: entreprises.nombreEquipes,
        nombreSalaries: entreprises.nombreSalaries,
        patronSurLesChantiers: entreprises.patronSurLesChantiers,
        // Ce que le devis portera en partant : il se recompose depuis
        // l'entreprise au moment de l'envoi (`getOuCreerDevisBrouillon`).
        nom: entreprises.nom,
        adresse: entreprises.adresse,
        siret: entreprises.siret,
        formeJuridique: entreprises.formeJuridique,
        capitalSocial: entreprises.capitalSocial,
        villeRcs: entreprises.villeRcs,
        mediateurNom: entreprises.mediateurNom,
        assureurDecennale: entreprises.assureurDecennale,
        regimeTva: entreprises.regimeTva,
        numeroTva: entreprises.numeroTva,
        telephone: entreprises.telephone,
        email: entreprises.email,
        adresseAssureurDecennale: entreprises.adresseAssureurDecennale,
        attestationDecennaleCle: entreprises.attestationDecennaleCle,
        attestationDecennaleLue: entreprises.attestationDecennaleLue,
        siretAConfirmer: entreprises.siretAConfirmer,
        // Ses conditions générales, pour savoir si elles citent la décennale.
        conditionsGenerales: entreprises.conditionsGenerales,
      })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    const nombreEquipes = entreprise?.nombreEquipes ?? 1;

    // **Une seule carte d'occupation, jamais deux.** Les rendez-vous de
    // l'agenda extérieur se fondent ICI, dans la même carte que les chantiers,
    // et tout ce qui suit — jours suggérés, jours barrés, revérification de la
    // réponse du client — la lit sans savoir d'où vient l'occupation.
    //
    // Un second calcul posé à côté finirait par diverger : c'est ce
    // dédoublement qui avait rangé un chantier dans deux onglets à la fois
    // (`ARCHITECTURE.md` §33). Sans agenda relié, la liste est vide et la carte
    // est exactement celle d'avant.
    //
    // **Les équipes absentes entrent ici aussi, et il le fallait.** Cet écran
    // construit sa propre carte : ne poser les absences que dans
    // `envois-devis.ts` aurait fait proposer au patron une date que la
    // revérification aurait ensuite refusée au client. Deux implémentations
    // d'une même règle finissent toujours par diverger (`CLAUDE.md` §3).
    const absences = await tx
      .select({
        equipeId: absencesEquipe.equipeId,
        premierJour: absencesEquipe.premierJour,
        dernierJour: absencesEquipe.dernierJour,
        // Sans ces deux-là, une absence d'un matin bloquerait la journée
        // entière dans la capacité — le défaut du 8 septembre 2026, corrigé
        // partout ou nulle part : ces trois chemins doivent compter pareil.
        premierDemi: absencesEquipe.premierDemi,
        dernierDemi: absencesEquipe.dernierDemi,
      })
      .from(absencesEquipe)
      .where(
        and(
          eq(absencesEquipe.entrepriseId, ctx.entrepriseId),
          isNull(absencesEquipe.deletedAt),
          lte(absencesEquipe.premierJour, fenetreOccupationPatron.fin),
          gte(absencesEquipe.dernierJour, fenetre.debut)
        )
      );

    const occupation = fusionnerOccupationExterne(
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
    );

    // La durée retenue, dans l'ordre : ce que le patron corrige à l'écran, sinon
    // **ce que le chantier porte déjà** — la durée choisie au premier envoi —,
    // sinon ce que sa dictée disait, sinon une journée. Jamais un chiffre
    // inventé sans le dire — `dureeDeduiteDeLaDictee` porte l'aveu jusqu'à l'écran.
    //
    // **Le deuxième maillon manquait — sa plainte du 15 septembre 2026 :** *« lors
    // du premier envoi j'ai sélectionné 8 jours et quand je le reprends pour le
    // renvoyer, il n'a pas gardé en mémoire les 8 jours »*. Le premier envoi
    // écrit bien la durée sur le chantier (`creerEnvoi`) ; la préparation du
    // renvoi, elle, repartait de la dictée, et retombait sur une journée.
    const deduite = dureeEnDemiJournees(chantier?.dureePrevue ?? null);
    const dureeDemiJournees =
      dureeImposee ?? chantier?.dureeDemiJournees ?? deduite ?? DUREE_PAR_DEFAUT_DEMI_JOURNEES;

    const canal = client?.canalCommunication ?? null;
    const destinataire = canal === "sms" ? client?.telephone ?? null : client?.email ?? null;

    // L'ordre des blocages suit celui que le patron doit corriger : à quoi bon
    // signaler une coordonnée manquante si le canal n'est pas encore choisi ?
    // **Le devis vide passe AVANT le canal**, et l'ordre n'est pas un détail :
    // à quoi bon lui faire choisir comment joindre sa cliente pour lui envoyer
    // un document qui n'énonce rien ? On corrige le contenu, puis l'adresse.
    // **Les mentions avant le canal**, par la même logique que le devis vide :
    // on corrige ce que le document dit, puis l'adresse où il part.
    const manques = entreprise
      ? manquesDuDevis(
          { ...entreprise, attestationDecennale: !!entreprise.attestationDecennaleCle },
          { nom: client?.nom, adresse: client?.adresse, adresseChantier: chantier?.adresseChantier },
          conditionsDepuisEntreprise(entreprise).conditionsGenerales,
          chantier?.autoliquidation ?? false
        )
      : [];
    const rappels = entreprise
      ? rappelsDuDevis(
          {
            ...entreprise,
            attestationDecennale: !!entreprise.attestationDecennaleCle,
            attestationLue: entreprise.attestationDecennaleLue,
          },
          conditionsDepuisEntreprise(entreprise).conditionsGenerales,
          jourIso(maintenant),
          chantier?.autoliquidation ?? false
        )
      : [];
    const blocage: PreparationEnvoi["blocage"] = !devisRow
      ? "devis_absent"
      : devisEnvoyable({ nombreLignes: compte?.n ?? 0 })
        ? "devis_vide"
        : manques.length > 0
          ? "mentions_manquantes"
          : !canal
          ? "canal_absent"
          : !destinataire
            ? "coordonnee_absente"
            : null;

    return {
      canal,
      clientNom: client?.nom ?? null,
      clientId: client?.id ?? null,
      destinataire,
      nombreEquipes,
      nombreSalaries: entreprise?.nombreSalaries ?? 0,
      patronSurLesChantiers: entreprise?.patronSurLesChantiers ?? false,
      horizon: fenetrePatron(maintenant),
      joursLibres: premiersJoursLibres(
        maintenant,
        { occupation, nombreEquipes, dureeDemiJournees },
        CRENEAUX_SUGGERES
      ),
      // Les jours où ce chantier ne tient pas, sur DOUZE MOIS — son chiffre du
      // 9 août 2026. Cette liste ne sert qu'à SON calendrier.
      //
      // **Elle ne part jamais chez le client**, et le commentaire qui prétendait
      // le contraire ici a été corrigé le même jour : la page du client reçoit
      // sa propre liste, recalculée sur sa fenêtre à lui au moment où il ouvre
      // le lien (`lireParJeton`, dans `envois-devis.ts`). Les deux ne se
      // rejoignent nulle part, et c'est ce qui permet d'élargir celle-ci sans
      // ouvrir le carnet de commandes (`docs/AGENT.md` §2.2 bis).
      joursOccupes: joursSansPlace(
        maintenant,
        { occupation, nombreEquipes, dureeDemiJournees },
        fenetreOccupationPatron
      ),
      fenetre,
      dureeDemiJournees,
      joursDuClient,
      dureeDeduiteDeLaDictee: dureeImposee === undefined && chantier?.dureeDemiJournees == null && deduite !== null,
      manques,
      rappels,
      blocage,
    };
  });
}

/** Ce qu'il faut savoir pour dire si un jour peut accueillir ce chantier. */
export type ContrainteOccupation = {
  occupation: ReadonlyMap<string, number>;
  nombreEquipes: number;
  dureeDemiJournees: number;
};

/**
 * Les jours de la fenêtre qui ne peuvent PAS accueillir ce chantier.
 *
 * Remplace l'ancienne liste « jours où un chantier est posé ». La nuance
 * compte : un 6 août dont seul le matin est pris n'est plus occupé pour une
 * demi-journée, et l'est encore pour deux jours pleins. La réponse dépend donc
 * du chantier qu'on cherche à caler, ce qui n'était pas le cas avant.
 */
export function joursSansPlace(
  maintenant: Date,
  contrainte: ContrainteOccupation,
  /**
   * Jusqu'où regarder. Par défaut la fenêtre du CLIENT — c'est l'usage
   * d'origine, et l'oublier livrerait douze mois de planning à un inconnu.
   * L'écran du patron passe la sienne, plus large (9 août 2026).
   */
  fenetre: FenetreProposition = fenetreProposition(maintenant)
): JourIso[] {
  const sansPlace: JourIso[] = [];
  for (let decalage = 0; ; decalage++) {
    const jour = versJourIso(ajouterJours(maintenant, decalage));
    if (jour > fenetre.fin) break;
    if (jour < fenetre.debut) continue;
    if (
      !jourRetenable(jour, contrainte.dureeDemiJournees, contrainte.occupation, contrainte.nombreEquipes, fenetre)
    ) {
      sansPlace.push(jour);
    }
  }
  return sansPlace;
}

/**
 * Les N premiers jours réellement libres à partir de la fenêtre.
 *
 * Les samedis et dimanches sont écartés : proposer d'intervenir un dimanche
 * chez un particulier n'est presque jamais ce que veut l'artisan, et il peut
 * toujours saisir la date lui-même s'il le souhaite.
 */
export function premiersJoursLibres(
  maintenant: Date,
  contrainte: ContrainteOccupation,
  combien: number
): JourIso[] {
  const fenetre = fenetreProposition(maintenant);
  const libres: JourIso[] = [];

  for (let decalage = 0; libres.length < combien; decalage++) {
    const jour = versJourIso(ajouterJours(maintenant, decalage));
    if (jour < fenetre.debut) continue;
    if (jour > fenetre.fin) break;
    if (!jourRetenable(jour, contrainte.dureeDemiJournees, contrainte.occupation, contrainte.nombreEquipes, fenetre)) {
      continue;
    }
    // Le week-end est écarté ICI seulement, et pas de `jourRetenable` : on ne
    // le *suggère* jamais, mais un client qui demande expressément un samedi
    // doit pouvoir l'obtenir. Le confondre avec un jour occupé lui refuserait
    // une date que le patron accepterait volontiers.
    const jourSemaine = new Date(`${jour}T12:00:00Z`).getUTCDay();
    if (jourSemaine === 0 || jourSemaine === 6) continue;

    libres.push(jour);
  }
  return libres;
}

// ---------------------------------------------------------------------------
// Une date que le patron choisit lui-même
// ---------------------------------------------------------------------------
//
// **Le manque, dans ses mots, le 8 août 2026 :** *« la proposition des dates au
// client, on a une visibilité que sur une semaine. Comment je fais si je dois
// lui proposer une date dans six mois ? »*
//
// Les six jours suggérés restent le cas ordinaire — un appui, et c'est parti.
// Ce qui manquait, c'est la sortie de secours : une date qu'il choisit
// lui-même, jusqu'à dix-huit mois. Elle doit répondre **tout de suite**, et
// dire pourquoi quand elle refuse : un jour grisé sans explication renvoie au
// téléphone, ce que ce parcours existe pour supprimer.

export type VerdictJour = {
  jour: JourIso;
  retenable: boolean;
  /** Pourquoi ce jour ne peut pas être proposé — en français, pour l'écran. */
  raison: string | null;
  /**
   * Le jour libre le plus proche, quand celui demandé ne l'est pas.
   *
   * Refuser sans rien proposer laisse le patron chercher à l'aveugle dans un
   * calendrier de dix-huit mois. Cherché des deux côtés, au plus près.
   */
  alternative: JourIso | null;
};

/**
 * Ce jour-là peut-il accueillir ce chantier ?
 *
 * Réutilise `preparerEnvoi` : la même occupation, la même durée, les mêmes
 * règles. Une seconde lecture du planning finirait par diverger de celle qui
 * décide vraiment (`CLAUDE.md` §3) — et le patron proposerait une date que
 * l'envoi refuserait ensuite.
 */
export async function verifierJourPropose(
  ctx: Ctx,
  chantierId: string,
  jour: JourIso,
  dureeImposee?: number,
  maintenant: Date = new Date()
): Promise<VerdictJour> {
  const horizon = fenetrePatron(maintenant);
  const preparation = await preparerEnvoi(ctx, chantierId, maintenant, dureeImposee);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour)) {
    return { jour, retenable: false, raison: "Cette date n'est pas lisible.", alternative: null };
  }
  if (jour < horizon.debut) {
    // Le passé, et lui seul, reste un refus : son client lira ce devis demain
    // au plus tôt. Le calendrier grise déjà ces cases — ce contrôle-ci est là
    // pour ce qui se poste sans passer par lui.
    return { jour, retenable: false, raison: "Ce jour est déjà passé.", alternative: null };
  }
  if (jour > horizon.fin) {
    return {
      jour,
      retenable: false,
      raison: "Au-delà de dix-huit mois, on ne sait plus ce qu'on promet.",
      alternative: null,
    };
  }

  // L'occupation est relue sur l'horizon entier : celle de `preparerEnvoi` ne
  // porte que sur trois mois, et un jour à six mois y serait vu libre à tort —
  // faute de savoir ce qui s'y trouve, pas parce qu'il l'est.
  const contrainte = await contrainteSurHorizon(ctx, chantierId, horizon, effectifDe(preparation));

  // ═══════════════════════════════════════════════════════════════════════
  // **UN JOUR TRÈS PROCHE SE PRÉVIENT, IL NE SE REFUSE PLUS.**
  //
  // *Sa règle du 31 août 2026 :* « si l'utilisateur veut choisir le
  // 1ᵉʳ septembre il doit pouvoir ! » Le calendrier lui montrait le lendemain,
  // la case s'ouvrait sous son doigt, et le verdict la reprenait : « ce jour
  // est trop proche ». Un jour offert puis refusé se lit comme une panne.
  //
  // C'est mot pour mot l'arbitrage qu'il avait rendu le 23 août pour les
  // journées pleines, et il vaut ici pour la même raison : lui seul sait qu'il
  // a une remorque libre demain matin, ou que ce client-là décroche tout de
  // suite.
  //
  // **Ce que cela ne rouvre PAS :** l'application ne SUGGÈRE toujours rien en
  // deçà de deux jours (`premiersJoursLibres` passe par `fenetreProposition`).
  // Ce qui change, c'est qu'il peut passer outre en le sachant — la remarque
  // est sous ses yeux.
  //
  // La remarque s'ajoute aux autres au lieu de les remplacer : un samedi
  // demain, ou une journée déjà pleine demain, doivent dire les deux choses.
  // ═══════════════════════════════════════════════════════════════════════
  const tresProche = jour < fenetreProposition(maintenant).debut;
  const remarqueProche = tresProche
    ? "C'est dans moins de deux jours, votre client aura peu de temps pour répondre."
    : null;

  const libre = (j: JourIso) => jourRetenable(j, preparation.dureeDemiJournees, contrainte, preparation.nombreEquipes, horizon);
  if (libre(jour)) {
    const weekEnd = [0, 6].includes(new Date(`${jour}T12:00:00Z`).getUTCDay());
    return {
      jour,
      retenable: true,
      // Pas un refus : il connaît ses clients. Mais le dire évite l'appui
      // distrait sur un samedi, qui ne se rattrape qu'en rappelant le client.
      raison:
        joindre(
          weekEnd ? "C'est un week-end, vous pouvez le proposer, mais vérifiez que c'est voulu." : null,
          remarqueProche
        ),
      alternative: null,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════
  // **UNE JOURNÉE PLEINE SE PRÉVIENT, ELLE NE SE REFUSE PLUS.**
  //
  // *Sa règle du 23 août 2026 :* « si l'utilisateur juge qu'il peut rajouter un
  // chantier, il doit pouvoir le faire quand même ; nous on a mis un message
  // disant que c'est complet ». C'est mot pour mot la décision qu'il avait
  // prise le 21 août pour le planning — *« il ne doit pas y avoir de limite
  // d'ajout de chantier par jour [...] nous, on prévient juste »* —, et elle
  // vaut donc aussi ici. Lui seul sait qu'une taille de haie prend une heure.
  //
  // **Ce que cela ne rouvre PAS, et il faut le tenir :** le 22 août il a exigé
  // qu'un jour déjà pris ne soit *plus jamais* proposé de lui-même — *« c'est
  // une erreur gravissime »*. Les deux règles ne se contredisent pas, parce que
  // ce qui les sépare est la DÉLIBÉRATION : `premiersJoursLibres` ne suggère
  // toujours aucun jour plein, et l'écran écrit « complet » sous ses yeux. Ce
  // qui change, c'est qu'il peut passer outre en le sachant.
  //
  // L'alternative reste offerte : prévenir sans montrer la sortie, c'est le
  // laisser chercher à l'aveugle dans dix-huit mois de calendrier.
  // ═══════════════════════════════════════════════════════════════════════
  return {
    jour,
    retenable: true,
    raison: joindre(
      phraseJourComplet(preparation.dureeDemiJournees),
      remarqueProche
    ),
    alternative: jourLibreLePlusProche(jour, horizon, libre),
  };
}

/** Deux remarques valent mieux qu'une tronquée : elles se suivent, sans vide. */
function joindre(...remarques: (string | null)[]): string | null {
  const dites = remarques.filter((r): r is string => Boolean(r));
  return dites.length > 0 ? dites.join(" ") : null;
}

/** Le jour libre le plus proche, cherché des deux côtés en s'éloignant. */
function jourLibreLePlusProche(
  depuis: JourIso,
  horizon: FenetreProposition,
  libre: (j: JourIso) => boolean
): JourIso | null {
  const centre = new Date(`${depuis}T12:00:00Z`);
  for (let ecart = 1; ecart <= 60; ecart++) {
    for (const sens of [1, -1] as const) {
      const candidat = versJourIso(ajouterJours(centre, sens * ecart));
      if (candidat < horizon.debut || candidat > horizon.fin) continue;
      // **Le week-end n'est plus écarté d'office.** Sa règle du 23 août 2026 :
      // il y travaille en extra. Écarter le samedi ici lui faisait sauter deux
      // jours ouvrables pour rien quand le vendredi était plein — et lui
      // proposait le lundi alors que le samedi tenait.
      //
      // Ce n'est PAS le même choix que `premiersJoursLibres`, qui garde son
      // filtre : là, on lui suggère six jours sans qu'il ait rien demandé ;
      // ici, il cherche déjà une porte de sortie et la plus proche est la
      // bonne.
      if (libre(candidat)) return candidat;
    }
  }
  return null;
}

/** L'occupation du planning sur tout l'horizon du patron, chantier courant exclu. */
async function contrainteSurHorizon(
  ctx: Ctx,
  chantierId: string,
  horizon: FenetreProposition,
  /**
   * La capacité et les gens, pour compter exactement comme `preparerEnvoi`.
   * Sans eux, cette relecture sur dix-huit mois compterait autrement et
   * refuserait un jour que l'écran venait d'annoncer libre.
   */
  effectif: Effectif
): Promise<ReadonlyMap<string, number>> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const rows = await tx
      .select({
        id: chantiers.id,
        jour: chantiers.datePlanifiee,
        moment: chantiers.creneauDebut,
        duree: chantiers.dureeDemiJournees,
      })
      .from(chantiers)
      .where(
        and(
          eq(chantiers.entrepriseId, ctx.entrepriseId),
          isNull(chantiers.deletedAt),
          // Même règle que l'écran d'envoi, et surtout la même fonction :
          // c'est ici qu'on valide la date que le patron choisit au
          // calendrier. Deux bornes différentes lui feraient accepter un jour
          // que l'écran refuse, ou l'inverse.
          encoreEnCoursDepuis(horizon.debut),
          lte(chantiers.datePlanifiee, horizon.fin)
        )
      );
    const equipesPosees = await equipesParChantier(tx, ctx.entrepriseId);
    // **Où chacun est POSÉ** — un chantier morcelé n'occupe plus son bloc.
    const creneauxPoses = await creneauxParChantier(tx, ctx.entrepriseId);
    return compterOccupation(
      rows
        .filter((r) => r.jour !== null && r.id !== chantierId)
        .map((r) => ({
          jour: r.jour as JourIso,
          moment: r.moment === "matin" || r.moment === "apres_midi" ? r.moment : null,
          dureeDemiJournees: r.duree,
          ...(equipesPosees.get(r.id) ?? {}),
          creneaux: creneauxPoses.get(r.id) ?? null,
        })),
      effectif,
      // **Les absences n'entrent pas dans cette relecture, comme avant ce
      // lot** : ni elles ni l'agenda extérieur n'y ont jamais été lus. Écart
      // inscrit dans `TODO.md` (7 décembre 2026), hors du lot de la règle.
      new Map()
    );
  });
}
