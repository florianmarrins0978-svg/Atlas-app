/**
 * Mode d'emploi : La facture, les règlements, Terminés, les retours d'intervention et Ma TVA.
 *
 * Chaque fiche se prouve contre le code (`scripts/test-mode-emploi.ts`) : la
 * règle, la recherche et le pourquoi vivent dans `src/lib/mode-emploi.ts`.
 */
import type { FicheModeEmploi } from "../mode-emploi";

const F = "src/app/chantiers/[id]/facture/FactureClient.tsx";
const R = "src/app/chantiers/[id]/facture/ReglementsRecus.tsx";
const T = "src/app/chantiers/[id]/facture/TransmettreLaFacture.tsx";
const S = "src/app/chantiers/[id]/facture/travaux-supplementaires/TravauxSupplementairesClient.tsx";
const LT = "src/app/termines/ListeTermines.tsx";
const RET = "src/app/termines/retours/ListeDesRetours.tsx";
const TVA = "src/app/termines/tva/page.tsx";
const ATT = "src/app/termines/tva/EnAttenteDePaiement.tsx";
const ACH = "src/app/termines/tva/AchatsTva.tsx";
/** La feuille de saisie d'un achat, sortie d'AchatsTva le 24 octobre 2026 pour servir aussi au Check up. */
const FEUILLE = "src/app/termines/tva/FeuilleAchat.tsx";
const PAYE_PAR = "src/app/termines/tva/PayePar.tsx";
const PRISE = "src/components/atlas/PriseDuTicket.tsx";
const PUB = "src/app/factures/[jeton]/page.tsx";

const OU_FACTURE = "« Terminés » dans la barre du bas, puis la ligne du chantier, écran Facture";
const OU_REMPLIR =
  "« Terminés » dans la barre du bas, la ligne du chantier, puis « Remplir la facture » ou « Modifier la facture »";
const OU_TVA = "« Terminés » dans la barre du bas, puis « Ma TVA à déclarer »";

export const FICHES_FACTURE: FicheModeEmploi[] = [
  // --- Écran de la facture ---------------------------------------------------
  {
    id: "facture-creer",
    ecran: "Facture",
    ou: "« Terminés » dans la barre du bas, puis « À facturer » sur la ligne du chantier",
    intitule: "Facturer un chantier terminé",
    motsCles: ["facturer", "facture", "creer", "faire", "preparer", "fin", "termine", "realise", "chantier", "fini", "passer", "transformer", "devis"],
    geste:
      "Touchez la ligne du chantier, puis « Créer la facture » : Cause la prépare à partir du devis. Rien ne part encore.",
    source: F,
    preuves: ["Créer la facture", "Le chantier est réalisé ?"],
    ailleurs: [{ source: LT, preuves: ["À facturer", 'data-atlas="ligne-terminee"'] }],
  },
  {
    id: "facture-titre",
    ecran: "Facture",
    ou: OU_FACTURE,
    intitule: "Donner un titre à la facture",
    motsCles: ["titre", "intitule", "objet", "nommer", "nom", "facture", "amenagement"],
    geste: "Touchez « Titre (optionnel) » sous le numéro de la facture et écrivez-le, par exemple Aménagement du jardin.",
    reserve: "Vide, rien ne s'imprime. Une fois la facture envoyée, il ne se change plus.",
    source: F,
    preuves: ['placeholder="Titre (optionnel)"', "readOnly={emise}"],
  },
  {
    id: "facture-reprendre-devis",
    ecran: "Facture",
    ou: OU_FACTURE,
    intitule: "Mettre la facture à jour après avoir renvoyé un devis corrigé",
    motsCles: ["reprendre", "devis", "corrige", "nouveau", "version", "jour", "ancien", "montants", "retard"],
    geste: "Quand l'écran dit que le devis est parti depuis, appuyez sur « Reprendre ce devis » : la facture prend ses montants.",
    reserve: "N'apparaît que sur une facture pas encore envoyée, quand un devis plus récent est parti.",
    source: F,
    preuves: ["Reprendre ce devis", "est parti depuis. Cette facture porte encore"],
  },
  {
    id: "facture-travaux-supplementaires",
    ecran: "Modifier la facture",
    ou: OU_FACTURE,
    intitule: "Ajouter des travaux supplémentaires sur la facture",
    motsCles: ["supplementaire", "supplementaires", "supplement", "rajouter", "ajouter", "travaux", "plus", "extra", "ligne"],
    geste:
      "Sous les lignes de la facture, appuyez sur « Modifier la facture », puis « Ajouter un travail » : " +
      "écrivez la description, la quantité, l'unité et le prix. Finissez par « Revenir à la facture ».",
    reserve:
      "Seulement tant que la facture n'est pas envoyée. Le devis d'origine ne bouge pas : les lignes s'ajoutent sous « En plus », et la facture les marque « En plus ».",
    source: F,
    preuves: ['"Modifier la facture"', "reprise.aJour &&", "En plus"],
    ailleurs: [{ source: S, preuves: ['"Ajouter un travail"', "Revenir à la facture", '"En plus"'] }],
  },
  {
    id: "facture-remplir-sans-devis",
    ecran: "Facture",
    ou: OU_FACTURE,
    intitule: "Écrire les lignes d'une facture faite sans devis",
    motsCles: ["remplir", "lignes", "ligne", "sans", "devis", "depannage", "ecrire", "saisir", "prestation"],
    geste:
      "Appuyez sur « Remplir la facture », sous les lignes, puis « Ajouter une ligne » : écrivez la description, la quantité, l'unité et le prix. " +
      "Finissez par « Revenir à la facture ».",
    reserve: "Une facture sans ligne ou à 0,00 € ne peut pas être envoyée.",
    source: F,
    preuves: ['"Remplir la facture"', "initialFacture.devisId === null"],
    ailleurs: [{ source: S, preuves: ['"Ajouter une ligne"', "Revenir à la facture", "Ex : dessouchage de la haie"] }],
  },
  {
    id: "facture-lignes-tva",
    ecran: "Modifier la facture",
    ou: OU_REMPLIR,
    intitule: "Mettre un autre taux de TVA sur des lignes de la facture",
    motsCles: ["tva", "taux", "10", "20", "5", "categorie", "plusieurs", "changer"],
    geste:
      "Appuyez sur « Ajouter une TVA », tapez le taux ou touchez 10, 5,5 ou 0 %, puis « Ajouter la TVA » : une ligne s'ouvre sous ce taux. " +
      "Touchez le chiffre à côté de « TVA » pour le changer ensuite.",
    reserve: "Un taux déjà sur la facture ne s'ajoute pas une seconde fois.",
    source: S,
    preuves: ['libelle="Ajouter une TVA"', 'piece="cette facture"', "aria-label={`Taux de TVA à"],
    ailleurs: [
      { source: "src/components/atlas/FeuilleDeLaTva.tsx", preuves: ["Ajouter la TVA à", '"10", "5.5", "0"'] },
      { source: "src/lib/feuilles-du-taux.ts", preuves: ["est déjà sur ${piece}"] },
    ],
  },
  {
    // **Sa demande du 17 décembre 2026** (`ARCHITECTURE.md` §726) : *« avant
    // d'envoyer la facture, je puisse supprimer des lignes si je le souhaite et
    // je puisse modifier le prix des lignes »*. Les lignes du devis comprises.
    id: "facture-ligne-corriger",
    ecran: "Modifier la facture",
    ou: OU_REMPLIR,
    intitule: "Retirer une ligne de la facture, ou changer son prix",
    motsCles: ["ligne", "prix", "retirer", "supprimer", "enlever", "changer", "corriger", "baisser", "pas faite", "facture"],
    geste:
      "Touchez le prix de la ligne pour le changer. La croix, en haut à droite de la ligne, la retire, et « Annuler » reste six secondes sous les lignes. " +
      "Les lignes du devis se corrigent comme les autres, et le total suit.",
    // « Reprendre ce devis » ne se montre que si le devis a été renvoyé
    // depuis (`repriseDuDevis`) : ce n'est pas un retour en arrière.
    reserve:
      "Seulement avant l'envoi de la facture. Si le devis est renvoyé ensuite, « Reprendre ce devis » remet ses lignes et ses prix à la place de ces corrections.",
    source: S,
    preuves: ["<CroixDeLaLigne", "<TiroirDesRetires", 'repere: "ligne-du-devis"', "Prix unitaire ${nature}"],
    ailleurs: [{ source: "src/components/atlas/CroixDeLaLigne.tsx", preuves: ['data-atlas="croix-ligne"'] }],
  },
  {
    // **Sa demande du 17 décembre 2026** : *« pouvoir déplacer les cases en
    // restant appuyé dessus, il faut faire exactement la même chose que pour
    // les devis »*. Le geste du devis (`useGlisserLesLignes`), bloc par bloc.
    id: "facture-ligne-deplacer",
    ecran: "Modifier la facture",
    ou: OU_REMPLIR,
    intitule: "Déplacer une ligne de la facture, ou passer un travail en plus dans une autre TVA",
    motsCles: ["deplacer", "ligne", "ordre", "glisser", "monter", "descendre", "bouger", "tva", "facture", "passer"],
    geste:
      "Gardez le doigt appuyé sur la ligne : elle se soulève. Glissez-la plus haut ou plus bas, puis lâchez. " +
      "Un travail en plus passe aussi dans une autre TVA, dont il prend le taux.",
    reserve:
      "Seulement avant l'envoi de la facture. Une ligne du devis reste dans le bloc du devis, à son taux. Si le devis est renvoyé ensuite, « Reprendre ce devis » remet ses lignes dans son ordre.",
    source: S,
    preuves: ["useGlisserLesLignes(blocDuDevis", "useGlisserLesLignes(blocEnPlus", "glisserLigneDeFactureAction", "data-glisser-tva={categorie.taux}"],
    ailleurs: [
      { source: "src/lib/glisser-une-ligne.ts", preuves: ["export function poserLaLigneSurLaFacture"] },
      { source: "src/server/repositories/factures.ts", preuves: ["export async function glisserLigneSurLaFacture"] },
    ],
  },
  {
    id: "facture-supplement-retirer",
    ecran: "Modifier la facture",
    ou: OU_REMPLIR,
    intitule: "Retirer des travaux supplémentaires de la facture",
    motsCles: ["retirer", "supprimer", "enlever", "effacer", "virer", "supplementaires", "travaux", "lignes"],
    geste: "Appuyez sur le « − » rond, à droite du bandeau de la catégorie : toutes ses lignes partent.",
    reserve: "Il retire la catégorie entière, avec toutes ses lignes. Seulement avant l'envoi de la facture.",
    source: S,
    preuves: ['"Retirer les travaux supplémentaires"', "`Retirer les lignes à"],
  },
  {
    id: "facture-main-doeuvre",
    ecran: "Modifier la facture",
    ou: OU_REMPLIR,
    intitule: "Ajouter de la main d'œuvre sur la facture",
    motsCles: ["main", "oeuvre", "doeuvre", "mo", "heures", "dont", "facture", "indiquer", "partenaire", "equipe"],
    geste:
      "Appuyez sur « Main d’œuvre », à côté de « Ajouter une ligne » dans la TVA voulue : le calcul se montre, avec les hommes, la durée et votre prix du jour par homme. " +
      "« Mes partenaires », à droite du titre, prend le prix d’un partenaire avec votre marge. « Ajouter la main d’œuvre » pose la ligne, et « dont main d’œuvre HT » la compte sous le Total HT. " +
      "Touchez ce montant pour le corriger ; le « − » rond le retire.",
    reserve: "Sans prix du jour par homme ni marge, la ligne arrive sans prix, et « dont main d’œuvre HT » ne la compte pas.",
    source: S,
    preuves: ['repere="poser-main-doeuvre"', 'setFeuille("mo")', "<FeuilleMainDoeuvre"],
    ailleurs: [
      { source: "src/components/atlas/FeuilleMainDoeuvre.tsx", preuves: ["<PastilleMesPartenaires", "Ajouter la main d’œuvre", "Le jour par homme"] },
      { source: "src/components/atlas/PartenairesDeLaMainOeuvre.tsx", preuves: ["Mes partenaires"] },
      { source: "src/lib/main-doeuvre-devis.ts", preuves: ["export function mainDoeuvreApresUnAjout"] },
      { source: "src/app/chantiers/[id]/devis-complet/LigneMainDoeuvre.tsx", preuves: ['data-atlas="retirer-main-doeuvre"'] },
    ],
  },
  {
    id: "facture-forfait",
    ecran: "Modifier la facture",
    ou: OU_REMPLIR,
    intitule: "Lier des travaux en un forfait sur la facture, ou les délier",
    motsCles: ["lier", "forfait", "regrouper", "grouper", "fusionner", "reunir", "delier", "facture", "travaux"],
    geste:
      "Appuyez sur « Forfait », à côté de « Main d’œuvre », touchez les lignes à réunir, puis « Lier 2 lignes en un forfait » en bas : elles deviennent une seule ligne au prix de leur somme. " +
      "« Délier », sous la description du forfait, les rend.",
    // **Révisé le 17 décembre 2026** (`ARCHITECTURE.md` §726) : les lignes du
    // devis se corrigent, mais l'écran ne les propose toujours pas au forfait
    // (`enChoix: false`) ; le dépôt refuse en plus le mélange des deux blocs.
    reserve:
      "Seules les lignes écrites ici se lient, jamais celles du devis. Chaque ligne doit avoir son prix, et toutes la même TVA.",
    source: S,
    preuves: ['libelle="Forfait"', "<BarreDuForfait", 'data-atlas="choisir-pour-le-forfait"', 'data-atlas="delier-le-forfait"', "Délier", "lierEnForfaitFactureAction"],
    ailleurs: [
      { source: "src/components/atlas/ChoixDuForfait.tsx", preuves: ["lignes en un forfait"] },
      { source: "src/server/repositories/factures.ts", preuves: ["Une ligne du devis et un travail en plus ne se lient pas ensemble."] },
    ],
  },
  {
    id: "facture-sous-traitance",
    ecran: "Facture",
    ou: OU_FACTURE,
    intitule: "Facturer en sous-traitance, en autoliquidation",
    motsCles: ["sous", "traitance", "soustraitance", "traitant", "autoliquidation", "entreprise", "btp", "facture", "numero"],
    geste:
      "Allumez « Sous-traitance, sans TVA », puis écrivez dessous le « N° TVA de l’entreprise qui vous sous-traite ». " +
      "La facture passe sans TVA, avec « TVA, autoliquidation » à 0 €.",
    reserve:
      "Seulement pour une facture faite sans devis, à un client entreprise, hors franchise, avant son envoi. " +
      "Une facture née d'un devis suit le devis : la sous-traitance se règle sur lui.",
    source: F,
    preuves: [
      'data-atlas="carte-sous-traitance"',
      'aria-label="Sous-traitance, sans TVA"',
      "N° TVA de l’entreprise qui vous sous-traite",
      'placeholder="FR suivi de 11 chiffres"',
      "initialFacture.devisId === null",
      "TVA, autoliquidation",
    ],
    ailleurs: [{ source: "src/server/repositories/factures.ts", preuves: ["autoliquidation: d.autoliquidation"] }],
  },
  {
    id: "facture-remise",
    ecran: "Modifier la facture",
    ou: OU_REMPLIR,
    intitule: "Faire une remise sur la facture",
    motsCles: ["remise", "reduction", "rabais", "ristourne", "geste", "commercial", "pourcentage", "facture"],
    geste:
      "Sous le Total TTC, appuyez sur « Remise », tapez le pourcentage ou touchez 5, 10 ou 15 % : ce qu'elle retire se montre avant. " +
      "« Appliquer la remise », puis touchez le chiffre pour le changer. La croix la retire.",
    reserve: "Seulement sur une facture faite sans devis : la remise d'un devis se change sur le devis.",
    source: S,
    preuves: ['libelle="Remise"', 'repere="poser-prix-accorde"', "<FeuilleDeLaRemise"],
    ailleurs: [
      {
        source: "src/components/atlas/Remise.tsx",
        preuves: ['REMISE_PAR_DEFAUT = "5"', '[REMISE_PAR_DEFAUT, "10", "15"]', "Appliquer la remise", 'aria-label="Remise, en pourcentage"'],
      },
      { source: "src/lib/reduction-devis.ts", preuves: ['LIBELLE_REDUCTION = "Remise"'] },
    ],
  },
  {
    id: "facture-acompte-cocher",
    ecran: "Facture",
    ou: OU_FACTURE,
    intitule: "Cocher l'acompte du devis que le client a payé",
    motsCles: ["cocher", "coche", "decocher", "acompte", "recu", "verse"],
    geste:
      "Les acomptes du devis arrivent décochés, avec leur montant. Touchez le rond devant l'acompte, puis Chèque, Virement, Espèces ou Carte : " +
      "il est reçu aujourd'hui et le net à payer baisse. Touchez le rond plein pour le décocher.",
    reserve: "Seulement avant l'envoi de la facture. Un acompte qui ne tient plus dans le reste à payer ne se propose plus.",
    source: R,
    preuves: ['data-atlas="rond-acompte"', "aria-label={`${nom} reçu`}", "reçu aujourd’hui", "MOYENS_PROPOSES.map"],
    ailleurs: [
      { source: F, preuves: ["<ReglementsRecus"] },
      { source: "src/lib/acomptes-facture.ts", preuves: ["export function acomptesACocher"] },
    ],
  },
  {
    id: "facture-reglement-recu",
    ecran: "Modifier la facture",
    ou: OU_REMPLIR,
    intitule: "Noter sur la facture un acompte ou un règlement déjà reçu",
    motsCles: ["acompte", "acomptes", "reglement", "recu", "arrhes", "avance", "deduire", "verse", "paye"],
    geste:
      "Sous le Total TTC, appuyez sur la pastille « Règlement reçu », puis touchez comment il a payé : une ligne se pose avec le montant proposé. " +
      "Touchez la date ou le montant pour les corriger. Le net à payer se recalcule.",
    reserve:
      "Les acomptes du devis ne s'y proposent pas : ils se cochent. Grisé quand il ne reste rien d'autre à recevoir. " +
      "Sur l'écran de la facture, les autres règlements se lisent seulement, sauf l'acompte noté avec sa facture d'acompte.",
    source: R,
    preuves: ['libelle="Règlement reçu"', "<TuilesDuMoyen", 'aria-label="Date du règlement"', 'aria-label="Montant reçu"', "Net à payer"],
    ailleurs: [{ source: S, preuves: ["<ReglementsRecus", "fige={false}"] }],
  },
  {
    id: "facture-d-acompte-sur-la-facture",
    ecran: "Facture",
    // Un chantier en cours n'est pas encore dans Terminés (sa 2 du 28 décembre
    // 2026) : sa facture s'ouvre par « Créer une facture » et son nom.
    ou: "« Terminés », la ligne du chantier, écran Facture ; chantier en cours : « Créer une facture », en or à droite, et son nom",
    intitule: "Faire la facture d'acompte d'un acompte reçu, pour tout client, avec ou sans devis",
    // « facture » n'y est pas : compté ici, il perdrait de sa rareté et
    // déplacerait les réponses des autres fiches (`rarete`). Le titre le porte.
    motsCles: ["particulier", "cliente", "justificatif", "verse", "piece"],
    geste:
      "Sur la facture en brouillon, appuyez sur « Facture d’acompte », tapez ce que le client vous verse, puis touchez comment il a payé : " +
      "l'acompte se note et sa facture d'acompte se fait, avec son numéro. Touchez ce numéro pour l'ouvrir et l'envoyer.",
    reserve:
      "Faite, elle ne se reprend pas : de l'acompte, seuls son nom et le numéro du chèque se corrigent encore. Sans devis, elle nomme les travaux, et sa TVA suit les lignes de la facture ce jour-là. " +
      "Rien à faire une fois la facture des travaux partie : elle reprend déjà l'acompte.",
    source: R,
    preuves: ['libelle="Facture d’acompte"', 'repere="faire-une-facture-d-acompte"', 'aria-label="Montant reçu"', "<TuilesDuMoyen"],
    ailleurs: [
      { source: F, preuves: ["offreSaFactureDAcompte={!emise}"] },
      { source: "src/server/repositories/factures-d-acompte.ts", preuves: ["export async function noterLAcompteEtFaireSaFacture"] },
    ],
  },
  {
    id: "facture-moyen-paiement",
    ecran: "Modifier la facture",
    ou: OU_REMPLIR,
    intitule: "Choisir chèque, virement, espèces ou carte, et noter le numéro du chèque",
    motsCles: ["cheque", "virement", "especes", "carte", "moyen", "paiement", "numero", "cb", "liquide"],
    geste:
      "Sur la ligne du règlement, touchez le moyen et choisissez Chèque, Virement, Espèces ou Carte. Pour un chèque, tapez son numéro dans la case « n° ».",
    reserve: "La case du numéro n'existe que pour un chèque.",
    source: R,
    preuves: ['aria-label="Moyen de paiement"', 'aria-label="Numéro du chèque"', 'placeholder="n°"', "MOYENS_PROPOSES.map"],
    ailleurs: [{ source: "src/lib/acomptes-facture.ts", preuves: ['cheque: "chèque"', 'virement: "virement"', 'especes: "espèces"', 'carte: "carte"'] }],
  },
  {
    id: "facture-reglement-nommer",
    ecran: "Modifier la facture",
    ou: OU_REMPLIR,
    intitule: "Renommer un règlement : arrhes, acompte, avance",
    motsCles: ["renommer", "nom", "arrhes", "acompte", "intitule", "libelle", "appeler", "reglement"],
    geste: "Touchez le nom à gauche de la ligne, par exemple « Acompte 30 % », et écrivez ce que c'est.",
    reserve: "Vidé, il reprend le nom proposé.",
    source: R,
    preuves: ['aria="Ce que ce règlement est"'],
  },
  {
    id: "facture-reglement-retirer",
    ecran: "Modifier la facture",
    ou: OU_REMPLIR,
    intitule: "Retirer un règlement noté sur la facture",
    motsCles: ["retirer", "supprimer", "enlever", "effacer", "annuler", "reglement", "acompte", "erreur"],
    geste: "Appuyez sur le « − » rond au début de la ligne du règlement. Un acompte du devis se décoche par son rond plein.",
    reserve: "Avant l'envoi de la facture. Le « − » est là où l'on remplit la facture ; le rond plein, sur la facture aussi.",
    source: R,
    preuves: ['aria-label="Retirer ce règlement"'],
  },
  {
    id: "facture-acquittee",
    ecran: "Facture",
    ou: OU_FACTURE,
    intitule: "Marquer la facture acquittée, tout est déjà payé",
    motsCles: ["acquittee", "acquitte", "acquitter", "solde", "paye", "regle", "tout", "interrupteur", "assurance", "renvoyer"],
    geste:
      "Sous « Net à payer », allumez « Facture acquittée », puis touchez comment le client a payé : le reste est compté reçu à la date du jour, et la facture porte « Acquittée le » avec la date.",
    reserve:
      "Il s'allume tout seul quand les règlements couvrent tout. Après l'envoi aussi : « Envoyer la facture acquittée » lui renvoie la même facture avec la mention.",
    source: R,
    preuves: ['aria-label="Facture acquittée"', "Net à payer", "noter: (m) => basculerAcquitteeAction(factureId, true, m)"],
    ailleurs: [
      { source: F, preuves: ["emise={emise}"] },
      { source: "src/app/chantiers/[id]/facture/TransmettreLaFacture.tsx", preuves: ["Envoyer la facture acquittée"] },
      { source: "src/lib/acomptes-facture.ts", preuves: ["`Acquittée le "] },
    ],
  },
  {
    id: "facture-telecharger",
    ecran: "Facture",
    ou: OU_FACTURE,
    intitule: "Télécharger la facture, la garder sur le téléphone",
    motsCles: ["telecharger", "enregistrer", "garder", "sauvegarder", "fichier", "pdf", "partager", "ranger"],
    geste: "Sous le Total TTC, à côté de « Voir le PDF », appuyez sur « Télécharger » : le fichier porte le numéro de la facture.",
    reserve: "Pas encore envoyée, la pastille dit « Envoyer en PDF » : elle l'envoie d'abord.",
    source: F,
    preuves: ['dataAtlas="telecharger-facture"', '"Télécharger"', '"Envoyer en PDF"', 'libelle="Voir le PDF"'],
  },
  {
    // Sa planche du 15 décembre 2026, son choix « Télécharger l'envoie d'abord ».
    id: "facture-envoyer-pdf",
    ecran: "Facture",
    ou: OU_FACTURE,
    intitule: "Envoyer la facture en PDF, par WhatsApp ou Mail",
    motsCles: ["pdf", "envoyer", "partager", "whatsapp", "mail", "fichier", "piece jointe", "telecharger"],
    geste:
      "Sous le Total TTC, appuyez sur « Envoyer en PDF » : la facture est envoyée et rangée chez votre client, puis le partage du téléphone s'ouvre. Choisissez WhatsApp, Mail ou Fichiers.",
    reserve:
      "En l'envoyant, vous l'arrêtez : une correction passerait par un avoir. Une mairie garde « Télécharger » : sa facture se dépose sur Chorus Pro.",
    source: F,
    preuves: ['"Envoyer en PDF"', 'arreterAvantLePdf("pdf")', "!clientPublic", "Une correction passerait par un avoir."],
  },
  {
    id: "facture-envoyer",
    ecran: "Facture",
    ou: "« Terminés » dans la barre du bas, la ligne du chantier, puis le bas de l'écran Facture",
    intitule: "Envoyer la facture au client",
    motsCles: ["envoyer", "facture", "client", "sms", "mail", "email", "whatsapp", "transmettre", "expedier"],
    geste:
      "À côté de « Envoi », touchez SMS, E-mail ou WhatsApp, puis « Envoyer la facture » : votre messagerie s'ouvre avec le message et le lien tout prêts.",
    reserve:
      "Grisé si le client n'a pas de coordonnée pour ce canal, ou si la facture est vide. Client supprimé : tapez son e-mail ou son numéro dans la case, il sert à cet envoi seulement. " +
      "En l'envoyant, vous l'arrêtez : une correction passerait par un avoir.",
    source: F,
    preuves: [
      "Envoyer la facture",
      "libelle={NOM_DU_CANAL[c]}",
      "Aucune coordonnée pour ce canal.",
      "Son e-mail",
      "Son numéro",
      "Une correction passerait par un avoir.",
    ],
  },
  {
    // Ses choix du 22 octobre 2026 (`appli/facture-mairie-chorus.html`).
    id: "facture-mairie-chorus",
    ecran: "Facture",
    ou: "« Terminés » dans la barre du bas, la ligne du chantier, puis le bas de l'écran Facture",
    intitule: "Facturer une mairie, un département : Chorus Pro, numéro d'engagement, code service",
    motsCles: ["mairie", "commune", "collectivite", "public", "chorus", "engagement", "bon", "commande", "service", "departement", "deposer"],
    geste:
      "Sur la fiche du client, touchez « Public » et notez son code service. Sur la facture, tapez le n° d'engagement de son bon de commande, " +
      "puis « Télécharger pour Chorus Pro », et déposez le PDF sur chorus-pro.gouv.fr.",
    reserve:
      "Une mairie ne paie qu'une facture déposée sur Chorus Pro : ni SMS ni e-mail pour elle. Le code service se change sur la facture si un autre service a commandé. " +
      "Le numéro peut rester vide si la mairie n'en donne pas. L'échéance ne dépasse pas 30 jours.",
    source: F,
    preuves: ["Télécharger pour Chorus Pro", "Puis déposez-la sur chorus-pro.gouv.fr", "N° d’engagement", "Vide : Chorus Pro peut la refuser."],
    ailleurs: [
      { source: "src/lib/civilite.ts", preuves: ['public: "Public"'] },
      { source: "src/app/clients/[id]/coordonnees/SesCoordonnees.tsx", preuves: ['libelle="Code service"'] },
      { source: "src/lib/facture-publique.ts", preuves: ["DELAI_MAX_PUBLIC_JOURS = 30"] },
    ],
  },
  {
    id: "facture-renvoyer",
    ecran: "Facture",
    ou: "« Terminés » dans la barre du bas, puis la ligne du chantier déjà facturé",
    intitule: "Renvoyer une facture déjà envoyée, ou l'envoyer par un autre moyen",
    motsCles: ["renvoyer", "relancer", "nouveau", "encore", "sms", "email", "mail", "whatsapp", "autre", "recu"],
    geste:
      "Sous « Il m’a payé », appuyez sur « Renvoyer par SMS, e-mail ou WhatsApp », puis « Envoyer par SMS », « Envoyer par e-mail » ou « Envoyer par WhatsApp » : le même message se rouvre.",
    reserve: "Si le lien n'est pas encore prêt, le message est déjà ouvert, et le bouton s'appelle « Envoyer la facture au client ».",
    source: T,
    preuves: ['bouton: "Envoyer par SMS"', 'bouton: "Envoyer par e-mail"', 'bouton: "Envoyer par WhatsApp"', "Envoyer la facture au client"],
    ailleurs: [
      { source: F, preuves: ["arrêtée.", "<TransmettreLaFacture", "Renvoyer par SMS, e-mail ou WhatsApp"] },
      { source: "src/app/chantiers/[id]/facture/SuiteDeLaFacture.tsx", preuves: ["Il m’a payé"] },
    ],
  },
  {
    id: "facture-coordonnee-manquante",
    ecran: "Facture",
    ou: "« Terminés » dans la barre du bas, puis la ligne du chantier déjà facturé",
    intitule: "Envoyer la facture à un client sans numéro ou sans e-mail",
    motsCles: ["numero", "telephone", "adresse", "email", "manque", "pas", "coordonnee", "saisir", "ajouter"],
    geste:
      "Sur la facture arrêtée, tapez le numéro ou l'adresse dans la case qui apparaît, puis « Enregistrer et ouvrir le message ». Il reste sur la fiche du client.",
    reserve:
      "Avant l'envoi, sans coordonnée pour le canal choisi, « Envoyer la facture » reste grisé : choisissez l'autre canal.",
    source: T,
    preuves: ["Enregistrer et ouvrir le message", "enregistrerCoordonneeClientAction", 'champ: "Numéro de téléphone"'],
    ailleurs: [{ source: F, preuves: ["!destinataire"] }],
  },
  {
    id: "facture-modifier",
    ecran: "Facture",
    ou: OU_FACTURE,
    intitule: "Modifier ou corriger une facture",
    motsCles: ["modifier", "corriger", "changer", "erreur", "rectifier", "facture", "montant"],
    geste:
      "Avant l'envoi, appuyez sur « Modifier la facture » ou « Remplir la facture », sous les lignes. " +
      "Une fois envoyée, elle ne se modifie plus.",
    reserve: "Une correction après l'envoi passerait par un avoir.",
    source: F,
    preuves: ['"Remplir la facture"', '"Modifier la facture"', "Une correction passerait par un avoir."],
  },
  // --- Page de la facture côté client -----------------------------------------
  {
    id: "facture-page-client",
    ecran: "Facture (page du client)",
    ou: "le lien que le client reçoit par SMS, e-mail ou WhatsApp",
    intitule: "Ce que le client voit en ouvrant le lien de sa facture",
    motsCles: ["client", "voit", "lien", "page", "recoit", "iban", "regler", "payer", "copier"],
    geste:
      "Il voit le numéro, l'échéance et « Télécharger ma facture », puis « Pour régler » : le numéro de facture et votre IBAN, chacun avec « Copier », et l'ordre du chèque.",
    reserve:
      "L'IBAN n'apparaît que s'il est rempli dans Mon entreprise. " +
      "Le lien d'une facture d'acompte montre son numéro et « Télécharger ma facture », sans rien à régler : l'acompte est déjà reçu.",
    source: PUB,
    preuves: ["Télécharger ma facture", "Pour régler", 'quoi="IBAN"', 'quoi="Numéro de facture"', "phraseDuCheque"],
    ailleurs: [
      { source: "src/app/factures/[jeton]/PastilleACopier.tsx", preuves: ['"Copier"'] },
      { source: "src/app/factures/acompte/[jeton]/page.tsx", preuves: ["Facture d’acompte", "Télécharger ma facture"] },
    ],
  },
  {
    id: "facture-reception-client",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Savoir si le client a ouvert ou reçu sa facture",
    motsCles: ["ouverte", "ouvert", "recue", "recu", "lu", "vu", "confirme", "reception", "client"],
    geste:
      "Sous « Factures en attente », chaque facture dit « Ouverte le », « Réception confirmée le » ou « Pas encore ouverte. ». " +
      "Le client confirme en touchant « J'ai bien reçu cette facture » sur sa page.",
    reserve: "Cette liste n'existe que si votre TVA est déclarée aux encaissements. Une vente de biens n'y est pas : sa TVA compte dès sa facture.",
    source: ATT,
    preuves: ["<CeQueLeClientEnAFait", 'if (regime === "debits" && factures.length === 0) return null;'],
    ailleurs: [
      { source: "src/lib/reception-facture.ts", preuves: ['"Réception confirmée le "', '"Ouverte le "', '"Pas encore ouverte."'] },
      { source: "src/app/factures/[jeton]/AccuseDeReception.tsx", preuves: ["J&apos;ai bien reçu cette facture"] },
    ],
  },
  // --- Terminés ---------------------------------------------------------------
  {
    id: "termines-creer-facture",
    ecran: "Terminés",
    ou: "« Terminés », dans la barre du bas",
    intitule: "Faire une facture sans devis, pour un dépannage",
    motsCles: ["facture", "sans", "devis", "depannage", "direct", "directement", "creer", "rapide"],
    geste:
      "Touchez « Créer une facture » en or, à droite. Remplissez le client, appuyez sur « Faire la facture », " +
      "puis « Remplir la facture » pour écrire les lignes.",
    source: LT,
    preuves: ['href="/chantiers/nouveau?facture=1"', "Créer une facture"],
    ailleurs: [
      { source: "src/app/chantiers/nouveau/FormulaireNouveauChantier.tsx", preuves: ['"Faire la facture"'] },
      { source: F, preuves: ['"Remplir la facture"'] },
    ],
  },
  {
    id: "termines-quand-apparait",
    ecran: "Terminés",
    ou: "« Terminés », dans la barre du bas",
    intitule: "Savoir quand un chantier arrive dans Terminés",
    motsCles: ["apparait", "pas", "manque", "absent", "quand", "arrive", "termine", "date", "intervention"],
    geste:
      "Un chantier apparaît dans « Terminés » le lendemain de son dernier jour. " +
      "Il y entre plus tôt si vous le dites réalisé, si vous ouvrez sa facture son dernier jour, ou quand sa facture part.",
    source: LT,
    preuves: ["Vos chantiers apparaîtront ici une fois leur dernier jour passé."],
    lieu: true,
  },
  {
    id: "termines-montant",
    ecran: "Terminés",
    ou: "« Terminés », dans la barre du bas",
    intitule: "Voir le montant facturé d'un chantier",
    motsCles: ["montant", "combien", "facture", "prix", "total", "somme", "facturee"],
    geste: "Chaque chantier facturé porte son montant à droite de sa ligne. « À facturer » en vert attend encore sa facture.",
    source: LT,
    preuves: ["formatEuros(ligne.montant)", 'data-atlas="capsule-a-facturer"'],
    lieu: true,
  },
  // --- Retours d'intervention ---------------------------------------------------
  {
    id: "retours-lire",
    ecran: "Retours d'intervention",
    ou: "« Terminés » dans la barre du bas, puis « Retours d'intervention »",
    intitule: "Lire un retour : ce qui a été fait, les photos, ce qui est à signaler",
    motsCles: ["retour", "lire", "ouvrir", "photos", "fait", "signaler", "salarie", "detail", "tache"],
    geste:
      "Touchez la carte du jour : « Ce qui a été fait », les photos et « À signaler » s'ouvrent. Touchez une photo pour la voir en grand, « Replier » pour refermer.",
    reserve:
      "Le point doré marque un retour pas encore lu, il s'éteint à l'ouverture. Réservé à l'abonnement Entreprise.",
    source: RET,
    preuves: ["Ce qui a été fait", "À signaler", "Replier", 'aria-label="Voir la photo en grand"', 'data-atlas="retour-non-lu"'],
    ailleurs: [{ source: "src/lib/abonnements.ts", preuves: ['titre: "Les retours sont dans', 'case "retours":'] }],
  },
  {
    id: "retours-chercher",
    ecran: "Retours d'intervention",
    ou: "« Terminés » dans la barre du bas, puis « Retours d'intervention »",
    intitule: "Chercher les retours d'un client",
    motsCles: ["chercher", "rechercher", "trouver", "client", "nom", "filtrer", "retour"],
    geste: "Tapez son nom dans « Un nom de client ».",
    source: RET,
    preuves: ['placeholder="Un nom de client"'],
  },
  {
    id: "retours-date",
    ecran: "Retours d'intervention",
    ou: "« Terminés » dans la barre du bas, puis « Retours d'intervention »",
    intitule: "Voir les retours d'un autre mois, ou d'un seul jour",
    motsCles: ["jour", "mois", "annee", "date", "periode", "filtrer", "ancien", "retour"],
    geste:
      "En haut, les chevrons passent au mois d'avant ou d'après. Touchez le mois pour choisir un jour ; « Tout le mois » y revient.",
    source: RET,
    preuves: ["<FiltreDeDate"],
    ailleurs: [{ source: "src/components/atlas/FiltreDeDate.tsx", preuves: ['aria-label="Choisir un jour"', 'aria-label={sens === "passe" ? "Mois précédent" : "Mois suivant"}', "Tout le mois"] }],
  },
  // --- Ma TVA -------------------------------------------------------------------
  {
    id: "tva-periode",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Voir la TVA d'un autre mois, trimestre ou année",
    motsCles: ["mois", "trimestre", "annee", "periode", "precedent", "ancien", "calendrier", "changer"],
    geste:
      "Touchez un mois sur la frise sous le titre. Pour une autre année, touchez l'année à gauche, les chevrons, puis la période. " +
      "« Revenir à la période en cours » ramène au présent.",
    source: "src/app/termines/tva/FrisePeriodes.tsx",
    preuves: ["/termines/tva?annee=", "<CalendrierPeriodes"],
    ailleurs: [
      {
        source: "src/app/termines/tva/CalendrierPeriodes.tsx",
        preuves: ['"Choisir une période"', 'aria-label="Année précédente"', "Revenir à la période en cours"],
      },
    ],
  },
  {
    id: "tva-rythme",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Passer la déclaration de TVA de mensuelle à trimestrielle",
    motsCles: ["mensuelle", "trimestrielle", "rythme", "frequence", "trimestre", "mensuel", "trimestriel", "declaration"],
    geste: "Sous la frise des mois, touchez le mot souligné après « Déclaration », puis l'autre rythme.",
    reserve: "Seul le patron peut le changer, les autres le lisent.",
    source: "src/app/termines/tva/RythmeTva.tsx",
    preuves: ['mensuelle: "mensuelle"', 'trimestrielle: "trimestrielle"', 'data-atlas="rythme-actuel"', "Déclaration"],
    ailleurs: [{ source: TVA, preuves: ["modifiable={patron}", "estProprietaire(ctx)"] }],
  },
  {
    id: "tva-copier",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Copier le montant de TVA à payer",
    motsCles: ["copier", "coller", "montant", "chiffre", "recopier", "payer", "impots"],
    geste: "Touchez la ligne « TVA à payer » : le montant est copié et « copié » s'affiche. Pareil pour la collectée et la déductible.",
    source: TVA,
    preuves: ['"TVA à payer"', "TVA collectée", "TVA déductible"],
    ailleurs: [{ source: "src/app/termines/tva/LigneMontant.tsx", preuves: ["aria-label={`Copier ", '"copié"'] }],
  },
  {
    id: "tva-credit",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Comprendre « Crédit de TVA »",
    motsCles: ["credit", "negatif", "rembourse", "rien", "moins", "deductible"],
    geste:
      "Quand la TVA déductible dépasse la collectée, la ligne « TVA à payer » devient « Crédit de TVA » : il n'y a rien à payer sur cette période.",
    source: TVA,
    preuves: ['"Crédit de TVA"', "Math.abs(reste)"],
  },
  {
    id: "tva-scanner-ticket",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Scanner un ticket de caisse pour la TVA déductible",
    motsCles: ["scanner", "ticket", "photo", "caisse", "achat", "facture", "fournisseur", "deductible", "carburant"],
    geste:
      "Sous « TVA à payer », appuyez sur « Scanner un ticket », puis « Scan automatique » : tenez le téléphone au dessus du ticket, il le prend seul. " +
      "Ou « Photo ou fichier », pour une photo déjà prise ou une facture reçue en PDF. " +
      "Le ticket gardé s'affiche : « Continuer », ou « Reprendre les coins » pour n'en garder que le ticket. Vérifiez les montants lus, touchez sous « Payé par » comment vous l'avez payé, ou « Pas encore payé », puis « Ajouter aux achats ».",
    reserve: "Gardez le papier, la photo ne le remplace pas. Un ticket d'une autre période y part, et l'écran le dit avant.",
    source: ACH,
    preuves: ['"Scanner un ticket"', "priseDuTicket.ouvrir"],
    ailleurs: [
      { source: PRISE, preuves: ["Scan automatique", "Photo ou fichier", "Le ticket gardé", "Reprendre les coins", "accept={ACCEPT_PHOTOS_OU_PDF}"] },
      { source: FEUILLE, preuves: ['"Ajouter aux achats"', "<PayePar", "Gardez le papier, la photo ne le remplace pas."] },
      { source: PAYE_PAR, preuves: ["Payé par", "Pas encore payé"] },
    ],
  },
  {
    id: "tva-achat-main",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Ajouter un achat à la main pour la TVA déductible",
    motsCles: ["achat", "main", "ecrire", "ajouter", "saisir", "depense", "deductible", "fournisseur"],
    geste:
      "Appuyez sur « Écrire à la main », remplissez Où, Date, Total payé et Taux : la TVA se calcule. Touchez sous « Payé par » comment vous l'avez payé, ou « Pas encore payé » : sans banque reliée, c'est ce que le dossier de votre comptable en écrit. Puis « Ajouter aux achats ».",
    reserve: "Si le ticket affiche une autre TVA, écrivez la sienne : c'est elle qui compte.",
    source: ACH,
    preuves: ["Écrire à la main"],
    ailleurs: [
      { source: FEUILLE, preuves: ['libelle="Où"', '"Total payé"', "<PayePar", 'libelle="Taux"', '"Ajouter aux achats"'] },
      { source: PAYE_PAR, preuves: ["Payé par", "MOYENS_PROPOSES.map", "Pas encore payé"] },
    ],
  },
  {
    id: "tva-detail",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Voir les factures et les achats comptés dans la TVA",
    motsCles: ["detail", "liste", "achats", "factures", "comptees", "sont", "trouver", "justificatif"],
    geste: "Descendez dans « Ma TVA à déclarer » : « Vos factures » sous TVA collectée, « Vos achats » sous TVA déductible.",
    reserve: "Ce relevé ne vaut pas déclaration : elle reste à faire par votre outil comptable.",
    source: TVA,
    preuves: ["Vos factures", "Vos achats", "Ce relevé est préparé par Cause à partir de vos"],
    lieu: true,
  },
  {
    id: "facture-payee",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Noter qu'une facture envoyée est payée, voir celles qui ne le sont pas",
    motsCles: ["paye", "payee", "payees", "paiement", "encaisse", "encaisser", "regle", "reglement", "attente", "impaye", "impayees"],
    geste: "Sous « Factures en attente », appuyez sur « J'ai reçu le paiement », ou « J'ai reçu une partie » pour un acompte.",
    reserve:
      "Une facture payée quitte cette liste et entre au relevé de TVA. La liste n'existe que si votre TVA est déclarée aux encaissements. Une vente de biens n'y est pas : sa TVA compte dès sa facture.",
    source: ATT,
    preuves: ["Factures en attente", "J'ai reçu le paiement", "J&apos;ai reçu une partie", 'if (regime === "debits" && factures.length === 0) return null;'],
    ailleurs: [{ source: "src/app/termines/page.tsx", preuves: ["Ma TVA à déclarer"] }],
    lieu: true,
  },
  {
    id: "tva-paiement-partiel",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Noter un acompte reçu sur une facture déjà envoyée",
    motsCles: ["partie", "partiel", "acompte", "morceau", "fois", "plusieurs", "reglement", "recu", "paye", "noter"],
    geste:
      "Sous la facture, appuyez sur « J'ai reçu une partie », choisissez la date, tapez le montant, puis « Enregistrer ce règlement ».",
    reserve: "Seule la part reçue entre au relevé.",
    source: ATT,
    preuves: ["J&apos;ai reçu une partie", "Enregistrer ce règlement", "Seule la part reçue entre au relevé.", 'aria-label="Montant reçu, en euros"'],
  },
  {
    id: "tva-retirer-paiement",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Retirer un paiement noté par erreur",
    motsCles: ["retirer", "annuler", "supprimer", "enlever", "effacer", "erreur", "paiement", "acompte"],
    geste: "Sous la facture, appuyez sur la croix au bout de la ligne « Acompte payé le ».",
    reserve: "Une facture entièrement payée quitte cette liste.",
    source: ATT,
    preuves: ['"Acompte payé le "', "aria-label={`Retirer le règlement de", "×"],
  },
  {
    id: "tva-toutes-en-attente",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Voir toutes les factures pas encore payées",
    motsCles: ["toutes", "impayees", "impaye", "attente", "liste", "voir", "plus", "doivent", "doit", "suivre"],
    geste: "Sous les trois premières factures en attente, appuyez sur « Voir toutes les factures en attente ».",
    reserve: "La liste n'existe que si votre TVA est déclarée aux encaissements. Une vente de biens n'y est pas : sa TVA compte dès sa facture.",
    source: ATT,
    preuves: ["Voir toutes les factures en attente", "const QUELQUES = 3;"],
  },
  {
    id: "tva-ancien-iban",
    ecran: "Ma TVA",
    ou: OU_TVA,
    intitule: "Prévenir un client que votre IBAN a changé",
    motsCles: ["iban", "rib", "banque", "compte", "change", "nouveau", "ancien", "prevenir"],
    geste:
      "Sous la facture marquée « Ancien IBAN », appuyez sur « Prévenir », relisez le message, puis « Par SMS », « Par WhatsApp » ou « Par e-mail ».",
    reserve: "La marque n'apparaît que sur une facture partie avec l'ancien IBAN.",
    source: ATT,
    preuves: ["<MarqueAncienIban"],
    ailleurs: [
      {
        source: "src/components/atlas/AlerteAncienIban.tsx",
        preuves: ["Ancien IBAN", "Prévenir", "Par SMS", "Par WhatsApp", "Par e-mail", "Aucune coordonnée pour ce client"],
      },
    ],
  },
  {
    id: "avoir",
    ecran: "Facture",
    ou: "« Terminés » dans la barre du bas, puis la ligne du chantier",
    intitule: "Faire un avoir, retrouver ses avoirs, annuler une facture envoyée",
    // « annuler » et « supprimer » : c'est ce qu'il tape devant une facture
    // fausse, et la seule réponse juste est l'avoir (sa capture du
    // 28 septembre 2026, où l'on proposait d'annuler une suppression).
    motsCles: ["avoir", "avoirs", "rembourser", "remboursement", "rembourse", "annuler", "annulation", "supprimer", "trompe", "erreur", "fausse", "corriger"],
    geste:
      "Touchez « Terminés », la ligne du chantier facturé, puis « Je fais un avoir ». Touchez « Toute la facture » ou « Une ligne », " +
      "écrivez le montant, choisissez « Geste commercial » ou « Un autre motif », puis « Faire l'avoir ». " +
      "Sur l'écran suivant, « Lui envoyer par SMS », « Par e-mail » ou « Par WhatsApp » le transmet au client.",
    reserve:
      "Une facture envoyée ne se supprime pas : c'est l'avoir qui la corrige ou l'annule. " +
      "Vos avoirs se retrouvent sous la facture, et dans l'onglet « Avoirs » de la fiche du client.",
    source: "src/app/termines/ListeTermines.tsx",
    preuves: ["Je fais un avoir"],
    ailleurs: [
      { source: "src/app/clients/[id]/page.tsx", preuves: ['libelle: "Avoirs"'] },
      { source: "src/app/chantiers/[id]/facture/avoir/[avoirId]/page.tsx", preuves: ["<TransmettreLaFacture"] },
      { source: "src/app/chantiers/[id]/facture/avoir/AvoirClient.tsx", preuves: ['titre="Toute la facture"', 'titre="Une ligne"', "Faire l'avoir"] },
      { source: "src/app/chantiers/[id]/facture/avoir/ChoixDuMotif.tsx", preuves: ['titre="Geste commercial"', 'titre="Un autre motif"'] },
      { source: "src/app/chantiers/[id]/facture/TransmettreLaFacture.tsx", preuves: ['lui: "Lui envoyer par SMS"', 'court: "Par e-mail"', 'court: "Par WhatsApp"'] },
    ],
    lieu: true,
  },
  // **L'écran « Il vous a payé » n'avait aucune fiche** (15 décembre 2026) :
  // « facture-payee » passe par Ma TVA, et le bouton plein de la facture
  // envoyée, celui qu'il touche le plus, n'était dit nulle part.
  {
    id: "facture-il-m-a-paye",
    ecran: "Il vous a payé",
    ou: "la facture envoyée, depuis « Terminés »",
    intitule: "Noter le paiement depuis la facture : chèque, virement, espèces, carte",
    motsCles: ["regle", "reglement", "encaisse", "encaisser", "cheque", "virement", "especes", "carte", "montant", "date"],
    geste:
      "Ouvrez la facture, touchez « Il m’a payé ». Choisissez « Comment », la date sous « Le », le montant sous " +
      "« Combien » ou « Tout le reste », puis « C'est noté ».",
    reserve: "Pour un chèque, le « N° de chèque » est facultatif. Une facture déjà soldée ne s'ouvre plus ici.",
    source: "src/app/chantiers/[id]/facture/paiement/PaiementClient.tsx",
    preuves: ['aria-labelledby="paiement-comment"', "N° de chèque", "Combien", "Tout le reste, {enEuros(reste)}", "C&apos;est noté"],
    ailleurs: [
      { source: "src/app/chantiers/[id]/facture/SuiteDeLaFacture.tsx", preuves: ["Il m’a payé"] },
      { source: "src/app/chantiers/[id]/facture/paiement/page.tsx", preuves: ['titre="Il vous a payé"', 'f.etat === "soldee"'] },
    ],
  },
  {
    id: "il-ne-paiera-pas",
    ecran: "Terminés",
    ou: "« Terminés » dans la barre du bas, puis la ligne du chantier",
    intitule: "Ranger une facture que le client ne paiera pas",
    motsCles: ["paiera", "paie", "impaye", "impayee", "impayees", "payee", "payees", "mauvais", "payeur", "ranger"],
    geste:
      "Touchez « Terminés », la ligne du chantier, puis « Il ne me paiera pas ». La facture se range dans « Non payées », " +
      "et Cause ne vous la rappelle plus. S'il paie un jour, ouvrez-la et touchez « J'ai reçu le paiement ».",
    source: "src/app/termines/ListeTermines.tsx",
    preuves: ["Il ne me paiera pas", 'href="/termines/non-payees"'],
    ailleurs: [
      { source: "src/app/chantiers/[id]/facture/SuiteDeLaFacture.tsx", preuves: ["J&apos;ai reçu le paiement"] },
      { source: "src/app/chantiers/[id]/facture/non-payee/page.tsx", preuves: ['titre="Il ne vous paiera pas"'] },
      { source: "src/app/termines/non-payees/page.tsx", preuves: ['titre="Non payées"', "Reste à recevoir"] },
    ],
    lieu: true,
  },
  {
    id: "mise-en-demeure",
    ecran: "Facture",
    ou: "« Terminés », puis « Non payées », puis la facture",
    intitule: "Envoyer une mise en demeure",
    motsCles: ["mise", "demeure", "recommande", "lettre", "reclamer", "tribunal", "relance"],
    geste:
      "Dans « Terminés », ouvrez « Non payées », puis la facture, puis « Mise en demeure ». " +
      "Relisez la lettre, touchez « Télécharger la lettre » et envoyez-la en recommandé avec accusé de réception.",
    // La règle de `quandLaMiseEnDemeure` (2 novembre 2026) : sans cette ligne,
    // la fiche promettrait un bouton que l'écran éteint jusqu'au lendemain.
    reserve: "La lettre attend le lendemain de l'échéance : avant, la facture n'est pas impayée.",
    source: "src/app/chantiers/[id]/facture/SuiteDeLaFacture.tsx",
    preuves: ["Mise en demeure"],
    ailleurs: [{ source: "src/app/chantiers/[id]/facture/mise-en-demeure/page.tsx", preuves: ["Télécharger la lettre"] }],
  },
  {
    id: "termines-retours",
    ecran: "Retours d'intervention",
    ou: "« Terminés » dans la barre du bas, puis « Retours d'intervention »",
    intitule: "Lire les retours d'intervention de l'équipe",
    motsCles: ["retours", "retour", "intervention", "interventions", "equipe", "salarie", "compte", "rendu", "sont", "trouver"],
    geste: "Touchez « Terminés » dans la barre du bas, puis « Retours d'intervention ».",
    source: "src/app/termines/ListeTermines.tsx",
    preuves: ['href="/termines/retours"', "Retours d&apos;intervention"],
    lieu: true,
  },
  {
    id: "facture-echeance",
    ecran: "Facture",
    ou: "l'écran de la facture, tant qu'elle est brouillon",
    intitule: "Changer la date d'échéance d'une facture",
    motsCles: ["echeance", "date", "regler", "delai", "paiement", "avant", "changer"],
    geste: "Appuyez sur la pastille « À régler avant le », sous le numéro, et choisissez une autre date.",
    reserve: "Une facture arrêtée fige son échéance : elle ne se corrige plus.",
    source: "src/app/chantiers/[id]/facture/FactureClient.tsx",
    preuves: ["À régler avant le"],
  },
  {
    id: "facture-pdf",
    ecran: "Facture",
    ou: "l'écran de la facture",
    intitule: "Voir la facture en PDF",
    motsCles: ["pdf", "facture", "voir", "apercu", "imprimer"],
    geste: "Sous le Total TTC, appuyez sur « Voir le PDF ».",
    source: "src/app/chantiers/[id]/facture/FactureClient.tsx",
    preuves: ['libelle="Voir le PDF"'],
  },
  // --- Terminés et TVA ------------------------------------------------------
  {
    id: "termines-facturer",
    ecran: "Terminés",
    ou: "« Terminés », dans la barre du bas",
    intitule: "Retrouver les chantiers finis qui ne sont pas encore facturés",
    motsCles: ["termine", "termines", "fini", "facturer", "reste", "oublie", "liste", "factures", "attente"],
    // **L'onglet « À facturer » est parti le 13 septembre 2026** : c'est l'œil,
    // à côté du compte, qui filtre. La fiche l'enseignait encore.
    geste:
      "Touchez « Terminés » dans la barre du bas, puis l'œil à côté de « à facturer » : " +
      "il ne reste que ceux qui attendent. « À facturer » sur une ligne ouvre sa facture.",
    source: "src/app/termines/ListeTermines.tsx",
    preuves: ['data-atlas="oeil-a-facturer"', "À facturer"],
    lieu: true,
  },
  {
    id: "tva",
    ecran: "Ma TVA",
    ou: "« Terminés », dans la barre du bas",
    intitule: "Savoir combien de TVA déclarer",
    motsCles: ["tva", "declarer", "declaration", "collectee", "deductible", "impot", "etat", "periode", "voir", "vois", "combien"],
    geste: "Depuis « Terminés », appuyez sur « Ma TVA à déclarer ».",
    source: "src/app/termines/tva/page.tsx",
    // **Les mots entiers depuis le 12 septembre 2026** : l'écran écrit « TVA
    // collectée » et « TVA déductible », plus « Collectée » seul. La fiche les
    // suit — un mode d'emploi qui enseigne un mot disparu envoie chercher un
    // bouton qui n'existe plus.
    preuves: ["Ma TVA", "TVA collectée", "TVA déductible"],
  },
];
