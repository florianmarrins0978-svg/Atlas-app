// Ce que Next exécute dans le navigateur avant que la page réponde (convention
// `instrumentation-client` du cadre, `node_modules/next/dist/docs/01-app/
// 03-api-reference/03-file-conventions/instrumentation-client.md`).
//
// **Une seule chose s'y fait** : rattraper un lien resté sans effet quand il
// revient sur Cause après une longue absence. Pourquoi, et pourquoi ainsi :
// `src/lib/retour-de-veille.ts`, où vit la règle, éprouvée sans navigateur.
//
// **Ici, parce que c'est le seul endroit qui voit TOUS les liens.** Un composant
// monté par le gabarit ne saurait rien d'un `router.push` lancé ailleurs, et
// recopier la garde écran par écran laisserait l'écran suivant sans elle.
// `onRouterTransitionStart` est appelé par Next pour chaque navigation, d'où
// qu'elle parte.
//
// **La racine n'est pas ici, et elle ne peut pas l'être** : la requête qui ne
// répond plus est perdue par le téléphone, et Next ne borne pas son attente.
// Ce fichier borne l'attente du GESTE, de ce côté-ci : c'est le délai qui
// manquait, pas une couche qui en recouvre une autre. Le jour où Next borne ses
// requêtes, il se relit.

import {
  DELAI_SANS_CHANGEMENT_MS,
  aSurveiller,
  adresseARouvrir,
  type LienEnCours,
  type Retour,
} from "@/lib/retour-de-veille";

let cacheeDepuis: number | null = document.visibilityState === "hidden" ? Date.now() : null;
let dernierRetour: Retour | null = null;
let minuteur: ReturnType<typeof setTimeout> | null = null;

document.addEventListener("visibilitychange", () => {
  const maintenant = Date.now();
  if (document.visibilityState === "hidden") {
    cacheeDepuis = maintenant;
    return;
  }
  if (cacheeDepuis !== null) dernierRetour = { revenuA: maintenant, absenceMs: maintenant - cacheeDepuis };
  cacheeDepuis = null;
});

export function onRouterTransitionStart(url: string, genre: "push" | "replace" | "traverse") {
  // Un retour en arrière : le navigateur a déjà changé l'adresse avant que Next
  // ne s'en saisisse, elle ne dirait donc pas s'il a abouti.
  if (genre === "traverse") return;
  const maintenant = Date.now();
  if (!aSurveiller(dernierRetour, maintenant)) return;

  const lien: LienEnCours = {
    cible: new URL(url, location.href).href,
    depuis: location.href,
    toucheA: maintenant,
  };
  // Le dernier lien touché est celui qu'il veut : un second toucher remplace le
  // premier, sans quoi la page rouvrirait celle qu'il a abandonnée.
  if (minuteur !== null) clearTimeout(minuteur);
  minuteur = setTimeout(() => {
    minuteur = null;
    const adresse = adresseARouvrir(lien, location.href);
    if (adresse !== null) location.assign(adresse);
  }, DELAI_SANS_CHANGEMENT_MS);
}
