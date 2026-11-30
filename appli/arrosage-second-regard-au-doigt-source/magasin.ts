/**
 * PLANCHE « LE SECOND REGARD AU DOIGT » (`appli/arrosage-second-regard-au-doigt.html`).
 * Rien de ceci n'entre dans l'application : c'est le seul changement que la
 * planche propose, posé sur le vrai écran du plan (`CLAUDE.md` §3 bis, 2 quinquies).
 *
 * Sa réponse du 30 novembre 2026 à « Avec « Ailleurs », veux-tu pouvoir placer
 * le second regard au doigt sur le plan ? » : « oui ».
 *
 * Ce magasin tient la place du second regard, que l'écran ne connaît pas encore.
 */
import { useSyncExternalStore } from "react";
import { calculerPlan } from "@/lib/arrosage/calcul.js";
import { dessinerPlan, type Dessin, type ZoneDessinee } from "@/lib/arrosage/plan-dessine";
import type { ParametresPlan } from "@/lib/arrosage/consignes";
import type { Point } from "@/lib/arrosage/trace";

type Etat = { parametres: ParametresPlan | null; place: Point | null; voiesDuPremier: number | null };
let etat: Etat = { parametres: null, place: null, voiesDuPremier: null };
const abonnes = new Set<() => void>();

export function poser(changement: Partial<Etat>) {
  // Rien de changé, rien à repeindre : sans cela, chaque rendu qui pose réveille tous les abonnés, en boucle.
  if ((Object.keys(changement) as (keyof Etat)[]).every((k) => etat[k] === changement[k])) return;
  etat = { ...etat, ...changement };
  abonnes.forEach((f) => f());
}

export function useMagasin(): Etat {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => etat,
    () => etat
  );
}

/** Le tuyau suit les axes : du premier regard au second, en Manhattan, au décimètre. */
export function distanceDesRegards(a: Point, b: Point): number {
  return Math.round((Math.abs(a.x - b.x) + Math.abs(a.y - b.y)) * 10) / 10;
}

/** Les zones du calcul, réduites aux réseaux d'un regard : chacun se trace depuis le sien. */
function seulement(zones: ZoneDessinee[], garder: (reseau: number) => boolean): ZoneDessinee[] {
  return zones.map((z) => ({
    ...z,
    points: z.points.filter((p) => p.reseau !== undefined && garder(p.reseau)),
    sorties: z.sorties?.filter((r) => r !== undefined && garder(r)),
  }));
}

/**
 * Ce que la planche propose : les réseaux du premier regard tracés depuis lui,
 * ceux du second depuis lui. Chaque carte montre la tranchée et le regard du
 * sien, et les autres réseaux en pâle, comme aujourd'hui.
 */
export function dessinsDesDeuxRegards(parametres: ParametresPlan, place: Point, voiesDuPremier: number): { premier: Dessin; second: Dessin } | null {
  const calcul = calculerPlan(parametres as never) as unknown as { dessin: ZoneDessinee[]; couleurs: string[] };
  const un = dessinerPlan(seulement(calcul.dessin, (r) => r < voiesDuPremier), parametres.nourrice, calcul.couleurs);
  const deux = dessinerPlan(seulement(calcul.dessin, (r) => r >= voiesDuPremier), place, calcul.couleurs);
  if (!un.ok || !deux.ok) return null;
  const reseaux = [...un.dessin.reseaux, ...deux.dessin.reseaux];
  return { premier: { ...un.dessin, reseaux }, second: { ...deux.dessin, reseaux } };
}
