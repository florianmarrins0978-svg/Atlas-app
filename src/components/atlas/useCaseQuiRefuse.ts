"use client";
import { useRef, type ChangeEvent, type FocusEvent } from "react";

/**
 * ─── UNE CASE QUI N'AFFICHE PAS CE QU'ELLE REFUSE ───────────────────────────
 *
 * **Sa règle du 17 décembre 2026 :** *« Un prix négatif doit être refusé et
 * pas affiché »*. Sur une case que rien en base ne tient encore (le total
 * d'un ticket, un montant reçu, le jour par homme de la feuille, le prix
 * d'achat d'un fournisseur, le total d'une facture hors de Cause), « -50 »
 * quitté restait écrit au-dessus de la phrase qui le refusait : l'écran
 * montrait ce qu'il venait de refuser. Les photos du lot l'ont montré, aucun
 * test ne le lisait.
 *
 *   · **pendant la frappe**, la case porte ce que le doigt tape, et aucune
 *     phrase : « 12 500 » passe par « 12 5 » (revue des oublis du lot) ;
 *   · **quittée sur un refus**, elle reprend ce qu'elle portait quand le doigt
 *     s'y est posé, et `dire` pose la phrase à la place de l'écran.
 *
 * **Une seule phrase par écran, la dernière** : `dire` est la place que
 * l'écran a pour ses refus. Chaque case tenait la sienne, et la phrase d'un
 * total refusé restait devant celle de la TVA refusée ensuite (revue des
 * oublis du 18 décembre). La touche suivante, dans n'importe quelle case,
 * l'efface.
 *
 * `poser` est le geste entier de l'écran pour cette case (la TVA qui suit le
 * total) : la valeur reprise le rejoue. Ce que la frappe a changé À CÔTÉ de
 * la case (la TVA devenue « écrite par lui », la coche d'un repas) ne se
 * déduit pas de la valeur : `garder`, appelé quand le doigt se pose, rend de
 * quoi le reprendre.
 *
 * Une case dont le prix est en base le reprend du serveur (Mes tarifs, la
 * grille, la main d'œuvre de la facture, le devis). Le contrat d'entretien,
 * qui s'enregistre pendant la frappe, reprend son dernier texte lisible :
 * celui que la base garde déjà, pas celui d'avant le geste
 * (`ContratClient.tsx`).
 */
export function useCaseQuiRefuse({
  valeur,
  poser,
  lire,
  dire,
  garder,
}: {
  valeur: string;
  poser: (valeur: string) => void;
  lire: (valeur: string) => { ok: true } | { ok: false; raison: string };
  dire: (raison: string | null) => void;
  garder?: () => () => void;
}) {
  const avant = useRef(valeur);
  const reprendreACote = useRef<(() => void) | null>(null);
  return {
    value: valeur,
    onFocus: () => {
      avant.current = valeur;
      reprendreACote.current = garder?.() ?? null;
    },
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      dire(null);
      poser(e.target.value);
    },
    // Ce que la CASE porte, pas l'état : le dernier caractère tapé peut ne
    // pas être encore rendu quand le doigt la quitte.
    onBlur: (e: FocusEvent<HTMLInputElement>) => {
      const lu = lire(e.currentTarget.value);
      if (lu.ok) return;
      poser(avant.current);
      reprendreACote.current?.();
      dire(lu.raison);
    },
  };
}
