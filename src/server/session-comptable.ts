import { cookies } from "next/headers";
import { DUREE_DU_COOKIE_COMPTABLE_S } from "@/lib/acces-comptable";
import { protocoleSur } from "./double-verification-connexion";

/**
 * LE COOKIE DE LA SESSION DU COMPTABLE (migration 0231).
 *
 * Il ne porte qu'un jeton tiré au hasard ; la base n'en garde que l'empreinte
 * (`repositories/acces-comptables.ts`). **Il ne sert que sous `/comptable`** :
 * le navigateur ne l'envoie à aucun écran du patron, et un artisan qui serait
 * aussi le comptable d'un autre garde ses deux sessions séparées.
 *
 * `httpOnly` : un script de la page ne le lit pas. `lax` : il suit le lien de
 * l'e-mail d'invitation.
 */
export const COOKIE_COMPTABLE = "cause-comptable";

/** Pose le cookie, ou le renouvelle pour 400 jours (le plus long qu'un navigateur garde). */
export async function poserLaSessionComptable(jeton: string): Promise<void> {
  (await cookies()).set(COOKIE_COMPTABLE, jeton, {
    httpOnly: true,
    sameSite: "lax",
    secure: await protocoleSur(),
    path: "/comptable",
    maxAge: DUREE_DU_COOKIE_COMPTABLE_S,
  });
}

export async function jetonDeLaSessionComptable(): Promise<string> {
  return (await cookies()).get(COOKIE_COMPTABLE)?.value ?? "";
}

export async function oterLaSessionComptable(): Promise<void> {
  (await cookies()).delete({ name: COOKIE_COMPTABLE, path: "/comptable" });
}
