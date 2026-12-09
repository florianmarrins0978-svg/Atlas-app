/**
 * CE QUE L'IA A LU SUR LE CALENDRIER DU CFA : les jours où l'apprenti est à
 * l'école. Sa demande du 9 décembre 2026 : *« soit en l'important avec les
 * fichiers, soit en le prenant en photo […] un PDF ou le mettre
 * manuellement »* (`appli/soignee/apprentie-ecole.html`).
 *
 * Le patron de `document-vehicule-lu.ts` : la réponse du modèle se relit ici,
 * en fonction pure éprouvée sans clé (`scripts/test-calendrier-ecole-lu.ts`) ;
 * l'appel au fournisseur vit dans `src/server/ai/services/lire-calendrier-ecole.ts`.
 *
 * **Rien ne se devine** (`docs/AGENT.md` §3). Une date qui n'existe pas, ou une
 * période qui finit avant de commencer, est ÉCARTÉE : la corriger reviendrait
 * à mettre au planning un jour que le document ne dit pas. Ce qui reste passe
 * par la même relecture que la saisie à la main (`relirePeriodesDEcole`) : tri,
 * fusion de ce qui se touche, plafond. Le patron vérifie ensuite chaque période
 * avant de valider : la lecture propose, elle n'écrit rien.
 */

import { relirePeriodesDEcole, type PeriodeDEcole } from "./jours-d-ecole";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function jourReel(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const j = v.trim();
  if (!DATE.test(j)) return null;
  const d = new Date(`${j}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === j ? j : null;
}

export const AUCUNE_PERIODE_LUE = "Cause n'a lu aucune période sur ce document.";

/**
 * Le texte du modèle, transformé en périodes d'école, ou la raison de n'en
 * rendre aucune. Forme attendue : `{"periodes":[{"du":"AAAA-MM-JJ","au":"AAAA-MM-JJ"}]}`.
 */
export function lireReponseCalendrierEcole(
  texte: string
): { ok: true; periodes: PeriodeDEcole[] } | { ok: false; raison: string } {
  const debut = texte.indexOf("{");
  const fin = texte.lastIndexOf("}");
  if (debut === -1 || fin <= debut) return { ok: false, raison: AUCUNE_PERIODE_LUE };
  let brut: unknown;
  try {
    brut = JSON.parse(texte.slice(debut, fin + 1));
  } catch {
    // Une réponse qui n'est pas du JSON ne dit rien du calendrier : aucune
    // période, et la saisie à la main reste là.
    return { ok: false, raison: AUCUNE_PERIODE_LUE };
  }
  const liste = (brut as { periodes?: unknown })?.periodes;
  if (!Array.isArray(liste)) return { ok: false, raison: AUCUNE_PERIODE_LUE };

  const gardees: { premierJour: string; dernierJour: string }[] = [];
  for (const p of liste) {
    const du = jourReel((p as { du?: unknown })?.du);
    const au = jourReel((p as { au?: unknown })?.au);
    if (!du || !au || au < du) continue;
    gardees.push({ premierJour: du, dernierJour: au });
  }
  if (gardees.length === 0) return { ok: false, raison: AUCUNE_PERIODE_LUE };

  const relues = relirePeriodesDEcole(gardees);
  if (!relues.ok) return { ok: false, raison: "Ce document porte trop de périodes pour un calendrier d'école." };
  return relues;
}
