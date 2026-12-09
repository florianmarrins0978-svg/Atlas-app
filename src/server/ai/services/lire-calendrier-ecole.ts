import { getFournisseurLLM } from "../providers/llm/fabrique";
import { AUCUNE_PERIODE_LUE, lireReponseCalendrierEcole } from "@/lib/calendrier-ecole-lu";
import type { PeriodeDEcole } from "@/lib/jours-d-ecole";

/**
 * Lire le calendrier d'alternance d'un apprenti, déposé par photo ou en PDF :
 * sa demande du 9 décembre 2026 (`appli/soignee/apprentie-ecole.html`). Même
 * patron que `lire-document-vehicule.ts` ; le PDF part comme « document »,
 * la photo comme image (`anthropic.ts`).
 *
 * **Ce qu'on demande, ce sont les jours AU CFA, pas en entreprise.** Un
 * calendrier d'alternance montre les deux, souvent en deux couleurs ; mettre
 * au planning les jours d'entreprise retirerait l'apprenti de tous ses
 * chantiers.
 *
 * Rend un refus en phrase quand rien n'a pu être lu (pas de fournisseur qui
 * lit les images, réponse illisible) : la saisie à la main reste.
 *
 * **L'appel au fournisseur n'est pas éprouvé dans cet environnement** : il n'y
 * a aucune clé ici. La relecture du texte rendu l'est
 * (`scripts/test-calendrier-ecole-lu.ts`).
 */

const SYSTEME = `Tu lis le calendrier d'alternance d'un apprenti, déposé par son employeur, un artisan.
Ce document, venu de son école (CFA, lycée professionnel, école de formation), dit quels jours l'apprenti est EN FORMATION à l'école, et quels jours il est EN ENTREPRISE.
Tu réponds UNIQUEMENT par un objet JSON, sans phrase avant ni après, sans balises de code, de cette forme :
{"periodes":[{"du":"AAAA-MM-JJ","au":"AAAA-MM-JJ"}]}
Règles :
- Tu ne rends QUE les jours où l'apprenti est à l'école. Jamais les jours en entreprise, jamais les vacances ni les jours de fermeture.
- Une période va du premier au dernier jour d'école consécutif ; une semaine d'école du lundi au vendredi s'écrit en une seule période. Un jour isolé s'écrit avec "du" égal à "au".
- Si le calendrier montre des semaines ou des cases colorées, sers-toi de sa légende pour savoir quelle couleur ou quel signe veut dire « école ». Sans légende lisible, rends {"periodes":[]}.
- L'année : celle qui est imprimée. Si les jours portent seulement le jour et le mois, prends l'année scolaire imprimée sur le document (par exemple 2026-2027 : de septembre à décembre, 2026 ; de janvier à août, 2027). Si aucune année n'est lisible nulle part, rends {"periodes":[]}.
- Tu ne DEVINES jamais. Une période illisible est omise.
- Si le document n'est pas un calendrier d'alternance, rends {"periodes":[]}.`;

const CONSIGNE = "Lis ce calendrier et rends l'objet JSON demandé.";

export async function lireCalendrierEcole(
  base64: string,
  mimeType: string
): Promise<{ ok: true; periodes: PeriodeDEcole[] } | { ok: false; raison: string }> {
  const fournisseur = getFournisseurLLM();
  if (!fournisseur.lireImages) return { ok: false, raison: "La lecture des documents n'est pas disponible. Saisissez les périodes à la main." };
  // Une semaine par mois sur une année d'alternance fait une douzaine de
  // périodes ; la marge couvre un calendrier en jours isolés.
  const r = await fournisseur.lireImages(SYSTEME, CONSIGNE, [{ base64, mimeType }], { maxTokens: 3000 });
  if (!r.succes) return { ok: false, raison: AUCUNE_PERIODE_LUE };
  return lireReponseCalendrierEcole(r.texte);
}
