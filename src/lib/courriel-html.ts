/**
 * La partie HTML d'un e-mail de Cause, tirée de son texte, et seulement quand
 * ce texte porte un lien.
 *
 * **Pourquoi elle existe : sa capture du 14 décembre 2026.** L'invitation du
 * comptable est arrivée avec son adresse en noir, à recopier à la main : en
 * texte brut seul, c'est la messagerie qui décide d'en faire un lien, et la
 * sienne ne l'a pas fait. Un `<a href>` ne se devine pas, il se touche partout.
 *
 * **Le HTML EST le texte**, échappé, ses lignes gardées, ses liens rendus
 * touchables : jamais un second texte écrit à côté, qui finirait par dire
 * autre chose que le premier (`CLAUDE.md` §3). Aucun style : la messagerie
 * garde sa police et ses couleurs, l'e-mail se lit comme avant.
 *
 * Un texte sans lien rend `null` : il part en texte seul, comme les codes.
 */

const LIEN = /https?:\/\/[^\s<>"]+/g;
/** Le point qui finit une phrase n'appartient pas à l'adresse qui la précède. */
const PONCTUATION_FINALE = /[.,;:!?)]+$/;

function echapper(texte: string): string {
  return texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function htmlDuCourriel(texte: string): string | null {
  let html = "";
  let lu = 0;
  for (const trouve of texte.matchAll(LIEN)) {
    const lien = trouve[0].replace(PONCTUATION_FINALE, "");
    html += `${echapper(texte.slice(lu, trouve.index))}<a href="${echapper(lien)}">${echapper(lien)}</a>`;
    lu = trouve.index + lien.length;
  }
  if (lu === 0) return null;
  html += echapper(texte.slice(lu));
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><div>${html.replace(/\n/g, "<br>")}</div></body></html>`;
}
