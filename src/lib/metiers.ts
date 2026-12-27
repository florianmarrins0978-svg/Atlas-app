/**
 * LES MÉTIERS DE L'ENTREPRISE, EN BANDEAU DÉROULANT — sa réponse du
 * 27 décembre 2026, devant la planche `appli/soignee/metier-de-l-entreprise.html` :
 * *« Mets-le à la création du compte et mets un bandeau déroulant avec
 * paysagiste, élagueur, jardinier et tu mets tous les autres métiers artisans.
 * Tu les nommes tous. »* Puis, devant `appli/soignee/metier-en-bandeau.html` :
 * *« Très bien code ça »*.
 *
 * **Pourquoi il le demande** : la ligne « Ajouter son hivernage » des fiches
 * clients (`porteDeLHivernage`, `src/lib/hivernage.ts`) ne parle qu'à un
 * paysagiste, un élagueur ou un jardinier (*« Faut la resserve au paysagiste et
 * Elageur »*, puis *« Oui pour le jardinier »*). Un compte qui n'a pas répondu
 * la garde, comme les comptes d'avant (*« 2 oui »*).
 *
 * **LA SOURCE : la NAFA**, nomenclature d'activités française du secteur des
 * métiers de l'artisanat, révision 2, telle que data.gouv.fr la publie
 * (`scripts/fixtures/nafa-rev2.csv`, mis en ligne le 24 octobre 2022) :
 * 490 activités. Chaque métier porte les codes qu'il recouvre, et
 * `scripts/test-metiers.ts` vérifie chacun contre le fichier ; un code peut
 * servir à deux métiers (43.33Z : carreleur, solier, parqueteur, mosaïste). Les
 * activités qu'aucun nom de métier artisan ne désigne (sidérurgie, chimie de
 * base, matières nucléaires…) tombent sous « Autre métier ».
 *
 * **La NAFA 2025 la remplace le 1er janvier 2027** (décret n° 2026-87, arrêté du
 * 24 août 2026) : ses codes changent, rattachés à la NAF 2025. Les noms montrés
 * n'en dépendent pas ; les codes et leur contrôle se reprennent quand le texte
 * de l'arrêté est lisible en fichier (`TODO.md`).
 *
 * Paysagiste, élagueur et jardinier ne sont pas dans la NAFA : la création et
 * l'entretien des jardins en sont sortis en 1998 (activités agricoles). Ils
 * vont en tête, à part. Les familles sont celles des chambres de métiers ;
 * chaque métier y est rangé là où un artisan le chercherait, dans l'ordre de
 * l'alphabet. Les noms sont au masculin, comme il a écrit les siens.
 *
 * **Le nom part en base tel qu'il s'écrit ici** (`entreprises.metier`,
 * migration 0270), comme le sigle de la forme juridique : un nom changé ici
 * laisserait les comptes qui l'ont choisi sur l'ancien, qui ne serait plus
 * celui d'un métier du jardin. On n'en renomme donc aucun sans migrer.
 */

/** Les trois métiers à qui la ligne de l'hivernage est réservée. */
export const METIERS_DU_JARDIN: readonly string[] = ["Paysagiste", "Élagueur", "Jardinier"];

/** Le dernier choix : un métier que la liste ne nomme pas. C'est une réponse. */
export const AUTRE_METIER = "Autre métier";

export type FamilleDeMetiers = {
  famille: "Alimentation" | "Bâtiment" | "Fabrication" | "Services";
  /** Le nom, puis les codes NAFA qu'il recouvre. */
  metiers: readonly (readonly [string, ...string[]])[];
};

export const FAMILLES: readonly FamilleDeMetiers[] = [
  {
    famille: "Alimentation",
    metiers: [
      ["Biscuitier", "10.72Z-Z"],
      ["Boucher", "10.11Z-Z", "47.22Z-A", "47.81Z-Q"],
      ["Boucher charcutier", "47.22Z-B", "47.81Z-R"],
      ["Boucher chevalin", "47.22Z-C", "47.81Z-S"],
      ["Boulanger", "10.71A-A", "10.71C-A"],
      ["Boulanger pâtissier", "10.71C-B"],
      ["Brasseur", "11.05Z-Z", "11.06Z-Z"],
      ["Camion restaurant", "56.10C-R"],
      ["Charcutier", "10.13A-Z", "10.13B-Z"],
      ["Chocolatier confiseur", "10.82Z-Z"],
      ["Cidrier", "11.03Z-Z", "11.04Z-Z"],
      ["Conserveur de fruits et légumes", "10.31Z-Z", "10.32Z-Z", "10.39A-P", "10.39B-P"],
      ["Distillateur", "11.01Z-Q", "11.01Z-R"],
      ["Élaborateur de vins effervescents", "11.02A-P"],
      ["Fabricant de condiments", "10.84Z-Z"],
      ["Fabricant de pâtes alimentaires", "10.73Z-Z"],
      ["Fromager", "10.51A-Z", "10.51B-Z", "10.51C-Z", "10.51D-Z"],
      ["Glacier", "10.52Z-Z"],
      ["Huilier", "10.41A-Z", "10.41B-Z", "10.42Z-Z"],
      ["Limonadier", "11.07A-Z", "11.07B-Z"],
      ["Meunier", "10.61A-Z", "10.61B-Z", "10.62Z-Z"],
      ["Pâtissier", "10.71A-B", "10.71D-Z"],
      ["Poissonnier", "10.20Z-Z", "47.23Z-P", "47.81Z-V"],
      ["Restauration rapide artisanale", "56.10C-Q"],
      ["Saunier", "08.93Z-Z"],
      ["Torréfacteur", "10.83Z-Z"],
      ["Traiteur", "10.85Z-Z", "10.86Z-Z", "10.89Z-Z"],
      ["Tripier", "47.22Z-E", "47.81Z-U"],
      ["Volailler", "10.12Z-Z", "47.22Z-D", "47.81Z-T"],
    ],
  },
  {
    famille: "Bâtiment",
    metiers: [
      ["Agenceur", "43.32C-Z"],
      ["Antenniste", "43.21A-A"],
      ["Ascensoriste", "43.29B-A", "28.22Z-A"],
      ["Canalisateur", "42.21Z-A"],
      ["Carreleur", "43.33Z-Z"],
      ["Charpentier", "43.91A-Z", "16.23Z-Z"],
      ["Charpentier métallique", "43.99B-Z", "25.11Z-Z", "33.20A-Z"],
      ["Chauffagiste", "43.22B-B", "43.22B-C", "25.21Z-Z"],
      ["Climaticien", "43.22B-A", "28.25Z-C"],
      ["Clôturiste", "43.29B-B"],
      ["Constructeur d'installations sportives", "42.99Z-P"],
      ["Constructeur d'ouvrages d'art", "42.13A-Z", "42.13B-Z", "42.91Z-Z"],
      ["Constructeur de chaussées", "42.11Z-B", "42.12Z-Z"],
      ["Constructeur de maisons individuelles", "41.20A-Z"],
      ["Couvreur", "43.91B-Z"],
      ["Démolisseur", "43.11Z-Z"],
      ["Désamianteur", "39.00Z-P"],
      ["Électricien", "43.21A-B"],
      ["Étancheur", "43.99A-Z"],
      ["Façadier", "43.31Z-A", "43.34Z-B"],
      ["Foreur", "43.13Z-Z"],
      ["Fumiste", "43.99D-B", "23.20Z-Z"],
      ["Isolateur", "43.29A-Z"],
      ["Loueur d'engins avec conducteur", "43.99E-Z"],
      ["Maçon", "43.99C-Z", "41.20B-A", "43.99D-C"],
      ["Menuisier", "43.32A-A", "16.23Z-Z"],
      ["Menuisier PVC et aluminium", "43.32A-B", "25.12Z-Z"],
      ["Monteur de réseaux électriques", "42.22Z-A", "42.22Z-B", "43.21B-Z"],
      ["Mosaïste", "43.33Z-Z"],
      ["Parqueteur", "43.33Z-Z", "16.10A-R", "16.22Z-Z"],
      ["Peintre en bâtiment", "43.34Z-B", "43.34Z-C", "43.39Z-Z"],
      ["Peintre en lettres", "43.34Z-D"],
      ["Pisciniste", "43.99D-A"],
      ["Plaquiste", "43.31Z-B"],
      ["Plâtrier", "43.31Z-A", "43.31Z-B"],
      ["Plombier", "43.22A-Z"],
      ["Poseur de signalisation", "42.11Z-A"],
      ["Puisatier", "42.21Z-B"],
      ["Rénovateur de bâtiments", "41.20B-B"],
      ["Serrurier métallier", "43.32B-B", "25.72Z-Z", "43.29B-D"],
      ["Solier moquettiste", "43.33Z-Z"],
      ["Storiste", "43.29B-C"],
      ["Terrassier", "43.12A-Z", "43.12B-A"],
      ["Vérandaliste", "43.32B-A"],
      ["Vitrier miroitier", "43.34Z-A", "23.12Z-Z"],
      ["Zingueur", "43.91B-Z"],
    ],
  },
  {
    famille: "Fabrication",
    metiers: [
      ["Abat-jouriste", "27.40Z-C"],
      ["Aménageur de véhicules", "29.20Z-B"],
      ["Armurier", "25.40Z-Z"],
      ["Artificier", "43.12B-B", "20.51Z-Z"],
      ["Bâchiste", "13.92Z-E", "13.92Z-F"],
      ["Bijoutier fantaisie", "32.13Z-Z"],
      ["Bijoutier joaillier", "32.12Z-Z"],
      ["Bobinier", "27.11Z-A", "27.11Z-B"],
      ["Bottier", "15.20Z-B", "15.20Z-C"],
      ["Bouchonnier", "16.29Z-C"],
      ["Bourrelier", "15.12Z-D"],
      ["Briquetier", "23.32Z-A"],
      ["Brossier", "32.91Z-Z"],
      ["Carrier", "08.11Z-A", "08.11Z-B", "08.12Z-Z", "08.91Z-Z", "08.92Z-Z", "08.99Z-Z", "09.90Z-P"],
      ["Carrossier", "29.20Z-A", "45.20A-C", "45.20B-D"],
      ["Cartonnier", "17.21A-Z", "17.21B-Z", "17.21C-Z", "17.29Z-Z"],
      ["Céramiste", "23.31Z-Z", "23.41Z-Z", "23.42Z-Z", "23.49Z-Z"],
      ["Chapelier", "14.19Z-B"],
      ["Charpentier de marine", "30.11Z-A", "30.11Z-B", "30.12Z-Z"],
      ["Chaudronnier", "25.29Z-Z", "25.30Z-A", "25.91Z-Z"],
      ["Chaufournier", "23.52Z-Z"],
      ["Chemisier sur mesure", "14.13Z-D"],
      ["Confectionneur de linge de maison", "13.92Z-A", "13.92Z-C"],
      ["Confectionneur de vêtements", "14.12Z-Z", "14.13Z-F", "14.13Z-G", "14.14Z-Z", "14.19Z-A", "14.19Z-D", "14.19Z-E"],
      ["Cordier", "13.94Z-Z"],
      ["Corsetier", "14.13Z-E"],
      ["Coutelier", "25.71Z-Z"],
      ["Couturier", "14.13Z-B", "14.13Z-C"],
      ["Cuisiniste", "31.02Z-Z"],
      ["Décolleteur", "25.62A-Z"],
      ["Dentellier", "13.99Z-B"],
      ["Dinandier", "25.99A-A"],
      ["Ébéniste", "31.01Z-Z", "31.09B-A", "31.09B-B"],
      ["Électromécanicien", "33.14Z-Z", "33.20D-Z", "27.11Z-C"],
      ["Électronicien", "26.11Z-A", "26.11Z-B", "26.12Z-Z", "26.30Z-Z", "26.40Z-Z", "26.51B-Z"],
      ["Fabricant de bougies", "32.99Z-A"],
      ["Fabricant de cheminées", "23.69Z-A"],
      ["Fabricant de jouets", "32.40Z-Z"],
      ["Fabricant de luminaires", "27.40Z-A", "27.40Z-B", "27.40Z-D"],
      ["Fabricant de palettes", "16.24Z-A"],
      ["Fabricant de remorques", "29.20Z-C"],
      ["Fabricant de tapis", "13.93Z-Z"],
      ["Fabricant de vélos", "30.92Z-A", "30.92Z-B"],
      ["Facteur d'instruments de musique", "32.20Z-C"],
      ["Facteur d'orgues", "32.20Z-B"],
      ["Ferronnier", "25.50A-Z", "25.99B-A", "25.99B-C"],
      ["Feutrier", "13.99Z-A"],
      ["Filateur", "13.10Z-A", "13.10Z-B", "13.10Z-C"],
      ["Fondeur", "24.51Z-Z", "24.52Z-Z", "24.53Z-Z", "24.54Z-Z"],
      ["Fourreur", "14.20Z-Z"],
      ["Frigoriste", "28.25Z-A", "28.25Z-B"],
      ["Gainier", "15.12Z-B"],
      ["Galvanoplaste", "25.61Z-B"],
      ["Graphiste", "18.13Z-A", "18.13Z-B", "18.13Z-C"],
      ["Horloger", "26.52Z-Z", "95.25Z-Z"],
      ["Imprimeur", "18.12Z-A", "58.19Z-P"],
      ["Lissier", "13.92Z-B"],
      ["Lunetier", "26.70Z-B", "32.50B-P"],
      ["Luthier", "32.20Z-A"],
      ["Marbrier", "23.70Z-Z"],
      ["Maroquinier", "15.12Z-A", "14.11Z-Z", "14.19Z-F"],
      ["Matelassier", "31.03Z-Z"],
      ["Modéliste", "14.13Z-A"],
      ["Modiste", "14.19Z-C"],
      ["Mouliste", "25.73A-Z"],
      ["Orpailleur", "07.29Z-P"],
      ["Orthoprothésiste", "32.50A-C", "32.50A-D"],
      ["Outilleur", "25.73B-A", "25.73B-B"],
      ["Papetier", "17.11Z-Z", "17.12Z-Z", "17.22Z-Z", "17.23Z-Z", "17.24Z-Z"],
      ["Parfumeur", "20.42Z-Z", "20.53Z-Z"],
      ["Passementier", "13.99Z-B"],
      ["Pipier", "32.99Z-D"],
      ["Plasturgiste", "22.19Z-Z", "22.21Z-Z", "22.22Z-Z", "22.23Z-Z", "22.29A-Z", "22.29B-Z"],
      ["Podo-orthésiste", "32.50A-B"],
      ["Potier", "23.32Z-C", "23.41Z-Z"],
      ["Préfabricant en béton", "23.61Z-Z", "23.63Z-Z", "23.64Z-Z", "23.65Z-Z"],
      ["Prothésiste dentaire", "32.50A-A"],
      ["Rechapeur", "22.11Z-Z"],
      ["Relieur", "18.14Z-Z"],
      ["Rempailleur", "16.29Z-B"],
      ["Ressortier", "25.93Z-B"],
      ["Sabotier", "15.20Z-A"],
      ["Savonnier", "20.41Z-Z"],
      ["Scieur", "16.10A-Q", "16.10B-Z", "16.21Z-Z"],
      ["Sculpteur sur bois", "16.29Z-A"],
      ["Sculpteur sur pierre", "23.70Z-Z"],
      ["Sellier", "15.12Z-C"],
      ["Sérigraphe", "18.12Z-B", "25.61Z-A"],
      ["Souffleur de verre", "23.13Z-B"],
      ["Staffeur", "23.62Z-Z", "23.69Z-B"],
      ["Styliste", "14.13Z-A"],
      ["Tailleur", "14.13Z-C"],
      ["Tailleur de pierre", "23.70Z-Z"],
      ["Tailleur sur cristal", "23.13Z-C"],
      ["Tanneur", "15.11Z-Z"],
      ["Tapissier d'ameublement", "31.09A-Z"],
      ["Taxidermiste", "32.99Z-E"],
      ["Teinturier textile", "13.30Z-Z"],
      ["Tisserand", "13.20Z-A", "13.20Z-B", "13.20Z-C", "13.20Z-D"],
      ["Tôlier", "25.50B-Z"],
      ["Tonnelier", "16.24Z-B"],
      ["Tourneur fraiseur", "25.62B-Z"],
      ["Tourneur sur bois", "16.29Z-A"],
      ["Tréfileur", "24.34Z-Z", "25.93Z-A"],
      ["Tricoteur", "13.91Z-Z", "14.31Z-Z", "14.39Z-A", "14.39Z-B"],
      ["Tuilier", "23.32Z-B"],
      ["Vannier", "16.29Z-B", "31.09B-C"],
      ["Verrier", "23.11Z-Z", "23.13Z-A"],
      ["Vitrailliste", "23.19Z-A"],
      ["Voilier", "13.92Z-D"],
    ],
  },
  {
    famille: "Services",
    metiers: [
      ["Accordeur de pianos", "95.29Z-E"],
      ["Afficheur", "73.11Z-P"],
      ["Agent de propreté", "81.21Z-Z", "81.22Z-Z", "81.29B-P"],
      ["Ambulancier", "86.90A-Z"],
      ["Blanchisseur", "96.01A-Z", "96.01B-Q"],
      ["Chauffeur de taxi", "49.32Z-A"],
      ["Chauffeur VTC", "49.32Z-B"],
      ["Coiffeur", "96.02A-A"],
      ["Coiffeur à domicile", "96.02A-B"],
      ["Conditionneur", "82.92Z-Z"],
      ["Contrôleur technique automobile", "71.20A-Z"],
      ["Cordonnier", "95.23Z-Z"],
      ["Déménageur", "49.42Z-Z"],
      ["Dépanneur remorqueur", "52.21Z-P"],
      ["Dératiseur", "81.29A-Z"],
      ["Électricien automobile", "45.20A-D", "45.20B-E", "29.31Z-Z"],
      ["Esthéticien", "96.02B-A"],
      ["Esthéticien à domicile", "96.02B-B"],
      ["Étalagiste", "74.10Z-P"],
      ["Façonnier", "82.19Z-P"],
      ["Fleuriste", "47.76Z-P", "47.89Z-P"],
      ["Installateur d'alarmes", "80.20Z-P"],
      ["Maréchal-ferrant", "01.62Z-P"],
      ["Marionnettiste", "90.01Z-P"],
      ["Mécanicien automobile", "45.20A-A", "45.20A-B", "45.20B-A", "45.20B-B", "45.20B-C"],
      ["Mécanicien industriel", "33.11Z-Z", "33.12Z-B", "33.19Z-Z", "33.20B-Z"],
      ["Mécanicien moto", "45.40Z-P"],
      ["Photographe", "74.20Z-Q", "74.20Z-R", "74.20Z-S", "74.20Z-T"],
      ["Ramoneur", "81.22Z-Z"],
      ["Récupérateur", "38.31Z-A", "38.31Z-B", "38.32Z-A", "38.32Z-B"],
      ["Rémouleur", "95.29Z-A"],
      ["Réparateur d'articles de sport", "95.29Z-D"],
      ["Réparateur d'électroménager", "95.22Z-B"],
      ["Réparateur d'électronique", "95.12Z-Z", "95.21Z-Z", "33.13Z-Z"],
      ["Réparateur de machines agricoles", "33.12Z-A"],
      ["Réparateur de motoculture", "95.22Z-A"],
      ["Réparateur de vélos", "95.29Z-B"],
      ["Réparateur informatique", "95.11Z-Z"],
      ["Réparateur naval", "33.15Z-Z"],
      ["Restaurateur d'œuvres d'art", "90.03A-P"],
      ["Restaurateur de meubles", "95.24Z-Z"],
      ["Retoucheur", "95.29Z-C"],
      ["Teinturier pressing", "96.01B-R"],
      ["Thanatopracteur", "96.03Z-P"],
      ["Toiletteur", "96.09Z-P"],
      ["Vidangeur de fosses septiques", "37.00Z-P"],
    ],
  },
];

/** Tous les choix du bandeau, dans l'ordre où il les montre. */
export const METIERS: readonly string[] = [
  ...METIERS_DU_JARDIN,
  ...FAMILLES.flatMap((f) => f.metiers.map(([nom]) => nom)),
  AUTRE_METIER,
];

/** Ce qu'on lui dit d'un nom refusé, aux deux portes qui écrivent la colonne. */
export const REFUS_METIER = "Choisissez votre métier dans la liste.";

/**
 * CE QUI S'ÉCRIT EN BASE : un nom de la liste, `null` quand rien n'est choisi
 * (« Passer » à la création du compte ; Mon entreprise n'a pas de geste pour
 * revenir à « pas répondu »), `undefined` quand le nom n'est pas dans la liste
 * et se refuse. Les deux portes qui écrivent la colonne, la création du compte
 * et Mon entreprise, passent par ici : un écran resté ouvert sur une version
 * d'avant ne peut pas y faire entrer un métier que la liste ne connaît plus.
 */
export function metierEnBase(saisi: string | null | undefined): string | null | undefined {
  const propre = typeof saisi === "string" ? saisi.trim() : "";
  if (propre === "") return null;
  return METIERS.includes(propre) ? propre : undefined;
}
