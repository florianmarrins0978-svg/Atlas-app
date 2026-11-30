// LA NOURRICE EN 3D, PRÊTE À POSER : la scène, les pièces, la composition et le toucher, en un seul appel.
//
// Trois endroits la montrent, et c'est la même : la planche (appli/arrosage-nourrice-3d.html), la page
// des outils du site (appli/vente/outils.html) et l'écran du plan dans l'appli
// (src/app/paysage/arrosage/Nourrice3D.tsx). Le geste du toucher et le choix de la finesse vivaient dans
// la planche ; recopiés deux fois, ils auraient divergé (CLAUDE.md §3).
//
//   var v = ouvrirNourrice(toile, { ficheNourrice: CAT.ficheNourrice, hdri: "…/studio.exr" });
//   v.montrer(3, 1);          // 3 voies dont 1 en goutte-à-goutte
//   v.montrer(4, 0, { voies: 3, goutte: 2 });   // au-delà de six voies : la seconde nourrice, à côté
//   v.montrer(3, 1, null, { mamelon: 2 });        // deux mamelons supprimés de la liste : grisés
//   v.eclater(true);          // ou un toucher sur la nourrice
//   v.regarder("dessus");     // "biais", "dessus", "face"
//   v.choisir("mamelon");     // ses pièces gardent leur couleur, les autres se voilent ; null rend tout
//   v.surEtat(function (e) { e.eclatee, e.vue });
//   v.detruire();
//
// Lève une erreur si WebGL 2 manque : à l'appelant de dire la phrase, ou de montrer autre chose.

import { creerScene } from "./scene.js";
import { creerMatieres } from "./matieres.js";
import { creerPieces } from "./pieces/index.js";
import { composer } from "./composition.js";
import { aCote } from "./deux-nourrices.js";
import { griserLesPoses } from "./grisees.js";
import { ordreDe, seule, unParModele } from "./numeros.js";
import { brancherToucher } from "./toucher.js";

// LES PIÈCES, À DEUX FINESSES. La fine sert tant que la nourrice reste sous le plafond de triangles ;
// au-delà (quatre voies et plus, à peu près), chaque pièce est plus petite à l'écran et se construit plus
// légère. Le second jeu ne se fabrique que le jour où une grande nourrice est demandée.
var PLAFOND = 400000, LEGER = 0.6;

function triangles(compo, defs) {
  return compo.pieces.reduce(function (somme, p) { return somme + defs[p.cle].couches.reduce(function (s, c) { return s + c.geometrie.index.count / 3; }, 0); }, 0);
}

export function ouvrirNourrice(toile, o) {
  var essai = document.createElement("canvas").getContext("webgl2");
  if (!essai) throw new Error("WebGL 2 absent");
  var matieres = creerMatieres(), S = creerScene(toile, { matieres: matieres, hdri: o.hdri });
  var jeux = {}, etat = { voies: 0, goutte: 0, eclatee: false, vue: "biais", compo: null, tout: null, seules: [], ordre: [], laquelle: 0, choisie: null }, ecoutes = [];
  function pieces(k) { return jeux[k] || (jeux[k] = creerPieces(k)); }
  function dire() { ecoutes.forEach(function (f) { f({ eclatee: etat.eclatee, vue: etat.vue, deux: etat.seules.length > 1, laquelle: etat.laquelle }); }); }

  // Tourner la vue à la main défait le point de vue choisi.
  S.surVue(function (vue) { etat.vue = vue; dire(); });

  // La fiche change : les pièces se reposent, montées ou éclatées comme elles l'étaient, et le cadre suit.
  // `seconde` ({ voies, goutte, dessous }) : la seconde nourrice, au-delà de six voies, la même composition
  // posée à côté de la première (deux-nourrices.js, `aCote`).
  function composerUne(voies, goutte) {
    var fiche = o.ficheNourrice(voies, goutte);
    if (!fiche) throw new Error("Aucune fiche de nourrice pour " + voies + " voies");
    return { fiche: fiche, compo: composer(fiche, voies, goutte, pieces(1)) };
  }
  // `retirees` : combien de poses de chaque modèle sont supprimées de la liste (grisees.js) ; elles restent
  // dessinées, grisées, les premières de leur modèle sur les deux nourrices.
  //
  // DEUX NOURRICES, UNE À LA FOIS UNE FOIS ÉCLATÉES — son choix du 29 novembre 2026 (« c'est une à la
  // fois ») : montées, elles restent côte à côte (son choix du 23) ; éclatées, une seule se pose, à la
  // taille d'une seule (`nourrice(k)` dit laquelle). À douze voies, côte à côte et éclatées, leurs pièces
  // devenaient minuscules et leurs numéros s'entassaient.
  function montrer(voies, goutte, seconde, retirees) {
    var une = composerUne(voies, goutte), fiche = une.fiche, c1 = une.compo;
    var c2 = seconde ? composerUne(seconde.voies, seconde.goutte).compo : null;
    etat.tout = griserLesPoses(c2 ? aCote(c1, c2, seconde.dessous) : c1, retirees);
    etat.seules = c2 ? [seule(etat.tout, c1, 0), seule(etat.tout, c2, c1.pieces.length)] : [etat.tout];
    etat.voies1 = voies; etat.ordre = ordreDe(etat.tout);
    if (etat.laquelle >= etat.seules.length) etat.laquelle = 0;
    etat.voies = voies + (seconde ? seconde.voies : 0); etat.goutte = goutte + (seconde ? seconde.goutte : 0);
    poser();
    return fiche;
  }
  function poser() {
    var compo = etat.seules.length > 1 && etat.eclatee ? etat.seules[etat.laquelle] : etat.tout;
    etat.compo = compo;
    S.poser(compo, triangles(compo, pieces(1)) > PLAFOND ? pieces(LEGER) : pieces(1));
    if (etat.vue) S.regarder(etat.vue, false); else S.recadrer();
  }
  function contient(compo, cle) { return compo.pieces.some(function (p) { return p.cle === cle; }); }
  // L'éclaté : l'état se dit tout de suite, le mouvement suit. À deux nourrices, la composition change
  // d'abord (une seule, ou les deux) ; la pièce qu'il demande à voir choisit la nourrice qui la porte.
  function eclater(oui) {
    if (oui === etat.eclatee) return;
    etat.eclatee = oui;
    if (etat.seules.length > 1) {
      if (oui && etat.choisie && !contient(etat.seules[etat.laquelle], etat.choisie)) etat.laquelle = 1 - etat.laquelle;
      poser();
    }
    dire(); S.eclater(oui ? 1 : 0);
  }
  function nourrice(k) {
    if (k === etat.laquelle || k >= etat.seules.length) return;
    etat.laquelle = k;
    if (etat.eclatee) { poser(); S.choisir(etat.choisie); }
    dire();
  }
  function choisir(cle) {
    etat.choisie = cle || null;
    if (etat.choisie && etat.eclatee && etat.seules.length > 1 && !contient(etat.seules[etat.laquelle], etat.choisie)) { etat.laquelle = 1 - etat.laquelle; poser(); dire(); }
    S.choisir(etat.choisie);
  }
  function regarder(vue) { etat.vue = vue; dire(); S.regarder(vue, true); }

  // LE TOUCHER : sur la nourrice, il l'éclate ou la remonte (nourrice-3d/toucher.js, commun avec la pile du robinet).
  var debrancher = brancherToucher(toile, S, function () { eclater(!etat.eclatee); });

  function detruire() {
    debrancher();
    S.detruire();
    Object.keys(jeux).forEach(function (k) {
      Object.keys(jeux[k]).forEach(function (cle) { jeux[k][cle].couches.forEach(function (c) { c.geometrie.dispose(); }); });
    });
    Object.keys(matieres).forEach(function (cle) { matieres[cle].dispose(); });
    jeux = {}; ecoutes = [];
  }

  return {
    scene: S, montrer: montrer, eclater: eclater, regarder: regarder, detruire: detruire, choisir: choisir, nourrice: nourrice,
    surEtat: function (f) { ecoutes.push(f); },
    // LES NUMÉROS : celui de la légende (l'ordre de la composition des deux nourrices, celui du dessin
    // d'avant, src/lib/arrosage/nourrice-eclatee.ts), un par modèle, sur sa première pose (numeros.js, son
    // « B un par pièces » du 29 novembre 2026). Chaque entrée dit où la pièce est à l'écran.
    numeros: function () {
      var compo = etat.compo;
      return unParModele(S.ecran(), etat.ordre, function (i) { return compo && compo.pieces[i] && compo.pieces[i].grisee; });
    },
    // LES COLONNES : l'arrivée, puis une par voie, le goutte-à-goutte en dernier, chacune avec les indices
    // de ses pièces du haut vers le bas. Les mots du bas (« Arrivée d'eau », R1, R2…) s'y accrochent.
    // `voie` : son rang parmi toutes les voies, pour que la seconde nourrice, seule, garde ses R5, R6…
    colonnes: function () {
      if (!etat.compo) return [];
      var k = 0, decalage = etat.compo === etat.seules[1] ? etat.voies1 : 0;
      return etat.compo.colonnes.map(function (c) { return { arrivee: c.arrivee, goutte: c.goutte, pieces: c.pieces.slice(), voie: c.arrivee ? null : decalage + k++ }; });
    },
    etat: function () { return { voies: etat.voies, goutte: etat.goutte, eclatee: etat.eclatee, vue: etat.vue, deux: etat.seules.length > 1, laquelle: etat.laquelle }; },
    erreurs: function () { return etat.compo ? etat.compo.erreurs : []; }
  };
}
