/**
 * Mode d'emploi : Pour mon comptable, son accès, Ma banque et les numéros de compte.
 *
 * Chaque fiche se prouve contre le code (`scripts/test-mode-emploi.ts`) : la
 * règle, la recherche et le pourquoi vivent dans `src/lib/mode-emploi.ts`.
 */
import type { FicheModeEmploi } from "../mode-emploi";

const TERMINES = "src/app/termines/page.tsx";
const PAGE = "src/app/termines/comptable/page.tsx";
const DOSSIER = "src/app/termines/comptable/DossierEnCours.tsx";
const CARTE = "src/app/termines/comptable/CarteARegarder.tsx";
const PRISE = "src/components/atlas/PriseDuTicket.tsx";
const ARRET = "src/app/termines/comptable/ArretDuDossier.tsx";
const APERCU = "src/app/termines/comptable/apercu/ApercuDuDossier.tsx";
const RELEVE = "src/app/termines/comptable/[periode]/Releve.tsx";
const RANGES = "src/app/termines/comptable/dossiers/MesDossiers.tsx";
const VOTRE = "src/app/termines/comptable/votre-comptable/VotreComptable.tsx";
const ACCES = "src/lib/acces-comptable.ts";
const JOURS = "src/app/termines/comptable/jours-travailles/JoursTravailles.tsx";
const NOTIFS = "src/app/Notifications.tsx";
const BANQUE = "src/app/reglages/banque/page.tsx";
const VIREMENT = "src/app/ReponseVirement.tsx";
const COMPTES = "src/app/reglages/comptes/NumerosDeCompte.tsx";
const FEUILLE_COMPTE = "src/components/atlas/FeuilleDuNumero.tsx";
const PAR_FOURNISSEUR = "src/app/reglages/comptes/ParFournisseur.tsx";
const CORRIGE = "src/app/termines/comptable/dossiers/CorrigeParMonComptable.tsx";
const ACHATS = "src/app/termines/tva/AchatsTva.tsx";
const FEUILLE = "src/app/termines/tva/FeuilleAchat.tsx";
const PAYE_PAR = "src/app/termines/tva/PayePar.tsx";
const EN_DOUBLE = "src/app/termines/tva/EnDouble.tsx";
const TVA = "src/app/termines/tva/page.tsx";

const OU = "« Terminés » dans la barre du bas, puis « Pour mon comptable »";
const OU_RANGES = `${OU}, puis « Mes dossiers justifiés »`;
const OU_BANQUE = "Réglages, puis « Ma banque », ou « Relier ma banque » dans « Pour mon comptable »";
const OU_TVA = "« Terminés » dans la barre du bas, puis « Ma TVA à déclarer »";

export const FICHES_COMPTABLE: FicheModeEmploi[] = [
  // --- Pour mon comptable : le dossier en cours ------------------------------
  {
    id: "comptable-ouvrir",
    ecran: "Pour mon comptable",
    ou: "« Terminés », dans la barre du bas",
    intitule: "Trouver le dossier à donner à son comptable, ses relevés de banque",
    motsCles: ["comptable", "dossier", "releve", "releves", "banque", "justifier", "justificatifs", "sont", "trouver", "comptabilite"],
    geste:
      "Touchez « Terminés » dans la barre du bas, puis la case « Pour mon comptable » : le dossier en cours, " +
      "ses relevés de banque et les lignes à justifier.",
    reserve: "Fermé au commercial et au salarié.",
    source: TERMINES,
    preuves: ['href="/termines/comptable"', "Pour mon comptable", "Dossier en cours"],
    ailleurs: [{ source: PAGE, preuves: ['titre="Pour mon comptable"'] }],
    lieu: true,
  },
  {
    id: "comptable-justifier-ticket",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Justifier un paiement par carte avec la photo du ticket",
    motsCles: ["ticket", "photo", "photographier", "justifier", "carte", "depense", "achat", "ligne", "banque"],
    geste:
      "Sous « À justifier », touchez « Photographier le ticket » sur la ligne, puis « Scan automatique » ou « Photo ou fichier ». " +
      "Le ticket gardé s'affiche : « Continuer », vérifiez les montants, puis « Ajouter aux achats » : le ticket rejoint sa ligne.",
    reserve: "Une pièce du même montant attend déjà : Cause la propose, touchez-la, ou « Ce n'est pas lui » pour en photographier une autre. À plusieurs, elle demande laquelle.",
    source: CARTE,
    preuves: ["Photographier le ticket", "s du même montant. ${pieces.feminin", "Ce n’est pas lui", "Ticket rangé, il rejoint sa ligne."],
    ailleurs: [
      { source: PRISE, preuves: ["Scan automatique", "Photo ou fichier", "Le ticket gardé"] },
      { source: DOSSIER, preuves: ["À justifier", "<CarteARegarder"] },
      { source: FEUILLE, preuves: ['"Ajouter aux achats"'] },
    ],
  },
  {
    id: "comptable-ticket-perdu",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "J'ai perdu le ticket d'une dépense",
    motsCles: ["perdu", "ticket", "perte", "egare", "justifier", "mention"],
    geste: "Sur la ligne à justifier, touchez « Ticket perdu », puis « Valider ».",
    reserve: "La ligne porte alors la mention « ticket perdu », et sa TVA n'est pas déduite.",
    source: CARTE,
    preuves: ["Ticket perdu", "Validée sans ticket, la ligne porte la mention « ticket perdu ».", "Sa TVA ne sera pas déduite."],
  },
  {
    id: "comptable-joindre-facture",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Justifier un virement ou un prélèvement avec la facture du fournisseur",
    motsCles: ["fournisseur", "joindre", "virement", "prelevement", "pdf", "justifier", "sortie"],
    geste:
      "Sur la ligne à justifier, touchez « Joindre la facture », puis « Photographier la facture » " +
      "(une photo ou un PDF), ou choisissez une facture déjà rangée.",
    reserve: "Si le total ne se lit pas, Cause vous le fait taper, puis « Joindre ».",
    source: CARTE,
    preuves: ["Joindre la facture", "Photographier la facture", "Ou une facture déjà rangée :", "Le total ne se lit pas. Tapez-le."],
  },
  {
    id: "comptable-autre-chose",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Justifier une ligne sans facture : salaire, loyer, impôts, prêt, argent perso",
    motsCles: ["salaire", "loyer", "impots", "cotisations", "pret", "perso", "remboursement", "subvention", "comptes", "especes", "motif"],
    geste: "Sur la ligne à justifier, touchez « C'est autre chose », puis ce que c'est : un salaire, un loyer, un prêt, pour moi…",
    source: CARTE,
    preuves: ["C’est autre chose", 'data-atlas="choix-motif"'],
    ailleurs: [
      {
        source: "src/lib/pour-mon-comptable.ts",
        preuves: ['salaire: "Un salaire"', 'loyer: "Un loyer"', 'impots: "Impôts, cotisations"', 'perso: "Pour moi"', 'entre_comptes: "Entre mes comptes"'],
      },
    ],
  },
  {
    id: "comptable-entree-client",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Dire quelle facture un paiement reçu sur le compte vient régler",
    motsCles: ["paiement", "recu", "entree", "encaissement", "rapprocher", "confirmer", "regle"],
    geste:
      "Sur la ligne d'entrée à justifier, touchez « Choisir la facture », puis celle qui attend ce paiement, " +
      "ou « Une facture faite hors de Cause ».",
    reserve: "Celles qui tombent juste viennent en premier.",
    source: CARTE,
    preuves: ["Choisir la facture", "Les factures qui attendent leur paiement", "Une facture faite hors de Cause", "Facture confirmée."],
  },
  {
    id: "comptable-ecart-montant",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Le montant de la pièce n'est pas celui de la banque",
    motsCles: ["ecart", "montant", "different", "pareil", "meme", "partie", "pas", "correspond"],
    geste:
      "Cause écrit « Pas le même montant » et montre les deux. Touchez « La joindre quand même », " +
      "ou choisissez une autre pièce. Pour un paiement en plusieurs fois, « Elle paie une partie ».",
    source: CARTE,
    preuves: ["Pas le même montant", "La joindre quand même", '"Elle paie une partie"', '"Choisir une autre pièce"'],
  },
  {
    id: "comptable-check-up",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Relier d'un coup les tickets aux lignes de la banque",
    motsCles: ["check", "up", "verifier", "relier", "automatique", "tickets", "lignes", "rapprocher"],
    geste: "En bas de « Pour mon comptable », touchez « Check up » : Cause relie ce qu'il reconnaît et dit ce qui attend votre réponse.",
    reserve: "Le bouton n'apparaît qu'avec une banque reliée ou des lignes de banque.",
    source: DOSSIER,
    preuves: ['"Check up"', "bilanDuCheckUp(r)"],
    ailleurs: [{ source: "src/lib/pour-mon-comptable.ts", preuves: ["votre réponse.", "Rien à vérifier."] }],
  },
  {
    id: "comptable-releves",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Voir ses relevés de banque par mois, trimestre ou année",
    motsCles: ["releves", "releve", "mois", "trimestre", "annee", "periode", "entrees", "sorties", "depenses", "categories"],
    geste:
      "Sous « Mes relevés », touchez « Dossier en cours » (« Prochain dossier » juste après un arrêt) ou la case de l'année, choisissez « Mois », « Trimestre » " +
      "ou « Année », puis touchez une période : ses lignes, avec « Tout », « À justifier » et une pastille par catégorie.",
    source: DOSSIER,
    preuves: ["Mes relevés", '["dossier", enMots.titre', 'nom: "Mois"', 'nom: "Trimestre"', 'nom: "Année"', "/termines/comptable/${p.cle}"],
    ailleurs: [
      { source: RELEVE, preuves: ['nom: "Tout"', 'nom: "À justifier"'] },
      { source: "src/lib/pour-mon-comptable.ts", preuves: ['titre: "Prochain dossier"', 'titre: "Dossier en cours"'] },
    ],
  },
  {
    id: "comptable-categorie-ligne",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Changer la catégorie d'une ligne de banque",
    motsCles: ["categorie", "classer", "ranger", "changer", "compte", "numero", "ligne", "depense"],
    geste:
      "Ouvrez la période et touchez la ligne. Si elle a sa pièce, touchez encore sa catégorie. " +
      "Puis choisissez la bonne.",
    reserve: "« Reprendre celle que dit la pièce » revient à la catégorie d'origine.",
    source: RELEVE,
    preuves: ['data-atlas="changer-la-categorie"', "Reprendre celle que dit la pièce"],
    ailleurs: [{ source: "src/components/atlas/FeuilleDesCategories.tsx", preuves: ['aria-label="La catégorie de la ligne"'] }],
  },
  {
    id: "comptable-mauvais-ticket",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Détacher un ticket ou une facture reliés à la mauvaise ligne",
    motsCles: ["mauvais", "erreur", "detacher", "defaire", "ticket", "bonne", "relie", "annuler"],
    geste: "Ouvrez la période, touchez la ligne, puis « Ce n'est pas le bon ticket » (ou « la bonne facture »).",
    source: RELEVE,
    preuves: ["Ce n’est pas le bon ticket", "Ce n’est pas la bonne facture"],
  },
  {
    id: "comptable-voir-dossier",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Voir le dossier en PDF, Excel et FEC avant de l'arrêter",
    motsCles: ["apercu", "pdf", "excel", "fec", "fichier", "avant", "relire", "dossier"],
    geste: "Sous « Le dossier », touchez « Voir le dossier », puis « PDF », « Excel » ou « FEC ».",
    reserve: "Une ligne pas encore justifiée n'y est pas : l'écran le dit en tête.",
    source: ARRET,
    preuves: ["Voir le dossier"],
    ailleurs: [
      { source: APERCU, preuves: ['libelle: "PDF"', 'libelle: "Excel"', 'libelle: "FEC"', "lignes à justifier : elles n’y sont pas encore."] },
      { source: DOSSIER, preuves: ["Le dossier"] },
    ],
  },
  {
    id: "comptable-arreter",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Arrêter le dossier à une date et le ranger pour le comptable",
    motsCles: ["arreter", "cloturer", "fermer", "ranger", "date", "periode", "dossier", "fin", "mois", "exercice"],
    geste:
      "Sous « Le dossier », touchez « Arrêter mon dossier ici », choisissez la date « Au », touchez « Voir le dossier », " +
      "puis « Arrêter et ranger ». « Corriger » ramène au dossier.",
    reserve:
      "Possible une fois toutes les lignes justifiées. Un dossier rangé ne se retouche plus : ce que votre comptable y corrige s'y écrit, ou va au dossier suivant. " +
      "Un dossier ne passe pas la fin de votre exercice : la date proposée s'y arrête.",
    source: ARRET,
    preuves: ["Arrêter mon dossier ici", "Justifiez d’abord les lignes du dessus.", "Au", "Possible une fois", "useState(finProposee)"],
    ailleurs: [
      { source: APERCU, preuves: ['"Arrêter et ranger"', "Corriger"] },
      { source: "src/lib/pour-mon-comptable.ts", preuves: ["Un dossier ne passe pas la fin de votre exercice."] },
    ],
  },
  // --- Mes dossiers justifiés ------------------------------------------------
  {
    id: "comptable-mes-dossiers",
    ecran: "Mes dossiers justifiés",
    ou: OU,
    intitule: "Retrouver ses dossiers arrêtés, les télécharger en PDF, Excel ou FEC",
    motsCles: ["dossiers", "arretes", "anciens", "telecharger", "fec", "excel", "xlsx", "pdf", "archive", "sont", "retrouver"],
    geste:
      "Dans « Pour mon comptable », touchez « Mes dossiers justifiés ». Les chevrons changent d'année ; " +
      "sous chaque dossier, la ligne du PDF l'ouvre, celles de l'Excel et du FEC se téléchargent.",
    reserve: "Gardés dix ans. Avant l'effacement, une carte prévient : « Télécharger » ou « J'ai compris ».",
    source: RANGES,
    preuves: ['"XLSX" : "FEC"', "Dossier justifié, ", "dataAtlas={`telecharger-${f.forme}`}", "Dix ans sont passés", "J’ai compris", 'aria-label="Année d’avant"'],
    ailleurs: [{ source: DOSSIER, preuves: ["Mes dossiers justifiés", "Gardés dix ans"] }],
    lieu: true,
  },
  {
    id: "comptable-envoyer-dossier",
    ecran: "Mes dossiers justifiés",
    ou: OU_RANGES,
    intitule: "Envoyer un dossier à son comptable pour qu'il le vérifie",
    motsCles: ["envoyer", "transmettre", "comptable", "verifier", "mail", "dossier", "partager"],
    geste:
      "Sous le dossier, touchez « Envoyer au comptable », puis « Envoyer par e-mail » ou « Copier le lien ». " +
      "« Voir la page qu'il ouvre » montre ce qu'il verra.",
    reserve: "Le lien est privé et marche un an. Il y coche chaque ligne, puis signe ou renvoie à corriger.",
    source: RANGES,
    preuves: ["Envoyer au comptable", "Envoyer par e-mail", '"Copier le lien"', "Voir la page qu’il ouvre", "Il marche un an."],
  },
  {
    id: "comptable-correction-demandee",
    ecran: "Mes dossiers justifiés",
    ou: OU_RANGES,
    intitule: "Mon comptable a rejeté des lignes et demande une correction",
    motsCles: ["correction", "rejete", "rejetee", "rejet", "corriger", "refuse", "lignes", "comptable", "renvoye"],
    geste:
      "Sur la carte « Correction demandée » de l'accueil, touchez « Corriger les lignes ». Chaque ligne " +
      "« Rejetée par votre comptable » porte sa raison : justifiez-la de nouveau. Quand tout l'est, « Prévenir mon comptable ».",
    reserve: "Ses corrections arrivent d'elles-mêmes sur son lien.",
    source: RANGES,
    preuves: ['data-atlas="rejets-du-comptable"', "Tout est corrigé", "Prévenir mon comptable", "Vos corrections sont déjà sur son lien."],
    ailleurs: [
      { source: NOTIFS, preuves: ["Correction demandée", "Corriger les lignes"] },
      { source: CARTE, preuves: ["Rejetée par votre comptable"] },
    ],
  },
  {
    id: "comptable-a-corrige",
    ecran: "Mes dossiers justifiés",
    ou: OU_RANGES,
    intitule: "Voir ce que mon comptable a corrigé dans un dossier, et le remettre comme avant",
    motsCles: ["corrige", "correction", "change", "modifie", "comptable", "remettre", "avant", "montant", "erreur"],
    geste:
      "En tête de « Mes dossiers », la carte verte dit qui a corrigé quoi. « Voir le ticket » ouvre sa photo ; " +
      "« Remettre comme avant » rend la ligne telle qu'elle était.",
    reserve:
      "Si personne n'avait encore téléchargé le dossier, il est refait juste. Sinon il ne bouge plus, et la correction " +
      "s'écrit dans le dossier suivant. La carte part quand vous arrêtez le suivant.",
    source: CORRIGE,
    preuves: ['data-atlas="corrige-par-mon-comptable"', "Voir le ticket", "Remettre comme avant"],
  },
  {
    id: "comptable-attestation",
    ecran: "Mes dossiers justifiés",
    ou: OU_RANGES,
    intitule: "Retrouver l'attestation que mon comptable a signée",
    motsCles: ["attestation", "signee", "signe", "verification", "conforme", "reserves", "comptable", "certifie"],
    geste:
      "Sur la carte « Votre comptable a signé » de l'accueil, touchez « Ouvrir l'attestation ». " +
      "Elle reste sous son dossier, « Attestation du comptable », puis « Ouvrir ».",
    reserve: "S'il a rejeté des lignes, la carte dit « Reprendre les lignes ».",
    source: RANGES,
    preuves: ["Attestation du comptable", 'data-atlas="ouvrir-attestation"'],
    ailleurs: [{ source: NOTIFS, preuves: ["Votre comptable a signé", "Ouvrir l’attestation", "Reprendre les lignes"] }],
  },
  {
    id: "comptable-bilan",
    ecran: "Mes dossiers justifiés",
    ou: OU_RANGES,
    intitule: "Ranger le bilan du comptable avec son dossier",
    motsCles: ["bilan", "liasse", "comptes", "annuels", "ranger", "ajouter", "comptable", "garder"],
    geste: "Sous le dossier, touchez « Ajouter le bilan du comptable », puis « Photographier les pages » ou « Choisir le PDF reçu ».",
    reserve: "« Retirer » l'enlève.",
    source: RANGES,
    preuves: ["Ajouter le bilan du comptable", "Photographier les pages", "Choisir le PDF reçu", "Retirer"],
  },
  // --- Votre comptable : son accès -------------------------------------------
  {
    id: "comptable-inviter",
    ecran: "Votre comptable",
    ou: `${OU}, puis « Votre comptable »`,
    intitule: "Donner à son comptable un accès à ses dossiers",
    motsCles: ["acces", "inviter", "invitation", "comptable", "cabinet", "ouvrir", "donner", "expert"],
    geste: "Dans « Pour mon comptable », touchez « Votre comptable », tapez son e-mail et son nom, puis « Inviter ».",
    reserve: "Réservé au patron, trois personnes au plus. Cause peut redemander votre mot de passe.",
    source: VOTRE,
    preuves: ['libelle="Son e-mail"', 'libelle="Son nom"', '"Inviter"'],
    ailleurs: [
      { source: DOSSIER, preuves: ["Votre comptable", 'href="/termines/comptable/votre-comptable"'] },
      { source: ACCES, preuves: ["export const ACCES_COMPTABLES_MAX = 3;"] },
    ],
  },
  {
    id: "comptable-acces-retirer",
    ecran: "Votre comptable",
    ou: `${OU}, puis « Votre comptable »`,
    intitule: "Retirer l'accès du comptable, renvoyer ou annuler son invitation",
    motsCles: ["retirer", "annuler", "renvoyer", "enlever", "ancien", "changer", "comptable", "couper"],
    geste:
      "Dans « Votre comptable », sous son nom : « Renvoyer » ou « Annuler l'invitation » tant qu'il n'est pas entré, " +
      "« Retirer l'accès » ensuite.",
    reserve: "Retiré, plus rien ne s'ouvre pour lui ; ce qu'il a déjà téléchargé reste chez lui.",
    source: VOTRE,
    preuves: ["Renvoyer", "Retirer l’accès", "Annuler l’invitation", "Ce qu’elle a déjà téléchargé reste chez elle."],
  },
  {
    id: "comptable-ce-qu-il-voit",
    ecran: "Votre comptable",
    ou: `${OU}, puis « Votre comptable »`,
    intitule: "Comment mon comptable entre, ce qu'il voit, et s'il voit le dossier en cours",
    motsCles: ["comptable", "voit", "entre", "connecte", "code", "telecharge", "journal", "lire", "cours", "reel", "fil"],
    geste:
      "Il reçoit un e-mail, l'ouvre, puis touche « Recevoir un code » : le code arrive par e-mail, sans mot de passe. " +
      "Il lit vos dossiers arrêtés en PDF, Excel et FEC, et peut y corriger une ligne : vous le voyez en tête de « Mes dossiers ». " +
      "Sous « Ce que votre comptable voit », " +
      "« Tout, au fil des jours » lui montre aussi le dossier en cours ; « Les dossiers arrêtés seulement », rien avant l'arrêt.",
    reserve:
      "Ni vos devis, ni vos chantiers, ni vos fiches clients. « Ce qui a été téléchargé », dans « Votre comptable », " +
      "dit qui a pris quel fichier.",
    source: ACCES,
    preuves: ["Recevoir un code", "Aucun mot de passe."],
    ailleurs: [
      {
        source: VOTRE,
        preuves: [
          "Vos dossiers arrêtés, en PDF, Excel et FEC",
          "Ni vos devis, ni vos chantiers, ni vos fiches clients",
          "Corriger une ligne arrêtée : vous le voyez dans Mes dossiers",
          "Ce qui a été téléchargé",
          "Ce que votre comptable voit",
          'titre="Tout, au fil des jours"',
          'titre="Les dossiers arrêtés seulement"',
        ],
      },
      { source: "src/app/comptable/connexion/Connexion.tsx", preuves: ["Recevoir un code"] },
    ],
  },
  // --- Jours travaillés --------------------------------------------------------
  {
    id: "comptable-jours-travailles",
    ecran: "Jours travaillés",
    ou: `${OU}, puis « Jours travaillés »`,
    intitule: "Envoyer à son comptable les jours travaillés de ses salariés",
    motsCles: ["jours", "travailles", "salaries", "paie", "salaire", "conges", "maladie", "mois", "comptable"],
    geste:
      "Dans « Pour mon comptable », sous « Mes salariés », touchez « Jours travaillés ». Les chevrons changent de mois. " +
      "Touchez un salarié pour corriger ses jours et dire pourquoi, puis « Envoyer à mon comptable » : le PDF part.",
    reserve: "La ligne n'apparaît qu'avec au moins un salarié réglé dans Équipe. « Remettre le calcul » défait une correction.",
    source: JOURS,
    preuves: ["Envoyer à mon comptable", 'aria-label="Un jour de moins"', 'aria-label="Un jour de plus"', 'aria-label="Pourquoi"', "Remettre le calcul"],
    ailleurs: [{ source: DOSSIER, preuves: ["Mes salariés", "Jours travaillés"] }],
  },
  // --- Ma banque ---------------------------------------------------------------
  {
    id: "banque-relier",
    ecran: "Ma banque",
    ou: OU_BANQUE,
    intitule: "Relier son compte bancaire à Cause",
    motsCles: ["banque", "relier", "connecter", "compte", "bancaire", "synchroniser", "brancher", "releve"],
    geste:
      "Dans « Pour mon comptable », touchez « Relier ma banque », choisissez « Votre banque », touchez « Relier ma banque », " +
      "puis donnez votre accord sur le site de la banque.",
    reserve:
      "Réservé au patron. Une fois reliée, « Ma banque » apparaît dans Réglages. Accès entreprise à carte : " +
      "ouvrez la question sous le bouton, puis « Utiliser l'accès entreprise ».",
    source: BANQUE,
    preuves: ["Votre banque", "Relier ma banque", "Votre banque vous a donné un accès entreprise à carte ?", "Utiliser l&apos;accès entreprise"],
    ailleurs: [{ source: DOSSIER, preuves: ["Relier ma banque", 'href="/reglages/banque"'] }],
  },
  {
    id: "banque-securite",
    ecran: "Ma banque",
    ou: OU_BANQUE,
    intitule: "Ce que Cause fait avec ma banque, s'il peut payer à ma place",
    motsCles: ["banque", "securite", "payer", "argent", "lit", "risque", "acces", "danger", "debiter"],
    geste: "Cause lit les entrées et les sorties. Il ne peut ni payer, ni déplacer de l'argent, et ne met rien au relevé de TVA sans votre oui.",
    source: BANQUE,
    preuves: ["Cause lit les entrées et les sorties.", "Il ne peut ni payer, ni déplacer de l'argent.", "Il ne met rien au relevé de TVA sans votre oui."],
  },
  {
    id: "banque-virement-recu",
    ecran: "Ma banque",
    ou: OU_BANQUE,
    intitule: "Un virement reçu ou un chèque déposé : dire à Cause ce qu'il paie",
    motsCles: ["virement", "recu", "reconnu", "regle", "correspond", "quelle", "depose"],
    geste:
      "Sur la carte « Virement reçu » ou « Chèque déposé » de l'accueil, ou sous « À répondre » dans « Ma banque », répondez à la question : " +
      "« Oui » (ou « Oui, une partie »), « Non », ou touchez la bonne facture. " +
      "Quand la banque n'écrit pas comment il a payé, « Oui » ouvre les quatre tuiles : touchez Chèque, Virement, Espèces ou Carte. " +
      "L'acompte d'un devis parti se reconnaît aussi : avant la facture, « Oui » le note sur son chantier, avec les acomptes du planning. " +
      "La remise d'un chèque déjà noté s'y relie, sans le compter deux fois.",
    reserve: "« Annuler » défait la réponse tout de suite après.",
    source: VIREMENT,
    preuves: ['data-atlas="oui-virement"', '"Aucune des deux"', '"Non"', "Annuler", "<TuilesDuMoyen"],
    ailleurs: [
      { source: BANQUE, preuves: ["À répondre", "{q.titre}", "Virements reçus"] },
      { source: NOTIFS, preuves: ["{question.titre}"] },
      {
        source: "src/lib/virement-en-mots.ts",
        preuves: ['"Oui, une partie"', '"Chèque déposé"', '"Virement reçu"', "Il ne compte pas deux fois.", "le chantier "],
      },
      { source: "src/lib/rapprochement-bancaire.ts", preuves: ["cheques?|chq|chqs", "vir|virement"] },
    ],
  },
  {
    id: "banque-renouveler-delier",
    ecran: "Ma banque",
    ou: OU_BANQUE,
    intitule: "Renouveler l'accord de la banque, ou délier sa banque",
    motsCles: ["renouveler", "accord", "expire", "delier", "debrancher", "retirer", "banque", "fin"],
    geste: "Dans « Ma banque », touchez « Renouveler l'accord » quand il arrive à sa fin. Pour arrêter, « Délier ma banque » en bas.",
    reserve: "Une carte « Votre banque » prévient sur l'accueil, avec « Renouveler ».",
    source: BANQUE,
    preuves: ['libelle="Renouveler l\'accord"', "Délier ma banque", "Votre accord"],
    ailleurs: [{ source: NOTIFS, preuves: ["Votre banque", "Renouveler"] }],
  },
  // --- Numéros de compte -----------------------------------------------------
  {
    id: "numeros-de-compte",
    ecran: "Numéros de compte",
    ou: "Réglages, puis « Numéros de compte »",
    intitule: "Changer le numéro de compte d'une catégorie",
    motsCles: ["numero", "compte", "plan", "comptable", "categorie", "pcg", "changer", "imputation"],
    geste:
      "Ouvrez « Numéros de compte », touchez la catégorie, tapez le numéro et son intitulé, puis « Enregistrer ». " +
      "« Reprendre celui de Cause » revient au numéro proposé.",
    reserve: "Le patron les change, la facturation les lit. Ils partent dans le PDF, l'Excel et le FEC.",
    source: COMPTES,
    preuves: ["Revenir aux numéros proposés", "repris dans le PDF, l'Excel et le FEC."],
    ailleurs: [{ source: FEUILLE_COMPTE, preuves: ["Enregistrer", "Reprendre celui de Cause", "Intitulé"] }],
  },
  {
    id: "comptes-par-fournisseur",
    ecran: "Numéros de compte",
    ou: "Réglages, puis « Numéros de compte »",
    intitule: "Oublier la catégorie que mon comptable a retenue pour un fournisseur",
    motsCles: ["fournisseur", "retenu", "retenir", "toujours", "oublier", "categorie", "comptable", "seul"],
    geste:
      "Dans « Numéros de compte », sous « Par fournisseur », touchez le fournisseur, puis « Ne plus retenir ».",
    reserve: "Elle ne sert qu'aux prochains tickets : ceux déjà rangés ne bougent pas.",
    source: PAR_FOURNISSEUR,
    preuves: ["Par fournisseur", 'data-atlas="ne-plus-retenir"'],
  },
  {
    id: "numeros-du-comptable",
    ecran: "Numéros de compte",
    ou: "Réglages, puis « Numéros de compte »",
    intitule: "Reprendre les numéros de compte de mon comptable depuis son FEC",
    motsCles: ["fec", "comptable", "numeros", "reprendre", "importer", "fichier", "plan", "siens"],
    geste:
      "Dans « Numéros de compte », touchez « Reprendre ceux de mon comptable », choisissez son FEC, " +
      "puis « Prendre ces numéros » ou « Garder ceux de Cause ».",
    reserve: "Réservé au patron.",
    source: COMPTES,
    preuves: ["Reprendre ceux de mon comptable", "Prendre ces numéros", "Garder ceux de Cause", "Depuis son FEC"],
  },
  // --- Ma TVA : ce qui est arrivé depuis --------------------------------------
  {
    id: "tva-autoliquidation-achat",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Noter la facture d'un sous-traitant en autoliquidation",
    motsCles: ["autoliquidation", "autoliquidee", "sous", "traitant", "soustraitant", "btp", "hors", "taxe"],
    geste:
      "Touchez « Scanner un ticket » ou « Écrire à la main », allumez « Autoliquidation », choisissez « Son taux », " +
      "tapez le « Total hors taxe », touchez sous « Payé par » comment vous l'avez payé, puis « Ajouter aux achats ».",
    reserve:
      "Ma TVA l'ajoute à la collectée et dit la ligne de la déclaration. En franchise, vous la payez sans la déduire.",
    source: FEUILLE,
    preuves: ['aria-label="Autoliquidation"', "Son taux", '"Total hors taxe"', '"Ajouter aux achats"', "En franchise, vous la payez sans pouvoir la déduire"],
    ailleurs: [
      { source: TVA, preuves: ["autoliquidée, sur une base de"] },
      { source: PAYE_PAR, preuves: ["Payé par"] },
    ],
  },
  {
    id: "tva-facture-pdf",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Ajouter une facture de fournisseur reçue en PDF",
    motsCles: ["pdf", "fournisseur", "recue", "mail", "fichier", "fichiers", "deductible", "document"],
    geste: "Touchez « Scanner un ticket », puis « Photo ou fichier », et choisissez le PDF. Vérifiez les montants lus, touchez sous « Payé par » comment vous l'avez payé, ou « Pas encore payé », puis « Ajouter aux achats ».",
    source: ACHATS,
    preuves: ['"Scanner un ticket"'],
    ailleurs: [
      { source: PRISE, preuves: ["Photo ou fichier", "accept={ACCEPT_PHOTOS_OU_PDF}"] },
      { source: FEUILLE, preuves: ['"Facture lue"', '"Ajouter aux achats"'] },
      { source: PAYE_PAR, preuves: ["Payé par", "Pas encore payé"] },
    ],
  },
  {
    id: "achat-en-double",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "J'ai scanné deux fois le même ticket",
    motsCles: ["double", "doublon", "deux", "fois", "meme", "ticket", "scanne", "identique"],
    geste:
      "Sous le second, Cause demande « En double ? ». « Le même » n'en garde qu'un, « Un autre » garde les deux. " +
      "La question est aussi dans « Pour mon comptable », sous « À justifier ».",
    reserve: "Tant que vous n'avez pas répondu, le second n'entre pas dans le dossier de votre comptable. Deux tickets d'un autre montant ne se comparent pas.",
    source: EN_DOUBLE,
    preuves: ["En double ?", '"Le même"', '"Un autre"'],
    ailleurs: [{ source: CARTE, preuves: ["<EnDouble"] }],
  },
  {
    id: "achat-sans-paiement",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Un ticket enregistré sans dire comment il a été payé",
    motsCles: ["ticket", "sans", "mode", "moyen", "paiement", "paye", "oublie", "manque"],
    geste:
      "Sous « À justifier », touchez sur sa carte comment vous l'avez payé : Chèque, Virement, Espèces, Carte, ou « Pas encore payé ». Il entre alors dans le dossier. " +
      "Ma TVA le demande aussi, sous le ticket.",
    reserve: "Un ticket neuf ne s'enregistre plus sans « Payé par ». Le paiement dit ne se change plus.",
    source: CARTE,
    preuves: ["<PayeParDuTicket"],
    ailleurs: [
      { source: PAYE_PAR, preuves: ["Payé par", "MOYENS_PROPOSES.map"] },
      { source: DOSSIER, preuves: ["À justifier"] },
      { source: TVA, preuves: ["<PayeParDuTicket"] },
    ],
  },
  {
    id: "facture-pas-encore-payee",
    ecran: "Pour mon comptable",
    ou: OU,
    intitule: "Une facture de fournisseur que je paierai plus tard",
    motsCles: ["fournisseur", "achat", "tard", "echeance", "dois", "dette"],
    geste:
      "En ajoutant l'achat, ou sur sa carte « À justifier » pour une facture déposée chez son fournisseur, touchez « Pas encore payé » sous « Payé par » : il entre au dossier sans attendre. " +
      "Il reste sous « À payer » dans « Pour mon comptable ». Le jour où vous le payez, touchez « Je l'ai payé », ou « Je l'ai payée » pour une facture, choisissez comment et la date, puis « Enregistrer ».",
    reserve:
      "Si le dossier est déjà arrêté, il ne change pas : le paiement s'écrit dans le suivant, avec la facture à côté. " +
      "Une facture autoliquidée se note le jour où vous la payez.",
    source: PAYE_PAR,
    preuves: ["Pas encore payé"],
    ailleurs: [
      { source: "src/app/termines/tva/PayerLaFacture.tsx", preuves: ["Je l’ai", "Enregistrer"] },
      { source: DOSSIER, preuves: ["À payer", "<PayerLaFacture"] },
      { source: "src/lib/achat-tva.ts", preuves: ["Une facture autoliquidée se note le jour où vous la payez."] },
    ],
  },
  {
    id: "especes-plafond",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Se faire payer plus de 1 000 € en espèces",
    motsCles: ["especes", "liquide", "cash", "plafond", "1000", "limite", "payer", "billets"],
    geste:
      "Au-delà de 1 000 €, chèque ou virement : la loi interdit les espèces quand le client vit en France. " +
      "Cause le rappelle dès que vous choisissez les espèces pour une telle somme.",
    reserve: "L'amende, jusqu'à 5 % de la somme, se partage entre vous et lui.",
    source: "src/components/atlas/PlafondDesEspeces.tsx",
    preuves: ["Plus de 1 000 € en espèces", "Au-delà de 1 000 €, chèque ou virement.", "jusqu&apos;à 5 % de la somme"],
    ailleurs: [
      { source: "src/app/termines/tva/EnAttenteDePaiement.tsx", preuves: ["<PlafondDesEspeces"] },
      { source: "src/app/chantiers/[id]/facture/ReglementsRecus.tsx", preuves: ["<PlafondDesEspeces"] },
    ],
  },
  // --- Mes données, Mon entreprise ---------------------------------------------
  {
    id: "attestation-caisse",
    ecran: "Mes données",
    ou: "Réglages, puis « Mes données »",
    intitule: "L'attestation de caisse à montrer en cas de contrôle des impôts",
    motsCles: ["attestation", "caisse", "controle", "impots", "fisc", "logiciel", "certificat", "conformite"],
    geste: "Ouvrez « Mes données », touchez « Attestation de caisse », puis « Signer », et ensuite « Télécharger l'attestation ».",
    reserve: "Réservée au patron. Absente en franchise de TVA. « Signer » reste gris tant que Cause n'a pas signé sa partie.",
    source: "src/app/reglages/donnees/attestation/SignerAttestation.tsx",
    preuves: ['"Signer"', "Télécharger l&apos;attestation", "disabled={!editeurASigne || enCours}"],
    ailleurs: [{ source: "src/app/reglages/donnees/page.tsx", preuves: ['titre="Attestation de caisse"', "À montrer en cas de contrôle des impôts."] }],
  },
  {
    id: "paiements-intacts",
    ecran: "Mes données",
    ou: "Réglages, puis « Mes données »",
    intitule: "Vérifier que ses paiements n'ont pas été modifiés, l'archive de l'année",
    motsCles: ["paiements", "intacts", "touche", "modifie", "archive", "journal", "chaine", "inalterable"],
    geste:
      "Ouvrez « Mes données », sous « Les paiements » : « Paiements intacts » quand rien n'a été touché, " +
      "et l'archive de l'année, close au premier paiement de l'année suivante.",
    reserve: "« Un paiement a été touché » dit lequel ; son original reste dans vos données.",
    source: "src/app/reglages/donnees/page.tsx",
    preuves: ['titre="Les paiements"', 'titre="Paiements intacts"', 'titre="Un paiement a été touché"', "Elle part avec vos données."],
  },
  {
    id: "fin-annee-comptable",
    ecran: "Mon entreprise",
    ou: "Réglages, puis « Mon entreprise »",
    intitule: "Dire à quelle date finit son année comptable",
    motsCles: ["exercice", "annee", "comptable", "cloture", "fin", "date", "decembre", "juin"],
    geste: "Ouvrez « Mon entreprise », touchez « Fin de votre année comptable », puis le mois : c'est enregistré.",
    reserve: "Presque toujours le 31 décembre ; mettez la date de votre comptable s'il arrête vos comptes ailleurs.",
    source: "src/app/reglages/identite/ChampFinDExercice.tsx",
    preuves: ["Fin de votre année comptable", "Presque toujours le 31 décembre."],
    ailleurs: [{ source: "src/app/reglages/identite/IdentiteClient.tsx", preuves: ["enregistrer({ moisFinExercice: m })"] }],
  },
];
