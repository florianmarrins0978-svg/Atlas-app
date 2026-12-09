import assert from "node:assert/strict";
import { LOGO_HAUTEUR, taillePourLogo } from "../src/lib/allure-documents";
import {
  aimanterAngle,
  aimanterTete,
  boite,
  coinVisible,
  dansLImage,
  grandirTete,
  bornerTete,
  curseurDeLOpacite,
  ECART_EN_TETE,
  estDuJour,
  HAUTEUR_PAGE,
  LARGEUR_PAGE,
  lirePlaces,
  MARGE_PAGE,
  opaciteDuCurseur,
  placeDesServices,
  placeDuJour,
  placesAEcrire,
  regleDeLEnTete,
  teteDuDocument,
  type Bloc,
} from "../src/lib/places-du-papier";

/**
 * LE LOGO À SA PLACE — la règle, sans base ni navigateur.
 *
 * Sa planche du 8 décembre 2026 (`appli/logo-a-sa-place.html`), codée sur son
 * « coder cette planche-là » du 9 : le logo se glisse, grandit, tourne, pâlit ;
 * ce qu'il touche dans l'en-tête passe dessous, le reste ne bouge pas.
 *
 * Ce que cette suite tient fermé :
 *
 *   1. **rien de réglé, c'est le devis d'aujourd'hui** : la place du jour est
 *      celle que `document-commun.ts` donnait au logo avant ce lot ;
 *   2. **une valeur venue de la base ne casse jamais un devis** : ce qui ne se
 *      relit pas retombe sur aujourd'hui ;
 *   3. **la règle de l'en-tête** : un bloc que le logo touche passe dessous, un
 *      bloc qu'il ne touche pas reste en haut, le trait passe sous le plus bas.
 */

let reussis = 0;
const echecs: string[] = [];
function cas(nom: string, verifier: () => void) {
  try {
    verifier();
    reussis++;
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs.push(nom);
    console.error(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : String(e)}`);
  }
}
const proche = (a: number, b: number, nom: string, tolerance = 1e-6) =>
  assert.ok(Math.abs(a - b) < tolerance, `${nom} : ${a} au lieu de ${b}`);

// Un logo de 400 × 100 pixels : large, il se borne à 136 × 34 points.
const L400 = { largeur: 400, hauteur: 100 };
const RAPPORT = 4;

// Les deux blocs d'un en-tête ordinaire, en points depuis le haut de la page.
const GAUCHE: Bloc = { x0: MARGE_PAGE, x1: MARGE_PAGE + 220, t0: MARGE_PAGE, t1: MARGE_PAGE + 92 };
const DROITE_: Bloc = { x0: LARGEUR_PAGE - MARGE_PAGE - 175, x1: LARGEUR_PAGE - MARGE_PAGE, t0: MARGE_PAGE + 13, t1: MARGE_PAGE + 73 };

console.log("La place du jour");

cas("rien de réglé : la place que le devis donnait au logo avant ce lot", () => {
  const p = placeDuJour(L400.largeur, L400.hauteur);
  const t = taillePourLogo(L400.largeur, L400.hauteur);
  assert.equal(p.x, MARGE_PAGE);
  assert.equal(p.t, MARGE_PAGE);
  assert.equal(p.w, t.largeur);
  assert.equal(p.a, 0);
  assert.equal(p.intensite, 1);
  assert.equal(p.visible, true);
  assert.equal(t.hauteur, LOGO_HAUTEUR);
});

cas("teteDuDocument sans réglage rend exactement la place du jour", () => {
  const t = teteDuDocument(null, L400.largeur, L400.hauteur);
  assert.deepEqual(t, { ...placeDuJour(L400.largeur, L400.hauteur), h: taillePourLogo(400, 100).hauteur });
});

cas("estDuJour reconnaît la place du jour, à un demi-centième près", () => {
  const p = placeDuJour(400, 100);
  assert.equal(estDuJour(p, 400, 100), true);
  assert.equal(estDuJour({ ...p, x: p.x + 0.004 }, 400, 100), true);
  assert.equal(estDuJour({ ...p, x: p.x + 2 }, 400, 100), false);
  assert.equal(estDuJour({ ...p, intensite: 0.5 }, 400, 100), false);
  assert.equal(estDuJour({ ...p, visible: false }, 400, 100), false);
});

console.log("Ce que la base rend");

cas("rien, du vide, du faux : null, c'est-à-dire aujourd'hui", () => {
  for (const brut of [null, undefined, 3, "x", [], {}, { tete: null }, { tete: { x: "a" } }, { tete: { x: 1, t: 2, w: Number.NaN, a: 0, intensite: 1, visible: true } }]) {
    assert.equal(lirePlaces(brut), null, JSON.stringify(brut));
  }
});

cas("une place lisible se relit, l'intensité et l'angle bornés", () => {
  const p = lirePlaces({ tete: { x: 200, t: 20, w: 120, a: 400, intensite: 7, visible: true } });
  assert.ok(p);
  assert.equal(p.tete.x, 200);
  assert.equal(p.tete.w, 120);
  assert.equal(p.tete.a, 40);
  assert.equal(p.tete.intensite, 1);
  const pale = lirePlaces({ tete: { x: 200, t: 20, w: 120, a: 0, intensite: 0, visible: true } });
  assert.equal(pale?.tete.intensite, opaciteDuCurseur(0));
});

cas("une clé inconnue ne passe pas dans la base", () => {
  const p = lirePlaces({ tete: { x: 1, t: 2, w: 50, a: 0, intensite: 1, visible: false, html: "<b>" }, autre: 1 });
  assert.deepEqual(p, { tete: { x: 1, t: 2, w: 50, a: 0, intensite: 1, visible: false } });
});

cas("placesAEcrire : la place du jour s'écrit null, comme l'allure par défaut", () => {
  assert.equal(placesAEcrire({ tete: placeDuJour(400, 100) }, 400, 100), null);
  const ailleurs = { tete: { ...placeDuJour(400, 100), x: 300 } };
  assert.deepEqual(placesAEcrire(ailleurs, 400, 100), ailleurs);
});

console.log("Les bornes");

cas("le logo ne sort pas de la largeur du papier, et reste dans l'en-tête", () => {
  const r = bornerTete({ ...placeDuJour(400, 100), x: 900, t: 600, w: 2000 }, RAPPORT);
  const b = boite({ ...r, h: r.w / RAPPORT });
  assert.ok(r.w <= LARGEUR_PAGE + 1e-9);
  assert.ok(b.x >= -1e-9 && b.x + b.w <= LARGEUR_PAGE + 1e-9, `x ${b.x}, w ${b.w}`);
  assert.ok(b.t >= -1e-9 && b.t <= 240 + 1e-9, `t ${b.t}`);
});

cas("tourné d'un quart, il garde sa boîte dans la page", () => {
  const r = bornerTete({ ...placeDuJour(400, 100), w: LARGEUR_PAGE, a: 90 }, RAPPORT);
  const b = boite({ ...r, h: r.w / RAPPORT });
  assert.ok(b.w <= LARGEUR_PAGE + 1e-9 && b.x >= -1e-9);
});

// Trouvé en composant le PDF le 9 décembre : un logo en hauteur, grandi à
// toute la largeur, mesurait 2 381 points et envoyait le nom à y = −1 602,
// hors du papier. La planche ne bornait que la largeur : son logo d'essai était
// en largeur, et un logo carré ou debout ne s'y était jamais posé.
cas("un logo debout, grandi au plus, ne passe pas la moitié de la page", () => {
  for (const [l, h, a] of [[100, 400, 0], [100, 100, 0], [400, 100, 90], [100, 400, 45]] as const) {
    const rapport = l / h;
    const r = bornerTete({ ...placeDuJour(l, h), t: 240, w: 9999, a }, rapport);
    const b = boite({ ...r, h: r.w / rapport });
    assert.ok(b.t >= -1e-9 && b.t + b.h <= HAUTEUR_PAGE / 2 + 1e-9, `${l}×${h} à ${a}° : du haut ${b.t} au bas ${b.t + b.h}`);
    assert.ok(b.x >= -1e-9 && b.x + b.w <= LARGEUR_PAGE + 1e-9, `${l}×${h} à ${a}° : x ${b.x}, w ${b.w}`);
  }
  // Le logo en largeur de la planche garde tout ce qu'elle lui laissait.
  const large = bornerTete({ ...placeDuJour(400, 100), w: 9999 }, RAPPORT);
  proche(large.w, LARGEUR_PAGE, "toute la largeur");
});

cas("il ne rapetisse pas sous 16 points de haut", () => {
  const r = bornerTete({ ...placeDuJour(400, 100), w: 1 }, RAPPORT);
  proche(r.w / RAPPORT, 16, "hauteur");
});

cas("l'angle s'aimante à l'endroit et au quart de tour", () => {
  assert.equal(aimanterAngle(3), 0);
  assert.equal(aimanterAngle(-4), 0);
  assert.equal(aimanterAngle(88), 90);
  assert.equal(aimanterAngle(-178), 180);
  assert.equal(aimanterAngle(45), 45);
  assert.equal(aimanterAngle(362), 0);
});

cas("la boîte d'un logo tourné d'un quart échange largeur et hauteur autour du centre", () => {
  const b = boite({ x: 100, t: 50, w: 80, h: 20, a: 90 });
  proche(b.w, 20, "largeur");
  proche(b.h, 80, "hauteur");
  proche(b.x + b.w / 2, 140, "centre x");
  proche(b.t + b.h / 2, 60, "centre t");
});

console.log("La règle de l'en-tête");

cas("sans logo : rien ne bouge, le trait sous le plus bas des deux blocs", () => {
  const r = regleDeLEnTete([], GAUCHE, DROITE_);
  assert.equal(r.dG, 0);
  assert.equal(r.dD, 0);
  assert.equal(r.bas, Math.max(GAUCHE.t1, DROITE_.t1));
});

cas("le logo du jour pousse le nom sous lui, de dix points, et laisse les références en haut", () => {
  const t = teteDuDocument(null, 400, 100);
  const r = regleDeLEnTete([boite(t)], GAUCHE, DROITE_);
  proche(r.dG, t.h + ECART_EN_TETE, "décalage du nom");
  assert.equal(r.dD, 0);
  proche(r.bas, GAUCHE.t1 + r.dG, "trait");
});

cas("posé en haut à droite, il pousse les références et laisse le nom en haut", () => {
  const t = { x: LARGEUR_PAGE - MARGE_PAGE - 136, t: MARGE_PAGE, w: 136, h: 34, a: 0 };
  const r = regleDeLEnTete([boite(t)], GAUCHE, DROITE_);
  assert.equal(r.dG, 0);
  proche(r.dD, t.t + t.h + ECART_EN_TETE - MARGE_PAGE, "décalage des références");
});

cas("posé entre les deux sans les toucher, il ne pousse rien, mais le trait passe sous lui", () => {
  const t = { x: 290, t: MARGE_PAGE, w: 60, h: 150, a: 0 };
  const r = regleDeLEnTete([boite(t)], GAUCHE, DROITE_);
  assert.equal(r.dG, 0);
  assert.equal(r.dD, 0);
  proche(r.bas, t.t + t.h + ECART_EN_TETE, "trait sous le logo");
});

cas("posé au-dessus de la marge, à plus de dix points du nom, il ne le pousse pas", () => {
  const t = { x: MARGE_PAGE, t: 0, w: 40, h: 10, a: 0 };
  assert.equal(regleDeLEnTete([boite(t)], GAUCHE, DROITE_).dG, 0);
});

cas("un bloc passé sous un logo, qui en touche un second plus bas, passe sous les deux", () => {
  const haut = { x: MARGE_PAGE, t: MARGE_PAGE, w: 100, h: 30, a: 0 };
  const bas = { x: MARGE_PAGE + 50, t: MARGE_PAGE + 60, w: 100, h: 40, a: 0 };
  const r = regleDeLEnTete([boite(bas), boite(haut)], GAUCHE, DROITE_);
  proche(r.dG, bas.t + bas.h + ECART_EN_TETE - MARGE_PAGE, "sous le second");
});

console.log("Le logo des services à la personne");

cas("sans logo d'entreprise : la première place du jour", () => {
  const s = placeDesServices(null, { largeur: 100, hauteur: 34 });
  assert.deepEqual(s, { x: MARGE_PAGE, t: MARGE_PAGE, w: 100, h: 34, a: 0 });
});

cas("à droite du sien, même haut, douze points d'écart, comme aujourd'hui", () => {
  const t = boite(teteDuDocument(null, 400, 100));
  const s = placeDesServices(t, { largeur: 100, hauteur: 34 });
  proche(s.x, t.x + t.w + 12, "x");
  proche(s.t, t.t, "t");
});

cas("le sien au bord droit : le logo des services passe à sa gauche", () => {
  const t = { x: LARGEUR_PAGE - MARGE_PAGE - 136, t: MARGE_PAGE, w: 136, h: 34 };
  const s = placeDesServices(t, { largeur: 100, hauteur: 34 });
  proche(s.x, t.x - 12 - 100, "x");
  proche(s.t, t.t, "t");
});

cas("le sien sur toute la largeur : le logo des services passe dessous", () => {
  const t = { x: 0, t: 0, w: LARGEUR_PAGE, h: 148 };
  const s = placeDesServices(t, { largeur: 100, hauteur: 34 });
  proche(s.t, 148 + 12, "t");
  assert.ok(s.x >= 0 && s.x + s.w <= LARGEUR_PAGE);
});

console.log("Les gestes");

cas("pincé, il grandit autour de son centre", () => {
  const r0 = { ...placeDuJour(400, 100), x: 200, t: 80 };
  const r = grandirTete(r0, 200, RAPPORT, true);
  proche(r.x + r.w / 2, 200 + 136 / 2, "centre x");
  proche(r.t + r.w / RAPPORT / 2, 80 + 34 / 2, "centre t");
  proche(r.w, 200, "largeur");
});

cas("tiré par son coin, il grandit depuis son coin haut gauche", () => {
  const r0 = { ...placeDuJour(400, 100), x: 120, t: 60 };
  const r = grandirTete(r0, 200, RAPPORT, false);
  proche(r.x, 120, "x");
  proche(r.t, 60, "t");
});

cas("centré sur la page, il le reste en grandissant, et garde son haut", () => {
  const r0 = { ...placeDuJour(400, 100), x: LARGEUR_PAGE / 2 - 68, t: 50 };
  const r = grandirTete(r0, 300, RAPPORT, false);
  proche(r.x + r.w / 2, LARGEUR_PAGE / 2, "centre");
  proche(r.t, 50, "haut");
});

cas("il ne grandit pas au-delà du papier, même pincé", () => {
  const r = grandirTete({ ...placeDuJour(400, 100), x: 100, t: 50 }, 5000, RAPPORT, true);
  assert.ok(r.w <= LARGEUR_PAGE + 1e-9);
});

cas("près de la marge, il s'y colle et le repère s'allume", () => {
  const { place, guides } = aimanterTete({ ...placeDuJour(400, 100), x: MARGE_PAGE + 3 }, RAPPORT, 8);
  assert.equal(place.x, MARGE_PAGE);
  assert.equal(guides.gauche, true);
});

cas("près du milieu de la page, il s'y centre", () => {
  const { place, guides } = aimanterTete({ ...placeDuJour(400, 100), x: LARGEUR_PAGE / 2 - 68 + 4 }, RAPPORT, 8);
  proche(place.x + 68, LARGEUR_PAGE / 2, "centre");
  assert.equal(guides.centre, true);
});

cas("près du bord du papier, il s'y colle", () => {
  const { place } = aimanterTete({ ...placeDuJour(400, 100), x: 4, t: 5 }, RAPPORT, 8);
  assert.equal(place.x, 0);
  assert.equal(place.t, 0);
});

cas("le doigt se lit dans le repère de l'image tournée", () => {
  const r = { x: 100, t: 100, w: 200, h: 20, a: 90 };
  assert.equal(dansLImage(r, 200, 110), true, "le centre");
  assert.equal(dansLImage(r, 200, 30), true, "le haut de l'image tournée");
  assert.equal(dansLImage(r, 290, 110), false, "le bout de l'image droite n'est plus là");
});

cas("la poignée suit le coin tourné, et reste sur la page", () => {
  const c = coinVisible({ x: 100, t: 100, w: 200, h: 20, a: 0 }, 0);
  proche(c.x, 300, "x");
  proche(c.y, 120, "y");
  const dehors = coinVisible({ x: LARGEUR_PAGE - 50, t: 100, w: 200, h: 20, a: 0 }, 10);
  proche(dehors.x, LARGEUR_PAGE - 10, "ramené");
});

console.log("La visibilité");

cas("le curseur va du très pâle au logo plein, et se relit", () => {
  proche(opaciteDuCurseur(0), 0.15, "0");
  proche(opaciteDuCurseur(100), 1, "100");
  assert.equal(curseurDeLOpacite(opaciteDuCurseur(37)), 37);
});

cas("la page est un A4, et sa marge celle du modèle", () => {
  assert.equal(LARGEUR_PAGE, 595.28);
  assert.equal(HAUTEUR_PAGE, 841.89);
  assert.equal(MARGE_PAGE, 31.2);
});

console.log(`\n${reussis} cas vérifiés${echecs.length ? `, ${echecs.length} en échec` : ""}.`);
if (echecs.length) process.exit(1);
