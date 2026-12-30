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
 * **Dix secondes pour le verdict, les deux demandes comprises.** Relevés du
 * 30 décembre 2026 sur le vrai VIES : une réponse « valide » ou « invalide »
 * arrive en 4,7 à 6,2 s, une réponse « occupé » en 0,35 à 2,5 s
 * (`docs/lot-siret-remplit-tout.md`, « Les inventaires »). Les quatre secondes
 * de départ coupaient chaque « valide », six en coupaient encore. « Occupé »
 * puis « valide » tient en 8,7 s au pire relevé. Personne n'attend ce délai :
 * le n° TVA suit la fiche du client, qui arrive sans lui
 * (`numeroTvaConfirme`).
 */
const DELAI_MS = 10_000;

export type VerdictDeVies = Exclude<ReponseDeVies, "occupe"> | "injoignable";

/**
 * Quatre demandes au plus : trois « occupé » d'une seconde laissent à la
 * quatrième les six secondes d'une réponse. Sans plafond, un VIES qui répond
 * « occupé » à l'instant serait redemandé mille fois en dix secondes.
 */
const DEMANDES_AU_PLUS = 4;

/**
 * Le verdict de VIES, **redemandé tout de suite tant qu'il répond « occupé »**
 * (`lireLaReponseDeVies`), **dans le même délai** : une demande ne recommence
 * pas l'horloge. Le 30 décembre 2026, une seule redemande perdait un numéro
 * sur huit : deux « occupé » rendus en une demi-seconde laissaient neuf
 * secondes libres ; quatre demandes au plus en ont confirmé dix sur dix, sans
 * rien attendre entre elles (`docs/lot-siret-remplit-tout.md`, « Les
 * inventaires »). Toujours occupé : injoignable, et rien ne se pose.
 */
export async function demanderAVies(
  numeroTva: string,
  base: string = process.env.TVA_EUROPEENNE_BASE || BASE_PAR_DEFAUT
): Promise<VerdictDeVies> {
  const delai = AbortSignal.timeout(DELAI_MS);
  for (let demande = 1; demande <= DEMANDES_AU_PLUS; demande++) {
    const verdict = await demanderUneFoisAVies(numeroTva, base, delai);
    if (verdict !== "occupe") return verdict;
  }
  logger.warn("Registre européen de la TVA toujours occupé", { demandes: DEMANDES_AU_PLUS });
  return "injoignable";
}

async function demanderUneFoisAVies(numeroTva: string, base: string, delai: AbortSignal): Promise<ReponseDeVies | "injoignable"> {
  const sansPays = numeroTva.replace(/\s/g, "").toUpperCase().replace(/^FR/, "");
  const url = new URL(`/taxation_customs/vies/rest-api/ms/FR/vat/${encodeURIComponent(sansPays)}`, base);
  try {
    const reponse = await fetch(url, { signal: delai, headers: { Accept: "application/json" } });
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
