/**
 * LES MOTS QU'ON SOUFFLE À LA TRANSCRIPTION AVANT QU'ELLE ÉCOUTE.
 *
 * **Sa colère du 28 août 2026 :** *« je lui ai dit désherbage mais il comprend
 * mal, il m'énerve »*. La dictée avait écrit « herbages ». Ce n'est pas une
 * panne : c'est une transcription qui ne sait pas de quel métier on parle, et
 * qui choisit le mot le plus courant de la langue.
 *
 * **Atlas connaissait pourtant son vocabulaire** — `termes_metier`, ses mots à
 * lui (`mots_catalogue`), ses corrections — mais il ne servait qu'APRÈS, à la
 * lecture du texte. La transcription, elle, écoutait sans rien savoir. Une
 * connaissance qui arrive après le mot mal entendu n'a jamais servi à rien.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **CE QUE CE FICHIER N'EST PAS.** Ce n'est pas une donnée de l'application :
 * aucun de ces mots n'entre dans un devis, un prix, ni une prestation. C'est un
 * INDICE donné au transcripteur — « attends-toi à entendre ces mots-là » —, et
 * il ne peut rien produire tout seul. La règle du §4 (« ne jamais inventer une
 * prestation ») n'est pas touchée : elle interdit d'écrire ce qu'on n'a pas
 * relevé, pas d'écouter mieux.
 */

/**
 * Le fond de langue d'un paysagiste, pour que la première dictée marche.
 *
 * **Pourquoi une liste posée ici plutôt qu'un écran à remplir.** Sans elle, il
 * faudrait qu'il tape quarante mots dans les Réglages avant que sa première
 * phrase soit comprise — et il n'a pas ouvert Atlas pour saisir du vocabulaire.
 * Ses mots à lui s'y ajoutent (`termes_metier`, `mots_catalogue`) et passent
 * DEVANT : ce sont eux qu'il faut sauver quand la place manque.
 *
 * **L'ORDRE EST UNE PRIORITÉ, et il est mesuré** (21 décembre 2026 : les 65
 * phrases de `scripts/_phrases-du-metier.ts`, dites par deux voix de
 * synthèse, transcrites par Whisper). L'ancienne liste ne portait aucun des
 * mots mal entendus : 154 mots justes sur 189 avec elle, 180 avec celle-ci, et
 * aucun mot juste devenu faux. La seconde voix rend 173 avec l'une comme avec
 * l'autre, mot pour mot : la liste ne l'aide pas, et ne la gêne pas. En tête
 * vont donc :
 *
 * 1. « désherbage », entendu « herbages » dans SA voix le 28 août 2026 ;
 * 2. les mots que Whisper écrivait faux avec l'ancienne liste (« boulot » pour
 *    bouleau, « Fautigna » pour photinia, « l'embourde » pour lambourde), du
 *    plus courant dans un devis au plus rare ;
 * 3. puis l'ancienne liste. L'indice dépasse les 223 jetons que Whisper
 *    écoute, et c'est elle qui tombe (`construireIndiceDictee`) : électrovanne,
 *    tuyère ou gazon sortent de la fenêtre et restent écrits juste, avec les
 *    deux voix.
 */
export const MOTS_DU_METIER = [
  "désherbage",
  "photinia",
  "troène",
  "buis",
  "if",
  "bouleau",
  "frêne",
  "pin",
  "saule",
  "platane",
  "noisetier",
  "saule pleureur",
  "hêtre pourpre",
  "houppier",
  "haubanage",
  "étêtage",
  "lambourde",
  "plots",
  "drain",
  "acier corten",
  "défeutrage",
  "bruyère",
  "pittosporum",
  "éléagnus",
  "escallonia",
  "abélia",
  "weigela",
  "céanothe",
  "choisya",
  "osmanthe",
  "berbéris",
  "cotonéaster",
  "griselinia",
  "séquoia",
  "liquidambar",
  "paulownia",
  "désherbant",
  "débroussaillage",
  "tonte",
  "taille",
  "taille de haie",
  "élagage",
  "abattage",
  "dessouchage",
  "rognage",
  "paillage",
  "scarification",
  "regarnissage",
  "engazonnement",
  "massif",
  "vivaces",
  "arbustes",
  "haie",
  "charmille",
  "thuya",
  "laurier",
  "gazon",
  "pelouse",
  "allée",
  "bordure",
  "clôture",
  "terrasse",
  "arrosage automatique",
  "arroseur",
  "turbine",
  "tuyère",
  "électrovanne",
  "nourrice",
  "programmateur",
  "goutte-à-goutte",
  "chalumeau",
  "thermique",
  "évacuation des déchets verts",
  "déchetterie",
  "broyage",
  "mètre linéaire",
  "mètre carré",
] as const;

/**
 * Ce qu'on souffle au transcripteur, borné.
 *
 * **Whisper n'écoute que la FIN de l'indice** : ses 223 derniers jetons
 * (`prompt_tokens[-(n_ctx // 2 - 1):]`, dans `whisper/decoding.py`). Ce
 * fichier a cru l'inverse jusqu'au 16 décembre 2026 et posait SES mots en
 * tête : ses cartes, puis les termes du métier, puis le fond de langue font au
 * moins 282 jetons, et c'étaient donc ses mots à lui qui tombaient les
 * premiers, sans un mot d'erreur. Mesuré avec le découpeur de Whisper
 * (`docs/la-dictee-entend-mieux.md`).
 *
 * Deux cents mots au plus restent la borne de taille : au-delà, l'envoi
 * grossit pour des mots que Whisper n'entendra de toute façon pas.
 */
export const MAX_MOTS_INDICE = 200;

export function construireIndiceDictee(sesMots: readonly string[] = []): string {
  const vus = new Set<string>();
  const retenus: string[] = [];
  // **Ses mots d'abord** dans le tri : si la place manque, c'est le fond de
  // langue qu'on sacrifie, jamais ce qu'il a pris la peine d'apprendre à Cause.
  for (const mot of [...sesMots, ...MOTS_DU_METIER]) {
    const propre = mot.trim();
    if (!propre) continue;
    const cle = propre.toLowerCase();
    if (vus.has(cle)) continue;
    vus.add(cle);
    retenus.push(propre);
    if (retenus.length >= MAX_MOTS_INDICE) break;
  }
  if (retenus.length === 0) return "";
  // **Et à l'envers dans la phrase** : ce qui compte le plus s'écrit en
  // dernier, là où Whisper écoute. Quand l'indice déborde, c'est le début qui
  // tombe, donc le fond de langue.
  // Une phrase, pas une liste : les transcripteurs attendent un texte
  // d'exemple, et une énumération sèche les guide moins bien.
  return `Vocabulaire attendu (travaux paysagers) : ${[...retenus].reverse().join(", ")}.`;
}
