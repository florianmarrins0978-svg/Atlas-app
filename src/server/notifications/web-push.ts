import {
  createCipheriv,
  createECDH,
  createHmac,
  createPrivateKey,
  randomBytes,
  sign,
  type KeyObject,
} from "node:crypto";
import type { AbonnementTelephone, MessageTelephone } from "../../lib/notifications-telephone";
import { serviceDeNotificationReconnu } from "../../lib/notifications-telephone";

/**
 * ENVOYER UNE NOTIFICATION À UN NAVIGATEUR (Web Push), sans bibliothèque.
 *
 * Deux textes de l'IETF, et rien d'autre :
 *   · RFC 8291 : le message est chiffré pour CE navigateur (ECDH P-256, HKDF,
 *     AES-128-GCM, codage `aes128gcm` de la RFC 8188). Le service d'Apple ou de
 *     Google l'achemine sans pouvoir le lire ;
 *   · RFC 8292 (VAPID) : le serveur signe un jeton qui prouve que c'est lui, et
 *     le navigateur n'accepte que les messages signés par la clé qu'il a reçue
 *     à l'abonnement.
 *
 * **Pourquoi pas la bibliothèque `web-push`** : elle ferait la même chose avec
 * cinq dépendances de plus, et l'application la plus sûre est celle qui charge
 * le moins de code d'autrui (sa consigne du 24 août 2026). Ce fichier est court,
 * et `scripts/test-web-push.ts` le confronte au vecteur d'essai publié dans la
 * RFC 8291 elle-même, octet pour octet : une erreur de chiffrement n'y survit
 * pas.
 */

export type ClesVapid = {
  /** Clé publique P-256 non compressée (65 octets), en base64url : ce que le navigateur reçoit. */
  publique: string;
  /** Le scalaire privé (32 octets), en base64url. Ne quitte jamais le serveur. */
  privee: string;
  /** Qui joindre en cas d'abus : exigé par les services (RFC 8292 §2.1). */
  sujet: string;
};

// La paire se fabrique dans `scripts/cles-notifications.mjs`, et nulle part
// ailleurs : l'application ne fait que s'en servir.

function clePriveeDepuis(cles: ClesVapid): KeyObject {
  const publique = Buffer.from(cles.publique, "base64url");
  if (publique.length !== 65 || publique[0] !== 0x04) throw new Error("Clé VAPID publique illisible.");
  return createPrivateKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      x: publique.subarray(1, 33).toString("base64url"),
      y: publique.subarray(33, 65).toString("base64url"),
      d: cles.privee,
    },
  });
}

/**
 * Le jeton VAPID (RFC 8292 §2) : un JWT ES256 adressé au SERVICE (son origine),
 * valable douze heures. La signature est en forme brute r‖s (`ieee-p1363`),
 * jamais en DER : un service refuse un jeton signé en DER, avec un 403 qui ne
 * dit pas pourquoi.
 */
export function jetonVapid(adresse: string, cles: ClesVapid, maintenant: Date = new Date()): string {
  const enTete = Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })).toString("base64url");
  const corps = Buffer.from(
    JSON.stringify({
      aud: new URL(adresse).origin,
      exp: Math.floor(maintenant.getTime() / 1000) + 12 * 60 * 60,
      sub: cles.sujet,
    })
  ).toString("base64url");
  const signe = `${enTete}.${corps}`;
  const signature = sign("sha256", Buffer.from(signe), { key: clePriveeDepuis(cles), dsaEncoding: "ieee-p1363" });
  return `${signe}.${signature.toString("base64url")}`;
}

function hmac(cle: Buffer, donnees: Buffer): Buffer {
  return createHmac("sha256", cle).update(donnees).digest();
}

/**
 * Le chiffrement de la RFC 8291 §3.4, un seul enregistrement.
 *
 * `imposer` ne sert qu'à l'essai : le vecteur de la RFC fixe le sel et la clé
 * éphémère de l'émetteur. En usage, les deux sont tirés au hasard à chaque
 * message — les réutiliser rendrait le chiffrement déterministe.
 */
export function chiffrerPourLeNavigateur(
  texte: Buffer,
  abonnement: Pick<AbonnementTelephone, "p256dh" | "auth">,
  imposer?: { sel: Buffer; clePriveeEmetteur: Buffer }
): Buffer {
  const clePubliqueNavigateur = Buffer.from(abonnement.p256dh, "base64url");
  const secretNavigateur = Buffer.from(abonnement.auth, "base64url");

  const emetteur = createECDH("prime256v1");
  if (imposer) emetteur.setPrivateKey(imposer.clePriveeEmetteur);
  else emetteur.generateKeys();
  const clePubliqueEmetteur = emetteur.getPublicKey();
  const secretPartage = emetteur.computeSecret(clePubliqueNavigateur);
  const sel = imposer?.sel ?? randomBytes(16);

  // HKDF en deux temps, avec les étiquettes exactes de la RFC : un octet de
  // travers et le navigateur jette le message sans un mot.
  const prkCle = hmac(secretNavigateur, secretPartage);
  const infoCle = Buffer.concat([
    Buffer.from("WebPush: info\0", "latin1"),
    clePubliqueNavigateur,
    clePubliqueEmetteur,
  ]);
  const ikm = hmac(prkCle, Buffer.concat([infoCle, Buffer.from([1])]));
  const prk = hmac(sel, ikm);
  const cek = hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01", "latin1")).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01", "latin1")).subarray(0, 12);

  // Le délimiteur 0x02 marque le dernier (et seul) enregistrement, sans bourrage.
  const chiffreur = createCipheriv("aes-128-gcm", cek, nonce);
  const chiffre = Buffer.concat([chiffreur.update(Buffer.concat([texte, Buffer.from([2])])), chiffreur.final(), chiffreur.getAuthTag()]);

  const taille = Buffer.alloc(4);
  taille.writeUInt32BE(4096, 0);
  return Buffer.concat([sel, taille, Buffer.from([clePubliqueEmetteur.length]), clePubliqueEmetteur, chiffre]);
}

/**
 * Ce qu'un envoi a donné.
 *   · `parti` : le service l'a pris en charge (201) ;
 *   · `perime` : l'abonnement n'existe plus (404, 410) : on l'oublie, sinon
 *     chaque réponse de client frapperait encore à une porte murée ;
 *   · `refuse` : tout le reste, journalisé par l'appelant avec son code.
 */
export type IssueDEnvoi = { issue: "parti" } | { issue: "perime" } | { issue: "refuse"; statut: number | null; detail: string };

/**
 * Envoie UN message à UN navigateur.
 *
 * **L'adresse est revérifiée ici**, même si elle l'a été à l'abonnement : c'est
 * la dernière porte avant le réseau, et une ligne écrite en base par un autre
 * chemin ne doit pas pouvoir faire sortir le serveur ailleurs que chez un
 * service de notification (`serviceDeNotificationReconnu`).
 */
export async function envoyerAuNavigateur(
  abonnement: AbonnementTelephone,
  message: MessageTelephone,
  cles: ClesVapid,
  options: { urgence?: "normal" | "high"; delaiMs?: number } = {}
): Promise<IssueDEnvoi> {
  if (!serviceDeNotificationReconnu(abonnement.endpoint)) {
    return { issue: "refuse", statut: null, detail: "adresse hors des services reconnus" };
  }
  const corps = chiffrerPourLeNavigateur(Buffer.from(JSON.stringify(message), "utf8"), abonnement);
  let reponse: Response;
  try {
    reponse = await fetch(abonnement.endpoint, {
      method: "POST",
      headers: {
        Authorization: `vapid t=${jetonVapid(abonnement.endpoint, cles)}, k=${cles.publique}`,
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        // Une journée : un téléphone éteint la nuit la reçoit au réveil ;
        // au-delà, la nouvelle est sur l'accueil et le téléphone n'a plus rien à dire.
        TTL: "86400",
        Urgency: options.urgence ?? "normal",
      },
      body: new Uint8Array(corps),
      redirect: "manual",
      signal: AbortSignal.timeout(options.delaiMs ?? 10_000),
    });
  } catch (erreur) {
    return { issue: "refuse", statut: null, detail: erreur instanceof Error ? erreur.message : String(erreur) };
  }
  if (reponse.status === 201 || reponse.status === 200 || reponse.status === 202) return { issue: "parti" };
  if (reponse.status === 404 || reponse.status === 410) return { issue: "perime" };
  const detail = (await reponse.text().catch(() => "")).slice(0, 200);
  return { issue: "refuse", statut: reponse.status, detail };
}
