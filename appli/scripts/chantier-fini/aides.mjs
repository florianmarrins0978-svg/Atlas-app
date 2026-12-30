// Ce que les deux planches « Chantier fini » posent à la main sur les vrais
// écrans (`composer.mjs`, le choix, et `chemin.mjs`, le chemin complet), écrit
// une fois : l'interrupteur « Chantier fini », en A sur sa facture ou en B sur
// sa feuille au planning, et « La facture » de sa feuille rouverte.
//
// **Ils s'exécutent DANS la page que `composer` monte**, comme les retouches :
// chaque composeur passe `aides.toString()` dans ses données, et ses retouches
// l'évaluent avec les aides communes que `composer` leur donne
// (`scripts/planche-figee/aides-de-la-page.mjs`).

/**
 * @param {{ etat: (nom: string) => HTMLElement, un: Function, tous: Function }} page les aides de la page
 * @param {{ libere: string }} d « Jeudi 31 se libère au planning »
 */
export function aides({ etat, un, tous }, d) {
  // Le repère de l'interrupteur, posé ici et cherché ici seulement.
  const FINI = "chantier-fini";
  const leFini = (racine) => un(racine, `[data-atlas="${FINI}"]`);
  const lignesDe = (racine) => tous(racine, 'button[aria-label^="Ouvrir le chantier"]');

  // L'interrupteur : celui de « Facture acquittée », le même dessin
  // (`src/app/chantiers/[id]/facture/ReglementsRecus.tsx`).
  const interrupteur = (allume) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "switch");
    b.setAttribute("aria-checked", String(allume));
    b.setAttribute("aria-label", "Chantier fini");
    b.dataset.atlas = FINI;
    b.className = "relative h-7 w-[46px] flex-none rounded-full";
    b.style.backgroundColor = allume ? "var(--atlas-rust, #2f3b2f)" : "var(--atlas-line, rgba(28,28,26,0.12))";
    const bouton = document.createElement("span");
    bouton.className = "absolute top-[3px] h-[22px] w-[22px] rounded-full";
    bouton.style.left = allume ? "21px" : "3px";
    bouton.style.backgroundColor = "var(--atlas-card, #faf9f5)";
    b.append(bouton);
    return b;
  };
  const ligneFini = (allume, style) => {
    const l = document.createElement("div");
    l.className = "flex items-center justify-between gap-3 text-[15px]";
    l.style.cssText = `${style};border-top:1px solid var(--atlas-lineSoft, rgba(28,28,26,0.07));color:var(--atlas-ink, #1c1c1a)`;
    const mot = document.createElement("span");
    mot.textContent = "Chantier fini";
    if (!allume) {
      const sous = document.createElement("small");
      sous.className = "block text-[12.5px]";
      sous.style.color = "var(--atlas-muted, #8a8578)";
      sous.textContent = d.libere;
      mot.append(sous);
    }
    l.append(mot, interrupteur(allume));
    l.dataset.defiler = "";
    return l;
  };
  // A : sous la date des travaux de sa facture, dans le même cadre.
  const finiSurLaFacture = (nom, allume) =>
    un(etat(nom), 'input[data-atlas="date-travaux-facture"]').closest("label").after(ligneFini(allume, "margin-top:14px;padding-top:12px"));
  // B : sur sa feuille au planning, sous ses portes, à leur pas.
  const finiSurLaFeuille = (nom, allume) => un(etat(nom), '[data-atlas="porte-client"]').after(ligneFini(allume, "padding:16px 4px"));
  // Rouverte après le geste, sa feuille dit « La facture » : elle est ouverte,
  // et la règle d'aujourd'hui ne connaît que la facture envoyée
  // (`portesDuPlanning`), d'où « Créer la facture ».
  const laFactureSurLaFeuille = (nom) => {
    const porte = un(etat(nom), '[data-atlas="porte-facture"]');
    const mots = [...porte.querySelectorAll("*"), porte].find((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() === "Créer la facture"));
    if (!mots) throw new Error(`« Créer la facture » absent de ${nom}`);
    for (const n of mots.childNodes) if (n.nodeType === 3 && n.textContent.trim() === "Créer la facture") n.textContent = "La facture";
  };
  return { leFini, lignesDe, finiSurLaFacture, finiSurLaFeuille, laFactureSurLaFeuille };
}
