"use server";

import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerProprietaire } from "@/server/autorisation";
import { nePlusRetenir } from "@/server/repositories/categories-retenues";
import type { Ctx } from "@/server/repositories/context";
import { poserLeCompteDuPatron, poserNumerosDeCompte, rendreLesNumerosProposes } from "@/server/repositories/entreprises";
import { estCleCompta, lireIntitule, type CleCompta } from "@/lib/categories-comptables";
import { estUnIdentifiant } from "@/lib/identifiant";

export type Resultat = { ok: true; numero?: string } | { ok: false; raison: string };

/** Le même passage pour les quatre gestes de l'écran : le patron seul, un refus en valeur, une panne journalisée AVANT de rendre. */
async function parLePatronSeul(quoi: string, panne: string, geste: (ctx: Ctx) => Promise<Resultat>): Promise<Resultat> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, quoi);
  } catch {
    return { ok: false, raison: "Seul le patron change les numéros de compte." };
  }
  try {
    const r = await geste(ctx);
    if (r.ok) declarerLEcriture();
    return r;
  } catch (erreur) {
    console.error(`[reglages/comptes] refusé : ${quoi}`, erreur);
    return { ok: false, raison: panne };
  }
}

const CATEGORIE_INCONNUE: Resultat = { ok: false, raison: "Cette catégorie n'existe pas." };

/** Le numéro et l'intitulé d'une catégorie, relus par la même règle que sous une ligne de sa comptable (`lireLaCorrection`). */
export async function poserCompteAction(cle: string, numero: string, intitule: string | null): Promise<Resultat> {
  return parLePatronSeul("changer un numéro de compte", "Le numéro n'a pas pu être enregistré. Réessayez.", async (ctx) => {
    if (!estCleCompta(cle)) return CATEGORIE_INCONNUE;
    const r = await poserLeCompteDuPatron(ctx, cle, { numero, intitule: lireIntitule(intitule) });
    return r.ok ? { ok: true, numero: r.numeros[cle] } : r;
  });
}

/**
 * Les numéros repris du FEC de son comptable, en une fois. Le fichier est lu
 * dans le téléphone ; ce qui arrive ici n'est qu'une liste de numéros, relue
 * par la même règle que la feuille d'un compte : rien de plus que ce qu'il
 * pourrait taper un par un.
 */
export async function reprendreLesNumerosAction(numeros: Record<string, string>): Promise<Resultat> {
  return parLePatronSeul("changer les numéros de compte", "Les numéros n'ont pas pu être enregistrés. Réessayez.", async (ctx) => {
    const changements: Partial<Record<CleCompta, string>> = {};
    for (const [cle, numero] of Object.entries(numeros ?? {})) {
      if (!estCleCompta(cle) || typeof numero !== "string") return CATEGORIE_INCONNUE;
      changements[cle] = numero;
    }
    const r = await poserNumerosDeCompte(ctx, changements);
    return r.ok ? { ok: true } : r;
  });
}

/** Tous les numéros rendus à ceux de Cause. */
export async function rendreLesNumerosAction(): Promise<Resultat> {
  return parLePatronSeul("rendre les numéros de compte", "Les numéros n'ont pas pu être rendus. Réessayez.", async (ctx) => {
    await rendreLesNumerosProposes(ctx);
    return { ok: true };
  });
}

/** « Ne plus retenir » un fournisseur : ses prochains tickets reprennent la catégorie que dit leur pièce. */
export async function nePlusRetenirAction(id: string): Promise<Resultat> {
  return parLePatronSeul("oublier un fournisseur retenu", "Ce fournisseur est resté retenu. Réessayez.", async (ctx) => {
    if (!estUnIdentifiant(id)) return { ok: false, raison: "Ce fournisseur n'existe pas." };
    await nePlusRetenir(ctx, id);
    return { ok: true };
  });
}
