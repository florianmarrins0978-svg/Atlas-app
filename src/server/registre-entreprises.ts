import { adresseEcriteCommeLaBan, lireLeRegistre, type ReponseDuRegistre } from "@/lib/registre-entreprises";
import { numeroTvaFrancais } from "@/lib/autoliquidation";
import { sirenDeLEssai } from "@/lib/siren";
import type { FicheDuClientProposee } from "@/lib/reprise-du-registre";
import { chercherAdresses } from "./adresses/base-adresse-nationale";
import { AUCUN_CONTACT, contactALAnnuaire } from "./annuaire-administration";
import { demanderAVies } from "./tva-europeenne";
import { logger } from "./logger";

/**
 * DEMANDER AU REGISTRE DES ENTREPRISES ce qu'il sait d'un SIRET (23 novembre
 * 2026, `src/lib/registre-entreprises.ts` pour ce qu'on en lit).
 *
 * **Un service public, sans compte ni clé**, comme la Base Adresse Nationale
 * (`adresses/base-adresse-nationale.ts`) : seul le SIRET part, et il est public.
 *
 * **L'adresse est surchargeable** (`REGISTRE_ENTREPRISES_BASE`, ou l'argument) :
 * les contrôles font répondre un faux serveur, mal répondre, ou se taire.
 *
 * **Injoignable n'est jamais inconnu.** Le registre qui ne répond pas ne dit
 * rien du numéro : l'inscription continue, et la confirmation se redemande au
 * prochain envoi (`reconfirmerLeSiret`).
 */
const BASE_PAR_DEFAUT = "https://recherche-entreprises.api.gouv.fr";
const DELAI_MS = 4_000;

export type VerdictDuRegistre = ReponseDuRegistre | { etat: "injoignable" };

export async function demanderAuRegistre(
  siret: string,
  base: string = process.env.REGISTRE_ENTREPRISES_BASE || BASE_PAR_DEFAUT
): Promise<VerdictDuRegistre> {
  const url = new URL("/search", base);
  url.searchParams.set("q", siret.replace(/\D/g, ""));
  url.searchParams.set("page", "1");
  url.searchParams.set("per_page", "1");
  try {
    const reponse = await fetch(url, { signal: AbortSignal.timeout(DELAI_MS), headers: { Accept: "application/json" } });
    if (!reponse.ok) {
      logger.warn("Registre des entreprises : demande refusée", { statut: reponse.status });
      return { etat: "injoignable" };
    }
    const lu = lireLeRegistre(await reponse.json(), siret);
    if (lu.etat === "illisible") logger.error("Registre des entreprises : réponse illisible, sa forme a peut-être changé");
    return lu;
  } catch (erreur) {
    logger.warn("Registre des entreprises injoignable", { erreur: String(erreur) });
    return { etat: "injoignable" };
  }
}

/** Ce que le registre rend d'un SIRET trouvé, l'adresse écrite comme une adresse. */
export type FicheLueAuRegistre = Extract<ReponseDuRegistre, { etat: "trouve" }>;

/**
 * LA FICHE DU REGISTRE, telle qu'un écran la montre sous un SIRET : celui de
 * Réglages (`ficheDuRegistreAction`) et celui d'un client
 * (`ficheDuRegistrePourUnClient`). `null` pour tout ce qui n'est pas « trouvé »
 * (inconnu, fermé, muet) : l'écran ne propose alors rien.
 *
 * Le registre écrit en capitales : la BAN donne l'écriture d'une adresse,
 * seulement si c'est la même (`adresseEcriteCommeLaBan`). Muette, rien ne change.
 */
export async function ficheDuRegistre(siret: string): Promise<FicheLueAuRegistre | null> {
  const verdict = await demanderAuRegistre(siret);
  return verdict.etat === "trouve" ? ecriteCommeLaBan(verdict) : null;
}

async function ecriteCommeLaBan(fiche: FicheLueAuRegistre): Promise<FicheLueAuRegistre> {
  if (!fiche.adresse) return fiche;
  const ban = await chercherAdresses(fiche.adresse);
  return { ...fiche, adresse: ban.ok ? adresseEcriteCommeLaBan(fiche.adresse, ban.suggestions) : fiche.adresse };
}

/**
 * CE QUE LE SIRET D'UN CLIENT REMPLIT SUR SA FICHE — sa demande du
 * 30 décembre 2026 (`remplirDepuisLeSiret`) : le nom et l'adresse du registre.
 * Une administration reçoit aussi son téléphone et son adresse électronique,
 * que seul l'annuaire de l'administration publie (`contactALAnnuaire`) ; une
 * entreprise, rien de plus : le registre ne publie pas les siens.
 *
 * **Sans le n° TVA** : VIES met cinq à six secondes à le confirmer
 * (`demanderAVies`), et le nom et l'adresse n'ont pas à l'attendre. L'écran le
 * demande ensuite (`numeroTvaConfirme`), et il remplit sa case en arrivant.
 */
export async function ficheDuRegistrePourUnClient(siret: string): Promise<FicheDuClientProposee | null> {
  // Un SIRET qui ne peut pas exister ne se demande à personne.
  if (!sirenDeLEssai(siret)) return null;
  const verdict = await demanderAuRegistre(siret);
  if (verdict.etat !== "trouve") return null;
  // L'annuaire part avec la Base Adresse Nationale, pas après elle.
  const [{ nom, adresse, administration }, contact] = await Promise.all([
    ecriteCommeLaBan(verdict),
    verdict.administration ? contactALAnnuaire(siret) : AUCUN_CONTACT,
  ]);
  return { nom, adresse, administration, numeroTva: null, ...contact };
}

/**
 * LE N° TVA D'UNE ENTREPRISE CLIENTE, **seulement si le registre européen le
 * confirme** (`demanderAVies`). Il se calcule à partir du SIREN, mais une
 * entreprise en franchise n'en a pas : sans le « oui » de VIES, `null`, et
 * rien ne se pose.
 *
 * **Jamais VIES pour une administration, ni pour un SIRET que le registre ne
 * connaît pas** : sa page de confidentialité le promet (« Jamais pour une
 * administration »), et la sous-traitance ne vaut pas pour elle. Le registre
 * se redemande donc ici, au serveur, qui seul tient la promesse : l'écran ne
 * décide de rien (relevé par la revue du lot).
 */
export async function numeroTvaConfirme(siret: string): Promise<string | null> {
  const siren = sirenDeLEssai(siret);
  if (!siren) return null;
  const verdict = await demanderAuRegistre(siret);
  if (verdict.etat !== "trouve" || verdict.administration) return null;
  const calcule = numeroTvaFrancais(siren);
  return (await demanderAVies(calcule)) === "valide" ? calcule : null;
}
