/**
 * Mode d'emploi : Les réglages, l'arrivée dans l'application, et l'assistant lui-même.
 *
 * Chaque fiche se prouve contre le code (`scripts/test-mode-emploi.ts`) : la
 * règle, la recherche et le pourquoi vivent dans `src/lib/mode-emploi.ts`.
 */
import type { FicheModeEmploi } from "../mode-emploi";
import { FORMULES } from "../abonnements";

const R = "« Réglages » dans la barre du bas";

export const FICHES_REGLAGES: FicheModeEmploi[] = [
  // --- Arrivée dans l'application -------------------------------------------
  {
    id: "arrivee-creer-compte",
    ecran: "Créer un compte",
    ou: "l'écran d'accueil de Cause, avant d'être connecté",
    intitule: "Créer son compte Cause, s'inscrire",
    motsCles: ["creer", "compte", "inscrire", "inscription", "nouveau", "commencer", "ouvrir", "premier"],
    geste:
      "Sur l'écran d'accueil, touchez « Créer un compte », répondez à chaque question puis « Continuer ». " +
      "« Passer » saute une question facultative. À la fin, touchez « Entrer dans Cause ».",
    reserve: "Si Cause vous envoie un code par e-mail, il faut le saisir avant d'entrer.",
    source: "src/app/bienvenue/page.tsx",
    preuves: ['href="/creer-un-compte"', "Créer un compte"],
    ailleurs: [
      { source: "src/app/creer-un-compte/page.tsx", preuves: ['"Continuer"', "Passer", "Créer mon compte"] },
      { source: "src/app/creer-un-compte/pret/PretClient.tsx", preuves: ["Entrer dans Cause"] },
    ],
  },
  {
    id: "arrivee-code-email",
    ecran: "Créer un compte",
    ou: "juste après la création du compte",
    intitule: "Saisir le code reçu par e-mail, recevoir un nouveau code",
    motsCles: ["code", "email", "mail", "recu", "verification", "verifier", "renvoyer", "chiffres"],
    geste:
      "Tapez les six chiffres reçus par e-mail, puis « Continuer ». Pas reçu, ou le code a expiré ? Touchez « Renvoyer le code ».",
    source: "src/components/atlas/SaisieDuCode.tsx",
    preuves: ["Le code reçu par e-mail", "Renvoyer le code", '"Continuer"'],
    ailleurs: [{ source: "src/app/verifier-email/EcranDuCode.tsx", preuves: ["<SaisieDuCode"] }],
  },
  {
    id: "arrivee-se-connecter",
    ecran: "Connexion",
    ou: "l'écran d'accueil de Cause, avant d'être connecté",
    intitule: "Se connecter, entrer dans Cause avec son adresse et son mot de passe",
    motsCles: ["connecter", "connexion", "entrer", "identifier", "login", "adresse", "passe"],
    geste: "Touchez « Se connecter », écrivez votre adresse et votre mot de passe, puis « Entrer ».",
    source: "src/app/login/FormulaireConnexion.tsx",
    preuves: ['placeholder="Adresse"', 'placeholder="Mot de passe"', '"Entrer"'],
    ailleurs: [{ source: "src/app/bienvenue/page.tsx", preuves: ['href="/login"', "Se connecter"] }],
  },
  {
    id: "arrivee-google-apple",
    ecran: "Connexion",
    ou: "l'écran Connexion, en haut",
    intitule: "Se connecter avec Google ou avec Apple",
    motsCles: ["google", "apple", "connecter", "connexion", "compte", "entrer", "gmail", "icloud"],
    geste: "Sur l'écran Connexion, touchez « Google » ou « Apple ».",
    reserve: "Ces deux boutons n'apparaissent que si votre installation de Cause les propose.",
    source: "src/app/login/BoutonsFournisseurs.tsx",
    preuves: ["entrerAvecAction", "{f.libelle}"],
    ailleurs: [{ source: "src/lib/fournisseurs-connexion.ts", preuves: ['google: "Google"', 'apple: "Apple"'] }],
  },
  {
    id: "arrivee-face-id",
    ecran: "Connexion",
    ou: "l'écran Connexion",
    intitule: "Entrer dans Cause avec Face ID, sans taper le mot de passe",
    motsCles: ["face", "faceid", "empreinte", "entrer", "connecter", "connexion", "sans", "rapide"],
    geste: "Sur l'écran Connexion, touchez « Ouvrir avec Face ID ».",
    reserve:
      "Il faut d'abord avoir enregistré ce téléphone dans « Réglages », puis Mot de passe. " +
      "Le bouton n'apparaît que sur un appareil qui sait le faire.",
    source: "src/app/login/LigneFaceId.tsx",
    preuves: ["Ouvrir avec Face ID"],
  },
  {
    id: "arrivee-documents-legaux",
    ecran: "Avant de commencer",
    ou: "à la première entrée, ou quand un document change",
    intitule: "Accepter les conditions d'utilisation pour entrer",
    motsCles: ["conditions", "accepter", "cgu", "confidentialite", "documents", "legaux", "cocher", "lire"],
    geste:
      "Touchez un document pour le lire en entier, « Fermer » pour revenir, puis « Accepter ». " +
      "Pour partir sans accepter, « Se déconnecter ». Déjà client, « Refuser » mène à vos données, puis à la résiliation remboursée.",
    reserve: "Cause ne s'ouvre pas tant que les documents ne sont pas acceptés.",
    source: "src/app/documents-legaux/formulaire.tsx",
    preuves: ['"Accepter"', "Fermer", "Se déconnecter", "Refuser"],
    ailleurs: [{ source: "src/app/documents-legaux/page.tsx", preuves: ["Avant de commencer"] }],
  },
  // --- Réglages : l'écran lui-même --------------------------------------------
  {
    id: "reglages-se-deconnecter",
    ecran: "Réglages",
    ou: `${R}, tout en bas de la liste`,
    intitule: "Se déconnecter de ce téléphone",
    motsCles: ["deconnecter", "deconnexion", "sortir", "quitter", "fermer", "session", "partir"],
    geste: "Touchez « Se déconnecter » en bas des réglages, puis encore « Se déconnecter » pour confirmer.",
    source: "src/app/reglages/SeDeconnecter.tsx",
    preuves: ["Se déconnecter", "Annuler"],
    ailleurs: [{ source: "src/app/reglages/page.tsx", preuves: ["<SeDeconnecter"] }],
  },
  {
    // Sa demande du 28 décembre 2026 : « Connecte les deux pages ». Une fois
    // entré, seule la porte y menait.
    id: "reglages-pages-legales",
    ecran: "Réglages",
    ou: `${R}, tout en bas`,
    intitule: "Relire les conditions d'utilisation ou la politique de confidentialité",
    motsCles: ["relire", "conditions", "utilisation", "cgu", "confidentialite", "politique", "donnees", "legal", "legales", "rgpd"],
    geste: "En bas de Réglages, sous « Se déconnecter », touchez « Conditions d’utilisation » ou « Politique de confidentialité ». « Retour » y ramène.",
    source: "src/app/reglages/page.tsx",
    preuves: ['href="/conditions-utilisation.html"', 'href="/confidentialite.html"', "Conditions d’utilisation", "Politique de confidentialité"],
    ailleurs: [{ source: "public/retour.js", preuves: ["history.back()"] }],
    lieu: true,
  },
  {
    id: "reglages-version",
    ecran: "Réglages",
    ou: `${R}, tout en bas`,
    intitule: "Voir quelle version de Cause tourne",
    motsCles: ["version", "numero", "mise", "jour", "correctif", "corrections", "derniere"],
    geste: "Descendez tout en bas de « Réglages » : la ligne « Version » donne la date et le numéro servis.",
    reserve: "Cette ligne n'existe que sur un espace d'essai : l'application en ligne ne la montre pas.",
    source: "src/app/reglages/page.tsx",
    preuves: ["Version", "estBancDEssai() ? versionEtRetard() : null"],
    lieu: true,
  },
  {
    id: "reglages-chercher-corrections",
    ecran: "Réglages",
    ou: `${R}, tout en bas, sous Version`,
    intitule: "Récupérer les dernières corrections de Cause",
    motsCles: ["corrections", "mise", "jour", "mettre", "chercher", "nouvelle", "version", "recuperer"],
    geste: "Touchez « Chercher les dernières corrections » sous la ligne Version.",
    reserve: "Ce bouton n'existe que sur un espace d'essai, et seulement pour le patron. Rien n'est effacé.",
    source: "src/app/reglages/BoutonMiseAJour.tsx",
    preuves: ["Chercher les dernières corrections"],
    ailleurs: [{ source: "src/app/reglages/page.tsx", preuves: ['role === "proprietaire" && ('] }],
  },
  {
    id: "reglages-reserve-patron",
    ecran: "Réglages",
    ou: R,
    intitule: "Pourquoi un salarié ne voit pas les tarifs ou l'entreprise dans les réglages",
    motsCles: ["salarie", "voir", "vois", "voit", "tarifs", "droits", "reserve", "patron", "manque"],
    geste:
      "Ces rubriques appartiennent au patron. Il peut changer votre rôle dans « Réglages », puis Équipe.",
    source: "src/app/reglages/RubriqueReservee.tsx",
    preuves: ["Ces réglages appartiennent au patron de l&apos;entreprise."],
    ailleurs: [{ source: "src/app/reglages/page.tsx", preuves: ["Le reste de l&apos;entreprise n&apos;est pas ici"] }],
  },
  // --- Mes tarifs -------------------------------------------------------------
  {
    id: "reglages-tarifs",
    ecran: "Mes tarifs",
    ou: `${R}, puis Tarifs & catalogue`,
    intitule: "Ajouter, corriger ou retirer un tarif",
    motsCles: ["tarif", "tarifs", "prix", "ajouter", "modifier", "supprimer", "retirer", "unite", "catalogue"],
    geste:
      "Touchez « Ajouter un tarif », écrivez le nom et le prix, puis touchez l'unité. " +
      "Pour corriger un tarif, touchez sa ligne : elle s'ouvre. « Retirer » est en bas de la ligne ouverte, « Fermer » la replie.",
    reserve: "Chaque case s'enregistre dès que vous la quittez. Après un retrait, « Annuler » reste un instant en bas.",
    source: "src/app/reglages/ReglagesClient.tsx",
    preuves: ["Ajouter un tarif", "Nom du tarif", "Prix du tarif", "Retirer", "Fermer", "TiroirDesRetires"],
    ailleurs: [{ source: "src/components/atlas/ChoixUnite.tsx", preuves: ['aria-label="Unité du tarif"', "Une autre unité"] }],
  },
  {
    id: "reglages-tarifs-importer",
    ecran: "Mes tarifs",
    ou: `${R}, puis Tarifs & catalogue`,
    intitule: "Importer ses prix depuis un fichier Excel ou CSV",
    motsCles: ["importer", "import", "excel", "csv", "fichier", "tableur", "liste", "tarifs", "charger"],
    geste:
      "Sous « Ajouter un tarif », touchez « Reprendre mes prix d'un fichier Excel ou CSV ». " +
      "Vérifiez ce que Cause ajouterait, puis « Enregistrer ces tarifs ».",
    reserve: "Rien n'est enregistré avant « Enregistrer ces tarifs ». « Annuler » laisse vos tarifs tels quels.",
    source: "src/app/reglages/ImportTarifs.tsx",
    preuves: ["Reprendre mes prix d'un fichier Excel ou CSV", "Enregistrer ces tarifs", "Annuler"],
  },
  {
    // Sa demande du 15 décembre 2026 : *« à chaque fois qu'il y a une tâche
    // qu'elle ne connaît pas, elle crée une catégorie avec un prix »*, à l'écrit
    // puis à la dictée.
    id: "reglages-tarifs-appris",
    ecran: "Mes tarifs",
    ou: `${R}, puis Tarifs & catalogue`,
    intitule: "Un prix écrit ou dicté sur un devis devient un tarif",
    motsCles: ["categorie", "nouveau", "creer", "cree", "apprend", "retient", "automatique", "dicte", "dictee", "devis", "tarif", "prix", "grille", "inscrit", "remplace"],
    geste:
      "Écrivez ou dictez son prix sur un devis : un travail que vos tarifs ne connaissent pas y entre, " +
      "au prix de l'unité (30 m² pour 1 500 € donnent 50 € le m²).",
    reserve:
      "Un tarif que vous avez posé vous-même ne bouge pas, un tarif retiré ne revient pas : le prix dit ne vaut alors que pour ce devis. " +
      "L'abattage, la fente, la souche, les grumes et la haie s'inscrivent dans Mes prix, à la case de la façon et du diamètre dits. " +
      "La main d'œuvre et un prix d'achat ne créent pas de tarif.",
    source: "src/lib/tarif-depuis-devis.ts",
    preuves: ['geste: "creer"', 'raison: "son tarif"', 'raison: "tarif retiré"', 'raison: "apprise dans sa grille"'],
    ailleurs: [
      { source: "src/server/services/apprendre-de-la-ligne.ts", preuves: ['["tarif", () => apprendreTarif(ctx, ligne)]'] },
      { source: "src/server/chiffrage/appliquer-proposition.ts", preuves: ["if (proposee.dicte) await apprendreDeLaLigne(ctx, ligne);"] },
      { source: "src/lib/grille-prix.ts", preuves: ["export function techniqueDite(", "export function techniqueDeLAbattage("] },
      {
        source: "src/app/chantiers/[id]/devis-complet/actions.ts",
        preuves: ["await apprendreDeLaLigne(ctx, ligne);", "await apprendreDeLaLigne(ctx, ajoutee);"],
      },
    ],
  },
  // --- Mes prix et mes mesures ------------------------------------------------
  {
    id: "reglages-prix-case",
    ecran: "Mes prix",
    ou: `${R}, puis Tarifs & catalogue, puis Mes prix`,
    intitule: "Remplir ou effacer un prix dans la grille (abattage, dessouchage, haie)",
    motsCles: ["grille", "case", "diametre", "hauteur", "abattage", "dessouchage", "remplir", "montant", "effacer"],
    geste:
      "Touchez la ligne du diamètre voulu, écrivez le montant, puis « Fermer ». " +
      "Pour l'abattage, touchez d'abord la façon de faire pour ouvrir ses lignes. Videz le prix pour l'effacer.",
    reserve: "Une case vide reste une question : Cause vous la posera sur le chantier.",
    source: "src/app/reglages/prix/GrillesPrixClient.tsx",
    preuves: ["Sans prix", "aria-expanded={deplie}", "onBlur={(e) => valider(e.currentTarget.value)}", "Fermer"],
  },
  {
    id: "reglages-prix-retirer-travail",
    ecran: "Mes prix",
    ou: `${R}, puis Tarifs & catalogue, puis Mes prix`,
    intitule: "Retirer un travail ou une tranche de la grille des prix",
    motsCles: ["retirer", "supprimer", "enlever", "travail", "tranche", "grille", "croix", "prix"],
    geste:
      "Touchez « Retirer » au bout du titre du travail. Pour une tranche, ouvrez une de ses lignes, puis " +
      "« Retirer la tranche ». « Annuler » la remet aussitôt.",
    reserve: "Les prix posés ne sont pas effacés : ils reviennent si vous remettez le travail.",
    source: "src/app/reglages/prix/GrillesPrixClient.tsx",
    preuves: ["Retirer le travail", "Retirer la tranche"],
    ailleurs: [{ source: "src/components/atlas/TiroirDesRetires.tsx", preuves: ["Annuler"] }],
  },
  {
    id: "reglages-facon-abattre",
    ecran: "Mes prix",
    ou: `${R}, puis Tarifs & catalogue, puis Mes prix, sous l'abattage`,
    intitule: "Ajouter une façon d'abattre (abattage par câble, démontage)",
    motsCles: ["facon", "abattre", "abattage", "technique", "cable", "demontage", "ajouter", "methode"],
    geste: "Sous l'abattage, touchez « Ajouter une façon d'abattre », écrivez son nom, puis « Ajouter ».",
    source: "src/app/reglages/prix/GrillesPrixClient.tsx",
    preuves: ["Ajouter une façon d'abattre", "Nom de la façon d'abattre"],
    ailleurs: [{ source: "src/components/atlas/reglages/LignesSoignees.tsx", preuves: ['libelle = "Ajouter"'] }],
  },
  {
    id: "reglages-mesures",
    ecran: "Mes mesures",
    ou: `${R}, puis Tarifs & catalogue, puis Mes prix, puis « Mes mesures »`,
    intitule: "Régler les tranches de diamètre et de hauteur des grilles de prix",
    motsCles: ["mesures", "tranche", "tranches", "diametre", "hauteur", "cm", "borne", "ajouter", "retirer"],
    geste:
      "Touchez « Mes mesures », puis « Ajouter un diamètre » ou « Ajouter une hauteur ». " +
      "Écrivez de et à, puis « Ajouter ». Pour retirer une tranche, touchez sa croix.",
    reserve: "Laissez « à » vide pour dire « et plus ». Retirer une tranche n'efface aucun prix, et « Annuler » la remet.",
    source: "src/app/reglages/prix/mesures/MesMesuresClient.tsx",
    preuves: ["Ajouter un diamètre", "Ajouter une hauteur", "Ajouter", "Annuler"],
    ailleurs: [
      { source: "src/app/reglages/prix/GrillesPrixClient.tsx", preuves: ['href="/reglages/prix/mesures"', "Mes mesures"] },
      { source: "src/app/reglages/prix/mesures/page.tsx", preuves: ["n&apos;efface aucun prix"] },
    ],
  },
  // --- Mon entreprise -------------------------------------------------------
  {
    id: "reglages-forme-juridique",
    ecran: "Mon entreprise",
    ou: `${R}, puis Mon entreprise`,
    intitule: "Choisir la forme juridique, le capital et la ville du RCS",
    motsCles: ["forme", "juridique", "sasu", "eurl", "sarl", "capital", "rcs", "societe", "statut"],
    geste:
      "Touchez « Forme juridique » et choisissez dans la liste, ou « À écrire vous-même ». " +
      "Pour une société, remplissez ensuite « Capital social » et « Ville du RCS ».",
    source: "src/app/reglages/identite/ChampFormeJuridique.tsx",
    preuves: ["Forme juridique", "À écrire vous-même"],
    ailleurs: [{ source: "src/app/reglages/identite/IdentiteClient.tsx", preuves: ["Capital social", "Ville du RCS"] }],
  },
  {
    id: "reglages-metier",
    ecran: "Mon entreprise",
    ou: `${R}, puis Mon entreprise`,
    intitule: "Dire mon métier",
    motsCles: ["metier", "paysagiste", "elagueur", "jardinier", "activite", "artisan", "profession"],
    // Ses réponses du 27 décembre 2026 : « mets un bandeau déroulant avec
    // paysagiste, élagueur, jardinier et tu mets tous les autres métiers ».
    geste:
      "Touchez « Votre métier », sous le nom de l'entreprise, et choisissez dans la liste : paysagiste, élagueur et jardinier en tête, " +
      "puis tous les métiers de l'artisanat, « Autre métier » en dernier. « Chercher un métier », en tête de la liste, la réduit à ce que vous tapez. " +
      "Il est enregistré dès le choix.",
    reserve:
      "La ligne « Ajouter son hivernage » des fiches clients paraît seulement pour un paysagiste, un élagueur ou un jardinier, " +
      "ou sans métier choisi.",
    source: "src/app/reglages/identite/IdentiteClient.tsx",
    preuves: ['libelle="Votre métier"', "enregistrer({ metier: m })"],
    ailleurs: [
      { source: "src/components/atlas/reglages/BandeauDesMetiers.tsx", preuves: ["Paysagiste, élagueur, jardinier…", 'placeholder: "Chercher un métier"'] },
      { source: "src/lib/metiers.ts", preuves: ['"Autre métier"'] },
    ],
  },
  {
    id: "reglages-mentions-legales",
    ecran: "Mon entreprise",
    ou: `${R}, puis Mon entreprise, paquet Sur vos papiers`,
    intitule: "Choisir où s'impriment la forme juridique, le capital et le RCS",
    motsCles: ["mentions", "legales", "imprimer", "capital", "rcs", "forme", "position", "nom", "bas"],
    geste: "Dans « Sur vos papiers », touchez « Sous le nom » ou « En bas, avec le SIRET ». Le choix ne se montre que pour une société.",
    // « Ne pas les imprimer » est parti le 3 octobre 2026 (son choix 4A) : la
    // loi les veut sur chaque pièce (C. com. R526-27, R123-237).
    reserve: "Elles s'impriment toujours : la loi les exige.",
    source: "src/app/reglages/identite/IdentiteClient.tsx",
    preuves: ["Sur vos papiers", "Sous le nom", "En bas, avec le SIRET"],
  },
  {
    id: "reglages-regime-tva",
    ecran: "Mon entreprise",
    ou: `${R}, puis Mon entreprise, paquet Votre TVA`,
    intitule: "Dire si je facture la TVA ou si je suis en franchise, mon numéro de TVA",
    motsCles: ["tva", "franchise", "assujetti", "assujettie", "regime", "293", "intracommunautaire", "numero", "auto", "entrepreneur", "micro", "sans tva"],
    geste:
      "Dans « Votre TVA », touchez « Franchise en base » ou « Assujettie ». " +
      "Assujettie : écrivez votre numéro de TVA intracommunautaire dessous.",
    source: "src/app/reglages/identite/IdentiteClient.tsx",
    preuves: ["Votre TVA", "Franchise en base", "Assujettie", "Numéro de TVA intracommunautaire"],
  },
  {
    id: "reglages-tva-rythme",
    ecran: "Mon entreprise",
    ou: `${R}, puis Mon entreprise, paquet Votre TVA`,
    intitule: "Déclarer sa TVA tous les mois ou tous les trimestres",
    motsCles: ["tva", "declarer", "mensuelle", "trimestrielle", "trimestre", "mois", "rythme", "periode"],
    geste: "Dans « Votre TVA », touchez « Tous les mois » ou « Tous les trimestres ».",
    reserve: "Seulement pour une entreprise assujettie.",
    source: "src/app/reglages/PeriodiciteTva.tsx",
    preuves: ["Tous les mois", "Tous les trimestres"],
    ailleurs: [{ source: "src/app/reglages/identite/page.tsx", preuves: ["<PeriodiciteTvaReglage"] }],
  },
  {
    id: "reglages-tva-exigibilite",
    ecran: "Mon entreprise",
    ou: `${R}, puis Mon entreprise, paquet Votre TVA`,
    intitule: "Choisir quand je reverse la TVA : au paiement du client ou à l'envoi de la facture",
    motsCles: ["tva", "debits", "exigible", "exigibilite", "reverser", "reverse", "impots", "moment"],
    geste:
      "Sous « Je reverse ma TVA aux impôts », touchez « Le mois où mon client me paie » " +
      "ou « Le mois où j'envoie la facture ».",
    reserve:
      "Pour vos prestations : une vente de biens compte le mois de sa facture. " +
      "Ce choix doit correspondre à ce que les impôts savent de vous : votre comptable vous le dit.",
    source: "src/app/reglages/ExigibiliteTva.tsx",
    preuves: ["Je reverse ma TVA aux impôts", "Le mois où mon client me paie", "Le mois où j'envoie la facture"],
    ailleurs: [{ source: "src/app/reglages/identite/page.tsx", preuves: ["<ExigibiliteTva"] }],
  },
  {
    id: "reglages-telephone",
    ecran: "Mon entreprise",
    ou: `${R}, puis Mon entreprise`,
    intitule: "Changer le téléphone et l'e-mail de l'entreprise, l'indicatif du pays",
    motsCles: ["telephone", "numero", "portable", "indicatif", "pays", "belgique", "suisse", "email", "mail"],
    geste:
      "Écrivez le numéro sous « Téléphone ». Pour un autre pays, touchez le drapeau à gauche et choisissez l'indicatif. " +
      "L'e-mail se corrige juste dessous.",
    source: "src/app/reglages/identite/ChampTelephone.tsx",
    preuves: ["Téléphone", "Numéro de téléphone", "Indicatif :"],
    ailleurs: [{ source: "src/app/reglages/identite/IdentiteClient.tsx", preuves: ['etiquette="Adresse e-mail"'] }],
  },
  {
    id: "reglages-iban",
    ecran: "Mon entreprise",
    ou: `${R}, puis Mon entreprise, bloc Pour être payé`,
    intitule: "Changer l'IBAN et le titulaire du compte bancaire",
    motsCles: ["iban", "rib", "banque", "bancaire", "compte", "titulaire", "virement", "coordonnees", "payer"],
    geste:
      "Dans « Pour être payé », corrigez l'IBAN ou le titulaire du compte. " +
      "Cause redemande votre mot de passe : tapez-le, puis « Continuer ».",
    source: "src/app/reglages/identite/IdentiteClient.tsx",
    preuves: ["Pour être payé", 'data-atlas="plage-iban"', "Titulaire du compte"],
    ailleurs: [{ source: "src/components/atlas/DemanderPreuve.tsx", preuves: ["Vérifiez que c&apos;est bien vous"] }],
  },
  {
    id: "reglages-iban-prevenir",
    ecran: "Mon entreprise",
    ou: `${R}, puis Mon entreprise, après un changement d'IBAN`,
    intitule: "Prévenir les clients dont la facture porte l'ancien IBAN",
    motsCles: ["iban", "ancien", "prevenir", "client", "facture", "changement", "banque", "sms"],
    geste: "Sur chaque facture listée, touchez « Prévenir », puis « Par SMS », « Par WhatsApp » ou « Par e-mail ».",
    reserve: "Seules les factures envoyées et pas encore réglées sont listées. « Plus tard » ferme l'écran sans rien envoyer.",
    source: "src/components/atlas/AlerteAncienIban.tsx",
    preuves: ["Prévenir", "Par SMS", "Par WhatsApp", "Par e-mail"],
    ailleurs: [{ source: "src/app/reglages/identite/IdentiteClient.tsx", preuves: ["Votre IBAN a changé", "Plus tard"] }],
  },
  {
    id: "reglages-decennale",
    ecran: "Mon entreprise",
    ou: `${R}, puis Mon entreprise, bloc Assurance décennale`,
    intitule: "Renseigner son assurance décennale",
    motsCles: ["assurance", "decennale", "assureur", "contrat", "attestation", "couverture", "garantie"],
    geste: "Dans « Assurance décennale », remplissez « Assureur », « N° de contrat » et « Couverture géographique ».",
    reserve: "Sans assureur, vos devis partent sans une mention que la loi y attend.",
    source: "src/app/reglages/identite/IdentiteClient.tsx",
    preuves: ["Assurance décennale", 'etiquette="Assureur"', "N° de contrat", "Couverture géographique"],
  },
  {
    id: "reglages-mediateur",
    ecran: "Mon entreprise",
    ou: `${R}, puis Mon entreprise, bloc Médiateur de la consommation`,
    intitule: "Renseigner son médiateur de la consommation",
    motsCles: ["mediateur", "mediation", "consommation", "litige", "obligatoire", "particulier"],
    geste: "Dans « Médiateur de la consommation », écrivez son nom, puis son adresse ou son site.",
    reserve: "Obligatoire dès que vous travaillez pour des particuliers.",
    source: "src/app/reglages/identite/IdentiteClient.tsx",
    preuves: ["Médiateur de la consommation", 'etiquette="Adresse ou site"'],
  },
  {
    id: "reglages-preuve-mot-de-passe",
    ecran: "Réglages",
    ou: "une fenêtre « Vérifiez que c'est bien vous »",
    intitule: "Cause me redemande mon mot de passe",
    motsCles: ["redemande", "verifiez", "bien", "vous", "passe", "securite", "confirmer", "pourquoi"],
    geste: "Tapez votre mot de passe, puis « Continuer ».",
    reserve: "Il est demandé pour changer l'IBAN, enregistrer ou retirer Face ID, et télécharger vos données.",
    source: "src/components/atlas/DemanderPreuve.tsx",
    preuves: ["Vérifiez que c&apos;est bien vous", "Votre mot de passe", '"Continuer"'],
  },
  // --- Devis & factures -----------------------------------------------------
  {
    id: "reglages-documents",
    ecran: "Ce qui s'imprime",
    ou: `${R}, puis Devis & factures, puis Ce qui s'imprime sur le devis`,
    intitule: "Régler la validité d'un devis, l'acompte, le délai de paiement",
    motsCles: ["validite", "acompte", "delai", "paiement", "jours", "pourcentage", "condition", "devis", "facture"],
    geste:
      "Ouvrez « Ce qui s'imprime sur le devis », allumez l'interrupteur de la ligne voulue, puis écrivez le chiffre : " +
      "« Durée de validité », « Acompte » ou « Délai de paiement ».",
    reserve: "Les documents déjà faits ne changent pas.",
    source: "src/app/reglages/documents/conditions/ConditionsClient.tsx",
    preuves: ["Durée de validité", "Acompte", "Délai de paiement"],
    ailleurs: [{ source: "src/lib/rubriques-reglages.ts", preuves: ["Ce qui s'imprime sur le devis"] }],
  },
  {
    id: "reglages-moyens-paiement",
    ecran: "Ce qui s'imprime",
    ou: `${R}, puis Devis & factures, puis Ce qui s'imprime sur le devis`,
    intitule: "Dire quels moyens de paiement j'accepte (virement, chèque, espèces)",
    motsCles: ["moyens", "paiement", "virement", "cheque", "especes", "accepte", "regler", "payer"],
    geste:
      "Allumez « Moyens de paiement acceptés », puis touchez « Virement et chèque », « Virement seulement » " +
      "ou « Virement, chèque, espèces ».",
    source: "src/app/reglages/documents/conditions/ConditionsClient.tsx",
    preuves: ["Moyens de paiement acceptés"],
    ailleurs: [{ source: "src/lib/modalites-paiement.ts", preuves: ["Virement et chèque", "Virement seulement", "Virement, chèque, espèces"] }],
  },
  {
    id: "reglages-penalites",
    ecran: "Ce qui s'imprime",
    ou: `${R}, puis Devis & factures, puis Ce qui s'imprime sur le devis`,
    intitule: "Afficher les pénalités de retard sur le devis",
    motsCles: ["penalites", "retard", "indemnite", "40", "rappeler", "devis", "mentions"],
    geste: "Allumez « Rappeler les pénalités sur le devis ».",
    reserve: "Sur la facture, elles s'impriment toujours : elles ne se coupent pas.",
    source: "src/app/reglages/documents/conditions/ConditionsClient.tsx",
    preuves: ["Rappeler les pénalités sur le devis", "Mentions légales de la facture"],
  },
  {
    id: "reglages-texte-pied",
    ecran: "Ce qui s'imprime",
    ou: `${R}, puis Devis & factures, puis Ce qui s'imprime sur le devis`,
    intitule: "Ajouter un texte en bas de tous mes devis",
    motsCles: ["texte", "bas", "pied", "phrase", "ajouter", "remarque", "reserve", "mention", "documents"],
    geste: "Allumez « Texte en bas de vos documents » et écrivez votre phrase dans la case.",
    source: "src/app/reglages/documents/conditions/ConditionsClient.tsx",
    preuves: ["Texte en bas de vos documents", "Sous réserve d'accès au chantier."],
  },
  {
    id: "reglages-cgv",
    ecran: "Ce qui s'imprime",
    ou: `${R}, puis Devis & factures, puis Ce qui s'imprime sur le devis`,
    intitule: "Mettre ses conditions générales de vente sur le devis",
    motsCles: ["cgv", "conditions", "generales", "vente", "reglement", "contrat", "imprimer", "devis"],
    geste:
      "Allumez « Conditions générales de vente et de règlement » : un texte est proposé. Touchez « Lire et modifier » pour le corriger.",
    reserve: "Les crochets restants se remplissent depuis Mon entreprise. Elles s'impriment après le bon pour accord.",
    source: "src/app/reglages/documents/conditions/ConditionsClient.tsx",
    preuves: ["Conditions générales de vente et de règlement", "Imprimées après le bon pour accord", "Lire et modifier", "à remplir dans"],
  },
  {
    id: "reglages-message-client",
    ecran: "Mon message au client",
    ou: `${R}, puis Devis & factures, puis Mon message au client`,
    intitule: "Changer le message qui part avec un devis, une facture ou un retour d'intervention",
    motsCles: ["message", "texte", "envoi", "envoye", "sms", "mail", "accompagne", "modifier", "changer", "politesse"],
    geste:
      "Ouvrez « Mon message au client », touchez le document voulu : son message s'ouvre. Corrigez-le, puis « Enregistrer ». " +
      "« Remettre le message de Cause » revient au texte d'origine.",
    reserve: "Les mots en doré se remplissent seuls. Le lien et le mot du document ne peuvent pas être retirés.",
    source: "src/app/reglages/documents/message/MessagesClient.tsx",
    preuves: ["Ce que j'envoie avec un devis", "Ce que j'envoie avec une facture", "Remettre le message de Cause"],
    ailleurs: [{ source: "src/components/atlas/BarreEnregistrer.tsx", preuves: ['"Enregistrer"'] }],
  },
  {
    id: "reglages-numero",
    ecran: "Le numéro de mes documents",
    ou: `${R}, puis Devis & factures, puis Le numéro de mes documents`,
    intitule: "Choisir la forme du numéro des devis et des factures",
    motsCles: ["numero", "numerotation", "format", "annee", "compteur", "facture", "devis", "chiffres"],
    geste: "Ouvrez « Le numéro de mes documents » et touchez la forme voulue, par exemple « Année et 4 chiffres ».",
    reserve: "Vos documents déjà émis gardent leur numéro.",
    source: "src/app/reglages/documents/numero/NumeroClient.tsx",
    preuves: ["Vos documents déjà émis gardent leur numéro.", "Ce que ça donne"],
    ailleurs: [{ source: "src/lib/numero-documents.ts", preuves: ['nom: "Année et 4 chiffres"'] }],
  },
  {
    id: "reglages-logo",
    ecran: "L'allure de mes devis",
    ou: `${R}, puis Devis & factures, puis L'allure de mes devis`,
    intitule: "Mettre, changer ou retirer ses logos sur les devis et factures",
    motsCles: ["logo", "logos", "plusieurs", "image", "marque", "entete", "mettre", "changer", "retirer", "ajouter"],
    geste: "Touchez « Ajouter un logo ». Chacun se remplace par « Changer » ou s'enlève par « Retirer ». Touchez ensuite « Valider ».",
    reserve: "Quatre logos au plus. PNG ou JPEG, 1,5 Mo au plus.",
    source: "src/app/reglages/documents/allure/AllureClient.tsx",
    preuves: ['libelle="Ajouter un logo"', "Changer", "Retirer", "Quatre logos au plus.", "PNG ou JPEG, 1,5 Mo au plus."],
  },
  {
    id: "reglages-allure-couleurs",
    ecran: "L'allure de mes devis",
    ou: `${R}, puis Devis & factures, puis L'allure de mes devis`,
    intitule: "Changer la police et les couleurs de mes devis et factures",
    motsCles: ["police", "ecriture", "couleur", "fond", "accent", "allure", "devis", "facture", "style"],
    geste:
      "Touchez la police voulue, puis choisissez le « Fond de page » et la « Couleur d'accent ». " +
      "« Revenir aux réglages d'aujourd'hui » annule tout.",
    reserve: "Rien ne change sur vos documents avant « Valider ».",
    source: "src/app/reglages/documents/allure/AllureClient.tsx",
    preuves: ['titre="Fond de page"', "titre=\"Couleur d'accent\"", "Revenir aux réglages d&apos;aujourd&apos;hui"],
  },
  {
    id: "reglages-allure-facture",
    ecran: "L'allure de mes devis",
    ou: `${R}, puis Devis & factures, puis L'allure de mes devis`,
    intitule: "Donner à la facture la même allure que le devis, ou la sienne",
    motsCles: ["meme", "chose", "pareil", "identique", "copier", "allure", "valider"],
    geste:
      "Touchez « La même chose pour la facture » : elle reprend les logos, les places, les couleurs, la police, le fond et le tableau du devis. " +
      "Pour la régler à part, touchez « Facture » au-dessus de l'aperçu. « Valider les deux » met le tout sur vos documents.",
    reserve: "Réservé au patron. Les factures déjà envoyées ne changent pas.",
    source: "src/app/reglages/documents/allure/AllureClient.tsx",
    preuves: ['"La même chose pour la facture"', '{ valeur: "facture", repere: "allure-document-facture", contenu: "Facture" }'],
    ailleurs: [{ source: "src/lib/reglages-du-papier.ts", preuves: ['"Valider les deux"'] }],
  },
  {
    id: "reglages-allure-tableau",
    ecran: "Votre tableau",
    ou: `${R}, puis Devis & factures, puis L'allure de mes devis, puis « Un tableau en cases »`,
    intitule: "Mettre son devis ou sa facture en tableau, régler ses colonnes, leurs intitulés, la case TVA et la référence des lignes",
    motsCles: ["tableau", "cases", "colonne", "colonnes", "intitule", "largeur", "hauteur", "tva", "reference", "forme", "case"],
    geste:
      "Dans « L’allure de mes devis », touchez « Un tableau en cases » : votre devis s'ouvre en tableau. Choisissez la partie, " +
      "touchez un intitulé, sur la page ou dans la bande, pour le réécrire, changer ce qu'il montre ou le retirer. Tirez un trait pour " +
      "élargir, la barre pour la hauteur. « Ajouter une colonne » aux lignes, « Ajouter une case » en haut et aux totaux, « Retirer la case TVA », " +
      "puis « Valider ». « Garder la forme Cause » revient au devis de Cause, " +
      "et « Remettre le tableau » vous rend le vôtre jusqu'à « Valider ». Pour la facture, touchez « Facture » au-dessus de l'aperçu : " +
      "« Comme le devis » suit le tableau du devis, « Un tableau en cases » lui en donne un à elle. Une colonne « Réf. » montre une case " +
      "« Réf. » sur les lignes du devis et de la facture : vous y tapez la référence de l'article.",
    reserve:
      "Réservé au patron. Il faut un devis déjà fait, une facture pour celui de la facture : le tableau se règle sur le vôtre. " +
      "Les factures déjà envoyées gardent le tableau qu'elles avaient.",
    source: "src/app/reglages/documents/allure/tableau/TableauClient.tsx",
    preuves: [
      "Touchez un intitulé pour le réécrire. Tirez un trait pour élargir, la barre pour la hauteur.",
      "Ajouter une {MOT_DE_LA_PARTIE[partie]}",
      'cases: "case", lignes: "colonne", tva: "colonne", totaux: "case"',
      '"Remettre la case TVA" : "Retirer la case TVA"',
      "Garder la forme Cause",
      '"Remettre le tableau" : "Un tableau en cases"',
      "Retirer la {MOT_DE_LA_PARTIE[partie]}",
      "onClick={toucherLaPage}",
      "Faites d'abord un devis : le tableau se règle sur le vôtre.",
      "Faites d'abord une facture : le tableau se règle sur la vôtre.",
    ],
    ailleurs: [
      { source: "src/app/reglages/documents/allure/AllureClient.tsx", preuves: ['titre="Un tableau en cases"', 'titre="Forme Cause"', 'titre="Comme le devis"'] },
      { source: "src/lib/tableau-en-cases.ts", preuves: ["export const montreLaReference"] },
      { source: "src/app/reglages/documents/allure/tableau/page.tsx", preuves: ['titre="Votre tableau"'] },
    ],
  },
  // --- Équipe ---------------------------------------------------------------
  {
    id: "reglages-donner-acces",
    ecran: "Équipe",
    ou: `${R}, puis Équipe`,
    intitule: "Ajouter un salarié, lui donner un accès à Cause",
    motsCles: ["ajouter", "salarie", "salaries", "employe", "ouvrier", "acces", "inviter", "compte", "gars"],
    geste:
      "Ouvrez « Équipe », puis « Donner un accès ». Choisissez d'abord son rôle, puis remplissez nom, adresse e-mail, " +
      "mot de passe et sa confirmation, et touchez « Créer le compte ».",
    source: "src/app/reglages/equipe/QuiAAcces.tsx",
    preuves: ['href="/reglages/equipe/nouveau"', "Donner un accès"],
    ailleurs: [
      {
        source: "src/app/reglages/equipe/nouveau/NouveauCompte.tsx",
        preuves: [
          "<ChoixRole titre",
          "Son compte",
          'etiquette="Adresse e-mail"',
          'etiquette="Confirmer le mot de passe"',
          "Créer le compte",
        ],
      },
    ],
  },
  {
    id: "reglages-role",
    ecran: "Équipe",
    ou: `${R}, puis Équipe, Accès`,
    intitule: "Changer le rôle d'une personne (patron, facturation, commercial, salarié)",
    motsCles: ["role", "droits", "permission", "facturation", "commercial", "salarie", "patron", "changer"],
    geste: "Dans « Accès », touchez la personne, puis le rôle voulu : Patron, Facturation, Commercial ou Salarié.",
    reserve: "Sous les rôles, deux plages disent ce que la personne pourra faire, et ce qu'elle ne pourra pas.",
    source: "src/app/reglages/equipe/QuiAAcces.tsx",
    preuves: ["Accès", "<ChoixRole"],
    ailleurs: [
      { source: "src/app/reglages/equipe/ChoixRole.tsx", preuves: ["libelleRole(role)", "Pourra", "Ne pourra pas"] },
      { source: "src/lib/acces-roles.ts", preuves: ['return "Patron"', 'return "Facturation"', 'return "Commercial"', 'return "Salarié"'] },
    ],
  },
  {
    id: "reglages-portee-planning",
    ecran: "Équipe",
    ou: `${R}, puis Équipe, Accès`,
    intitule: "Choisir ce qu'un salarié voit du planning",
    motsCles: ["salarie", "planning", "equipe", "tout", "sienne", "limiter", "cacher", "portee"],
    geste: "Touchez le salarié dans « Accès », puis « Tout le planning » ou « Son équipe » et choisissez laquelle.",
    reserve: "Ne s'affiche que pour une personne au rôle Salarié.",
    source: "src/app/reglages/equipe/QuiAAcces.tsx",
    preuves: ["Ce qu&apos;il voit du planning", "Tout le planning", "Son équipe"],
  },
  {
    id: "reglages-retirer-acces",
    ecran: "Équipe",
    ou: `${R}, puis Équipe, Accès`,
    intitule: "Retirer l'accès d'un salarié qui part",
    motsCles: ["retirer", "supprimer", "enlever", "acces", "salarie", "depart", "bloquer", "compte"],
    geste: "Dans « Accès », touchez la personne, puis « Retirer l'accès ».",
    reserve: "Impossible sur votre propre compte.",
    source: "src/app/reglages/equipe/QuiAAcces.tsx",
    preuves: ["Retirer l&apos;accès", "!estMoi"],
  },
  {
    id: "reglages-nombre-chantiers",
    ecran: "Équipe",
    ou: `${R}, puis Équipe`,
    intitule: "Régler combien de chantiers partent le même jour",
    motsCles: ["combien", "chantiers", "jour", "equipes", "meme", "temps", "parallele", "nombre", "au-delà"],
    geste: "Sous « Combien de chantiers par jour », touchez « + » ou « − ».",
    reserve: "C'est votre nombre d'équipes : au planning, un jour qui en demande plus passe en « au-delà ».",
    source: "src/app/reglages/VosEquipes.tsx",
    preuves: ["Combien de chantiers par jour", "Une équipe de plus", "Une équipe de moins"],
  },
  {
    id: "reglages-salaries",
    ecran: "Équipe",
    ou: `${R}, puis Équipe`,
    intitule: "Dire combien j'ai de salariés et leur donner un nom",
    motsCles: ["salaries", "salarie", "nombre", "nom", "prenom", "nommer", "ouvriers", "combien"],
    geste: "Sous « Combien de salariés », touchez « + » ou « − », puis écrivez le nom de chacun sur sa ligne.",
    source: "src/app/reglages/VosSalaries.tsx",
    preuves: ["Combien de salariés", "Un salarié de plus", "Nom du salarié"],
  },
  {
    id: "reglages-absence",
    ecran: "Équipe",
    ou: `${R}, puis Équipe, bloc Absences`,
    intitule: "Noter l'absence d'un salarié (congé, arrêt, déplacement)",
    motsCles: ["absence", "absent", "conge", "conges", "vacances", "arret", "maladie", "noter", "indisponible", "gars"],
    geste:
      "Touchez « + Noter une absence », choisissez qui, le premier et le dernier jour, puis « Pourquoi » : Congé, " +
      "Maladie, Sans solde, Déplacement, Formation ou Autre. Une « Note » reste pour vous. Puis « Noter l’absence ». " +
      "Pour l'effacer, touchez la croix sur sa ligne.",
    reserve:
      "Il faut au moins un salarié : seul, posez vos congés dans votre agenda relié. " +
      "Un déplacement ou une formation comptent comme travaillés. Les absences demandent la formule Entreprise.",
    source: "src/app/reglages/AbsencesEquipe.tsx",
    preuves: ["+ Noter une absence", "Noter l’absence", "Retirer l'absence de", "reliez votre agenda", 'libelle="Pourquoi"', "<ChoixDeLaNature", 'libelle="Note"'],
    ailleurs: [
      { source: "src/app/reglages/equipe/page.tsx", preuves: ['<FonctionReservee fonction="absences" />'] },
      {
        source: "src/lib/nature-absence.ts",
        preuves: ['conge: "Congé"', 'sans_solde: "Sans solde"', 'deplacement: "Déplacement"', 'return nature === "deplacement" || nature === "formation"'],
      },
    ],
  },
  {
    id: "reglages-fin-chantier",
    ecran: "Équipe",
    ou: `${R}, puis Équipe, bloc Fin de chantier`,
    intitule: "Rappeler aux salariés d'envoyer le retour d'intervention chaque soir",
    motsCles: ["fin", "chantier", "preuve", "photo", "retour", "cocher", "exiger", "obliger", "rappeler", "oubli", "recu"],
    geste: "Dans « Fin de chantier », allumez « Demander une preuve », puis si besoin « Au moins une photo ».",
    reserve: "Le salarié voit « Retour à envoyer » sous le chantier du jour ; vous, « Retour pas reçu » sur l'accueil le lendemain. Le retour part quand même. N'apparaît qu'avec la formule Entreprise.",
    source: "src/app/reglages/equipe/FinDeChantierReglage.tsx",
    preuves: ["Fin de chantier", "Demander une preuve", "Au moins une photo"],
  },
  // --- Notifications ----------------------------------------------------------
  {
    id: "reglages-rappel-relance",
    ecran: "Notifications",
    ou: `${R}, puis Notifications, ligne Facture impayée`,
    intitule: "Être relancé chaque jour ou chaque semaine pour une facture impayée",
    motsCles: ["impaye", "impayee", "relance", "redire", "rappel", "facture", "semaine", "frequence"],
    geste:
      "Allumez « Facture impayée », réglez le nombre de jours après l'échéance, puis sous « Puis me le redire » " +
      "touchez « Chaque jour », « Chaque semaine » ou « Tous les 15 jours ».",
    reserve: "Le rappel s'arrête dès que le règlement est noté.",
    source: "src/app/reglages/notifications/NotificationsClient.tsx",
    preuves: ["Facture impayée", "Puis me le redire", "Au bout de"],
    ailleurs: [{ source: "src/lib/rappels.ts", preuves: ['"Chaque jour"', '"Chaque semaine"', '"Tous les 15 jours"'] }],
  },
  {
    id: "reglages-rappel-couper",
    ecran: "Notifications",
    ou: `${R}, puis Notifications`,
    intitule: "Couper ou allumer un rappel (chantier sans devis, devis sans réponse, pas facturé)",
    motsCles: ["couper", "desactiver", "eteindre", "rappel", "notification", "devis", "reponse", "facture", "arreter"],
    geste: "Touchez l'interrupteur à droite du rappel. Allumé, réglez « Au bout de » avec moins et plus.",
    reserve: "La réponse d'un client à un devis et le lien de devis expiré sont toujours signalés.",
    source: "src/app/reglages/notifications/NotificationsClient.tsx",
    preuves: ["Chantier sans devis", "Devis sans réponse", "Chantier fini, pas facturé", 'role="switch"'],
  },
  {
    id: "reglages-heures-des-rappels",
    ecran: "Notifications",
    ou: `${R}, puis Notifications, ligne Heures des rappels`,
    intitule: "Choisir à quelles heures les rappels sonnent sur le téléphone",
    motsCles: ["heure", "heures", "nuit", "soir", "matin", "dormir", "reveil", "sonner", "telephone", "rappels"],
    geste:
      "Sous les rappels, dans « Heures des rappels », réglez « De » et « à » avec moins et plus. " +
      "Une fin égale au début, c'est toute la journée.",
    reserve:
      "La ligne paraît dès qu'un rappel sonne sur le téléphone. Hors de ces heures, ils attendent l'heure de début ; " +
      "la réponse d'un client sonne à toute heure. Par défaut, de 8 h à 20 h.",
    source: "src/app/reglages/notifications/NotificationsClient.tsx",
    preuves: ["Heures des rappels", "Toute la journée."],
    ailleurs: [{ source: "src/lib/notifications-telephone.ts", preuves: ["{ debut: 8, fin: 20 }"] }],
  },
  {
    id: "reglages-notifications-telephone",
    ecran: "Notifications",
    ou: `${R}, puis Notifications, en haut`,
    intitule: "Recevoir les notifications sur le téléphone, même Cause fermé",
    motsCles: ["notification", "notifications", "telephone", "sonner", "ferme", "iphone", "android", "verrouille", "essai", "push"],
    geste:
      "Dans « Sur ce téléphone », allumez « Notifications » puis touchez Autoriser. " +
      "Sous chaque rappel, allumez « Notification » pour ce qui doit sonner, et touchez « M'envoyer un essai » pour voir.",
    reserve: "Sur iPhone, ajoutez d'abord Cause à l'écran d'accueil. Par défaut, seules les réponses de clients sonnent.",
    source: "src/app/reglages/notifications/SurCeTelephone.tsx",
    preuves: ["Sur ce téléphone", "Sur le téléphone", "M&apos;envoyer un essai"],
    ailleurs: [
      { source: "src/lib/notifications-telephone.ts", preuves: ["Ajoutez d'abord Cause à l'écran d'accueil", '["reponse-devis"]'] },
    ],
  },
  // --- Mon agenda -------------------------------------------------------------
  // Réécrit le 26 septembre 2026 avec l'écran : une ligne par agenda, un bouton,
  // et le volet « Gérer » (planche `appli/mon-agenda-simple.html`, A).
  {
    id: "reglages-agenda",
    ecran: "Mon agenda",
    ou: `${R}, puis Mon agenda`,
    intitule: "Relier son agenda Google",
    motsCles: ["agenda", "calendrier", "google", "relier", "connecter", "brancher", "synchroniser", "doublon", "rebrancher"],
    geste:
      "Ouvrez « Mon agenda » et touchez « Relier » sur la ligne Google Agenda, puis choisissez votre compte chez Google. " +
      "Si la ligne dit « Ne se lit plus », touchez « Rebrancher ».",
    reserve:
      "Réservé au patron. Sans agenda relié, Cause ne voit pas les rendez-vous notés ailleurs et peut proposer ce jour-là.",
    source: "src/app/reglages/agenda/MonAgendaClient.tsx",
    preuves: ['"Google Agenda"', '"Relier"', '"Rebrancher"'],
    ailleurs: [{ source: "src/lib/agenda-externe.ts", preuves: ['"Ne se lit plus"', '"Relié"'] }],
  },
  {
    id: "reglages-agenda-pause",
    ecran: "Mon agenda",
    ou: `${R}, puis Mon agenda`,
    intitule: "Mettre en pause ou débrancher son agenda",
    motsCles: ["pause", "debrancher", "deconnecter", "agenda", "arreter", "reprendre", "effacer", "calendrier"],
    geste:
      "Touchez « Gérer » sur la ligne de l'agenda. Éteignez « Lire mon agenda » pour le mettre en pause, rallumez pour repartir. " +
      "Pour le détacher : « Débrancher », puis « Débrancher » encore.",
    source: "src/app/reglages/agenda/MonAgendaClient.tsx",
    preuves: ['"Gérer"', '"Lire mon agenda"', "Débrancher"],
  },
  {
    id: "reglages-agenda-apple",
    ecran: "Mon agenda",
    ou: `${R}, puis Mon agenda, ligne iCloud`,
    intitule: "Relier son agenda Apple, iCloud",
    motsCles: ["agenda", "calendrier", "apple", "icloud", "iphone", "relier", "connecter", "synchroniser"],
    geste:
      "Sur account.apple.com, créez un mot de passe pour les apps. Dans « Mon agenda », touchez « Relier » sur la ligne iCloud, " +
      "écrivez votre adresse iCloud et ce mot de passe, puis « Relier ».",
    reserve: "Réservé au patron.",
    source: "src/app/reglages/agenda/MonAgendaClient.tsx",
    preuves: ['"Adresse iCloud"', '"Mot de passe pour les apps"', "account.apple.com", "Relier iCloud"],
  },
  {
    id: "reglages-agenda-apple-ecrire",
    ecran: "Mon agenda",
    ou: `${R}, puis Mon agenda, ligne iCloud, Gérer`,
    intitule: "Faire apparaître ses chantiers dans le calendrier de l'iPhone",
    motsCles: ["chantiers", "calendrier", "iphone", "apple", "ecrire", "apparaitre", "agenda", "renvoyer"],
    geste:
      "Touchez « Gérer » sur la ligne iCloud, allumez « Écrire mes chantiers dedans » et touchez le calendrier voulu. " +
      "« Renvoyer mes chantiers » les remet tous.",
    reserve: "Il faut d'abord avoir relié l'agenda Apple. Cause ne touche jamais un rendez-vous qu'il n'a pas posé.",
    source: "src/app/reglages/agenda/MonAgendaClient.tsx",
    preuves: ['"Écrire mes chantiers dedans"', "Dans quel calendrier", "Renvoyer mes chantiers"],
  },
  // --- Atlas IA ---------------------------------------------------------------
  {
    id: "reglages-atlas-ia",
    ecran: "Cause IA",
    ou: `${R}, puis Cause IA`,
    intitule: "Voir ce que l'IA de Cause sait faire aujourd'hui",
    motsCles: ["ia", "intelligence", "artificielle", "sait", "dictee", "branchee"],
    geste: "Ouvrez « Cause IA » : chaque ligne dit « Oui » ou « Pas encore ».",
    reserve: "Réservé au patron. Rien à faire de votre côté pour ce qui n'est pas encore branché.",
    source: "src/app/reglages/ia/page.tsx",
    preuves: ["Ce que Cause sait faire", '"Pas encore"'],
    lieu: true,
  },
  {
    id: "vocabulaire-regles",
    ecran: "Mon vocabulaire",
    ou: `${R}, puis Cause IA, puis Mon vocabulaire`,
    intitule: "Poser un mot ou une règle que l'IA doit suivre",
    motsCles: ["regle", "regles", "ia", "consigne", "vocabulaire", "habitude", "toujours", "mot"],
    geste:
      "Touchez « Un mot » ou « Une règle », remplissez l'intitulé et « Ce que ça veut dire », puis « Ajouter ». " +
      "Sur une ligne, « Mettre de côté » la suspend et « Supprimer » l'efface.",
    reserve: "Réservé à l'éditeur de Cause. Vos propres mots se règlent dans Tarifs & catalogue, Le catalogue.",
    source: "src/app/reglages/vocabulaire/VocabulaireClient.tsx",
    preuves: ["Mes règles", "Une règle", "Ce que ça veut dire", "Mettre de côté", "Supprimer"],
    ailleurs: [{ source: "src/app/reglages/vocabulaire/page.tsx", preuves: ["Réservé à l'éditeur"] }],
  },
  // --- Mes données, abonnement --------------------------------------------------
  {
    id: "reglages-donnees",
    ecran: "Mes données",
    ou: `${R}, puis Mes données`,
    intitule: "Télécharger toutes ses données, en garder une copie",
    motsCles: ["donnee", "donnees", "export", "telecharger", "sauvegarde", "copie", "rgpd", "fichier"],
    geste: "Ouvrez « Mes données », puis « Télécharger mes données ».",
    reserve: "Cause peut redemander votre mot de passe. Le fichier porte les coordonnées de vos clients.",
    source: "src/app/reglages/donnees/BoutonTelecharger.tsx",
    preuves: ["Télécharger mes données", "<DemanderPreuve"],
  },
  {
    id: "reglages-effacer-compte",
    ecran: "Mes données",
    ou: `${R}, puis Mes données, en bas`,
    intitule: "Fermer ou effacer son compte Cause",
    motsCles: ["effacer", "supprimer", "compte", "fermer", "desinscrire", "quitter", "resilier", "definitivement"],
    geste: "Ouvrez « Mes données », puis « Fermer mon compte » en bas.",
    reserve:
      "Réservé au patron. Abonné, le compte reste ouvert jusqu'à la fin de ce qui est payé. " +
      "Les factures et les devis acceptés restent dix ans, le reste s'efface trente jours après.",
    source: "src/app/reglages/donnees/page.tsx",
    preuves: ["Fermer mon compte", "/reglages/donnees/fermer"],
  },
  {
    id: "reglages-abonnement",
    ecran: "Abonnement",
    ou: `${R}, puis Abonnement`,
    intitule: "Changer de carte, voir ses factures Cause, résilier",
    motsCles: ["abonnement", "carte", "bancaire", "facture", "atlas", "resilier", "arreter", "gerer"],
    geste: "Ouvrez « Abonnement ». « Gérer mon abonnement » pour la carte et les factures, « Résilier » pour partir.",
    reserve: "Réservé au patron, et seulement une fois abonné. Les factures de vos clients sont dans « Terminés ».",
    source: "src/app/reglages/abonnement/AbonnementClient.tsx",
    preuves: ["Gérer mon abonnement", "Changer de carte, vos factures Cause.", "Résilier"],
  },
  {
    id: "reglages-formule",
    ecran: "Abonnement",
    ou: `${R}, puis Abonnement`,
    intitule: "Le prix de Cause, s'abonner ou changer de formule, payer au mois ou à l'année",
    motsCles: ["formule", "abonner", "offre", "entreprise", "prix", "annuel", "mois", "annee", "changer", "coute", "abonnement", "prix d'atlas"],
    geste:
      "Ouvrez « Abonnement », choisissez « Au mois » ou « À l’année, 2 mois offerts », " +
      "touchez la formule voulue, puis le bouton du bas : « S’abonner à » elle ; une fois abonné, « Passer à » elle, " +
      "puis « Confirmer ».",
    // Les prix sont LUS dans `FORMULES`, jamais recopiés : l'écran les lit là
    // aussi, et une hausse ne laissera pas l'assistant sur l'ancien tarif.
    reserve:
      "Réservé au patron. " +
      FORMULES.map((f) => `${f.nom} : ${f.prixMensuel} € HT par mois, ou ${f.prixAnnuel} € HT par an`).join(". ") +
      ".",
    source: "src/app/reglages/abonnement/AbonnementClient.tsx",
    preuves: ["Au mois", "À l’année, 2 mois offerts", "S’abonner à", "Passer à", "FORMULES"],
    ailleurs: [{ source: "src/app/reglages/abonnement/ConfirmerLeChangement.tsx", preuves: ['"Confirmer"'] }],
  },
  // --- Moi ----------------------------------------------------------------------
  {
    id: "reglages-compte",
    ecran: "Mon compte",
    ou: `${R}, puis Mon compte`,
    intitule: "Changer son prénom, son nom ou sa civilité, et son e-mail de connexion",
    motsCles: ["compte", "nom", "prenom", "civilite", "madame", "monsieur", "moi", "profil", "changer", "email", "connexion"],
    geste: "Ouvrez « Mon compte », corrigez la civilité, le prénom ou le nom, puis « Enregistrer ».",
    reserve: "L'e-mail sert à vous connecter et ne se modifie pas encore.",
    source: "src/app/reglages/compte/CompteClient.tsx",
    preuves: ["Qui vous êtes", "Civilité", 'aria-label="Prénom"', "Pas encore modifiable."],
    ailleurs: [{ source: "src/components/atlas/BarreEnregistrer.tsx", preuves: ['"Enregistrer"'] }],
  },
  {
    id: "reglages-mot-de-passe",
    ecran: "Mot de passe",
    ou: `${R}, puis Mot de passe`,
    intitule: "Changer son mot de passe",
    motsCles: ["mot", "passe", "motdepasse", "changer", "securite", "connexion", "nouveau"],
    geste:
      "Ouvrez « Mot de passe », écrivez l'actuel, le nouveau et sa confirmation, puis « Changer mon mot de passe ».",
    source: "src/app/reglages/connexion/ConnexionClient.tsx",
    preuves: ["Mot de passe actuel", "Nouveau mot de passe", "Changer mon mot de passe"],
    ailleurs: [{ source: "src/lib/rubriques-reglages.ts", preuves: ['nom: "Mot de passe"'] }],
  },
  {
    id: "reglages-face-id",
    ecran: "Mot de passe",
    ou: `${R}, puis Mot de passe`,
    intitule: "Ouvrir Cause avec Face ID",
    motsCles: ["face", "id", "faceid", "empreinte", "biometrie", "ouvrir", "connexion", "rapide", "touch"],
    geste: "Ouvrez « Mot de passe », puis « Enregistrer cet appareil » sous « Ouvrir avec Face ID ».",
    reserve:
      "Votre mot de passe reste actif, et c'est à faire sur chaque appareil. " +
      "Le bloc n'apparaît que sur un appareil qui sait le faire.",
    source: "src/app/reglages/connexion/SectionFaceId.tsx",
    preuves: ["Ouvrir avec Face ID", "Enregistrer cet appareil"],
  },
  {
    id: "reglages-face-id-retirer",
    ecran: "Mot de passe",
    ou: `${R}, puis Mot de passe, ligne de l'appareil`,
    intitule: "Retirer Face ID d'un appareil",
    motsCles: ["face", "faceid", "retirer", "supprimer", "enlever", "appareil", "telephone", "ancien"],
    geste: "Touchez « Retirer » sur la ligne de l'appareil.",
    reserve: "Votre mot de passe marche toujours. Cause peut vous le redemander avant.",
    source: "src/app/reglages/connexion/SectionFaceId.tsx",
    preuves: ["Ouvrir avec Face ID", "Retirer", "retirerCleAction"],
  },
  {
    id: "reglages-deconnexion-partout",
    ecran: "Mot de passe",
    ou: `${R}, puis Mot de passe, en bas`,
    intitule: "Se déconnecter de tous ses appareils (téléphone perdu)",
    motsCles: ["deconnexion", "partout", "perdu", "vole", "telephone", "appareils", "tous", "session"],
    geste: "Ouvrez « Mot de passe », touchez « Me déconnecter partout », puis encore « Me déconnecter partout » pour confirmer.",
    reserve: "Celui-ci compris : vous devrez vous reconnecter, et Face ID sera retiré.",
    source: "src/app/reglages/connexion/ConnexionClient.tsx",
    preuves: ["Me déconnecter partout", "celui-ci compris", "Face ID sera retiré de vos appareils."],
  },
  {
    id: "reglages-apparence",
    ecran: "Couleurs",
    ou: `${R}, puis Couleurs`,
    intitule: "Changer les couleurs de l'application, passer en sombre",
    motsCles: ["couleur", "couleurs", "charte", "apparence", "sombre", "nuit", "theme", "clair", "mode", "fond"],
    geste: "Ouvrez « Couleurs » et touchez la charte voulue. « Nuit » et « Sylve » sont sombres.",
    reserve: "Vos devis et factures ne changent pas de couleur.",
    source: "src/app/reglages/apparence/ApparenceClient.tsx",
    preuves: ["Votre charte"],
    ailleurs: [
      { source: "src/lib/chartes.ts", preuves: ['libelle: "Nuit"', 'libelle: "Sylve"'] },
      { source: "src/lib/rubriques-reglages.ts", preuves: ['nom: "Couleurs"'] },
    ],
  },
  // --- L'assistant ----------------------------------------------------------------
  {
    id: "assistant-ecrire",
    ecran: "Assistant",
    ou: "la pastille ronde en haut à droite de l'écran",
    intitule: "Poser une question écrite à l'assistant",
    motsCles: ["assistant", "question", "ecrire", "demander", "taper", "envoyer", "aide"],
    geste: "Ouvrez l'assistant, écrivez dans « Votre question… », puis touchez la flèche d'envoi.",
    source: "src/components/atlas/AssistantSidebar.tsx",
    preuves: ['placeholder="Votre question…"', 'aria-label="Envoyer"'],
  },
  {
    id: "assistant-dicter",
    ecran: "Assistant",
    ou: "l'assistant, à gauche du champ de question",
    intitule: "Poser sa question à l'assistant à la voix",
    motsCles: ["dicter", "dictee", "micro", "voix", "parler", "vocal", "oral", "assistant"],
    geste:
      "Touchez le micro et parlez. Touchez ensuite l'envoi à droite pour poser la question, " +
      "ou la corbeille à gauche pour jeter ce que vous avez dit.",
    reserve: "Si le micro ne marche pas, autorisez-le dans votre navigateur.",
    source: "src/components/atlas/AssistantSidebar.tsx",
    preuves: ['aria-label="Dicter la question"', 'aria-label="Envoyer la dictée"', 'aria-label="Jeter la dictée"'],
  },
  {
    id: "assistant-photo",
    ecran: "Assistant",
    ou: "l'assistant, à gauche du champ de question",
    intitule: "Montrer une photo à l'assistant",
    motsCles: ["photo", "image", "montrer", "assistant", "regarder", "appareil", "photographier", "voit"],
    geste:
      "Touchez l'appareil photo, prenez ou choisissez la photo. Quand « Photo lue » s'affiche, " +
      "posez votre question ou envoyez tel quel. « Retirer » l'enlève.",
    source: "src/components/atlas/AssistantSidebar.tsx",
    preuves: ['aria-label="Montrer une photo"', "Photo lue, elle part avec votre question.", "Retirer"],
  },
  {
    id: "assistant-oublier",
    ecran: "Assistant",
    ou: "l'assistant, en haut",
    intitule: "Effacer la conversation avec l'assistant, repartir de zéro",
    motsCles: ["oublier", "effacer", "vider", "conversation", "historique", "fil", "assistant", "recommencer"],
    geste: "En haut de l'assistant, touchez « Oublier ».",
    reserve: "Le mot n'apparaît que s'il y a déjà des messages.",
    source: "src/components/atlas/AssistantSidebar.tsx",
    preuves: ["Oublier", "viderFilAction"],
  },
  {
    id: "assistant-propositions",
    ecran: "Assistant",
    ou: "l'assistant, sous sa réponse",
    intitule: "Valider ou refuser les modifications proposées par l'assistant",
    motsCles: ["appliquer", "valider", "propositions", "modifications", "cocher", "decocher", "refuser", "assistant"],
    geste:
      "Décochez ce que vous ne voulez pas, puis « Appliquer les modifications ». « Annuler » n'applique rien.",
    reserve: "Rien n'est modifié tant que vous n'avez pas appuyé sur « Appliquer les modifications ».",
    source: "src/components/atlas/AssistantSidebar.tsx",
    preuves: ['type="checkbox"', "Appliquer les modifications", "Annuler"],
  },
  {
    id: "assistant-fermer",
    ecran: "Assistant",
    ou: "l'assistant, en haut à droite",
    intitule: "Fermer l'assistant",
    motsCles: ["fermer", "assistant", "quitter", "masquer", "sortir", "croix"],
    geste: "Touchez la croix en haut à droite de l'assistant, ou de nouveau la pastille ronde.",
    source: "src/components/atlas/AssistantSidebar.tsx",
    preuves: ['aria-label="Fermer"'],
    ailleurs: [{ source: "src/components/atlas/BoutonAssistant.tsx", preuves: ["Fermer l'assistant"] }],
  },
  // --- Réglages : l'entreprise ---------------------------------------------
  {
    id: "reglages-identite",
    ecran: "Mon entreprise",
    ou: "Réglages, puis Mon entreprise",
    intitule: "Changer le nom, l'adresse, le SIRET, l'IBAN de l'entreprise",
    motsCles: ["entreprise", "identite", "nom", "adresse", "siret", "iban", "tva", "coordonnees", "siege", "numero", "registre"],
    geste:
      "Ouvrez « Mon entreprise », corrigez le champ, puis « Enregistrer ». Le SIRET tapé, la fiche du registre paraît " +
      "dessous : « Reprendre ces informations » remplit le nom, la forme et l'adresse.",
    reserve: "Ces informations figurent en tête de chaque devis et de chaque facture. Le SIREN se lit dans le SIRET.",
    source: "src/app/reglages/identite/IdentiteClient.tsx",
    preuves: ["Nom de l'entreprise", "Adresse du siège", "Enregistrer", 'etiquette="SIRET"', "onReprendre={reprendreLaFiche}", "Nom, forme et adresse repris du registre."],
    // Le bouton est celui de la carte du registre, commune à quatre écrans
    // depuis le 28 décembre 2026 (`ARCHITECTURE.md` §783).
    ailleurs: [{ source: "src/components/atlas/AuRegistre.tsx", preuves: ["Reprendre ces informations"] }],
  },
  {
    id: "reglages-grilles",
    ecran: "Mes prix",
    ou: "Réglages, puis Tarifs & catalogue, puis Mes prix",
    intitule: "Régler un prix qui dépend du diamètre ou de la façon de faire",
    motsCles: ["grille", "diametre", "abattage", "cable", "facon", "travail", "prix", "mesure", "bareme"],
    geste: "Appuyez sur « Ajouter un travail », nommez-le, et choisissez comment son prix se décide.",
    source: "src/app/reglages/prix/GrillesPrixClient.tsx",
    preuves: ["Ajouter un travail", "Comment son prix se décide"],
  },
  {
    id: "reglages-allure-photo",
    // **L'écran a été coupé en quatre le 7 septembre 2026** : « Devis &
    // factures » n'est plus qu'un sommaire, et l'allure vit dans sa propre
    // page. La fiche pointait encore le fichier disparu — un mode d'emploi qui
    // enseigne un geste mort est pire qu'une page vide, puisqu'on le suit.
    ecran: "L'allure de mes devis",
    ou: "Réglages, puis Devis & factures, puis L'allure de mes devis",
    intitule: "Reprendre l'allure de son ancien devis ou de sa facture en photo",
    motsCles: ["photo", "photographier", "allure", "couleur", "police", "logo", "devis", "reprendre", "modele", "phrase", "slogan"],
    geste: "Ouvrez « L’allure de mes devis », appuyez sur « Photographier mon devis » ou « Photographier ma facture », choisissez l'appareil photo ou la photothèque, puis « Valider ».",
    // **Le logo se reprend depuis sa planche du 16 décembre 2026** : la fiche
    // disait « ni le logo », et l'assistant l'aurait répété (`ARCHITECTURE.md` §746).
    // **Ses phrases depuis le 27 décembre 2026** (`ARCHITECTURE.md` §787) :
    // l'assistant aurait dit que la photo ne les reprend pas. **Son tableau
    // aussi** (`ARCHITECTURE.md` §788), **celui de sa facture depuis le
    // 28 décembre 2026** (§789).
    reserve:
      "Le logo, les couleurs, la police, vos phrases et votre tableau sont repris ; les mentions, du devis seulement ; ni les lignes, ni les prix. " +
      "Chaque phrase se pose à sa place sur « Placer mon logo », où vous la gardez, la retirez ou la supprimez. " +
      "Le logo de la photo ne remplace le vôtre que si vous touchez « Prendre ce logo ».",
    source: "src/app/reglages/documents/allure/AllureClient.tsx",
    preuves: ["Photographier mon devis", "Photographier ma facture", "Prendre ce logo", "Garder le mien"],
  },
  {
    id: "reglages-equipe",
    ecran: "Équipe",
    ou: "Réglages, puis Équipe",
    // **Deux réglages distincts depuis le 26 août 2026** (`ARCHITECTURE.md`
    // §192) : combien de chantiers partent en même temps, et combien de gens
    // travaillent avec lui. Les confondre dans la réponse de l'assistant
    // remettrait dans sa tête la confusion qu'on vient de retirer du code.
    intitule: "Régler combien de chantiers partent en même temps, vos salariés et leurs absences",
    motsCles: ["equipe", "equipes", "salarie", "salaries", "nom", "prenom", "gars", "absence", "conge", "vacances", "combien", "partent"],
    geste:
      "Ouvrez « Équipe » : les accès à Cause, le nombre de chantiers menés en même temps, vos salariés, " +
      "leurs jours travaillés, leurs absences et leurs zones de déplacement s'y règlent.",
    reserve: "Réservé au patron.",
    source: "src/lib/rubriques-reglages.ts",
    preuves: ["Équipe"],
  },
  {
    id: "reglages-notifications",
    ecran: "Notifications",
    ou: "Réglages, puis Notifications",
    intitule: "Choisir ce que Cause signale et quand",
    motsCles: ["notification", "notifications", "alerte", "rappel", "signaler", "relance", "impaye", "prevenir"],
    geste: "Ouvrez « Notifications » et réglez chaque rappel, ainsi que son délai.",
    reserve: "Deux alertes ne se coupent pas : la réponse à un devis et le lien de devis expiré.",
    source: "src/app/reglages/notifications/NotificationsClient.tsx",
    preuves: ["Ce qui vous est toujours signalé", "Ce que vous réglez"],
  },
  // --- L'assistant lui-même -------------------------------------------------
  {
    id: "assistant-ouvrir",
    ecran: "Assistant",
    ou: "l'en-tête de chaque écran",
    intitule: "Ouvrir l'assistant",
    motsCles: ["assistant", "aide", "question", "ouvrir", "bulle", "parler", "toi"],
    geste: "Appuyez sur la pastille ronde en haut à droite de l'écran.",
    source: "src/components/atlas/BoutonAssistant.tsx",
    preuves: ["Ouvrir l'assistant"],
  },
  {
    id: "assistant-copier-ligne",
    ecran: "Assistant",
    ou: "l'assistant, depuis un devis ouvert",
    intitule: "Reprendre une ligne du devis d'un autre client",
    motsCles: ["reprendre", "copier", "ligne", "devis", "autre", "client", "meme", "chercher", "poser"],
    geste:
      "Ouvrez le devis où poser la ligne, puis demandez à l'assistant, par exemple : " +
      "« reprends la ligne d'élagage du devis de Bernard ». Il la cherche, la propose, et vous la validez.",
    reserve: "Le montant est relu sur la ligne d'origine au moment où vous validez : rien n'est recopié de mémoire.",
    source: "src/server/ai/tools/rechercher-lignes-devis.ts",
    preuves: ["RechercherLignesDevis"],
  },
  {
    // Sa planche du 5 novembre 2026, choix 1 A : la porte s'appelle « Une
    // idée pour l'appli », et elle est pour tout le monde.
    id: "reglages-une-idee",
    ecran: "Réglages",
    ou: `${R}, tout en bas`,
    intitule: "Dire à Cause ce qui vous manque, proposer une idée",
    motsCles: ["idee", "manque", "proposer", "suggestion", "ameliorer", "amelioration", "demander", "fonction", "ajouter", "avis"],
    geste: "Touchez « Une idée pour l'appli », puis le micro, et dites ce qui vous manque. Ou « J'écris mon idée ».",
    reserve: "Vos idées restent dessous, avec leur suite : Envoyée, Prévue, Dans l'appli ou Pas prévue.",
    source: "src/app/reglages/idee/UneIdee.tsx",
    preuves: ["Appuyez et dites ce qui vous manque", "J&apos;écris mon idée", "Vos idées"],
  },
];
