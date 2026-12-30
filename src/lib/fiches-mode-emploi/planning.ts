/**
 * Mode d'emploi : Le planning, la fiche d'intervention, les équipes et la fiche de sécurité.
 *
 * Chaque fiche se prouve contre le code (`scripts/test-mode-emploi.ts`) : la
 * règle, la recherche et le pourquoi vivent dans `src/lib/mode-emploi.ts`.
 */
import type { FicheModeEmploi } from "../mode-emploi";

const PC = "src/app/planning/PlanningClient.tsx";
const CARTE = "src/app/planning/CarteDuJour.tsx";
const FEUILLE = "src/app/planning/FeuilleChantier.tsx";
const TIROIR = "src/app/planning/TiroirDuBas.tsx";
const AJOUT = "src/app/planning/AjoutAuJour.tsx";
const AJOUT_CLIENT = "src/app/planning/AjoutDunClient.tsx";
const RELANCES = "src/app/planning/RelancesDuDevis.tsx";
const ELEMENTS = "src/app/planning/ElementsDuPlanning.tsx";
const ABSENCE = "src/app/planning/PasLaCeJour.tsx";
const MOMENT = "src/app/planning/CasesDuMoment.tsx";
const BASCULE = "src/app/planning/BasculeDuMoment.tsx";
const PISTE = "src/app/planning/PisteAbsence.tsx";
const FS = "src/app/planning/FicheDeSecurite.tsx";
const FORM = "src/app/planning/fiche-de-securite/[chantierId]/FormulaireFicheDeSecurite.tsx";
const TRAVAUX = "src/app/planning/TravauxAFaire.tsx";

export const FICHES_PLANNING: FicheModeEmploi[] = [
  // --- Récritures -----------------------------------------------------------
  {
    id: "planning-deplacer",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le jour du chantier dans le calendrier",
    intitule: "Déplacer un chantier à un autre jour, ou seulement sa matinée ou son après-midi",
    motsCles: ["deplacer", "bouger", "changer", "reporter", "decaler", "jour", "date", "matin", "apres", "journee", "chantier", "planning"],
    geste:
      "Ouvrez le jour, appuyez sur « Déplacer » sous le chantier, puis touchez le nouveau jour dans le calendrier. " +
      "Une journée y part aussitôt ; une demi-journée demande « Matin » ou « Après-midi ».",
    reserve:
      "Seul ce que le chantier occupe ce jour-là part. " +
      "Un jour passé ne se déplace plus. « Annuler » arrête le geste.",
    source: CARTE,
    preuves: ['data-atlas="deplacer"', "Déplacer", "Touchez le jour au-dessus", "Quel moment ?", "Annuler"],
    ailleurs: [{ source: "src/lib/creneaux-chantier.ts", preuves: ["Ce chantier occupe déjà ce moment-là."] }],
  },
  {
    id: "planning-retirer",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le jour du chantier",
    intitule: "Enlever un chantier d'un jour du planning, sans le supprimer",
    motsCles: ["retirer", "enlever", "deplanifier", "annuler", "date", "jour", "planning", "oter", "chantier"],
    geste:
      "Ouvrez le jour, puis appuyez sur « Retirer » sous le chantier. " +
      "Il perd sa date et retourne dans la liste du bas, « sans date ».",
    reserve:
      "Refusé si sa facture est déjà préparée : le chantier garde sa date. Un jour passé ne se modifie plus.",
    source: CARTE,
    preuves: ['data-atlas="retirer"', "Retirer"],
    ailleurs: [
      { source: PC, preuves: ["deplanifierChantierAction"] },
      { source: "src/app/planning/actions.ts", preuves: ["Sa facture est déjà préparée : le chantier garde sa date."] },
    ],
  },
  {
    id: "planning-feuille",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le nom du chantier",
    intitule: "Donner la feuille de chantier à l'équipe, le devis sans les prix",
    motsCles: ["feuille", "equipe", "ouvrier", "papier", "prix", "sans", "pdf", "imprimer", "salarie", "route", "gars", "ouvriers"],
    geste:
      "Touchez le nom du chantier dans sa journée : « Ouvrir le devis sans les prix » est au bas de sa fiche d'intervention.",
    reserve: "Le bouton n'apparaît que si le chantier a un devis.",
    source: FEUILLE,
    preuves: ["pdf-sans-prix", "Ouvrir le devis sans les prix", "feuille?.avecDevis"],
  },
  // --- Le calendrier --------------------------------------------------------
  {
    id: "planning-mois",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, en haut de l'écran",
    intitule: "Changer de mois dans le calendrier",
    motsCles: ["mois", "suivant", "precedent", "prochain", "avancer", "reculer", "calendrier", "passer"],
    geste: "Appuyez sur les chevrons de part et d'autre du nom du mois, ou balayez le calendrier du doigt.",
    source: "src/components/atlas/MoisCharge.tsx",
    preuves: ['libelle="Mois précédent"', 'libelle="Mois suivant"', "pasDuGlissement"],
  },
  {
    id: "planning-ouvrir-jour",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas",
    intitule: "Voir ce qui est posé un jour donné, le matin et l'après-midi",
    motsCles: ["jour", "journee", "ouvrir", "voir", "vois", "pose", "calendrier", "matin", "apres", "occupe"],
    geste:
      "Touchez le jour dans le calendrier : sa carte s'ouvre dessous, avec le matin, l'après-midi et les chantiers posés. " +
      "Touchez-le à nouveau pour la fermer.",
    source: PC,
    preuves: ['data-atlas="carte-jour"', "onToucherJour={toucherLeJour}"],
    ailleurs: [{ source: "src/lib/planning-jour.ts", preuves: ['matin: "Matin"', 'apres_midi: "Après-midi"'] }],
  },
  {
    id: "planning-couleurs",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, le calendrier du mois",
    intitule: "Comprendre les couleurs des jours du calendrier",
    motsCles: ["couleur", "couleurs", "legende", "carre", "complet", "incomplet", "plein", "barre", "veut", "dire", "au-delà", "signifie"],
    // **Ce que chaque mot VEUT DIRE, pas seulement qu'il existe** (sa colère du
    // 29 septembre 2026). La fiche nommait les quatre états sans dire qu'ils
    // comparent les équipes prises au nombre d'équipes réglé : « au-delà »
    // restait une énigme, et l'on ne savait pas où le régler.
    geste:
      "Chaque jour porte deux barres, le matin en haut et l'après-midi en bas. « Rien » : aucun chantier. " +
      "« Incomplet » : il reste de la place. « Complet » : le nombre de chantiers par jour est atteint, ou tout le " +
      "monde est pris. « Au-delà » : plus de chantiers que d'équipes. Un salarié absent compte comme quelqu'un de pris.",
    reserve:
      "Le nombre d'équipes se règle dans Réglages, Équipe, « Combien de chantiers par jour ? » : avec 2, " +
      "« au-delà » commence au troisième chantier.",
    source: "src/components/atlas/MoisCharge.tsx",
    preuves: ['data-atlas="legende"', "MOT_ETAT[etat]"],
    ailleurs: [
      { source: "src/lib/planning-jour.ts", preuves: ['libre: "rien"', 'dispo: "incomplet"', 'plein: "complet"', 'dela: "au-delà"', 'return o.charge === 1 ? "plein" : "dela";', "placesPrises({ chantiers: pris.length"] },
      { source: "src/app/reglages/VosEquipes.tsx", preuves: ["Combien de chantiers par jour&nbsp;?"] },
    ],
    lieu: true,
  },
  {
    id: "planning-couleurs-changer",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, à côté de la légende du calendrier",
    intitule: "Changer les couleurs du planning, des jours fériés et de l'école",
    motsCles: ["changer", "couleur", "couleurs", "teinte", "personnaliser", "ferie", "ecole", "apprenti", "regler"],
    geste:
      "Touchez « Couleurs », à côté de la légende : choisissez une couleur pour chaque état, pour le férié, " +
      "et pour l'école de chaque apprenti. Chaque choix s'enregistre aussitôt.",
    reserve: "Réservé au patron : vos salariés voient vos couleurs.",
    source: "src/app/planning/CouleursDuPlanning.tsx",
    preuves: ['data-atlas="ouvrir-couleurs"', "Couleurs", 'aria-label="Couleurs du planning"', "école de ${a.nom}", "Enregistré au fur et à mesure."],
    ailleurs: [{ source: PC, preuves: ['role === "proprietaire" ? (', "<CouleursDuPlanning"] }],
  },
  {
    id: "planning-feries",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas",
    intitule: "Voir les jours fériés, et poser un chantier un jour férié",
    motsCles: ["ferie", "feries", "jour", "noel", "paques", "pentecote", "chome", "conge", "travailler"],
    geste:
      "Un jour férié porte « Férié » et son nom sur le jour touché, et sa couleur dans le calendrier. " +
      "Il se travaille : un chantier s'y pose comme un autre jour, et Cause le dit en le posant.",
    reserve:
      "Sa couleur se change dans « Couleurs ». Quand l'adresse de votre entreprise est en Alsace ou en Moselle, " +
      "ses deux jours fériés en plus sont comptés.",
    source: "src/components/atlas/PastilleFerie.tsx",
    preuves: ['data-atlas="pastille-ferie"', "Férié, {nom}"],
    ailleurs: [
      { source: PC, preuves: ["<PastilleFerie", "Le chantier y est bien posé."] },
      { source: "src/lib/jours-feries.ts", preuves: ["est férié", "sont fériés"] },
    ],
  },
  {
    id: "planning-ecole-apprenti",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas",
    intitule: "Voir les jours d'école d'un apprenti au planning",
    motsCles: ["ecole", "apprenti", "apprentissage", "alternance", "cfa", "cours", "absent", "salarie"],
    geste:
      "Un jour d'école, la case du calendrier prend la couleur de l'apprenti, et le jour touché porte son nom suivi de « à l'école ». " +
      "Au moment de cocher les salariés d'un chantier, son nom porte aussi « à l'école ».",
    reserve:
      "Ses jours d'école se règlent dans Réglages, Équipe, sur la ligne marquée « En apprentissage ». " +
      "Sa couleur se change dans « Couleurs ».",
    source: "src/components/atlas/PastilleEcole.tsx",
    preuves: ["{nom} à l&apos;école"],
    ailleurs: [
      { source: CARTE, preuves: ["<PastilleEcole", 'data-a-l-ecole="1"'] },
      { source: "src/app/reglages/VosSalaries.tsx", preuves: ["En apprentissage"] },
    ],
  },
  {
    id: "planning-goutte-hivernage",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, le calendrier du mois",
    intitule: "Que veut dire la goutte sur un jour du planning",
    motsCles: ["goutte", "eau", "hivernage", "hiverner", "arrosage", "symbole", "pictogramme", "logo"],
    geste: "La goutte marque un jour où un hivernage d'arrosage est posé : touchez le jour pour le voir.",
    reserve: "L'hivernage se prévoit depuis la fiche du client, avec « Le prévoir ».",
    source: PC,
    preuves: ['libelle="Un hivernage ce jour-là"'],
    ailleurs: [{ source: "src/app/clients/[id]/ArrosageDuClient.tsx", preuves: ["Le prévoir"] }],
  },
  {
    id: "planning-dates-du-mois",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, la barre dorée en bas de l'écran, sous « À envoyer »",
    intitule: "Envoyer au client les dates des passages de son contrat d'entretien",
    motsCles: ["contrat", "entretien", "passages", "passage", "dates", "mois", "envoyer", "prevenir", "client"],
    // Sa demande du 27 septembre 2026 : « tous les 20 du mois, j'envoie pour
    // le mois suivant ». Un contrat et un mois font un seul envoi.
    geste:
      "Le 20 du mois, les passages du mois suivant arrivent sans date dans la barre du bas : posez-les. " +
      "Dès que le dernier est posé, « À envoyer » montre ses dates : choisissez « Par SMS » ou « Par e-mail », " +
      "puis « Envoyer les dates » du mois.",
    reserve:
      "L'interrupteur « Votre client peut proposer une autre date » lui laisse changer un jour sur son lien. " +
      "Sans téléphone ni e-mail sur sa fiche, rien ne part. Envoyées, la ligne dit « Dates … envoyées le … ».",
    source: "src/app/planning/DatesDuMois.tsx",
    preuves: [
      'data-atlas="dates-a-envoyer"',
      'aria-label="Votre client peut proposer une autre date"',
      "Envoyer les dates ${mot}",
      "Ajoutez son téléphone ou son e-mail sur sa fiche.",
      "Dates {duMois(groupe.mois)} envoyées le {le}",
    ],
    ailleurs: [
      { source: TIROIR, preuves: ["<DatesAEnvoyer", "À envoyer"] },
      { source: "src/app/contrat/dates/[jeton]/ValiderLesDates.tsx", preuves: ["Une autre date&nbsp;?"] },
    ],
  },
  // --- Ajouter --------------------------------------------------------------
  {
    id: "planning-ajouter-un-client",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le jour",
    intitule: "Poser directement un client sur un jour, sans devis",
    motsCles: ["ajouter", "client", "nouveau", "poser", "rendez", "sans", "devis", "direct", "creer", "noter"],
    geste:
      "Ouvrez le jour et appuyez sur « Ajouter » : « Un client » est ouvert. Tapez son nom et touchez « Choisir » s'il est proposé, " +
      "ajoutez si besoin ses travaux sous « Travaux à faire », cochez « Matin », « Après-midi », ou les deux pour la journée, puis « Poser ».",
    reserve:
      "Un nom inconnu crée sa fiche : Cause demande alors téléphone, e-mail et adresse du chantier. " +
      "Les travaux écrits ici sont ceux de la fiche d'intervention. « Annuler » referme sans rien poser.",
    source: AJOUT_CLIENT,
    preuves: [
      'placeholder="Nom du client"',
      "Nouveau client, sa fiche sera créée.",
      '<TravauxAvantLaPose repere="client"',
      'repere="poser-le-client"',
      '"Poser"',
      '"Choisir"',
    ],
    ailleurs: [
      { source: AJOUT, preuves: ['data-atlas="voie-client"', "Un client"] },
      { source: MOMENT, preuves: ["quandDesMoities({ ...moities, [d]: !coche })"] },
    ],
  },
  {
    id: "planning-ajouter-autre-chose",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le jour",
    intitule: "Bloquer du temps pour autre chose qu'un chantier : banque, livraison, formation",
    motsCles: ["bloquer", "temps", "banque", "livraison", "formation", "rendez", "perso", "indisponible", "occupe", "autre"],
    // **L'adresse, le téléphone et les travaux sont arrivés sur cet onglet**
    // (décembre 2026) : la fiche ne disait que « ce que c'est ». Ils restent
    // facultatifs, seuls ce que c'est et la durée sont exigés.
    geste:
      "Ouvrez le jour, appuyez sur « Ajouter » puis sur l'onglet « Autre chose ». Écrivez ce que c'est, " +
      "sous « Durée du chantier » cochez « Matin », « Après-midi », ou les deux, puis « Poser ». " +
      "L'adresse, le téléphone et les « Travaux à faire » sont facultatifs.",
    reserve: "Sans ce que c'est ni la durée, rien ne se pose. Rien de ce qui est noté ici ne donne de devis ni de facture.",
    source: AJOUT,
    preuves: ['data-atlas="voie-temps"', "Autre chose"],
    ailleurs: [
      {
        source: AJOUT_CLIENT,
        preuves: ['placeholder="Un nom, un rendez-vous, une livraison"', 'repere="poser-le-temps"', "Il manque ce que c’est.", 'titre="Durée du chantier"'],
      },
    ],
  },
  {
    id: "planning-client-facture-ailleurs",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le jour",
    intitule: "Mettre au planning un client que vous facturez avec un autre logiciel",
    motsCles: ["ailleurs", "autre", "logiciel", "externe", "noter", "client", "hors"],
    // Sa demande de décembre 2026 : un client facturé ailleurs (Unipros) se
    // note en entier sur « Autre chose », sans fiche client dans Cause.
    geste:
      "Ouvrez le jour, appuyez sur « Ajouter » puis sur l'onglet « Autre chose ». Écrivez son nom, son adresse et son téléphone, " +
      "ajoutez ses travaux sous « Travaux à faire » avec « Ajouter un travail » puis le « + », cochez la durée, puis « Poser ».",
    reserve: "Sans fiche client : pas de devis ni de facture dans Cause pour lui.",
    source: AJOUT_CLIENT,
    preuves: [
      'placeholder="Adresse"',
      'placeholder="Téléphone"',
      "Travaux à faire",
      'placeholder="Ajouter un travail"',
      '<TravauxAvantLaPose repere="temps"',
      "Sans fiche client : pas de devis ni de facture dans Cause.",
    ],
    ailleurs: [{ source: AJOUT, preuves: ['data-atlas="voie-temps"', "Autre chose"] }],
  },
  {
    id: "planning-poser-depuis-le-bas",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, la barre dorée en bas de l'écran",
    intitule: "Poser un client sans date depuis la liste du bas",
    motsCles: ["sans", "date", "attente", "liste", "bas", "poser", "planifier", "client", "tiroir", "dater"],
    geste:
      "Touchez d'abord le jour dans le calendrier, ouvrez la barre du bas (« À poser sur… »), puis touchez le nom du client.",
    reserve:
      "Sans jour touché, la liste montre les clients « en attente d'un jour » sans pouvoir les poser. " +
      "Un chantier de plusieurs jours se pose jour par jour ; sans durée connue, le tiroir se referme et ses cases s'ouvrent dans la carte du jour.",
    source: TIROIR,
    preuves: ['data-atlas="poignee-tiroir"', "À poser sur", " sans date", "Touchez d’abord un jour du calendrier", "en attente d’un jour"],
    ailleurs: [{ source: PC, preuves: ["moitiesDOfficeDe", 'quoi: "ajout-client", cle, retenu'] }],
  },
  {
    id: "planning-annuler-pose",
    ecran: "Planning",
    ou: "la barre du bas du Planning, juste après avoir posé un chantier",
    intitule: "Annuler la pose qu'on vient de faire",
    motsCles: ["annuler", "pose", "erreur", "trompe", "mauvais", "jour", "defaire", "revenir"],
    geste: "Ouvrez la barre du bas : sur la ligne « est sur… », appuyez sur « Annuler ».",
    reserve: "Le chantier repart sans date.",
    source: TIROIR,
    preuves: ['data-atlas="defaire-la-pose"', "est sur", "Annuler"],
  },
  {
    id: "planning-supprimer-sans-date",
    ecran: "Planning",
    ou: "la barre du bas du Planning, liste des clients sans date",
    intitule: "Supprimer un chantier qui attend une date",
    motsCles: ["supprimer", "effacer", "virer", "chantier", "date", "attente", "definitivement", "tiroir"],
    geste:
      "Ouvrez la barre du bas, glissez la ligne du chantier de droite à gauche, appuyez sur « Retirer », " +
      "puis sur « Supprimer » pour confirmer. « Annuler » reste six secondes.",
    reserve: "Un chantier facturé ne se supprime pas : sa facture figure au relevé de TVA.",
    source: TIROIR,
    preuves: ["LigneRetirable", 'data-atlas="sans-date"', "TiroirDesRetires"],
    ailleurs: [
      { source: PC, preuves: ["supprimerChantierAction", "QuestionDeSuppression"] },
      { source: "src/components/atlas/LigneRetirable.tsx", preuves: ["Retirer"] },
      { source: "src/app/planning/actions.ts", preuves: ["Ce chantier est facturé"] },
      { source: "src/app/planning/QuestionDeSuppression.tsx", preuves: ['data-atlas="confirmer-suppression"', "Supprimer"] },
    ],
  },
  {
    id: "planning-supprimer-du-jour",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, en touchant le jour du chantier",
    intitule: "Supprimer un chantier posé sur un jour, par exemple un devis accepté par erreur",
    motsCles: ["supprimer", "effacer", "erreur", "accepte", "trompe", "client", "chantier", "jour", "planning", "valide"],
    geste:
      "Ouvrez le jour, appuyez sur « Supprimer » sous le chantier, puis sur « Supprimer » pour confirmer. " +
      "« Annuler » reste six secondes dans la barre du bas.",
    reserve: "Le client reste dans vos clients. Un chantier facturé ne se supprime pas.",
    source: CARTE,
    preuves: ['data-atlas="supprimer"', "demanderSuppression"],
    ailleurs: [
      { source: TIROIR, preuves: ["TiroirDesRetires"] },
      { source: "src/app/planning/QuestionDeSuppression.tsx", preuves: ['data-atlas="confirmer-suppression"', "Il reste dans vos clients."] },
    ],
  },
  {
    id: "planning-reposer-demi-journee",
    ecran: "Planning",
    ou: "la barre du bas du Planning",
    intitule: "Reposer une demi-journée de chantier qui attend",
    motsCles: ["demi", "journee", "reposer", "morceau", "attend", "reste", "poser", "moitie"],
    geste:
      "Ouvrez la barre du bas, touchez la ligne « une demi-journée à poser », puis ouvrez un jour et appuyez sur « Poser ici » " +
      "en face du matin ou de l'après-midi libre.",
    reserve:
      "Le même morceau se choisit aussi par « Ajouter », sous « En attente d’un jour » : sa case se coche, puis « Poser ».",
    source: TIROIR,
    preuves: ["ditCeQuiResteAPoser(m.combien)", "touchez une demi-journée"],
    ailleurs: [
      { source: CARTE, preuves: ["Poser ici"] },
      { source: AJOUT_CLIENT, preuves: ['"data-qui-morceau"', '"Choisir"'] },
    ],
  },
  {
    id: "planning-attente-client",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, en bas de l'écran : « En attente du client »",
    intitule: "Voir les clients qui choisissent eux-mêmes leur date",
    motsCles: ["attente", "client", "choisit", "choisir", "date", "reponse", "devis", "envoye"],
    geste:
      "Ouvrez la barre du bas : sous « En attente du client », chaque ligne dit « Il choisit sa date », " +
      "ou « Envoyé sans date » quand il n'a aucune date à choisir. " +
      "Le chantier se pose tout seul quand il a choisi.",
    source: TIROIR,
    // La phrase vit dans la règle depuis le 8 décembre 2026 : le tiroir la
    // demande, `etat-envoi.ts` la dit.
    preuves: ['"En attente du client"', "ceQueFaitLeClient(c)"],
    ailleurs: [{ source: "src/lib/etat-envoi.ts", preuves: ["Il choisit sa date", "Envoyé sans date"] }],
    lieu: true,
  },
  // --- Équipes et absences --------------------------------------------------
  {
    id: "planning-equipe-cocher",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le jour du chantier",
    intitule: "Choisir quels salariés vont sur un chantier",
    motsCles: ["salarie", "salaries", "equipe", "affecter", "qui", "gars", "ouvrier", "cocher", "envoyer", "affilier", "attribuer"],
    geste:
      "Ouvrez le jour, touchez « + Salarié » ou les noms en face du matin ou de l'après-midi, " +
      "touchez les noms à cocher ou décocher, puis « Valider ».",
    // **La case patron** (sa planche du 7 décembre 2026) : allumée dans
    // Équipe, « Vous », ou le nom qu'il s'y est donné, se coche avec eux.
    reserve:
      "Il faut des salariés déclarés dans Réglages, Équipe. Pour vous cocher vous-même, allumez l'interrupteur " +
      "de votre ligne, « Sur les chantiers », en tête d'Équipe. Un salarié absent ce jour-là est grisé.",
    source: ELEMENTS,
    preuves: ['data-atlas="equipe"', "Salarié"],
    ailleurs: [
      { source: CARTE, preuves: ["Valider", "basculerEquipe(c.id, jour, demi, e.rang)"] },
      { source: "src/app/reglages/VosSalaries.tsx", preuves: ['libelle="Vous allez sur les chantiers"', "Sur les chantiers"] },
    ],
  },
  {
    id: "planning-absence",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le jour",
    intitule: "Noter qu'un salarié, ou soi même, est absent un jour",
    motsCles: ["absent", "absence", "malade", "conge", "vacances", "salarie", "repos", "indisponible", "manque"],
    geste:
      "Ouvrez le jour et appuyez sur « Salarié absent ? ». Sous son nom, glissez le curseur, ou touchez " +
      "« Matin », « Après-midi » ou « Journée ».",
    reserve:
      "Seul, sans salarié, le bouton s'appelle « Absent ? » et pose la journée d'un appui. Pour plusieurs jours d'affilée : Réglages, Équipe.",
    source: ABSENCE,
    // L'écran écrit une espace insécable avant le point d'interrogation.
    preuves: ['"Salarié absent ?"', '"Absent ?"', 'data-atlas="feuille-absent"'],
    ailleurs: [{ source: PISTE, preuves: ['mot: "Journée"', 'mot: "Présent"'] }, { source: BASCULE, preuves: ['mot: "Journée"'] }],
  },
  {
    id: "planning-absence-retirer",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le jour",
    intitule: "Enlever une absence notée par erreur",
    motsCles: ["absence", "absent", "enlever", "supprimer", "annuler", "erreur", "revient", "present"],
    geste:
      "Ouvrez le jour : sur la ligne « Absent », appuyez sur la croix à droite. " +
      "Ou « Salarié absent ? », puis ramenez le curseur sur la première case. Seul ce jour change.",
    source: ABSENCE,
    preuves: ['data-atlas="retirer-absence"', "Supprimer l’absence de", "Absent"],
  },
  {
    id: "planning-salarie-lecture",
    ecran: "Planning",
    ou: "« Planning », sur le téléphone d'un salarié",
    intitule: "Pourquoi un salarié ne peut pas modifier le planning",
    motsCles: ["salarie", "modifier", "lecture", "consulter", "droit", "bouton", "manque", "employe"],
    geste:
      "Un salarié consulte le planning : il ne voit ni « Ajouter », ni « Déplacer », ni « Retirer », et lit la note sans l'écrire.",
    reserve: "Il peut tout de même envoyer le retour du jour, dans « Travaux à faire ».",
    source: PC,
    preuves: ["peutModifierLePlanning(role)"],
    ailleurs: [{ source: FEUILLE, preuves: ["La note"] }],
  },
  // --- Les portes du chantier -----------------------------------------------
  {
    id: "planning-portes",
    ecran: "Planning",
    ou: "la liste sous le calendrier du Planning",
    intitule: "Ouvrir le devis, la fiche client ou la facture d'un chantier depuis le planning",
    motsCles: ["ouvrir", "devis", "fiche", "client", "facture", "chantier", "coordonnees", "acceder", "chevron"],
    geste:
      "Dans la liste sous le calendrier, touchez le chevron à droite du nom du chantier : " +
      "« Le devis », « La fiche client », et « Créer la facture » ou « La facture ».",
    reserve: "Réservé au patron. La ligne du devis dit s'il est parti, accepté, refusé ou si une correction est demandée.",
    source: ELEMENTS,
    preuves: ["Ouvrir le chantier", "ChevronDesPortes"],
    ailleurs: [
      {
        source: "src/lib/portes-du-planning.ts",
        preuves: ['libelle: "Le devis"', 'libelle: "La fiche client"', 'libelle: "Créer la facture"', 'libelle: "La facture"', "correction demandée"],
      },
    ],
  },
  {
    id: "planning-acomptes",
    ecran: "Planning",
    ou: "le chevron du chantier au Planning, ou sa facture à créer depuis Terminés",
    intitule: "Noter un acompte reçu pendant le chantier, avant la facture",
    motsCles: ["acomptes", "cheque", "pendant", "rubrique", "chantier", "planning", "termines"],
    geste:
      "Touchez le chevron à droite du nom du chantier, puis « Les acomptes » : la liste se déplie, avec son total. " +
      "Dans Terminés, la ligne du chantier ouvre sa facture à créer, « Les acomptes » déjà déplié. " +
      "« Noter un acompte » ouvre la feuille : le montant, le jour (« reçu aujourd'hui » ouvre le calendrier), puis la tuile du moyen. " +
      "Touchez un acompte noté pour le corriger, ou « Retirer cet acompte ». " +
      "Pour un client professionnel ou public, « La faire » sous l'acompte fait sa facture d'acompte : son numéro l'ouvre, et elle s'envoie comme une facture. Sur la facture des travaux, « La faire » reste sous l'acompte tant qu'elle n'est pas partie.",
    reserve:
      "Autant d'acomptes qu'il en faut, sans dépasser le dernier devis envoyé. " +
      "« Créer la facture » les reprend cochés, chacun à son jour et son moyen. " +
      "Un acompte qui a sa facture d'acompte ne se retire plus, et son montant, son jour et son moyen ne changent plus.",
    source: "src/app/planning/AcomptesDuChantier.tsx",
    preuves: ['data-atlas="porte-acomptes"', "Les acomptes", "Noter un acompte", "Retirer cet acompte", "<TuilesDuMoyen", "La faire"],
    ailleurs: [
      { source: ELEMENTS, preuves: ["Ouvrir le chantier"] },
      { source: "src/app/chantiers/[id]/facture/FactureClient.tsx", preuves: ["<AcomptesDuChantier", "deplieDAbord"] },
      { source: "src/server/repositories/paiements-facture.ts", preuves: ["refusDeLAcompteNote(regard.totalDuDevis"] },
    ],
  },
  {
    id: "planning-facturer",
    ecran: "Planning",
    ou: "la liste sous le calendrier du Planning",
    intitule: "Facturer un chantier fini depuis le planning",
    motsCles: ["facturer", "fin", "planning", "chevron"],
    geste: "Touchez le chevron à droite du nom du chantier, puis « Créer la facture ».",
    reserve: "Le bouton n'apparaît qu'une fois le jour du chantier passé. Une fois envoyée, il devient « La facture ».",
    source: "src/lib/portes-du-planning.ts",
    preuves: ['libelle: "Créer la facture"', 'etat: "envoyée"', "aEuLieu"],
    ailleurs: [{ source: ELEMENTS, preuves: ["Ouvrir le chantier"] }],
  },
  // --- L'agenda -------------------------------------------------------------
  {
    id: "planning-agenda-bandeau",
    ecran: "Planning",
    ou: "le bas du Planning, ou son haut quand l'agenda ne se lit plus",
    intitule: "Relier son agenda depuis le planning, et masquer la proposition",
    motsCles: ["agenda", "google", "bandeau", "relier", "connecter", "lu", "doublon", "masquer", "cacher", "phrase", "enlever"],
    geste:
      "En bas du planning, « Relier votre agenda » mène à « Mon agenda », « Masquer » l'enlève pour toujours. " +
      "En haut, en rouge, « Votre agenda n'est plus lu » : « Ouvrir », puis « Rebrancher ».",
    reserve:
      "Réservé au patron. Rien ne s'affiche quand l'agenda est relié et lu, ni quand il est en pause. " +
      "L'alerte d'un agenda qui ne se lit plus ne se masque pas.",
    source: PC,
    preuves: ['href="/reglages/agenda"', "Relier votre agenda", "Votre agenda n&apos;est plus lu", "Ouvrir", "Masquer"],
  },
  // --- La fiche d'intervention ----------------------------------------------
  {
    id: "planning-retour-du-jour",
    ecran: "Planning",
    ou: "la fiche d'intervention, dans « Planning »",
    intitule: "Envoyer le retour d'intervention du jour : ce qui est fait, photos, remarques",
    motsCles: ["retour", "intervention", "fait", "cocher", "travaux", "compte", "rendu", "salarie", "soir", "photo"],
    geste:
      "Touchez le nom du chantier dans sa journée, puis « Travaux à faire ». Cochez ce qui est fait, ajoutez des photos " +
      "avec « + », écrivez sous « À signaler », puis « Envoyer le retour du jour ». Touchez une photo pour la voir en grand " +
      "et faire défiler les autres : « Joindre » ou « Ne pas joindre » s'y choisit.",
    reserve:
      "Le patron peut exiger qu'une ligne soit cochée et une photo posée : Cause dit alors ce qui manque. " +
      "Un travail oublié s'ajoute sous la liste, même avec un devis envoyé : il reste sur la fiche, le devis ne change pas. " +
      "Les retours se lisent dans Terminés, Retours d'intervention.",
    source: TRAVAUX,
    preuves: ["Travaux à faire", 'placeholder="Ajouter un travail"', "rang >= duDevis", 'aria-label="Ajouter une photo"', 'placeholder="À signaler, facultatif"', "Envoyer le retour du jour", "À retrouver dans Terminés"],
    ailleurs: [{ source: "src/lib/retour-intervention.ts", preuves: ["cochez ce que vous avez fait", "ajoutez une photo"] }],
  },
  // --- La fiche de sécurité -------------------------------------------------
  {
    id: "fiche-securite-etapes",
    ecran: "Fiche de sécurité",
    ou: "la fiche d'intervention dans « Planning », bandeau « Fiche de sécurité »",
    intitule: "Avancer dans la fiche de sécurité, la reprendre plus tard",
    motsCles: ["securite", "fiche", "etape", "suivant", "reprendre", "continuer", "enregistrer", "retour"],
    geste:
      "Remplissez chaque étape, puis « Suivant ». La flèche en haut à gauche revient en arrière. " +
      "Tout s'enregistre seul : pour reprendre, rouvrez le bandeau et appuyez sur « Continuer ».",
    reserve: "La première fois, un rappel du décret s'affiche : appuyez sur « Compris, je remplis ».",
    source: FORM,
    preuves: ['data-atlas="suivant"', "Suivant", 'aria-label="Retour"', "Compris, je remplis"],
    ailleurs: [{ source: FS, preuves: ['"Continuer"', "Reprise à"] }],
  },
  {
    id: "fiche-securite-gps",
    ecran: "Fiche de sécurité",
    ou: "fiche de sécurité, étape « Le chantier »",
    intitule: "Relever la position GPS du chantier pour les secours",
    motsCles: ["gps", "position", "coordonnees", "localiser", "secours", "releve", "emplacement", "adresse", "carte"],
    geste:
      "Sur place, appuyez sur « Relever ici » : la carte s'ouvre sur le point, et l'adresse au point s'affiche. " +
      "Si le point n'est pas au bon endroit, touchez la carte à l'endroit exact du chantier.",
    reserve:
      "Si le téléphone refuse, écrivez l'adresse dans « Chercher une adresse » et touchez-la dans la liste : la carte y va. " +
      "Les coordonnées peuvent aussi s'écrire à la main.",
    source: FORM,
    preuves: ['"Relever ici"', 'data-atlas="relever-gps"', "Coordonnées GPS", "Adresse au point GPS"],
    ailleurs: [{ source: "src/app/planning/fiche-de-securite/[chantierId]/CarteDuPoint.tsx", preuves: ["Touchez la carte à l’endroit exact du chantier.", "Photo aérienne", "Chercher une adresse"] }],
  },
  {
    id: "fiche-securite-donneur",
    ecran: "Fiche de sécurité",
    ou: "fiche de sécurité, étape « Le chantier »",
    intitule: "Dire qui a commandé les travaux : le client ou un autre donneur d'ordre",
    motsCles: ["donneur", "ordre", "commande", "sous", "traitant", "syndic", "mairie", "entreprise"],
    geste: "Sous « Donneur d’ordre », touchez « Le client du devis » ou « Quelqu’un d’autre », et remplissez son nom et téléphone.",
    source: FORM,
    preuves: ["Le client du devis", "Quelqu’un d’autre", "Donneur d’ordre"],
  },
  {
    id: "fiche-securite-ajouter",
    ecran: "Fiche de sécurité",
    ou: "fiche de sécurité, sous une liste à cocher",
    intitule: "Ajouter son propre matériel, risque ou mesure dans la fiche de sécurité",
    motsCles: ["ajouter", "materiel", "risque", "mesure", "liste", "manque", "propre", "securite"],
    geste: "Sous la liste, appuyez sur « Ajouter », écrivez le mot, puis « Ajouter ».",
    reserve: "Ce que vous ajoutez reste proposé sur vos prochaines fiches.",
    source: FORM,
    preuves: ["<Plus /> Ajouter", "Ce que vous ajoutez reste pour vos prochaines fiches."],
  },
  {
    id: "fiche-securite-photo",
    ecran: "Fiche de sécurité",
    ou: "fiche de sécurité, étape « Le terrain »",
    intitule: "Mettre ou retirer la photo du chantier dans la fiche de sécurité",
    motsCles: ["photo", "croquis", "carte", "acces", "ajouter", "retirer", "supprimer", "securite"],
    geste:
      "Appuyez sur l'appareil photo, prenez la photo ou choisissez-la. Pour la retirer : touchez-la, puis « Retirer ».",
    reserve: "Une fois la fiche signée, une photo ne se retire plus.",
    source: FORM,
    preuves: ['data-atlas="prendre-une-photo"', "Prenez la photo, ou choisissez-la dans la photothèque.", 'aria-label="Retirer cette photo"'],
  },
  {
    id: "fiche-securite-secours",
    ecran: "Fiche de sécurité",
    ou: "fiche de sécurité, étape « Les secours »",
    intitule: "Lire la marche à suivre en cas d'accident, appeler les secours",
    motsCles: ["accident", "secours", "urgence", "pompiers", "samu", "appeler", "blesse", "112", "15", "18"],
    geste: "Touchez « Protéger, alerter, secourir » : la marche à suivre s'ouvre, et chaque numéro d'urgence s'appelle d'un appui.",
    source: FORM,
    preuves: ["Protéger, alerter, secourir", "15, 18, 112", "href={`tel:${n}`}"],
  },
  {
    id: "fiche-securite-signer",
    ecran: "Fiche de sécurité",
    ou: "fiche de sécurité, dernière étape « Signer »",
    intitule: "Signer la fiche de sécurité au doigt",
    motsCles: ["signer", "signature", "doigt", "valider", "terminer", "securite", "fiche", "effacer"],
    geste:
      "À la dernière étape, signez dans le cadre au doigt, puis « Signer la fiche ». « Effacer » recommence la signature.",
    reserve:
      "Tant que manque ce que la loi exige, la signature est refusée : « Pour pouvoir signer » dit quoi, et chaque ligne emmène où le remplir. " +
      "Ensuite, chaque personne de l'équipe signe l'avoir lue, puis « Enregistrer ».",
    source: FORM,
    preuves: ["Signer la fiche", "Pour pouvoir signer", "que la loi exige", "signer avant d’enregistrer la fiche", "Enregistrer"],
    ailleurs: [{ source: "src/components/atlas/Signature.tsx", preuves: ["Signez ici, au doigt", "Effacer"] }],
  },
  {
    id: "fiche-securite-transmettre",
    ecran: "Fiche de sécurité",
    ou: "le bandeau « Fiche de sécurité » de la fiche d'intervention, une fois signée",
    intitule: "Envoyer la fiche de sécurité signée, par mail, SMS ou WhatsApp",
    motsCles: ["transmettre", "envoyer", "partager", "mail", "sms", "whatsapp", "securite", "pdf", "client"],
    geste:
      "Appuyez sur « Transmettre le PDF » : la feuille de partage du téléphone s'ouvre, choisissez Mail, SMS ou WhatsApp.",
    reserve: "C'est vous qui envoyez. Une fois transmise, le bandeau dit « Transmise le ».",
    source: FS,
    preuves: ["Transmettre le PDF", "Transmise le"],
    ailleurs: [{ source: FORM, preuves: ["À qui l’envoyer"] }],
  },
  {
    id: "fiche-securite-pdf",
    ecran: "Fiche de sécurité",
    ou: "le bandeau « Fiche de sécurité » de la fiche d'intervention, une fois signée",
    intitule: "Voir le PDF de la fiche de sécurité",
    motsCles: ["pdf", "voir", "securite", "fiche", "imprimer", "montrer", "equipe"],
    geste: "Ouvrez le bandeau « Fiche de sécurité », puis « Ouvrir le PDF ».",
    source: FS,
    preuves: ["Ouvrir le PDF", 'data-atlas="ouvrir-le-pdf-de-la-fiche"'],
  },
  {
    id: "fiche-securite-modifier",
    ecran: "Fiche de sécurité",
    ou: "le bandeau « Fiche de sécurité » de la fiche d'intervention, une fois signée",
    intitule: "Corriger une fiche de sécurité déjà signée",
    motsCles: ["modifier", "corriger", "changer", "erreur", "signee", "securite", "fiche", "resigner"],
    geste: "Ouvrez le bandeau « Fiche de sécurité », puis « Modifier ».",
    reserve:
      "La signature part : il faut signer à nouveau, puis la retransmettre. Signée, la fiche garde le chantier et sa carte tels qu'ils étaient ce jour-là : un chantier déplacé ou renommé depuis ne la change pas ; signée à nouveau, elle reprend le chantier du jour.",
    source: FS,
    preuves: ['data-atlas="modifier-la-fiche"', "Modifier", "rouvrirLaFicheAction"],
  },
  {
    id: "planning-fiche-intervention",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le jour du chantier",
    intitule: "Ouvrir la fiche d'intervention d'un chantier",
    motsCles: ["fiche", "intervention", "chantier", "jour", "planning", "ouvrir", "trouver", "sont"],
    geste:
      "Touchez « Planning » dans la barre du bas, puis le nom du chantier dans sa journée : " +
      "sa fiche d'intervention se déplie dessous.",
    source: FEUILLE,
    preuves: ["Fiche d&apos;intervention"],
    ailleurs: [{ source: CARTE, preuves: ['data-atlas="nom-du-jour"'] }],
    lieu: true,
  },
  {
    id: "fiche-securite-remplir",
    ecran: "Planning",
    ou: "la fiche d'intervention, dans « Planning »",
    intitule: "Remplir et signer la fiche de sécurité avant les travaux",
    motsCles: ["securite", "fiche", "remplir", "signer", "elagage", "abattage", "risques", "remplit"],
    geste:
      "Dans « Planning », touchez le nom du chantier, puis le bandeau « Fiche de sécurité » " +
      "et « Remplir la fiche ».",
    reserve: "Elle existe sur tous les chantiers, et reste facultative.",
    source: "src/app/planning/FicheDeSecurite.tsx",
    preuves: ["Fiche de sécurité", "Remplir la fiche"],
  },
  {
    id: "fiche-securite-retrouver",
    ecran: "Fiches de sécurité",
    ou: "« Outils » dans la barre du bas, puis « Fiches de sécurité »",
    intitule: "Retrouver les fiches de sécurité signées",
    motsCles: ["securite", "fiche", "fiches", "signees", "sont", "retrouver", "trouver", "range", "anciennes"],
    geste: "Touchez « Outils » dans la barre du bas, puis « Fiches de sécurité ».",
    reserve: "Elles y sont gardées deux ans.",
    source: "src/app/paysage/page.tsx",
    preuves: ['href: "/paysage/fiches-securite"', 'nom: "Fiches de sécurité"'],
    lieu: true,
  },
  // --- Planning -------------------------------------------------------------
  {
    id: "planning-poser",
    ecran: "Planning",
    ou: "« Planning », dans la barre du bas",
    intitule: "Poser un chantier sur un jour",
    motsCles: ["planning", "planifier", "poser", "jour", "date", "semaine", "ajouter", "chantier", "calendrier"],
    // **Le second temps a disparu le 9 septembre 2026** — *« si Claudette c'est
    // un chantier 1 journée, deux, ou une demi, ça doit se mettre tout seul »*.
    // La durée vient du devis ; la pose ne redemande plus rien.
    // **« Ajouter » s'ouvre sur ce qui attend un jour** (sa planche du
    // 7 décembre 2026) : plus de porte « Client en attente », la liste est
    // sous la recherche. **Et le nom touché se retient, ses cases cochées
    // selon sa durée** (sa version du 8 décembre 2026) : plusieurs jours se
    // posent jour par jour, où il veut.
    geste:
      "Touchez le jour, puis « Ajouter » : sous « En attente d’un jour », touchez « Choisir ». " +
      "Ses cases se cochent selon sa durée ; une moitié décochée reste à poser. Puis « Poser ».",
    reserve:
      "Un chantier de plusieurs jours se pose jour par jour : ce qui reste attend dans la même liste. " +
      "Ajoutez si besoin un travail sous « Travaux à faire » : il rejoint sa fiche d'intervention, jamais le devis.",
    source: AJOUT,
    preuves: ['data-atlas="ajouter"'],
    ailleurs: [
      { source: AJOUT_CLIENT, preuves: ["En attente d’un jour", '"Choisir"', "moitiesDOffice", "listeDeLAttente !== null"] },
      { source: MOMENT, preuves: ['data-atlas="reste-a-poser"'] },
    ],
  },
  {
    id: "planning-poser-a-sa-place",
    ecran: "Planning",
    ou: "« Planning », dans la barre du bas, puis le jour",
    intitule: "Poser un client qui n'arrive pas à choisir ses dates sur son lien",
    motsCles: ["choisir", "dates", "age", "agee", "arrive", "place", "papier", "signe", "moi"],
    // **Son choix B du 7 octobre 2026.** Poser ne vaut jamais accord : il dit
    // à chaque fois comment le client signera (`pose-a-sa-place.ts`).
    geste:
      "Touchez le jour, puis « Ajouter » : sous « En attente d’un jour », touchez son nom marqué « devis envoyé ». " +
      "Choisissez « Signe sur son lien » ou « Signé sur papier ».",
    reserve:
      "Sur son lien, il ne choisit plus rien : il lit le jour posé et appuie sur « J'accepte ce devis ». " +
      "Tant qu'il ne l'a pas fait, le planning écrit « Pas encore signé ». « Signé sur papier » ferme son lien : gardez le papier signé. " +
      "Un travail de plus s'écrit avant, sous « Travaux à faire » : il va sur sa fiche, le devis ne change pas.",
    source: AJOUT,
    preuves: ["devis envoyé"],
    ailleurs: [
      { source: AJOUT_CLIENT, preuves: ["En attente d’un jour"] },
      { source: RELANCES, preuves: ["Signe sur son lien", "Signé sur papier", "<BlocDesTravaux"] },
      { source: ELEMENTS, preuves: ["Pas encore signé"] },
      { source: "src/app/devis/[jeton]/formulaire.tsx", preuves: ["Votre intervention", 'data-atlas="jours-fixes"'] },
    ],
  },
  {
    id: "planning-note",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le nom du chantier",
    intitule: "Laisser une note sur une journée",
    motsCles: ["note", "penser", "rappel", "ecrire", "memo", "journee", "planning"],
    geste: "Écrivez dans « Ma note », sur la fiche du jour. Elle s'enregistre toute seule.",
    source: FEUILLE,
    preuves: ["Ma note", "Enregistré."],
  },
  {
    id: "planning-itineraire",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, puis le nom du chantier",
    intitule: "Y aller, appeler le client, copier l'adresse",
    motsCles: ["maps", "waze", "itineraire", "route", "aller", "appeler", "telephone", "adresse", "copier"],
    geste: "Sur la fiche du chantier : « Maps », « Waze », « Appeler le client » ou « Copier l'adresse ».",
    source: FEUILLE,
    preuves: ["Maps", "Waze", "Appeler le client"],
  },
  {
    id: "planning-semaine",
    ecran: "Planning",
    ou: "sous le calendrier, quand les sept jours sont affichés",
    intitule: "Voir les sept jours d'avant ou d'après",
    motsCles: ["semaine", "suivante", "precedente", "avancer", "reculer", "changer", "planning"],
    geste: "Appuyez sur les chevrons de part et d'autre des dates.",
    source: "src/app/planning/PlanningClient.tsx",
    preuves: ["Sept jours avant", "Sept jours après"],
  },
  {
    // **« La semaine » remplace les deux points et le balayage** — sa réponse
    // du 15 octobre 2026 (`appli/deux-points-ou-la-semaine.html`). Au repos,
    // rien sous le mois ; la journée se lit en touchant son jour.
    id: "planning-journee-ou-semaine",
    ecran: "Planning",
    ou: "sous le calendrier du mois",
    intitule: "Voir les sept jours sous le calendrier",
    motsCles: ["journee", "semaine", "aujourdhui", "jour", "liste", "planning", "sept"],
    geste:
      "Les sept jours s'affichent d'office sous le calendrier, à partir d'aujourd'hui ; les flèches passent aux sept jours d'avant ou d'après. " +
      "Pour une seule journée, touchez son jour dans le calendrier.",
    source: "src/app/planning/PlanningClient.tsx",
    preuves: ["Sept jours avant", "Sept jours après"],
  },
];
