#!/usr/bin/env node
/**
 * LES CLÉS DES NOTIFICATIONS SUR LE TÉLÉPHONE (Web Push, RFC 8292), et leur
 * seul lieu de fabrication.
 *
 * Une paire P-256 par installation : le navigateur s'abonne avec la publique,
 * et n'accepte ensuite que les messages signés par la privée. **Changer la
 * paire rend muets tous les téléphones abonnés** : elle se crée une fois, se
 * garde, et ne se régénère jamais d'office.
 *
 *   · sur son espace, `scripts/banc.mjs` appelle `clesDeLEspace()` : la paire
 *     est rangée à côté de la clé de session, créée au premier allumage ;
 *   · pour un déploiement, `node scripts/cles-notifications.mjs` écrit les deux
 *     lignes à poser dans l'environnement (`VAPID_PUBLIC_KEY`,
 *     `VAPID_PRIVATE_KEY`), une fois pour toutes.
 *
 * Aucune bibliothèque : `node:crypto` sait tirer une paire P-256, et c'est tout
 * ce qu'il faut ici.
 */
import { generateKeyPairSync } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Une paire neuve : la publique non compressée (65 octets) et le scalaire privé, en base64url. */
export function nouvellesClesVapid() {
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = privateKey.export({ format: "jwk" });
  if (!jwk.x || !jwk.y || !jwk.d) throw new Error("La clé générée n'a pas ses trois parties.");
  const publique = Buffer.concat([Buffer.from([0x04]), Buffer.from(jwk.x, "base64url"), Buffer.from(jwk.y, "base64url")]);
  return { publique: publique.toString("base64url"), privee: jwk.d };
}

/**
 * La paire de l'espace, rangée dans `dossier/cles-notifications.json`
 * (lisible par lui seul), créée si elle manque. Un fichier illisible lève
 * plutôt que d'être remplacé : en écrire un neuf rendrait muets les téléphones
 * déjà abonnés, sans que rien ne le dise.
 */
export function clesDeLEspace(dossier) {
  const fichier = path.join(dossier, "cles-notifications.json");
  if (!existsSync(fichier)) writeFileSync(fichier, JSON.stringify(nouvellesClesVapid()), { mode: 0o600 });
  const lues = JSON.parse(readFileSync(fichier, "utf8"));
  if (typeof lues.publique !== "string" || typeof lues.privee !== "string") {
    throw new Error(`${fichier} ne porte pas les deux clés : à regarder, jamais à remplacer.`);
  }
  return lues;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { publique, privee } = nouvellesClesVapid();
  console.log(`VAPID_PUBLIC_KEY=${publique}`);
  console.log(`VAPID_PRIVATE_KEY=${privee}`);
}
