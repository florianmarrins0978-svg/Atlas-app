"use client";
import { useEffect, useRef, useState, type ChangeEvent, type FocusEvent } from "react";

/**
 * ─── UNE CASE QUI N'AFFICHE PAS CE QU'ELLE REFUSE ───────────────────────────
 *
 * **Sa règle du 17 décembre 2026 :** *« Un prix négatif doit être refusé et
 * pas affiché »*. Sur une case que rien en base ne tient encore (le total
 * d'un ticket, un montant reçu en attente ou sur la facture, l'avoir, le jour
 * par homme de la feuille, la quantité d'un partenaire à l'heure, dans la
 * feuille comme dans la dictée, le prix d'achat d'un fournisseur, le total
 * d'une facture hors de Cause), « -50 » quitté restait écrit au-dessus de la phrase qui le refusait : l'écran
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
 *
 * `vientDeRefuser` éteint les boutons qui enregistrent ce que la case porte
 * (`useJusquAuGesteSuivant`, ci-dessous). Quand ce bouton vit dans un autre
 * composant que la case (« Continuer » de la dictée, sous la carte de la main
 * d'œuvre), l'écran qui le porte passe le sien en `apresLeRefus` : la case
 * l'arme, le bouton le lit (la revue des oublis du 19 décembre 2026).
 */
export function useCaseQuiRefuse({
  valeur,
  poser,
  lire,
  dire,
  garder,
  apresLeRefus: celuiDeLEcran,
}: {
  valeur: string;
  poser: (valeur: string) => void;
  lire: (valeur: string) => { ok: true } | { ok: false; raison: string };
  dire: (raison: string | null) => void;
  garder?: () => () => void;
  apresLeRefus?: ApresUnRefus;
}) {
  const avant = useRef(valeur);
  const reprendreACote = useRef<(() => void) | null>(null);
  const leSien = useJusquAuGesteSuivant();
  const apresLeRefus = celuiDeLEcran ?? leSien;
  // Revenir dans la case est un geste aussi : un lecteur d'écran y revient
  // sans poser de doigt.
  const entrer = () => {
    apresLeRefus.lever();
    avant.current = valeur;
    reprendreACote.current = garder?.() ?? null;
  };
  // Une dictée remplit la case sans une touche : la frappe rallume aussi.
  const taper = (tape: string) => {
    apresLeRefus.lever();
    dire(null);
    poser(tape);
  };
  // Ce que la CASE porte, pas l'état : le dernier caractère tapé peut ne pas
  // être encore rendu quand le doigt la quitte.
  const sortir = (porte: string) => {
    const lu = lire(porte);
    if (lu.ok) return;
    poser(avant.current);
    reprendreACote.current?.();
    apresLeRefus.armer();
    dire(lu.raison);
  };
  return {
    vientDeRefuser: apresLeRefus.actif,
    caseProps: {
      value: valeur,
      onFocus: entrer,
      onChange: (e: ChangeEvent<HTMLInputElement>) => taper(e.target.value),
      onBlur: (e: FocusEvent<HTMLInputElement>) => sortir(e.currentTarget.value),
    },
    // Les mêmes gestes pour une case `ChampChiffre`, qui tient elle-même sa
    // sortie (`onFini`) : un chiffre de la base y passe (CLAUDE.md §3), et la
    // case de l'acompte noté au planning la porte.
    champChiffreProps: { valeur, onFocus: entrer, onChange: taper, onFini: sortir },
  };
}

/**
 * **Le geste qui quitte une case sur un refus n'enregistre rien** (une sonde
 * du 18 décembre 2026). Il la quitte souvent en touchant le bouton d'à côté :
 * la case reprenait sa valeur, le bouton se rallumait dans le même geste, et
 * l'appui enregistrait la valeur d'avant (120 € de règlement, 280 € de main
 * d'œuvre, le prix d'un fournisseur, un contrat parti chez le client à son
 * ancien prix). `actif` éteint les boutons qui enregistrent ce que la case
 * porte, de `armer` (le refus) au geste SUIVANT : le doigt qui se pose, une
 * touche, ou `lever` (la case reprise ou retapée). Le geste qui a quitté la
 * case avait déjà posé son doigt avant la sortie ; l'appui d'après enregistre
 * ce que la case montre. Un bouton éteint au moment de l'appui ne le reçoit
 * pas, au doigt comme à la souris, et le geste suivant l'atteint (Chromium,
 * même sonde).
 *
 * Écartés : avaler tout clic (« Annuler » et la navigation avec), attendre
 * que la case soit retouchée (un bouton grisé sans raison), une minuterie.
 * Un bouton qui ne lit pas la case (« J'ai reçu le paiement » solde le reste
 * dû) n'a pas à le prendre.
 */
export type ApresUnRefus = ReturnType<typeof useJusquAuGesteSuivant>;

export function useJusquAuGesteSuivant() {
  const [actif, setActif] = useState(false);
  useEffect(() => {
    if (!actif) return;
    const lever = () => setActif(false);
    window.addEventListener("pointerdown", lever, true);
    window.addEventListener("keydown", lever, true);
    return () => {
      window.removeEventListener("pointerdown", lever, true);
      window.removeEventListener("keydown", lever, true);
    };
  }, [actif]);
  return { actif, armer: () => setActif(true), lever: () => setActif(false) };
}
