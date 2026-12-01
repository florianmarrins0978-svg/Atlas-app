/**
 * L'ADRESSE DE L'APERÇU DU DOSSIER, dans les deux sens (planche
 * `appli/soignee/apercu-du-dossier.html`, validée le 1er décembre 2026).
 *
 * Le dossier n'existe pas encore : il se compose à chaque ouverture, à partir
 * de ses deux dates. L'écran et la route du PDF lisent les mêmes paramètres
 * par la même fonction, pour qu'ils composent le même dossier.
 */

export const CHEMIN_APERCU = "/termines/comptable/apercu";

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** `du` ne se donne qu'au tout premier dossier ; ensuite le serveur le déduit. */
export type DemandeDApercu = { du: string | null; au: string };

function requete(d: DemandeDApercu): string {
  const p = new URLSearchParams({ au: d.au });
  if (d.du) p.set("du", d.du);
  return p.toString();
}

export function adresseDeLApercu(d: DemandeDApercu): string {
  return `${CHEMIN_APERCU}?${requete(d)}`;
}

/** Le PDF de l'aperçu, que la visionneuse peint (son chemin finit par `/pdf`). */
export function adresseDuPdfDeLApercu(d: DemandeDApercu): string {
  return `${CHEMIN_APERCU}/pdf?${requete(d)}`;
}

/** Ce que l'adresse demande, ou `null` si une date n'est pas lisible. */
export function demandeDApercu(p: { du?: unknown; au?: unknown }): DemandeDApercu | null {
  const au = typeof p.au === "string" && JOUR.test(p.au) ? p.au : null;
  if (!au) return null;
  if (p.du === undefined || p.du === null || p.du === "") return { du: null, au };
  return typeof p.du === "string" && JOUR.test(p.du) ? { du: p.du, au } : null;
}
