// LE RÉDUCTEUR DE PRESSION PN15 3/4" EN LAITON NICKELÉ, celui qu'il pose (le nom est le sien, du
// 30 novembre 2026 ; au catalogue sa clé reste regulateur-ff34). Relevé sur ses quatre photos du
// 29 novembre 2026 (appli/arrosage-photos/regulateur-ff34-profil-fleche.png, -profil-marquages.png,
// -bouche.png, -debout.png). Il remplace le régulateur noir, qui venait d'une photo de site marchand
// posée « en attendant ses photos ».
//
// Pièce de colonne, sur l'axe Z local : la bouche d'entrée en z = 0 (côté rangée), celle de sortie en
// z = L (côté tuyau). La cloche et son capuchon bleu montent vers +Y, le haut du regard : c'est là que
// se règle la pression, et couchée sur le côté elle toucherait la voie voisine (47 mm d'un côté de
// l'axe, 59 de l'autre, pour 100 mm entre deux voies).
//
// LE SENS DE L'EAU se lit sur la pièce : la flèche moulée pointe de l'entrée vers la sortie. Cloche en
// haut et flèche vers la droite, on regarde la face qui porte « MADE IN ITALY » : c'est la face -X.
//
// L'ÉTALON est le corps à huit pans, pris à 32 mm sur plats (la cote courante d'un bout femelle 3/4" en
// laiton, ESTIMÉE : aucune photo ne porte de règle). La photo prise dans l'axe la recoupe : la bouche y
// fait 0,80 fois le corps, et le sommet du filetage 3/4" (26,44 mm) 0,83 fois 32. Les deux photos de
// profil donnent alors, à 3 % près l'une de l'autre (7,19 et 6,41 pixels par millimètre) :
//
//   le corps          62 mm de long (61,3 et 63,2), huit pans
//   le fût du corps   31,6 mm, qui traverse les pans et ressort en dôme sur leurs faces en biais
//   la cloche         une collerette de 32,6 mm, un six pans de 21, un col de 19 mm
//   le capuchon       19,6 mm, 10 mm de haut, cannelé ; son dessus à 47,4 mm de l'axe
//   l'anneau du bas   37,7 mm, 11,1 mm de haut ; puis un six pans de 21,6 et un fût de 22,2 mm
//   le bouchon moleté 22,5 mm, en laiton nu ; son dessous à 59 mm de l'axe
//
// CE QUI N'EST SUR AUCUNE PHOTO : le dessous du bouchon moleté, et la profondeur des bouches. Le dedans
// se voit sur les deux photos prises dans l'axe : le fond conique du perçage, et la lumière en demi-lune
// qui mène au clapet, dessinée ici sans le clapet.
//
// SES MARQUAGES. La flèche, « MADE IN ITALY », « 3/4 » et « PN15 » sont moulés sur la pièce et dessinés
// ici, en relief. Le poinçon du fabricant ne l'est pas (aucun logo dans cette scène).

var QUART = Math.PI / 2, TOUR = Math.PI * 2, PAN = Math.PI / 4;
function doux(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }

// UNE BOUCHE TARAUDÉE 3/4", en laiton nu : le filet est taillé après le nickelage, comme la face du bout.
// `face` est la cote de la bouche, `sens` vaut 1 pour celle du haut (la pièce est du côté des z
// croissants) et -1 pour celle du bas. Le dedans se parcourt la matière à gauche, donc en descendant.
// C'est la bouche de nourrice-3d/pieces/vanne-regulateur.js : tant que cette pièce vit hors du jeu que
// sert l'appli, elle ne peut pas la lui emprunter. Le jour où elle y entre, il n'en reste qu'une.
function bouche(F, lot, face, sens, rFace, prise, suite) {
  var fond = F.rayonDuFond({ gaz: "3/4" }) + 0.15, a = face + sens * 1.2, b = face + sens * prise;
  var dedans = [[rFace, face], [fond, a]], fin = [[fond, b]].concat(suite);
  lot.ajouter("laitonNu", F.tourne(sens > 0 ? dedans.slice().reverse() : dedans, { segments: 32 }));
  lot.ajouter("laitonNu", F.taraudage({ gaz: "3/4", z0: Math.min(a, b), z1: Math.max(a, b), segments: 24 }));
  lot.ajouter("laitonNu", F.tourne(sens > 0 ? fin.slice().reverse() : fin, { segments: 28 }));
}

// UNE GÉOMÉTRIE DEPUIS SES SOMMETS : positions, normales (ou rien : elles se calculent), faces.
function maille(F, pos, nor, index) {
  var g = new F.THREE.BufferGeometry();
  g.setAttribute("position", new F.THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute("normal", new F.THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(index);
  return g;
}

// LE CONTOUR D'UN HUIT PANS, un plat regardant +X, dans le sens direct : chaque plat découpé en `parPlat`
// morceaux (le cône du chanfrein le coupe en arc, il faut des points pour le suivre), puis le congé qui
// mène au plat suivant. Chaque point porte sa normale : celle du plat sur le plat, celle du rayon sur le
// congé, les deux égales là où ils se rejoignent, si bien que l'arête prend la lumière sans se casser.
function huitPans(demi, conge, parPlat, parConge) {
  var pts = [], long = (demi - conge) * Math.tan(PAN / 2);
  for (var k = 0; k < 8; k++) {
    var th = k * PAN, c = Math.cos(th), s = Math.sin(th);
    for (var i = 0; i <= parPlat; i++) { var t = long * (2 * i / parPlat - 1); pts.push({ x: demi * c - t * s, y: demi * s + t * c, nx: c, ny: s }); }
    var cx = (demi - conge) * c - long * s, cy = (demi - conge) * s + long * c;
    for (var j = 1; j < parConge; j++) { var an = th + PAN * j / parConge; pts.push({ x: cx + conge * Math.cos(an), y: cy + conge * Math.sin(an), nx: Math.cos(an), ny: Math.sin(an) }); }
  }
  return pts;
}

// LE CORPS À HUIT PANS, de z = 0 à z = long. Ses flancs sont nickelés. Ses deux bouts sont tournés après
// le nickelage : un chanfrein qui part du rayon `depart` sur la face et coupe les plats en arcs, comme
// sur ses photos, où il se voit en laiton nu tout autour de la bouche. `pente` est ce que le chanfrein
// prend sur le flanc pour un millimètre pris sur la face : de profil, sa photo n'en montre qu'un filet.
function corps(F, lot, demi, long, conge, depart, pente) {
  var pts = huitPans(demi, conge, 6, 4), n = pts.length, flancs = { pos: [], nor: [], index: [] }, cones = { pos: [], nor: [], index: [] };
  var k = Math.hypot(pente, 1), nr = pente / k, nz = 1 / k;
  pts.forEach(function (p, i) {
    var r = Math.hypot(p.x, p.y), h = (r - depart) * pente, c = p.x / r, s = p.y / r, j = (i + 1) % n;
    // Le flanc, entre les deux hauteurs où le chanfrein le quitte.
    flancs.pos.push(p.x, p.y, h, p.x, p.y, long - h); flancs.nor.push(p.nx, p.ny, 0, p.nx, p.ny, 0);
    flancs.index.push(2 * i, 2 * j, 2 * i + 1, 2 * j, 2 * j + 1, 2 * i + 1);
    // Les deux cônes : du cercle de la face jusqu'au flanc.
    cones.pos.push(depart * c, depart * s, 0, p.x, p.y, h, depart * c, depart * s, long, p.x, p.y, long - h);
    cones.nor.push(c * nr, s * nr, -nz, c * nr, s * nr, -nz, c * nr, s * nr, nz, c * nr, s * nr, nz);
    cones.index.push(4 * i, 4 * j, 4 * i + 1, 4 * j, 4 * j + 1, 4 * i + 1, 4 * i + 3, 4 * j + 3, 4 * i + 2, 4 * j + 3, 4 * j + 2, 4 * i + 2);
  });
  lot.ajouter("nickelGrenu", F.uvCube(maille(F, flancs.pos, flancs.nor, flancs.index)));
  lot.ajouter("laitonNu", F.uvCube(maille(F, cones.pos, cones.nor, cones.index)));
}

// UNE SURFACE AUTOUR DE L'AXE Z dont le rayon dépend de l'angle et de la cote : les cannelures du
// capuchon, le moletage du bouchon. `rayon(th, z)` la décrit ; `tours` est le nombre de points par tour.
function modulee(F, rayon, tours, cotes) {
  var pos = [], nor = [], index = [], e = 1e-3;
  cotes.forEach(function (z, k) {
    for (var j = 0; j <= tours; j++) {
      var th = TOUR * j / tours, r = rayon(th, z), c = Math.cos(th), s = Math.sin(th);
      // La normale d'une surface r = f(th, z) : le rayon, moins la pente le long de l'axe et autour.
      var fz = (rayon(th, z + e) - rayon(th, z - e)) / (2 * e), ft = (rayon(th + e, z) - rayon(th - e, z)) / (2 * e) / r;
      var nx = c + ft * s, ny = s - ft * c, nz = -fz, l = Math.hypot(nx, ny, nz);
      pos.push(r * c, r * s, z); nor.push(nx / l, ny / l, nz / l);
      if (k && j < tours) { var A = (k - 1) * (tours + 1) + j, B = A + tours + 1; index.push(A, A + 1, B, B, A + 1, B + 1); }
    }
  });
  return F.uvCube(maille(F, pos, nor, index));
}

// LES MARQUAGES MOULÉS. Une lettre est faite de traits ; un trait est un jonc en relief, plus étroit en
// haut qu'au pied, comme une lettre de fonderie. Les traits s'écrivent dans une case d'une unité de
// haut ; `avance` est la largeur de la lettre.
var LETTRES = {
  "M": { avance: 1, traits: [[[0, 0], [0, 1], [0.5, 0.3], [1, 1], [1, 0]]] },
  "A": { avance: 0.9, traits: [[[0, 0], [0.45, 1], [0.9, 0]], [[0.18, 0.36], [0.72, 0.36]]] },
  "D": { avance: 0.8, traits: [[[0, 0], [0, 1], [0.45, 1], [0.8, 0.72], [0.8, 0.28], [0.45, 0], [0, 0]]] },
  "E": { avance: 0.7, traits: [[[0.7, 0], [0, 0], [0, 1], [0.7, 1]], [[0, 0.52], [0.55, 0.52]]] },
  "I": { avance: 0.4, traits: [[[0.2, 0], [0.2, 1]], [[0, 0], [0.4, 0]], [[0, 1], [0.4, 1]]] },
  "N": { avance: 0.8, traits: [[[0, 0], [0, 1], [0.8, 0], [0.8, 1]]] },
  "T": { avance: 0.8, traits: [[[0, 1], [0.8, 1]], [[0.4, 1], [0.4, 0]]] },
  "L": { avance: 0.65, traits: [[[0, 1], [0, 0], [0.65, 0]]] },
  "Y": { avance: 0.8, traits: [[[0, 1], [0.4, 0.5], [0.8, 1]], [[0.4, 0.5], [0.4, 0]]] },
  "P": { avance: 0.75, traits: [[[0, 0], [0, 1], [0.5, 1], [0.75, 0.86], [0.75, 0.6], [0.5, 0.46], [0, 0.46]]] },
  "1": { avance: 0.45, traits: [[[0, 0.72], [0.3, 1], [0.3, 0]]] },
  "5": { avance: 0.75, traits: [[[0.7, 1], [0.08, 1], [0.03, 0.56], [0.45, 0.62], [0.72, 0.46], [0.72, 0.2], [0.48, 0], [0.2, 0], [0, 0.12]]] },
  "3": { avance: 0.75, traits: [[[0.02, 0.88], [0.22, 1], [0.5, 1], [0.7, 0.86], [0.7, 0.66], [0.48, 0.53], [0.26, 0.53]], [[0.48, 0.53], [0.72, 0.4], [0.72, 0.16], [0.5, 0], [0.22, 0], [0, 0.13]]] },
  "4": { avance: 0.8, traits: [[[0.58, 0], [0.58, 1], [0, 0.3], [0.8, 0.3]]] },
  "/": { avance: 0.6, traits: [[[0, -0.12], [0.6, 1.12]]] },
  // La flèche du sens de l'eau : sa tige et les deux traits de sa pointe.
  ">": { avance: 3, traits: [[[0, 0.5], [3, 0.5]], [[2.05, 1], [3, 0.5], [2.05, 0]]] }
};

// Les traits d'un mot, en millimètres, centrés sur l'origine : une suite de points par trait. `haut` est
// la hauteur d'une lettre, `pas` ce qu'on laisse entre deux lettres. Un trait droit plus long que
// `morceau` reçoit des points en chemin : enroulé sur le fût, il s'enfoncerait dans le métal en son milieu.
function mot(texte, haut, pas, morceau) {
  var x = 0, traits = [];
  texte.split("").forEach(function (lettre) {
    var d = LETTRES[lettre];
    d.traits.forEach(function (trait) {
      var points = [[x + trait[0][0] * haut, trait[0][1] * haut]];
      for (var i = 0; i + 1 < trait.length; i++) {
        var a = trait[i], b = trait[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * haut / morceau));
        for (var k = 1; k <= n; k++) points.push([x + (a[0] + (b[0] - a[0]) * k / n) * haut, (a[1] + (b[1] - a[1]) * k / n) * haut]);
      }
      traits.push(points);
    });
    x += d.avance * haut + pas;
  });
  var large = x - pas;
  return traits.map(function (t) { return t.map(function (p) { return [p[0] - large / 2, p[1] - haut / 2]; }); });
}

// Un marquage : chaque trait devient un jonc continu, posé par `poser(u, v, w)` (u court le long du mot,
// v monte, w sort du métal). Sa section : le pied, large de `large` et noyé de 0,3 mm pour qu'aucun jour
// ne passe dessous sur une surface ronde, puis la tête, plus étroite. Aux angles le jonc tourne d'un
// seul tenant (un onglet, borné à deux fois sa demi-largeur) ; ses deux bouts dépassent d'une demi-largeur.
function marquage(F, traits, large, relief, poser) {
  var pos = [], index = [], niveaux = [[large / 2, -0.3], [large * 0.3, relief]];
  traits.forEach(function (t) {
    var n = t.length, d = pos.length / 3;
    for (var i = 0; i < n; i++) {
      var a = t[Math.max(0, i - 1)], b = t[i], c = t[Math.min(n - 1, i + 1)];
      var x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = c[0] - b[0], y2 = c[1] - b[1];
      if (i === 0) { x1 = x2; y1 = y2; } if (i === n - 1) { x2 = x1; y2 = y1; }
      var l1 = Math.hypot(x1, y1), l2 = Math.hypot(x2, y2); x1 /= l1; y1 /= l1; x2 /= l2; y2 /= l2;
      // L'onglet : la bissectrice des deux normales, allongée pour garder la largeur du jonc.
      var mx = -y1 - y2, my = x1 + x2, lm = Math.hypot(mx, my); mx /= lm; my /= lm;
      var onglet = 1 / Math.max(0.5, -mx * y1 + my * x1), bout = i === 0 ? -1 : i === n - 1 ? 1 : 0;
      niveaux.forEach(function (niveau) {
        [1, -1].forEach(function (cote) {
          var p = poser(b[0] + mx * onglet * niveau[0] * cote + x1 * bout * niveau[0], b[1] + my * onglet * niveau[0] * cote + y1 * bout * niveau[0], niveau[1]);
          pos.push(p[0], p[1], p[2]);
        });
      });
      // Quatre sommets par point : le pied à gauche (0) et à droite (1), la tête à gauche (2) et à droite (3).
      if (i) { var A = d + 4 * (i - 1), B = d + 4 * i; index.push(A, A + 2, B, B, A + 2, B + 2, A + 3, B + 3, A + 2, A + 2, B + 3, B + 2, A + 1, B + 1, A + 3, B + 1, B + 3, A + 3); }
    }
    var e = d + 4 * (n - 1);
    index.push(d, d + 1, d + 3, d, d + 3, d + 2, e + 1, e, e + 2, e + 1, e + 2, e + 3);
  });
  // Une lettre de fonderie est ronde : la tête et les flancs d'un jonc partagent leurs normales.
  return F.uvCube(F.toCreasedNormals(maille(F, pos, null, index), 1.5));
}

export default {
  "regulateur-ff34": function (F) {
    var lot = new F.Lot(), L = 62, PRISE = 14, DEMI = 16, FUT = 15.8, ZC = L / 2, FOND = 19.5;
    function debout(g, tourne) { if (tourne) g.rotateZ(tourne); return F.placer(g, { rx: -QUART, z: ZC }); }

    // LE CORPS : huit pans de 32 mm sur plats, des arêtes cassées d'un millimètre (une pièce de
    // fonderie), et ses deux bouts chanfreinés à partir de 30,8 mm.
    corps(F, lot, DEMI, L, 1, 15.4, 0.5);
    // Ses deux faces de bout, en laiton nu : de l'entrée du taraudage au chanfrein.
    lot.ajouter("laitonNu", F.tourne([[14, 0], [15.4, 0]], { segments: 48 }));
    lot.ajouter("laitonNu", F.tourne([[15.4, L], [14, L]], { segments: 48 }));
    // Les bouches : le taraudage, puis le perçage de 22,4 mm.
    bouche(F, lot, 0, 1, 14, PRISE, [[11.2, PRISE + 1.2, { a: 0.3 }], [11.2, FOND]]);
    bouche(F, lot, L, -1, 14, PRISE, [[11.2, L - PRISE - 1.2, { a: 0.3 }], [11.2, L - FOND]]);
    // LE DEDANS, tel que ses deux photos prises dans l'axe le montrent : une moitié du perçage finit sur
    // son fond conique, l'autre s'ouvre en demi-lune sur la chambre du clapet, où passe la tige. La
    // demi-lune est en bas côté entrée et en haut côté sortie (ses photos montrent l'une et l'autre, sans
    // dire laquelle est l'entrée). La chambre est dessinée sombre et sans le clapet : la cloison qui
    // sépare les deux moitiés, la tige, et rien d'autre.
    lot.ajouter("laitonNu", F.tourne([[0, FOND + 6.1], [11.2, FOND]], { arc: [0, Math.PI], segments: 16 }));
    lot.ajouter("laitonNu", F.tourne([[11.2, L - FOND], [0, L - FOND - 6.1]], { arc: [Math.PI, TOUR], segments: 16 }));
    lot.ajouter("creux", F.tourne([[0, 38], [11.2, 38], [11.2, FOND]], { arc: [Math.PI, TOUR], segments: 16 }));
    lot.ajouter("creux", F.tourne([[11.2, L - FOND], [11.2, L - 38], [0, L - 38]], { arc: [0, Math.PI], segments: 16 }));
    lot.ajouter("laitonNu", F.boite(22.4, 1.6, L - 2 * FOND, 0.2), { z: ZC });
    lot.ajouter("laitonNu", debout(F.cylindre(2.2, -11.2, 11.2, { segments: 16, c: 0 })));

    // LE FÛT DU CORPS traverse les pans : il ressort en dôme sur leurs faces en biais, de part et d'autre
    // des plats marqués. Entier, il couperait aussi les deux bouches (son flanc passe à 15 mm de chaque
    // face, là où le perçage fait encore 22,4 mm) : sous 11,25 mm de l'axe il n'en reste que les deux
    // pans de 89 degrés qui regardent les faces marquées, les seuls qu'on voie dehors.
    var OUVERT = 44.5 * Math.PI / 180;
    [1, -1].forEach(function (cote) {
      [0, Math.PI].forEach(function (face) {
        var bas = cote > 0 ? 5 : -11.25, haut = cote > 0 ? 11.25 : -5;
        lot.ajouter("nickelGrenu", debout(F.tourne([[FUT, bas], [FUT, haut]], { arc: [face - OUVERT, face + OUVERT], segments: 14 })));
      });
    });
    // LE HAUT, du fût au col : la gorge du joint, la collerette de la cloche et son dessus en pente
    // douce. Le col file sous le capuchon.
    lot.ajouter("nickelGrenu", debout(F.tourne([[FUT, 11.25], [FUT, 20.3, { a: 0.3 }], [15.3, 20.5], [15.3, 20.8], [16.3, 20.8, { a: 0.3 }], [16.3, 22.4, { a: 0.7 }],
      [11.4, 24.1, { a: 0.5 }], [9.5, 24.3], [9.5, 45.6]], { segments: 56 })));
    // Le six pans de la cloche, 21 mm sur plats, un plat vers chaque face marquée ; tourné, ses deux
    // bouts chanfreinés coupent les plats en arcs.
    lot.ajouter("nickelGrenu", debout(F.hexagone({ surPlats: 21, z0: 24, z1: 29.9, depart: 0.935 }), Math.PI / 6));

    // LE CAPUCHON BLEU : 56 cannelures (une trentaine comptée sur la moitié qu'on voit), qui meurent un
    // millimètre sous son bord ; le bord arrondi, le dessus à peine bombé.
    var CANNELURES = 56, RC = 9.8;
    function capuchon(th, z) { return RC - 0.32 * (0.5 - 0.5 * Math.cos(CANNELURES * th)) * (1 - doux((z - 45) / 1.1)); }
    lot.ajouter("capuchon", debout(modulee(F, capuchon, CANNELURES * 4, [37.4, 41.2, 45, 45.4, 45.8, 46.1])));
    lot.ajouter("capuchon", debout(F.tourne([[9.48, 37.4], [RC - 0.16, 37.4]], { segments: 56 })));
    lot.ajouter("capuchon", debout(F.tourne([[RC, 46.1], [RC, 47.3, { a: 1.1, fin: 0.25 }], [5, 47.42], [0, 47.45]], { segments: 56 })));

    // LE BAS, du bouchon moleté au fût du corps : le fût de 22,2 mm (il rentre sous son six pans),
    // l'anneau de 37,7 mm aux arêtes rondes, la gorge du joint.
    lot.ajouter("nickelGrenu", debout(F.tourne([[10.9, -55.3], [11.1, -55.05], [11.1, -41.6, { a: 0.6 }], [10.2, -40.9], [10.2, -30.4], [18.85, -30.4, { a: 1.7, fin: 0.25 }],
      [18.85, -19.3, { a: 1.7, fin: 0.25 }], [15.4, -19.3], [15.4, -18.9], [FUT, -18.6, { a: 0.3 }], [FUT, -11.25]], { segments: 56 })));
    // Son six pans de 21,6 mm : ses plats affleurent le fût, ses angles en dépassent et se fondent dans
    // le fût par un cône, sur 2 mm.
    lot.ajouter("nickelGrenu", debout(F.hexagone({ surPlats: 21.6, z0: -40.9, z1: -30.2, depart: 1.028, angle: 55 }), Math.PI / 6));

    // LE BOUCHON MOLETÉ, en laiton nu : 72 dents droites. Son dessous n'est sur aucune photo : plat.
    function molete(th) { var p = 72 * th / TOUR; p -= Math.floor(p); return 11.28 - 0.3 * Math.abs(2 * p - 1); }
    lot.ajouter("laitonNu", debout(modulee(F, molete, 72 * 2, [-58.75, -55.55])));
    lot.ajouter("laitonNu", debout(F.tourne([[0, -59], [10.6, -59, { c: 0.15 }], [10.98, -58.75]], { segments: 48 })));
    lot.ajouter("laitonNu", debout(F.tourne([[10.98, -55.55], [10.75, -55.3]], { segments: 48 })));

    // SES MARQUAGES, en relief d'un demi-millimètre. Sur la face -X (on la regarde la cloche en haut, l'eau allant
    // vers la droite) : la flèche sur le dôme du fût, « MADE IN ITALY » sur le plat. Sur la face +X :
    // « 3/4 » sur le plat, « PN15 » sur le dôme du bas.
    function platGauche(u, v, w) { return [-DEMI - w, v, ZC + u]; }
    function platDroit(u, v, w) { return [DEMI + w, v, ZC - u]; }
    function futGauche(y) { return function (u, v, w) { var a = u / FUT; return [-(FUT + w) * Math.cos(a), y + v, ZC + (FUT + w) * Math.sin(a)]; }; }
    function futDroit(y) { return function (u, v, w) { var a = u / FUT; return [(FUT + w) * Math.cos(a), y + v, ZC - (FUT + w) * Math.sin(a)]; }; }
    lot.ajouter("nickelGrenu", marquage(F, mot(">", 3, 0, 1.2), 0.75, 0.5, futGauche(13.9)));
    [["MADE", 4.2], ["IN", 0], ["ITALY", -4.2]].forEach(function (ligne) {
      lot.ajouter("nickelGrenu", marquage(F, mot(ligne[0], 2.6, 0.8, 9), 0.66, 0.5, function (u, v, w) { return platGauche(u, v + ligne[1], w); }));
    });
    lot.ajouter("nickelGrenu", marquage(F, mot("3/4", 4, 0.6, 9), 0.78, 0.5, function (u, v, w) { return platDroit(u, v + 0.8, w); }));
    lot.ajouter("nickelGrenu", marquage(F, mot("PN15", 3.3, 0.85, 1.2), 0.72, 0.5, futDroit(-12.6)));

    return { couches: lot.couches(), haut: { z: 0, genre: "femelle", gaz: "3/4", prise: PRISE }, bas: { z: L, genre: "femelle", gaz: "3/4", prise: PRISE } };
  }
};
