import { getFournisseurLLM } from "../providers/llm/fabrique";
import type { ImagePourLecture } from "../providers/llm/interface";
import { lireReponseDevisFournisseur, reunirLesPages, type DevisLu, type LectureDuDevis } from "@/lib/devis-fournisseur-lu";
import type { RubriqueAchat } from "@/lib/prix-achat";

/**
 * Lire un devis reçu d'un fournisseur ou d'un partenaire, en photo ou en PDF,
 * sa demande du 19 octobre 2026. Une facture se lit de la même façon, totaux
 * compris (23 octobre 2026). Et, depuis sa planche du 19 novembre 2026, celui
 * qui l'a émis : son nom, son mail et son téléphone, pour créer sa fiche ou le
 * reconnaître. Même patron que `lire-document-vehicule.ts`.
 *
 * Elle dit aussi quand la photo est l'étiquette d'une plante (sa capture du
 * 28 décembre 2026) : sur la fiche d'un fournisseur, le dépôt la passe alors au
 * lecteur d'étiquette, qui seul en lit le pot et la taille (`lire-etiquette.ts`).
 *
 * Sans lecture, elle dit pourquoi : un compte sans crédit, un fournisseur trop
 * lent ou une réponse coupée ne se réparent pas en reprenant la photo. Sur la
 * fiche d'un fournisseur, le devis reste gardé et les prix se tapent à la main.
 *
 * La relecture du texte rendu s'éprouve dans `test-devis-fournisseur-lu.ts`,
 * l'appel et son plafond dans `test-appel-fournisseurs-ia.ts`.
 */

const SYSTEME = `Tu lis un devis ou une facture qu'un fournisseur ou un sous-traitant a envoyé à un artisan paysagiste.
Tu réponds UNIQUEMENT par un objet JSON, sans phrase avant ni après, sans balises de code :
{"etiquette": boolean, "fournisseur": {"nom": string|null, "email": string|null, "telephone": string|null}, "lignes": [{"designation": string, "reference": string|null, "quantite": string|null, "unite": string|null, "prix_unitaire_ht": string, "remise_pourcent": string|null, "taux_tva": string|null}], "total_ht": string|null, "total_ttc": string|null}
Règles :
- etiquette : true quand la photo montre l'étiquette d'une plante ou d'un article (celle qui pend à la plante, se colle sur le pot ou sur le produit : un nom, un contenant, une taille, un code-barres, un prix public), et non un devis, une facture ou un tarif ; sinon false. Tu remplis le reste de la même façon.
- fournisseur : la société qui a ÉMIS le document (son en-tête, son logo, son cachet, son pied de page), jamais le client à qui il est adressé. Son nom, son adresse mail et son numéro de téléphone recopiés tels qu'ils sont imprimés ; null pour ce qui n'y est pas.
- Une entrée par ligne d'article ou de prestation du document, dans l'ordre.
- designation : le libellé tel qu'il est écrit, sans la référence.
- reference : le code article du fournisseur s'il est imprimé, sinon null.
- prix_unitaire_ht : le prix unitaire HORS TAXES imprimé, avec la virgule ou le point tel quel. Jamais un total de ligne, jamais un prix TTC.
- remise_pourcent : la remise imprimée sur la ligne, en pourcentage, sinon null.
- taux_tva : le taux de TVA de la ligne, en pourcentage, tel qu'il est imprimé (sa colonne « TVA », son code renvoyé au tableau des taux en bas du document, ou le seul taux du document quand il n'en porte qu'un) ; "0" quand le document dit que la TVA ne s'applique pas (un fournisseur en franchise en base, une autoliquidation) ; sinon null.
- Tu ne DEVINES jamais : une valeur illisible ou absente vaut null. Tu ne CALCULES rien.
- Les lignes de total, de TVA, de frais de port et d'acompte ne sont pas des articles : tu ne les rends pas.
- total_ht et total_ttc : les totaux du document, recopiés tels qu'ils sont imprimés, sinon null.`;

const CONSIGNE = "Lis ce devis et rends l'objet JSON demandé. S'il n'y a aucun article sur cette page, « lignes » est un tableau vide.";

/**
 * La place d'un morceau, une page jusqu'à la vingtième (`morceaux-a-lire.ts`) :
 * environ 69 jetons par ligne d'article (mesuré le 22 décembre 2026), une
 * centaine de lignes. Lu d'un seul tenant, un devis de trois pages la
 * dépassait, et sa lecture entière était perdue.
 */
const PLACE_DU_DEVIS = 8192;

/**
 * Chaque page se lit en même temps que les autres (`morceaux-a-lire.ts`). Une
 * seule qui manque, et rien n'est rendu : un devis dont une page s'est perdue
 * passerait pour le devis entier.
 */
export async function lireDevisFournisseur(pages: ImagePourLecture[], rubrique: RubriqueAchat): Promise<LectureDuDevis> {
  const fournisseur = getFournisseurLLM();
  if (!fournisseur.lireImages) return { ok: false, raison: "La lecture automatique n’est pas disponible ici." };
  const lire = fournisseur.lireImages.bind(fournisseur);
  const lues: DevisLu[] = [];
  for (const r of await Promise.all(pages.map((p) => lire(SYSTEME, CONSIGNE, [p], { maxTokens: PLACE_DU_DEVIS })))) {
    if (!r.succes) return { ok: false, raison: r.erreur.message };
    const devis = lireReponseDevisFournisseur(r.texte, rubrique);
    if (!devis) return { ok: false, raison: "Le devis n’a pas pu être lu. Reprenez la photo, bien à plat." };
    lues.push(devis);
  }
  return { ok: true, devis: reunirLesPages(lues) };
}
