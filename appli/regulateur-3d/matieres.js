// LES MATIÈRES DU RÉGULATEUR NICKELÉ, en plus de celles de la nourrice (nourrice-3d/matieres.js).
//
// LE NICKEL GRENU. Le corps est une pièce de fonderie nickelée : sa peau n'est pas lisse comme celle de
// la vanne, elle est couverte de petits grains serrés (un demi-millimètre) qui accrochent chacun un
// éclat. Le grain des autres matières est un bruit sur une grille : à cette taille il dessinerait un
// quadrillage sur les plats. Celui-ci est fait de bosses rondes semées au hasard, qui se recouvrent.
//
// Les teintes sont réglées sur le RENDU comparé à ses photos, pas sur les photos seules : prises telles
// quelles, elles sortent trop sombres sous l'éclairage de la scène (comme pour la pile du robinet).

import * as THREE from "three";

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

// Rend les matières à ajouter à celles de la nourrice.
export function matieresDuRegulateur() {
  // Un carreau de texture fait 16 mm (formes.js) : 256 pixels, donc 16 pixels au millimètre. Des bosses
  // de 4 pixels de rayon font des grains d'un demi-millimètre.
  var grain = bosses(2600, 4.2, 53);
  return {
    // Le nickel de fonderie : un métal brillant sous une peau grenue. Le relief casse les reflets en
    // éclats de près ; de loin la texture se fond et il reste un satiné, que la rugosité porte.
    nickelGrenu: new THREE.MeshPhysicalMaterial({ color: 0xbfbcb4, roughness: 0.42, metalness: 1, bumpMap: grain, bumpScale: 0.3, envMapIntensity: 4 }),
    // Le laiton nu des bouches, des faces de bout et du bouchon moleté : tourné, donc mat et uni. Le
    // laiton de la nourrice porte un grain dans sa rugosité, qui mouchetait ces faces vues de près.
    laitonNu: new THREE.MeshPhysicalMaterial({ color: 0xd0ac5e, roughness: 0.46, metalness: 1, envMapIntensity: 5 }),
    // Le capuchon de réglage : un plastique bleu-gris, satiné.
    capuchon: new THREE.MeshPhysicalMaterial({ color: 0x6f9aa8, roughness: 0.5, metalness: 0, ior: 1.5, envMapIntensity: 1.3 })
  };
}
