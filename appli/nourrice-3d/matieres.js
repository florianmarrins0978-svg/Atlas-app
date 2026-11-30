// LES MATIÈRES DE LA NOURRICE EN 3D. Des matières physiques : la lumière y répond comme sur la pièce
// (un PVC satiné ne brille pas comme un laiton), et chacune porte un grain très fin, sans quoi une
// surface parfaitement lisse fait image de synthèse.
//
// Les teintes sont relevées sur ses photos (appli/arrosage-photos/, suffixe « -dessus ») : le PVC gris
// clair qu'il a gardé pour ses images (médiane 141, 143, 149), le noir des électrovannes, le blanc cassé
// de la bague Plasson, le rouge de la manette.

import * as THREE from "three";

// Un grain : du bruit doux, qui se répète sans raccord. `taille` règle sa finesse (en points de bruit
// par carreau), `graine` le rend différent d'une matière à l'autre.
function grain(taille, graine) {
  var n = 128, d = new Uint8Array(n * n * 4), g = taille, v = new Float32Array(g * g), s = graine || 1;
  function hasard() { s = (s * 16807) % 2147483647; return s / 2147483647; }
  for (var i = 0; i < g * g; i++) v[i] = hasard();
  function lisse(t) { return t * t * (3 - 2 * t); }
  for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
    var fx = x / n * g, fy = y / n * g, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = lisse(fx - x0), ty = lisse(fy - y0);
    var a = v[(y0 % g) * g + x0 % g], b = v[(y0 % g) * g + (x0 + 1) % g], c = v[((y0 + 1) % g) * g + x0 % g], e = v[((y0 + 1) % g) * g + (x0 + 1) % g];
    var h = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + e * tx) * ty, o = (y * n + x) * 4, k = Math.round(h * 255);
    d[o] = k; d[o + 1] = k; d[o + 2] = k; d[o + 3] = 255;
  }
  var t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// LE GRAIN DU NICKEL DE FONDERIE (le corps du réducteur PN15). Sa peau n'est pas lisse comme celle de
// la vanne : elle est couverte de petits grains serrés (un demi-millimètre) qui accrochent chacun un
// éclat. Le grain des autres matières est un bruit sur une grille : à cette taille il dessinerait un
// quadrillage sur les plats. Celui-ci est fait de bosses rondes semées au hasard, qui se recouvrent.
// Des bosses rondes semées au hasard sur un carreau qui se répète sans raccord. `combien` bosses de
// `rayon` pixels (à un tiers près) ; chacune est une cloche, la plus haute l'emporte là où deux se touchent.
function bosses(combien, rayon, graine) {
  var n = 256, h = new Float32Array(n * n), s = graine;
  function hasard() { s = (s * 16807) % 2147483647; return s / 2147483647; }
  for (var k = 0; k < combien; k++) {
    var cx = hasard() * n, cy = hasard() * n, r = rayon * (0.67 + 0.66 * hasard()), haut = 0.55 + 0.45 * hasard(), e = Math.ceil(r);
    for (var dy = -e; dy <= e; dy++) for (var dx = -e; dx <= e; dx++) {
      var d = Math.hypot(dx, dy) / r; if (d >= 1) continue;
      var x = ((Math.round(cx) + dx) % n + n) % n, y = ((Math.round(cy) + dy) % n + n) % n, v = haut * Math.cos(d * Math.PI / 2);
      if (v > h[y * n + x]) h[y * n + x] = v;
    }
  }
  var d8 = new Uint8Array(n * n * 4);
  for (var i = 0; i < n * n; i++) { var g = Math.round(h[i] * 255); d8[i * 4] = g; d8[i * 4 + 1] = g; d8[i * 4 + 2] = g; d8[i * 4 + 3] = 255; }
  var t = new THREE.DataTexture(d8, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// La force du relief d'un grain : très peu, il doit se deviner dans les reflets, pas se voir.
var RELIEF = 0.06;

export function creerMatieres() {
  var fin = grain(64, 7), moyen = grain(24, 31);
  // Un carreau de texture fait 16 mm (formes.js) : 256 pixels, donc 16 pixels au millimètre. Des bosses
  // de 4 pixels de rayon font des grains d'un demi-millimètre.
  var grenu = bosses(2600, 4.2, 53);
  // `reflet` : la part de l'ambiance qu'une matière renvoie. Le studio de l'HDRI est sombre autour de
  // ses deux sources ; réglé pour que le PVC gris reste gris, il laissait les noirs sans un reflet et
  // le nickel presque noir. Un noir et un métal prennent donc plus de l'ambiance qu'un gris clair.
  function plastique(couleur, rugosite, relief, texture, reflet, plus) {
    return new THREE.MeshPhysicalMaterial(Object.assign({ color: couleur, roughness: rugosite, metalness: 0, ior: 1.52, bumpMap: texture || fin, bumpScale: relief * RELIEF, envMapIntensity: reflet || 1 }, plus || {}));
  }
  // Un métal : son grain est dans sa rugosité (des reflets qui frémissent), pas dans un relief, qui
  // dessinait un quadrillage sur les plats d'un six pans.
  function metal(couleur, rugosite, reflet) {
    return new THREE.MeshPhysicalMaterial({ color: couleur, roughness: rugosite, metalness: 1, roughnessMap: fin, envMapIntensity: reflet });
  }
  return {
    // Le PVC gris clair des pièces Dura : légèrement satiné.
    pvc: plastique(0xa1a09f, 0.4, 0.5, fin, 1, { clearcoat: 0.12, clearcoatRoughness: 0.5 }),
    // Le joint qu'on voit entre un écrou union et son corps.
    joint: plastique(0x18191a, 0.75, 0.3, fin, 2),
    // Le plastique noir mat chargé de verre des électrovannes : un grain plus marqué.
    noir: plastique(0x2b2c2e, 0.55, 1.1, moyen, 3),
    // Le corps noir du raccord Plasson : un polypropylène plus lisse.
    noirLisse: plastique(0x222325, 0.4, 0.4, fin, 3),
    // Sa bague, d'un blanc cassé.
    blanc: plastique(0xdcdcd8, 0.5, 0.5, fin, 0.9),
    laiton: metal(0xc8a55a, 0.34, 5),
    // Le laiton nickelé du corps de la vanne (sa photo : un corps satiné, argenté).
    nickel: metal(0xc9c6bd, 0.42, 6),
    inox: metal(0xd2d4d6, 0.3, 5),
    // Le chrome mat de la tige et de la clé de purge.
    acier: metal(0xb9bcc0, 0.36, 5),
    // La manette de la vanne : une gaine rouge brillante.
    rouge: plastique(0xc4161c, 0.32, 0.25, fin, 1.6, { clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    // La pastille rouge du dessus de la bobine 9V.
    rougeBobine: plastique(0xc8283a, 0.5, 0.4, fin, 1.4),
    jaune: plastique(0xe4c41c, 0.55, 0.2, fin, 1.2),
    filRouge: plastique(0xc4161c, 0.4, 0.15, fin, 1.6),
    filNoir: plastique(0x121212, 0.45, 0.15, fin, 3),
    cuivre: metal(0xc87a50, 0.4, 5),
    // Le PEHD : un noir mat, ses bandes bleues.
    pehd: plastique(0x1c1d1f, 0.6, 0.6, moyen, 1.8),
    bleu: plastique(0x1565c0, 0.5, 0.4, fin, 1.2),
    // LE RÉDUCTEUR PN15. Ses teintes sont réglées sur le RENDU comparé à ses photos, pas sur les photos
    // seules : prises telles quelles, elles sortent trop sombres sous l'éclairage de la scène (comme
    // pour la pile du robinet).
    // Le nickel de fonderie : un métal brillant sous une peau grenue. Le relief casse les reflets en
    // éclats de près ; de loin la texture se fond et il reste un satiné, que la rugosité porte.
    nickelGrenu: new THREE.MeshPhysicalMaterial({ color: 0xbfbcb4, roughness: 0.42, metalness: 1, bumpMap: grenu, bumpScale: 0.3, envMapIntensity: 4 }),
    // Le laiton nu des bouches, des faces de bout et du bouchon moleté : tourné, donc mat et uni. Le
    // laiton de la nourrice porte un grain dans sa rugosité, qui mouchetait ces faces vues de près.
    laitonNu: new THREE.MeshPhysicalMaterial({ color: 0xd0ac5e, roughness: 0.46, metalness: 1, envMapIntensity: 5 }),
    // Le capuchon de réglage : un plastique bleu-gris, satiné.
    capuchon: new THREE.MeshPhysicalMaterial({ color: 0x6f9aa8, roughness: 0.5, metalness: 0, ior: 1.5, envMapIntensity: 1.3 }),
    // Le fond d'une empreinte, d'un trou : un noir qui ne renvoie rien.
    creux: new THREE.MeshPhysicalMaterial({ color: 0x08080a, roughness: 0.95, metalness: 0 }),
    // LE VOILE des pièces qu'on n'a pas choisies : un gris pâle, transparent. Pas un gris plein : le PVC des
    // pièces Dura est déjà gris, et un mamelon choisi ne se distinguait plus de ses voisins (essayé le
    // 22 novembre 2026). Il écrit sa profondeur, sans quoi l'occlusion ambiante le tachait.
    voile: new THREE.MeshStandardMaterial({ color: 0xbdbbb6, roughness: 0.95, metalness: 0, envMapIntensity: 0.6, transparent: true, opacity: 0.35 })
  };
}
