import { erreurIA, type ErreurIA } from "../errors";
import { logger } from "../../logger";

/**
 * L'APPEL À UN FOURNISSEUR D'IA, et ce que veut dire chacune de ses issues.
 *
 * **Il était recopié cinq fois** (trois chemins chez Anthropic, deux chez
 * OpenAI) : le délai, le tri du refus, la lecture de la réponse, la panne. Le
 * 16 décembre 2026, deux des copies avaient vieilli :
 *
 * | | ce qui arrivait | ce qu'on en disait |
 * |---|---|---|
 * | Anthropic, compte vide | 400 « credit balance is too low » | « Erreur du fournisseur (400). » |
 * | OpenAI, compte vide | 429 `insufficient_quota` | « Quota OpenAI dépassé. », comme une limite d'une minute |
 * | lecture d'image trop longue | notre délai coupe l'attente | « panne », quand les deux autres chemins disaient « délai dépassé » |
 *
 * **Le nom de l'issue décide de ce qui se paie** (`REFUS_DU_FOURNISSEUR`,
 * `compteur.ts`) : ce que le fournisseur refuse ou n'a jamais reçu ne se
 * compte pas à l'artisan ; ce qu'il a pu traiter, si. D'où les trois
 * moments distingués ici, que l'ancien `catch` unique confondait :
 *
 * | le moment | l'issue | facturé ? |
 * |---|---|---|
 * | aucune réponse, la connexion a échoué | `fournisseur_indisponible` | non |
 * | notre délai a coupé l'attente | `timeout` | peut-être |
 * | un refus HTTP | selon son corps (`classerRefus`) | non |
 * | une réponse 200 coupée ou illisible | `reponse_invalide` | oui |
 */
export type Fournisseur = "Anthropic" | "OpenAI";

export type IssueDeLAppel = { ok: true; donnees: unknown } | { ok: false; erreur: ErreurIA };

const VARIABLE_DE_CLE: Record<Fournisseur, string> = {
  Anthropic: "ANTHROPIC_API_KEY",
  OpenAI: "OPENAI_API_KEY",
};

// OpenAI dit le compte vide par son type ou son code ; Anthropic par un type
// `billing_error`, ou, sur un 400 ordinaire, par la seule phrase de son message.
const CODES_COMPTE_VIDE = new Set(["insufficient_quota", "credit_balance_exhausted", "billing_error"]);
const PHRASE_COMPTE_VIDE = /credit balance is too low/i;

type DetailRefus = { type?: string; code?: string; message?: string };

function lireJson(corps: string): { lu: true; valeur: unknown } | { lu: false } {
  try {
    return { lu: true, valeur: JSON.parse(corps) };
  } catch {
    return { lu: false };
  }
}

function detailDuRefus(corps: string): DetailRefus {
  const json = lireJson(corps);
  // Un corps qui n'est pas du JSON (une page de proxy, un 502) ne dit rien de
  // plus que son code HTTP : la lecture continue sur le seul statut.
  if (!json.lu) return {};
  const e = (json.valeur as { error?: { type?: unknown; code?: unknown; message?: unknown } } | null)?.error;
  const chaine = (v: unknown) => (typeof v === "string" ? v : undefined);
  return { type: chaine(e?.type), code: chaine(e?.code), message: chaine(e?.message) };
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
 * Envoie la requête et rend son issue nommée. Jamais d'exception : chaque
 * chemin n'a plus qu'à lire `donnees`.
 *
 * **Ni le corps d'une réponse ni son message ne sont journalisés** : ils
 * peuvent reprendre le texte envoyé, donc le nom et l'adresse du client de
 * l'artisan. Le journal garde le fournisseur, l'usage, le statut, le type et le
 * code, qui suffisent à dire ce qui s'est passé.
 *
 * Le délai couvre la réponse ENTIÈRE, corps compris : arrêté aux en-têtes, il
 * laissait une réponse coupée en route attendre sans fin.
 */
export async function appelerLeFournisseur(
  fournisseur: Fournisseur,
  usage: string,
  adresse: string,
  envoi: { headers: Record<string, string>; body: string | FormData },
  delaiMs: number
): Promise<IssueDeLAppel> {
  const controleur = new AbortController();
  const minuterie = setTimeout(() => controleur.abort(), delaiMs);
  let statut: number | null = null;
  try {
    const reponse = await fetch(adresse, { method: "POST", ...envoi, signal: controleur.signal });
    statut = reponse.status;
    const corps = await reponse.text();
    if (!reponse.ok) {
      const detail = detailDuRefus(corps);
      const erreur = classerRefus(fournisseur, reponse.status, detail);
      logger.error("ia_refus_fournisseur", {
        fournisseur,
        usage,
        statut: reponse.status,
        type: detail.type,
        code: detail.code,
        lecture: erreur.type,
      });
      return { ok: false, erreur };
    }
    const json = lireJson(corps);
    if (!json.lu) {
      logger.error("ia_reponse_illisible", { fournisseur, usage, statut });
      return { ok: false, erreur: erreurIA("reponse_invalide", `${fournisseur} a renvoyé une réponse illisible.`) };
    }
    return { ok: true, donnees: json.valeur };
  } catch (err) {
    const coupe = err instanceof Error && err.name === "AbortError";
    // Une réponse commencée puis interrompue a été produite, donc facturée :
    // elle se dit invalide, jamais « panne ».
    const nature = coupe ? "timeout" : statut !== null ? "reponse_invalide" : "fournisseur_indisponible";
    logger.error("ia_appel_echoue", { fournisseur, usage, statut, nature, erreur: err instanceof Error ? err.message : String(err) });
    if (nature === "timeout") return { ok: false, erreur: erreurIA("timeout", `${fournisseur} n'a pas répondu à temps.`) };
    if (nature === "reponse_invalide") {
      return { ok: false, erreur: erreurIA("reponse_invalide", `${fournisseur} a coupé sa réponse en route.`) };
    }
    return { ok: false, erreur: erreurIA("fournisseur_indisponible", `${fournisseur} est injoignable pour l'instant.`) };
  } finally {
    clearTimeout(minuterie);
  }
}
