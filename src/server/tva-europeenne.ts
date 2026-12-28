import { lireLaReponseDeVies, type ReponseDeVies } from "@/lib/tva-europeenne";
import { logger } from "./logger";

/**
 * DEMANDER AU REGISTRE EUROPÉEN DE LA TVA (VIES) si un n° TVA français existe
 * (`src/lib/tva-europeenne.ts` pour ce qu'on en lit).
 *
 * **Un service public, sans compte ni clé**, comme le registre des entreprises
 * (`registre-entreprises.ts`) : seul le numéro part, et il est public.
 *
 * **L'adresse est surchargeable** (`TVA_EUROPEENNE_BASE`, ou l'argument) : les
 * contrôles font répondre un faux serveur, mal répondre, ou se taire.
 *
 * **Injoignable ne pose rien.** VIES est connu pour refuser par moments : sans
 * sa réponse, la case reste « FR », comme avant.
 */
const BASE_PAR_DEFAUT = "https://ec.europa.eu";
const DELAI_MS = 4_000;

export type VerdictDeVies = ReponseDeVies | "injoignable";

export async function demanderAVies(
  numeroTva: string,
  base: string = process.env.TVA_EUROPEENNE_BASE || BASE_PAR_DEFAUT
): Promise<VerdictDeVies> {
  const sansPays = numeroTva.replace(/\s/g, "").toUpperCase().replace(/^FR/, "");
  const url = new URL(`/taxation_customs/vies/rest-api/ms/FR/vat/${encodeURIComponent(sansPays)}`, base);
  try {
    const reponse = await fetch(url, { signal: AbortSignal.timeout(DELAI_MS), headers: { Accept: "application/json" } });
    if (!reponse.ok) {
      logger.warn("Registre européen de la TVA : demande refusée", { statut: reponse.status });
      return "injoignable";
    }
    const lu = lireLaReponseDeVies(await reponse.json());
    if (lu === "illisible") logger.warn("Registre européen de la TVA : réponse sans verdict");
    return lu;
  } catch (erreur) {
    logger.warn("Registre européen de la TVA injoignable", { erreur: String(erreur) });
    return "injoignable";
  }
}
