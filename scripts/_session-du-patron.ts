import assert from "node:assert/strict";
import { encode } from "next-auth/jwt";

export const NOM_COOKIE = "authjs.session-token";

/** Fabrique un cookie de session signé pour un identifiant donné. */
export async function cookiePour(utilisateurId: string, email: string, connecteIlYA = 0) {
  const secret = process.env.AUTH_SECRET;
  assert.ok(secret, "AUTH_SECRET est nécessaire pour fabriquer une session d'essai");
  const jeton = await encode({
    // Exactement ce que pose le rappel `jwt` de `src/auth.ts`.
    // `authentifieLe` : l'instant de la connexion, que la limite de trente
    // jours compte (sa décision du 26 octobre 2026). Sans lui, la session est
    // tenue pour trop ancienne, et le contrôle « session valide » rougirait.
    token: { sub: utilisateurId, utilisateurId, email, authentifieLe: Math.floor(Date.now() / 1000) - connecteIlYA },
    secret,
    salt: NOM_COOKIE,
    maxAge: 15 * 60,
  });
  return { entete: `${NOM_COOKIE}=${jeton}`, jeton };
}
