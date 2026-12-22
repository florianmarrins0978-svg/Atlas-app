// L'état où la planche s'ouvre : son geste du 22 décembre 2026. Il vient de
// photographier son devis (logo, place, fond de page, police, couleurs) ; la
// facture porte encore l'allure d'origine.
import type { Allure } from "../../../src/lib/allure-documents";
import type { PlacesDuPapier } from "../../../src/lib/places-du-papier";

export const ALLURE_DE_LA_PHOTO: Allure = { typographie: "carlito", fond: "#ffffff", accent: "#000000" };

/** Le logo au milieu de l'en-tête, le même, pâle, derrière le tableau : les places de `photo-reprend-le-logo/figer.mjs`. */
export const PLACES_DE_LA_PHOTO: PlacesDuPapier = {
  tete: { x: 200, t: 30, w: 195, a: 0, intensite: 1, visible: true },
  fond: { x: 69, t: 350, w: 457, a: 0, intensite: 0.13, visible: true, autre: false },
};
