import assert from "node:assert/strict";
import { LOGO_HAUTEUR, taillePourLogo } from "../src/lib/allure-documents";
import {
  aimanterAngle,
  aimanterTete,
  apresLeChangement,
  apresLeChangementDe,
  apresLeRetrait,
  avecUnLogoEnPlus,
  autreDuDocument,
  boite,
  boitesAllumees,
  commeAujourdhui,
  estUnIdentifiantDeLogo,
  coinVisible,
  dansLImage,
  grandirTete,
  bornerTete,
  curseurDeLOpacite,
  ECART_EN_TETE,
  estDuJour,
  HAUTEUR_PAGE,
  LARGEUR_PAGE,
  lignesDesTextes,
  lirePlaces,
  LOGOS_AU_PLUS,
  MARGE_PAGE,
  opaciteDuCurseur,
  placeDesServices,
  placeDUnNouveau,
  placeDuJour,
  placesAEcrire,
  regleDeLEnTete,
  teteDuDocument,
  aimanterFond,
  bornerFond,
  bornerTexte,
  fondAvecUneAutreImage,
  fondDuDocument,
  fondDuJour,
  fondSurLaPage,
  GENRES_DE_PAGE,
  grandirTexte,
  OPACITE_FOND_DU_JOUR,
  restylerTexte,
  STYLE_DU_TEXTE_DU_JOUR,
  texteDuDocument,
  texteNeuf,
  TEXTE_TAILLE_MAX,
  TEXTE_TAILLE_MIN,
  TEXTES_AU_PLUS,
  aimanterTexte,
  estSousLesLignes,
  sousLeTotal,
  HAUT_DU_PIED_DE_PAGE,
  type Bloc,
  type Mesure,
  type PlaceDuFond,
  type PlaceDuLogo,
  type PlaceDuTexte,
  remettreUnTexte,
  sansLesSupprimes,
  supprimerUnTexte,
  type TexteSupprime,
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
  const p = lirePlaces({ tete: { x: 200, t: 20, w: 120, a: 400, intensite: 7, visible: true } })?.tete;
  assert.ok(p);
  assert.equal(p.x, 200);
  assert.equal(p.w, 120);
  assert.equal(p.a, 40);
  assert.equal(p.intensite, 1);
  const pale = lirePlaces({ tete: { x: 200, t: 20, w: 120, a: 0, intensite: 0, visible: true } });
  assert.equal(pale?.tete?.intensite, opaciteDuCurseur(0));
});

cas("une clé inconnue ne passe pas dans la base", () => {
  const p = lirePlaces({ tete: { x: 1, t: 2, w: 50, a: 0, intensite: 1, visible: false, html: "<b>" }, autre: 1 });
  assert.deepEqual(p, { tete: { x: 1, t: 2, w: 50, a: 0, intensite: 1, visible: false } });
});

cas("une place hors du papier, qu'il a pu donner, se relit telle quelle", () => {
  const tete = { x: -300, t: -900, w: 1700, a: 0, intensite: 1, visible: true };
  assert.deepEqual(lirePlaces({ tete })?.tete, tete);
  // Plus loin que tout ce que l'écran laisse faire : la base a été écrite par
  // autre chose que lui.
  assert.equal(lirePlaces({ tete: { ...tete, w: 99999 } }), null);
  assert.equal(lirePlaces({ tete: { ...tete, t: -99999 } }), null);
});

// Une place que l'écran a donnée et que la base ne relit pas, c'est un logo
// ou un fond qui disparaît au rechargement, sans un mot.
cas("toute place que les bornes donnent se relit, logo comme fond, quelle que soit l'image", () => {
  let plusLoin = 0;
  for (const rapport of [0.05, 0.25, 1, 4, 20])
    for (const a of [0, 30, 45, 90, 135, -60])
      for (const w of [1, 300, 99999])
        for (const [x, t] of [[-99999, -99999], [99999, 99999], [-99999, 99999], [99999, -99999], [200, 100]]) {
          const tete = bornerTete({ x, t, w, a, intensite: 1, visible: true }, rapport);
          const fond = bornerFond({ x, t, w, a, intensite: 0.2, visible: true, autre: false }, rapport);
          assert.deepEqual(lirePlaces({ tete, fond }), { tete, fond }, `${rapport}, ${a}°, ${w}, ${x}, ${t}`);
          plusLoin = Math.max(plusLoin, Math.abs(tete.x), Math.abs(tete.t), Math.abs(fond.x), Math.abs(fond.t));
        }
  assert.ok(plusLoin < 2200, `la plus loin : ${plusLoin}`);
});

cas("placesAEcrire : la place du jour s'écrit null, comme l'allure par défaut", () => {
  const taille = { largeur: 400, hauteur: 100 };
  assert.equal(placesAEcrire({ tete: placeDuJour(400, 100) }, taille), null);
  const ailleurs = { tete: { ...placeDuJour(400, 100), x: 300 } };
  assert.deepEqual(placesAEcrire(ailleurs, taille), ailleurs);
  // Sans la taille du sien (illisible), on ne sait pas dire si c'est celle
  // du jour : elle se garde plutôt que de se perdre.
  assert.deepEqual(placesAEcrire(ailleurs, null), ailleurs);
});

console.log("Les bornes");

// Sa demande du 9 décembre 2026 : *« si je veux couper mon logo en deux parce
// que je veux le mettre trop en haut, je dois pouvoir »*. Son image porte
// parfois deux ou trois centimètres de vide autour du dessin : collée au bord
// du papier, la boîte laissait le dessin loin du bord. Le papier coupe ce qui
// sort, comme pour le fond.
cas("collé au-delà du haut, de la gauche ou de la droite, il garde sa place : le papier le coupe", () => {
  const r0 = { ...placeDuJour(400, 100), w: 300 };
  for (const [x, t] of [[-50, -20], [LARGEUR_PAGE - 100, 10], [-120, -35]] as const) {
    const r = bornerTete({ ...r0, x, t }, RAPPORT);
    proche(r.x, x, `x ${x}`);
    proche(r.t, t, `t ${t}`);
    proche(r.w, 300, "largeur");
  }
});

cas("aux extrêmes, il garde un morceau sur la page, et reste dans l'en-tête", () => {
  for (const [x, t] of [[5000, -5000], [-5000, 600], [-5000, -5000], [5000, 5000]] as const) {
    const r = bornerTete({ ...placeDuJour(400, 100), x, t, w: 300 }, RAPPORT);
    const b = boite({ ...r, h: r.w / RAPPORT });
    assert.ok(b.x <= LARGEUR_PAGE - 60 + 1e-9 && b.x + b.w >= 60 - 1e-9, `${x}, ${t} : x ${b.x}, w ${b.w}`);
    // 75 points de haut : il en garde la moitié.
    assert.ok(b.t + b.h >= 37.5 - 1e-9, `${x}, ${t} : bas ${b.t + b.h}`);
    assert.ok(b.t <= 240 + 1e-9, `${x}, ${t} : haut ${b.t}`);
  }
});

cas("petit, il touche le bord du papier, et se coupe jusqu'à sa moitié", () => {
  // 136 × 34 points, la taille du jour.
  const r0 = placeDuJour(400, 100);
  proche(bornerTete({ ...r0, x: 0, t: 0 }, RAPPORT).t, 0, "au bord");
  proche(bornerTete({ ...r0, t: -30 }, RAPPORT).t, -17, "à moitié coupé");
  // Sur sa largeur, la moitié passe 60 points : il en garde 60.
  proche(bornerTete({ ...r0, x: -100 }, RAPPORT).x, 60 - 136, "à gauche");
});

cas("il grandit jusqu'à trois pages de large, comme le fond", () => {
  const r = bornerTete({ ...placeDuJour(400, 100), w: 99999 }, RAPPORT);
  proche(r.w, 3 * LARGEUR_PAGE, "trois pages");
});

cas("tourné d'un quart, c'est sa boîte qui garde un morceau sur la page", () => {
  const r = bornerTete({ ...placeDuJour(400, 100), x: -2000, w: LARGEUR_PAGE, a: 90 }, RAPPORT);
  const b = boite({ ...r, h: r.w / RAPPORT });
  assert.ok(b.x + b.w >= 60 - 1e-9, `x ${b.x}, w ${b.w}`);
});

cas("glissé au-delà du bord, le geste de l'écran le laisse là", () => {
  // Le chemin de `PlacerClient` : borné, aimanté, borné.
  const r0 = { ...placeDuJour(400, 100), x: -40, t: -25, w: 300 };
  const a = aimanterTete(bornerTete(r0, RAPPORT), RAPPORT, 8);
  const r = bornerTete(a.place, RAPPORT);
  proche(r.x, -40, "x");
  proche(r.t, -25, "t");
});

// Trouvé en composant le PDF le 9 décembre : un logo en hauteur, grandi à
// toute la largeur, mesurait 2 381 points et envoyait le nom à y = −1 602,
// hors du papier. La planche ne bornait que la largeur : son logo d'essai était
// en largeur, et un logo carré ou debout ne s'y était jamais posé. Le bas de
// sa boîte reste donc au-dessus du milieu ; c'est le haut qui sort du papier.
cas("un logo debout, grandi au plus, ne passe pas la moitié de la page", () => {
  for (const [l, h, a] of [[100, 400, 0], [100, 100, 0], [400, 100, 90], [100, 400, 45]] as const) {
    const rapport = l / h;
    const r = bornerTete({ ...placeDuJour(l, h), t: 240, w: 9999, a }, rapport);
    const b = boite({ ...r, h: r.w / rapport });
    assert.ok(b.t + b.h <= HAUTEUR_PAGE / 2 + 1e-9 && b.t + b.h >= 60 - 1e-9, `${l}×${h} à ${a}° : du haut ${b.t} au bas ${b.t + b.h}`);
    assert.ok(b.x <= LARGEUR_PAGE - 60 + 1e-9 && b.x + b.w >= 60 - 1e-9, `${l}×${h} à ${a}° : x ${b.x}, w ${b.w}`);
  }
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

cas("en une bande (le devis en cases) : le logo qui touche le client descend aussi « DEVIS », d'autant", () => {
  const t = { x: LARGEUR_PAGE - MARGE_PAGE - 136, t: MARGE_PAGE, w: 136, h: 34, a: 0 };
  const seul = regleDeLEnTete([boite(t)], GAUCHE, DROITE_);
  const bande = regleDeLEnTete([boite(t)], GAUCHE, DROITE_, true);
  assert.equal(seul.dG, 0, "sans la bande, le nom reste en haut : le cas témoin a changé");
  proche(bande.dG, seul.dD, "le bloc de gauche descend comme celui de droite");
  proche(bande.dD, seul.dD, "le bloc de droite ne descend pas plus");
  proche(bande.bas, Math.max(GAUCHE.t1, DROITE_.t1) + seul.dD, "le corps suit la bande");
});

cas("en une bande, un second logo que la bande descendue touche la descend encore ; sans logo, rien ne bouge", () => {
  const haut = { x: LARGEUR_PAGE - MARGE_PAGE - 136, t: MARGE_PAGE, w: 136, h: 34, a: 0 };
  const d1 = haut.t + haut.h + ECART_EN_TETE - MARGE_PAGE;
  // Sous le premier, à gauche seulement : il ne touche le nom qu'une fois la bande descendue.
  const second = { x: MARGE_PAGE, t: GAUCHE.t1 + d1 - 4, w: 40, h: 30, a: 0 };
  assert.equal(regleDeLEnTete([boite(second)], GAUCHE, DROITE_).dG, 0, "le second touche déjà le nom en haut : le cas ne prouve rien");
  const r = regleDeLEnTete([boite(haut), boite(second)], GAUCHE, DROITE_, true);
  proche(r.dG, second.t + second.h + ECART_EN_TETE - MARGE_PAGE, "la bande passe sous le second");
  assert.equal(r.dD, r.dG);
  const rien = regleDeLEnTete([], GAUCHE, DROITE_, true);
  assert.deepEqual([rien.dG, rien.dD], [0, 0]);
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
  const s = placeDesServices([], { largeur: 100, hauteur: 34 });
  assert.deepEqual(s, { x: MARGE_PAGE, t: MARGE_PAGE, w: 100, h: 34, a: 0 });
});

cas("à droite du sien, même haut, douze points d'écart, comme aujourd'hui", () => {
  const t = boite(teteDuDocument(null, 400, 100));
  const s = placeDesServices([t], { largeur: 100, hauteur: 34 });
  proche(s.x, t.x + t.w + 12, "x");
  proche(s.t, t.t, "t");
});

cas("le sien au bord droit : le logo des services passe à sa gauche", () => {
  const t = { x: LARGEUR_PAGE - MARGE_PAGE - 136, t: MARGE_PAGE, w: 136, h: 34 };
  const s = placeDesServices([t], { largeur: 100, hauteur: 34 });
  proche(s.x, t.x - 12 - 100, "x");
  proche(s.t, t.t, "t");
});

cas("le sien sur toute la largeur : le logo des services passe dessous", () => {
  const t = { x: 0, t: 0, w: LARGEUR_PAGE, h: 148 };
  const s = placeDesServices([t], { largeur: 100, hauteur: 34 });
  proche(s.t, 148 + 12, "t");
  assert.ok(s.x >= 0 && s.x + s.w <= LARGEUR_PAGE);
});

// R7232-19 exige le logo des services sur la pièce : le sien peut sortir du
// papier, lui jamais.
cas("le sien coupé par le haut ou plus large que la page : le logo des services reste entier sur le papier", () => {
  const coupe = placeDesServices([{ x: 100, t: -80, w: 200, h: 130 }], { largeur: 100, hauteur: 34 });
  proche(coupe.x, 312, "à sa droite");
  proche(coupe.t, 0, "au haut du papier");
  const geant = placeDesServices([{ x: -400, t: -300, w: 1400, h: 700 }], { largeur: 100, hauteur: 34 });
  assert.ok(geant.x >= 0 && geant.x + geant.w <= LARGEUR_PAGE, `x ${geant.x}`);
  proche(geant.t, 400 + 12, "dessous");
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

cas("pincé, il grandit jusqu'à trois pages, pas au-delà", () => {
  const r = grandirTete({ ...placeDuJour(400, 100), x: 100, t: 50 }, 5000, RAPPORT, true);
  proche(r.w, 3 * LARGEUR_PAGE, "trois pages");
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

console.log("Plusieurs logos");

// Les identifiants des logos en plus : ceux de leurs lignes en base.
const DEUX = "11111111-1111-4111-8111-111111111111";
const TROIS = "22222222-2222-4222-8222-222222222222";
const QUATRE = "33333333-3333-4333-8333-333333333333";
const ailleurs = (x: number, visible = true): PlaceDuLogo => ({ x, t: 60, w: 80, a: 0, intensite: 1, visible });

cas("quatre logos au plus, le sien compris", () => {
  assert.equal(LOGOS_AU_PLUS, 4);
});

cas("les logos en plus se relisent par leur identifiant", () => {
  const p = lirePlaces({ tete: placeDuJour(400, 100), autres: { [DEUX]: ailleurs(300), [TROIS]: ailleurs(400, false) } });
  assert.deepEqual(p?.autres, { [DEUX]: ailleurs(300), [TROIS]: ailleurs(400, false) });
});

cas("un logo en plus illisible tombe seul, le reste se relit", () => {
  const p = lirePlaces({
    tete: placeDuJour(400, 100),
    autres: { [DEUX]: ailleurs(300), "pas-un-identifiant": ailleurs(10), [TROIS]: { x: "a" }, [QUATRE]: { ...ailleurs(200), html: "<b>" } },
  });
  assert.deepEqual(p?.autres, { [DEUX]: ailleurs(300), [QUATRE]: ailleurs(200) });
});

cas("trois logos en plus au plus : un quatrième ne se relit pas", () => {
  const cinq = "44444444-4444-4444-8444-444444444444";
  const p = lirePlaces({ tete: placeDuJour(400, 100), autres: { [DEUX]: ailleurs(1), [TROIS]: ailleurs(2), [QUATRE]: ailleurs(3), [cinq]: ailleurs(4) } });
  assert.equal(Object.keys(p?.autres ?? {}).length, LOGOS_AU_PLUS - 1);
});

cas("sans logo en plus, la place se relit comme avant, sans clé de trop", () => {
  const p = lirePlaces({ tete: placeDuJour(400, 100), autres: {} });
  assert.deepEqual(p, { tete: placeDuJour(400, 100) });
});

cas("le sien à sa place et les autres éteints : la page d'aujourd'hui, mais elle s'écrit", () => {
  const p = { tete: placeDuJour(400, 100), autres: { [DEUX]: ailleurs(300, false) } };
  assert.equal(commeAujourdhui(p, 400, 100), true);
  // Éteints, ils restent dans « Mon logo » : leur place se garde.
  assert.deepEqual(placesAEcrire(p, { largeur: 400, hauteur: 100 }), p);
  assert.equal(commeAujourdhui({ ...p, autres: { [DEUX]: ailleurs(300) } }, 400, 100), false);
  assert.equal(commeAujourdhui(null, 400, 100), true);
});

cas("un logo ajouté se pose à droite du dernier allumé, à son haut, à la taille du jour", () => {
  const premier = boite(teteDuDocument(null, 400, 100));
  const p = placeDUnNouveau([premier], 200, 100);
  const taille = taillePourLogo(200, 100);
  proche(p.x, premier.x + premier.w + 12, "x");
  proche(p.t, premier.t, "t");
  proche(p.w, taille.largeur, "w");
  assert.equal(p.a, 0);
  assert.equal(p.intensite, 1);
  assert.equal(p.visible, true);
});

cas("sans place à droite, il s'arrête contre la marge", () => {
  const bord = { x: LARGEUR_PAGE - MARGE_PAGE - 60, t: 50, w: 60, h: 34 };
  const p = placeDUnNouveau([{ x: MARGE_PAGE, t: MARGE_PAGE, w: 136, h: 34 }, bord], 400, 100);
  proche(p.x + p.w, LARGEUR_PAGE - MARGE_PAGE, "droite");
  proche(p.t, 50, "t");
});

cas("aucun logo allumé : il prend la place du jour", () => {
  assert.deepEqual(placeDUnNouveau([], 400, 100), placeDuJour(400, 100));
});

cas("changé, il garde sa place et sa hauteur ; sa largeur suit l'image", () => {
  const r0 = { ...placeDuJour(400, 100), x: 220, t: 90 };
  const r = apresLeChangement(r0, { largeur: 400, hauteur: 100 }, { largeur: 100, hauteur: 100 });
  proche(r.x, 220, "x");
  proche(r.t, 90, "t");
  proche(r.w / 1, 34, "hauteur gardée, image carrée");
});

cas("un logo en plus retiré emporte sa place, et rien d'autre", () => {
  const p = { tete: { ...placeDuJour(400, 100), x: 80 }, autres: { [DEUX]: ailleurs(300), [TROIS]: ailleurs(400) } };
  assert.deepEqual(apresLeRetrait(p, DEUX, null), { tete: p.tete, autres: { [TROIS]: ailleurs(400) } });
  assert.deepEqual(apresLeRetrait({ tete: p.tete, autres: { [DEUX]: ailleurs(300) } }, DEUX, null), { tete: p.tete });
});

cas("le sien retiré, le suivant prend sa place de premier, là où il était", () => {
  const p = { tete: placeDuJour(400, 100), autres: { [DEUX]: ailleurs(300), [TROIS]: ailleurs(400) } };
  assert.deepEqual(apresLeRetrait(p, null, DEUX), { tete: ailleurs(300), autres: { [TROIS]: ailleurs(400) } });
  // Le dernier retiré : la page d'aujourd'hui.
  assert.equal(apresLeRetrait({ tete: p.tete }, null, null), null);
});

cas("un logo retiré laisse tout ce qui n'est pas un logo : fond, textes, supprimés", () => {
  const fond = fondDuJour(2);
  const mot = { ...STYLE_DU_TEXTE_DU_JOUR, valeur: "Jardins", x: 100, t: 40, a: 0, visible: true };
  const supprimes = [{ rang: 0, texte: { ...mot, valeur: "Ôté" } }];
  const autour = { fond, textes: [mot], supprimes };
  const p = { tete: placeDuJour(400, 100), autres: { [DEUX]: ailleurs(300) }, ...autour };
  assert.deepEqual(apresLeRetrait(p, DEUX, null), { tete: p.tete, ...autour }, "un logo en plus retiré");
  assert.deepEqual(apresLeRetrait(p, null, DEUX), { tete: ailleurs(300), ...autour }, "le sien retiré, un suivant");
  assert.deepEqual(apresLeRetrait({ tete: p.tete, supprimes }, null, null), { supprimes }, "le dernier retiré, son « Remettre » perdu");
});

cas("le PDF pose un logo en plus allumé, jamais un éteint ni un sans place", () => {
  const r = autreDuDocument(ailleurs(300), 200, 100);
  proche(r?.h ?? 0, 40, "hauteur");
  assert.equal(autreDuDocument(ailleurs(300, false), 200, 100), null);
  assert.equal(autreDuDocument(undefined, 200, 100), null);
});

cas("le logo des services suit le groupe : à droite du plus à droite", () => {
  const a = { x: MARGE_PAGE, t: MARGE_PAGE, w: 136, h: 34 };
  const b = { x: 200, t: 40, w: 80, h: 40 };
  const s = placeDesServices([a, b], { largeur: 100, hauteur: 34 });
  proche(s.x, 280 + 12, "x");
  proche(s.t, MARGE_PAGE, "t");
});

cas("un logo ajouté entre dans les places, le sien gardé ou posé à sa place du jour", () => {
  const neuf = ailleurs(300);
  assert.deepEqual(avecUnLogoEnPlus(null, placeDuJour(400, 100), DEUX, neuf), { tete: placeDuJour(400, 100), autres: { [DEUX]: neuf } });
  const avant = { tete: { ...placeDuJour(400, 100), x: 90 }, autres: { [DEUX]: neuf } };
  assert.deepEqual(avecUnLogoEnPlus(avant, placeDuJour(400, 100), TROIS, ailleurs(400)), {
    tete: avant.tete,
    autres: { [DEUX]: neuf, [TROIS]: ailleurs(400) },
  });
});

cas("changé, le bon logo garde sa hauteur ; la page du jour le reste", () => {
  const p = { tete: { ...placeDuJour(400, 100), x: 90 }, autres: { [DEUX]: ailleurs(300) } };
  const carre = { largeur: 100, hauteur: 100 };
  const t = apresLeChangementDe(p, null, { largeur: 400, hauteur: 100 }, carre);
  proche(t?.tete?.w ?? 0, 34, "le sien");
  assert.deepEqual(t?.autres, p.autres);
  const a = apresLeChangementDe(p, DEUX, { largeur: 200, hauteur: 100 }, carre);
  proche(a?.autres?.[DEUX].w ?? 0, 40, "un en plus");
  assert.deepEqual(a?.tete, p.tete);
  assert.equal(apresLeChangementDe(null, null, { largeur: 400, hauteur: 100 }, carre), null);
});

cas("les boîtes des logos allumés, dans leur ordre : celles qui poussent l'en-tête", () => {
  const p = { tete: placeDuJour(400, 100), autres: { [DEUX]: ailleurs(300), [TROIS]: ailleurs(400, false) } };
  const b = boitesAllumees(p, [
    { id: null, taille: { largeur: 400, hauteur: 100 } },
    { id: DEUX, taille: { largeur: 200, hauteur: 100 } },
    { id: TROIS, taille: { largeur: 200, hauteur: 100 } },
    { id: QUATRE, taille: { largeur: 200, hauteur: 100 } },
  ]);
  assert.equal(b.length, 2);
  proche(b[1].x, 300, "le deuxième");
  // Le sien éteint, ou illisible : il ne compte pas.
  assert.equal(boitesAllumees({ ...p, tete: { ...p.tete, visible: false } }, [{ id: null, taille: { largeur: 400, hauteur: 100 } }]).length, 0);
  assert.equal(boitesAllumees(null, [{ id: null, taille: null }]).length, 0);
  assert.equal(boitesAllumees(null, [{ id: null, taille: { largeur: 400, hauteur: 100 } }]).length, 1);
});

cas("seul un identifiant de ligne désigne un logo en plus", () => {
  assert.equal(estUnIdentifiantDeLogo(DEUX), true);
  for (const faux of ["", "1", "' or 1=1", `${DEUX}x`, null, 3]) assert.equal(estUnIdentifiantDeLogo(faux), false, String(faux));
});

console.log("La visibilité");

cas("le curseur va du très pâle au logo plein, et se relit", () => {
  proche(opaciteDuCurseur(0), 0.15, "0");
  proche(opaciteDuCurseur(100), 1, "100");
  assert.equal(curseurDeLOpacite(opaciteDuCurseur(37)), 37);
});

console.log("Le fond de page");

cas("sa première pose : au milieu de la largeur, en filigrane", () => {
  const f = fondDuJour(2);
  proche(f.x + f.w / 2, LARGEUR_PAGE / 2, "centré");
  proche(f.t + f.w / 2 / 2, 440, "à hauteur du tableau");
  assert.equal(f.intensite, OPACITE_FOND_DU_JOUR);
  assert.equal(f.visible, true);
  assert.equal(f.autre, false);
});

cas("il peut déborder du papier, mais en garde toujours un morceau", () => {
  const f = bornerFond({ ...fondDuJour(1), x: 5000, t: -5000 }, 1);
  const b = boite({ ...f, h: f.w });
  assert.ok(b.x <= LARGEUR_PAGE - 60 + 1e-6, "à droite");
  assert.ok(b.t + b.h >= 60 - 1e-6, "en haut");
  const geant = bornerFond({ ...fondDuJour(1), w: 99999 }, 1);
  proche(geant.w, 3 * LARGEUR_PAGE, "trois pages au plus");
});

// Borné sur sa seule largeur, un fond debout grandissait jusqu'à douze pages
// de haut : monté au plus haut, sa place sortait de ce que la base relit, et
// il disparaissait au rechargement.
cas("debout, c'est son plus grand côté qui fait trois pages ; monté au plus haut, il se relit", () => {
  const f = bornerFond({ ...fondDuJour(0.25), w: 99999, t: -99999 }, 0.25);
  proche(f.w / 0.25, 3 * LARGEUR_PAGE, "la hauteur");
  assert.deepEqual(lirePlaces({ fond: f })?.fond, f);
});

cas("le curseur du fond va du presque invisible au franchement marqué", () => {
  proche(opaciteDuCurseur(0, "fond"), 0.03, "0");
  proche(opaciteDuCurseur(100, "fond"), 0.6, "100");
  assert.equal(curseurDeLOpacite(opaciteDuCurseur(42, "fond"), "fond"), 42);
});

cas("l'aimant du fond : le milieu des deux sens, et les bords du papier", () => {
  const f = { ...fondDuJour(2), x: (LARGEUR_PAGE - 360) / 2 + 3, t: HAUTEUR_PAGE / 2 - 90 - 2 };
  const { place, guides } = aimanterFond(f, 2, 8);
  proche(place.x, (LARGEUR_PAGE - 360) / 2, "centre");
  proche(place.t, HAUTEUR_PAGE / 2 - 90, "milieu");
  assert.equal(guides.centre && guides.milieu, true);
  const bas = aimanterFond({ ...f, t: HAUTEUR_PAGE - 180 + 4 }, 2, 8);
  proche(bas.place.t, HAUTEUR_PAGE - 180, "le bas du papier");
});

cas("une autre image : même largeur, même centre, son propre rapport", () => {
  const f: PlaceDuFond = { ...fondDuJour(2), a: 20 };
  const g = fondAvecUneAutreImage(f, 2, 1, true);
  proche(g.w, f.w, "largeur");
  proche(g.x + g.w / 2, f.x + f.w / 2, "centre x");
  proche(g.t + g.w / 2, f.t + f.w / 2 / 2, "centre y");
  assert.equal(g.autre, true);
  assert.equal(g.a, 20);
});

cas("éteint, il n'est pas sur le papier ; allumé, il prend la hauteur de son image", () => {
  assert.equal(fondDuDocument(undefined, 400, 200), null);
  assert.equal(fondDuDocument({ ...fondDuJour(2), visible: false }, 400, 200), null);
  proche(fondDuDocument(fondDuJour(2), 400, 200)?.h ?? 0, 180, "h");
});

cas("le fond se relit de la base, borné", () => {
  const p = lirePlaces({ fond: { ...fondDuJour(2), intensite: 9, autre: true, script: 1 } });
  assert.ok(p?.fond);
  assert.equal(p.fond.intensite, 0.6);
  assert.equal(p.fond.autre, true);
  assert.equal(p.tete, undefined);
  assert.equal(lirePlaces({ fond: { ...fondDuJour(2), visible: "oui" } }), null);
});

cas("un fond allumé n'est plus la page d'aujourd'hui, et s'écrit", () => {
  const p = { tete: placeDuJour(400, 100), fond: fondDuJour(4) };
  assert.equal(commeAujourdhui(p, 400, 100), false);
  assert.deepEqual(placesAEcrire(p, { largeur: 400, hauteur: 100 }), p);
  assert.equal(commeAujourdhui({ ...p, fond: { ...p.fond, visible: false } }, 400, 100), true);
});

cas("le logo changé, le fond qui le porte suit son image ; un fond à lui ne bouge pas", () => {
  const p = { tete: placeDuJour(400, 100), fond: fondDuJour(4) };
  const t = apresLeChangementDe(p, null, { largeur: 400, hauteur: 100 }, { largeur: 100, hauteur: 100 });
  proche(t?.fond?.w ?? 0, 360, "même largeur");
  proche((t?.fond?.t ?? 0) + 180, p.fond.t + 45, "même centre");
  const sien = { ...p, fond: { ...p.fond, autre: true } };
  assert.deepEqual(apresLeChangementDe(sien, null, { largeur: 400, hauteur: 100 }, { largeur: 100, hauteur: 100 })?.fond, sien.fond);
});

cas("le sien retiré sans suivant : le fond et ses textes restent", () => {
  const texte: PlaceDuTexte = { ...STYLE_DU_TEXTE_DU_JOUR, valeur: "Jardins", x: 100, t: 40, a: 0, visible: true };
  const p = { tete: placeDuJour(400, 100), fond: fondDuJour(4), textes: [texte] };
  assert.deepEqual(apresLeRetrait(p, null, null), { fond: p.fond, textes: [texte] });
});

console.log("Le texte encadré");

/** Une composition de 6 cadratins sur 1,2 : ce que mesurerait « Jardins » à peu près. */
const U: Mesure = { x0: -0.04, y0: -0.88, w: 6, h: 1.2 };
const texte = (r: Partial<PlaceDuTexte> = {}): PlaceDuTexte => ({ ...STYLE_DU_TEXTE_DU_JOUR, valeur: "Jardins", x: 100, t: 40, a: 0, visible: true, ...r });

cas("sa taille reste entre 6 et 60 points, et il tient dans la largeur du papier", () => {
  assert.equal(bornerTexte(texte({ taille: 2 }), U).taille, TEXTE_TAILLE_MIN);
  assert.equal(bornerTexte(texte({ taille: 600 }), U).taille <= TEXTE_TAILLE_MAX, true);
  const large = bornerTexte(texte({ taille: 60 }), { ...U, w: 30 });
  assert.ok(large.taille * 30 <= LARGEUR_PAGE + 1e-6, "dans la largeur");
  const r = bornerTexte(texte({ x: 900, t: 200 }), U);
  assert.ok(r.x < LARGEUR_PAGE, "à droite, un morceau reste sur la page");
  assert.ok(r.t <= 240, "dans l'en-tête");
});

/**
 * SA DEMANDE DU 26 DÉCEMBRE 2026 : *« une phrase en vert sous les lignes du
 * devis […] il faut la reprendre aussi »*. Le milieu de sa boîte dit sa
 * moitié : en haut, il est de l'en-tête ; en bas, sous les lignes, au-dessus
 * du numéro de page, et jamais remonté dans l'en-tête.
 */
cas("sous les lignes, il reste au-dessus du numéro de page, et sous le milieu de la page", () => {
  const h = U.h * texte().taille;
  const bas = bornerTexte(texte({ t: 2000 }), U);
  proche(bas.t, HAUT_DU_PIED_DE_PAGE - h, "au plus bas, juste au-dessus du numéro de page");
  assert.equal(estSousLesLignes(boite({ ...bas, w: U.w * bas.taille, h })), true);
  const juste = bornerTexte(texte({ t: HAUTEUR_PAGE / 2 - h / 2 + 1 }), U);
  proche(juste.t, HAUTEUR_PAGE / 2, "son milieu passé sous celui de la page, il descend sous les lignes");
  const haut = bornerTexte(texte({ t: HAUTEUR_PAGE / 2 - h / 2 - 1 }), U);
  assert.ok(haut.t <= 240 + 1e-6, "au-dessus, il reste à l'en-tête");
  const enorme = bornerTexte(texte({ taille: 60, t: 700 }), { ...U, w: 1, h: 6 });
  assert.ok(enorme.t >= HAUTEUR_PAGE / 2 - 1e-6 && enorme.t + 6 * enorme.taille <= HAUT_DU_PIED_DE_PAGE + 1e-6, "trop haut, il rapetisse");
});

// Sa réponse du 27 décembre 2026 : « La phrase sous le total mais de toute
// façon l'utilisateur peux la déplacer et la mettre où il voudra ».
cas("sous les lignes, ses textes se posent sous le total : plus bas, ils restent ; plus haut, ils descendent ensemble", () => {
  const b = (t: number, h = 20) => ({ x: 40, t, w: 100, h });
  assert.deepEqual(sousLeTotal([], 500), { decalage: 0, tiennent: true });
  assert.deepEqual(sousLeTotal([b(40)], 500), { decalage: 0, tiennent: true }, "un texte d'en-tête ne descend pas");
  assert.deepEqual(sousLeTotal([b(700)], 500), { decalage: 0, tiennent: true }, "sous le total, il garde sa place");
  const deux = sousLeTotal([b(40), b(600), b(630)], 650);
  assert.equal(deux.decalage, 650 + ECART_EN_TETE - 600, "le plus haut se pose sous le total");
  assert.equal(deux.tiennent, true);
  // Les deux descendent du même pas : l'un sous l'autre, ils ne se recouvrent pas.
  const bas = 630 + deux.decalage;
  assert.ok(bas >= 600 + deux.decalage + 20, "le second passe sur le premier");
});

cas("sous le total, jamais sur le numéro de page : sans la place, ils ne tiennent pas", () => {
  const b = (t: number, h = 30) => ({ x: 40, t, w: 100, h });
  const r = sousLeTotal([b(500)], HAUT_DU_PIED_DE_PAGE - 20);
  assert.equal(r.tiennent, false);
  assert.ok(500 + r.decalage + 30 <= HAUT_DU_PIED_DE_PAGE + 1e-6, "il passe sur le numéro de page");
  assert.equal(sousLeTotal([b(500)], HAUT_DU_PIED_DE_PAGE - 30 - ECART_EN_TETE).tiennent, true, "à la juste place, il tient");
});

/**
 * SA DEMANDE DU 14 DÉCEMBRE 2026 : *« le texte, quand je l'arque, je veux
 * pouvoir le déplacer et même le sortir du cadre s'il faut, pour n'en voir que
 * la moitié »*. La règle du logo (`bornerTete`) : il sort par le haut, la
 * gauche ou la droite, et garde un morceau sur la page pour qu'on le reprenne.
 */
cas("il sort du papier par le haut, la gauche ou la droite, comme un logo, et garde un morceau dessus", () => {
  const w = U.w * texte().taille;
  const h = U.h * texte().taille;
  const enHautAGauche = bornerTexte(texte({ x: -1000, t: -1000 }), U);
  proche(enHautAGauche.x, -w / 2, "à gauche, sa moitié dehors");
  proche(enHautAGauche.t, -h / 2, "en haut, sa moitié dehors");
  const aDroite = bornerTexte(texte({ x: 1000, t: 40 }), U);
  proche(aDroite.x, LARGEUR_PAGE - w / 2, "à droite, sa moitié dehors");
  const grand = bornerTexte(texte({ taille: 60, x: -1000, t: 40 }), U);
  proche(grand.x + U.w * grand.taille, 60, "grand, il garde 60 points sur la page");
});

cas("vide ou éteint, il n'est pas sur le papier", () => {
  assert.equal(texteDuDocument(undefined, U), null);
  assert.equal(texteDuDocument(texte({ valeur: "  \n " }), U), null);
  assert.equal(texteDuDocument(texte({ visible: false }), U), null);
  const d = texteDuDocument(texte(), U);
  proche(d?.w ?? 0, 66, "largeur");
  proche(d?.h ?? 0, 13.2, "hauteur");
});

cas("sa première place : à droite du premier logo, à mi-hauteur de lui, éteint ; le suivant dessous", () => {
  const logo = { x: 31.2, t: 31.2, w: 80, h: 34 };
  const r = texteNeuf(STYLE_DU_TEXTE_DU_JOUR, U, logo, 0);
  proche(r.x, 31.2 + 80 + 12, "x");
  proche(r.t + (U.h * r.taille) / 2, 31.2 + 17, "mi-hauteur");
  assert.equal(r.visible, false);
  const seul = texteNeuf(STYLE_DU_TEXTE_DU_JOUR, U, null, 0);
  proche(seul.x, MARGE_PAGE, "sans logo, la marge");
  const second = texteNeuf(STYLE_DU_TEXTE_DU_JOUR, U, logo, 1);
  proche(second.t - r.t, U.h * r.taille + ECART_EN_TETE, "le second sous le premier, sans le couvrir");
  proche(second.x, r.x, "au même bord");
});

cas("glissé, il s'aimante au milieu de la page et au haut du papier, jamais d'une moitié à l'autre", () => {
  const w = U.w * texte().taille;
  const centre = aimanterTexte(texte({ x: (LARGEUR_PAGE - w) / 2 + 2, t: 2 }), U, 4);
  proche(centre.place.x, (LARGEUR_PAGE - w) / 2, "au milieu");
  proche(centre.place.t, 0, "au haut du papier");
  assert.deepEqual(centre.guides.centre, true);
  const bas = aimanterTexte(texte({ t: 600 }), U, 4);
  proche(bas.place.t, 600, "sous les lignes, rien ne le remonte");
});

cas("un mot ajouté allonge la ligne du côté de son alignement, sans faire sauter la boîte", () => {
  const r0 = texte({ x: 200, t: 50 });
  const plus = { ...U, w: 9 };
  const g = restylerTexte(r0, U, r0, plus, "gauche");
  proche(g.x, 200, "à gauche, le bord gauche reste");
  proche(g.t, 50, "le haut reste");
  const d = restylerTexte(r0, U, r0, plus, "droite");
  proche(d.x + 9 * d.taille, 200 + 6 * r0.taille, "à droite, le bord droit reste");
  const c = restylerTexte(r0, U, r0, plus, "centre");
  proche(c.x + (9 * c.taille) / 2, 200 + (6 * r0.taille) / 2, "centré, le milieu reste");
  const arc = restylerTexte(r0, U, r0, { ...U, h: 3 }, "milieu");
  proche(arc.t + (3 * arc.taille) / 2, 50 + (1.2 * r0.taille) / 2, "l'arc garde le milieu");
});

cas("le texte grandit par sa taille, comme un logo par sa largeur", () => {
  const r0 = texte({ x: 200, t: 50 });
  const g = grandirTexte(r0, U, 6 * 22, false);
  proche(g.taille, 22, "taille");
  proche(g.x, 200, "le coin haut gauche tient");
});

cas("ses textes se relisent de la base : la famille connue, la couleur en hexa, l'arc borné ; un abîmé tombe seul", () => {
  const p = lirePlaces({ textes: [{ ...texte(), famille: "lora", couleur: "#ABC", arc: 340, aligne: "centre", taille: 2 }] })?.textes?.[0];
  assert.ok(p);
  assert.equal(p.famille, "lora");
  assert.equal(p.couleur, "#aabbcc");
  assert.equal(p.arc, 100);
  assert.equal(p.taille, TEXTE_TAILLE_MIN);
  for (const faux of [{ famille: "Comic<script>" }, { aligne: "justifie" }, { couleur: "url(x)" }, { valeur: "x".repeat(121) }, { gras: "oui" }]) {
    assert.equal(lirePlaces({ textes: [{ ...texte(), ...faux }] }), null, JSON.stringify(faux));
    assert.deepEqual(lirePlaces({ textes: [{ ...texte(), ...faux }, texte({ valeur: "Sain" })] })?.textes, [texte({ valeur: "Sain" })], "le sain reste");
  }
  const trop = Array.from({ length: TEXTES_AU_PLUS + 3 }, (_, i) => texte({ valeur: `T${i}` }));
  assert.equal(lirePlaces({ textes: trop })?.textes?.length, TEXTES_AU_PLUS, "pas plus que la page n'en tient");
});

/**
 * UNE FACTURE ÉMISE NE CHANGE JAMAIS (`trg_facture_immuable`) : celles d'avant
 * le 27 décembre 2026 gardent leur texte seul, sous la clé `texte`. Il se relit
 * en premier texte, pour toujours.
 */
cas("le texte seul d'avant se relit en premier texte, et s'écrit désormais en liste", () => {
  const ancien = lirePlaces({ texte: texte() });
  assert.deepEqual(ancien, { textes: [texte()] });
  assert.equal(lirePlaces({ texte: { ...texte(), couleur: "url(x)" } }), null);
  assert.deepEqual(lirePlaces({ textes: [texte({ valeur: "Neuf" })], texte: texte() })?.textes, [texte({ valeur: "Neuf" })], "la liste prime");
});

cas("un texte allumé n'est plus la page d'aujourd'hui ; tous éteints, si", () => {
  assert.equal(commeAujourdhui({ textes: [texte()] }, 400, 100), false);
  assert.equal(commeAujourdhui({ textes: [texte({ visible: false }), texte({ visible: false, valeur: "B" })] }, 400, 100), true);
  assert.equal(commeAujourdhui({ textes: [texte({ visible: false }), texte({ valeur: "B" })] }, 400, 100), false);
});

cas("un texte éteint et sans mots ne s'écrit pas ; éteint avec ses mots, il reste pour revenir", () => {
  const taille = { largeur: 400, hauteur: 100 };
  const tete = placeDuJour(400, 100);
  const eteintVide = texte({ visible: false, valeur: " " });
  const eteint = texte({ visible: false, valeur: "Merci" });
  assert.deepEqual(placesAEcrire({ tete, textes: [eteintVide, eteint, texte()] }, taille)?.textes, [eteint, texte()]);
  assert.equal(placesAEcrire({ tete, textes: [eteintVide] }, taille), null, "rien qu'un vide : la page d'aujourd'hui");
});

// ── Le fond, sur quelles pages (sa planche du 16 décembre 2026) ─────────────
// `appli/soignee/fond-sur-quelles-pages.html` : trois interrupteurs sous la
// visibilité du fond. Absents, le fond va partout : c'est le papier d'avant,
// et celui de toute facture déjà émise.

cas("sans choix de pages, le fond va sur toutes, comme avant", () => {
  for (const genre of GENRES_DE_PAGE) assert.equal(fondSurLaPage(fondDuJour(2), genre), true, genre);
  assert.deepEqual(lirePlaces({ fond: fondDuJour(2) })?.fond, fondDuJour(2), "un champ « pages » est apparu tout seul");
});

cas("chaque interrupteur ne commande que sa page", () => {
  const f = { ...fondDuJour(2), pages: { document: false, conditions: true, retractation: false } };
  assert.equal(fondSurLaPage(f, "document"), false);
  assert.equal(fondSurLaPage(f, "conditions"), true);
  assert.equal(fondSurLaPage(f, "retractation"), false);
});

cas("éteint, ou absent, le fond n'est sur aucune page, quels que soient ses choix", () => {
  const tout = { document: true, conditions: true, retractation: true };
  for (const genre of GENRES_DE_PAGE) {
    assert.equal(fondSurLaPage({ ...fondDuJour(2), visible: false, pages: tout }, genre), false, genre);
    assert.equal(fondSurLaPage(undefined, genre), false, genre);
  }
});

cas("ses choix de pages se relisent de la base, et rien d'autre ne passe", () => {
  const pages = { document: true, conditions: false, retractation: true };
  assert.deepEqual(lirePlaces({ fond: { ...fondDuJour(2), pages } })?.fond?.pages, pages);
  const etranger = lirePlaces({ fond: { ...fondDuJour(2), pages: { ...pages, attestation: false } } })?.fond?.pages;
  assert.deepEqual(etranger, pages, "une clé inconnue est passée");
  // Abîmé, le fond entier n'est pas posé, comme une place illisible : un
  // choix à moitié lu le mettrait là où il l'a retiré.
  for (const faux of [null, "tout", [true, false, true], { document: true, conditions: "non", retractation: true }, { document: true }]) {
    assert.equal(lirePlaces({ fond: { ...fondDuJour(2), pages: faux } }), null, JSON.stringify(faux));
  }
});

cas("les trois genres de page sont ceux de la planche, dans son ordre", () => {
  assert.deepEqual([...GENRES_DE_PAGE], ["document", "conditions", "retractation"]);
});

cas("ses choix de pages suivent le fond quand l'image change", () => {
  const f: PlaceDuFond = { ...fondDuJour(2), pages: { document: false, conditions: true, retractation: true } };
  assert.deepEqual(fondAvecUneAutreImage(f, 2, 1, true).pages, f.pages);
});

// ── Supprimer un texte, et « Remettre » jusqu'à « Valider » (sa planche du 27 décembre 2026) ──

const A = texte({ valeur: "Jardins et terrasses" });
const B = texte({ valeur: "Le jardin qui pousse", couleur: "#1f7a3a", t: 700 });
const C = texte({ valeur: "Devis gratuit sous 48 heures", visible: false });

cas("supprimé, il quitte la page et attend « Remettre » à sa ligne, tel qu'il était", () => {
  const apres = supprimerUnTexte({ textes: [A, B, C], supprimes: [] }, 1);
  assert.deepEqual(apres.textes, [A, C]);
  assert.deepEqual(apres.supprimes, [{ rang: 1, texte: B }]);
  assert.deepEqual(lignesDesTextes(apres), [{ texte: 0 }, { supprime: 0 }, { texte: 1 }]);
  const remis = remettreUnTexte(apres, 0);
  assert.ok(remis);
  assert.deepEqual(remis.textes, [A, B, C], "il ne revient pas à sa place, tel qu'il était");
  assert.deepEqual(remis.supprimes, []);
  assert.equal(remis.rang, 1);
});

cas("éteint, il se supprime aussi, et revient éteint", () => {
  const apres = supprimerUnTexte({ textes: [A, B, C], supprimes: [] }, 2);
  assert.deepEqual(apres.textes, [A, B]);
  assert.deepEqual(lignesDesTextes(apres), [{ texte: 0 }, { texte: 1 }, { supprime: 0 }]);
  assert.equal(remettreUnTexte(apres, 0)?.textes[2].visible, false);
});

cas("un texte sans aucun mot part sans attendre : il n'a rien à rendre", () => {
  const vide = texte({ valeur: "  " });
  assert.deepEqual(supprimerUnTexte({ textes: [A, vide], supprimes: [] }, 1), { textes: [A], supprimes: [] });
});

cas("les lignes gardent leur ordre, quel que soit l'ordre des suppressions et des retours", () => {
  // B supprimé, puis A : les deux attendent avant C, A au-dessus de B, comme sur la page.
  const deux = supprimerUnTexte(supprimerUnTexte({ textes: [A, B, C], supprimes: [] }, 1), 0);
  assert.deepEqual(deux.textes, [C]);
  const ordre = (s: { textes: PlaceDuTexte[]; supprimes: TexteSupprime[] }) =>
    lignesDesTextes(s).map((l) => ("texte" in l ? s.textes[l.texte].valeur : `~${s.supprimes[l.supprime].texte.valeur}`));
  assert.deepEqual(ordre(deux), [`~${A.valeur}`, `~${B.valeur}`, C.valeur]);
  // A remis : B attend toujours sous lui. Puis B : la page d'avant.
  const a = remettreUnTexte(deux, deux.supprimes.findIndex((s) => s.texte === A));
  assert.ok(a);
  assert.deepEqual(ordre(a), [A.valeur, `~${B.valeur}`, C.valeur]);
  assert.deepEqual(remettreUnTexte(a, 0)?.textes, [A, B, C]);
  // B remis d'abord : A attend toujours au-dessus de lui. Puis A : la page d'avant.
  const b = remettreUnTexte(deux, deux.supprimes.findIndex((s) => s.texte === B));
  assert.ok(b);
  assert.deepEqual(ordre(b), [`~${A.valeur}`, B.valeur, C.valeur]);
  assert.deepEqual(remettreUnTexte(b, 0)?.textes, [A, B, C]);
  // A puis C supprimés, puis B : trois lignes barrées, dans l'ordre de la page.
  const trois = supprimerUnTexte(supprimerUnTexte(supprimerUnTexte({ textes: [A, B, C], supprimes: [] }, 0), 1), 0);
  assert.deepEqual(ordre(trois), [`~${A.valeur}`, `~${B.valeur}`, `~${C.valeur}`]);
});

cas("six places prises : « Remettre » attend qu'une se libère", () => {
  const six = Array.from({ length: TEXTES_AU_PLUS }, (_, i) => texte({ valeur: `Texte ${i + 1}` }));
  const cinq = supprimerUnTexte({ textes: six, supprimes: [] }, 2);
  assert.equal(cinq.textes.length, TEXTES_AU_PLUS - 1, "supprimé, il garde sa place parmi les six");
  const pleine = { textes: [...cinq.textes, texte({ valeur: "Un neuf" })], supprimes: cinq.supprimes };
  assert.equal(remettreUnTexte(pleine, 0), null, "un septième texte serait revenu");
  assert.ok(remettreUnTexte(supprimerUnTexte(pleine, 0), 0), "une place libérée ne le rend pas");
});

cas("chaque supprimé garde « Remettre » jusqu'à « Valider », même au-delà de six, et se relit", () => {
  let s: { textes: PlaceDuTexte[]; supprimes: TexteSupprime[] } = { textes: [], supprimes: [] };
  for (let i = 0; i < TEXTES_AU_PLUS + 2; i++) s = supprimerUnTexte({ textes: [texte({ valeur: `T${i}` })], supprimes: s.supprimes }, 0);
  assert.equal(s.supprimes.length, TEXTES_AU_PLUS + 2, "le plus ancien a perdu son « Remettre »");
  assert.equal(lirePlaces({ supprimes: s.supprimes })?.supprimes?.length, TEXTES_AU_PLUS + 2, "relu, le plus ancien est perdu");
});

cas("six textes posés, un supprimé attend « après eux » : ce rang se relit", () => {
  const six = Array.from({ length: TEXTES_AU_PLUS }, (_, i) => texte({ valeur: `T${i}` }));
  // T0 supprimé, « Promo » ajouté puis supprimé (rang 5), T0 remis : « Promo » attend après les six.
  const sans = supprimerUnTexte({ textes: six, supprimes: [] }, 0);
  const promo = supprimerUnTexte({ textes: [...sans.textes, texte({ valeur: "Promo" })], supprimes: sans.supprimes }, TEXTES_AU_PLUS - 1);
  const remis = remettreUnTexte(promo, promo.supprimes.findIndex((x) => x.texte.valeur === "T0"));
  assert.ok(remis);
  assert.deepEqual(remis.supprimes.map((x) => [x.texte.valeur, x.rang]), [["Promo", TEXTES_AU_PLUS]]);
  assert.deepEqual(lirePlaces(remis)?.supprimes, remis.supprimes, "relu, le supprimé d'après les six a perdu son « Remettre »");
});

cas("un texte éteint sans mot s'efface à l'écriture, et ceux qui attendent sous lui remontent avec les lignes", () => {
  const vide = texte({ valeur: "", visible: false });
  const ecrit = placesAEcrire({ textes: [A, vide, C], supprimes: [{ rang: 2, texte: B }] }, null);
  assert.deepEqual(ecrit, { textes: [A, C], supprimes: [{ rang: 1, texte: B }] });
});

cas("la page du jour se décide sans ses supprimés : validée, elle s'écrit comme sans eux", () => {
  const jour = placeDuJour(400, 100);
  const supprimes = [{ rang: 0, texte: B }];
  assert.deepEqual(placesAEcrire({ tete: jour, supprimes }, { largeur: 400, hauteur: 100 }), { supprimes });
  assert.equal(sansLesSupprimes(placesAEcrire({ tete: jour, supprimes }, { largeur: 400, hauteur: 100 })), null);
  const ailleurs = { ...jour, x: jour.x + 40 };
  assert.deepEqual(placesAEcrire({ tete: ailleurs, supprimes }, { largeur: 400, hauteur: 100 }), { tete: ailleurs, supprimes });
});

cas("ses supprimés se relisent de la base ; un abîmé tombe seul ; « Valider » les jette", () => {
  const brut = { textes: [A], supprimes: [{ rang: 1, texte: B }, { rang: 9, texte: C }, { rang: 0, texte: { valeur: 3 } }, "rien"] };
  const lues = lirePlaces(brut);
  assert.deepEqual(lues?.supprimes, [{ rang: 1, texte: B }]);
  assert.deepEqual(sansLesSupprimes(lues), { textes: [A] });
  assert.equal(sansLesSupprimes({ supprimes: [{ rang: 0, texte: B }] }), null, "une page sans rien d'autre reste la page d'aujourd'hui");
  assert.deepEqual(placesAEcrire({ supprimes: [{ rang: 0, texte: B }] }, null), { supprimes: [{ rang: 0, texte: B }] }, "le brouillon a perdu son « Remettre »");
  assert.ok(commeAujourdhui({ supprimes: [{ rang: 0, texte: B }] }, 200, 100), "un supprimé est encore sur la page");
});

cas("la page est un A4, et sa marge celle du modèle", () => {
  assert.equal(LARGEUR_PAGE, 595.28);
  assert.equal(HAUTEUR_PAGE, 841.89);
  assert.equal(MARGE_PAGE, 31.2);
});

console.log(`\n${reussis} cas vérifiés${echecs.length ? `, ${echecs.length} en échec` : ""}.`);
if (echecs.length) process.exit(1);
