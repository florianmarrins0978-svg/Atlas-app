"use server";

import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerProprietaire } from "@/server/autorisation";
import { poserLeCompteDuPatron, poserNumerosDeCompte, rendreLesNumerosProposes } from "@/server/repositories/entreprises";
import { estCleCompta, lireIntitule, type CleCompta } from "@/lib/categories-comptables";

export type Resultat = { ok: true; numero?: string } | { ok: false; raison: string };

/** Le numéro et l'intitulé d'une catégorie, relus par la même règle que sous une ligne de sa comptable (`lireLaCorrection`). Le patron seul. */
export async function poserCompteAction(cle: string, numero: string, intitule: string | null): Promise<Resultat> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "changer un numéro de compte");
  } catch {
    return { ok: false, raison: "Seul le patron change les numéros de compte." };
  }
  if (!estCleCompta(cle)) return { ok: false, raison: "Cette catégorie n'existe pas." };
  try {
    const r = await poserLeCompteDuPatron(ctx, cle, { numero, intitule: lireIntitule(intitule) });
    if (!r.ok) return r;
    declarerLEcriture();
    return { ok: true, numero: r.numeros[cle] };
  } catch (erreur) {
    // Journalisé AVANT de rendre : un défaut muet se répare à l'aveugle.
    console.error("[reglages/comptes] numéro refusé", erreur);
    return { ok: false, raison: "Le numéro n'a pas pu être enregistré. Réessayez." };
  }
}

/**
 * Les numéros repris du FEC de son comptable, en une fois. Le fichier est lu
 * dans le téléphone ; ce qui arrive ici n'est qu'une liste de numéros, relue
 * par la même règle que la feuille d'un compte : rien de plus que ce qu'il
 * pourrait taper un par un.
 */
export async function reprendreLesNumerosAction(numeros: Record<string, string>): Promise<Resultat> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "changer les numéros de compte");
  } catch {
    return { ok: false, raison: "Seul le patron change les numéros de compte." };
  }
  const changements: Partial<Record<CleCompta, string>> = {};
  for (const [cle, numero] of Object.entries(numeros ?? {})) {
    if (!estCleCompta(cle) || typeof numero !== "string") return { ok: false, raison: "Cette catégorie n'existe pas." };
    changements[cle] = numero;
  }
  try {
    const r = await poserNumerosDeCompte(ctx, changements);
    if (!r.ok) return r;
    declarerLEcriture();
    return { ok: true };
  } catch (erreur) {
    console.error("[reglages/comptes] reprise des numéros du comptable refusée", erreur);
    return { ok: false, raison: "Les numéros n'ont pas pu être enregistrés. Réessayez." };
  }
}

/** Tous les numéros rendus à ceux de Cause. Le patron seul. */
export async function rendreLesNumerosAction(): Promise<Resultat> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "rendre les numéros de compte");
  } catch {
    return { ok: false, raison: "Seul le patron change les numéros de compte." };
  }
  try {
    await rendreLesNumerosProposes(ctx);
    declarerLEcriture();
    return { ok: true };
  } catch (erreur) {
    console.error("[reglages/comptes] retour aux numéros proposés refusé", erreur);
    return { ok: false, raison: "Les numéros n'ont pas pu être rendus. Réessayez." };
  }
}
