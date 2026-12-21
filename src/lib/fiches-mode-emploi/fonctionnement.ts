/**
 * Mode d'emploi : Comment Atlas garde vos données, qui les voit, où elles partent.
 *
 * **Sa capture du 28 septembre 2026.** « Combien de temps tu conserve les
 * données dans lappli ? » rendait *« ce n'est pas une fonctionnalité d'Atlas,
 * renseignez-vous auprès du support »*. Sa règle : *« je voulais que
 * l'assistant puisse répondre à toutes les questions sur l'application »*.
 * Les autres zones disent comment FAIRE ; aucune ne disait comment
 * l'application se comporte avec ce qu'on y met, et l'assistant, qui ne dit
 * que ce que ses outils lui rendent, refusait donc à raison.
 *
 * **Chaque phrase se prouve contre ce qui la rend vraie**, comme un bouton :
 * le jour où la purge automatique se branche, ou où le délai après
 * résiliation est fixé, la fiche rougit et se récrit au lieu de mentir.
 */
import type { FicheModeEmploi } from "../mode-emploi";
import { FORMULES, JOURS_ESSAI } from "../abonnements";
import { CONTACT_ATLAS } from "../contact-atlas";
import { LONGUEUR_MINIMALE } from "../mot-de-passe";
import { PALIERS_MS, SEUIL_AVANT_TEMPORISATION } from "../tentatives-connexion";

const DONNEES = "« Réglages » dans la barre du bas, puis Mes données";
const CONDITIONS = "src/server/documents-legaux/versions.ts";

export const FICHES_FONCTIONNEMENT: FicheModeEmploi[] = [
  {
    id: "donnees-conservation",
    ecran: "Mes données",
    ou: DONNEES,
    intitule: "La durée de conservation de vos données, et où elles sont gardées",
    motsCles: ["conserver", "conservation", "garder", "gardees", "duree", "donnees", "stockees", "effacees", "archivees", "photos", "automatiquement"],
    geste:
      "Tout ce que vous mettez dans Cause (chantiers, clients, devis, factures, photos, notes) reste enregistré " +
      "tant que votre compte existe, sur le serveur de Cause et pas dans votre téléphone. Rien ne s'efface tout " +
      "seul : seule une suppression faite par vous retire une donnée. Les factures se gardent dix ans, comme " +
      "la loi l'impose, même si vous supprimez le client.",
    reserve: "Pour garder votre propre copie : Mes données, « Télécharger mes données ».",
    // « Rien ne s'efface tout seul » tient tant que la purge n'est appelée par
    // personne (`docs/DEPLOIEMENT-PURGE.md`). Le jour où elle se branche, cette
    // phrase part de `objets-stockes.ts`, et la fiche doit dire les durées.
    source: "src/lib/objets-stockes.ts",
    preuves: ["tant que le planificateur de purge n'est pas branché"],
    ailleurs: [
      { source: "src/server/retention.ts", preuves: ["facturesAns: 10"] },
      { source: "src/components/atlas/FeuilleSuppressionClients.tsx", preuves: ["Conservé par la loi"] },
      { source: "src/app/reglages/donnees/BoutonTelecharger.tsx", preuves: ["Télécharger mes données"] },
    ],
  },
  {
    id: "donnees-apres-resiliation",
    ecran: "Mes données",
    ou: DONNEES,
    intitule: "Ce que deviennent vos données si vous arrêtez Cause",
    motsCles: ["deviennent", "arret", "arreter", "resiliation", "apres", "recuperer", "perdre", "quitte"],
    geste:
      "Avant d'arrêter, téléchargez tout : Mes données, « Télécharger mes données ». Le fichier se lit sans " +
      "Cause. Vos données restent récupérables 30 jours après la fin de l'abonnement ; les pièces comptables, dix ans, comme la loi l'impose.",
    source: CONDITIONS,
    preuves: ["restent récupérables par ce moyen pendant 30 jours", "dans un format exploitable sans Cause"],
    ailleurs: [{ source: "src/app/reglages/donnees/BoutonTelecharger.tsx", preuves: ["Télécharger mes données"] }],
  },
  {
    id: "donnees-qui-voit",
    ecran: "Équipe",
    ou: "« Réglages » dans la barre du bas, puis Équipe, Accès",
    intitule: "Qui peut voir vos données, et si elles sont protégées",
    motsCles: ["voir", "securite", "securisees", "protegees", "confidentiel", "privees", "autres", "donnees", "acces", "concurrents", "entreprises", "lire"],
    geste:
      "Seuls les comptes de votre entreprise voient vos chantiers : une autre entreprise n'y a jamais accès, " +
      "le cloisonnement est fait dans la base elle-même. Dans votre équipe, chacun voit ce que son rôle permet. " +
      "Vos clients ne voient que ce que vous leur envoyez.",
    reserve: "Le rôle de chacun se règle dans Équipe, Accès.",
    source: CONDITIONS,
    preuves: ["cloisonnement des entreprises appliqué au niveau de la base de données"],
    ailleurs: [{ source: "src/app/reglages/equipe/QuiAAcces.tsx", preuves: ["<ChoixRole"] }],
  },
  {
    id: "donnees-ia",
    ecran: "Cause IA",
    ou: "« Réglages » dans la barre du bas, puis Cause IA",
    intitule: "Où partent vos dictées et vos photos quand l'IA travaille",
    motsCles: ["ia", "intelligence", "transmis", "partent", "fournisseur", "fournisseurs", "confidentialite", "envoye", "ecoute", "ecoutees", "audio", "enregistrement"],
    geste:
      "Pour transcrire une dictée, rédiger un devis ou regarder une photo, Cause envoie ce contenu à ses " +
      "fournisseurs d'intelligence artificielle. Ne dictez pas ce que vous ne voulez pas voir transmis, comme " +
      "une information de santé. Tant qu'elle n'est pas envoyée, une dictée se jette avec « Jeter », à " +
      "gauche de l'avion : rien ne part.",
    source: CONDITIONS,
    preuves: ["est transmis aux fournisseurs listés dans la politique de confidentialité"],
    ailleurs: [{ source: "src/app/chantiers/[id]/AnneauNoteVocale.tsx", preuves: ['aria-label="Supprimer la note"'] }],
  },

  // --- Ses questions jouées le 28 septembre 2026 ------------------------------
  //
  // *« Joue le rôle d'un utilisateur qui a des questions à lui poser »* : une
  // soixantaine de questions d'artisan passées dans la recherche. Celles-ci
  // n'avaient AUCUNE fiche. Ce qu'Atlas ne fait pas se dit avec `absences` :
  // le jour où l'écran arrive, la fiche rougit au lieu de mentir.
  {
    id: "atlas-internet",
    ecran: "Cause",
    ou: "partout",
    intitule: "Utiliser Cause sans internet, hors ligne",
    motsCles: ["internet", "hors ligne", "reseau", "connexion", "wifi", "campagne", "capte", "note", "dictee", "gardee"],
    // **La note dictée est gardée depuis le 6 novembre 2026** (sa planche B,
    // `appli/soignee/note-sans-reseau.html`) : la fiche disait « attendez d'en
    // retrouver », ce qui laissait croire qu'une note dictée sans réseau était
    // perdue, et elle l'était. Le reste d'Atlas, lui, n'a toujours pas de mode
    // hors ligne : il ne s'ouvre pas sans réseau.
    geste:
      "Cause a besoin d'internet pour s'ouvrir et pour enregistrer : il n'a pas de mode hors ligne. " +
      "Une note dictée sans réseau reste gardée sur le téléphone : touchez Envoyer quand le réseau revient.",
    source: "src/app/layout.tsx",
    preuves: ['manifest: "/manifest.json"'],
    ailleurs: [
      { source: "src/app/chantiers/[id]/AnneauNoteVocale.tsx", preuves: ["Gardée", "envoyerLaNoteGardee"] },
      { source: "src/lib/diagnostic-liaison.ts", preuves: ["Envoyez-la quand le réseau revient."] },
    ],
    // Un mode hors ligne passerait par le cache d'un service worker. Celui des
    // notifications sur le téléphone (9 décembre 2026, `public/sw.js`) n'en
    // garde aucun : c'est le cache qui ferait mentir cette fiche, pas lui.
    absences: ["caches.open"],
  },
  {
    id: "atlas-ordinateur-telephone",
    ecran: "Cause",
    ou: "le navigateur, Safari ou Chrome",
    intitule: "Ouvrir Cause sur un ordinateur, l'installer sur l'écran d'accueil du téléphone",
    motsCles: ["ordinateur", "pc", "mac", "tablette", "installer", "installation", "telecharger", "android", "iphone", "icone", "raccourci", "accueil", "ipad", "bureau"],
    geste:
      "Cause s'ouvre dans le navigateur, sur téléphone comme sur ordinateur, avec le même compte. " +
      "Pour l'avoir sur l'écran du téléphone : sur iPhone, dans Safari, touchez Partager puis « Sur l'écran d'accueil » ; " +
      "sur Android, dans Chrome, menu puis « Ajouter à l'écran d'accueil ».",
    source: "src/app/layout.tsx",
    preuves: ['manifest: "/manifest.json"', "appleWebApp"],
  },
  {
    id: "abonnement-essai",
    ecran: "Abonnement",
    ou: "« Réglages » dans la barre du bas, puis Abonnement",
    intitule: "L'essai gratuit : combien de jours, et ce qui se passe après",
    motsCles: ["essai", "gratuit", "gratuitement", "tester", "essayer", "decouvrir", "fin"],
    // **La carte au début, depuis le 24 novembre 2026** (le modèle A) : la
    // phrase d'avant (« sans carte bancaire ») est devenue fausse ce jour-là.
    geste:
      `Un compte neuf a ${JOURS_ESSAI} jours d'essai gratuit. Votre carte est demandée au début, et rien n'est prélevé pendant l'essai. ` +
      "Pour arrêter avant et ne rien payer, touchez « Résilier » dans Réglages, Abonnement. Sinon, la formule choisie commence à la fin de l'essai.",
    source: "src/lib/essai-avec-carte.ts",
    preuves: ["export function joursDEssaiAuPaiement", "Pour arrêter avant et ne rien payer, touchez « Résilier » dans Réglages, Abonnement."],
  },
  {
    id: "abonnement-personnes",
    ecran: "Abonnement",
    ou: "« Réglages » dans la barre du bas, puis Abonnement",
    intitule: "Combien de salariés et de personnes on peut ajouter",
    motsCles: ["combien", "salaries", "personnes", "utilisateurs", "comptes", "limite", "maximum", "ajouter"],
    // **Artisan est pour une seule personne** depuis le 18 novembre 2026 : la
    // phrase d'avant (« quelle que soit la formule ») est devenue fausse ce
    // jour-là. Elle se calcule sur les formules, pour ne plus le redevenir.
    geste:
      FORMULES.filter((f) => f.plafondComptes !== null)
        .map((f) => `${f.nom} est pour vous seul.`)
        .join(" ") +
      " Dans les autres formules, vos salariés ont accès au planning sans être comptés. Ce qui est compté, ce sont les " +
      "personnes qui font les devis et les factures : " +
      FORMULES.filter((f) => f.plafondComptes === null)
        .map((f) => `${f.nom}, ${f.plafondFabricants === null ? "autant que vous voulez" : f.plafondFabricants}`)
        .join(" ; ") +
      ".",
    source: "src/lib/abonnements.ts",
    preuves: ["Vos salariés ont accès au planning", "plafondFabricants", "plafondComptes"],
  },
  {
    id: "ecrire-a-atlas",
    ecran: "Cause",
    ou: "par e-mail",
    intitule: "Contacter Cause, écrire à l'équipe",
    motsCles: ["contacter", "contact", "ecrire", "joindre", "aide", "probleme", "bug", "reclamation", "souci", "adresser", "panne"],
    geste: `Écrivez à ${CONTACT_ATLAS}.`,
    source: "src/lib/contact-atlas.ts",
    preuves: ["export const CONTACT_ATLAS"],
  },
  {
    id: "facture-electronique",
    ecran: "Facture électronique",
    ou: "« Réglages » dans la barre du bas, puis Facture électronique",
    intitule: "La facture électronique obligatoire, la plateforme agréée",
    motsCles: ["electronique", "obligatoire", "plateforme", "agreee", "2026", "reforme", "chorus", "dematerialisee", "pennylane", "relier"],
    geste:
      "Ouvrez Réglages, puis « Facture électronique ». Choisissez votre plateforme, collez l'identifiant et le secret " +
      "de votre compte, puis touchez « Relier mon compte ». Ensuite, chaque facture d'entreprise part en Factur-X " +
      "sur votre plateforme, et rien ne part chez votre client tant qu'elle ne l'a pas prise.",
    // La ligne ne paraît qu'une fois l'adresse de la plateforme connue de
    // l'espace (`plateformesOffertes`, `ARCHITECTURE.md` §555) : sans elle,
    // l'assistant enseignerait un geste introuvable.
    reserve:
      "Réservé au patron. Tant que la ligne n'est pas dans Réglages, Cause envoie la facture à votre client " +
      "par SMS, par e-mail ou par WhatsApp, sans plateforme.",
    source: "src/app/reglages/facture-electronique/page.tsx",
    preuves: ['libelle="Relier mon compte"', "Identifiant", "Secret"],
    ailleurs: [
      { source: "src/lib/rubriques-reglages.ts", preuves: ['nom: "Facture électronique"'] },
      { source: "src/app/reglages/page.tsx", preuves: ["plateformesOffertes().length > 0"] },
      { source: "src/server/repositories/factures.ts", preuves: ["deposerDansLaTransaction"] },
    ],
  },
  {
    id: "factures-comptable",
    // **Elle envoyait vers « Télécharger mes données »** jusqu'au 15 décembre
    // 2026, alors que « Pour mon comptable » range depuis novembre un dossier
    // en PDF, Excel et FEC, et lui ouvre un lien ou un accès. La sauvegarde
    // reste juste pour qui veut sa copie : c'est la fiche `reglages-donnees`.
    ecran: "Pour mon comptable",
    ou: "« Terminés », dans la barre du bas, puis « Pour mon comptable »",
    intitule: "Donner ses factures à son comptable",
    motsCles: ["comptable", "expert", "exporter", "export", "comptabilite", "transmettre", "bilan"],
    geste:
      "Touchez « Terminés », puis « Pour mon comptable » et « Mes dossiers justifiés » : chaque dossier arrêté " +
      "s'y trouve en PDF, Excel et FEC. « Envoyer au comptable » lui donne un lien privé, et « Votre comptable » " +
      "lui ouvre un accès.",
    reserve: "Fermé au commercial et au salarié.",
    source: "src/app/termines/comptable/DossierEnCours.tsx",
    preuves: ["Mes dossiers justifiés", "Votre comptable"],
    ailleurs: [
      { source: "src/app/termines/page.tsx", preuves: ["Pour mon comptable"] },
      { source: "src/app/termines/comptable/dossiers/MesDossiers.tsx", preuves: ["Envoyer au comptable", '"XLSX" : "FEC"'] },
    ],
  },
  {
    id: "contrat-entretien",
    ecran: "Contrat d'entretien",
    ou: "« Chantiers » dans la barre du bas, puis « Vos clients », puis son nom",
    intitule: "Faire un contrat d'entretien à l'année, des passages chaque mois",
    motsCles: ["contrat", "entretien", "annuel", "abonnement", "passages", "passage", "tonte", "regulier", "mensuel"],
    // **Elle taisait la signature et la date d'arrivée des passages**
    // (15 décembre 2026) : le client signe au doigt sur son lien depuis le
    // 18 novembre, et ses passages arrivent le 20 du mois d'avant.
    geste:
      "Ouvrez la fiche du client, puis « Contrat d’entretien ». Choisissez les prestations, les passages par mois, " +
      "le prix du passage, la durée et la facturation, puis « Envoyer à » votre client. Il le signe du doigt sur " +
      "son lien. Accepté, ses passages arrivent dans « Sans date » le 20 du mois d'avant.",
    reserve: "La fiche du contrat dit « Envoyé le », « Accepté le » ou « Refusé le » ; « Voir le contrat en PDF » l'ouvre.",
    source: "src/app/clients/[id]/contrat/ContratClient.tsx",
    preuves: [
      '"Passages par mois"',
      '"Prix du passage HT"',
      "<Intitule>Facturation</Intitule>",
      "`Envoyer à ${",
      "Ses passages arrivent dans « Sans date » le 20 du mois d&apos;avant.",
      "Voir le contrat en PDF",
    ],
    ailleurs: [
      { source: "src/app/clients/[id]/RepartirDeCeClient.tsx", preuves: ["Contrat d’entretien"] },
      { source: "src/app/contrat/[jeton]/ReponseContrat.tsx", preuves: ["J'accepte le contrat", "<Signature"] },
    ],
  },
  {
    id: "chiffre-affaires",
    // **« Cause n'a pas d'écran de chiffre d'affaires » était faux depuis le
    // 8 novembre 2026** : Mon année le montre. L'assistant reste la porte pour
    // une autre période que l'année en cours.
    ecran: "Mon année",
    ou: "« Réglages » dans la barre du bas, puis « Mon année »",
    intitule: "Voir son chiffre d'affaires, ce qu'on a facturé ou encaissé sur une période",
    motsCles: ["chiffre", "affaires", "gagne", "total", "bilan", "mois", "annee"],
    geste:
      "Ouvrez « Mon année » : le chiffre d'affaires facturé cette année, face à votre objectif et à l'an dernier. " +
      "Pour une autre période, demandez à l'assistant, par exemple « combien j'ai facturé en septembre ».",
    reserve: "Le patron et la facturation ouvrent « Mon année » ; un commercial ou un salarié, non.",
    source: "src/app/reglages/mon-annee/MonAnnee.tsx",
    preuves: ["Chiffre d&apos;affaires", "Facturé cette année,"],
    ailleurs: [
      { source: "src/server/ai/tools/lire-factures.ts", preuves: ["bilanDeLaPeriode"] },
      { source: "src/lib/rubriques-reglages.ts", preuves: ['nom: "Mon année"'] },
    ],
  },
  {
    id: "clients-importer",
    ecran: "Vos clients",
    ou: "« Chantiers » dans la barre du bas, puis « Vos clients »",
    intitule: "Importer ses clients depuis ses devis et factures, en PDF ou en tableau",
    motsCles: ["importer", "import", "excel", "csv", "pdf", "zip", "fichier", "liste", "clients", "carnet", "contacts", "tableau", "ancien", "logiciel"],
    geste:
      "Dans « Vos clients », touchez « Importer devis / facture » et choisissez vos PDF, un dossier .zip, ou le " +
      "tableau CSV ou Excel (.xlsx) exporté de votre ancien logiciel. Cause lit chaque pièce, crée les fiches avec " +
      "leur adresse et range chaque pièce sur la sienne, par date ; quand un nom, une colonne ou une adresse le fait " +
      "hésiter, il vous demande avant de ranger. « Annuler » défait ce rangement, six secondes durant. Ce qui " +
      "n'a pas pu se ranger, un nom illisible par exemple, reste dans la bande sous la recherche : touchez-la pour le ranger.",
    // Ses demandes du 28 octobre 2026 (le tableau) et du 31 (les PDF au même
    // écran) ; le .xls attend sa bibliothèque (`TODO.md`).
    reserve:
      "Une liste de clients seule, sans devis ni factures, ne s'importe pas : un client naît avec son chantier ou sa pièce. " +
      "Le vieux format .xls ne se lit pas encore : enregistrez-le en .xlsx ou en CSV depuis Excel.",
    source: "src/app/clients/importer/ImporterTableau.tsx",
    preuves: ['data-atlas="import-tableau"', "Choisir un autre fichier"],
    ailleurs: [
      { source: "src/app/clients/importer/ImporterPieces.tsx", preuves: ["tableau CSV ou Excel"] },
      { source: "src/app/clients/BandeImport.tsx", preuves: ["annulableMs", '"/clients/importer"', "à vérifier"] },
      { source: "src/lib/delai-annuler.ts", preuves: ["ANNULER_PENDANT_MS = 6000"] },
    ],
  },
  {
    id: "clients-corriger-import",
    ecran: "Vos clients",
    ou: "« Chantiers », « Vos clients », puis « Importer devis / facture »",
    intitule: "Corriger ce que l'import a lu avant de ranger : une pièce qui n'est pas à vous, un nom, une adresse, un numéro",
    motsCles: ["importer", "import", "corriger", "modifier", "changer", "nom", "adresse", "telephone", "numero", "retirer", "enlever", "erreur", "lu", "mal", "montant"],
    // Ses réponses du 21 décembre 2026 : « 1 oui, 2 oui », puis « il faut
    // pouvoir modifier toute les infos nom adresse num ».
    geste:
      "Sous « Par client », la croix devant une pièce la retire, et « Remettre » la rend. Le crayon au bout d'un nom " +
      "ouvre son nom, son adresse et son numéro, une case par adresse lue : corrigez, puis « Valider ». Un nom tapé " +
      "propose vos clients ; en toucher un range ses pièces sur sa fiche. Au-delà de trente clients, touchez « Et … " +
      "autres clients » pour les voir. « Ranger » ne range que ce qui reste : une pièce retirée est effacée.",
    // Sa règle du 21 décembre 2026 : seules les infos du client, celles qui
    // créent sa fiche ; celles du devis ou de la facture ne se modifient pas.
    reserve:
      "Réservé au patron. Seul ce qui crée la fiche du client se corrige : le numéro, la date, le montant et l'objet " +
      "d'un devis ou d'une facture restent ce que la pièce dit. L'e-mail ne se lit pas à l'import : il s'ajoute sur la " +
      "fiche, par « Modifier ses coordonnées ».",
    source: "src/app/clients/importer/ImporterTableau.tsx",
    preuves: ['data-atlas="retirer-piece"', 'data-atlas="changer-client"', 'data-atlas="montrer-les-autres"', 'data-atlas="corriger-adresse"', "Remettre", "Valider"],
    ailleurs: [
      { source: "src/lib/import-tableau.ts", preuves: ["export function lignesCorrigees"] },
      { source: "src/server/repositories/pieces-importees.ts", preuves: ["Une pièce retirée a changé pendant le rangement."] },
    ],
  },
  {
    id: "ia-se-trompe",
    ecran: "Cause IA",
    ou: "« Réglages » dans la barre du bas, puis Cause IA",
    intitule: "L'IA peut-elle se tromper",
    motsCles: ["ia", "intelligence", "artificielle", "fiable", "fiabilite", "confiance", "verifier"],
    geste:
      "Oui. Ce que l'IA écrit est une proposition : relisez-la avant d'envoyer. " +
      "Rien ne part chez un client, et rien n'est facturé, sans votre geste.",
    source: CONDITIONS,
    preuves: ["susceptible d’être inexacte"],
    ailleurs: [{ source: "src/server/ai/services/assistant-service.ts", preuves: ["Ne valide, n'envoie et ne facture jamais un devis."] }],
  },
  {
    id: "assistant-ce-qu-il-fait",
    ecran: "Assistant",
    ou: "l'assistant, depuis n'importe quel écran",
    intitule: "Ce que l'assistant peut faire à votre place, et ce qu'il ne fait jamais",
    motsCles: ["assistant", "place", "capable", "sait", "envoyer", "creer", "tout", "seul", "demander", "doit", "argent"],
    // **Il lisait plus que la fiche ne le disait** (15 décembre 2026) : depuis
    // novembre il lit aussi la banque, les tickets, les bilans du comptable,
    // les papiers des véhicules et les pièces des fournisseurs. Chacun est
    // prouvé par son outil inscrit au registre, sinon la fiche le promettrait
    // le jour où l'outil part.
    geste:
      "L'assistant lit vos chantiers, clients, devis, factures, planning et tarifs, mais aussi votre banque " +
      "reliée, vos tickets, les factures de vos fournisseurs, vos bilans et les papiers des véhicules. Demandez-lui " +
      "par exemple « qui me doit de l'argent », « combien j'ai dépensé en octobre », « l'assurance du camion » ou " +
      "« crée un chantier pour Martin » : il prépare, vous cochez puis validez. Il n'envoie jamais un devis, ne " +
      "facture jamais, et n'écrit rien sans votre validation.",
    source: "src/server/ai/services/assistant-service.ts",
    preuves: ["Ne valide, n'envoie et ne facture jamais un devis.", "JAMAIS écrire toi-même dans les données"],
    ailleurs: [
      {
        source: "src/server/ai/tools/registre.ts",
        preuves: ["lireClients,", "lireReleve,", "rechercherTickets,", "rechercherPiecesFournisseurs,", "lireBilans,", "lirePapiersVehicules,"],
      },
    ],
  },
  {
    id: "atlas-langue",
    ecran: "Cause",
    ou: "partout",
    intitule: "Changer la langue de Cause",
    motsCles: ["langue", "anglais", "espagnol", "portugais", "traduire", "traduction", "francais"],
    geste: "Cause n'existe qu'en français pour l'instant.",
    source: "src/app/layout.tsx",
    preuves: ['<html lang="fr"'],
    absences: ["next-intl", "i18next"],
  },
  {
    id: "facture-situation",
    ecran: "Facture",
    ou: "« Terminés » dans la barre du bas",
    intitule: "Faire une facture de situation, facturer en plusieurs fois",
    motsCles: ["situation", "avancement", "plusieurs", "fois", "partielle", "echelonner", "etapes", "tranche"],
    geste:
      "Cause ne fait pas encore de facture de situation. Pour être payé en plusieurs fois, demandez un acompte " +
      "sur le devis : la facture le reprend dans ses règlements reçus.",
    source: "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx",
    preuves: ['libelle="Ajouter un acompte"'],
    ailleurs: [{ source: "src/app/chantiers/[id]/facture/ReglementsRecus.tsx", preuves: ['aria="Ce que ce règlement est"'] }],
    absences: ["factureDeSituation", "facture de situation"],
  },

  // --- La sécurité, et tirer le maximum d'Atlas (29 septembre 2026) ----------
  //
  // *« Repose-lui plein de questions sur le fonctionnement, la sécurité, et
  // comment l'exploiter au maximum. »* « Est-ce que Atlas est sécurisé »
  // rendait la fiche de sécurité d'un CHANTIER. Chaque affirmation ci-dessous
  // est prouvée par le fichier qui la rend vraie ; ce qui n'est pas encore
  // décidé (le contrat de sous-traitance) se dit comme tel.
  {
    id: "atlas-securite",
    ecran: "Cause",
    ou: "partout",
    intitule: "Cause est-il sécurisé : ce qui protège votre compte et vos données",
    motsCles: ["securise", "securisee", "protege", "chiffre", "chiffrees", "pirate", "piratage", "hacker", "https", "fiable"],
    geste:
      "Les échanges avec Cause sont toujours chiffrés (https). Chaque entreprise est cloisonnée dans la base " +
      "elle-même : aucune autre n'y a accès. Votre mot de passe est gardé chiffré, les essais répétés sont " +
      "freinés, et vous pouvez entrer avec Face ID.",
    // **L'hébergeur est désigné depuis la version 4 des conditions** : la
    // réserve disait « pas encore désigné » alors que Cause tourne chez
    // Scaleway (15 décembre 2026). Le chiffrement sur disque, lui, n'est écrit
    // nulle part dans les conditions : il ne s'affirme pas.
    reserve: "Cause est hébergé chez Scaleway. Le chiffrement des données sur ses disques n'est pas écrit dans les conditions.",
    source: "next.config.ts",
    preuves: ["Strict-Transport-Security"],
    ailleurs: [
      { source: CONDITIONS, preuves: ["cloisonnement des entreprises appliqué au niveau de la base de données", "Hébergeur : Scaleway SAS"] },
      { source: "src/server/repositories/compte.ts", preuves: ['from "bcryptjs"'] },
    ],
  },
  {
    id: "mot-de-passe-protege",
    ecran: "Mot de passe",
    ou: "« Réglages » dans la barre du bas, puis Mot de passe",
    intitule: "Comment votre mot de passe est protégé",
    motsCles: ["mot", "passe", "motdepasse", "protege", "connait", "clair", "caracteres", "longueur", "deviner", "essais", "tentatives", "bloque"],
    geste:
      `Votre mot de passe fait au moins ${LONGUEUR_MINIMALE} caractères. Cause ne le garde jamais en clair : ` +
      "seule une empreinte chiffrée est enregistrée, personne ne peut le relire. " +
      `Après ${SEUIL_AVANT_TEMPORISATION} essais ratés, chaque nouvel essai doit attendre, jusqu'à ` +
      `${Math.max(...PALIERS_MS) / 60_000} minutes.`,
    source: "src/lib/mot-de-passe.ts",
    preuves: ["export const LONGUEUR_MINIMALE"],
    ailleurs: [
      { source: "src/server/repositories/compte.ts", preuves: ['from "bcryptjs"'] },
      { source: "src/lib/tentatives-connexion.ts", preuves: ["export const PALIERS_MS", "export const SEUIL_AVANT_TEMPORISATION"] },
    ],
  },
  {
    id: "mot-de-passe-oublie",
    ecran: "Connexion",
    ou: "l'écran de connexion",
    intitule: "Mot de passe oublié : en choisir un nouveau",
    motsCles: ["oublie", "perdu", "retrouver", "reinitialiser", "mot", "passe", "motdepasse", "souviens"],
    geste:
      "Sur l'écran de connexion, touchez « Mot de passe oublié ? », écrivez votre adresse, puis « Recevoir un " +
      "code ». Entrez le code reçu, choisissez le nouveau mot de passe, puis « Enregistrer ».",
    source: "src/app/login/FormulaireConnexion.tsx",
    preuves: ["Mot de passe oublié&nbsp;?"],
    ailleurs: [
      {
        source: "src/app/mot-de-passe-oublie/EcranMotDePasseOublie.tsx",
        preuves: ["Recevoir un code", "<SaisieDuCode", "Nouveau mot de passe", '"Enregistrer"'],
      },
    ],
  },
  {
    id: "atlas-double-authentification",
    ecran: "Double vérification",
    ou: "« Réglages » dans la barre du bas, puis Double vérification",
    intitule: "La double authentification, un code en plus du mot de passe",
    motsCles: ["double", "authentification", "deux", "etapes", "facteurs", "2fa", "verification"],
    geste:
      "Allumez Double vérification, ajoutez Cause à votre appli d'authentification (Google Authenticator, par " +
      "exemple), tapez le premier code qu'elle affiche, puis gardez vos codes de secours. Ensuite, chaque " +
      "connexion par mot de passe demande le code de l'appli, ou « Utiliser un code de secours » sans le " +
      "téléphone. Face ID entre sans code.",
    source: "src/app/reglages/connexion/SectionDoubleVerification.tsx",
    preuves: ['aria-label="Double vérification"', "Ajouter à mon appli d&apos;authentification", "codes de secours"],
    ailleurs: [{ source: "src/app/login/code/FormulaireCode.tsx", preuves: ['"Utiliser un code de secours"', '"Entrer"'] }],
  },
  {
    id: "donnees-usage",
    ecran: "Cause",
    ou: "les conditions d'utilisation, acceptées à l'inscription",
    intitule: "Ce que Cause fait de vos données, s'il les revend",
    motsCles: ["revend", "revendre", "vendre", "vend", "publicite", "exploite", "utilise", "commercial", "usage"],
    geste:
      "Cause ne se sert de vos données que pour faire tourner le service : les afficher, les sauvegarder, les " +
      "transmettre à ses sous-traitants, fabriquer vos documents. Les conditions d'utilisation limitent cet usage " +
      "à ce qui est strictement nécessaire.",
    source: CONDITIONS,
    preuves: ["strictement nécessaire à l’exécution du service"],
  },
  {
    id: "atlas-rgpd",
    ecran: "Cause",
    ou: "« Réglages » dans la barre du bas, puis Mes données",
    intitule: "Cause et le RGPD",
    motsCles: ["rgpd", "conforme", "conformite", "cnil", "reglementation", "personnelles", "protection"],
    geste:
      "Vos données sont cloisonnées et se téléchargent dans Mes données. Un client s'efface de sa fiche, ses " +
      "factures restant gardées dix ans comme la loi l'impose. Ce qui part à l'IA est dit dans les conditions.",
    reserve: "Le contrat de sous-traitance prévu par le RGPD pour les données de vos clients n'est pas encore rédigé.",
    source: CONDITIONS,
    preuves: ["document distinct, à faire rédiger]", "est transmis aux fournisseurs listés"],
    ailleurs: [
      { source: "src/app/reglages/donnees/BoutonTelecharger.tsx", preuves: ["Télécharger mes données"] },
      { source: "src/components/atlas/FeuilleSuppressionClients.tsx", preuves: ["Conservé par la loi"] },
    ],
  },
  {
    id: "abonnement-carte",
    ecran: "Abonnement",
    ou: "« Réglages » dans la barre du bas, puis Abonnement",
    intitule: "Cause garde-t-il ma carte bancaire",
    motsCles: ["carte", "bancaire", "cb", "garde", "stocke", "numero", "prelevement"],
    geste:
      "Non. Votre carte se saisit sur les pages sécurisées du prestataire de paiement, qui seul la garde : " +
      "Cause ne la voit jamais.",
    source: CONDITIONS,
    preuves: ["ne collecte ni ne conserve aucune donnée de carte bancaire"],
  },
  {
    id: "lien-client",
    ecran: "Devis",
    ou: "le lien envoyé au client par SMS, par e-mail ou par WhatsApp",
    intitule: "Le lien du devis envoyé au client est-il sûr",
    motsCles: ["lien", "securise", "ouvrir", "autre", "transferer", "deviner", "partage", "jeton"],
    geste:
      "Chaque devis part avec son propre lien, fait de 43 caractères tirés au hasard : impossible à deviner. " +
      "Seul celui qui l'a reçu peut l'ouvrir, sauf s'il le transfère.",
    source: "src/server/repositories/envois-devis.ts",
    // 32 octets en base64url font 43 caractères : la phrase et le code se tiennent.
    preuves: ['randomBytes(32).toString("base64url")'],
  },
  {
    id: "atlas-astuces",
    ecran: "Cause",
    ou: "partout",
    intitule: "Gagner du temps : les gestes qui font le plus",
    motsCles: ["astuce", "astuces", "vite", "rapide", "rapidement", "temps", "gagner", "conseil", "maximum", "efficace", "utiliser"],
    geste:
      "Dictez le chantier au lieu de le taper : Cause écrit le devis. Pour un client déjà venu, « Dernier devis » " +
      "sur sa fiche reprend le précédent. Posez vos prix une fois dans vos tarifs, ils reviennent dans chaque " +
      "devis. Et demandez à l'assistant : « qui me doit de l'argent », « crée un chantier pour Martin ».",
    source: "src/app/chantiers/[id]/AnneauNoteVocale.tsx",
    preuves: ['aria-label="Dicter une note vocale"'],
    ailleurs: [
      { source: "src/app/clients/[id]/RepartirDeCeClient.tsx", preuves: ['"Dernier devis"'] },
      { source: "src/app/reglages/ReglagesClient.tsx", preuves: ["Ajouter un tarif"] },
    ],
  },
];
