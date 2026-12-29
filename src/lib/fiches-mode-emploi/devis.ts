/**
 * Mode d'emploi : Le devis complet, son envoi, le devis parti, et ce que le client voit sur sa page.
 *
 * Chaque fiche se prouve contre le code (`scripts/test-mode-emploi.ts`) : la
 * règle, la recherche et le pourquoi vivent dans `src/lib/mode-emploi.ts`.
 */
import type { FicheModeEmploi } from "../mode-emploi";

const DC = "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx";
const ENVOI = "src/app/chantiers/[id]/export/EnvoiAuClient.tsx";
const PARTI = "src/app/chantiers/[id]/export/ExportClient.tsx";
const TRANSMETTRE = "src/app/chantiers/[id]/export/TransmettreAuClient.tsx";
const PUBLIC = "src/app/devis/[jeton]/formulaire.tsx";
const PUBLIC_PAGE = "src/app/devis/[jeton]/page.tsx";

export const FICHES_DEVIS: FicheModeEmploi[] = [
  // --- Récritures ------------------------------------------------------------
  {
    id: "devis-tva",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous le Total HT",
    intitule: "Changer le taux de TVA d'un devis",
    motsCles: ["tva", "taux", "10", "20", "5", "changer", "modifier"],
    geste: "Touchez le chiffre entre parenthèses sur la ligne « TVA » sous le total, puis tapez le taux.",
    reserve:
      "Avec plusieurs TVA sur le devis, le taux se change dans le titre de chaque catégorie, au-dessus de ses lignes.",
    source: DC,
    preuves: ['aria-label="Taux de TVA"', "Taux de TVA de la catégorie"],
  },
  {
    id: "devis-dates",
    ecran: "Devis",
    ou: "un chantier, écran Devis, bouton « Choisir la date » en bas",
    intitule: "Proposer une ou deux dates d'intervention au client",
    motsCles: ["date", "dates", "proposer", "intervention", "calendrier", "jour", "choisir", "client"],
    geste:
      "Appuyez sur « Choisir la date », puis touchez le jour voulu dans le calendrier. " +
      "Cause pose déjà le premier jour libre : touchez un autre jour pour le remplacer.",
    reserve: "Le client ne verra que la date, jamais la demi-journée.",
    source: ENVOI,
    preuves: ["Proposez une ou deux dates", "Ce chantier prend"],
    ailleurs: [{ source: DC, preuves: ["Choisir la date"] }],
  },
  {
    id: "devis-envoyer",
    ecran: "Devis",
    ou: "un chantier, écran Devis, bouton « Choisir la date » en bas",
    intitule: "Envoyer le devis au client",
    motsCles: ["envoyer", "envoi", "devis", "client", "sms", "mail", "email", "whatsapp", "transmettre"],
    geste:
      "Appuyez sur « Choisir la date », touchez la date, puis « Envoyer le devis ». " +
      "Votre messagerie s'ouvre avec le message tout prêt : c'est vous qui l'envoyez.",
    reserve:
      "Tant qu'une ligne est à chiffrer, « Choisir la date » est remplacé par « Poser le prix ». " +
      "Si la messagerie ne s'ouvre pas, rouvrez le chantier et appuyez sur « Rouvrir le SMS », « Rouvrir l’e-mail » ou « Rouvrir WhatsApp ».",
    source: ENVOI,
    preuves: ["Envoyer le devis", "Par SMS", "Par e-mail", "Par WhatsApp"],
    ailleurs: [
      { source: DC, preuves: ["Choisir la date", '"Poser le prix"', "ouvrirLaMessagerie"] },
      { source: TRANSMETTRE, preuves: ['relance: "Rouvrir le SMS"', 'relance: "Rouvrir l’e-mail"', 'relance: "Rouvrir WhatsApp"'] },
    ],
  },
  {
    id: "devis-corriger-envoye",
    ecran: "Devis",
    ou: "un chantier dont le devis est parti, écran Devis",
    intitule: "Modifier un devis déjà envoyé",
    motsCles: ["corriger", "modifier", "devis", "envoye", "parti", "erreur", "renvoyer", "changer"],
    geste:
      "Appuyez sur « Modifier mon devis » sous le montant, puis « Modifier quand même ». " +
      "Corrigez, puis renvoyez avec « Choisir la date ».",
    reserve:
      "Tant que vous n'avez pas renvoyé, le client voit l'ancienne version et peut l'accepter au prix d'avant.",
    source: PARTI,
    preuves: ["Modifier mon devis", "Modifier quand même", "Ce devis est chez votre client"],
  },
  {
    id: "devis-client-s-est-trompe",
    ecran: "Devis",
    ou: "un chantier dont le devis est accepté, écran Devis, sous le montant",
    intitule: "Défaire un devis que le client a accepté par erreur",
    motsCles: ["erreur", "trompe", "annuler", "defaire", "revenir", "refuse", "attente", "valide"],
    geste:
      "Appuyez sur « Le client s’est trompé » sous le montant, puis choisissez : une autre date (le devis repart en attente, " +
      "le client répond avec le même lien) ou plus de devis (noté refusé). « Annuler » reste six secondes.",
    reserve: "Dans les deux cas, le chantier quitte le planning. Un chantier facturé ne se défait pas.",
    source: PARTI,
    preuves: ['data-atlas="le-client-s-est-trompe"', "Le client s’est trompé", "defaireLAcceptationAction"],
    ailleurs: [
      { source: "src/app/chantiers/[id]/export/ErreurDuClient.tsx", preuves: ["veut une autre date", "ne veut plus du devis"] },
    ],
  },
  {
    id: "devis-telecharger",
    ecran: "Devis",
    ou: "un chantier dont le devis est parti, écran Devis, en bas",
    intitule: "Télécharger le PDF d'un devis envoyé",
    motsCles: ["telecharger", "pdf", "devis", "garder", "enregistrer", "fichier", "imprimer"],
    geste: "Appuyez sur « Télécharger le PDF » en bas de l'écran.",
    reserve:
      "Le bouton n'apparaît qu'une fois le client a répondu ou le lien expiré. " +
      "Avant, le PDF est dans « Vos clients », sur le nom du client, onglet « Devis ».",
    source: PARTI,
    preuves: ["Télécharger le PDF", "!transmission"],
    ailleurs: [{ source: "src/app/clients/[id]/page.tsx", preuves: ['libelle: "Devis"'] }],
  },
  // --- Le devis complet : les lignes ---------------------------------------
  {
    id: "devis-ligne-ajouter",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous les lignes",
    intitule: "Ajouter une ligne au devis",
    motsCles: ["ajouter", "ligne", "nouvelle", "prestation", "rajouter", "article", "poste", "frais", "deplacement"],
    geste: "Appuyez sur « + Ajouter une ligne » sous les lignes, puis écrivez la description, la quantité et le prix.",
    reserve: "Avec plusieurs TVA, chaque catégorie a son bouton : la ligne arrive dans celle où vous appuyez.",
    source: DC,
    preuves: ['libelle="Ajouter une ligne"'],
  },
  {
    id: "devis-ligne-modifier",
    ecran: "Devis",
    ou: "un chantier, écran Devis",
    intitule: "Corriger la description, la quantité ou le prix d'une ligne",
    motsCles: ["modifier", "corriger", "ligne", "quantite", "prix", "unitaire", "description", "libelle", "changer"],
    geste: "Touchez directement la description, la quantité ou le prix unitaire et tapez : le montant se recalcule.",
    reserve: "Un devis déjà parti ne se modifie plus : voir « Modifier un devis déjà envoyé ».",
    source: DC,
    preuves: ["Prix unitaire HT", "Montant HT", "Ex : Élagage d'un tilleul"],
  },
  {
    id: "devis-unite",
    ecran: "Devis",
    ou: "un chantier, écran Devis, case Unité d'une ligne",
    intitule: "Choisir l'unité d'une ligne : mètre, m², heure, forfait",
    motsCles: ["unite", "ml", "m2", "m3", "metre", "kg", "heure", "forfait"],
    geste: "Touchez la case « Unité » de la ligne, puis une pastille : u, ml, m², m³, kg, h ou forfait. Un arbre, un arbuste ou une plante se compte en u.",
    source: "src/lib/unite-de-ligne.ts",
    preuves: ['UNITES_USUELLES = ["u", "ml", "m²", "m³", "kg", "h", "forfait"]'],
    ailleurs: [{ source: DC, preuves: ['<Cellule libelle="Unité">'] }],
  },
  {
    id: "devis-a-chiffrer",
    ecran: "Devis",
    ou: "un chantier, écran Devis, en bas",
    intitule: "Poser le prix d'une ligne marquée à chiffrer",
    motsCles: ["chiffrer", "prix", "manque", "manquant", "vide", "poser", "bloque", "disparu", "grise"],
    geste: "Appuyez sur « Poser le prix » en bas du devis : Cause vous amène sur la case du prix qui manque.",
    reserve: "Tant qu'une ligne est à chiffrer, le devis ne peut pas partir.",
    source: DC,
    preuves: ["à chiffrer", '"Poser le prix"', '"Poser les prix"'],
  },
  {
    id: "devis-reprendre-prix",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous une ligne",
    intitule: "Reprendre le prix d'un chantier comparable",
    motsCles: ["reprendre", "prix", "dernier", "comparable", "habitude", "rappel", "ancien", "derniere", "fois"],
    geste: "Sous la ligne, appuyez sur « Reprendre ce prix ».",
    reserve: "Ne s'affiche que si Cause connaît un travail comparable sur un autre chantier.",
    source: DC,
    preuves: ["Reprendre ce prix"],
  },
  {
    id: "devis-titre",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous le mot DEVIS",
    intitule: "Donner un titre au devis",
    motsCles: ["titre", "nommer", "nom", "objet", "intitule", "entete"],
    geste: "Touchez « Titre (optionnel) » sous le mot DEVIS et écrivez.",
    source: DC,
    preuves: ["Titre (optionnel)"],
  },
  // --- Le devis complet : TVA, main d'œuvre, acompte, remise ---------------
  {
    id: "devis-plusieurs-tva",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous les lignes",
    intitule: "Mettre deux taux de TVA sur un même devis",
    motsCles: ["tva", "deux", "plusieurs", "taux", "categorie", "ajouter", "mixte"],
    geste: "Appuyez sur « + Ajouter une TVA », tapez le taux ou touchez 10, 5,5 ou 0 %, puis « Ajouter la TVA ». Le taux se corrige ensuite en touchant le titre de la catégorie.",
    source: DC,
    preuves: ['libelle="Ajouter une TVA"', 'piece="ce devis"', "Taux de TVA de la catégorie"],
    // La feuille vit avec la facture depuis le 4 novembre 2026 : la même pour les deux pièces.
    ailleurs: [{ source: "src/components/atlas/FeuilleDeLaTva.tsx", preuves: ["Ajouter la TVA à", '"10", "5.5", "0"'] }],
  },
  {
    id: "devis-ligne-changer-tva",
    ecran: "Devis",
    ou: "un chantier, écran Devis",
    intitule: "Déplacer une ligne, ou la passer d'une TVA à l'autre",
    motsCles: ["deplacer", "ligne", "tva", "changer", "categorie", "passer", "bouger", "glisser", "monter", "descendre", "ordre"],
    geste: "Gardez le doigt appuyé sur la ligne : elle se soulève. Glissez-la plus haut ou plus bas, jusque dans une autre TVA, puis lâchez. Lâchée sans bouger, choisissez « Vers la TVA » voulue, ou « Vers une TVA » pour en créer une.",
    reserve: "Pas sur un devis parti. Lâchée sans bouger, la ligne ne propose une autre TVA que si le devis en a déjà deux.",
    source: DC,
    preuves: ["Déplacer cette ligne", "Vers la ", "Vers une ", "useGlisserLesLignes", "glisserLigneAction"],
  },
  {
    id: "devis-retirer-tva",
    ecran: "Devis",
    ou: "un chantier, écran Devis, titre d'une catégorie de TVA",
    intitule: "Retirer une catégorie de TVA",
    motsCles: ["retirer", "supprimer", "enlever", "tva", "categorie", "taux"],
    geste: "Appuyez sur la croix à droite du titre de la catégorie : ses lignes reviennent dans la TVA principale.",
    reserve: "La première catégorie n'a pas de croix.",
    source: DC,
    preuves: ["Retirer la TVA à"],
  },
  {
    id: "devis-main-doeuvre",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous les lignes de chaque TVA",
    intitule: "Ajouter de la main d'œuvre au devis",
    motsCles: ["main", "oeuvre", "doeuvre", "credit", "impot", "services", "personne", "part"],
    geste: "Appuyez sur « Main d’œuvre », à côté de « + Ajouter une ligne » dans la TVA voulue : le calcul se montre, avec les hommes, la durée et votre prix du jour par homme. « Mes partenaires », à droite du titre, prend le prix d’un partenaire avec votre marge. Votre équipe et vos partenaires se règlent dans la même feuille, chacun avec sa croix, et le total les additionne. « Ajouter la main d’œuvre » les pose sur une seule ligne Main d’œuvre ; rouverte, la feuille ajoute à cette ligne. « Répartis sur les travaux » la partage sur vos travaux, chacun la reçoit dans son prix, en plus de ce qu’il porte. « dont main d’œuvre HT » la reprend toute seule.",
    reserve: "Sans prix du jour par homme ni marge sur la main d’œuvre, la ligne arrive à chiffrer.",
    source: DC,
    preuves: ['libelle="Main d’œuvre"', 'setFeuille("mo")'],
    ailleurs: [
      {
        source: "src/components/atlas/FeuilleMainDoeuvre.tsx",
        preuves: ["<PastilleMesPartenaires", "Ajouter la main d’œuvre", "mainDoeuvreAdditionnee", "Le jour par homme", "Répartir la main d’œuvre"],
      },
      { source: "src/components/atlas/PartenairesDeLaMainOeuvre.tsx", preuves: ["Mes partenaires"] },
      { source: "src/lib/main-doeuvre-devis.ts", preuves: ["dont main d’œuvre HT", "Main d’œuvre"] },
    ],
  },
  {
    id: "devis-acompte",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous le Total TTC",
    intitule: "Demander un acompte sur le devis",
    motsCles: ["acompte", "avance", "arrhes", "paiement", "echeance", "pourcentage", "commande", "commencer"],
    geste: "Appuyez sur « Ajouter un acompte », tapez le pourcentage ou touchez un raccourci : le montant et le reste à régler se montrent avant d'ajouter. La croix devant l'acompte le retire.",
    reserve: "Le moment suit l'ordre des acomptes : à la signature, à mi-parcours, à l'avancement. Après le troisième, vous écrivez quand il est versé, par exemple « à la pose des fenêtres ». Le bouton disparaît quand le devis est réglé en entier.",
    source: DC,
    preuves: ['libelle="Ajouter un acompte"', "Ajouter l’acompte", "momentAcompte(acompteAProposer.rang)", 'exemple: "à la pose des fenêtres"'],
    ailleurs: [
      { source: "src/app/chantiers/[id]/devis-complet/LigneAcompte.tsx", preuves: ["Retirer l'acompte "] },
      { source: "src/lib/acomptes-devis.ts", preuves: ["Reste à régler après acompte"] },
    ],
  },
  {
    id: "devis-remise-retirer",
    ecran: "Devis et facture",
    ou: "sous le Total HT, ligne « Remise de »",
    intitule: "Enlever la remise accordée",
    motsCles: ["remise", "reduction", "rabais", "retirer", "enlever", "supprimer", "annuler"],
    geste: "Appuyez sur la croix devant « Remise de ».",
    reserve: "La ligne tombe et « Annuler » reste quelques secondes en bas pour la remettre.",
    source: "src/components/atlas/Remise.tsx",
    preuves: ["Retirer la ${LIBELLE_REDUCTION", "} de"],
    ailleurs: [{ source: DC, preuves: ["retraits.retirer(CLE_REDUCTION"] }],
  },
  // --- Le devis complet : les coordonnées -----------------------------------
  {
    id: "devis-client-coordonnees",
    ecran: "Devis",
    ou: "un chantier, écran Devis, bloc Client",
    intitule: "Corriger le nom, l'adresse, l'e-mail ou le téléphone du client sur le devis",
    motsCles: ["client", "nom", "adresse", "telephone", "mail", "email", "corriger", "coordonnees"],
    geste: "Touchez la case du client sur le devis et corrigez.",
    reserve: "La correction s'enregistre aussi sur la fiche du client. La civilité ne se change pas sur le devis.",
    source: DC,
    preuves: ['aria="Nom du client"', 'aria="Adresse du client"', 'aria="E-mail du client"', 'aria="Téléphone du client"'],
  },
  {
    id: "devis-sans-client",
    ecran: "Devis",
    ou: "un chantier, écran Devis, bloc Client",
    intitule: "Rattacher un client à un devis qui n'en a pas",
    motsCles: ["client", "rattacher", "aucun", "manque", "fiche", "renseigner", "ajouter", "mettre", "sans", "devis"],
    geste: "Sous « Aucun client rattaché à ce chantier. », appuyez sur « Renseigner la fiche client ».",
    source: DC,
    preuves: ["Aucun client rattaché à ce chantier.", "Renseigner la fiche client"],
  },
  {
    id: "devis-adresse-chantier",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous Chantier",
    intitule: "Corriger l'adresse des travaux sur le devis",
    motsCles: ["adresse", "travaux", "chantier", "lieu", "intervention", "corriger"],
    geste: "Touchez l'adresse sous « Chantier » et corrigez.",
    reserve: "Elle ne s'affiche que si elle diffère de l'adresse du client, ou s'il n'y a pas de client.",
    source: DC,
    preuves: ["Adresse des travaux", "<Intertitre>Chantier</Intertitre>"],
  },
  {
    id: "devis-entreprise",
    ecran: "Devis",
    ou: "un chantier, écran Devis, en haut à gauche",
    intitule: "Corriger le nom, l'adresse, le SIRET de mon entreprise sur le devis",
    motsCles: ["entreprise", "siret", "siren", "societe", "entete", "emetteur", "coordonnees"],
    geste: "Touchez le nom, l'adresse, le téléphone, l'e-mail ou le SIRET en haut du devis et corrigez.",
    reserve: "La correction vaut aussi pour vos prochains devis et factures.",
    source: DC,
    preuves: ['placeholder="Votre entreprise"', "N° SIREN / SIRET", "majEmetteurAction"],
  },
  {
    id: "devis-iban",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous Modalités de paiement",
    intitule: "Mettre mon IBAN sur le devis",
    motsCles: ["iban", "rib", "virement", "banque", "bancaire", "paiement"],
    geste: "Sous « Modalités de paiement », touchez « IBAN : FR76 … » et tapez-le.",
    reserve: "Il reste enregistré pour vos prochains devis.",
    source: DC,
    preuves: ["Modalités de paiement", 'placeholder="IBAN : FR76 …"'],
  },
  {
    id: "devis-notes",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous les totaux",
    intitule: "Ajouter une note ou des conditions sur le devis",
    motsCles: ["note", "notes", "conditions", "remarque", "acces", "mention", "commentaire"],
    geste: "Touchez la zone sous « Notes / conditions » et écrivez.",
    reserve: "Votre client la lit sur la page de son devis, juste avant « J'accepte ce devis ».",
    source: DC,
    preuves: ["Notes / conditions"],
    ailleurs: [{ source: PUBLIC, preuves: ["<NoteDuDevis note={envoi.devis.note} />"] }],
  },
  // --- Dicter dans le devis, préparation ------------------------------------
  {
    id: "devis-dicter",
    ecran: "Devis",
    ou: "un chantier, écran Devis, le micro en haut à droite",
    intitule: "Corriger le devis à la voix",
    motsCles: ["dicter", "voix", "micro", "parler", "vocal", "dictee", "oral", "correction", "corriger", "devis"],
    geste:
      "Touchez le micro, parlez, puis touchez-le à nouveau. Décochez ce qui ne va pas, " +
      "puis « Appliquer ce changement », ou « Ne rien changer ».",
    reserve: "Le micro n'est pas là sur un devis déjà parti.",
    source: "src/app/chantiers/[id]/devis-complet/DicterDansLeDevis.tsx",
    preuves: ["Dicter dans le devis", "J'écoute. Touchez pour arrêter.", "Appliquer ce changement", "Ne rien changer"],
    ailleurs: [{ source: DC, preuves: ["!fige && <DicterDansLeDevis"] }],
  },
  {
    id: "devis-questions-chiffrage",
    ecran: "Devis",
    ou: "l'encadré « Avant de chiffrer », pendant que Cause prépare le devis",
    intitule: "Répondre aux questions de Cause avant le chiffrage",
    motsCles: ["questions", "chiffrer", "avant", "repondre", "preparation", "precision"],
    geste:
      "Touchez une réponse sous chaque question, puis « Continuer vers le devis ». " +
      "Pour passer outre : « Continuer sans répondre à tout ». " +
      "Sur la main d’œuvre dictée, « Mes partenaires » prend le prix d’un partenaire avec votre marge.",
    reserve: "Ces questions n'apparaissent que quand la dictée ne suffit pas pour chiffrer.",
    source: "src/app/chantiers/[id]/DevisDepuisDictee.tsx",
    preuves: ["Avant de chiffrer", "Continuer vers le devis", "Continuer sans répondre à tout", "Revenir en arrière", "<MainOeuvreDeLaDictee"],
    ailleurs: [{ source: "src/app/chantiers/[id]/MainOeuvreDeLaDictee.tsx", preuves: ["<PastilleMesPartenaires", "<ListeDesPartenaires"] }],
  },
  // --- Le devis figé --------------------------------------------------------
  {
    id: "devis-fige",
    ecran: "Devis",
    ou: "un devis déjà parti, ouvert en entier",
    intitule: "Le devis ne se modifie plus, que faire",
    motsCles: ["bloque", "fige", "modifie", "plus", "grise", "impossible", "verrouille"],
    geste: "Appuyez sur « Le corriger et le renvoyer » sous le bandeau en haut du devis.",
    reserve: "Si aucun lien n'est parti au client, le lien s'appelle « Reprendre et envoyer ».",
    source: DC,
    preuves: ["Ce devis est parti chez votre client : il ne se modifie plus.", "Le corriger et le renvoyer", "Reprendre et envoyer"],
  },
  // --- La feuille d'envoi ---------------------------------------------------
  {
    id: "devis-deux-dates",
    ecran: "Devis",
    ou: "après « Choisir la date », sous le calendrier",
    intitule: "Proposer deux dates au choix du client",
    motsCles: ["deux", "dates", "choix", "seconde", "deuxieme", "proposition", "alternative"],
    geste: "Allumez « Vous proposez deux dates », puis touchez le premier jour de la deuxième proposition.",
    source: ENVOI,
    preuves: ["Vous proposez deux dates", "Touchez le premier jour de la ${rangDeLaProposition(1)}"],
  },
  {
    id: "devis-autre-date-client",
    ecran: "Devis",
    ou: "après « Choisir la date », sous le calendrier",
    intitule: "Laisser ou non le client proposer une autre date",
    motsCles: ["client", "autre", "date", "libre", "choisir", "autoriser", "laisser"],
    geste: "Allumez ou éteignez « Votre client peut proposer une autre date ».",
    reserve: "Allumé, il ne voit que vos jours libres. Éteint, il choisit parmi vos dates ou demande une correction.",
    source: ENVOI,
    preuves: ["Votre client peut proposer une autre date", "Il ne verra que vos jours libres."],
  },
  {
    // Sa demande du 8 décembre 2026, planche `appli/soignee/devis-sans-date.html`.
    id: "devis-sans-date",
    ecran: "Devis",
    ou: "après « Choisir la date », sous le calendrier",
    intitule: "Envoyer un devis sans proposer de date",
    motsCles: ["sans", "date", "aucune", "envoyer", "devis", "plus tard", "convenir"],
    geste: "Ne touchez aucun jour, ou décochez celui que Cause a posé, puis « Envoyer sans date ».",
    reserve:
      "Éteint, votre client signe sans date. Allumez « Votre client peut proposer une date » pour qu'il choisisse la sienne parmi vos jours libres.",
    source: ENVOI,
    preuves: ["Envoyer sans date", "Aucun jour, le devis part sans date.", "Votre client peut proposer une date"],
  },
  {
    id: "devis-duree-envoi",
    ecran: "Devis",
    ou: "après « Choisir la date », en haut de la feuille",
    intitule: "Changer la durée du chantier avant d'envoyer",
    motsCles: ["duree", "jours", "longtemps", "combien", "temps", "changer", "demi"],
    geste: "Appuyez sur « changer » à côté de la durée, puis choisissez sous « Ce chantier prend ».",
    source: ENVOI,
    preuves: ["changer", 'label="Ce chantier prend"'],
  },
  {
    id: "devis-jour-libre",
    ecran: "Devis",
    ou: "après « Choisir la date », dans le calendrier",
    intitule: "Voir si l'équipe est libre un jour donné",
    motsCles: ["libre", "occupe", "disponible", "dispo", "place", "matin", "apres", "planning"],
    geste: "Touchez le jour : dessous, Cause montre le matin et l'après-midi de votre planning.",
    reserve: "Si le jour ne va pas, Cause propose un autre jour : appuyez sur « Proposer le » jour indiqué.",
    source: ENVOI,
    preuves: ["JourneeRegardee", "Proposer le "],
    ailleurs: [{ source: "src/app/chantiers/[id]/export/JourneeRegardee.tsx", preuves: ['"Matin"', '"Après-midi"'] }],
  },
  {
    id: "devis-date-effacer",
    ecran: "Devis",
    ou: "après « Choisir la date », sous le calendrier",
    intitule: "Enlever ou déplacer un jour proposé",
    motsCles: ["enlever", "effacer", "retirer", "deplacer", "jour", "date", "annuler"],
    geste: "Touchez le jour proposé pour l'effacer, puis le jour que vous voulez à la place.",
    source: ENVOI,
    preuves: ["Touchez un jour du chantier pour l’effacer", "onClick={() => toucherLeJour(jour)}"],
  },
  {
    id: "devis-envoi-coordonnee",
    ecran: "Devis",
    ou: "après « Choisir la date », quand le client n'a ni numéro ni e-mail",
    intitule: "Envoyer à un client sans téléphone ni e-mail enregistré",
    motsCles: ["numero", "telephone", "mail", "email", "manque", "coordonnee", "joindre"],
    geste: "Choisissez « Par SMS », « Par e-mail » ou « Par WhatsApp », tapez le numéro ou l'adresse, puis « Enregistrer et continuer ».",
    source: ENVOI,
    preuves: ['titre: "Par SMS"', 'titre: "Par e-mail"', 'titre: "Par WhatsApp"', "Enregistrer et continuer"],
  },
  {
    id: "devis-envoi-annuler",
    ecran: "Devis",
    ou: "après « Choisir la date », en bas de la feuille",
    intitule: "Fermer la feuille d'envoi sans rien envoyer",
    motsCles: ["annuler", "fermer", "retour", "envoyer", "pas", "stop"],
    geste: "Appuyez sur « Annuler » sous « Envoyer le devis ».",
    source: ENVOI,
    preuves: ['aria-label="Annuler l’envoi"', "Annuler"],
  },
  // --- Le devis parti ---------------------------------------------------------
  {
    id: "devis-etat",
    ecran: "Devis",
    ou: "« Chantiers » dans la barre du bas, puis le chantier",
    intitule: "Savoir si le client a répondu au devis",
    motsCles: ["repondu", "accepte", "reponse", "signe", "attente", "etat", "refuse", "valide"],
    geste:
      "Touchez le chantier dans « Chantiers » : en haut de l'écran Devis, l'état s'affiche, " +
      "par exemple « En attente de réponse », « Devis accepté » ou « Correction demandée ».",
    source: "src/lib/etat-envoi.ts",
    preuves: ['en_attente: "En attente de réponse"', 'accepte: "Devis accepté"', 'a_corriger: "Correction demandée"', 'retourne: "Devis retourné"', 'caduc: "Devis caduc"'],
    ailleurs: [{ source: PARTI, preuves: ["etatEnvoiLabel[etatAffiche]"] }],
    lieu: true,
  },
  {
    id: "devis-relancer",
    ecran: "Devis",
    ou: "un chantier dont le devis est parti, écran Devis, en bas",
    intitule: "Relancer le client qui n'a pas répondu",
    motsCles: ["relancer", "relance", "rappeler", "renvoyer", "lien", "nouvelles", "reponse"],
    geste: "Appuyez sur « Rouvrir le SMS », « Rouvrir l’e-mail » ou « Rouvrir WhatsApp » : le message s'ouvre avec le lien du devis.",
    reserve: "Le bouton n'est là que tant que le client n'a pas répondu.",
    source: TRANSMETTRE,
    preuves: ['relance: "Rouvrir le SMS"', 'relance: "Rouvrir l’e-mail"', 'relance: "Rouvrir WhatsApp"'],
  },
  {
    id: "devis-changer-canal",
    ecran: "Devis",
    ou: "un chantier dont le devis est parti, écran Devis, en bas",
    intitule: "Envoyer par un autre moyen : SMS, e-mail ou WhatsApp",
    motsCles: ["mail", "email", "sms", "whatsapp", "plutot", "changer", "canal", "message"],
    geste: "Appuyez sur « Plutôt par e-mail », « Plutôt par SMS » ou « Plutôt par WhatsApp ».",
    reserve:
      "S'il manque le numéro ou l'adresse, tapez-le dans la case qui apparaît, puis « Enregistrer et ouvrir le message ».",
    source: TRANSMETTRE,
    preuves: ['bascule: "Plutôt par e-mail"', 'bascule: "Plutôt par SMS"', 'bascule: "Plutôt par WhatsApp"', "Enregistrer et ouvrir le message"],
  },
  {
    id: "devis-correction-demandee",
    ecran: "Devis",
    ou: "un chantier marqué « Correction demandée », écran Devis",
    intitule: "Traiter une correction demandée par le client",
    motsCles: ["correction", "demandee", "client", "message", "erreur", "corriger", "renvoyer"],
    geste: "Lisez le message du client sous l'état, puis appuyez sur « Corriger et renvoyer ».",
    source: PARTI,
    preuves: ['"Corriger et renvoyer"', "messageClient &&"],
    ailleurs: [{ source: "src/lib/etat-envoi.ts", preuves: ['a_corriger: "Correction demandée"'] }],
  },
  {
    id: "devis-reprendre-refuse",
    ecran: "Devis",
    ou: "un chantier dont le devis est retourné ou caduc, écran Devis",
    intitule: "Reprendre un devis refusé ou dont le lien a expiré",
    motsCles: ["refuse", "retourne", "expire", "caduc", "reprendre", "lien", "valable"],
    geste: "Appuyez sur « Reprendre le devis », corrigez si besoin, puis renvoyez avec « Choisir la date ».",
    source: PARTI,
    preuves: ['"Reprendre le devis"', 'etatEnvoi === "caduc"'],
    ailleurs: [{ source: "src/lib/etat-envoi.ts", preuves: ['retourne: "Devis retourné"', 'caduc: "Devis caduc"'] }],
  },
  // --- Ce que voit le client ------------------------------------------------
  {
    id: "devis-client-page",
    ecran: "Page du devis chez le client",
    ou: "le lien reçu par le client, dans son SMS, son e-mail ou son WhatsApp",
    intitule: "Ce que le client voit quand il ouvre le devis",
    motsCles: ["client", "voit", "recoit", "page", "lien", "affiche", "apercu"],
    geste:
      "Il voit le numéro du devis, le total HT, la TVA et le TTC, les dates proposées, " +
      "et trois boutons : « J'accepte ce devis », « Une correction avant d'accepter » et « Je ne donne pas suite ».",
    source: PUBLIC,
    preuves: ["J'accepte ce devis", "Une correction avant d", "Je ne donne pas suite"],
    ailleurs: [{ source: PUBLIC_PAGE, preuves: ["Devis n° ", "Total TTC", "Télécharger mon devis"] }],
  },
  {
    id: "devis-client-accepter",
    ecran: "Page du devis chez le client",
    ou: "le lien reçu par le client",
    intitule: "Comment le client accepte le devis",
    motsCles: ["accepter", "accepte", "signer", "signature", "valider", "accord", "client", "doigt"],
    // **Corrigée le 15 décembre 2026** : depuis le 18 novembre, l'accord part
    // signé. La fiche s'arrêtait au premier « J'accepte ce devis », qui ne fait
    // plus qu'ouvrir la feuille de la signature.
    geste:
      "Le client coche la date qui lui va et appuie sur « J'accepte ce devis » : la feuille « Votre signature » s'ouvre. " +
      "Il signe au doigt dans le cadre, puis appuie de nouveau sur « J'accepte ce devis ».",
    reserve:
      "Sans signature, rien ne part ; « Effacer » recommence le trait. Son accord est horodaté et gardé avec le devis, et la date est retenue dans votre planning.",
    source: PUBLIC,
    preuves: ["J'accepte ce devis", 'name="choixDate"', "setSignatureOuverte(true)", 'data-atlas="signature-devis"', "Votre signature", "<Signature"],
    ailleurs: [
      { source: PUBLIC_PAGE, preuves: ["Votre accord est horodaté et conservé avec le devis."] },
      { source: "src/components/atlas/Signature.tsx", preuves: ["Effacer"] },
      { source: "src/lib/signature-au-doigt.ts", preuves: ["Signez dans le cadre, au doigt, avant d'accepter le devis."] },
    ],
  },
  {
    id: "devis-client-autre-date",
    ecran: "Page du devis chez le client",
    ou: "le lien reçu par le client, sous les dates proposées",
    intitule: "Comment le client propose une autre date",
    motsCles: ["client", "autre", "date", "propose", "convient", "pas", "changer"],
    geste:
      "Le client coche « Cette date ne me convient pas ? Je propose », touche un jour libre, " +
      "puis « Retenir cette date » et « J'accepte ce devis ».",
    reserve: "Seulement si vous avez laissé allumé « Votre client peut proposer une autre date ».",
    source: PUBLIC,
    preuves: ["libelleAutreDate", "libelleRetenir", "envoi.autreDateAutorisee"],
    ailleurs: [{ source: "src/lib/libelle-dates.ts", preuves: ["Cette date ne me convient pas ? Je propose", "Retenir cette date"] }],
  },
  {
    id: "devis-client-correction",
    ecran: "Page du devis chez le client",
    ou: "le lien reçu par le client",
    intitule: "Comment le client demande une correction",
    motsCles: ["client", "correction", "erreur", "corriger", "demande", "message", "modifier"],
    geste: "Le client écrit l'erreur dans la case sous les dates, puis appuie sur « Une correction avant d'accepter ».",
    reserve: "Sans texte écrit, le bouton refuse. Vous lisez son message sur l'écran Devis du chantier.",
    source: PUBLIC,
    preuves: ["Écrivez-la, votre artisan la lira.", "Une correction avant d", "Écrivez d'abord ce qui doit être corrigé."],
  },
  {
    id: "devis-client-refuser",
    ecran: "Page du devis chez le client",
    ou: "le lien reçu par le client",
    intitule: "Comment le client refuse le devis",
    motsCles: ["refuser", "refus", "client", "suite", "non", "decline", "annule"],
    geste: "Le client appuie sur « Je ne donne pas suite », puis « Oui, je ne donne pas suite ».",
    reserve: "Chez vous, le devis passe à « Devis retourné » et peut être repris.",
    source: PUBLIC,
    preuves: ["Je ne donne pas suite", "Oui, je ne donne pas suite", "Revenir au devis"],
  },
  {
    id: "devis-client-telecharger",
    ecran: "Page du devis chez le client",
    ou: "le lien reçu par le client, sous le total",
    intitule: "Comment le client télécharge son devis",
    motsCles: ["client", "telecharger", "pdf", "garder", "imprimer", "copie"],
    geste: "Le client appuie sur « Télécharger mon devis ».",
    reserve: "Le bouton reste là après son acceptation.",
    source: PUBLIC_PAGE,
    preuves: ["Télécharger mon devis", "BoutonTelechargerDevis jeton"],
    ailleurs: [{ source: "src/app/devis/[jeton]/BoutonTelechargerDevis.tsx", preuves: ["Télécharger mon devis"] }],
  },
  {
    id: "devis-client-retractation",
    ecran: "Page du devis chez le client",
    ou: "le lien reçu par le client, sous les dates",
    intitule: "Le délai de rétractation de 14 jours sur une date proche",
    motsCles: ["retractation", "14", "delai", "quatorze", "commencer", "avant", "legal"],
    geste: "Si la date tombe dans ses 14 jours de rétractation, le client coche la case pour demander que les travaux commencent avant.",
    reserve: "La case n'apparaît que pour une date proche.",
    source: PUBLIC,
    preuves: ["<CaseDemarrageAnticipe />"],
    ailleurs: [
      {
        source: "src/app/devis/[jeton]/CaseDemarrageAnticipe.tsx",
        preuves: ["Je demande expressément que les travaux commencent avant sa fin.", 'name="demarrageAnticipe"'],
      },
    ],
  },
  {
    id: "devis-client-lien-expire",
    ecran: "Page du devis chez le client",
    ou: "le lien reçu par le client",
    intitule: "Le client voit « Ce lien n'est plus valable »",
    motsCles: ["lien", "marche", "valable", "expire", "ouvre", "client", "plus"],
    geste: "Ouvrez le chantier, appuyez sur « Reprendre le devis », puis renvoyez-le avec « Choisir la date ».",
    source: PUBLIC_PAGE,
    preuves: ["Ce lien n'est plus valable"],
    ailleurs: [{ source: PARTI, preuves: ['"Reprendre le devis"'] }],
  },
  {
    id: "devis-ligne-retirer",
    ecran: "Devis",
    ou: "le devis complet d'un chantier",
    intitule: "Retirer une ligne du devis",
    motsCles: ["devis", "ligne", "supprimer", "retirer", "enlever", "effacer"],
    // **Plus de glissement sur le devis depuis le 16 octobre 2026** : la croix
    // seule retire, `FICHE_RETRAIT` (« glissez ») ne vaut plus pour lui.
    geste:
      "Appuyez sur la croix, en haut à droite de la ligne. " +
      "La ligne tombe et « Annuler » reste six secondes en bas de l'écran.",
    reserve: "Un devis déjà parti chez le client ne se modifie plus : il faut le reprendre (voir « Corriger un devis envoyé »).",
    source: "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx",
    // La croix vit dans `CroixDeLaLigne` depuis le 17 décembre 2026 : la
    // facture monte la même.
    preuves: ["<CroixDeLaLigne", "useRetraits"],
    ailleurs: [{ source: "src/components/atlas/CroixDeLaLigne.tsx", preuves: ['data-atlas="croix-ligne"'] }],
  },
  {
    id: "devis-remise",
    // **Sur la facture AUSSI, depuis le 11 septembre 2026** — sa demande :
    // *« on n'a pas mis la réduction client cliquable comme sur le devis »*. La
    // fiche qui ne nommerait que le devis l'enverrait chercher là où il n'a
    // pas besoin d'aller.
    ecran: "Devis et facture",
    ou: "sous le total",
    intitule: "Faire une remise au client",
    motsCles: [
      "remise",
      "reduction",
      "geste",
      "pourcentage",
      "rabais",
      "prix",
      "accorde",
      "facture",
    ],
    geste: "Appuyez sur « Remise » sous le total, tapez le pourcentage ou touchez 5, 10 ou 15 % : la feuille montre ce qu'elle retire avant de l'appliquer.",
    // **La pièce commune, et non plus l'écran du devis** : le geste est monté
    // par les deux écrans depuis qu'il l'a demandé sur la facture. Ancrée sur
    // un seul des deux, cette fiche rougirait au premier déménagement — c'est
    // ce qui vient d'arriver.
    source: "src/components/atlas/Remise.tsx",
    preuves: ["Remise, en pourcentage", "Appliquer la remise", "export function FeuilleDeLaRemise"],
    ailleurs: [
      { source: DC, preuves: ["<FeuilleDeLaRemise", 'libelle="Remise"'] },
      {
        source: "src/app/chantiers/[id]/facture/travaux-supplementaires/TravauxSupplementairesClient.tsx",
        preuves: ["<FeuilleDeLaRemise", 'libelle="Remise"'],
      },
    ],
  },
  {
    id: "devis-apercu",
    ecran: "Devis",
    ou: "en bas du devis complet",
    intitule: "Voir le devis tel que le client le recevra",
    motsCles: ["apercu", "pdf", "voir", "regarder", "imprimer", "devis", "telecharger"],
    geste: "Appuyez sur « Aperçu du PDF ».",
    source: "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx",
    preuves: ["Aperçu du PDF"],
  },
  // --- Ce qui est arrivé en novembre et décembre 2026 -------------------------
  {
    id: "devis-lier-forfait",
    ecran: "Devis",
    ou: "un chantier, écran Devis, pastille « Forfait » à côté de « Main d’œuvre »",
    intitule: "Lier plusieurs lignes en un seul forfait",
    motsCles: ["lier", "forfait", "regrouper", "grouper", "fusionner", "reunir", "rassembler", "plusieurs", "lignes", "seule"],
    geste:
      "Appuyez sur « Forfait », touchez les lignes à réunir, puis « Lier 2 lignes en un forfait » en bas (le nombre suit vos lignes). " +
      "Elles deviennent une seule ligne au forfait, au prix de leur somme, chaque travail écrit dans sa description.",
    reserve: "Chaque ligne doit avoir son prix, et toutes la même TVA. « Annuler » sort du choix sans rien lier. Pas sur un devis parti.",
    source: DC,
    preuves: ['libelle="Forfait"', 'repere="choisir-un-forfait"', 'data-atlas="choisir-pour-le-forfait"', "<BarreDuForfait", "lierEnForfaitAction"],
    ailleurs: [
      { source: "src/components/atlas/ChoixDuForfait.tsx", preuves: ["Touchez les lignes à lier", "lignes en un forfait", "Annuler"] },
      {
        source: "src/lib/lier-en-forfait.ts",
        preuves: ["attend son prix : chiffrez-la avant de la lier.", "Ces lignes ne sont pas à la même TVA : un forfait n'a qu'un taux."],
      },
    ],
  },
  {
    id: "devis-delier-forfait",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous la description du forfait",
    intitule: "Délier un forfait pour retrouver ses lignes",
    motsCles: ["delier", "forfait", "separer", "defaire", "detacher", "retrouver", "lignes"],
    geste: "Appuyez sur « Délier », sous la description du forfait : les lignes reviennent comme avant, chacune avec son prix.",
    reserve: "Pas sur un devis parti.",
    source: DC,
    preuves: ['data-atlas="delier-le-forfait"', "Délier", "delierLeForfaitAction"],
  },
  {
    id: "devis-mise-en-forme",
    ecran: "Devis",
    ou: "un chantier, écran Devis, en écrivant la description d'une ligne",
    intitule: "Mettre en gras, en couleur, surligner ou faire une liste dans la description",
    motsCles: ["gras", "italique", "souligner", "barrer", "couleur", "surligner", "stylo", "puces", "liste", "numerotee", "police", "taille", "mise en forme", "texte"],
    geste:
      "Touchez la description d'une ligne : un bandeau s'ouvre sur le clavier. Sélectionnez les mots, puis touchez G (gras), I (italique), S (souligné), ab (barré), " +
      "A pour la couleur, le stylo pour surligner, les puces ou les numéros pour une liste, la police ou la taille. Le dernier bouton, le T suivi d'une croix, efface la mise en forme.",
    reserve:
      "Les deux flèches au début du bandeau annulent et rétablissent. Un texte collé arrive sans mise en forme. " +
      "Le même bandeau sert sur la facture, dans « Modifier la facture » et « Remplir la facture ». Pas sur un devis parti.",
    source: "src/app/chantiers/[id]/devis-complet/BandeauMiseEnForme.tsx",
    preuves: [
      'aria-label="Mise en forme"',
      'nom="Gras"',
      'nom="Italique"',
      'nom="Souligné"',
      'nom="Barré"',
      'nom="Couleur du texte"',
      'nom="Surligner"',
      'nom="Liste à puces"',
      'nom="Liste numérotée"',
      'nom="Police"',
      'nom="Taille"',
      'nom="Annuler"',
      'nom="Rétablir"',
      'nom="Effacer la mise en forme"',
    ],
    ailleurs: [
      { source: DC, preuves: ["<DescriptionMiseEnForme"] },
      { source: "src/app/chantiers/[id]/devis-complet/DescriptionMiseEnForme.tsx", preuves: ["onPaste=", 'getData("text/plain")', "!fige &&"] },
      { source: "src/app/chantiers/[id]/facture/travaux-supplementaires/TravauxSupplementairesClient.tsx", preuves: ["<DescriptionMiseEnForme"] },
    ],
  },
  {
    id: "devis-dicter-mise-en-forme",
    ecran: "Devis",
    ou: "en dictant un chantier, ou une correction au micro du devis",
    intitule: "Dicter la ponctuation et la mise en forme : deux points, à la ligne, en gras",
    motsCles: ["dicter", "dictee", "deux points", "retour", "saute", "tiret", "puce", "gras", "souligne", "surligne", "ponctuation", "virgule", "majuscules"],
    geste:
      "Dites-les comme à une secrétaire. « deux points » pose « : », et ce que vous dites ensuite va sous ce titre, dans la même ligne du devis. " +
      "« à la ligne » passe à la ligne, « saute une ligne » laisse une ligne vide, « tiret » ou « puce » commence une liste. " +
      "« en gras », « en italique », « souligné », « barré », « surligné », « taille 20 », « en doré », « en bordeaux » ou « en vert pin » s'appliquent aux mots que vous venez de dire.",
    reserve: "Sans ces mots, chaque travail dicté garde sa propre ligne. Les autres couleurs ne se dictent pas.",
    source: "src/lib/forme-dictee.ts",
    preuves: [
      "« deux points » : le signe « : »",
      "« saute une ligne », « nouveau paragraphe »",
      "« tiret »",
      "« en gras » [gras]",
      "« en doré », « en bordeaux », « en vert pin »",
      "SANS ces mots, rien ne change",
    ],
    ailleurs: [{ source: "src/lib/rediger-un-libelle.ts", preuves: ["${DICTER_LA_FORME}"] }],
  },
  {
    id: "devis-signature-client",
    ecran: "Devis",
    ou: "« Chantiers » dans la barre du bas, « Vos clients », le nom du client, onglet « Devis »",
    intitule: "Retrouver la signature du client sur un devis accepté",
    motsCles: ["signature", "signe", "signee", "bon", "accord", "preuve", "trait"],
    geste:
      "Ouvrez le devis accepté : sa signature est dans le cadre « Bon pour accord, signature du client », avec la ligne « Signé en ligne par », son nom et le jour.",
    reserve: "Le devis du chantier, ouvert en entier, la montre aussi tout en bas.",
    source: "src/app/chantiers/[id]/devis-complet/PiedDuDevis.tsx",
    preuves: ["Bon pour accord, signature du client", 'alt="Signature du client"', "phraseDeLaSignatureEnLigne(signature.nom, signature.jour)"],
    ailleurs: [
      { source: DC, preuves: ["<PiedDuDevis"] },
      { source: "src/lib/devis-signe-en-ligne.ts", preuves: ["Signé en ligne par ${nom}"] },
      { source: "src/server/pdf/devis-pdf.ts", preuves: ["phraseDeLaSignatureEnLigne(signature.nom, signature.jour)"] },
      { source: "src/app/clients/[id]/page.tsx", preuves: ['libelle: "Devis"'] },
    ],
  },
  {
    id: "devis-accord-avant-delai",
    ecran: "Planning",
    ou: "« Planning » dans la barre du bas, en posant un chantier dans les 14 jours de son client",
    intitule: "Commencer avant la fin du délai de rétractation de 14 jours",
    motsCles: ["retractation", "14", "quatorze", "delai", "commencer", "avant", "accord", "attend", "legal"],
    geste:
      "Posez le chantier : si le jour tombe dans le délai du client, Cause demande « Commencer le … ? ». " +
      "« Lui demander son accord » pose le chantier et ouvre votre messagerie avec le lien du devis ; « Ajouter sans son accord » le pose quand même ; « Choisir un autre jour » ne pose rien.",
    // Ce que la loi en dit, sur son « oui » du 15 décembre 2026 : relu sur
    // service-public.gouv.fr (F10485, vérifié le 1er janvier 2026), qui renvoie
    // à L221-25. Légifrance refuse les lectures automatiques.
    reserve:
      "Tant qu'il n'a pas répondu, le chantier porte « Attend l'accord de » en rouge : touchez-le pour « Continuer sans son accord » ou « Renvoyer le message ». " +
      "Un particulier qui se rétracte dans ses 14 jours ne vous doit rien pour le travail fait sans son accord ; avec son accord, il paie ce qui est fait. " +
      "C'est l'article L221-25 du Code de la consommation.",
    source: "src/app/planning/FeuillesDeLAccord.tsx",
    preuves: ["Commencer le {jourDuTitre(accord.jour)} ?", "Lui demander son accord", "Ajouter sans son accord", "Choisir un autre jour", "Continuer sans son accord", "Renvoyer le message"],
    ailleurs: [
      { source: "src/app/planning/PlanningClient.tsx", preuves: ["<FeuilleDuDelai", "<FeuilleDeLAttente", "composerMessageAccord("] },
      { source: "src/app/planning/CarteDuJour.tsx", preuves: ['data-atlas="attend-accord"', "Attend l'accord de ${c.accord.qui}"] },
    ],
  },
  {
    id: "devis-client-accord-delai",
    ecran: "Page du devis chez le client",
    ou: "le lien du devis reçu par le client, cadre « Votre intervention »",
    intitule: "Comment le client accepte que les travaux commencent avant la fin de son délai",
    motsCles: ["client", "accord", "retractation", "delai", "commencer", "avant", "confirmer", "attendre", "intervention"],
    geste:
      "Sur son lien, sous « Votre intervention », il lit « Votre artisan peut commencer le … », coche la case, puis « Je confirme cette date ». " +
      "« Je préfère attendre » vous laisse lui proposer un jour après la fin de son délai.",
    reserve: "Sans la case cochée, la date n'est pas confirmée. Sa réponse reste ensuite écrite dans le même cadre.",
    source: "src/app/devis/[jeton]/QuestionDeLAccord.tsx",
    preuves: ["Votre artisan peut commencer le", "<CaseDemarrageAnticipe />", "Je confirme cette date", "Je préfère attendre", "Cochez la case pour confirmer."],
    ailleurs: [
      {
        source: "src/app/devis/[jeton]/VotreIntervention.tsx",
        preuves: ["Votre intervention", "Vous avez demandé que les travaux commencent avant la fin de votre délai.", "Votre artisan vous proposera un jour après le"],
      },
      { source: PUBLIC_PAGE, preuves: ["<VotreIntervention"] },
    ],
  },
  {
    id: "devis-mise-en-page",
    ecran: "Devis",
    ou: "un chantier, écran Devis, « Aperçu du PDF » en bas",
    intitule: "Commencer une nouvelle page ou ajouter un espace dans le PDF du devis",
    motsCles: ["saut", "nouvelle", "espace", "espacer", "aerer", "mise en page", "couper", "apercu", "pdf", "blanc"],
    geste:
      "Ouvrez « Aperçu du PDF » et touchez la ligne voulue. « Nouvelle page » la fait commencer en haut de la page suivante ; " +
      "« Un espace ici » laisse un blanc à cet endroit, et « Encore un espace » l'agrandit. « Tout remettre » efface vos sauts et vos espaces.",
    reserve:
      "Seulement tant que le devis n'est pas parti. Un saut ou un espace se retire par sa croix ; sur l'écran du devis, le saut se lit « Saut de page ».",
    source: "src/app/documents/pdf/VisionneusePdf.tsx",
    preuves: ['data-atlas="action-saut-de-page"', "Nouvelle page", '"Encore un espace" : "Un espace ici"', "Tout remettre", 'aria-label="Retirer le saut de page"'],
    ailleurs: [
      { source: "src/app/chantiers/[id]/devis-complet/SautDuDevis.tsx", preuves: ["Saut de page", 'aria-label="Retirer le saut de page"'] },
      { source: "src/server/repositories/devis.ts", preuves: ['const modifiable = d.statut === "brouillon";'] },
    ],
  },
  {
    id: "devis-pdf-zoom",
    ecran: "Aperçu du PDF",
    ou: "un PDF ouvert dans Cause : devis, facture, attestation",
    intitule: "Agrandir un PDF pour le lire",
    motsCles: ["zoom", "zoomer", "agrandir", "grossir", "loupe", "doigts", "petit", "lire", "pincer"],
    geste: "Écartez deux doigts sur le document pour l'agrandir. « Page entière » le remet à sa taille.",
    reserve: "Deux touches rapides l'agrandissent aussi, sauf dans l'aperçu d'un devis pas encore parti, où toucher une ligne sert aux sauts de page.",
    source: "src/components/atlas/ZoomDuDocument.tsx",
    preuves: ["e.touches.length !== 2", "Page entière", "doubleToucher"],
    ailleurs: [{ source: "src/app/documents/pdf/VisionneusePdf.tsx", preuves: ["<ZoomDuDocument", "doubleToucher={!modifiable}"] }],
  },
  {
    id: "devis-prix-achat",
    ecran: "Devis",
    ou: "un chantier, écran Devis, sous la description d'une ligne sans prix",
    intitule: "Prendre le prix d'achat d'un fournisseur pour une ligne",
    motsCles: ["fournisseur", "fournisseurs", "achat", "acheter", "materiel", "marge", "piece", "terreau", "magasin"],
    geste:
      "Écrivez la pièce dans la description d'une ligne sans prix : vos prix d'achat chez vos fournisseurs s'affichent dessous, le moins cher d'abord. " +
      "Touchez-en un : le prix avec votre marge se pose sur la ligne, et le fournisseur reste écrit dessous. Touchez ce nom pour en changer.",
    reserve:
      "Pour vous seul : le fournisseur n'apparaît jamais sur le devis du client. Une ligne dictée chiffrée par un prix d'achat porte aussi son nom. " +
      "Les prix et la marge se règlent dans Réglages, « Fournisseurs et partenaires ».",
    source: "src/app/chantiers/[id]/devis-complet/PrixDAchatDeLaLigne.tsx",
    preuves: ['data-atlas="prix-d-achat-propose"', 'data-atlas="achat-retenu"', "PROPOSES_AU_PLUS = 4"],
    ailleurs: [
      { source: DC, preuves: ["<PrixDAchatDeLaLigne", "ceQuiManqueEnMots(calcul.manque, c.rubrique)"] },
      { source: "src/lib/prix-achat.ts", preuves: ["a.cout.comparedTo(b.cout)", "Votre marge sur le matériel est à donner, dans Ce que je paie."] },
      { source: "src/server/chiffrage/proposition-prix.ts", preuves: ["achatRetenu: p.achatRetenu"] },
      { source: "src/lib/rubriques-reglages.ts", preuves: ['nom: "Fournisseurs et partenaires"'] },
    ],
  },
  {
    id: "devis-reprise-augmenter",
    ecran: "Devis",
    ou: "un devis repris avec « Dernier devis », en haut",
    intitule: "Augmenter les prix d'un devis repris, ou prendre ceux de ma grille",
    motsCles: ["augmenter", "hausse", "augmentation", "pourcentage", "repris", "reprise", "dernier", "ancien", "grille", "actualiser", "indexer"],
    geste:
      "En haut du devis repris, sous « Augmenter les prix », touchez « + 5 % », « + 10 % » ou « + 30 % », ou tapez le pourcentage. " +
      "Si vos tarifs ont changé depuis, « Votre grille a changé » le demande d'abord : « Mettre à jour » prend vos prix du jour, « Garder les anciens » les laisse.",
    reserve:
      "La hausse ne touche que les lignes reprises que vous n'avez pas retouchées. Les taux ne s'ajoutent pas : 10 % après 5 % donne 10 %. « Changer » revient sur votre réponse.",
    source: "src/app/chantiers/[id]/devis-complet/RepriseDuDevis.tsx",
    preuves: ["Augmenter les prix", "const PASTILLES = [5, 10, 30]", "`+ ${t} %`", 'aria-label="Autre pourcentage"', "Votre grille a changé", "Mettre à jour", "Garder les anciens", "Changer"],
    ailleurs: [{ source: DC, preuves: ["<RepriseDuDevis"] }],
  },
  {
    id: "devis-sous-traitance",
    ecran: "Devis",
    ou: "un chantier dont le client est une entreprise, écran Devis, sous les lignes",
    intitule: "Faire un devis de sous-traitance, en autoliquidation",
    motsCles: ["sous", "traitance", "soustraitance", "traitant", "autoliquidation", "autoliquider", "entreprise", "btp"],
    geste: "Allumez l'interrupteur « Sous-traitance, sans TVA » : les lignes passent sans TVA, et le total porte « TVA, autoliquidation » à 0 €.",
    reserve:
      "Seulement si vous êtes sous-traitant d'une autre entreprise. L'interrupteur n'apparaît que pour un client entreprise, hors franchise, et pas sur un devis parti.",
    source: DC,
    preuves: ['data-atlas="carte-sous-traitance-devis"', 'aria-label="Sous-traitance, sans TVA"', "Seulement si vous êtes sous-traitant d’une autre entreprise.", "TVA, autoliquidation"],
    ailleurs: [{ source: "src/app/chantiers/[id]/devis-complet/page.tsx", preuves: ['entreprise?.regimeTva !== "franchise" && estUneEntreprise('] }],
  },
  {
    id: "devis-franchise",
    ecran: "Devis",
    ou: "un chantier, écran Devis ou Modifier la facture, sous le Total HT",
    intitule: "Pourquoi mon devis ou ma facture n'a pas de TVA",
    motsCles: ["tva", "non", "applicable", "293", "cgi", "cibs", "franchise", "disparu", "absente", "total"],
    geste:
      "Votre entreprise est en franchise de TVA : à la place de la TVA, une ligne cite l'article 293 B du CGI, et le total s'appelle « Total à payer ». " +
      "Si vous n'êtes plus en franchise, touchez « Assujettie » dans Réglages, Mon entreprise, « Votre TVA ».",
    reserve:
      "Un devis garde le régime qu'il avait en partant : parti avec de la TVA, il la garde. Daté de 2027 ou après, la ligne cite l'article L. 233-3 du CIBS. " +
      "En sous-traitance, elle devient « TVA, autoliquidation ».",
    source: DC,
    preuves: ['data-atlas="tva-franchise"', '"Total à payer"'],
    ailleurs: [
      // La phrase entière ne vit que dans franchise-tva.ts (test-mention-franchise) : recopiée ici,
      // elle resterait l'ancienne le 1er janvier 2027. La fiche la prouve par l'article qu'elle cite.
      { source: "src/lib/franchise-tva.ts", preuves: ["art. 293 B du CGI", "L. 233-3", 'PASSAGE_AU_CIBS = "2027-01-01"'] },
      { source: "src/app/chantiers/[id]/devis-complet/page.tsx", preuves: ["sousFranchise(devisRow.entrepriseRegimeTva, devisRow.tauxTva)"] },
      { source: "src/app/chantiers/[id]/facture/travaux-supplementaires/TravauxSupplementairesClient.tsx", preuves: ['data-atlas="tva-franchise"'] },
      { source: "src/app/reglages/identite/IdentiteClient.tsx", preuves: ["Votre TVA", "Assujettie"] },
    ],
  },
];
