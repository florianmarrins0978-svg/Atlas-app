// Lire les mesures d'un chantier — hauteur, diamètre, longueur de haie —
// dans ce qui a été dit ou répondu.
//
// **Un seul vocabulaire, un seul endroit.** Trois modules avaient besoin de la
// même chose et l'auraient réécrite chacun à sa façon : celui qui décide s'il
// faut poser la question, celui qui range le prix dans la bonne case de la
// grille, et celui qui rapproche deux chantiers comparables. Deux lectures
// différentes du même « ⌀ 70 » auraient fait poser une question déjà répondue,
// ou ranger un prix dans la case d'à côté (`CLAUDE.md` §3).
//
// **Ce module ne devine rien.** Il rend `null` quand le texte ne porte pas la
// mesure. Un arbre « assez gros » n'a pas de diamètre, et lui en attribuer un
// mettrait un prix dans une case que le patron n'a jamais choisie.

/**
 * Le diamètre, en centimètres.
 *
 * Reconnaît ce qu'une dictée et une réponse produisent réellement :
 * « ⌀ 70 cm », « Ø70 », « diamètre 70 », « diamètre de 70 cm », « 70 cm de
 * diamètre ». Pas de mètres : personne n'annonce un tronc en mètres.
 */
const DIAMETRE = [
  /(?:⌀|Ø)\s*(\d{1,3})/i,
  // « centimètres » en toutes lettres autant que « cm » : une dictée dit
  // « quatre-vingt-dix centimètres de diamètre », pas « 90 cm ».
  //
  // **Avant « diamètre 70 »** : le nombre qui PRÉCÈDE « de diamètre » lui
  // appartient, celui qui suit appartient à autre chose. Le texte d'une ligne
  // dictée colle sa description à sa quantité, « 65 cm de diamètre 1 arbre »,
  // et l'ordre inverse y lisait un tronc de 1 cm (15 décembre 2026).
  /(\d{1,3})\s*(?:cm|centim[èe]tres?)\s*de\s*diam[èe]tre/i,
  /diam[èe]tre\s*(?:de\s*)?(\d{1,3})/i,

  // ─── DEUX TOURNURES DE MÉTIER, et deux seulement ────────────────────────
  //
  // **Sa convention du 31 août 2026 :** *« quand une mesure en centimètres est
  // donnée pour une souche ou un arbre dans certaines formulations métier,
  // elle doit être interprétée comme un diamètre. »*
  //
  //   « dessouchage de deux souches de 60 cm »   → 60 cm de diamètre
  //   « un chêne de 60 cm au pied »              → 60 cm de diamètre
  //
  // Sur un chantier, personne ne dit « une souche de soixante centimètres de
  // diamètre » : on dit « une souche de soixante ». Exiger le mot « diamètre »
  // revenait à reposer une question à laquelle il venait de répondre.
  //
  // **Et il a posé la borne lui-même :** *« ne généralise pas aveuglément
  // toute mesure en cm trouvée dans une phrase. »* Ces deux motifs-ci sont donc
  // ancrés — l'un sur le mot « souche », l'autre sur « au pied ». Une mesure en
  // centimètres qui flotte ailleurs dans la phrase n'est toujours pas un
  // diamètre.
  //
  // **Le refus explicite compte autant que la lecture.** « 60 cm de
  // circonférence au pied » ne devient PAS un diamètre : le tour d'un tronc
  // fait π fois son diamètre, et confondre les deux triplerait la case de sa
  // grille. Sa règle : *« si le contexte indique clairement une autre mesure,
  // respecte ce qui est dit. »*
  /souches?\s+(?:de\s+)?(\d{1,3})\s*(?:cm|centim[èe]tres?)(?!\s*de\s*(?:circonf|haut|long|large))/i,
  /(\d{1,3})\s*(?:cm|centim[èe]tres?)\s+au\s+pied/i,

  // **L'UNITÉ EST FACULTATIVE dans ces deux contextes** — sa précision du
  // 31 août au soir : *« quand je dis "une souche de 60", cela signifie une
  // souche de 60 cm de diamètre. »* Il ne prononce pas « centimètres », et
  // exiger le mot revenait à jeter la mesure qu'il venait de donner.
  //
  // **Trois refus rendent la lecture sûre, et ils sont tous dans le motif :**
  //
  //   1. une AUTRE unité — « une souche de 2 m » n'est pas 2 cm de diamètre ;
  //   2. une autre MESURE nommée — circonférence, hauteur, longueur, largeur ;
  //   3. la QUANTITÉ — « deux souches » s'écrit « 2 souches », et le nombre est
  //      AVANT le mot. Le motif l'exige APRÈS : « deux souches » ne donne donc
  //      aucun diamètre, ce qui est exactement ce qu'il demande.
  /souches?\s+de\s+(\d{1,3})\b(?!\s*(?:m|m[èe]tres?|mm|km|ml|t|tonnes?)\b)(?!\s*(?:cm|centim[èe]tres?)?\s*de\s*(?:circonf|haut|long|large|p[ée]rim))/i,
  /\b(\d{1,3})\b(?!\s*(?:m|m[èe]tres?|mm|km|ml|t|tonnes?)\b)(?!\s*(?:cm|centim[èe]tres?)?\s*de\s*(?:circonf|haut|long|large|p[ée]rim))\s*(?:cm|centim[èe]tres?)?\s+au\s+pied/i,
];

/**
 * La hauteur, en mètres.
 *
 * « 20 m de haut », « 20 mètres de haut », « hauteur 20 m », « haut de 20 m ».
 *
 * **La virgule est acceptée** — « 12,5 m » — parce qu'un élagueur l'écrit
 * ainsi. Le point aussi, parce qu'un clavier de téléphone le propose d'abord.
 */
const HAUTEUR = [
  /(\d{1,2}(?:[.,]\d)?)\s*m(?:[èe]tres?)?\s*de\s*haut/i,
  /hauteur\s*(?:de\s*)?(\d{1,2}(?:[.,]\d)?)/i,
  /haut(?:eur)?\s*(?:de\s*)?(\d{1,2}(?:[.,]\d)?)\s*m/i,
];

// --- Les nombres dictés s'écrivent en toutes lettres ----------------------
//
// **Ce n'est pas un raffinement, c'est le cas ordinaire.** Le patron ne tape
// pas, il parle : sa dictée de référence dit « un chêne mort de **vingt**
// mètres de haut », jamais « 20 m ». Une lecture qui n'accepte que les chiffres
// ne trouve donc à peu près jamais la hauteur — elle repose la question qu'il
// vient de répondre, et la case de sa grille reste introuvable.
//
// La transcription rend parfois des chiffres (« 20 m »), parfois des lettres,
// selon le service et la phrase. Les deux doivent marcher.

const UNITES: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9,
  dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16,
};

// « soixante-dix » et « quatre-vingt-dix » ne figurent pas ici : ils se
// composent tout seuls (60 + 10, 80 + 10), comme « quatre-vingt-douze » (92).
const DIZAINES: Record<string, number> = {
  vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60,
};

const MOTS_NOMBRES = [...Object.keys(UNITES), ...Object.keys(DIZAINES), "cent", "cents"];

/**
 * Somme d'une suite de mots-nombres.
 *
 * « soixante-dix » → 70 et « quatre-vingt-douze » → 92 se composent d'eux-mêmes.
 * **Sauf « quatre-vingt », qui MULTIPLIE** : additionner donnerait 24 au lieu de
 * 80, et un tronc de 24 cm rangé dans la case des 80 cm est un prix faux
 * présenté comme une décision.
 */
function valeurDesMots(mots: readonly string[]): number | null {
  let valeur = 0;
  let vu = false;
  for (let i = 0; i < mots.length; i++) {
    const mot = mots[i];
    if (mot === "et") continue;

    if (mot === "quatre" && (mots[i + 1] === "vingt" || mots[i + 1] === "vingts")) {
      valeur += 80;
      vu = true;
      i++;
      continue;
    }
    if (mot === "cent" || mot === "cents") {
      valeur = (valeur || 1) * 100;
      vu = true;
      continue;
    }
    const n = UNITES[mot] ?? DIZAINES[mot];
    if (n === undefined) return null;
    valeur += n;
    vu = true;
  }
  return vu && valeur > 0 ? valeur : null;
}

/**
 * Récrit en chiffres les seules suites de mots-nombres, et rien d'autre.
 *
 * **Le motif énumère les mots-nombres au lieu de prendre « des lettres ».** Une
 * première version attrapait toute suite de mots, constatait que « un chêne
 * mort à abattre » n'était pas un nombre, et renonçait — y compris sur le
 * « vingt » qui suivait. Résultat : la hauteur dictée restait invisible, et la
 * question était reposée à chaque fois.
 */
const SUITE_DE_NOMBRES = new RegExp(
  `\\b(?:${MOTS_NOMBRES.join("|")})(?:[\\s-]+(?:et[\\s-]+)?(?:${MOTS_NOMBRES.join("|")}))*\\b`,
  "gi"
);

/**
 * Les nombres écrits en toutes lettres, remplacés par leurs chiffres.
 *
 * **Exportée pour `libelle-client.ts`**, qui doit reconnaître « deux souches »
 * comme la quantité 2 déjà rangée en colonne. Recopier là-bas le vocabulaire
 * des mots-nombres en ferait une seconde source, que le §3 de `CLAUDE.md`
 * interdit : deux listes finissent toujours par diverger.
 */
export function enChiffres(texte: string): string {
  return texte.replace(SUITE_DE_NOMBRES, (groupe) => {
    const valeur = valeurDesMots(groupe.toLowerCase().split(/[\s-]+/));
    return valeur === null ? groupe : String(valeur);
  });
}

function premiereMesure(texte: string, motifs: readonly RegExp[]): number | null {
  // Les chiffres d'abord, sur le texte tel quel : si la transcription les a
  // écrits, aucune récriture ne peut les abîmer.
  for (const source of [texte, enChiffres(texte)]) {
    for (const motif of motifs) {
      const trouve = motif.exec(source);
      if (!trouve) continue;
      const valeur = Number(trouve[1].replace(",", "."));
      if (Number.isFinite(valeur) && valeur > 0) return valeur;
    }
  }
  return null;
}

/** Le diamètre du tronc en cm, lu dans un texte. `null` s'il n'y est pas. */
/**
 * LA CIRCONFÉRENCE, parce que c'est ÇA qu'on mesure sur un tronc debout.
 *
 * **Sa dictée du 7 septembre 2026, et sa colère avec :** *« je lui ai dit un
 * chêne mort à démonter, hauteur 20 m de haut et 60 cm de circonférence —
 * regarde encore ce qu'il me sort ! Ça ne fonctionne vraiment pas, c'est une
 * catastrophe !! »* L'écran lui redemandait le diamètre du tronc.
 *
 * ─── LE REFUS ÉTAIT JUSTE, ET C'ÉTAIT QUAND MÊME UN DÉFAUT ────────────────
 *
 * Le depôt refusait expressément « 60 cm de circonférence » comme diamètre —
 * sa règle du 31 août, et elle a évité le pire : confondre les deux TRIPLE la
 * mesure, et range le prix trois cases plus loin.
 *
 * Mais refuser n'était que la moitié du travail. **Sur un tronc debout, on ne
 * mesure pas un diamètre : on passe un mètre ruban autour.** La circonférence
 * est ce qu'un élagueur relit sur son ruban, et la jeter revient à lui
 * redemander une mesure qu'il vient de donner.
 *
 * **Ce n'est pas une devinette, c'est une division.** Un tronc est rond :
 * `diamètre = circonférence / π`. 60 cm de tour font 19 cm de tronc — et
 * l'écart avec 60 dit à quel point s'en passer coûtait cher.
 *
 * **Le diamètre dit explicitement l'emporte toujours** : la conversion n'est
 * qu'un dernier recours, jamais un arbitrage entre deux valeurs.
 */
const CIRCONFERENCE = [
  /circonf[ée]rence\s*(?:de\s*)?(\d{1,3})/i,
  /(\d{1,3})\s*(?:cm|centim[èe]tres?)\s+de\s+circonf[ée]rence/i,
  /(\d{1,3})\s*(?:cm|centim[èe]tres?)\s+de\s+(?:tour|p[ée]rim[èe]tre)/i,
];

/** La circonférence du tronc en centimètres, lue dans un texte. */
export function circonferenceLue(texte: string): number | null {
  return premiereMesure(texte, CIRCONFERENCE);
}

/**
 * Le diamètre du tronc en centimètres. `null` s'il n'est pas dans le texte.
 *
 * À défaut d'un diamètre dit, une circonférence en tient lieu — divisée par
 * π, jamais recopiée. Voir `CIRCONFERENCE` juste au-dessus.
 */
export function diametreLu(texte: string): number | null {
  const dit = premiereMesure(texte, DIAMETRE);
  if (dit !== null) return dit;
  const tour = circonferenceLue(texte);
  if (tour === null) return null;
  // Arrondi au centimètre : les tranches de sa grille se comptent en dizaines,
  // et prétendre à 19,0986 cm donnerait à croire à une précision qui n'existe
  // pas — un ruban posé sur une écorce ne rend pas le dixième.
  return Math.round(tour / Math.PI);
}

/** La hauteur de l'arbre en mètres, lue dans un texte. `null` s'il n'y est pas. */
export function hauteurLue(texte: string): number | null {
  return premiereMesure(texte, HAUTEUR);
}

/**
 * La hauteur de FÛT, en mètres : le bois qu'on fend, pas l'arbre entier.
 *
 * **Sa règle du 29 septembre 2026 :** *« la hauteur de l'arbre, ça n'a rien à
 * voir avec la fente du bois ; il faudrait qu'il demande quelle hauteur de
 * fût. »* Un chêne de 20 m peut n'avoir que 10 m de fût : le reste part au
 * broyeur.
 *
 * « 10 m de fût », « dix mètres de fût », « fût de 10 m », « hauteur de fût
 * 10 m ». **L'unité est exigée** : « on coupe le fût en 50 » donne la longueur
 * des bûches, en centimètres, et la prendre pour un fût de 50 m désignerait la
 * dernière case de sa grille. La transcription écrit parfois « fut » sans
 * accent : les deux se lisent.
 */
const FUT = [
  /(\d{1,2}(?:[.,]\d)?)\s*m(?:[èe]tres?)?\s*de\s*f[ûu]t\b/i,
  /f[ûu]t\s*(?:de\s*)?(\d{1,2}(?:[.,]\d)?)\s*m(?:[èe]tres?)?\b/i,
  /hauteur\s*de\s*f[ûu]t\s*(?:de\s*)?(\d{1,2}(?:[.,]\d)?)\s*m(?:[èe]tres?)?\b/i,
];

/** La hauteur de fût en mètres, lue dans un texte. `null` s'il n'y est pas. */
export function futLu(texte: string): number | null {
  return premiereMesure(texte, FUT);
}

export type MesuresArbre = { hauteurM: number | null; diametreCm: number | null };

/**
 * Ce qu'on sait des dimensions de l'arbre sur ce chantier.
 *
 * **Les réponses du patron l'emportent sur la dictée**, et l'ordre des sources
 * le dit : il a pu corriger à l'arrêt d'avant-chiffrage ce que la transcription
 * avait mal entendu — « soixante-dix » devenant « 17 » est le genre d'accident
 * qu'une dictée produit, et sa réponse est ce qu'il a voulu dire.
 *
 * @param reponses  Les réponses données à l'arrêt, la plus fiable en premier.
 * @param textes    Les libellés des prestations, tels que dictés.
 */
export function mesuresArbre(reponses: readonly string[], textes: readonly string[]): MesuresArbre {
  const sources = [...reponses, ...textes];
  let hauteurM: number | null = null;
  let diametreCm: number | null = null;
  for (const source of sources) {
    if (hauteurM === null) hauteurM = hauteurLue(source);
    if (diametreCm === null) diametreCm = diametreLu(source);
  }
  return { hauteurM, diametreCm };
}

/**
 * La longueur d'une haie, en mètres linéaires.
 *
 * « 20 ml », « 20 m linéaires », « vingt mètres de long », « longueur 20 ». Même
 * vocabulaire que la question posée à l'arrêt d'avant-chiffrage, pour la même
 * raison que la hauteur : deux lectures différentes feraient poser une question
 * déjà répondue, ou chercher un prix dans une case qui n'existe pas.
 *
 * **Ne confond pas avec la hauteur d'un arbre.** « 20 mètres de haut » n'est pas
 * une longueur de haie — c'est le piège de sa dictée du 5 août, où « vingt
 * mètres » figure DEUX FOIS, pour la haie et pour le chêne.
 */
const LONGUEUR = [
  /(\d{1,4}(?:[.,]\d)?)\s*ml\b/i,
  /(\d{1,4}(?:[.,]\d)?)\s*m(?:[èe]tres?)?\s*(?:lin[ée]aires?|de\s*long\b)/i,
  /longueur\s*(?:de\s*)?(\d{1,4}(?:[.,]\d)?)/i,
];

export function longueurHaieLue(texte: string): number | null {
  return premiereMesure(texte, LONGUEUR);
}

/**
 * Le poids des grumes à enlever, en tonnes.
 *
 * **Sa réponse du 9 août 2026**, à la question laissée ouverte la veille : les
 * grumes se facturent **à la tonne**. La grille passe donc d'un forfait à un
 * prix unitaire, et il faut un tonnage pour l'appliquer — exactement comme la
 * longueur pour la haie.
 *
 * « 3 tonnes », « 3 t », « 2,5 tonnes », « trois tonnes », « 8 T de grumes ».
 *
 * **Le `t` seul exige une frontière de mot ET un chiffre devant**, sinon il
 * attraperait le « t » de n'importe quoi. Et il ne doit surtout pas confondre
 * avec un tarif : `\d+\s*t\b` sur « 250 € » ne matche pas, mais sur une phrase
 * comme « 3 troncs » il matcherait sans le `\b` après le `t`.
 */
const TONNAGE = [
  /(\d{1,4}(?:[.,]\d{1,2})?)\s*tonnes?\b/i,
  /(\d{1,4}(?:[.,]\d{1,2})?)\s*t\b(?!\w)/i,
  /tonnage\s*(?:de\s*)?(\d{1,4}(?:[.,]\d{1,2})?)/i,
];

export function tonnageLu(texte: string): number | null {
  return premiereMesure(texte, TONNAGE);
}
