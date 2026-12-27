import assert from "node:assert/strict";
import {
  avecLeFondDeLaPhoto,
  avecLesTextesDeLaPhoto,
  cadreDeLaPage,
  cadreDessine,
  cadresLus,
  COTES,
  joindreLaPage,
  pageRecue,
  placeDuNomLu,
  decouperLeLogo,
  placesDeLaPhoto,
  texteDeLaPhoto,
  type CadreDeLaPage,
} from "../src/lib/logo-de-la-photo";
import { feuilleARedresser, pageBlanchie, pageRedressee } from "../src/lib/page-photographiee";
import {
  fondDuJour,
  HAUT_DU_PIED_DE_PAGE,
  HAUTEUR_PAGE,
  LARGEUR_PAGE,
  OPACITE_FOND_DU_JOUR,
  STYLE_DU_TEXTE_DU_JOUR,
  TEXTE_TAILLE_MAX,
  TEXTE_TAILLE_MIN,
  TEXTES_AU_PLUS,
  type PlaceDuTexte,
  type PlacesDuPapier,
} from "../src/lib/places-du-papier";
import { homographie, trouverLeTicket, type Coins, type ImageRvba, type Point } from "../src/lib/redresser-ticket";

// LA PHOTO REPREND LE LOGO — sa planche validée du 16 décembre 2026
// (`appli/soignee/photo-reprend-le-logo.html`) : la page photographiée se
// remet droite, le logo s'y découpe autour du cadre que l'IA a lu, et se pose
// à la place que la photo montre.
//
// Des pages FABRIQUÉES, pas les photos du banc (elles portent le nom d'un
// confrère, et le dépôt est public) : on sait exactement où est le logo, donc
// si la règle le trouve. **Les cas qui comptent le plus sont ceux où elle doit
// RENDRE NULL** : un logo de travers, une adresse collée au logo, une ligne de
// date prise pour un logo partiraient sur tous ses devis.
//
// Le banc, lui, a éprouvé la même règle sur de vraies photos
// (`docs/essais-photo-reprend-le-logo.md`) ; ces cas-ci tiennent ce qu'il a
// appris, pour toujours.

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

type Rvb = [number, number, number];
const BLANC: Rvb = [255, 255, 255];
const ROUGE: Rvb = [210, 30, 40];
const NOIR: Rvb = [25, 25, 25];
const BOIS: Rvb = [120, 72, 34];

function image(W: number, H: number, pixel: (x: number, y: number) => Rvb): ImageRvba {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [r, g, b] = pixel(x, y);
      const k = (y * W + x) * 4;
      data[k] = r;
      data[k + 1] = g;
      data[k + 2] = b;
      data[k + 3] = 255;
    }
  return { data, largeur: W, hauteur: H };
}

function pixel(img: ImageRvba, x: number, y: number): [number, number, number, number] {
  const k = (y * img.largeur + x) * 4;
  return [img.data[k]!, img.data[k + 1]!, img.data[k + 2]!, img.data[k + 3]!];
}

/** Une page A4 de 800 pixels de large : la taille d'une page lue, en plus petit. */
const W = 800;
const H = 1132;

const dansDisque = (x: number, y: number, cx: number, cy: number, r: number) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const dansRect = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => x >= x0 && x < x1 && y >= y0 && y < y1;

/** Le cadre d'un rectangle de pixels, en fractions de la page. */
const cadre = (x0: number, y0: number, x1: number, y1: number): CadreDeLaPage => [x0 / W, y0 / H, x1 / W, y1 / H];

/** Deux cadres égaux à `px` pixels près, côté par côté. */
function procheDe(lu: CadreDeLaPage | undefined, attendu: CadreDeLaPage, px = 2) {
  assert.ok(lu, "aucun logo découpé");
  const tol = [px / W, px / H, px / W, px / H];
  lu.forEach((v, i) =>
    assert.ok(
      Math.abs(v - attendu[i]!) <= tol[i]!,
      `côté ${i} : ${(v * (i % 2 ? H : W)).toFixed(1)} px, attendu ${(attendu[i]! * (i % 2 ? H : W)).toFixed(1)} px`
    )
  );
}

/** Le logo d'un devis : un disque rouge en haut à gauche, l'adresse plus bas, des lignes de prix. */
function pageDeDevis(extra?: (x: number, y: number) => Rvb | null): ImageRvba {
  return image(W, H, (x, y) => {
    const e = extra?.(x, y);
    if (e) return e;
    if (dansDisque(x, y, 150, 130, 60)) return ROUGE;
    // Les lignes du devis, loin du logo.
    if (y >= 500 && y < 900 && (y - 500) % 40 < 8 && x >= 80 && x < 720) return NOIR;
    return BLANC;
  });
}

/**
 * Le seul cadre du logo découpé : un échec s'affiche alors en une ligne. Comparé
 * à `null`, le logo entier ferait afficher à `assert` ses centaines de milliers
 * de pixels, et le test mourrait faute de mémoire au lieu de dire ce qui rate.
 */
const cadreDecoupe = (page: ImageRvba, c: CadreDeLaPage) => decouperLeLogo(page, c)?.cadre ?? null;

// ─── cadreDeLaPage : ce que l'IA rend, et ce que l'écran renvoie ─────────────

test("un cadre juste se relit tel quel", () => {
  assert.deepEqual(cadreDeLaPage([0.1, 0.05, 0.3, 0.15]), [0.1, 0.05, 0.3, 0.15]);
});

test("un cadre retourné, un point, ou fait d'autre chose que quatre nombres ne se relit pas", () => {
  assert.equal(cadreDeLaPage([0.3, 0.05, 0.1, 0.15]), null, "retourné");
  assert.equal(cadreDeLaPage([0.1, 0.1, 0.102, 0.2]), null, "deux millièmes de large");
  assert.equal(cadreDeLaPage([0.1, 0.1, 0.3]), null, "trois nombres");
  assert.equal(cadreDeLaPage(["0.1", 0.1, 0.3, 0.2]), null, "une chaîne");
  assert.equal(cadreDeLaPage([0.1, Number.NaN, 0.3, 0.2]), null, "NaN");
  assert.equal(cadreDeLaPage({ g: 0.1 }), null, "un objet");
  assert.equal(cadreDeLaPage(null), null, "rien");
});

test("un cadre hors de la page ne se relit pas, un qui déborde à peine y est ramené", () => {
  assert.equal(cadreDeLaPage([0.1, 0.1, 1.2, 0.2]), null, "1 200 millièmes");
  assert.equal(cadreDeLaPage([-0.2, 0.1, 0.3, 0.2]), null, "−200 millièmes");
  assert.deepEqual(cadreDeLaPage([0.8, -0.01, 1.003, 0.1]), [0.8, 0, 1, 0.1]);
});

// ─── decouperLeLogo : la découpe autour du cadre de l'IA ─────────────────────

const DISQUE = cadre(90, 70, 211, 191);

test("le logo se découpe en entier quand le cadre de l'IA n'en serre que la moitié", () => {
  const logo = decouperLeLogo(pageDeDevis(), cadre(90, 70, 150, 191));
  procheDe(logo?.cadre, DISQUE);
});

test("le logo se découpe en entier quand le cadre de l'IA est décalé", () => {
  const logo = decouperLeLogo(pageDeDevis(), cadre(130, 100, 250, 220));
  procheDe(logo?.cadre, DISQUE);
});

test("le papier devient transparent, le logo garde sa couleur", () => {
  const logo = decouperLeLogo(pageDeDevis(), DISQUE)!;
  assert.ok(logo, "aucun logo découpé");
  const { largeur: lw, hauteur: lh } = logo.image;
  assert.equal(pixel(logo.image, 0, 0)[3], 0, "le coin haut gauche est du papier");
  assert.equal(pixel(logo.image, lw - 1, lh - 1)[3], 0, "le coin bas droit est du papier");
  const [r, g, b, a] = pixel(logo.image, lw >> 1, lh >> 1);
  assert.equal(a, 255, "le milieu du disque est plein");
  assert.deepEqual([r, g, b], ROUGE, "le rouge du logo, pas un rouge tiré au blanc");
});

test("un fleuron posé juste au dessus du logo le rejoint", () => {
  const page = pageDeDevis((x, y) => (dansDisque(x, y, 150, 55, 10) ? ROUGE : null));
  const logo = decouperLeLogo(page, DISQUE);
  procheDe(logo?.cadre, cadre(90, 45, 211, 191));
});

test("l'adresse écrite sous le logo reste dehors", () => {
  const page = pageDeDevis((x, y) => (dansRect(x, y, 90, 230, 400, 240) ? NOIR : null));
  const logo = decouperLeLogo(page, DISQUE);
  procheDe(logo?.cadre, DISQUE);
});

test("un logo large dont l'IA n'a vu que le début se découpe jusqu'au bout", () => {
  // Un nom en lettres : un bandeau rouge troué de blancs, de 400 pixels sur 60.
  const page = image(W, H, (x, y) =>
    dansRect(x, y, 100, 100, 500, 160) && (x - 100) % 50 < 40 ? ROUGE : y >= 500 && y < 508 && x >= 80 && x < 720 ? NOIR : BLANC
  );
  const logo = decouperLeLogo(page, cadre(100, 100, 180, 160));
  procheDe(logo?.cadre, cadre(100, 100, 490, 160));
});

test("un logo blanc sur une page rose se trouve, et reste blanc", () => {
  const ROSE: Rvb = [240, 180, 200];
  const page = image(W, H, (x, y) => (dansDisque(x, y, 150, 130, 60) ? BLANC : ROSE));
  const logo = decouperLeLogo(page, DISQUE);
  procheDe(logo?.cadre, DISQUE);
  const [r, g, b, a] = pixel(logo!.image, logo!.image.largeur >> 1, logo!.image.hauteur >> 1);
  assert.ok(a > 150, `le disque blanc est opaque (${a})`);
  assert.deepEqual([r, g, b], BLANC);
  assert.equal(pixel(logo!.image, 0, 0)[3], 0, "le rose autour est du papier");
});

test("un papier blanc pris sous une lampe rend au logo sa vraie couleur", () => {
  // La lampe : chaque couleur atténuée comme le papier blanc est devenu beige.
  const LAMPE: Rvb = [220, 205, 180];
  const sous = (c: Rvb): Rvb => [
    Math.round((c[0] * LAMPE[0]) / 255),
    Math.round((c[1] * LAMPE[1]) / 255),
    Math.round((c[2] * LAMPE[2]) / 255),
  ];
  const BLEU: Rvb = [40, 60, 140];
  const page = image(W, H, (x, y) => (dansDisque(x, y, 150, 130, 60) ? sous(BLEU) : LAMPE));
  const logo = decouperLeLogo(page, DISQUE);
  procheDe(logo?.cadre, DISQUE);
  const [r, g, b] = pixel(logo!.image, logo!.image.largeur >> 1, logo!.image.hauteur >> 1);
  for (const [lu, vrai] of [
    [r, BLEU[0]],
    [g, BLEU[1]],
    [b, BLEU[2]],
  ] as const)
    assert.ok(Math.abs(lu - vrai) <= 2, `bleu rendu ${[r, g, b]}, attendu ${BLEU}`);
});

test("pas d'encre là où l'IA a lu un logo : rien", () => {
  const page = image(W, H, () => BLANC);
  assert.equal(cadreDecoupe(page, DISQUE), null);
});

test("un quart de page n'est pas un logo", () => {
  // Une grande photo du chantier imprimée sur le devis, dont l'IA a pris le coin.
  const page = image(W, H, (x, y) => (dansRect(x, y, 100, 100, 600, 500) ? ROUGE : BLANC));
  assert.equal(cadreDecoupe(page, cadre(80, 80, 300, 200)), null);
});

test("une ligne de date n'est pas un logo", () => {
  const filet = image(W, H, (x, y) => (dansRect(x, y, 100, 100, 700, 106) ? NOIR : BLANC));
  assert.equal(cadreDecoupe(filet, cadre(100, 95, 250, 110)), null, "un filet");
  // « Date : 12/12/2026 » : neuf fois plus long que haut.
  const date = image(W, H, (x, y) => (dansRect(x, y, 500, 100, 680, 120) && (x - 500) % 12 < 9 ? NOIR : BLANC));
  assert.equal(cadreDecoupe(date, cadre(500, 100, 600, 120)), null, "une date");
});

test("une zone de quelques pixels ne se découpe pas", () => {
  const page = image(100, 100, (x, y) => (dansRect(x, y, 49, 49, 53, 53) ? NOIR : BLANC));
  assert.equal(cadreDecoupe(page, [0.5, 0.5, 0.52, 0.52]), null);
});

// ─── La feuille photographiée, remise droite ─────────────────────────────────

test("la feuille trouvée se rogne d'un centième vers son milieu", () => {
  const coins: Coins = [
    [100, 100],
    [900, 120],
    [880, 1300],
    [120, 1280],
  ];
  const k = feuilleARedresser({ coins, sur: true }, 1000, 1400);
  assert.ok(k, "la feuille couvre plus du quart de la photo");
  const mx = 500;
  const my = 700;
  k.forEach(([x, y], i) => {
    assert.ok(Math.abs(x - (mx + (coins[i]![0] - mx) * 0.98)) < 1e-9, `coin ${i}, x`);
    assert.ok(Math.abs(y - (my + (coins[i]![1] - my) * 0.98)) < 1e-9, `coin ${i}, y`);
  });
});

test("un papier qui n'est pas sûr, ou sous le quart de la photo, ne se redresse pas", () => {
  const grand: Coins = [
    [100, 100],
    [900, 100],
    [900, 1300],
    [100, 1300],
  ];
  assert.equal(feuilleARedresser({ coins: grand, sur: false }, 1000, 1400), null, "pas sûr");
  assert.equal(feuilleARedresser(null, 1000, 1400), null, "rien trouvé");
  // Le bandeau d'en-tête d'une capture d'écran : 6 % de l'image.
  const bandeau: Coins = [
    [0, 0],
    [1000, 0],
    [1000, 84],
    [0, 84],
  ];
  assert.equal(feuilleARedresser({ coins: bandeau, sur: true }, 1000, 1400), null, "un bandeau");
});

/** Une page de devis posée de biais sur une table : on sait où sont ses coins, et où est son logo. */
function photoDeBiais(coins: Coins, PW: number, PH: number) {
  const versLaPage = homographie(coins, [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ]);
  return image(PW, PH, (x, y) => {
    const z = versLaPage[6]! * x + versLaPage[7]! * y + 1;
    const u = (versLaPage[0]! * x + versLaPage[1]! * y + versLaPage[2]!) / z;
    const v = (versLaPage[3]! * x + versLaPage[4]! * y + versLaPage[5]!) / z;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return BOIS;
    if (dansDisque(u * 800, v * 1132, 150, 130, 60)) return ROUGE;
    if (v * 1132 >= 500 && v * 1132 < 900 && (v * 1132 - 500) % 40 < 8 && u * 800 >= 80 && u * 800 < 720) return NOIR;
    return [244, 238, 226];
  });
}

test("une page photographiée de biais se remet droite, et son logo s'y découpe à sa place", () => {
  const coins: Coins = [
    [180, 140],
    [930, 190],
    [960, 1250],
    [130, 1200],
  ];
  const photo = photoDeBiais(coins, 1100, 1400);
  const trouve = trouverLeTicket(photo);
  const k = feuilleARedresser(trouve, photo.largeur, photo.hauteur);
  assert.ok(k, `la feuille n'est pas trouvée (${JSON.stringify(trouve)})`);
  // Chaque coin à moins de 2 % de la diagonale du coin attendu, rogné d'un centième.
  const diag = Math.hypot(1100, 1400);
  const mx = coins.reduce((s, p) => s + p[0], 0) / 4;
  const my = coins.reduce((s, p) => s + p[1], 0) / 4;
  k.forEach(([x, y], i) => {
    const attendu: Point = [mx + (coins[i]![0] - mx) * 0.98, my + (coins[i]![1] - my) * 0.98];
    const ecart = Math.hypot(x - attendu[0], y - attendu[1]) / diag;
    assert.ok(ecart < 0.02, `coin ${i} à ${(ecart * 100).toFixed(1)} % de sa place`);
  });
  const page = pageBlanchie(pageRedressee(photo, k));
  const rapport = page.hauteur / page.largeur;
  assert.ok(Math.abs(rapport - 1132 / 800) < 0.08, `une page A4 attendue, rapport ${rapport.toFixed(2)}`);
  // Le logo sur la page redressée : là où il est sur le devis, recalé du centième rogné.
  const surLaPage = (f: number) => (f - 0.01) / 0.98;
  const vrai: CadreDeLaPage = [surLaPage(90 / 800), surLaPage(70 / 1132), surLaPage(211 / 800), surLaPage(191 / 1132)];
  const logo = decouperLeLogo(page, [vrai[0], vrai[1], (vrai[0] + vrai[2]) / 2, vrai[3]]);
  assert.ok(logo, "aucun logo découpé");
  logo.cadre.forEach((v, i) => assert.ok(Math.abs(v - vrai[i]!) < 0.015, `côté ${i} : ${v.toFixed(3)}, attendu ${vrai[i]!.toFixed(3)}`));
  // La page est rendue blanche : le logo n'emporte pas de papier crème.
  assert.equal(pixel(logo.image, 0, 0)[3], 0, "le papier autour du logo est transparent");
});

test("une capture d'écran de devis, sans table autour, reste telle quelle", () => {
  const photo = pageDeDevis();
  assert.equal(feuilleARedresser(trouverLeTicket(photo), photo.largeur, photo.hauteur), null);
});

// ─── pageBlanchie : le blanc rendu au papier ─────────────────────────────────

test("un papier blanc pris en beige redevient blanc, l'encre reste sombre", () => {
  const page = image(200, 200, (x, y) => (dansRect(x, y, 20, 20, 180, 40) ? [30, 28, 24] : [226, 214, 190]));
  const blanchie = pageBlanchie(page);
  const papier = pixel(blanchie, 100, 150);
  for (const c of papier.slice(0, 3)) assert.ok(c >= 254, `papier ${papier}`);
  const encre = pixel(blanchie, 100, 30);
  for (const c of encre.slice(0, 3)) assert.ok(c < 45, `encre ${encre}`);
});

test("une page vraiment rose garde sa couleur", () => {
  const page = image(200, 200, (x, y) => (dansRect(x, y, 20, 20, 180, 40) ? NOIR : [240, 180, 200]));
  assert.equal(pageBlanchie(page), page);
});

// ─── placesDeLaPhoto : où le logo se pose sur ses devis ──────────────────────

const presque = (a: number, b: number, nom: string) => assert.ok(Math.abs(a - b) < 1e-6, `${nom} : ${a}, attendu ${b}`);

test("le logo se pose à la place et à la largeur que la photo montre", () => {
  const p = placesDeLaPhoto(null, 2, [0.1, 0.05, 0.3, 0.15], null);
  assert.ok(p.tete);
  presque(p.tete.x, 0.1 * LARGEUR_PAGE, "x");
  presque(p.tete.t, 0.05 * HAUTEUR_PAGE, "haut");
  presque(p.tete.w, 0.2 * LARGEUR_PAGE, "largeur");
  assert.equal(p.tete.a, 0);
  assert.equal(p.tete.intensite, 1);
  assert.equal(p.tete.visible, true);
  assert.equal(p.fond, undefined, "pas de fond qu'il n'avait pas");
});

test("le fond de la photo se pose en filigrane, sur son logo", () => {
  const p = placesDeLaPhoto(null, 1, [0.1, 0.05, 0.3, 0.15], [0.2, 0.3, 0.8, 0.7]);
  assert.ok(p.fond);
  presque(p.fond.x, 0.2 * LARGEUR_PAGE, "x");
  presque(p.fond.t, 0.3 * HAUTEUR_PAGE, "haut");
  presque(p.fond.w, 0.6 * LARGEUR_PAGE, "largeur");
  assert.equal(p.fond.intensite, OPACITE_FOND_DU_JOUR);
  assert.equal(p.fond.autre, false, "le fond est son logo, pas une autre image");
  assert.equal(p.fond.visible, true);
});

test("ses autres logos, son texte, et les pages de son fond restent les siens", () => {
  const lues: PlacesDuPapier = {
    tete: { x: 400, t: 30, w: 100, a: 0, intensite: 1, visible: true },
    autres: { "un-logo": { x: 30, t: 30, w: 80, a: 0, intensite: 1, visible: true } },
    fond: {
      x: 100,
      t: 300,
      w: 300,
      a: 15,
      intensite: 0.3,
      visible: true,
      autre: true,
      pages: { document: true, conditions: false, retractation: false },
    },
    textes: [{ ...STYLE_DU_TEXTE_DU_JOUR, valeur: "Paysagiste", x: 40, t: 600, a: 0, visible: true }],
  };
  const avecFond = placesDeLaPhoto(lues, 1, [0.1, 0.05, 0.3, 0.15], [0.2, 0.3, 0.8, 0.7]);
  assert.deepEqual(avecFond.autres, lues.autres);
  assert.deepEqual(avecFond.textes, lues.textes, "ses textes");
  assert.deepEqual(placesDeLaPhoto(lues, 1, [0.1, 0.05, 0.3, 0.15], null).textes, lues.textes, "ses textes, sans fond");
  assert.deepEqual(avecFond.fond?.pages, lues.fond!.pages, "les pages où il a voulu son fond");
  const sansFond = placesDeLaPhoto(lues, 1, [0.1, 0.05, 0.3, 0.15], null);
  assert.deepEqual(sansFond.fond, lues.fond, "sans fond à prendre, le sien ne change pas");
  assert.deepEqual(sansFond.autres, lues.autres);
});

// Sa planche validée le 27 décembre 2026, et sa réponse : « 2 oui ».
test("une page sans fond éteint le sien, qui garde sa place et ses pages pour revenir", () => {
  const sien = { ...fondDuJour(1, true), x: 120, pages: { document: true, conditions: false, retractation: true } };
  const lues: PlacesDuPapier = { fond: sien, textes: [{ ...STYLE_DU_TEXTE_DU_JOUR, valeur: "Paysagiste", x: 40, t: 600, a: 0, visible: true }] };
  const p = avecLeFondDeLaPhoto(lues, "aucun");
  assert.equal(p.eteint, true);
  assert.deepEqual(p.places?.fond, { ...sien, visible: false }, "éteint, il garde tout le reste");
  assert.deepEqual(p.places?.textes, lues.textes);
  assert.deepEqual(avecLeFondDeLaPhoto(null, "aucun"), { places: null, eteint: false }, "sans fond à lui, rien ne s'invente");
  const dejaEteint = { ...lues, fond: { ...sien, visible: false } };
  assert.deepEqual(avecLeFondDeLaPhoto(dejaEteint, "aucun"), { places: dejaEteint, eteint: false }, "déjà éteint, rien n'est perdu");
  assert.deepEqual(avecLeFondDeLaPhoto(lues, null), { places: lues, eteint: false }, "une réponse muette ne l'éteint pas");
  assert.deepEqual(avecLeFondDeLaPhoto(lues, [0.2, 0.3, 0.8, 0.7]), { places: lues, eteint: false }, "un fond à prendre se prend avec le logo");
});

// ── Ses phrases, posées d'après la photo (27 décembre 2026) ────────────────
// Sa demande du 26 décembre : *« il y a également une phrase en vert sous les
// lignes du devis […] il faut la reprendre aussi »*.

/** « Merci » mesuré : 3 cadratins sur 1,2 à la taille 1. */
const U = { x0: 0, y0: -0.9, w: 3, h: 1.2 };
const phrase = { ...STYLE_DU_TEXTE_DU_JOUR, valeur: "Merci", couleur: "#2e7d32" };

test("une phrase lue prend la largeur de son cadre, centrée où elle était, allumée", () => {
  const cadre: CadreDeLaPage = [0.3, 0.8, 0.5, 0.82];
  const { texte: t, deplacee } = texteDeLaPhoto(phrase, cadre, U);
  assert.equal(deplacee, false, "posée où elle était, elle ne se dit pas déplacée");
  const largeur = 0.2 * LARGEUR_PAGE;
  presque(t.taille, largeur / U.w, "taille");
  presque(t.x + (U.w * t.taille) / 2, 0.4 * LARGEUR_PAGE, "milieu en largeur");
  presque(t.t + (U.h * t.taille) / 2, 0.81 * HAUTEUR_PAGE, "milieu en hauteur");
  assert.equal(t.visible, true);
  assert.equal(t.couleur, "#2e7d32");
  assert.ok(t.t + U.h * t.taille <= HAUT_DU_PIED_DE_PAGE + 1e-6, "au-dessus du numéro de page");
});

test("une phrase minuscule ou immense garde une taille que le papier sait poser", () => {
  assert.equal(texteDeLaPhoto(phrase, [0.4, 0.8, 0.401, 0.81], U).texte.taille, TEXTE_TAILLE_MIN);
  assert.ok(texteDeLaPhoto(phrase, [0, 0.1, 1, 0.2], U).texte.taille <= TEXTE_TAILLE_MAX);
});

test("une phrase entre l'en-tête et le milieu de la page remonte dans l'en-tête, et se dit déplacée", () => {
  const { texte, deplacee } = texteDeLaPhoto(phrase, [0.2, 0.44, 0.4, 0.46], U);
  assert.ok(texte.t <= 240 + 1e-6, `restée au milieu (t=${texte.t})`);
  assert.equal(deplacee, true);
  assert.equal(texteDeLaPhoto(phrase, [0.3, 0.1, 0.5, 0.12], U).deplacee, false, "dans l'en-tête, elle reste");
});

const texteA = (valeur: string, visible = true): PlaceDuTexte => ({ ...STYLE_DU_TEXTE_DU_JOUR, valeur, x: 40, t: 40, a: 0, visible });

test("ses textes restent devant, les phrases lues s'ajoutent ; une qu'il a déjà, même éteinte, ne revient pas", () => {
  const siens: PlacesDuPapier = { tete: { x: 30, t: 30, w: 80, a: 0, intensite: 1, visible: true }, textes: [texteA("Paysagiste"), texteA("Merci  de  votre confiance", false)] };
  const r = avecLesTextesDeLaPhoto(siens, [texteA("merci de votre confiance."), texteA("Pensez à l'arrosage"), texteA("pensez a l'arrosage !")], []);
  assert.deepEqual(r.places?.textes?.map((t) => [t.valeur, t.visible]), [
    ["Paysagiste", true],
    ["Merci  de  votre confiance", false],
    ["Pensez à l'arrosage", true],
  ]);
  assert.deepEqual(r.places?.tete, siens.tete, "son logo ne bouge pas");
  assert.equal(r.ajoutes, 1);
  assert.equal(r.deTrop.length, 0);
});

test(`au plus ${TEXTES_AU_PLUS} textes : ce qui dépasse se compte ; rien de lu ne touche à rien`, () => {
  const siens: PlacesDuPapier = { textes: Array.from({ length: TEXTES_AU_PLUS - 1 }, (_, i) => texteA(`T${i}`)) };
  const r = avecLesTextesDeLaPhoto(siens, [texteA("A"), texteA("B"), texteA("C")], []);
  assert.equal(r.places?.textes?.length, TEXTES_AU_PLUS);
  assert.equal(r.places?.textes?.at(-1)?.valeur, "A");
  assert.equal(r.ajoutes, 1);
  assert.deepEqual(r.deTrop.map((t) => t.valeur), ["B", "C"], "les phrases refusées ne sont pas celles que la page n'a pas prises");
  const rien = avecLesTextesDeLaPhoto(siens, [], []);
  assert.equal(rien.places, siens, "une photo sans phrase rend sa page telle quelle");
  assert.deepEqual(avecLesTextesDeLaPhoto(null, [texteA("Seule")], []).places, { textes: [texteA("Seule")] });
});

test("une phrase qu'il a supprimée ne revient pas d'une seconde photo, ni ne prend une des six places", () => {
  const siens: PlacesDuPapier = {
    textes: Array.from({ length: TEXTES_AU_PLUS - 1 }, (_, i) => texteA(`T${i}`)),
    supprimes: [{ rang: 0, texte: texteA("Pensez à l'arrosage") }],
  };
  const r = avecLesTextesDeLaPhoto(siens, [texteA("pensez a l'arrosage !"), texteA("Devis gratuit")], []);
  assert.deepEqual(r.places?.textes?.slice(-1).map((t) => t.valeur), ["Devis gratuit"], "la phrase ôtée revient en double de sa ligne barrée");
  assert.deepEqual(r.places?.supprimes, siens.supprimes, "son « Remettre » est perdu");
  assert.equal(r.ajoutes, 1);
  assert.equal(r.deTrop.length, 0);
});

test("une phrase que son bas de page imprime déjà ne se pose pas une seconde fois", () => {
  const r = avecLesTextesDeLaPhoto(null, [texteA("Merci de votre confiance"), texteA("À bientôt")], ["Merci de votre confiance."]);
  assert.deepEqual(r.places?.textes?.map((t) => t.valeur), ["À bientôt"]);
  assert.equal(r.ajoutes, 1);
  assert.equal(r.deTrop.length, 0, "elle n'est pas de trop : elle est déjà imprimée");
});

// ─── cadresLus : ce que la lecture a trouvé, encadré sur sa photo ─────────────

/** Une page A4 peinte par son téléphone, à la proportion du papier. */
const A4 = { largeur: 595, hauteur: 842 };

test("chaque nom se pose du premier côté libre, sur la photo, sans toucher un autre cadre ni un nom posé ; sinon du moins couvert", () => {
  // Sa page de fournisseur : le logo en haut à droite, ses trois cases dessous,
  // les colonnes, la TVA par taux et les totaux côte à côte, la phrase au bas.
  const trouves: { nom: string; cadre: CadreDeLaPage }[] = [
    { nom: "Logo", cadre: [0.6, 0.0, 0.94, 0.16] },
    { nom: "3 cases", cadre: [0.06, 0.2, 0.55, 0.26] },
    { nom: "6 colonnes", cadre: [0.06, 0.34, 0.94, 0.62] },
    { nom: "TVA par taux", cadre: [0.06, 0.66, 0.5, 0.74] },
    { nom: "5 totaux", cadre: [0.56, 0.66, 0.94, 0.74] },
    { nom: "Phrase", cadre: [0.06, 0.745, 0.94, 0.77] },
  ];
  const lus = cadresLus(trouves, A4);
  assert.deepEqual(lus.map((l) => [l.nom, l.cadre]), trouves.map((t) => [t.nom, t.cadre]), "un cadre ou son nom s'est perdu");
  const surLaPhoto = (b: CadreDeLaPage) => b[0] >= 0 && b[1] >= 0 && b[2] <= 1 && b[3] <= 1;
  const croise = (b: CadreDeLaPage, c: CadreDeLaPage) => b[0] < c[2] && c[0] < b[2] && b[1] < c[3] && c[1] < b[3];
  const touche = (b: CadreDeLaPage, i: number) =>
    trouves.some((o, j) => j !== i && croise(b, cadreDessine(o.cadre))) ||
    lus.slice(0, i).some((o) => croise(b, placeDuNomLu(o.nom, o.cadre, o.cote, A4)));
  lus.forEach((l, i) => {
    const libres = COTES.filter((c) => surLaPhoto(placeDuNomLu(l.nom, l.cadre, c, A4)) && !touche(placeDuNomLu(l.nom, l.cadre, c, A4), i));
    if (libres.length) assert.equal(l.cote, libres[0], `${l.nom} : pas le premier côté libre (${libres.join(", ")})`);
    else assert.ok(surLaPhoto(placeDuNomLu(l.nom, l.cadre, l.cote, A4)), `${l.nom} : son nom sort de la photo`);
  });
  // Le logo touche le haut de la page : son nom passe dessous.
  assert.equal(lus[0]!.cote, "bas");
  assert.equal(lus[2]!.cote, "haut");
  // Rien de libre autour de la TVA : la colonne au-dessus, la phrase dessous, les totaux à droite, le bord à gauche.
  assert.ok(["haut", "bas", "droite"].includes(lus[3]!.cote), lus[3]!.cote);
  // Une case TVA étroite à côté des totaux : son nom, plus large qu'elle,
  // déborde au-dessus d'eux ; celui des totaux ne se pose pas dessus.
  const voisins = cadresLus(
    [
      { nom: "TVA par taux", cadre: [0.06, 0.66, 0.25, 0.74] },
      { nom: "5 totaux", cadre: [0.3, 0.66, 0.94, 0.74] },
    ],
    A4
  );
  assert.equal(voisins[0]!.cote, "haut");
  assert.ok(croise(placeDuNomLu("TVA par taux", voisins[0]!.cadre, "haut", A4), placeDuNomLu("5 totaux", voisins[1]!.cadre, "haut", A4)), "rien à éprouver : les deux noms ne se croiseraient pas");
  assert.equal(voisins[1]!.cote, "bas", "le nom des totaux se pose sur celui de la TVA");
  // Une phrase seule au ras du bas de la page : son nom monte, il ne sort pas de la photo.
  assert.equal(cadresLus([{ nom: "Phrase", cadre: [0.1, 0.97, 0.9, 0.99] }], A4)[0]!.cote, "haut");
  // Un cadre qui prend toute la page : aucun côté n'est sur la photo, le moins couvert reste le premier.
  assert.equal(cadresLus([{ nom: "6 colonnes", cadre: [0, 0, 1, 1] }], A4)[0]!.cote, "haut");
  assert.deepEqual(cadresLus([], A4), []);
});

test("le côté se choisit sur la page telle qu'elle est : une page couchée n'a pas la place d'une page A4", () => {
  // Une phrase près du haut : sur une page A4, son nom tient au-dessus d'elle ;
  // sur une page couchée, aussi large mais bien moins haute, il sortirait.
  const phrase = [{ nom: "Phrase", cadre: [0.1, 0.06, 0.9, 0.1] as CadreDeLaPage }];
  assert.equal(cadresLus(phrase, A4)[0]!.cote, "haut");
  assert.equal(cadresLus(phrase, { largeur: 842, hauteur: 595 })[0]!.cote, "bas", "la page couchée est lue comme une page A4");
});

test("la page que le téléphone joint, le serveur la relit ; sans deux nombres positifs, aucune", () => {
  const formulaire = (page?: { largeur: number; hauteur: number }) => {
    const f = new FormData();
    if (page) joindreLaPage(f, page);
    return f;
  };
  assert.deepEqual(pageRecue(formulaire({ largeur: 1190, hauteur: 1684 })), { largeur: 1190, hauteur: 1684 }, "la page jointe ne se relit pas");
  assert.equal(pageRecue(formulaire()), null, "un téléphone qui n'a pas peint sa page en a une");
  assert.equal(pageRecue(formulaire({ largeur: 0, hauteur: 1684 })), null);
  assert.equal(pageRecue(formulaire({ largeur: Number.NaN, hauteur: 1684 })), null);
  assert.equal(pageRecue(formulaire({ largeur: 1190, hauteur: -3 })), null);
});

console.log(`\n${passed} réussi(s), ${failed} échec(s)`);
if (failed > 0) process.exit(1);
