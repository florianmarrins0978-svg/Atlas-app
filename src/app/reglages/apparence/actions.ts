"use server";

import { getCurrentCtx } from "@/server/session-ctx";
import { ecrireCharte } from "@/server/repositories/charte-personne";
import type { NomCharte } from "@/lib/chartes";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";

/**
 * Choisir sa charte de couleurs.
 *
 * **Aucune garde de rôle** : « Apparence » appartient à l'ensemble « Moi ».
 * C'est le goût de la personne, et un salarié y a droit comme le patron.
 *
 * **La couleur ne dépend pas de la déclaration** : l'écran repeint `<html>`
 * lui-même, sans attendre le serveur (`ApparenceClient.tsx`), et
 * `test-chartes-e2e.ts` le vérifie. La déclaration sert la pastille cochée, qui
 * revenait d'avant après un retour en arrière. Le premier jet posait un
 * `revalidatePath("/", "layout")`, qui vidait en plus tous les préchargements
 * de l'application et avait ralenti une suite voisine jusqu'à la faire tomber ;
 * `declarerLEcriture` ne touche pas aux préchargements.
 */
export type ResultatCharte = { ok: true; charte: NomCharte | null } | { ok: false; raison: string };

export async function choisirCharteAction(nom: string): Promise<ResultatCharte> {
  const ctx = await getCurrentCtx();
  try {
    const retenue = await ecrireCharte(ctx.utilisateurId, nom);
    declarerLEcriture();
    return { ok: true, charte: retenue };
  } catch (erreur) {
    // Journalisé avant de rendre : un défaut muet se répare à l'aveugle.
    console.error("[reglages/apparence] choix de charte refusé", erreur);
    return { ok: false, raison: "Impossible d'enregistrer ce choix pour l'instant. Réessayez." };
  }
}
