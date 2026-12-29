/**
 * Mode d'emploi : les rubriques de l'entreprise dans Réglages : Mon année, Véhicules, Organigramme, Fournisseurs et partenaires, Équipe.
 *
 * Chaque fiche se prouve contre le code (`scripts/test-mode-emploi.ts`) : la
 * règle, la recherche et le pourquoi vivent dans `src/lib/mode-emploi.ts`.
 */
import type { FicheModeEmploi } from "../mode-emploi";
import { MODULES } from "../abonnements";

const R = "« Réglages » dans la barre du bas";

const MON_ANNEE = "src/app/reglages/mon-annee/MonAnnee.tsx";
const LISTE_VEHICULES = "src/app/reglages/vehicules/ListeVehicules.tsx";
const AJOUT_DOCUMENT = "src/app/reglages/vehicules/AjoutDocument.tsx";
const FICHE_VEHICULE = "src/app/reglages/vehicules/[id]/FicheVehicule.tsx";
const ORGANIGRAMME = "src/app/reglages/organigramme/Organigramme.tsx";
const FOURNISSEURS = "src/app/reglages/fournisseurs/FournisseursPartenaires.tsx";
const SALARIES = "src/app/reglages/VosSalaries.tsx";
const ZONES = "src/app/reglages/equipe/zones/ZonesDeDeplacement.tsx";
const PLACER = "src/app/reglages/documents/allure/placer/PlacerClient.tsx";
const OU_PLACER = `${R}, puis « Devis & factures », « L'allure de mes devis », puis « Placer sur la page »`;

/**
 * Les outils de paysage tels que l'écran les vend : leur nom et leur prix sont
 * LUS dans `MODULES`, comme `BlocDesOutils.tsx` les lit, jamais recopiés.
 */
const OUTILS = MODULES[0];

export const FICHES_ENTREPRISE: FicheModeEmploi[] = [
  // --- Mon année ---------------------------------------------------------------
  {
    id: "mon-annee-voir",
    ecran: "Mon année",
    ou: `${R}, puis « Mon année »`,
    intitule: "Voir mon chiffre d'affaires de l'année, ce qu'il reste à facturer",
    motsCles: ["chiffre", "affaires", "annee", "ca", "bilan", "realise", "comparer", "rentrer", "reste"],
    geste:
      "Ouvrez « Mon année » : le chiffre d'affaires facturé cette année, face à votre objectif et à l'an dernier " +
      "(« Tous les mois »), « Il reste à facturer » d'ici le 31 décembre, « Ce qui peut encore rentrer » " +
      "(chantiers à facturer, devis signés, devis sans réponse), le « Bénéfice » et « Vos prix ».",
    reserve:
      "Le patron et la facturation l'ouvrent ; un commercial ou un salarié, non. " +
      "Le bénéfice demande votre banque reliée : « Relier ma banque ».",
    source: MON_ANNEE,
    preuves: ["Chiffre d&apos;affaires", "Il reste à facturer", "Ce qui peut encore rentrer", "Tous les mois", "Relier ma banque"],
    ailleurs: [
      { source: "src/app/reglages/mon-annee/page.tsx", preuves: ['titre="Mon année"'] },
      { source: "src/lib/acces-roles.ts", preuves: ['const REGLAGES_DE_LA_FACTURATION = ["/reglages/mon-annee"'] },
    ],
  },
  {
    id: "mon-annee-objectif",
    ecran: "Mon année",
    ou: `${R}, puis « Mon année »`,
    intitule: "Fixer ou changer mon objectif de chiffre d'affaires pour l'année",
    motsCles: ["objectif", "fixer", "viser", "but", "chiffre", "affaires", "annee", "modifier"],
    geste:
      "Dans « Mon année », touchez « Fixer mon objectif », ou « Modifier » s'il est déjà fixé. " +
      "Tapez le chiffre d'affaires HT visé, le bénéfice si vous voulez, puis « Garder ».",
    reserve: "Réservé au patron. En franchise de TVA, l'écran prévient quand l'objectif dépasse le plafond.",
    source: MON_ANNEE,
    preuves: ["Fixer mon objectif", "Modifier", `libelle="Chiffre d'affaires, HT"`, 'indication="Facultatif"', "Garder", "vous sortez de la franchise de TVA."],
  },
  {
    id: "mon-annee-sur-termines",
    ecran: "Mon année",
    ou: `${R}, puis « Mon année »`,
    intitule: "Afficher mon objectif de l'année sur l'écran Terminés",
    motsCles: ["afficher", "termines", "objectif", "jauge", "montrer", "annee"],
    geste: "Dans « Mon année », allumez « Afficher sur Terminés » : la ligne de votre année paraît aussi sur « Terminés ».",
    reserve: "Réservé au patron. Éteint, elle n'y paraît plus.",
    source: MON_ANNEE,
    preuves: ['aria-label="Afficher sur Terminés"', "Afficher sur Terminés"],
    ailleurs: [{ source: "src/app/termines/page.tsx", preuves: ["porteMonAnnee(ctx)"] }],
  },
  {
    id: "mon-annee-vos-prix",
    ecran: "Mon année",
    ou: `${R}, puis « Mon année »`,
    intitule: "Savoir ce que rapporte une journée de chaque travail",
    motsCles: ["rapporte", "journee", "rentable", "rentabilite", "travaux", "gagne"],
    geste:
      "Dans « Mon année », sous « Vos prix », touchez « Tous les travaux » : pour chaque travail, " +
      "ce que rapporte la journée et combien de devis sont signés.",
    reserve: "Rangé par vos tarifs : un chantier compte pour le tarif qui fait plus de la moitié de son montant.",
    source: MON_ANNEE,
    preuves: ['titre="Vos prix"', "Tous les travaux", "Ce que rapporte une journée", "La journée", "Rangé par vos tarifs."],
  },

  // --- Véhicules ---------------------------------------------------------------
  {
    id: "vehicule-ajouter",
    ecran: "Véhicules",
    ou: `${R}, puis « Véhicules »`,
    intitule: "Ajouter un véhicule, un camion, avec sa carte grise",
    motsCles: ["vehicule", "vehicules", "camion", "voiture", "camionnette", "utilitaire", "carte", "grise", "plaque", "flotte"],
    geste:
      "Touchez « Ajouter un véhicule », puis donnez sa carte grise : « Prendre une photo », « Photothèque » " +
      "ou « Choisir un fichier ». Cause y lit la plaque, le modèle et le poids.",
    reserve: "Réservé au patron. Un document que Cause ne reconnaît pas est rangé quand même : les cases se remplissent à la main.",
    source: LISTE_VEHICULES,
    preuves: ["Ajouter un véhicule", "Ajoutez la carte grise : Cause y lit la plaque, le modèle et le poids."],
    ailleurs: [
      {
        source: AJOUT_DOCUMENT,
        preuves: [
          "Ajoutez la carte grise du véhicule",
          "Prendre une photo",
          "Photothèque",
          "Choisir un fichier",
          "Cause ne l’a pas reconnu. Il est rangé, les cases se remplissent à la main.",
        ],
      },
      { source: "src/app/reglages/vehicules/actions.ts", preuves: ["exigerProprietaire"] },
    ],
  },
  {
    id: "vehicule-documents",
    ecran: "Véhicules",
    ou: `${R}, puis « Véhicules », puis le véhicule`,
    intitule: "Ajouter l'assurance, le contrôle technique ou un papier d'un véhicule, ses dates limites",
    motsCles: ["assurance", "papiers", "document", "documents", "dates", "limites", "echeance", "vehicule", "camion"],
    geste:
      "Touchez le véhicule, puis « Ajouter un document » en bas : carte grise, assurance ou contrôle technique. " +
      "Cause y lit les dates. Sous « Dates limites », une date se tape aussi à la main ; « À ajouter » dit le papier qui manque.",
    reserve: "Réservé au patron.",
    source: FICHE_VEHICULE,
    preuves: ["Ajouter un document", 'titre="Documents"', 'titre="Dates limites"', 'titre="Assurance"', "À ajouter", 'placeholder="à remplir"'],
    ailleurs: [{ source: AJOUT_DOCUMENT, preuves: ["Carte grise, assurance ou contrôle technique.", "Cause y lit les prochaines dates."] }],
  },
  {
    id: "vehicule-rappel-controle",
    ecran: "Chantiers",
    ou: "« Chantiers », les cartes en haut de la liste",
    intitule: "Le rappel du contrôle technique d'un véhicule, et le faire partir une fois passé",
    motsCles: ["rappel", "controle", "technique", "pollution", "contre", "visite", "vehicule", "camion", "proces", "verbal", "ct"],
    geste:
      "Deux mois avant la date limite, une carte paraît. Contrôle passé, touchez « Ajouter le procès-verbal » " +
      "ou « Taper la date ». « J’ai vu » la fait partir d'ici là.",
    reserve:
      "Seul le patron les reçoit. Ambre à quinze jours, rouge une fois la date passée. Le dernier jour, la carte vue " +
      "revient sans « J’ai vu », et ne part plus qu'au procès-verbal ajouté ou à la date tapée.",
    source: "src/app/RappelsVehicules.tsx",
    // Le trait d'union du bouton est insécable (U+2011) : la preuve le recopie tel quel.
    preuves: ["Ajouter le procès‑verbal", "Taper la date", "J’ai vu", "r.vuPossible &&"],
    ailleurs: [
      { source: "src/lib/vehicules.ts", preuves: ["RAPPEL_AVANT_JOURS = 60", "PROCHE_AVANT_JOURS = 15", "return e.joursRestants > 0;"] },
      { source: "src/app/page.tsx", preuves: ['role === "proprietaire" ? listerVehicules(ctx) : []'] },
    ],
  },
  {
    id: "vehicule-accident",
    ecran: "Véhicules",
    ou: `${R}, puis « Véhicules »`,
    intitule: "En cas d'accident, retrouver l'assurance et la carte grise d'un véhicule",
    motsCles: ["accident", "constat", "assurance", "assureur", "contrat", "assistance", "depannage", "panne", "accrochage", "sinistre"],
    geste:
      "Ouvrez « Véhicules » : sous « En cas d’accident », l'assureur, le « Numéro de contrat » et « Appeler l’assistance ». " +
      "« Voir » ouvre la copie d'un papier ; l'originale de la carte grise reste dans le véhicule.",
    reserve:
      "C'est ce que voit un salarié : tout le monde dans l'entreprise ouvre « Véhicules », seul le patron y change quelque chose. " +
      "Le contrôle technique ne se montre qu'au patron.",
    source: LISTE_VEHICULES,
    preuves: ["En cas d’accident", '"Numéro de contrat"', "Appeler l’assistance", "copie, l’originale est dans le véhicule"],
    ailleurs: [
      { source: "src/app/reglages/vehicules/page.tsx", preuves: ['n !== "controle_technique"'] },
      { source: "src/lib/acces-roles.ts", preuves: ['"/reglages/vehicules"'] },
    ],
  },
  {
    id: "vehicule-retirer",
    ecran: "Véhicules",
    ou: `${R}, puis « Véhicules », puis le véhicule`,
    intitule: "Retirer un véhicule vendu ou rendu",
    motsCles: ["retirer", "supprimer", "vendu", "rendu", "enlever", "vehicule", "camion", "voiture"],
    geste: "Touchez le véhicule, puis « Retirer ce véhicule » et « Retirer » : il quitte la liste et ses rappels s'arrêtent.",
    reserve: "Réservé au patron. Ses papiers restent dans la sauvegarde. « Garder » annule.",
    source: FICHE_VEHICULE,
    preuves: ["Retirer ce véhicule", "Il quitte la liste et ses rappels s’arrêtent. Ses papiers restent dans la sauvegarde.", "Garder"],
  },

  // --- Organigramme ------------------------------------------------------------
  {
    id: "organigramme-lire",
    ecran: "Organigramme",
    ou: `${R}, puis « Organigramme »`,
    intitule: "Voir l'organigramme : qui est chef de qui dans l'entreprise",
    motsCles: ["organigramme", "hierarchie", "organisation", "chef", "chefs", "bureau", "terrain", "structure"],
    geste:
      "Ouvrez « Organigramme » : le patron en haut, le « Bureau », puis le « Terrain » rangé sous ses chefs ; " +
      "ceux qui n'ont pas de chef sont sous « Sans chef ».",
    reserve: "Tout le monde le lit ; seul le patron le change.",
    source: ORGANIGRAMME,
    preuves: ['titre="Bureau"', 'titre="Terrain"', "Sans chef"],
    ailleurs: [
      { source: "src/app/reglages/organigramme/page.tsx", preuves: ['titre="Organigramme"'] },
      { source: "src/lib/acces-roles.ts", preuves: ['"/reglages/organigramme"'] },
    ],
  },
  {
    id: "organigramme-chef",
    ecran: "Organigramme",
    ou: `${R}, puis « Organigramme »`,
    intitule: "Nommer un chef d'équipe et lui donner ses gars",
    motsCles: ["chef", "nommer", "responsable", "gars", "ranger", "rattacher", "encadrer", "organigramme"],
    geste: "Touchez la personne : allumez « Chef d'équipe », puis cochez « Ses gars ». Pour un gars, choisissez « Son chef », ou « Aucun ».",
    reserve: "Réservé au patron.",
    source: ORGANIGRAMME,
    preuves: [`libelle="Chef d'équipe"`, "Ses gars", "Son chef", "Aucun"],
  },
  {
    id: "organigramme-ajouter",
    ecran: "Organigramme",
    ou: `${R}, puis « Organigramme »`,
    intitule: "Ajouter une personne à l'organigramme",
    motsCles: ["organigramme", "personne", "nouvelle", "commercial", "bureau"],
    geste:
      "Touchez « Ajouter une personne », puis dites qui c'est : « Un salarié », « Un commercial » ou « La facturation ». " +
      "Un salarié : son prénom, son chef, puis « Ajouter ». Les deux autres : « Créer son compte ».",
    reserve: "Réservé au patron. Vingt personnes au plus sur le terrain.",
    source: ORGANIGRAMME,
    preuves: ["Ajouter une personne", "Nouvelle personne", 'mot: "Un salarié"', 'mot: "Un commercial"', 'mot: "La facturation"', 'placeholder="Son prénom"', "Créer son compte", "Vingt personnes au plus sur le terrain."],
  },

  // --- Fournisseurs et partenaires ---------------------------------------------
  {
    id: "fournisseur-ajouter",
    ecran: "Ce que je paie",
    ou: `${R}, puis « Fournisseurs et partenaires »`,
    intitule: "Ajouter un fournisseur ou un partenaire",
    motsCles: ["fournisseur", "fournisseurs", "partenaire", "partenaires", "pepiniere", "grossiste", "negoce", "sous-traitant", "societe"],
    geste:
      "Choisissez « Mes fournisseurs » ou « Mes partenaires », tapez le nom dans « Un autre fournisseur » ou " +
      "« Une société partenaire », puis « Ajouter ». Ou touchez « Prendre un devis en photo » : Cause lit qui l'a émis, " +
      "puis « Créer sans les prix », ou « Créer et ajouter » ses prix.",
    reserve: "Réservé au patron. Un fournisseur vend du matériel ; un partenaire, de la main d’œuvre.",
    source: FOURNISSEURS,
    preuves: ['libelle: "Mes fournisseurs"', 'libelle: "Mes partenaires"', '"Un autre fournisseur"', '"Une société partenaire"', "Prendre un devis en photo", "Créer sans les prix", "Créer et ajouter"],
    ailleurs: [
      { source: "src/app/reglages/fournisseurs/page.tsx", preuves: ['titre="Ce que je paie"'] },
      { source: "src/lib/rubriques-reglages.ts", preuves: ['nom: "Fournisseurs et partenaires"'] },
    ],
  },
  {
    id: "fournisseur-prix",
    ecran: "Ce que je paie",
    ou: `${R}, puis « Fournisseurs et partenaires », puis la société`,
    intitule: "Noter le prix d'achat d'une pièce chez un fournisseur",
    motsCles: ["achat", "achete", "piece", "pieces", "fourniture", "fournitures", "fournisseur", "materiel", "hausse", "augmenter", "etiquette", "scanner", "pepiniere"],
    geste:
      "Touchez la société, puis « Prix » : tapez la fourniture, choisissez l'unité et le « Prix HT », puis « Ajouter ce prix ». " +
      "Plus vite : « Importer un fichier » (une photo, la photothèque ou un PDF, qui ouvre aussi un tableau Excel), " +
      "ou dans « Devis » et « Factures », « Prendre un devis en photo », puis cochez les prix lus et ajoutez-les. " +
      "En pépinière, « Scanner une étiquette » : Cause lit le nom, le pot, la taille et la référence, vous tapez votre prix hors taxes ; un devis photographié par là se lit comme un devis. " +
      "Le prix imprimé sur l'étiquette se touche, « Prendre ce prix » : à la TVA touchée, la case prend son hors taxes, et ce que vous payez reste celui de l'étiquette. " +
      "Une étiquette déposée depuis la liste demande « Chez quel fournisseur ? » : l'un des vôtres, ou « Un nouveau fournisseur ». " +
      "Touchez une ligne pour changer son prix ; « Choisir » pour en retirer plusieurs ; « Augmenter les prix » de 5, 10, 15 % ou du taux que vous tapez.",
    reserve:
      "Réservé au patron. Un prix qui a monté se voit, l'ancien barré dessous. " +
      "Le devis dicté prend ces prix après vos tarifs, avec votre marge. " +
      "Une hausse ne touche que les prix montrés : une recherche posée la limite. Un retrait et une hausse ont leur « Annuler » quelques secondes. " +
      "Un prix que vous changez ou augmentez devient le vôtre : retirer plus tard le devis d'où il venait ne l'emporte pas. " +
      "Un devis gardé par erreur se retire, « Retirer » : ses prix partent avec lui, ceux qu'il remplaçait reviennent, et « Annuler » le rend. Une facture ne se retire pas. " +
      "Une étiquette, scannée ou importée en photo, ne garde ni photo ni document.",
    source: FOURNISSEURS,
    preuves: [
      'libelle: "Prix"',
      'aria-label="Unité"',
      'placeholder="Prix HT"',
      "Ajouter ce prix",
      "Prendre une facture en photo",
      'libelle: "Factures"',
      "quoi={`le devis « ${d.nom} »`}",
      "Importer un fichier",
      '{ mot: "Photothèque"',
      "Scanner une étiquette",
      'signe="€ HT"',
      "prixAPrendre={lue.prixPublicTtc",
      "aria-label={`Changer le prix « ${p.nom} »`}",
      "Augmenter les prix",
      "raccourcis={HAUSSES_PROPOSEES}",
      "Choisir",
    ],
    ailleurs: [
      { source: "src/lib/feuilles-du-taux.ts", preuves: ['HAUSSES_PROPOSEES = ["5", "10", "15"]'] },
      { source: "src/components/atlas/FeuilleDuTaux.tsx", preuves: ['"Prendre ce prix"'] },
      { source: FOURNISSEURS, preuves: ["Chez quel fournisseur ?", "Un nouveau fournisseur"] },
    ],
  },
  {
    id: "fournisseur-tva-du-prix",
    ecran: "Ce que je paie",
    ou: `${R}, puis « Fournisseurs et partenaires », puis la société, « Prix »`,
    intitule: "Noter la TVA que je paie sur un prix d'achat",
    motsCles: ["tva", "ttc", "taxe", "taxes", "franchise", "achat", "prix", "fournisseur", "etiquette", "taux"],
    geste:
      "Sous chaque prix hors taxes, Cause écrit ce que vous payez : son prix TTC, « sans TVA », ou « TVA à donner ». " +
      "Touchez la ligne, puis sa TVA : 5,5 %, 10 %, 20 % ou « Sans TVA », et « Enregistrer ». " +
      "Un devis photographié donne la TVA qu'il imprime ; sur une étiquette, touchez-la avec votre prix : elle reste choisie pour la suivante.",
    reserve:
      "En franchise de TVA, le devis prend le prix TTC, ce que vous payez vraiment, puis votre marge ; un prix dont la TVA est à donner laisse la ligne à chiffrer. " +
      "Assujetti, il prend le prix hors taxes : la TVA, vous la récupérez. Changer seulement la TVA ne barre pas le prix.",
    source: FOURNISSEURS,
    preuves: ['data-atlas="tva-du-prix"', "tva={{ initiale: aChanger.tauxTva", "tva={{ initiale: tvaInitiale"],
    ailleurs: [
      { source: "src/components/atlas/FeuilleDuTaux.tsx", preuves: ["Sa TVA"] },
      { source: "src/lib/prix-achat.ts", preuves: ['export const TVA_A_DONNER = "TVA à donner"', 'if (regimeTva !== "franchise") return', 'isZero() ? "Sans TVA"'] },
      { source: "src/server/ai/services/lire-devis-fournisseur.ts", preuves: ['"taux_tva": string|null'] },
      { source: "src/server/repositories/fournisseurs-partenaires.ts", preuves: ["tauxTva: tvaQuiDemeure(ligne.tauxTva, ancien.tauxTva)"] },
    ],
  },
  {
    id: "fournisseur-marge",
    ecran: "Ce que je paie",
    ou: `${R}, puis « Fournisseurs et partenaires »`,
    intitule: "Régler ma marge sur le matériel et la main d'œuvre, vendre sans marge",
    motsCles: ["marge", "marges", "coefficient", "pourcentage", "revente", "majoration", "zero"],
    geste:
      "En haut de « Mes fournisseurs », tapez « Ma marge sur le matériel » en pour cent (30 pour 30 %) ; " +
      "côté « Mes partenaires », « Ma marge sur la main d’œuvre ». Une société peut avoir la sienne : touchez-la, " +
      "puis « Ma marge chez » elle.",
    reserve:
      "0 % vend au prix du fournisseur. Une case vide n'est pas « sans marge » : la ligne arrive à chiffrer. " +
      "Au-delà de 200 %, Cause refuse.",
    source: FOURNISSEURS,
    preuves: ['"Ma marge sur le matériel"', '"Ma marge sur la main d’œuvre"', "Ma marge chez ${societe.nom}"],
    ailleurs: [
      {
        source: "src/lib/prix-achat.ts",
        preuves: ["Tapez la marge en pour cent : 30 pour 30 %.", "Au-delà de 200 %, vérifiez le chiffre.", '"sans marge"'],
      },
    ],
  },

  // --- Équipe ------------------------------------------------------------------
  {
    id: "equipe-patron-sur-chantiers",
    ecran: "Équipe",
    ou: `${R}, puis « Équipe »`,
    intitule: "Me cocher sur les chantiers avec mes salariés, mettre mon prénom au planning",
    motsCles: ["patron", "cocher", "coche", "prenom", "terrain", "aussi", "participe", "renommer"],
    geste:
      "Sous « Combien de salariés », allumez l'interrupteur de votre ligne, celle qui dit « Sur les chantiers » : vous vous cochez " +
      "au planning comme un salarié. Touchez « Vous » pour écrire votre prénom à la place.",
    reserve: "Réservé au patron. La ligne paraît dès qu'il y a au moins un salarié.",
    source: SALARIES,
    preuves: ['libelle="Vous allez sur les chantiers"', 'placeholder="Vous"', 'aria-label="Votre nom sur le planning"', "Sur les chantiers"],
    ailleurs: [{ source: "src/lib/equipes.ts", preuves: ["return reglage.patronSurLesChantiers && entier(reglage.nombreSalaries) > 0;"] }],
  },
  {
    id: "equipe-apprenti",
    ecran: "Équipe",
    ou: `${R}, puis « Équipe »`,
    intitule: "Un salarié en apprentissage, noter ses jours d'école",
    motsCles: ["apprenti", "apprentie", "apprentissage", "alternance", "alternant", "ecole", "cfa"],
    geste:
      "Sur la ligne du salarié, allumez « En apprentissage », puis touchez « Ajouter ses jours d’école ». " +
      "« Par périodes » : « Ajouter une période » ouvre le mois ; touchez le premier jour puis le dernier, autant de périodes que vous voulez, puis « Ajouter les périodes ». " +
      "« Du » ou « Au » d'une ligne la corrige sur le même mois. « Sur le calendrier » : touchez les jours un à un. " +
      "Ou « Importer le calendrier de l'école » en photo ou en fichier : Cause y lit les jours, vérifiez-les. Puis « Valider ».",
    reserve:
      "Ses jours d'école paraissent au planning dans sa couleur, comme les fériés, et comptent comme travaillés. " +
      "Demande la formule Entreprise, comme les absences.",
    source: SALARIES,
    preuves: ["En apprentissage", "Ajouter ses jours d’école"],
    ailleurs: [
      {
        source: "src/app/reglages/FicheApprenti.tsx",
        preuves: ['"Par périodes"', '"Sur le calendrier"', "Ajouter une période", "Importer le calendrier de l&apos;école", "Vérifiez-les avant de valider.", "Valider"],
      },
      { source: "src/lib/nature-absence.ts", preuves: ['nature === "ecole"'] },
      { source: "src/app/reglages/equipe/page.tsx", preuves: ["apprentissageOuvert={absencesOuvertes}"] },
    ],
  },
  {
    id: "equipe-zones",
    ecran: "Zones de déplacement",
    ou: `${R}, puis « Équipe », puis « Zones de déplacement »`,
    intitule: "Régler les zones de déplacement de mes salariés, leurs indemnités par zone",
    motsCles: ["zone", "zones", "indemnite", "indemnites", "trajet", "km", "kilometres", "msa", "bareme"],
    geste:
      "Choisissez « Paysage » (barème MSA), « Bâtiment » ou « Pas de zones ». Les zones partent du siège, " +
      "à vol d'oiseau. Changez le nom ou les km d'une zone, « Ajouter une zone », ou « Remettre le barème ». " +
      "Tout s'enregistre seul.",
    reserve:
      "Réservé au patron. Modèle à vérifier avec votre comptable. Les zones paraissent ensuite dans " +
      "Jours travaillés et dans le PDF du comptable.",
    source: ZONES,
    preuves: ['titre: "Pas de zones"', 'titre="Départ"', "Les zones partent de", "À vol d’oiseau", "Ajouter une zone", "Remettre le barème", "Modèle à vérifier avec votre comptable."],
    ailleurs: [
      { source: "src/app/reglages/equipe/zones/page.tsx", preuves: ['titre="Zones de déplacement"'] },
      { source: "src/app/reglages/equipe/page.tsx", preuves: ['href="/reglages/equipe/zones"', "Zones de déplacement"] },
      { source: "src/lib/zones-deplacement.ts", preuves: ['nom: "Paysage"', 'sous: "Barème MSA des entreprises du paysage"', 'nom: "Bâtiment"'] },
    ],
  },
  {
    id: "equipe-jours-travailles",
    ecran: "Équipe",
    ou: `${R}, puis « Équipe », paquet « Jours travaillés »`,
    intitule: "Voir et corriger les jours travaillés de mes salariés dans Équipe",
    motsCles: ["jours", "travailles", "pointage", "presence", "presences", "corriger", "mois"],
    geste:
      "Dans « Équipe », sous « Jours travaillés », les flèches changent de mois. Touchez un salarié pour corriger " +
      "ses jours (« − », « + ») et dire « Pourquoi ».",
    reserve: "Paraît dès qu'il y a un salarié. Pour l'envoyer à votre comptable, passez par « Pour mon comptable ».",
    source: "src/app/reglages/equipe/page.tsx",
    preuves: ['titre="Jours travaillés"', 'ou="equipe"'],
    ailleurs: [
      {
        source: "src/app/termines/comptable/jours-travailles/JoursTravailles.tsx",
        preuves: ['aria-label="Le mois d’avant"', 'aria-label="Un jour de moins"', 'aria-label="Un jour de plus"', 'aria-label="Pourquoi"'],
      },
    ],
  },

  // --- Placer mon logo ---------------------------------------------------------
  {
    id: "logo-placer",
    ecran: "Placer mon logo",
    ou: OU_PLACER,
    intitule: "Placer, agrandir ou tourner mon logo sur la page du devis ou de la facture",
    motsCles: ["logo", "placer", "deplacer", "agrandir", "tourner", "position", "bouger", "glisser", "grossir"],
    geste:
      "Choisissez « Devis » ou « Facture », puis « Placer sur la page » : sa première page s'ouvre. Glissez le logo, tirez son coin " +
      "pour l'agrandir, tournez-le à deux doigts, puis « Valider ». « Remettre le logo comme aujourd'hui » le remet à sa place d'avant.",
    reserve: "Réservé au patron. Il faut un devis, ou une facture, déjà fait : le logo se place sur le vôtre.",
    source: PLACER,
    preuves: ["Tirez son coin pour l'agrandir. Tournez-le à deux doigts.", "Remettre le logo comme aujourd&apos;hui", "Faites d'abord un devis : le logo se place sur le vôtre."],
    ailleurs: [
      { source: "src/app/reglages/documents/allure/AllureClient.tsx", preuves: ['href={adresseDe("/reglages/documents/allure/placer", quoi)}', "Placer sur la page"] },
      { source: "src/app/reglages/documents/allure/placer/page.tsx", preuves: ['titre="Placer mon logo"'] },
    ],
  },
  {
    id: "logo-texte",
    ecran: "Placer mon logo",
    ou: OU_PLACER,
    intitule: "Écrire des textes sur la page du devis, les arquer, changer leur police",
    motsCles: ["texte", "phrase", "arquer", "arc", "courber", "slogan", "gras", "italique", "souligne", "surligner", "encadre", "retirer", "supprimer", "remettre"],
    geste:
      "Touchez « Ajouter un texte » et écrivez-le, jusqu'à six. En haut de la page, il est dans l'en-tête ; en bas, sous les lignes. " +
      "Choisissez police, taille, couleur, gras, italique, souligné, alignement. Pour le courber, touchez « Arquer », " +
      "puis glissez vers le haut ou vers le bas. L'interrupteur de chacun le garde ou le retire. Touchez un texte puis « Supprimer le texte » : " +
      "il quitte la page et libère sa place, sa ligne reste barrée avec « Remettre » jusqu'à « Valider ». « Valider » les met sur vos documents.",
    reserve: "Réservé au patron.",
    source: PLACER,
    preuves: ["Ajouter un texte", "Arquer", "Glissez vers le haut ou vers le bas pour arquer le texte.", "libelle={`Garder ${nom.toLowerCase()}`}", "Supprimer le texte", "Remettre"],
    ailleurs: [
      {
        source: "src/app/reglages/documents/allure/placer/OutilsDuTexte.tsx",
        preuves: ['placeholder="Votre texte"', 'aria-label="Police"', 'aria-label="Taille"', 'aria-label="Couleur du texte"', 'aria-label="Surligner"'],
      },
    ],
  },
  {
    id: "logo-fond-de-page",
    ecran: "Placer mon logo",
    ou: OU_PLACER,
    intitule: "Mettre une image ou une photo en fond de page du devis",
    motsCles: ["fond", "filigrane", "image", "transparence", "transparent", "visibilite", "attenuer"],
    geste:
      "Allumez « En fond de page », puis « Choisir une image » (une photo du téléphone convient) ou « Mon logo ». " +
      "Réglez sa « Visibilité » au curseur, glissez-la sur la page, puis « Valider ».",
    reserve: "Réservé au patron. Une photo trop lourde se réduit seule ; PNG, JPEG ou PDF.",
    source: PLACER,
    preuves: ['libelle="Le fond de page"', "En fond de page", '"Choisir une image"', "Mon logo", "Visibilité"],
    ailleurs: [
      { source: "src/components/atlas/logo-pret.ts", preuves: ["reduireJusquAPasser"] },
      { source: "src/lib/allure-documents.ts", preuves: ['export const ACCEPT_LOGO = [...LOGOS_ACCEPTES, "application/pdf"]'] },
    ],
  },

  // --- Abonnement --------------------------------------------------------------
  {
    id: "abonnement-outils-paysage",
    ecran: "Abonnement",
    ou: `${R}, puis « Abonnement »`,
    intitule: "Ajouter les outils de paysage : plan d'arrosage, diagnostic végétal, fiches de chantier",
    motsCles: ["outils", "paysage", "module", "modules", "option", "debloquer", "supplement", "payant"],
    geste:
      `Dans « Abonnement », sur la carte « Ajoutez ${OUTILS.nom} », touchez « Ajouter pour » leur prix, ` +
      "puis le bouton du bas et « Confirmer ». « Retirer » les enlève.",
    reserve: `Réservé au patron. ${OUTILS.prixMensuel} € HT par mois, ou ${OUTILS.prixAnnuel} € HT par an, en plus de la formule.`,
    source: "src/app/reglages/abonnement/BlocDesOutils.tsx",
    preuves: ["Ajoutez ${outils.nom}", "Ajouter pour", "Ajoutés à votre formule", "Retirer"],
    ailleurs: [
      { source: "src/app/reglages/abonnement/ConfirmerLeChangement.tsx", preuves: ['"Ajouter les outils"', '"Confirmer"'] },
      { source: "src/lib/abonnements.ts", preuves: ['nom: "les outils de paysage"'] },
    ],
  },
  {
    id: "abonnement-credits-ia",
    ecran: "Abonnement",
    ou: `${R}, puis « Abonnement »`,
    intitule: "Les crédits IA du mois, et ce qui se passe quand ils sont épuisés",
    motsCles: ["credits", "epuise", "epuises", "quota", "consommation", "plafond", "intelligence", "artificielle"],
    geste:
      "Ouvrez « Abonnement » : sous « Votre abonnement », « Crédits IA du mois » dit en pour cent ce que l'IA a déjà " +
      "employé. Épuisés, Cause IA s'arrête jusqu'au premier du mois suivant : d'ici là, tout s'écrit à la main.",
    reserve: "Ambre quand il en reste peu, rouge une fois épuisés. La formule au-dessus en donne davantage.",
    source: "src/app/reglages/abonnement/CreditsIA.tsx",
    preuves: ['"Crédits IA du mois"', '"Crédits IA épuisés"', "D'ici là, tout s'écrit à la main.", "Il en reste peu jusqu'au"],
    ailleurs: [
      { source: "src/app/reglages/abonnement/page.tsx", preuves: ['titre="Votre abonnement"', "<CreditsIA credits={credits} />"] },
      { source: "src/lib/credits-ia.ts", preuves: ["artisan: 10", "entreprise: 20", "illimite: 60"] },
    ],
  },
];
