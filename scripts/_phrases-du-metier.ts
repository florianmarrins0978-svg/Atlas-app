/**
 * Des phrases de devis comme il les dicte, et les mots que la transcription
 * doit rendre écrits juste. Lues par `verifier-vocabulaire-dictee.mts`.
 *
 * **Sa demande du 16 décembre 2026 :** *« teste d'autres mots et corrige les
 * mots qu'il comprend mal ; essaye d'en tester un maximum »*. Le premier essai
 * en voix avait rendu « Fautigna » pour photinia et « boulot » pour bouleau.
 *
 * Un mot attendu peut porter des variantes séparées par « | » ; un pluriel en
 * s ou x est accepté. Les accents comptent : « erable » s'afficherait faux.
 */
export type PhraseDuMetier = { dit: string; mots: string[] };

export const PHRASES_DU_METIER: PhraseDuMetier[] = [
  // Les arbres
  { dit: "Abattage d'un bouleau de quarante centimètres, avec évacuation des grumes.", mots: ["bouleau", "grume", "40"] },
  { dit: "Démontage par rétention d'un chêne de soixante-dix centimètres au-dessus de la véranda.", mots: ["rétention", "chêne", "70", "véranda"] },
  { dit: "Élagage d'un frêne et d'un érable en bordure de propriété.", mots: ["élagage", "frêne", "érable"] },
  { dit: "Taille douce de deux tilleuls et d'un platane.", mots: ["taille douce", "tilleul", "platane"] },
  { dit: "Abattage de trois peupliers et d'un saule pleureur au fond du terrain.", mots: ["peuplier", "saule pleureur"] },
  { dit: "Réduction de houppier sur un charme et un hêtre pourpre.", mots: ["houppier", "charme", "hêtre pourpre"] },
  { dit: "Élagage d'un marronnier et d'un noyer, branches mortes à retirer.", mots: ["marronnier", "noyer"] },
  { dit: "Abattage d'un cerisier, d'un pommier et d'un prunier malades.", mots: ["cerisier", "pommier", "prunier"] },
  { dit: "Taille d'un olivier et d'un magnolia dans la cour.", mots: ["olivier", "magnolia"] },
  { dit: "Démontage d'un cèdre, d'un épicéa et d'un mélèze.", mots: ["cèdre", "épicéa", "mélèze"] },
  { dit: "Abattage de deux pins sylvestres et d'un sapin planté trop près de la maison.", mots: ["pin sylvestre", "sapin"] },
  { dit: "Taille d'un if, d'un séquoia et d'un ginkgo biloba.", mots: ["if", "séquoia", "ginkgo"] },
  { dit: "Élagage d'un liquidambar, d'un paulownia et d'un catalpa.", mots: ["liquidambar", "paulownia", "catalpa"] },
  { dit: "Abattage d'un robinier faux-acacia et d'un mimosa gelé.", mots: ["robinier", "acacia", "mimosa"] },
  { dit: "Taille d'un figuier, d'un noisetier et d'un sorbier des oiseleurs.", mots: ["figuier", "noisetier", "sorbier"] },
  { dit: "Abattage d'un aulne, d'un orme et d'un eucalyptus.", mots: ["aulne", "orme", "eucalyptus"] },
  { dit: "Taille d'un albizia, d'un palmier et d'un prunus.", mots: ["albizia", "palmier", "prunus"] },
  // Les haies et les arbustes
  { dit: "Taille de haie de photinia, quarante mètres linéaires, deux faces et le dessus.", mots: ["photinia", "40", "mètre linéaire"] },
  { dit: "Taille d'une haie de laurier-palme et d'une haie de laurier-cerise.", mots: ["laurier palme", "laurier cerise"] },
  { dit: "Taille de la haie de troène et de la charmille côté rue.", mots: ["troène", "charmille"] },
  { dit: "Taille d'une haie de thuya et de cyprès de Leyland, hauteur deux mètres.", mots: ["thuya", "cyprès de leyland"] },
  { dit: "Plantation d'une haie de fusains, d'éléagnus et de pyracanthas.", mots: ["fusain", "éléagnus|elaeagnus", "pyracantha"] },
  { dit: "Arrachage des berbéris et des cotonéasters le long de l'allée.", mots: ["berbéris", "cotonéaster"] },
  { dit: "Plantation d'abélias, d'escallonias et d'osmanthes.", mots: ["abélia", "escallonia", "osmanthe"] },
  { dit: "Taille des buis en boule et du chèvrefeuille sur la pergola.", mots: ["buis", "chèvrefeuille", "pergola"] },
  { dit: "Taille des forsythias, des lilas et des hortensias après floraison.", mots: ["forsythia", "lilas", "hortensia"] },
  { dit: "Taille des rosiers, de la lavande et du laurier-rose.", mots: ["rosier", "lavande", "laurier rose"] },
  { dit: "Arrachage d'un massif de bambous traçants avec pose d'une barrière anti-rhizome.", mots: ["bambou", "traçant", "anti rhizome|antirhizome"] },
  { dit: "Plantation de cornouillers, de weigelas et de spirées.", mots: ["cornouiller", "weigela", "spirée"] },
  { dit: "Plantation de céanothes, de pittosporums et de choisyas.", mots: ["céanothe", "pittosporum", "choisya"] },
  { dit: "Plantation d'une haie de griselinia, de viornes et de bruyères.", mots: ["griselinia", "viorne", "bruyère"] },
  // Le sol, le gazon, les allées
  { dit: "Dessouchage de quatre souches à la rogneuse, profondeur vingt centimètres.", mots: ["dessouchage", "souche", "rogneuse", "20"] },
  { dit: "Scarification et défeutrage de la pelouse, puis regarnissage.", mots: ["scarification", "défeutrage", "regarnissage"] },
  { dit: "Engazonnement de cent cinquante mètres carrés, avec décompactage et nivellement.", mots: ["engazonnement", "150", "décompactage", "nivellement"] },
  { dit: "Pose de gazon en rouleau sur quatre-vingts mètres carrés.", mots: ["gazon en rouleau", "80"] },
  { dit: "Apport de terre végétale, de terreau et de compost, six mètres cubes.", mots: ["terre végétale", "terreau", "compost", "6|six", "mètre cube|m³|m3"] },
  { dit: "Paillage en BRF et pose d'une toile de paillage sous les massifs.", mots: ["paillage", "brf", "toile"] },
  { dit: "Pose de géotextile et de gravillons sur l'allée, avec bordurette acier.", mots: ["géotextile", "gravillon", "bordurette"] },
  { dit: "Pose de volige en acier Corten pour délimiter les massifs.", mots: ["volige", "corten"] },
  { dit: "Allée en concassé et tout-venant compacté, puis stabilisé renforcé.", mots: ["concassé", "tout venant", "stabilisé"] },
  { dit: "Terrasse en béton désactivé, vingt-cinq mètres carrés.", mots: ["béton désactivé", "25"] },
  { dit: "Pose de pavés autobloquants et de dalles sur plots.", mots: ["pavé autobloquant", "dalle", "plot"] },
  { dit: "Terrasse en lames composites sur lambourdes, trente mètres carrés.", mots: ["lame composite", "lambourde", "30"] },
  { dit: "Pose de pas japonais en ardoise dans la pelouse.", mots: ["pas japonais", "ardoise"] },
  // Clôtures, maçonnerie, eau
  { dit: "Pose de clôture en panneaux rigides, cinquante mètres linéaires, avec occultation.", mots: ["panneau rigide", "50", "occultation"] },
  { dit: "Pose de grillage simple torsion et d'un portillon.", mots: ["grillage", "simple torsion", "portillon"] },
  { dit: "Montage de gabions et d'un muret en pierres sèches.", mots: ["gabion", "muret", "pierre sèche"] },
  { dit: "Enrochement du talus et pose d'un drain avec regard de visite.", mots: ["enrochement", "talus", "drain", "regard"] },
  { dit: "Pose d'un caniveau à grille et d'une géomembrane pour le bassin.", mots: ["caniveau", "géomembrane", "bassin"] },
  // L'arrosage
  { dit: "Arrosage automatique : six tuyères, quatre turbines et deux électrovannes.", mots: ["arrosage automatique", "tuyère", "turbine", "électrovanne"] },
  { dit: "Pose d'un programmateur, d'une nourrice et d'un goutte-à-goutte pour les massifs.", mots: ["programmateur", "nourrice", "goutte à goutte"] },
  { dit: "Raccordement en polyéthylène avec un collier de prise en charge.", mots: ["polyéthylène", "collier de prise en charge"] },
  // L'évacuation, le matériel, les gestes
  { dit: "Évacuation des déchets verts en déchetterie, une benne de dix mètres cubes.", mots: ["déchet vert", "déchetterie|déchèterie", "benne", "10"] },
  { dit: "Broyage des rémanents sur place, le broyat est laissé en paillage.", mots: ["broyage", "rémanent", "broyat"] },
  { dit: "Location d'une nacelle et d'un grimpeur-élagueur pour la journée.", mots: ["nacelle", "grimpeur élagueur"] },
  { dit: "Location d'une mini-pelle et d'un dumper pour deux jours.", mots: ["mini pelle|minipelle", "dumper"] },
  { dit: "Passage de la motobineuse et de la tarière pour les trous de plantation.", mots: ["motobineuse", "tarière"] },
  { dit: "Désherbage thermique des allées et tonte en mulching.", mots: ["désherbage thermique", "mulching"] },
  { dit: "Ramassage des feuilles au souffleur et taille au taille-haie.", mots: ["ramassage", "souffleur", "taille haie"] },
  { dit: "Haubanage du houppier d'un tilleul et étêtage d'un saule.", mots: ["haubanage", "houppier", "tilleul", "étêtage", "saule"] },
  { dit: "Échenillage d'un pin et traitement contre la pyrale du buis.", mots: ["échenillage", "pin", "pyrale", "buis"] },
  // Les nombres et l'argent
  { dit: "Total quatre mille deux cent cinquante euros hors taxe, TVA à dix pour cent.", mots: ["4250", "hors taxe|ht", "tva", "10"] },
  { dit: "Main d'œuvre, deux jours à deux hommes, trois cent quatre-vingt-dix euros la journée.", mots: ["main d'œuvre|main d'oeuvre", "390"] },
  { dit: "Fourniture de vingt-cinq arbustes en conteneur de trois litres, quatorze euros pièce.", mots: ["25", "conteneur", "3|trois", "14"] },
  { dit: "Taille de haie, douze mètres linéaires, à neuf euros quatre-vingt-dix le mètre.", mots: ["12", "9,90|9.90|9,9"] },
];

function normaliser(texte: string): string {
  return texte
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[-‐‑–—]/g, " ")
    // « 4 250 », « 4.250 », « 4 250 » : un seul nombre.
    .replace(/(\d)[\s\u00a0\u202f.](?=\d{3}(?!\d))/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
const sansAccents = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "");
const echapper = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Le mot attendu est-il écrit dans ce texte ? « accent » : seulement à un accent près. */
export function motEntendu(texte: string, attendu: string): "oui" | "accent" | "non" {
  const t = normaliser(texte);
  const variantes = attendu.split("|").map(normaliser);
  // Chaque mot peut prendre sa marque de pluriel : « terres végétales » se lit
  // comme « terre végétale » sur un devis. Le mot attendu s'écrit donc au
  // singulier, et seul un mot mal ÉCRIT compte comme mal entendu.
  const motif = (v: string) => {
    const mots = v.split(" ").map((m) => `${echapper(m)}(?:s|x)?`).join(" ");
    // Un nombre peut coller à son unité (« 70cm ») et porter des centimes
    // nuls (« 4 250,00 ») : seul un chiffre de plus en ferait un autre nombre.
    const fin = /^\d/.test(v) ? "(?:[.,]0+)?(?![\\p{N}]|[.,]\\p{N})" : "(?![\\p{L}\\p{N}])";
    return new RegExp(`(?<![\\p{L}\\p{N}])${mots}${fin}`, "u");
  };
  if (variantes.some((v) => motif(v).test(t))) return "oui";
  if (variantes.some((v) => motif(sansAccents(v)).test(sansAccents(t)))) return "accent";
  return "non";
}
