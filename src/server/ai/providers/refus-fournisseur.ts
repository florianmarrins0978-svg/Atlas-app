import { erreurIA, type ErreurIA } from "../errors";
import { logger } from "../../logger";

/**
 * Ce que veut dire une réponse HTTP refusée par un fournisseur d'IA.
 *
 * **Le code HTTP ne suffit pas, et c'est ce qui a trompé le 16 décembre 2026.**
 * Un compte sans crédit ne répond pas pareil chez les deux :
 *
 * | | ce qu'il renvoie | ce qu'on en disait |
 * |---|---|---|
 * | Anthropic | 400 `invalid_request_error`, « credit balance is too low » | « Erreur du fournisseur (400). » |
 * | OpenAI | 429 `insufficient_quota`, `credit_balance_exhausted` | « Quota OpenAI dépassé. » |
 *
 * Le premier se lisait comme une panne, le second comme une limite de débit
 * qui passe en une minute. Aucun des deux ne disait la seule chose à faire :
 * recharger le compte. Le scan d'un ticket et la dictée tombaient en
 * production sans que personne sache pourquoi.
 *
 * **Une seule lecture pour les cinq chemins** (trois chez Anthropic, deux chez
 * OpenAI) : elles étaient recopiées, et c'est la copie qui avait vieilli.
 */
export type Fournisseur = "Anthropic" | "OpenAI";

const VARIABLE_DE_CLE: Record<Fournisseur, string> = {
  Anthropic: "ANTHROPIC_API_KEY",
  OpenAI: "OPENAI_API_KEY",
};

// OpenAI dit le compte vide par son type ou son code ; Anthropic par un type
// `billing_error`, ou, sur un 400 ordinaire, par la seule phrase de son message.
const CODES_COMPTE_VIDE = new Set(["insufficient_quota", "credit_balance_exhausted", "billing_error"]);
const PHRASE_COMPTE_VIDE = /credit balance is too low/i;

type DetailRefus = { type?: string; code?: string; message?: string };

function detailDuCorps(corps: string): DetailRefus {
  try {
    const lu = JSON.parse(corps) as { error?: { type?: unknown; code?: unknown; message?: unknown } };
    const e = lu?.error;
    const chaine = (v: unknown) => (typeof v === "string" ? v : undefined);
    return { type: chaine(e?.type), code: chaine(e?.code), message: chaine(e?.message) };
  } catch {
    // Un corps qui n'est pas du JSON (une page de proxy, un 502) ne dit rien
    // de plus que son code HTTP : la lecture continue sur le seul statut.
    return {};
  }
}

/** La règle pure : un statut et un corps lu, une erreur nommée. */
function classerRefus(fournisseur: Fournisseur, statut: number, detail: DetailRefus): ErreurIA {
  const compteVide =
    CODES_COMPTE_VIDE.has(detail.type ?? "") ||
    CODES_COMPTE_VIDE.has(detail.code ?? "") ||
    PHRASE_COMPTE_VIDE.test(detail.message ?? "");
  if (compteVide) {
    return erreurIA(
      "credit_fournisseur_epuise",
      `Le crédit ${fournisseur} est épuisé : il se recharge sur le compte ${fournisseur}.`
    );
  }
  if (statut === 401 || statut === 403) {
    return erreurIA("cle_api_refusee", `${VARIABLE_DE_CLE[fournisseur]} est refusée par ${fournisseur} (HTTP ${statut}).`);
  }
  if (statut === 429) {
    return erreurIA("quota_depasse", `Trop de demandes envoyées à ${fournisseur} : réessayez dans une minute.`);
  }
  return erreurIA("fournisseur_indisponible", `${fournisseur} a répondu une erreur (HTTP ${statut}).`);
}

/**
 * Lit une réponse refusée (`!reponse.ok`) et la nomme.
 *
 * **Le corps n'est jamais journalisé**, ni son message : il peut reprendre le
 * texte envoyé, donc le nom et l'adresse du client de l'artisan. Le journal
 * garde le statut, le type et le code, qui suffisent à dire ce qui s'est passé.
 */
export async function refusDuFournisseur(fournisseur: Fournisseur, usage: string, reponse: Response): Promise<ErreurIA> {
  const detail = detailDuCorps(await reponse.text());
  const erreur = classerRefus(fournisseur, reponse.status, detail);
  logger.error("ia_refus_fournisseur", {
    fournisseur,
    usage,
    statut: reponse.status,
    type: detail.type,
    code: detail.code,
    lecture: erreur.type,
  });
  return erreur;
}
