import { getFournisseurLLM } from "../providers/llm/fabrique";
import type { ImagePourLecture } from "../providers/llm/interface";
import { lireReponseEtiquette, type EtiquetteLue } from "@/lib/etiquette-lue";

/**
 * Lire l'étiquette d'une plante photographiée en pépinière (sa planche du
 * 27 décembre 2026, choix A : `src/lib/etiquette-lue.ts` dit pourquoi seul le
 * nom, le pot, la taille et la référence comptent). Même patron que
 * `lire-devis-fournisseur.ts` : sans lecture, la raison, que l'écran dit.
 */

const SYSTEME = `Tu lis l'étiquette d'une plante ou d'un article photographiée chez un pépiniériste ou un fournisseur, pour un artisan paysagiste.
Tu réponds UNIQUEMENT par un objet JSON, sans phrase avant ni après, sans balises de code :
{"designation": string|null, "contenant": string|null, "taille": string|null, "reference": string|null, "prix_public_ttc": string|null}
Règles :
- designation : le nom imprimé de la plante ou de l'article, variété comprise (par exemple « Photinia x fraseri 'Red Robin' »), sans le contenant ni la taille.
- contenant : le contenant tel qu'il est imprimé (par exemple « C10L », « 3L », « Motte »), sinon null.
- taille : la taille telle qu'elle est imprimée (par exemple « 080/100 », « 60-80 cm », « 8/10 »), sinon null.
- reference : le code de l'article s'il est imprimé, sinon le nombre sous le code-barres, sinon null.
- prix_public_ttc : le prix de vente imprimé sur l'étiquette, avec la virgule ou le point tel quel, sinon null.
- Tu ne DEVINES jamais : une valeur illisible ou absente vaut null. Tu ne CALCULES rien.`;

const CONSIGNE = "Lis cette étiquette et rends l'objet JSON demandé.";

/** Une étiquette tient en quelques dizaines de jetons : la place ne rallonge que l'attente. */
const PLACE_DE_LETIQUETTE = 400;

export async function lireEtiquette(photo: ImagePourLecture): Promise<{ ok: true; etiquette: EtiquetteLue } | { ok: false; raison: string }> {
  const fournisseur = getFournisseurLLM();
  if (!fournisseur.lireImages) return { ok: false, raison: "La lecture automatique n’est pas disponible ici." };
  const r = await fournisseur.lireImages(SYSTEME, CONSIGNE, [photo], { maxTokens: PLACE_DE_LETIQUETTE });
  if (!r.succes) return { ok: false, raison: r.erreur.message };
  const etiquette = lireReponseEtiquette(r.texte);
  return etiquette ? { ok: true, etiquette } : { ok: false, raison: "Cause n’a pas lu de nom sur cette étiquette. Reprenez-la de plus près, bien droite." };
}
