import { erreurIA, type ErreurIA } from "../errors";
import { logger } from "../../logger";
import type { FinDeReponse, ResultatLLM } from "./llm/interface";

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
 * | la connexion n'a jamais été établie | `fournisseur_indisponible` | non |
 * | notre délai a coupé l'attente | `timeout` | peut-être |
 * | un refus HTTP | selon son corps (`classerRefus`) | non |
 * | la liaison s'est coupée après l'envoi, ou on ne sait pas | `reponse_invalide` | peut-être |
 * | une réponse 200 coupée ou illisible | `reponse_invalide` | oui |
 *
 * **Dans le doute, on compte** : seule une connexion jamais établie (son code
 * le dit) prouve que rien n'est parti. Le reste, c'est-à-dire une liaison
 * coupée en route ou une cause inconnue, se range du côté qui se paie.
 */
export type Fournisseur = "Anthropic" | "OpenAI";

/**
 * Le plafond d'un texte rédigé, extraction de dictée comprise.
 *
 * **1 024 était trop court, et le défaut était muet.** La sortie grandit avec
 * le nombre de prestations dictées ; une dictée de chantier complet la dépasse,
 * et le JSON était coupé en plein milieu. Relevé chez Anthropic seulement, il
 * était resté à 1 024 chez OpenAI : les deux le lisent désormais ici.
 *
 * Une dictée plus longue le dépassera aussi : ce qui répare, c'est que la
 * coupure se dise (`finDeReponse`).
 */
export const MAX_TOKENS_TEXTE = 4096;

/**
 * Le temps laissé à une lecture d'image. Plus long que pour du texte : une
 * photo pèse, le patron est souvent sur le réseau du bord de route, et le
 * modèle recopie. Mesuré chez OpenAI le 22 décembre 2026 : un ticket de 60
 * lignes prend 15 s, une facture fournisseur de 90 lignes 31 s, et son délai
 * était à 30 s.
 */
export const DELAI_LECTURE_IMAGE_MS = 55_000;

/**
 * Entière, ou coupée par le plafond qu'on lui a donné. **Une coupure se
 * journalise ici, pour les deux fournisseurs** : c'est elle qui a fait dire
 * « La lecture n'a rien rendu d'exploitable. » devant un croquis (21 octobre
 * 2026), puis devant un ticket de gazole (22 décembre), sans que rien nulle
 * part ne nomme le plafond.
 */
export function finDeReponse(fournisseur: Fournisseur, usage: string, coupee: boolean, plafond: number): FinDeReponse {
  if (coupee) logger.warn("ia_reponse_coupee", { fournisseur, usage, plafond });
  return coupee ? "tronque" : "complet";
}

/** Ce qu'une lecture d'image a rendu : entière, ou un échec qui dit la coupure et garde le début. */
export function lectureDImage(fournisseur: Fournisseur, texte: string, coupee: boolean, plafond: number): ResultatLLM {
  if (finDeReponse(fournisseur, "lecture d'image", coupee, plafond) === "complet") return { succes: true, texte };
  return { succes: false, debut: texte, erreur: erreurIA("reponse_coupee", "La lecture a été coupée avant la fin : le document est trop long.") };
}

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

// Ce qui échoue AVANT que la requête parte : adresse introuvable, porte
// fermée, réseau absent, certificat refusé à la poignée de main.
const CONNEXION_JAMAIS_ETABLIE = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
  "CERT_HAS_EXPIRED",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "ERR_TLS_CERT_ALTNAME_INVALID",
]);

function connexionJamaisEtablie(err: unknown): boolean {
  const cause = err instanceof Error ? (err.cause as { code?: unknown } | undefined) : undefined;
  return typeof cause?.code === "string" && CONNEXION_JAMAIS_ETABLIE.has(cause.code);
}

// Le type et le code d'un refus viennent de l'autre bout : le journal n'en
// garde que ce qui a la forme d'un code, jamais un texte qu'il aurait glissé.
function pourLeJournal(valeur: string | undefined): string | undefined {
  return valeur && /^[A-Za-z0-9_.-]{1,64}$/.test(valeur) ? valeur : undefined;
}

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
    // Lue par tous les artisans : elle dit que la panne est chez Cause, pas
    // chez eux, et elle nomme le compte à recharger pour celui qui le tient.
    return erreurIA("credit_fournisseur_epuise", `Cause IA est en pause : le crédit ${fournisseur} de Cause est épuisé.`);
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
        type: pourLeJournal(detail.type),
        code: pourLeJournal(detail.code),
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
    // Une réponse commencée puis interrompue a pu être produite, donc
    // facturée : elle se dit invalide, jamais « panne ».
    const nature = coupe
      ? "timeout"
      : statut === null && connexionJamaisEtablie(err)
        ? "fournisseur_indisponible"
        : "reponse_invalide";
    const cause = err instanceof Error ? (err.cause as { code?: unknown } | undefined) : undefined;
    // Le nom et le code de l'erreur, jamais son message : celui d'une lecture
    // de JSON recopie le début du corps reçu.
    logger.error("ia_appel_echoue", {
      fournisseur,
      usage,
      statut,
      nature,
      erreur: err instanceof Error ? err.name : "inconnue",
      code: typeof cause?.code === "string" ? pourLeJournal(cause.code) : undefined,
    });
    if (nature === "timeout") return { ok: false, erreur: erreurIA("timeout", `${fournisseur} n'a pas répondu à temps.`) };
    if (nature === "reponse_invalide") {
      return { ok: false, erreur: erreurIA("reponse_invalide", `La liaison avec ${fournisseur} s'est coupée en route.`) };
    }
    return { ok: false, erreur: erreurIA("fournisseur_indisponible", `${fournisseur} est injoignable pour l'instant.`) };
  } finally {
    clearTimeout(minuterie);
  }
}
