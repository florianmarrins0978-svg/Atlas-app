import { lireLAnnuaire, type ContactDeLAnnuaire } from "@/lib/annuaire-administration";
import { logger } from "./logger";

/**
 * DEMANDER À L'ANNUAIRE DE L'ADMINISTRATION le téléphone et l'adresse
 * électronique d'une administration cliente, par son SIRET
 * (`src/lib/annuaire-administration.ts` pour ce qu'on en lit).
 *
 * **Un service public, sans compte ni clé**, comme le registre des entreprises
 * (`registre-entreprises.ts`) : seul le SIRET part, celui d'une administration,
 * et il est public. **Jamais pour une entreprise** : l'annuaire n'en connaît
 * aucune, et son SIRET n'a rien à y faire (`ficheDuRegistrePourUnClient`).
 *
 * **L'adresse est surchargeable** (`ANNUAIRE_ADMINISTRATION_BASE`, ou
 * l'argument) : les contrôles font répondre un faux serveur, mal répondre, ou
 * se taire.
 *
 * **Injoignable ne pose rien** : sans sa réponse, les cases restent vides, et
 * la fiche du registre se remplit quand même.
 */
const BASE_PAR_DEFAUT = "https://api-lannuaire.service-public.fr";
const CHEMIN = "/api/explore/v2.1/catalog/datasets/api-lannuaire-administration/records";
const DELAI_MS = 4_000;

export const AUCUN_CONTACT: ContactDeLAnnuaire = { telephone: null, email: null };

export async function contactALAnnuaire(
  siret: string,
  base: string = process.env.ANNUAIRE_ADMINISTRATION_BASE || BASE_PAR_DEFAUT
): Promise<ContactDeLAnnuaire> {
  const chiffres = siret.replace(/\D/g, "");
  const url = new URL(CHEMIN, base);
  url.searchParams.set("where", `siret="${chiffres}"`);
  url.searchParams.set("select", "siret,telephone,adresse_courriel");
  url.searchParams.set("limit", "5");
  try {
    const reponse = await fetch(url, { signal: AbortSignal.timeout(DELAI_MS), headers: { Accept: "application/json" } });
    if (!reponse.ok) {
      logger.warn("Annuaire de l'administration : demande refusée", { statut: reponse.status });
      return AUCUN_CONTACT;
    }
    const lu = lireLAnnuaire(await reponse.json(), chiffres);
    if (lu.etat === "illisible") logger.error("Annuaire de l'administration : réponse illisible, sa forme a peut-être changé");
    return lu.etat === "trouve" ? lu.contact : AUCUN_CONTACT;
  } catch (erreur) {
    logger.warn("Annuaire de l'administration injoignable", { erreur: String(erreur) });
    return AUCUN_CONTACT;
  }
}
