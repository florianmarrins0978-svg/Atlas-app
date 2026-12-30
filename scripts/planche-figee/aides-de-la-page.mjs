// Les gestes de toute retouche de planche, écrits une fois : `composer` les
// passe à chaque `retouches`, en troisième argument.
//
// Vingt-trois composeurs de `appli/scripts/` en recopient encore leur version
// (`docs/doublons-et-rustines.md`) : leurs écrans figés n'existent plus, et un
// composeur qu'on ne peut pas recomposer ne prouve pas qu'il rend la même
// planche. Chacun vient ici quand sa planche se refige.
//
// **La fonction s'exécute DANS la page que `composer` monte**, comme les
// retouches : elle ne peut rien importer, et `composer` la passe par son texte.

/** @param {(nom: string) => HTMLElement} etat l'état figé de ce nom */
export function aidesDeLaPage(etat) {
  const un = (racine, sel) => {
    const e = racine.querySelector(sel);
    if (!e) throw new Error(`${sel} absent de ${racine.dataset.planche}`);
    return e;
  };
  const tous = (racine, sel) => {
    const l = [...racine.querySelectorAll(sel)];
    if (l.length === 0) throw new Error(`${sel} absent de ${racine.dataset.planche}`);
    return l;
  };
  const va = (el, cible, phrase) => {
    el.dataset.va = cible;
    if (phrase) el.dataset.dit = phrase;
    else delete el.dataset.dit;
  };
  const dit = (el, phrase) => {
    delete el.dataset.va;
    el.dataset.dit = phrase;
  };
  // Un onglet de la barre du bas (`AtlasBottomNav.tsx`), par son adresse.
  const onglet = (racine, href) => un(racine, `nav[aria-label="Navigation principale"] a[href="${href}"]`);
  return { etat, un, tous, va, dit, onglet };
}
