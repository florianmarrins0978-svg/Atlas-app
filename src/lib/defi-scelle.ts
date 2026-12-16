// LE DÉFI DE « OUVRIR AVEC FACE ID », SCELLÉ.
//
// ─────────────────────────────────────────────────────────────────────────────
// **Ce qui l'a rendu nécessaire : l'audit du 16 décembre 2026.** Le défi et
// l'origine sous laquelle vérifier la clé voyageaient dans un cookie en clair.
// `httpOnly` empêche la PAGE de l'écrire, pas celui qui frappe : avec curl, on
// envoie le cookie qu'on veut. Une réponse de clé d'appareil interceptée une
// fois (une extension, un journal qui garde les corps) se rejouait alors à
// volonté : on remettait son défi dans le cookie, et le compteur de la clé,
// que la plupart des téléphones laissent à zéro, ne voyait rien.
//
// Scellé avec le secret du serveur, le cookie ne s'écrit plus que par lui, et
// il meurt à son heure même si celui qui le garde ne l'efface pas.
//
// **Pas de table, comme avant** (`cle-appareil.ts`) : une table de défis se
// remplirait de gestes abandonnés. Le sceau suffit à ce qu'on ne puisse plus en
// fabriquer un, et l'échéance à ce qu'on ne puisse pas garder le sien.
// ─────────────────────────────────────────────────────────────────────────────

import { createHmac, timingSafeEqual } from "node:crypto";
import type { OrigineWebAuthn } from "./origine-webauthn";

export type DefiScelle = { defi: string; origine: OrigineWebAuthn };

function sceau(contenu: string, nom: string, secret: string): Buffer {
  // Le nom du cookie entre dans le sceau : un défi d'enregistrement ne sert
  // pas de défi de connexion.
  return createHmac("sha256", secret).update(`atlas-defi\0${nom}\0${contenu}`).digest();
}

/** La valeur du cookie : le contenu, puis son sceau. */
export function scellerDefi(pose: DefiScelle, nom: string, secret: string, expireA: number): string {
  const contenu = Buffer.from(JSON.stringify({ ...pose, expireA }), "utf8").toString("base64url");
  return `${contenu}.${sceau(contenu, nom, secret).toString("base64url")}`;
}

/**
 * Le défi, s'il vient du serveur, sous ce nom, et n'a pas expiré. Sinon rien :
 * l'écran fait refaire le geste, ce qui ne coûte qu'un toucher.
 */
export function ouvrirDefi(valeur: string | null | undefined, nom: string, secret: string, maintenant: number): DefiScelle | null {
  if (!valeur) return null;
  const point = valeur.indexOf(".");
  if (point <= 0) return null;
  const contenu = valeur.slice(0, point);
  const recu = Buffer.from(valeur.slice(point + 1), "base64url");
  const attendu = sceau(contenu, nom, secret);
  if (recu.length !== attendu.length || !timingSafeEqual(recu, attendu)) return null;

  let lu: Partial<DefiScelle & { expireA: number }>;
  try {
    lu = JSON.parse(Buffer.from(contenu, "base64url").toString("utf8"));
  } catch {
    // Scellé par nous et illisible : un défaut, jamais une attaque. Le geste
    // se refait.
    return null;
  }
  if (typeof lu.expireA !== "number" || !(maintenant < lu.expireA)) return null;
  if (typeof lu.defi !== "string" || !lu.defi) return null;
  if (typeof lu.origine?.rpId !== "string" || typeof lu.origine?.origine !== "string") return null;
  return { defi: lu.defi, origine: { rpId: lu.origine.rpId, origine: lu.origine.origine } };
}
