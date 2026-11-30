/**
 * LES DEUX REGARDS, sa planche du 29 novembre 2026
 * (`appli/arrosage-deux-regards.html`) : *« ça peut être les deux, soit côte à
 * côte, soit ailleurs dans le jardin. Donc il faut que l'utilisateur puisse
 * choisir et mettre la distance qui sépare les deux regards. »*
 *
 * Une seule lecture de ce qu'il tape, pour l'écran (`NourriceEclatee.tsx`) et
 * pour la saisie relue d'un plan enregistré (`consignes.ts`) : deux bornes
 * écrites deux fois finiraient par diverger (`CLAUDE.md` §3).
 */

export type Regards = { ou: "cote" | "ailleurs"; distance: number | null };

/**
 * Au-delà, ce n'est plus un jardin : c'est une saisie qui a dérapé. La même
 * borne de survie que les cotes (`cotesDuPlanTiennentDebout`), pas une règle
 * métier.
 */
export const DISTANCE_REGARDS_MAX = 500;

/** Vide : à mesurer, rien ne se devine (`.claude/rules/arrosage.md`, règle 1). */
function distanceTient(d: unknown): boolean {
  return d === null || (typeof d === "number" && Number.isFinite(d) && d > 0 && d <= DISTANCE_REGARDS_MAX);
}

/** Ce qu'il tape dans « Distance entre les deux regards », la virgule comprise. */
export function lireLaDistance(texte: string): { ok: true; distance: number | null } | { ok: false } {
  const t = texte.replace(",", ".").trim();
  if (!t) return { ok: true, distance: null };
  const d = Number(t);
  return distanceTient(d) ? { ok: true, distance: d } : { ok: false };
}

/** Une saisie relue : un navigateur qui ne joue pas le jeu n'envoie pas 10 km au calcul. */
export function regardsTiennentDebout(r: unknown): r is Regards {
  if (typeof r !== "object" || r === null) return false;
  const { ou, distance } = r as Record<string, unknown>;
  return (ou === "cote" || ou === "ailleurs") && distanceTient(distance);
}

/** « 12,5 m » : au décimètre, la virgule française. */
export function metres(d: number): string {
  return `${String(Math.round(d * 10) / 10).replace(".", ",")} m`;
}

/**
 * « Ailleurs » : les réseaux du second regard partent de lui, et le plan les
 * trace encore depuis le premier. Ce qui n'est pas calculé se dit.
 */
export function phraseDuSecondRegard(voiesDuPremier: number, voies: number): string {
  return `R${voiesDuPremier + 1} à R${voies} partent du second regard : le plan les trace depuis le premier.`;
}
