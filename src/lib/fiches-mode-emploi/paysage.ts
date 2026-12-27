/**
 * Mode d'emploi : Paysage (arrosage, fiche de chantier, diagnostic, fiches de sécurité), les clients et le catalogue.
 *
 * Chaque fiche se prouve contre le code (`scripts/test-mode-emploi.ts`) : la
 * règle, la recherche et le pourquoi vivent dans `src/lib/mode-emploi.ts`.
 */
import type { FicheModeEmploi } from "../mode-emploi";

const ARROSAGE = "src/app/paysage/arrosage/ArrosageClient.tsx";
/** L'écran du plan une fois le croquis lu (18 octobre 2026) : le piquage, la nourrice, les réseaux, les pièces, la liste. */
const PLAN = "src/app/paysage/arrosage/LePlanDuJardin.tsx";
const DIAG = "src/app/paysage/diagnostic/[id]/page.tsx";
const SECU = "src/app/paysage/fiches-securite/ListeDesFiches.tsx";
const FICHE = "src/app/paysage/fiche/[id]/FicheChantierClient.tsx";
const COMPOSER = "src/app/paysage/fiche/composer/ComposerMaFiche.tsx";
const DOSSIER = "src/app/clients/[id]/page.tsx";
const MOTS = "src/app/catalogue/CatalogueClient.tsx";
const FILTRE = "src/components/atlas/FiltreDeDate.tsx";
const TIROIR = "src/components/atlas/TiroirDesRetires.tsx";
const CHAMP = "src/components/atlas/ChampRecherche.tsx";

export const FICHES_PAYSAGE: FicheModeEmploi[] = [
  // --- Paysage : l'écran ----------------------------------------------------
  {
    id: "paysage-terrasse-bois",
    ecran: "Outils",
    ou: "« Outils » dans la barre du bas",
    intitule: "Calculer une terrasse bois",
    motsCles: ["terrasse", "bois", "lambourdes", "plots", "visserie", "lames", "deck"],
    geste: "« Outils » dit sous sa liste que la terrasse bois arrive bientôt : l'outil n'est pas encore disponible.",
    source: "src/app/paysage/page.tsx",
    preuves: ["La terrasse bois arrive bientôt."],
    lieu: true,
  },
  // --- Plan d'arrosage ------------------------------------------------------
  {
    id: "paysage-arrosage",
    ecran: "Plan d'arrosage",
    ou: "« Outils » dans la barre du bas, puis Plan d'arrosage automatique",
    intitule: "Faire un plan d'arrosage automatique",
    motsCles: ["arrosage", "plan", "reseau", "arroseur", "turbine", "tuyere", "croquis", "piquage", "nourrice", "automatique"],
    geste:
      "Choisissez l'endroit dans « Le piquage se fait… », puis touchez « Ajouter la photo du croquis » " +
      "et prenez ou choisissez la photo : le plan sort tout seul.",
    reserve:
      "Le croquis doit porter les métrés, l'endroit définitif de la nourrice et l'endroit du piquage. " +
      "Sans les trois, aucun plan n'est proposé.",
    source: ARROSAGE,
    preuves: [
      "Le piquage se fait…",
      "Juste après le compteur d’eau",
      "Robinet de jardin",
      "Ajouter la photo du croquis",
      "Votre croquis doit impérativement contenir les métrés",
    ],
  },
  {
    id: "arrosage-mesure-robinet",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique",
    intitule: "Entrer la pression ou le débit quand on se branche sur un robinet de jardin",
    motsCles: ["pression", "debit", "bar", "seau", "robinet", "manometre", "kit", "statique", "dynamique", "mesure"],
    geste:
      "Dans « Le piquage se fait… », choisissez « Robinet de jardin », puis remplissez « Bar statique » " +
      "et « Bar dynamique » relevés au kit buse 5, ou le temps de remplissage d'un seau de 10 L.",
    reserve:
      "Ces cases n'apparaissent qu'au robinet de jardin : juste après le compteur, rien n'est à mesurer. " +
      "Sans seau ni pression dynamique, le plan est refusé, et le seau seul est trop approximatif : prenez le kit.",
    source: ARROSAGE,
    preuves: [
      "Robinet de jardin",
      "Kit débit / pression, buse 5",
      "Bar statique",
      "Bar dynamique",
      "Mesure au seau",
      "Un seau de 10 L rempli en",
      "<Unite>secondes</Unite>",
      "Trop approximatif pour calculer un arrosage : prenez le kit.",
      'piquage !== "compteur"',
    ],
    ailleurs: [{ source: "src/lib/arrosage/mesure-debit.ts", preuves: ["Aucune mesure : chronométrez un seau de "] }],
  },
  {
    id: "arrosage-croquis-refuse",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique",
    intitule: "Le croquis est refusé, il manque quelque chose",
    motsCles: ["refuse", "refus", "manque", "croquis", "photo", "reprendre", "incomplet", "nourrice", "metres"],
    geste:
      "L'écran coche ce qu'il a lu parmi « Les métrés », « Le piquage » et « La nourrice », et marque en rouge ce qui manque. " +
      "Complétez le croquis, puis touchez « Reprendre la photo ».",
    source: ARROSAGE,
    preuves: ['quoi="Les métrés"', 'quoi="Le piquage"', 'quoi="La nourrice"', "Reprendre la photo"],
  },
  {
    id: "arrosage-croquis-non-lu",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique",
    intitule: "Le croquis ne sera pas lu, message rouge avant la photo",
    motsCles: ["lu", "lecture", "ia", "marche", "croquis", "cle", "erreur", "rouge"],
    geste:
      "Le message rouge qui finit par « Le croquis ne sera pas lu. » dit pourquoi l'IA ne peut pas lire l'image sur ce serveur. " +
      "Tant qu'il est là, photographier ne donnera aucun plan.",
    source: ARROSAGE,
    preuves: ["Le croquis ne sera pas lu.", "!iaPrete && motifIA"],
  },
  {
    id: "arrosage-reseaux",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique, à « Les réseaux »",
    intitule: "Lire les réseaux : quelle zone, quel arroseur, quelle buse",
    motsCles: ["reseau", "reseaux", "vanne", "vannes", "buse", "arroseurs", "portee", "debit", "zone"],
    geste:
      "À « Les réseaux », un plan par réseau, les autres en pâle : la zone arrosée, le matériel et sa buse avec sa portée, " +
      "« bridée à » quand la vis la réduit, et les mètres de tuyau. Plus bas, à « Les pièces des réseaux », chaque pièce à sa place sur le plan.",
    source: PLAN,
    preuves: ["Réseau {i + 1}", 'data-atlas="carte-reseau"'],
    // La ligne du matériel s'écrit dans une règle pure depuis le 21 novembre
    // 2026 : l'écran et le PDF du plan enregistré la lisent au même endroit.
    ailleurs: [{ source: "src/lib/arrosage/lignes-du-reseau.ts", preuves: ['${m.bridee ? "bridée à" : "portée"} ${virgule(m.portee)} m'] }],
    lieu: true,
  },
  {
    id: "arrosage-reserves",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique, sous la liste des pièces",
    intitule: "Savoir ce que le plan n'a pas pu calculer",
    motsCles: ["reserve", "reserves", "avertissement", "calcule", "suppose", "attention", "point", "rouge"],
    geste: "Lisez les lignes marquées d'un point rouge sous la liste des pièces : c'est ce que le calcul n'a pas pu compter ou a dû supposer.",
    source: PLAN,
    preuves: ['data-atlas="reserves"', "backgroundColor: colors.alert"],
    lieu: true,
  },
  {
    id: "arrosage-legende",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique, sous le dessin",
    intitule: "Comprendre les symboles du plan",
    motsCles: ["legende", "symbole", "rond", "carre", "losange", "plein", "creux", "coude", "te", "antenne"],
    geste:
      "La légende est sous le dessin : rond, une turbine ; carré, une tuyère ; plein, un té taraudé ; " +
      "creux, un coude taraudé en fin de ligne ; losange, un té égal ; trait fin, l'antenne Ø16 ; le trait large, la tranchée.",
    source: "src/app/paysage/arrosage/PlanDessine.tsx",
    preuves: [
      "</b> : une turbine",
      "</b> : une tuyère",
      "la ligne continue, té taraudé",
      "la ligne s’arrête là, coude taraudé",
      "la ligne se sépare, té égal 25×25×25",
      "l’antenne Ø16 rigide, 2 m au plus",
      "la tranchée",
    ],
    lieu: true,
  },
  {
    id: "arrosage-diametre-tuyau",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique, sous le piquage",
    intitule: "Savoir quand passer du tuyau Ø25 au Ø32",
    motsCles: ["diametre", "tuyau", "25", "32", "pehd", "longueur", "metres", "seuil"],
    geste: "Sous les pièces du piquage, une ligne dit jusqu'à combien de mètres le Ø25 tient, et le Ø32 au-delà.",
    reserve: "Quand même le Ø32 perd trop de pression, elle le dit en rouge.",
    source: PLAN,
    preuves: ["Ø32 au-delà.", "même le Ø32 est trop juste.", 'data-atlas="seuil-tuyau"'],
  },
  {
    id: "arrosage-liste-pieces",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique, à « La liste »",
    intitule: "Trouver la liste des pièces à commander",
    motsCles: ["pieces", "liste", "commande", "commander", "fournisseur", "materiel", "raccords", "quantites", "nomenclature"],
    geste:
      "À « La liste » : ce qui va du compteur à la nourrice, la nourrice, puis chaque réseau. " +
      "« Modifier ma liste » retire ou ajoute une ligne ; « Envoyer la liste au fournisseur » écrit le message, tout additionné, sans prix.",
    reserve: "« à mesurer » : la longueur ne se lit pas sur le croquis, relevez-la sur place.",
    source: PLAN,
    preuves: ["La liste", "Modifier ma liste", "Envoyer la liste au fournisseur"],
    ailleurs: [
      { source: "src/lib/arrosage/postes.ts", preuves: ['"Du compteur à la nourrice"', '"à mesurer"'] },
      { source: "src/app/paysage/arrosage/FeuillePiece.tsx", preuves: ["Tout est additionné, sans prix."] },
    ],
    lieu: true,
  },
  {
    id: "arrosage-modifier-plan",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique, tout en bas sous la liste des pièces",
    intitule: "Demander une modification du plan : marque, matériel, buse",
    motsCles: ["modifier", "changer", "marque", "materiel", "buse", "discuter", "demander", "corriger", "modification"],
    geste:
      "Sous « Demander une modification », écrivez ce que vous voulez changer dans « Écrire à Cause… », " +
      "par exemple une marque, un matériel ou une buse, puis touchez le bouton rond d'envoi : le plan se refait.",
    reserve:
      "La discussion n'existe qu'avec un plan à l'écran. Pour changer un métré ou l'endroit de la nourrice, " +
      "corrigez le croquis et reprenez la photo.",
    source: "src/app/paysage/arrosage/DiscuterLePlan.tsx",
    preuves: [
      "Demander une modification",
      'placeholder="Écrire à Cause…"',
      'aria-label="Envoyer la demande"',
      "Pour changer un métré ou l’endroit de la nourrice, corrigez le croquis et",
    ],
    ailleurs: [
      { source: "src/lib/arrosage/consignes.ts", preuves: ['quoi: "marque"'] },
      { source: ARROSAGE, preuves: ["<DiscuterLePlan"] },
    ],
  },
  // --- Plan d'arrosage : ses dossiers (planche du 21 novembre 2026) ----------
  {
    id: "arrosage-enregistrer-dossier",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique, sous les réserves du plan",
    intitule: "Enregistrer un plan d'arrosage dans un dossier",
    motsCles: ["enregistrer", "sauvegarder", "garder", "dossier", "conserver", "ranger", "classer"],
    geste:
      "Sous le plan, touchez « Enregistrer dans un dossier ». Choisissez un dossier, ou « Nouveau dossier » : " +
      "donnez-lui un « Nom du dossier », et son client si vous voulez. Puis « Enregistrer ».",
    reserve:
      "Chaque enregistrement ajoute une version au dossier, sans effacer la précédente. " +
      "Un plan inchangé ne s'enregistre pas deux fois : Cause dit dans quel dossier il est déjà.",
    source: "src/app/paysage/arrosage/EnregistrerDansUnDossier.tsx",
    preuves: [
      "Enregistrer dans un dossier",
      'titre="Dans quel dossier ?"',
      'nom="Nouveau dossier"',
      "Nom du dossier",
      "Ce plan est déjà enregistré tel quel dans {etat.dossier}.",
    ],
    ailleurs: [{ source: ARROSAGE, preuves: ["<EnregistrerDansUnDossier"] }],
  },
  {
    id: "arrosage-mes-dossiers",
    ecran: "Mes dossiers",
    ou: "« Outils », Plan d'arrosage automatique, puis « Mes dossiers »",
    intitule: "Retrouver un plan d'arrosage déjà enregistré",
    motsCles: ["dossier", "dossiers", "retrouver", "ancien", "enregistre", "versions", "historique", "plans"],
    geste:
      "Touchez « Mes dossiers », sous « J’ai déjà un devis fournisseur », puis le dossier : ses versions y sont, " +
      "la dernière en tête. Touchez-en une pour la revoir telle qu'elle a été rendue ce jour-là.",
    reserve: "« Nouveau dossier » en crée un vide, à remplir depuis le plan.",
    source: ARROSAGE,
    preuves: ['href="/paysage/dossiers-arrosage"', 'data-atlas="mes-dossiers"', "Mes dossiers"],
    ailleurs: [
      { source: "src/app/paysage/dossiers-arrosage/MesDossiers.tsx", preuves: ["Nouveau dossier", "Aucun dossier encore."] },
      { source: "src/app/paysage/dossiers-arrosage/PlanRevu.tsx", preuves: ["Tel que rendu ce jour-là."] },
      { source: "src/server/repositories/dossiers-arrosage.ts", preuves: [".orderBy(desc(plansArrosage.version))"] },
    ],
  },
  {
    id: "arrosage-plan-enregistre",
    ecran: "Mes dossiers",
    ou: "« Outils », Plan d'arrosage automatique, « Mes dossiers », puis le dossier et sa version",
    intitule: "Télécharger le PDF d'un plan d'arrosage, revoir sa saisie, ou le reprendre",
    motsCles: ["pdf", "telecharger", "imprimer", "saisie", "reprendre", "revoir", "version", "enregistre"],
    geste:
      "Ouvrez la version dans son dossier : « Télécharger le PDF » enregistre le plan, « Voir la saisie » montre ce que " +
      "vous aviez saisi, et « Reprendre dans l’outil » le rouvre dans le plan d'arrosage pour le refaire.",
    reserve: "Le PDF ne se tire que d'un plan enregistré dans un dossier, pas de l'écran du plan en cours.",
    source: "src/app/paysage/dossiers-arrosage/PlanRevu.tsx",
    preuves: ["Télécharger le PDF", "Voir la saisie", 'titre="Ce que vous avez saisi"', "Reprendre dans l’outil"],
  },
  {
    id: "arrosage-dossier-renommer-supprimer",
    ecran: "Mes dossiers",
    ou: "« Outils », Plan d'arrosage automatique, « Mes dossiers », puis le dossier",
    intitule: "Renommer ou supprimer un dossier d'arrosage",
    motsCles: ["renommer", "supprimer", "effacer", "dossier", "nom", "changer", "jeter"],
    geste: "Ouvrez le dossier : « Renommer », puis « Garder ce nom ». Ou « Supprimer le dossier », puis « Supprimer ».",
    reserve: "Le calcul, sans rien qui désigne votre client, reste gardé cinq ans : la trace de ce que Cause a rendu.",
    source: "src/app/paysage/dossiers-arrosage/DossierOuvert.tsx",
    preuves: ["Renommer", "Garder ce nom", "Supprimer le dossier", 'titre="Supprimer ce dossier ?"', "reste gardé 5 ans"],
  },
  // --- Plan d'arrosage : la nourrice et le robinet en 3D ---------------------
  {
    id: "arrosage-nourrice-3d",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique, à la nourrice",
    intitule: "Voir la nourrice en 3D, montée ou éclatée",
    motsCles: ["nourrice", "3d", "eclatee", "montee", "tourner", "vue", "dessus", "face", "biais", "collecteur"],
    geste:
      "Touchez la nourrice en 3D pour l'éclater, une seconde fois pour la remonter, ou choisissez « Montée » ou « Éclatée ». " +
      "« De biais », « Dessus » et « De face » changent le point de vue ; avec deux nourrices, « Nourrice 1 » et « Nourrice 2 ».",
    reserve: "Sur un téléphone qui ne sait pas afficher la 3D, le dessin à plat la remplace.",
    source: "src/app/paysage/arrosage/Nourrice3D.tsx",
    preuves: [
      'aria-label="La nourrice en 3D. Un toucher l’éclate, un second la remonte."',
      '{oui ? "Éclatée" : "Montée"}',
      'nom: "De biais"',
      'nom: "Dessus"',
      'nom: "De face"',
      "Nourrice {k + 1}",
    ],
    ailleurs: [{ source: "src/app/paysage/arrosage/NourriceEclatee.tsx", preuves: ["<Nourrice3D", "repli={"] }],
  },
  {
    id: "arrosage-nourrice-pieces",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique, la liste numérotée sous la nourrice",
    intitule: "Changer, supprimer ou montrer une pièce de la nourrice",
    motsCles: ["piece", "nourrice", "numero", "changer", "supprimer", "remettre", "voir", "remplacer", "raccord"],
    geste:
      "Sous la nourrice, touchez la pièce par son numéro : « Changer » en propose une autre, « Supprimer » la retire, " +
      "« Voir » la montre dans la 3D. Une pièce retirée revient par « Remettre la pièce », une pièce changée par " +
      "« Revenir à la pièce proposée ».",
    reserve:
      "Pour une pièce en plusieurs exemplaires, choisissez d'abord combien. " +
      "Une pièce supprimée reste barrée dans la liste et grisée dans la 3D.",
    source: "src/app/paysage/arrosage/NourriceEclatee.tsx",
    preuves: ['data-atlas="piece-nourrice"', '"line-through"'],
    ailleurs: [
      { source: PLAN, preuves: ['libelle: "Voir"', '"Changer la pièce"', '"Remettre la pièce"', '"Revenir à la pièce proposée"', "Remettre les ${n0}"] },
      { source: "src/app/paysage/arrosage/FeuillePiece.tsx", preuves: ['mot(g.libelle.split(" ")[0])', 'data-atlas="combien"'] },
    ],
  },
  {
    id: "arrosage-robinet-3d",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique, au piquage, quand il se fait au robinet de jardin",
    intitule: "Voir le montage au robinet en 3D",
    motsCles: ["robinet", "3d", "pile", "montage", "programmateur", "nez", "eclatee", "montee", "vue"],
    geste:
      "Au piquage sur un robinet de jardin, touchez la pile en 3D pour l'éclater, une seconde fois pour la remonter, " +
      "ou choisissez « Montée » ou « Éclatée » ; « De face » et « De biais » changent le point de vue. " +
      "Les pièces se touchent dans la liste dessous.",
    reserve: "Sur un téléphone qui ne sait pas afficher la 3D, la pile en photos la remplace.",
    source: "src/app/paysage/arrosage/Robinet3D.tsx",
    preuves: [
      'aria-label="La pile du robinet en 3D. Un toucher l’éclate, un second la remonte."',
      '{oui ? "Éclatée" : "Montée"}',
      'nom: "De face"',
      'nom: "De biais"',
    ],
    ailleurs: [{ source: "src/app/paysage/arrosage/MontageAuRobinet.tsx", preuves: ["<Robinet3D"] }],
  },
  {
    id: "arrosage-second-regard",
    ecran: "Plan d'arrosage",
    ou: "« Outils », Plan d'arrosage automatique, à la nourrice, quand le plan compte deux regards",
    intitule: "Placer le second regard quand il y a deux nourrices",
    motsCles: ["regard", "regards", "second", "deux", "nourrices", "distance", "placer", "ailleurs", "cote"],
    geste:
      "Sous « Les deux regards », touchez « Côte à côte » ou « Ailleurs ». Ailleurs, touchez « Placer le second regard » " +
      "et glissez-le à sa place sur le jardin : la « Distance entre les deux regards » se remplit. Vous pouvez aussi la taper.",
    reserve:
      "Tant que le second regard n'est pas placé, une phrase rouge dit quels réseaux en partent et que le plan les trace " +
      "depuis le premier.",
    source: "src/app/paysage/arrosage/NourriceEclatee.tsx",
    preuves: [
      "Les deux regards",
      '"Côte à côte"',
      '"Ailleurs"',
      '"Placer le second regard"',
      "Glissez le second regard à sa place.",
      "Distance entre les deux regards",
      'data-atlas="reserve-second-regard"',
    ],
    ailleurs: [{ source: "src/lib/arrosage/regards.ts", preuves: ["partent du second regard : le plan les trace depuis le premier."] }],
  },
  // --- Diagnostic végétal ---------------------------------------------------
  {
    id: "diagnostic-details",
    ecran: "Diagnostic végétal",
    ou: "« Outils », Diagnostic végétal, après la photo",
    intitule: "Voir le traitement, la prévention et les sources d'un diagnostic",
    motsCles: ["traitement", "traiter", "prevention", "sources", "details", "gravite", "faire", "produit", "soigner", "maladie", "voir"],
    geste:
      "Sur le résultat, la gravité et « Que faire ? » s'affichent d'emblée. Touchez « Voir les détails » " +
      "pour le nom scientifique, la prévention, le traitement et les sources.",
    source: DIAG,
    preuves: ['cle="Gravité"', 'cle="Que faire ?"', "Voir les détails", 'cle="Traitement"', 'cle="Prévention"'],
  },
  {
    id: "diagnostic-rattacher",
    ecran: "Diagnostic végétal",
    ou: "« Outils », Diagnostic végétal, résultat, puis Voir les détails",
    intitule: "Rattacher un diagnostic à un chantier",
    motsCles: ["rattacher", "lier", "associer", "chantier", "diagnostic", "joindre", "relier"],
    geste: "Ouvrez « Voir les détails », choisissez le chantier sous « Rattacher à un chantier », puis touchez « Rattacher ».",
    reserve: "Il faut un chantier ouvert. Sans lui, le diagnostic reste indépendant.",
    source: "src/app/paysage/diagnostic/[id]/RattacherAUnChantier.tsx",
    preuves: ["Rattacher à un chantier", '"Rattacher"', "Aucun chantier ouvert"],
    ailleurs: [{ source: DIAG, preuves: ["Voir les détails", "<RattacherAUnChantier"] }],
  },
  {
    id: "diagnostic-nouvelle-photo",
    ecran: "Diagnostic végétal",
    ou: "« Outils », Diagnostic végétal, résultat",
    intitule: "Faire un autre diagnostic",
    motsCles: ["autre", "nouveau", "nouvelle", "diagnostic", "photo", "recommencer", "encore"],
    geste: "Sur le résultat, touchez « Nouvelle photo ».",
    source: DIAG,
    preuves: ['"Nouvelle photo"'],
  },
  {
    id: "diagnostic-photo-de-plus",
    ecran: "Diagnostic végétal",
    ou: "« Outils », Diagnostic végétal, après la photo",
    intitule: "Cause demande une photo de plus",
    motsCles: ["photo", "plus", "deuxieme", "complement", "autre", "consigne", "demande"],
    geste: "Suivez la consigne écrite, puis touchez « Prendre cette photo ». « Recommencer » repart de zéro.",
    reserve: "Une seule photo de plus, jamais deux.",
    source: DIAG,
    preuves: ['libelle="Prendre cette photo"', "Recommencer", "Une seule photo de plus, jamais deux."],
  },
  {
    id: "diagnostic-sans-conclusion",
    ecran: "Diagnostic végétal",
    ou: "« Outils », Diagnostic végétal, après la photo",
    intitule: "Le diagnostic reste sans conclusion",
    motsCles: ["conclusion", "inconnu", "trouve", "reconnu", "rien", "echec", "confirmer"],
    geste:
      "Lisez « Vu sur la photo » et « Pourquoi ça ne suffit pas », puis touchez « Recommencer » pour une nouvelle photo.",
    source: DIAG,
    preuves: ['"Sans conclusion"', "Vu sur la photo", "Pourquoi ça ne suffit pas", '"Recommencer"'],
  },
  {
    id: "diagnostic-echoue",
    ecran: "Diagnostic végétal",
    ou: "« Outils », Diagnostic végétal, après la photo",
    intitule: "La photo n'a pas été regardée",
    motsCles: ["regardee", "echoue", "panne", "reessayer", "marche", "analyse", "erreur"],
    geste: "Touchez « Réessayer ». Si cela recommence, ouvrez « Réglages de l’IA ».",
    source: "src/app/paysage/diagnostic/[id]/Reessayer.tsx",
    preuves: ['"Réessayer"', "Réglages de l’IA"],
    ailleurs: [{ source: DIAG, preuves: ["La photo n’a pas été regardée"] }],
  },
  // --- Fiches de sécurité ---------------------------------------------------
  {
    id: "securite-ouvrir-pdf",
    ecran: "Fiches de sécurité",
    ou: "« Outils » dans la barre du bas, puis Fiches de sécurité",
    intitule: "Ouvrir ou enregistrer le PDF d'une fiche de sécurité signée",
    motsCles: ["pdf", "ouvrir", "voir", "enregistrer", "telecharger", "securite", "signee", "imprimer", "ouvre", "fiche"],
    geste:
      "Touchez la fiche pour l'ouvrir, puis « Ouvrir le PDF ». « Enregistrer le PDF » la met dans les fichiers du téléphone.",
    reserve: "Elle est gardée deux ans après la signature, même si le chantier est supprimé.",
    source: SECU,
    preuves: ["Ouvrir le PDF", "Enregistrer le PDF", "Gardée deux ans après la signature, même si le chantier est supprimé."],
  },
  {
    id: "securite-transmettre",
    ecran: "Fiches de sécurité",
    ou: "« Outils », Fiches de sécurité",
    intitule: "Transmettre une fiche de sécurité signée",
    motsCles: ["transmettre", "envoyer", "partager", "securite", "pdf", "fiche", "donneur"],
    geste: "Touchez la fiche, puis « Transmettre le PDF » et choisissez à qui l'envoyer.",
    reserve: "Le bouton disparaît une fois la fiche transmise ; la ligne porte alors « transmise ».",
    source: SECU,
    preuves: ["Transmettre le PDF", "!transmise &&", '"transmise"'],
  },
  {
    id: "securite-periode",
    ecran: "Fiches de sécurité",
    ou: "« Outils », Fiches de sécurité, en haut",
    intitule: "Voir les fiches de sécurité d'un autre mois, ou d'un seul jour",
    motsCles: ["mois", "jour", "annee", "date", "periode", "filtre", "filtrer", "ancienne"],
    geste:
      "En haut, les chevrons passent au mois d'avant ou d'après. Touchez le mois pour choisir un jour ; « Tout le mois » y revient.",
    source: SECU,
    preuves: ["<FiltreDeDate"],
    ailleurs: [{ source: FILTRE, preuves: ['data-atlas="periode-choisie"', 'aria-label="Choisir un jour"'] }],
  },
  {
    id: "securite-chercher",
    ecran: "Fiches de sécurité",
    ou: "« Outils », Fiches de sécurité",
    intitule: "Chercher une fiche de sécurité par client",
    motsCles: ["chercher", "rechercher", "client", "nom", "trouver", "securite", "fiche"],
    geste: "Tapez le nom dans « Chercher un client ». La croix efface la recherche.",
    source: SECU,
    // La croix vit dans la barre de l'appli depuis le 1er novembre 2026 : elle
    // se prouve là où elle est écrite.
    preuves: ['placeholder="Chercher un client"', "<ChampRecherche"],
    ailleurs: [{ source: CHAMP, preuves: ['aria-label="Effacer la recherche"'] }],
  },
  // --- Fiche de chantier ----------------------------------------------------
  {
    id: "paysage-fiche",
    ecran: "Fiche de chantier",
    ou: "« Outils » dans la barre du bas, puis Fiche de chantier",
    intitule: "Remplir une fiche de chantier et l'envoyer au client",
    motsCles: ["fiche", "chantier", "entretien", "cocher", "rapport", "compte", "rendu", "envoyer", "passage", "intervention"],
    geste:
      "Touchez « Créer une fiche », puis « Ajouter un client », cochez les prestations faites, ajoutez vos observations, " +
      "puis « Enregistrer et envoyer » : le SMS, l'e-mail ou WhatsApp s'ouvre, prêt à partir.",
    reserve: "Sans client nommé et sans une prestation cochée, l'envoi est refusé. Un rapport parti ne se modifie plus.",
    source: FICHE,
    preuves: ["Ajouter un client", "Enregistrer et envoyer", "Observations"],
    ailleurs: [
      { source: "src/app/paysage/fiche/OuvrirFiche.tsx", preuves: ['"Créer une fiche"'] },
      {
        source: "src/lib/passage-entretien.ts",
        preuves: ["Nommez d'abord le client", "Cochez au moins une prestation avant d'envoyer.", "Il ne se renvoie pas."],
      },
      // La page que le client ouvre : le même rapport, par son lien.
      { source: "src/app/entretien/[jeton]/page.tsx", preuves: ["<RapportEntretien rapport={rapport} />"] },
    ],
  },
  {
    id: "fiche-chantier-signature",
    ecran: "Fiche de chantier",
    ou: "« Outils » dans la barre du bas, Fiche de chantier, sous les observations",
    intitule: "Faire signer la fiche de chantier au client, sur place",
    motsCles: ["signer", "signature", "signe", "place", "doigt", "client", "parapher", "entretien"],
    // Sa planche du 17 novembre 2026 : la toile sous les observations, jamais
    // obligatoire ; partie, ce qui a été signé, ou rien.
    geste:
      "Sous les observations, à « Signature du client », faites signer votre client du doigt, puis envoyez la fiche. " +
      "« Effacer » recommence la signature.",
    reserve:
      "La signature est facultative et se fait avant l'envoi. Signée, la page et le PDF que reçoit le client la portent.",
    source: FICHE,
    preuves: ["Signature du client", "<Signature trace={trace} onTrace={setTrace} />", "Signée sur place, le ${jourDeLettre(signature.jour)}."],
    ailleurs: [{ source: "src/components/atlas/Signature.tsx", preuves: ["Effacer"] }],
  },
  {
    id: "fiche-chantier-autre-jour",
    ecran: "Fiche de chantier",
    ou: "« Outils », Fiche de chantier",
    intitule: "Faire la fiche d'un autre jour que aujourd'hui",
    motsCles: ["jour", "date", "hier", "autre", "passage", "changer", "fiche"],
    geste:
      "Touchez « Créer une fiche » : elle s'ouvre sur le jour d'aujourd'hui. En tête de la fiche, touchez le jour écrit : la roue s'ouvre, choisissez le jour du passage.",
    reserve: "Une fois la fiche partie chez le client, son jour ne change plus.",
    source: FICHE,
    preuves: ['dataAtlas="jour-du-passage"'],
    ailleurs: [
      { source: "src/app/paysage/fiche/OuvrirFiche.tsx", preuves: ['"Créer une fiche"'] },
      { source: FILTRE, preuves: ['aria-label="Choisir un jour"'] },
    ],
  },
  {
    id: "fiche-chantier-client",
    ecran: "Fiche de chantier",
    ou: "« Outils », Fiche de chantier, une fiche ouverte",
    intitule: "Choisir ou changer le client d'une fiche de chantier",
    motsCles: ["client", "changer", "choisir", "nommer", "ajouter", "qui", "fiche"],
    geste:
      "Touchez « Ajouter un client », ou « Changer » à côté de son nom, cherchez-le dans « Chercher un client » et touchez son nom.",
    reserve:
      "Les prestations de son dernier chantier se cochent toutes seules. Un client ne se crée pas ici : il naît d'un devis.",
    source: FICHE,
    preuves: [
      "Ajouter un client",
      "Changer",
      "Pour qui ?",
      'placeholder="Chercher un client"',
      "Vos clients se créent au fil des devis.",
    ],
    ailleurs: [{ source: "src/lib/passage-entretien.ts", preuves: ["du dernier chantier."] }],
  },
  {
    id: "fiche-chantier-sms-email",
    ecran: "Fiche de chantier",
    ou: "« Outils », Fiche de chantier, une fiche ouverte, sous le nom du client",
    intitule: "Envoyer la fiche par SMS, par e-mail ou par WhatsApp",
    motsCles: ["sms", "email", "mail", "whatsapp", "texto", "message", "canal", "envoyer", "choisir"],
    geste: "Sous le nom du client, à « Envoyé par », touchez « SMS », « E-mail » ou « WhatsApp ».",
    reserve: "« absent » veut dire que ce numéro ou cet e-mail manque dans sa fiche : l'envoi par ce moyen est alors refusé.",
    source: FICHE,
    preuves: ["Envoyé par", "mot: NOM_DU_CANAL[valeur]", ", absent"],
    ailleurs: [{ source: "src/lib/canal-client.ts", preuves: ['sms: "SMS"', 'email: "E-mail"', 'whatsapp: "WhatsApp"'] }],
  },
  {
    id: "fiche-chantier-temps",
    ecran: "Fiche de chantier",
    ou: "« Outils », Fiche de chantier, une fiche ouverte",
    intitule: "Noter le temps passé, et le montrer ou non au client",
    motsCles: ["temps", "heures", "minutes", "duree", "passe", "masquer", "cacher", "visible", "afficher"],
    geste:
      "À « Temps passé », choisissez les heures et les minutes. L'interrupteur à côté le rend « Visible » ou « Masqué » sur le rapport du client.",
    source: FICHE,
    preuves: ["Temps passé", 'aria-label="Heures"', 'aria-label="Minutes"', '"Visible"', '"Masqué"'],
  },
  {
    id: "fiche-chantier-renvoyer",
    ecran: "Fiche de chantier",
    ou: "« Outils », Fiche de chantier, un rapport déjà envoyé",
    intitule: "Rouvrir le message d'une fiche déjà envoyée",
    motsCles: ["renvoyer", "relancer", "message", "sms", "email", "whatsapp", "lien", "envoye", "copier"],
    geste:
      "Ouvrez la fiche envoyée, puis touchez « Envoyer par SMS », « Envoyer par e-mail » ou « Envoyer par WhatsApp » : le message se rouvre.",
    reserve:
      "Les cases ne se modifient plus. Si le client n'a ni téléphone ni e-mail, copiez le lien affiché sous la phrase.",
    source: FICHE,
    preuves: ["{ENVOYER_PAR[canal]}", "Copiez le lien ci-dessous.", "Envoyé le"],
    ailleurs: [
      {
        source: "src/lib/canal-client.ts",
        preuves: ['"Envoyer par SMS"', '"Envoyer par e-mail"', '"Envoyer par WhatsApp"'],
      },
    ],
  },
  {
    id: "fiche-chantier-supprimer",
    ecran: "Fiche de chantier",
    ou: "« Outils », Fiche de chantier, liste En cours",
    intitule: "Supprimer une fiche de chantier pas encore envoyée",
    motsCles: ["supprimer", "effacer", "enlever", "retirer", "virer", "brouillon", "fiche", "croix"],
    geste: "Sous « En cours », touchez « Retirer » au bout de la ligne. « Annuler » reste quelques secondes en bas pour se raviser.",
    reserve: "Seules les fiches sous « En cours » se retirent ; un rapport envoyé reste.",
    source: "src/app/paysage/fiche/FichesEnCours.tsx",
    preuves: ["En cours", "Retirer la fiche "],
    ailleurs: [{ source: TIROIR, preuves: ["Annuler"] }],
  },
  {
    id: "fiche-chantier-reprendre",
    ecran: "Fiche de chantier",
    ou: "« Outils », Fiche de chantier, liste En cours",
    intitule: "Reprendre une fiche commencée et pas envoyée",
    motsCles: ["reprendre", "continuer", "brouillon", "commencee", "cours", "finir", "rouvrir"],
    geste: "Sous « En cours », touchez la ligne de la fiche.",
    source: "src/app/paysage/fiche/FichesEnCours.tsx",
    preuves: ["En cours", "href={`/paysage/fiche/${p.id}`}"],
    lieu: true,
  },
  {
    id: "fiche-chantier-rapports-envoyes",
    ecran: "Fiche de chantier",
    ou: "« Outils », Fiche de chantier, en bas",
    intitule: "Retrouver les rapports de fiche déjà envoyés",
    motsCles: ["rapports", "envoyes", "anciens", "retrouver", "historique", "mois", "chercher", "sont"],
    geste:
      "Descendez à « Rapports envoyés » : les chevrons changent de mois, le mois touché choisit un jour, ou tapez un nom de client, puis touchez la ligne.",
    source: "src/app/paysage/fiche/RapportsEnvoyes.tsx",
    preuves: ["Rapports envoyés", 'placeholder="Un nom de client"', "<FiltreDeDate"],
    ailleurs: [
      { source: FILTRE, preuves: ['data-atlas="periode-choisie"'] },
      // Un rapport touché s'ouvre tel que le client l'a reçu.
      { source: "src/app/documents/entretien/[jeton]/page.tsx", preuves: ['titre="Rapport envoyé"'] },
    ],
    lieu: true,
  },
  // --- Composer ma fiche ----------------------------------------------------
  {
    id: "composer-ajouter-prestation",
    ecran: "Composer ma fiche",
    ou: "« Outils », Fiche de chantier, puis Composer ma fiche",
    intitule: "Ajouter une prestation à cocher sur la fiche",
    motsCles: ["ajouter", "prestation", "ligne", "nouvelle", "fiche", "cocher", "tache"],
    geste:
      "Sous la famille voulue, touchez « Ajouter une prestation », écrivez son nom, puis « Ajouter à » suivi du nom de la famille.",
    source: COMPOSER,
    preuves: ["Ajouter une prestation", 'placeholder="Nom de la prestation"', "Ajouter à {f.famille}"],
  },
  {
    id: "composer-ajouter-famille",
    ecran: "Composer ma fiche",
    ou: "« Outils », Fiche de chantier, puis Composer ma fiche",
    intitule: "Ajouter une famille de prestations",
    motsCles: ["famille", "categorie", "rubrique", "groupe", "ajouter", "nouvelle", "creer"],
    geste: "En bas, touchez « Ajouter une famille », écrivez son nom et sa première prestation, puis « Créer la famille ».",
    source: COMPOSER,
    preuves: ["Ajouter une famille", 'placeholder="Nom de la famille"', 'placeholder="Sa première prestation"', "Créer la famille"],
  },
  {
    id: "composer-renommer",
    ecran: "Composer ma fiche",
    ou: "« Outils », Fiche de chantier, puis Composer ma fiche",
    intitule: "Renommer une prestation ou une famille",
    motsCles: ["renommer", "nom", "modifier", "corriger", "changer", "prestation", "famille", "libelle"],
    geste: "Touchez le nom de la prestation ou de la famille et corrigez-le : c'est enregistré dès que vous quittez la case.",
    reserve: "Cela ne change aucun rapport déjà envoyé.",
    source: COMPOSER,
    preuves: ["Prestation ${p.libelle}", "Nom de la famille ${f.famille}", "onBlur", "aucun rapport déjà envoyé"],
  },
  {
    id: "composer-retirer-prestation",
    ecran: "Composer ma fiche",
    ou: "« Outils », Fiche de chantier, puis Composer ma fiche",
    intitule: "Retirer une prestation de la fiche",
    motsCles: ["retirer", "supprimer", "enlever", "effacer", "virer", "prestation", "ligne", "croix"],
    geste: "Touchez « Retirer » au bout de la prestation. « Annuler » reste quelques secondes en bas pour se raviser.",
    source: COMPOSER,
    preuves: ["Retirer ${p.libelle}", "retraits.retirer(p.id"],
    ailleurs: [{ source: TIROIR, preuves: ["Annuler"] }],
  },
  {
    id: "composer-retirer-famille",
    ecran: "Composer ma fiche",
    ou: "« Outils », Fiche de chantier, puis Composer ma fiche",
    intitule: "Retirer une famille entière et ses prestations",
    motsCles: ["retirer", "supprimer", "enlever", "effacer", "famille", "categorie", "rubrique", "toute"],
    geste: "Au pied de la carte de la famille, touchez « Retirer la famille ». « Annuler » reste quelques secondes en bas pour se raviser.",
    reserve: "Toutes ses prestations partent avec elle.",
    source: COMPOSER,
    preuves: ["Retirer la famille", "et ses ${f.lignes.length} prestation"],
    ailleurs: [{ source: TIROIR, preuves: ["Annuler"] }],
  },
  // --- Clients --------------------------------------------------------------
  {
    id: "clients-chercher",
    ecran: "Vos clients",
    ou: "« Chantiers » dans la barre du bas, puis « Vos clients »",
    intitule: "Chercher un client, un devis ou une facture",
    motsCles: ["chercher", "rechercher", "client", "nom", "trouver", "retrouver", "filtrer", "titre", "montant", "devis", "facture"],
    geste:
      "En haut de « Vos clients », tapez une partie de son nom, le titre d'un devis ou un montant dans « Chercher un nom, un titre, un montant ». Une pièce trouvée ouvre la fiche du client sur son onglet.",
    // Ses entreprises vivent derrière leur porte depuis le 4 octobre 2026.
    reserve:
      "Un montant se tape en chiffres : « 640 » trouve 640 € et 6 400 €, « 640,00 » le montant exact. Une entreprise se cherche dans « Vos partenaires », une mairie dans « Services publics ».",
    source: "src/app/clients/ListeClients.tsx",
    preuves: ["placeholder={AIDE_DE_LA_LOUPE}", "filtrerClientsParNom(dansLeTri, saisie)", "piecesQuiRepondent(c.pieces, saisie"],
    ailleurs: [
      { source: "src/app/EcranChantiers.tsx", preuves: ['href="/clients"', "Vos clients"] },
      { source: "src/lib/recherche-piece.ts", preuves: ['"Chercher un nom, un titre, un montant"'] },
    ],
  },
  {
    // Sa demande du 22 octobre 2026 : retrouver un devis de 2017 dans dix ans de dossiers.
    id: "clients-filtre-date",
    ecran: "Vos clients",
    ou: "« Chantiers » dans la barre du bas, puis « Vos clients », « Vos partenaires » ou « Services publics »",
    intitule: "Retrouver un client par la date de son devis ou de sa facture",
    motsCles: ["date", "ancien", "annee", "mois", "calendrier", "filtre", "trier", "2017"],
    geste:
      "Touchez « Filtre » sous la recherche, puis « Date du devis » ou « Date de facturation » : le calendrier s'ouvre. " +
      "Choisissez un jour, la liste montre les clients qui ont une pièce ce mois-là.",
    reserve:
      "Touchez le titre du mois pour rouvrir le calendrier. « Nom du client » remet la liste de A à Z.",
    source: "src/app/clients/ListeClients.tsx",
    preuves: ["<BoutonFiltre", "<VoletTriClients", 'type="date"', 'dataAtlas="periode-du-filtre"'],
    ailleurs: [{ source: "src/lib/tri-clients.ts", preuves: ['"Nom du client"', '"Date du devis"', '"Date de facturation"'] }],
  },
  {
    id: "clients-creer",
    ecran: "Vos clients",
    ou: "« Chantiers » dans la barre du bas, puis « Vos clients »",
    intitule: "Créer un nouveau client",
    motsCles: ["creer", "nouveau", "ajouter", "client", "enregistrer", "fiche", "carnet"],
    geste: "Un client ne se crée pas à part : il naît avec son chantier, puis apparaît dans « Vos clients ».",
    source: "src/lib/civilite.ts",
    preuves: ["Ils naissent avec vos chantiers."],
  },
  {
    id: "clients-modifier",
    ecran: "Ses coordonnées",
    ou: "« Chantiers », « Vos clients », puis son nom",
    intitule: "Modifier le nom, le téléphone, l'e-mail ou l'adresse d'un client",
    motsCles: ["modifier", "changer", "corriger", "coordonnees", "telephone", "numero", "adresse", "email", "nom", "civilite"],
    geste: "Sur sa fiche, touchez « Modifier ses coordonnées », corrigez les cases, puis « Enregistrer ».",
    reserve: "Le nom ne peut pas être vide.",
    source: "src/app/clients/[id]/coordonnees/SesCoordonnees.tsx",
    preuves: ['libelle="Nom du client"', 'libelle="Téléphone"', 'libelle="E-mail"', 'label="Son adresse"', '"Enregistrer"'],
    ailleurs: [
      { source: DOSSIER, preuves: ["Modifier ses coordonnées"] },
      { source: "src/app/clients/[id]/coordonnees/actions.ts", preuves: ["Le nom ne peut pas être vide."] },
    ],
  },
  {
    id: "clients-dernier-devis",
    ecran: "Client",
    ou: "« Chantiers », « Vos clients », puis son nom",
    intitule: "Refaire pour un client le même devis que la dernière fois",
    motsCles: ["refaire", "meme", "dernier", "devis", "copier", "dupliquer", "reprendre", "recommencer"],
    geste: "Sur sa fiche, touchez « Dernier devis » : un devis neuf s'ouvre, repris de ce qu'on lui a fait la dernière fois.",
    reserve: "Le bouton n'apparaît que si un devis a déjà été fait pour ce client. L'ancien devis ne change pas.",
    source: "src/app/clients/[id]/RepartirDeCeClient.tsx",
    preuves: ['"Dernier devis"', "dernierChantierId && (", "/devis-complet"],
    ailleurs: [{ source: DOSSIER, preuves: ["<RepartirDeCeClient"] }],
  },
  {
    id: "clients-autre-chantier",
    ecran: "Client",
    ou: "« Chantiers », « Vos clients », puis son nom",
    intitule: "Faire un nouveau devis pour un client déjà connu",
    motsCles: ["nouveau", "devis", "autre", "chantier", "client", "connu", "ancien", "retaper", "ouvrir"],
    geste: "Sur sa fiche, touchez « Nouveau devis » : le chantier s'ouvre avec ses coordonnées déjà remplies.",
    source: "src/app/clients/[id]/RepartirDeCeClient.tsx",
    preuves: ["Nouveau devis", "/chantiers/nouveau?client="],
    ailleurs: [{ source: DOSSIER, preuves: ["<RepartirDeCeClient"] }],
  },
  {
    id: "clients-derniere-prestation",
    ecran: "Client",
    ou: "« Chantiers », « Vos clients », puis son nom",
    intitule: "Voir ce qu'on a fait la dernière fois chez un client",
    motsCles: ["derniere", "fois", "prestation", "fait", "historique", "precedent", "quand"],
    geste: "Touchez son nom dans « Vos clients » : « Dernière prestation » est sous ses coordonnées.",
    source: DOSSIER,
    preuves: ["Dernière prestation", "fiche.derniere.comprend"],
    lieu: true,
  },
  {
    id: "clients-document",
    ecran: "Client",
    ou: "« Chantiers », « Vos clients », puis son nom",
    intitule: "Ouvrir, enregistrer ou partager un devis, une facture ou une fiche d'un client",
    motsCles: ["ouvrir", "partager", "enregistrer", "telecharger", "whatsapp", "document", "pdf", "copie"],
    geste:
      "Sur sa fiche, choisissez l'onglet « Devis », « Factures » ou « Fiches », touchez le document, puis « Ouvrir », « Télécharger » ou « Partager ».",
    reserve: "« Télécharger » n'apparaît pas quand le document est une page plutôt qu'un PDF.",
    source: "src/app/clients/[id]/PieceDuDossier.tsx",
    preuves: ["que faire de ce document ?", "Ouvrir", "Partager", "Télécharger", "estUnFichier && ("],
    ailleurs: [{ source: DOSSIER, preuves: ['libelle: "Devis"', 'libelle: "Factures"', 'libelle: "Fiches"'] }],
  },
  {
    id: "clients-supprimer",
    ecran: "Client",
    ou: "« Chantiers », « Vos clients », puis son nom, tout en bas",
    intitule: "Supprimer un client, effacer ses données",
    motsCles: ["supprimer", "effacer", "enlever", "virer", "retirer", "client", "definitivement", "rgpd", "donnees", "droit"],
    geste:
      "Tout en bas de sa fiche, touchez « Supprimer ce client ». S'il a des documents, cochez « J’ai sauvegardé ces documents ailleurs », puis « Supprimer ».",
    reserve:
      "C'est définitif : ses devis, photos et notes sont détruits. Les factures que la loi oblige à garder restent, sous « Conservé par la loi ».",
    source: "src/app/clients/[id]/SupprimerCeClient.tsx",
    preuves: ["Supprimer ce client", '"Supprimer"'],
    // La feuille est partagée avec la liste depuis le 23 octobre 2026.
    ailleurs: [
      {
        source: "src/components/atlas/FeuilleSuppressionClients.tsx",
        preuves: ["J’ai sauvegardé ces documents ailleurs", "Conservé par la loi", "C’est définitif."],
      },
    ],
  },
  {
    // **Le geste ne s'annonce pas à l'écran** (sa correction du 23 octobre
    // 2026 : pas de bouton « Choisir »). C'est donc ici qu'il s'apprend.
    id: "clients-supprimer-plusieurs",
    ecran: "Vos clients",
    ou: "« Chantiers », puis « Vos clients »",
    intitule: "Supprimer plusieurs clients à la fois",
    motsCles: ["plusieurs", "tous", "cocher", "selectionner", "supprimer", "effacer", "clients", "appui", "long", "appuye"],
    geste:
      "Dans « Vos clients », restez appuyé sur un client : il se coche. Touchez les autres, ou « Tout » en haut, puis le bouton rouge en bas.",
    reserve:
      "La même question qu'un client seul : s'ils ont des documents, cochez « J’ai sauvegardé ces documents ailleurs ». « Annuler » ressort sans rien supprimer.",
    source: "src/app/clients/ListeClients.tsx",
    preuves: ["DUREE_APPUI_LONG", "<CaseCochee cochee={toutCoche} />", "Supprimer ${n} clients", "Annuler"],
  },
  {
    id: "clients-importer-depuis-sa-fiche",
    ecran: "Client",
    ou: "« Chantiers », « Vos clients », puis son nom, tout en bas de son dossier",
    intitule: "Importer un devis ou une facture directement sur la fiche d'un client",
    motsCles: ["importer", "import", "ancien", "pdf", "photo", "ranger", "devis", "document", "fiche", "chez"],
    // Sa demande du 8 novembre 2026 : « à partir de Bernard, cliquer sur
    // importer un devis ». La pièce se range chez lui, sans question de nom.
    geste:
      "Ouvrez la fiche du client et touchez « Importer devis / facture », sous son dossier. " +
      "Touchez « Choisir mes fichiers » : ses PDF, des photos ou un dossier .zip. Ils se rangent sur sa fiche.",
    reserve:
      "Réservé au patron. Un tableau CSV ou Excel s'importe depuis « Vos clients », pas depuis la fiche d'un client.",
    source: "src/app/clients/PorteImport.tsx",
    preuves: ["/clients/importer?client=${clientId}", "Importer devis / facture"],
    ailleurs: [
      { source: DOSSIER, preuves: ["{importe && <PorteImport clientId={fiche.client.id} />}", "estProprietaire(ctx)"] },
      {
        source: "src/app/clients/importer/ImporterPieces.tsx",
        preuves: ["Choisir mes fichiers", "PDF, photos, dossier .zip.", "Un tableau s’importe depuis Vos clients."],
      },
    ],
  },
  {
    id: "clients-supprimer-piece-importee",
    ecran: "Client",
    ou: "« Chantiers », « Vos clients », puis son nom",
    intitule: "Supprimer un devis ou une facture importés par erreur",
    motsCles: ["importe", "importee", "erreur", "trompe", "autre", "entreprise", "enlever", "retirer", "piece", "aussi", "ensemble"],
    // Sa demande du 21 décembre 2026 : une facture d'une autre entreprise,
    // importée par erreur, ne se retirait pas.
    geste:
      "Sur sa fiche, touchez le devis ou la facture importés, puis « Supprimer ce devis » ou « Supprimer cette facture », et « Supprimer ». " +
      "Si c'est tout ce que porte sa fiche, cochez « Supprimer aussi » : la fiche part avec.",
    reserve:
      "Réservé au patron, et seulement pour un document importé : ce que Cause a émis reste. C'est définitif, et une facture supprimée ne compte plus dans Mon année. " +
      "Une fiche qui porte autre chose (un chantier, un autre document) se supprime par « Supprimer ce client ».",
    source: "src/app/clients/[id]/PieceDuDossier.tsx",
    preuves: ['dataAtlas="supprimer-piece"', "supprimerPieceImporteeAction(piece.id, avecLaFiche)", "Supprimer aussi ${seuleDeLaFiche}"],
    ailleurs: [
      { source: "src/lib/documents-du-client.ts", preuves: ["Supprimer ce devis", "Supprimer cette facture", "Elle part avec sa fiche"] },
      { source: DOSSIER, preuves: ["patron={importe}", "seulePieceDuClient(ctx, id)"] },
      { source: "src/components/atlas/FeuilleSuppressionClients.tsx", preuves: ['repere="supprimer-aussi-le-client"'] },
    ],
  },
  {
    id: "clients-hivernage",
    ecran: "Client",
    ou: "« Chantiers », « Vos clients », puis son nom",
    intitule: "Ne pas oublier d'hiverner l'arrosage d'un client",
    motsCles: ["hivernage", "hiverner", "hiver", "arrosage", "goutte", "purger", "vidanger", "rappel", "oublier", "ajouter"],
    // Sa demande du 5 novembre 2026, planche « la B » du 6 : Cause ne devine
    // pas qui a un arrosage, il pose la question. Le 26 décembre : un devis
    // accepté qui écrit « arrosage automatique » vaut sa réponse, en saison
    // l'hivernage jamais demandé se propose de lui-même, et sa porte (« la B »)
    // est sous son téléphone, pour tous ses clients. Le 27 décembre : la porte
    // est réservée aux métiers du jardin (ses « 2 oui »).
    geste:
      "Sur sa fiche, touchez « Ajouter son hivernage », sous son téléphone, puis « Oui » : son arrosage et son hivernage sont notés. " +
      "De novembre à février, la carte « Arrosage à hiverner » s'affiche : « Le prévoir » le pose au planning, " +
      "« C’est fait » le marque hiverné.",
    reserve:
      "Un devis accepté où vous avez écrit « arrosage automatique » répond pour l'arrosage : sa fiche vous demande alors " +
      "« Vous faites son hivernage ? », et de novembre à février la goutte paraît à côté de son nom. " +
      "Une facture ou un devis accepté qui parle d'arrosage, ou un contrat d'entretien, lui fait demander « Ce client a un arrosage automatique ? ». " +
      "La même ligne reprend un « Non » ; les deux cases restent aussi dans « Modifier ses coordonnées ». " +
      "Cette ligne paraît seulement pour un paysagiste, un élagueur ou un jardinier (« Votre métier », dans Mon entreprise), " +
      "ou sans métier choisi ; la question d'un devis accepté se pose à tous.",
    source: "src/app/clients/[id]/ArrosageDuClient.tsx",
    preuves: [
      'data-atlas="porte-hivernage"',
      "Ce client a un arrosage automatique ?",
      "Vous faites son hivernage ?",
      "Arrosage à hiverner",
      "Le prévoir",
      "C’est fait",
      "Le poser au planning",
    ],
    ailleurs: [
      {
        source: "src/lib/hivernage.ts",
        preuves: ['"Ajouter son hivernage"', '"Vous faites son hivernage"', "Il a un contrat d’entretien.", "parle d’arrosage.", '"Son devis"', '"arrosage-automatique"', "!METIERS_DU_JARDIN.includes(metier)"],
      },
      { source: "src/lib/metiers.ts", preuves: ['["Paysagiste", "Élagueur", "Jardinier"]'] },
      { source: "src/app/clients/[id]/coordonnees/SesCoordonnees.tsx", preuves: ['libelle="Arrosage automatique"', 'libelle="Vous faites son hivernage"'] },
      { source: DOSSIER, preuves: ["Modifier ses coordonnées"] },
    ],
  },
  {
    id: "clients-a-hiverner",
    ecran: "Vos clients",
    ou: "« Chantiers », puis « Vos clients », sous la recherche",
    intitule: "Voir tous les clients dont l'arrosage reste à hiverner",
    motsCles: ["hiverner", "hivernage", "arrosage", "liste", "tous", "goutte", "clients", "reste"],
    geste:
      "De novembre à février, touchez la ligne « … arrosages à hiverner », sous la recherche : seuls ces clients restent, " +
      "une goutte à côté du nom. La croix à côté de « À hiverner » rend tous les clients.",
    reserve:
      "Un client sort de la liste dès que son hivernage est marqué « C’est fait », ou quand vous répondez « Non » à « Vous faites son hivernage ? ».",
    source: "src/app/clients/ListeClients.tsx",
    preuves: ['data-atlas="rassembler-a-hiverner"', "{compteDesArrosages(nombreAHiverner)}", "À hiverner", 'aria-label="Revenir à tous les clients"'],
    ailleurs: [{ source: "src/lib/hivernage.ts", preuves: ["arrosages à hiverner"] }],
  },
  // --- Catalogue ------------------------------------------------------------
  {
    id: "catalogue-mots",
    ecran: "Catalogue",
    ou: "« Réglages » dans la barre du bas, puis Tarifs & catalogue, puis Le catalogue",
    intitule: "Apprendre à Cause un mot du métier",
    motsCles: ["mot", "mots", "vocabulaire", "catalogue", "comprendre", "apprendre", "dictee", "ecime", "jargon", "synonyme"],
    geste: "Sous la prestation ou le matériel, touchez « Ajouter un mot », écrivez le mot tel que vous le dites, puis « Ajouter ».",
    reserve: "Vos mots s'ajoutent sous l'entrée, un par ligne.",
    source: MOTS,
    preuves: ["Ajouter un mot", "Par exemple : écime", 'data-atlas="mes-mots"'],
  },
  {
    id: "catalogue-ouvrir",
    ecran: "Catalogue",
    ou: "« Réglages » dans la barre du bas, puis Tarifs & catalogue",
    intitule: "Trouver le catalogue des prestations et matériels",
    motsCles: ["catalogue", "prestations", "materiels", "liste", "trouver", "sont", "vocabulaire"],
    geste: "Touchez « Réglages » dans la barre du bas, puis « Tarifs & catalogue », puis « Le catalogue ».",
    reserve: "Le catalogue ne porte aucun prix : les prix sont dans « Mes prix », juste au-dessus.",
    source: "src/app/reglages/tarifs/page.tsx",
    preuves: ['href="/catalogue"', 'nom="Le catalogue"', "Sans prix.", 'nom="Mes prix"'],
    ailleurs: [{ source: "src/lib/rubriques-reglages.ts", preuves: ['nom: "Tarifs & catalogue"'] }],
    lieu: true,
  },
  {
    id: "catalogue-nouvelle-entree",
    ecran: "Catalogue",
    ou: "« Réglages », Tarifs & catalogue, puis Le catalogue",
    intitule: "Ajouter une prestation ou un matériel au catalogue",
    motsCles: ["ajouter", "nouvelle", "nouveau", "prestation", "materiel", "catalogue", "creer"],
    geste: "Sous « Prestations » ou « Matériels », touchez « Nouvelle prestation » ou « Nouveau matériel », écrivez son nom, puis « Créer ».",
    source: MOTS,
    preuves: ['"Prestations"', '"Matériels"', '"Nouvelle prestation"', '"Nouveau matériel"', 'placeholder="Son nom"', "Créer"],
  },
  {
    id: "catalogue-retirer-mot",
    ecran: "Catalogue",
    ou: "« Réglages », Tarifs & catalogue, puis Le catalogue",
    intitule: "Retirer un mot qu'on avait appris à Cause",
    motsCles: ["retirer", "supprimer", "enlever", "effacer", "mot", "vocabulaire", "croix"],
    geste: "Sous l'entrée, touchez « Retirer » au bout de la ligne de votre mot. « Annuler » le remet aussitôt.",
    reserve: "Seuls vos mots ont « Retirer », pas ceux du catalogue commun.",
    source: MOTS,
    preuves: ["Retirer le mot « ${m.mot} »", "carte.mesMots.map", "Retirer"],
  },
  {
    id: "catalogue-mots-proposes",
    ecran: "Catalogue",
    ou: "« Réglages », Tarifs & catalogue, puis Le catalogue, en haut",
    intitule: "Accepter ou refuser un mot que Cause a entendu dans une dictée",
    motsCles: ["propose", "entendu", "retenir", "accepter", "refuser", "mot", "dictee", "suggestion"],
    geste: "Sous « Cause a entendu ces mots », touchez « Oui, retenir » ou « Non ».",
    reserve: "Ce bloc n'apparaît que quand Cause a relevé un mot inconnu dans vos dictées.",
    source: MOTS,
    preuves: ["Cause a entendu ces mots", "Oui, retenir", "Non", "restants.length === 0"],
  },
  // --- Clients --------------------------------------------------------------
  {
    id: "clients-liste",
    ecran: "Vos clients",
    ou: "« Chantiers » dans la barre du bas, puis « Vos clients »",
    intitule: "Retrouver un client et tout ce qui le concerne",
    motsCles: ["client", "clients", "fiche", "retrouver", "historique", "dossier", "devis", "facture", "liste", "carnet", "voir", "tous"],
    // **« Fiche chantier » est devenu l'onglet « Fiches »** : la preuve ne
    // tenait plus que par le commentaire qui racontait le changement.
    geste:
      "Touchez « Chantiers » dans la barre du bas, puis « Vos clients », puis son nom : " +
      "ses devis, factures et fiches y sont, un onglet chacun.",
    source: "src/app/clients/[id]/page.tsx",
    preuves: ['libelle: "Devis"', 'libelle: "Factures"', 'libelle: "Fiches"'],
    ailleurs: [{ source: "src/app/EcranChantiers.tsx", preuves: ['href="/clients"', "Vos clients"] }],
    lieu: true,
  },
  {
    id: "paysage-composer-ma-fiche",
    ecran: "Composer ma fiche",
    // **Elle a quitté les Réglages le 26 août 2026**, à sa demande. Le mode
    // d'emploi le dit à l'endroit où il cherchera : « Outils », pas « Réglages ».
    ou: "« Outils » dans la barre du bas, Fiche de chantier, puis la carte « Composer ma fiche » sous le titre",
    intitule: "Composer la fiche qu'on coche sur un chantier d'entretien",
    motsCles: ["fiche", "entretien", "modele", "composer", "famille", "prestation", "cocher", "tonte", "rubrique"],
    // **Le modèle est posé d'office depuis le 29 septembre 2026** (sa réponse
    // « B ») : les deux boutons « Partir du modèle Atlas » et « Je préfère
    // composer la mienne » sont partis avec la fiche vide qu'ils servaient.
    geste:
      "Ouvrez « Composer ma fiche » : le modèle Cause y est déjà, modifiez-le. " +
      "S'il vous manque une ligne du modèle, « Remettre le modèle Cause » la fait revenir.",
    reserve: "Réservé au patron. La modifier ne change aucun rapport déjà envoyé.",
    source: "src/app/paysage/fiche/composer/ComposerMaFiche.tsx",
    preuves: ["Remettre le modèle Cause", "Ajouter une famille"],
    ailleurs: [{ source: "src/app/paysage/fiche/page.tsx", preuves: ["Composer ma fiche"] }],
  },
  {
    id: "paysage-diagnostic",
    ecran: "Diagnostic végétal",
    ou: "Outils, puis Diagnostic végétal",
    intitule: "Savoir ce qu'a un arbre ou une plante",
    motsCles: ["diagnostic", "vegetal", "maladie", "arbre", "feuille", "champignon", "photo", "anomalie", "ecorce"],
    geste: "Appuyez sur « Prendre une photo » et photographiez la zone anormale.",
    source: "src/app/paysage/diagnostic/page.tsx",
    preuves: ["Prendre une photo", "Photographiez la zone qui vous semble anormale."],
  },
];
