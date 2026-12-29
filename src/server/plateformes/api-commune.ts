import { createHash, randomUUID } from "node:crypto";
import type { LigneDeLAnnuaire } from "../../lib/annuaire-facture";

/**
 * L'API COMMUNE DES PLATEFORMES AGRÉÉES (AFNOR XP Z12-013, « Flow Service »).
 *
 * **Sa décision du 5 novembre 2026** (`ARCHITECTURE.md` §555, choix 1 A) :
 * Atlas fabrique la Factur-X, la plateforme de l'artisan la contrôle et la
 * transmet. Ce module ne connaît QUE la norme : la même porte pour toute
 * plateforme qui la parle, et c'est le catalogue (`catalogue.ts`) qui dit où
 * frapper.
 *
 * **Écrit d'après les contrats OpenAPI 1.3.0 de la norme** (annexe A), et
 * éprouvé contre une fausse plateforme qui les suit (`scripts/_fausse-plateforme.ts`).
 * Ce qui n'a PAS été éprouvé : une vraie plateforme. Le premier dépôt chez
 * Pennylane se joue sur son compte d'essai.
 *
 * | geste | appel |
 * |---|---|
 * | obtenir un jeton | OAuth2 « client credentials » à l'adresse du jeton ; sans identifiant, le secret EST le jeton |
 * | vérifier la liaison | `GET /v1/healthcheck`, après le jeton |
 * | déposer | `POST /v1/flows`, en multipart : `flowInfo` (JSON) et `file` (le PDF) |
 * | lire l'état | `GET /v1/flows/{flowId}` (métadonnées) : `acknowledgement.status` |
 * | lire l'annuaire | `POST /v1/directory-line/search` (« Directory Service »), par SIREN |
 *
 * **Ce qui revient au patron, c'est une phrase, jamais un code HTTP.** Trois
 * familles de refus, parce qu'elles appellent trois gestes différents :
 * `coupee` (ses identifiants ne valent plus : les remplacer), `injoignable`
 * (la plateforme ne répond pas : réessayer), `refusee` (elle a lu la facture
 * et la refuse : la corriger).
 */

export type Identifiants = { identifiant: string | null; secret: string };
/** `annuaire` : l'adresse de son « Directory Service », d'où se lit celle du client (BT-49). */
export type AdressesPlateforme = { flux: string; jeton: string | null; annuaire: string };

export type Refus = { ok: false; famille: "coupee" | "injoignable" | "refusee"; raison: string };
export type EtatDuFlux = "en_cours" | "transmise" | "refusee";

type Recuperer = typeof fetch;
const DELAI_MS = 15_000;

function injoignable(nom: string): Refus {
  return { ok: false, famille: "injoignable", raison: `${nom} ne répond pas. Réessayez dans un moment.` };
}
function coupee(nom: string): Refus {
  return { ok: false, famille: "coupee", raison: `${nom} refuse vos identifiants. Remplacez-les dans Réglages, Facture électronique.` };
}

/** Le texte d'un refus de la plateforme, lu dans sa réponse : jamais inventé. */
async function raisonsDe(reponse: Response): Promise<string | null> {
  try {
    const corps = (await reponse.json()) as Record<string, unknown>;
    const details = (corps.details ?? (corps.acknowledgement as Record<string, unknown> | undefined)?.details) as
      | { reasonMessage?: string; errorMessage?: string }[]
      | undefined;
    const lus = (details ?? []).map((d) => d.reasonMessage ?? d.errorMessage).filter((t): t is string => !!t?.trim());
    const message = (corps.errorMessage ?? corps.message ?? corps.error_description) as string | undefined;
    return lus.length ? lus.join(" ") : message?.trim() || null;
  } catch {
    // Un corps illisible n'est pas une raison : l'appelant dit le code à la place.
    return null;
  }
}

export async function jetonDAcces(
  nom: string,
  adresses: AdressesPlateforme,
  ids: Identifiants,
  recuperer: Recuperer = fetch
): Promise<{ ok: true; jeton: string } | Refus> {
  // Sans identifiant, le secret est un jeton d'accès (le « BearerAuth » de la norme).
  if (!ids.identifiant) return { ok: true, jeton: ids.secret };
  if (!adresses.jeton) return { ok: false, famille: "coupee", raison: `${nom} n'accepte pas encore d'identifiant ici : collez un jeton d'accès.` };
  let reponse: Response;
  try {
    reponse = await recuperer(adresses.jeton, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: ids.identifiant, client_secret: ids.secret }),
      signal: AbortSignal.timeout(DELAI_MS),
    });
  } catch {
    return injoignable(nom);
  }
  if (reponse.status === 400 || reponse.status === 401 || reponse.status === 403) return coupee(nom);
  if (!reponse.ok) return injoignable(nom);
  const corps = (await reponse.json().catch(() => ({}))) as { access_token?: string };
  if (!corps.access_token) return injoignable(nom);
  return { ok: true, jeton: corps.access_token };
}

async function appeler(
  nom: string,
  adresses: AdressesPlateforme,
  ids: Identifiants,
  service: string,
  chemin: string,
  init: RequestInit,
  recuperer: Recuperer
): Promise<{ ok: true; reponse: Response } | Refus> {
  const jeton = await jetonDAcces(nom, adresses, ids, recuperer);
  if (!jeton.ok) return jeton;
  let reponse: Response;
  try {
    reponse = await recuperer(`${service}${chemin}`, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${jeton.jeton}`, "Request-Id": randomUUID() },
      signal: AbortSignal.timeout(DELAI_MS),
    });
  } catch {
    return injoignable(nom);
  }
  if (reponse.status === 401 || reponse.status === 403) return coupee(nom);
  if (reponse.status === 429 || reponse.status >= 500) return injoignable(nom);
  return { ok: true, reponse };
}

/** La liaison répond-elle ? Appelé avant d'enregistrer des identifiants. */
export async function verifierLaLiaison(
  nom: string,
  adresses: AdressesPlateforme,
  ids: Identifiants,
  recuperer: Recuperer = fetch
): Promise<{ ok: true } | Refus> {
  const r = await appeler(nom, adresses, ids, adresses.flux, "/v1/healthcheck", { method: "GET" }, recuperer);
  if (!r.ok) return r;
  return r.reponse.ok ? { ok: true } : injoignable(nom);
}

export async function deposerLaFactureX(
  nom: string,
  adresses: AdressesPlateforme,
  ids: Identifiants,
  piece: { fichier: string; pdf: Uint8Array; suivi: string },
  recuperer: Recuperer = fetch
): Promise<{ ok: true; fluxId: string } | Refus> {
  const formulaire = new FormData();
  formulaire.append(
    "flowInfo",
    new Blob(
      [
        JSON.stringify({
          trackingId: piece.suivi,
          name: piece.fichier,
          flowSyntax: "Factur-X",
          processingRule: "B2B",
          sha256: createHash("sha256").update(piece.pdf).digest("hex"),
        }),
      ],
      { type: "application/json" }
    )
  );
  formulaire.append("file", new Blob([Buffer.from(piece.pdf)], { type: "application/pdf" }), piece.fichier);
  const r = await appeler(nom, adresses, ids, adresses.flux, "/v1/flows", { method: "POST", body: formulaire }, recuperer);
  if (!r.ok) return r;
  if (r.reponse.status === 202 || r.reponse.status === 200 || r.reponse.status === 201) {
    const corps = (await r.reponse.json().catch(() => ({}))) as { flowId?: string };
    if (corps.flowId) return { ok: true, fluxId: corps.flowId };
    return injoignable(nom);
  }
  const raison = await raisonsDe(r.reponse);
  return { ok: false, famille: "refusee", raison: raison ? `${nom} refuse la facture : ${raison}` : `${nom} refuse la facture (code ${r.reponse.status}).` };
}

export async function etatDuFlux(
  nom: string,
  adresses: AdressesPlateforme,
  ids: Identifiants,
  fluxId: string,
  recuperer: Recuperer = fetch
): Promise<{ ok: true; etat: EtatDuFlux; raison: string | null } | Refus> {
  const r = await appeler(nom, adresses, ids, adresses.flux, `/v1/flows/${encodeURIComponent(fluxId)}?docType=Metadata`, { method: "GET" }, recuperer);
  if (!r.ok) return r;
  if (!r.reponse.ok) return injoignable(nom);
  const corps = (await r.reponse.json().catch(() => ({}))) as {
    acknowledgement?: { status?: string; details?: { reasonMessage?: string }[] };
  };
  const statut = corps.acknowledgement?.status;
  if (statut === "Ok") return { ok: true, etat: "transmise", raison: null };
  if (statut === "Error") {
    const raisons = (corps.acknowledgement?.details ?? []).map((d) => d.reasonMessage).filter((t): t is string => !!t?.trim());
    return { ok: true, etat: "refusee", raison: raisons.join(" ") || null };
  }
  return { ok: true, etat: "en_cours", raison: null };
}

/**
 * Les lignes de l'annuaire d'une entreprise, par son SIREN, toutes : la norme
 * pagine (`limit`, `ignore`) et son total peut valoir -1 (« non tenu »), donc
 * on lit jusqu'à une page incomplète. Une entreprise aux cent établissements
 * aurait sinon la ligne du sien au-delà de la première page, et la facture
 * partirait au siège. Le choix de la ligne est une règle pure
 * (`adresseDuClientDansLAnnuaire`) : ici, seulement la lecture. Une plateforme
 * dont l'annuaire n'a pas d'adresse connue n'est pas offerte (`catalogue.ts`).
 */
const LIGNES_PAR_PAGE = 100;
const PAGES_AU_PLUS = 50;

export async function lignesDeLAnnuaire(
  nom: string,
  adresses: AdressesPlateforme,
  ids: Identifiants,
  siren: string,
  recuperer: Recuperer = fetch
): Promise<{ ok: true; lignes: LigneDeLAnnuaire[] } | Refus> {
  const texte = (v: unknown) => (typeof v === "string" ? v : null);
  const lignes: LigneDeLAnnuaire[] = [];
  for (let page = 0; page < PAGES_AU_PLUS; page++) {
    const r = await appeler(
      nom,
      adresses,
      ids,
      adresses.annuaire,
      "/v1/directory-line/search",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ filters: { siren: { op: "strict", value: siren } }, limit: LIGNES_PAR_PAGE, ignore: lignes.length }),
      },
      recuperer
    );
    if (!r.ok) return r;
    if (!r.reponse.ok) return injoignable(nom);
    const corps = (await r.reponse.json().catch(() => null)) as { results?: Record<string, unknown>[] } | null;
    if (!corps || !Array.isArray(corps.results)) return injoignable(nom);
    for (const l of corps.results) {
      lignes.push({
        adresse: texte(l.addressingIdentifier),
        siren: texte(l.siren),
        siret: texte(l.siret),
        suffixe: texte(l.addressingSuffix),
        codeDeRoutage: texte(l.routingIdentifier),
        statut: texte(l.directoryLineStatus),
      });
    }
    if (corps.results.length < LIGNES_PAR_PAGE) return { ok: true, lignes };
  }
  // Cinq mille lignes pour un SIREN : un annuaire qui ne s'arrête pas. Choisir
  // sur une lecture partielle enverrait la facture au mauvais endroit.
  return { ok: false, famille: "injoignable", raison: `L'annuaire de ${nom} ne finit pas de répondre. Réessayez dans un moment.` };
}
