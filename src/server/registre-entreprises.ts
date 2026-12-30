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
 * 30 décembre 2026 (`remplirDepuisLeSiret`) : le nom et l'adresse du registre ;
 * pour une entreprise, le n° TVA **seulement si le registre européen le
 * confirme** (`demanderAVies`). Le numéro se calcule à partir du SIREN, mais une
 * entreprise en franchise n'en a pas : sans le « oui » de VIES, rien ne se pose.
 * Une administration n'en reçoit pas : la sous-traitance ne vaut pas pour elle,
 * et sa fiche n'a pas la case. Elle reçoit, elle, son téléphone et son adresse
 * électronique, que seul l'annuaire de l'administration publie
 * (`contactALAnnuaire`).
 */
export async function ficheDuRegistrePourUnClient(siret: string): Promise<FicheDuClientProposee | null> {
  // Un SIRET qui ne peut pas exister ne se demande à personne.
  const siren = sirenDeLEssai(siret);
  if (!siren) return null;
  const verdict = await demanderAuRegistre(siret);
  if (verdict.etat !== "trouve") return null;
  // **VIES et l'annuaire partent avec la Base Adresse Nationale, pas après
  // elle** : VIES met jusqu'à cinq secondes à confirmer (`demanderAVies`), et la
  // fiche n'arrive qu'avec lui.
  const [{ nom, adresse, administration }, complement] = await Promise.all([
    ecriteCommeLaBan(verdict),
    verdict.administration ? contactALAnnuaire(siret).then((contact) => ({ numeroTva: null, ...contact })) : tvaConfirmee(siren),
  ]);
  return { nom, adresse, administration, ...complement };
}

/** Le n° TVA tiré du SIREN, s'il est confirmé par VIES ; une entreprise n'a pas de contact publié. */
async function tvaConfirmee(siren: string): Promise<Pick<FicheDuClientProposee, "numeroTva" | "telephone" | "email">> {
  const calcule = numeroTvaFrancais(siren);
  return { numeroTva: (await demanderAVies(calcule)) === "valide" ? calcule : null, ...AUCUN_CONTACT };
}
