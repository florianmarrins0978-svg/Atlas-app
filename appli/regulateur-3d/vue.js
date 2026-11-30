// LA NOURRICE EN 3D AVEC LE RÉGULATEUR NICKELÉ, pour sa planche (appli/arrosage-nourrice-3d-reducteur.html).
//
// La scène, les autres pièces, la composition et le toucher sont ceux de la nourrice (nourrice-3d/),
// sans une ligne changée : ce module ne fait que poser SA pièce à la place du régulateur noir, et lui
// donner ses matières. Il n'est pas la vue de la nourrice (nourrice-3d/vue.js) retouchée, exprès :
// l'écran du plan et la page des outils servent celle-là, et une planche ne doit rien changer à ce
// qu'ils montrent tant qu'il n'a pas dit oui (CLAUDE.md §3 bis). Le jour où il le dit, la pièce entre
// dans nourrice-3d/pieces/, ses matières dans nourrice-3d/matieres.js, et ce fichier disparaît.
//
//   var v = ouvrirAvecRegulateur(toile, { ficheNourrice: CAT.ficheNourrice, hdri: "…/studio.exr" });
//   v.montrer(3, 1);        // la nourrice : 3 voies dont 1 en goutte-à-goutte
//   v.montrerSeule();       // la pièce seule
//   v.prendre("noir");      // l'ancien régulateur, pour comparer ; "nickel" rend le sien
//   v.eclater(true); v.regarder("dessus"); v.surEtat(f); v.detruire();

import { creerScene } from "../nourrice-3d/scene.js";
import { creerMatieres } from "../nourrice-3d/matieres.js";
import { creerPieces } from "../nourrice-3d/pieces/index.js";
import { composer } from "../nourrice-3d/composition.js";
import { brancherToucher } from "../nourrice-3d/toucher.js";
import * as F from "../nourrice-3d/formes.js";
import famille from "./piece.js";
import { matieresDuRegulateur } from "./matieres.js";

var CLE = "regulateur-ff34";
// Les mêmes seuils que la vue de la nourrice : au-delà, les pièces se construisent plus légères.
var PLAFOND = 400000, LEGER = 0.6;

function triangles(compo, defs) {
  return compo.pieces.reduce(function (somme, p) { return somme + defs[p.cle].couches.reduce(function (s, c) { return s + c.geometrie.index.count / 3; }, 0); }, 0);
}

export function ouvrirAvecRegulateur(toile, o) {
  var essai = document.createElement("canvas").getContext("webgl2");
  if (!essai) throw new Error("WebGL 2 absent");
  var matieres = Object.assign(creerMatieres(), matieresDuRegulateur()), S = creerScene(toile, { matieres: matieres, hdri: o.hdri });
  var jeux = {}, etat = { voies: 0, goutte: 0, seule: false, lequel: "nickel", eclatee: false, vue: "biais", compo: null }, ecoutes = [];
  // Un jeu de pièces par finesse : celui de la nourrice, où le régulateur se lit dans `lequel`.
  function pieces(k) {
    if (jeux[k]) return jeux[k];
    var base = creerPieces(k);
    F.finesse(k); var nickel = famille[CLE](F); F.finesse(1);
    nickel.cle = CLE;
    return (jeux[k] = { base: base, noir: base[CLE], nickel: nickel });
  }
  function definitions(k) { var j = pieces(k); j.base[CLE] = j[etat.lequel]; return j.base; }
  function dire() { ecoutes.forEach(function (f) { f({ eclatee: etat.eclatee, vue: etat.vue }); }); }
  S.surVue(function (vue) { etat.vue = vue; dire(); });

  function poser(compo) {
    etat.compo = compo;
    S.poser(compo, triangles(compo, definitions(1)) > PLAFOND ? definitions(LEGER) : definitions(1));
    if (etat.vue) S.regarder(etat.vue, false); else S.recadrer();
  }
  function montrer(voies, goutte) {
    var fiche = o.ficheNourrice(voies, goutte);
    if (!fiche) throw new Error("Aucune fiche de nourrice pour " + voies + " voies");
    etat.voies = voies; etat.goutte = goutte; etat.seule = false;
    poser(composer(fiche, voies, goutte, definitions(1)));
    return fiche;
  }
  // La pièce seule : une colonne d'une pièce, que rien n'éclate.
  function montrerSeule() {
    var d = definitions(1)[CLE], L = d.bas.z - d.haut.z;
    etat.seule = true;
    if (etat.eclatee) { etat.eclatee = false; dire(); S.eclater(0); }
    poser({ pieces: [{ cle: CLE, rang: "colonne", colonne: 0, retourne: false, L: L, monte: [0, 0], eclate: [0, 0], indice: 0 }], colonnes: [{ parent: -1, xMonte: 0, xEclate: 0, pieces: [0] }], erreurs: [] });
  }
  function prendre(lequel) { etat.lequel = lequel; if (etat.seule) montrerSeule(); else montrer(etat.voies, etat.goutte); }
  function eclater(oui) {
    if (etat.seule || oui === etat.eclatee) return;
    etat.eclatee = oui; dire(); S.eclater(oui ? 1 : 0);
  }
  function regarder(vue) { etat.vue = vue; dire(); S.regarder(vue, true); }
  var debrancher = brancherToucher(toile, S, function () { eclater(!etat.eclatee); });

  function detruire() {
    debrancher(); S.detruire();
    Object.keys(jeux).forEach(function (k) {
      var j = jeux[k]; j.base[CLE] = j.noir;
      Object.keys(j.base).forEach(function (cle) { j.base[cle].couches.forEach(function (c) { c.geometrie.dispose(); }); });
      j.nickel.couches.forEach(function (c) { c.geometrie.dispose(); });
    });
    Object.keys(matieres).forEach(function (cle) { matieres[cle].dispose(); });
    jeux = {}; ecoutes = [];
  }
  return {
    scene: S, montrer: montrer, montrerSeule: montrerSeule, prendre: prendre, eclater: eclater, regarder: regarder, detruire: detruire,
    surEtat: function (f) { ecoutes.push(f); },
    etat: function () { return { voies: etat.voies, goutte: etat.goutte, seule: etat.seule, lequel: etat.lequel, eclatee: etat.eclatee, vue: etat.vue }; },
    erreurs: function () { return etat.compo ? etat.compo.erreurs : []; }
  };
}
