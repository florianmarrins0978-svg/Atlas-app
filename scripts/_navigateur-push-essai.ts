/**
 * LE NAVIGATEUR D'ESSAI des suites Web Push : ce que fait un téléphone qui
 * reçoit une notification (RFC 8291 §3.4, dans l'autre sens).
 *
 * Partagé par `test-web-push.ts` (le vecteur de la RFC) et
 * `test-notifications-telephone-db.ts` (ce qui part vraiment d'une réponse de
 * client) : deux copies du déchiffrement finiraient par donner raison à deux
 * chiffrements différents.
 */
import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createHmac, randomBytes } from "node:crypto";

/** Un téléphone d'essai : ses deux clés, et ce qu'il donnerait en s'abonnant. */
export function navigateurDEssai(endpoint: string) {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const secret = randomBytes(16);
  return {
    privee: ecdh.getPrivateKey(),
    publique: ecdh.getPublicKey(),
    secret,
    abonnement: { endpoint, keys: { p256dh: ecdh.getPublicKey().toString("base64url"), auth: secret.toString("base64url") } },
  };
}

export function dechiffrerCommeLeNavigateur(corps: Buffer, navigateurPrivee: Buffer, navigateurPublique: Buffer, secret: Buffer): string {
  const sel = corps.subarray(0, 16);
  const longueurCle = corps[20];
  const emetteur = corps.subarray(21, 21 + longueurCle);
  const chiffre = corps.subarray(21 + longueurCle);
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(navigateurPrivee);
  const partage = ecdh.computeSecret(emetteur);
  const h = (k: Buffer, d: Buffer) => createHmac("sha256", k).update(d).digest();
  const prkCle = h(secret, partage);
  const ikm = h(prkCle, Buffer.concat([Buffer.from("WebPush: info\0", "latin1"), navigateurPublique, emetteur, Buffer.from([1])]));
  const prk = h(sel, ikm);
  const cek = h(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01", "latin1")).subarray(0, 16);
  const nonce = h(prk, Buffer.from("Content-Encoding: nonce\0\x01", "latin1")).subarray(0, 12);
  const d = createDecipheriv("aes-128-gcm", cek, nonce);
  d.setAuthTag(chiffre.subarray(chiffre.length - 16));
  const clair = Buffer.concat([d.update(chiffre.subarray(0, chiffre.length - 16)), d.final()]);
  assert.equal(clair[clair.length - 1], 2, "le délimiteur du dernier enregistrement manque");
  return clair.subarray(0, clair.length - 1).toString("utf8");
}

