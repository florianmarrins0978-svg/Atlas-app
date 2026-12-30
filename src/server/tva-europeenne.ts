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
/**
 * **Six secondes, pas quatre** : le 30 décembre 2026, chaque réponse « valide »
 * du vrai VIES est arrivée en 4,6 à 5,1 s ; les quatre secondes de départ les
 * coupaient toutes, et aucun n° TVA ne se posait.
 */
const DELAI_MS = 6_000;
const AVANT_DE_REDEMANDER_MS = 1_000;

export type VerdictDeVies = Exclude<ReponseDeVies, "occupe"> | "injoignable";

/**
 * Le verdict de VIES, **redemandé une fois s'il répond « occupé »**
 * (`lireLaReponseDeVies`) : sa réponse « occupé » arrive en une demi-seconde,
 * la seconde demande tient donc dans le délai d'une seule. Occupé deux fois :
 * injoignable, et rien ne se pose.
 */
export async function demanderAVies(
  numeroTva: string,
  base: string = process.env.TVA_EUROPEENNE_BASE || BASE_PAR_DEFAUT
): Promise<VerdictDeVies> {
  const premier = await demanderUneFoisAVies(numeroTva, base);
  if (premier !== "occupe") return premier;
  await new Promise((fini) => setTimeout(fini, AVANT_DE_REDEMANDER_MS));
  const second = await demanderUneFoisAVies(numeroTva, base);
  if (second !== "occupe") return second;
  logger.warn("Registre européen de la TVA occupé deux fois de suite");
  return "injoignable";
}

async function demanderUneFoisAVies(numeroTva: string, base: string): Promise<ReponseDeVies | "injoignable"> {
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
