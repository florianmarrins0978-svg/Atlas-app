// LES NUMÉROS DE LA NOURRICE EN 3D : UN PAR PIÈCE — sa réponse du 29 novembre 2026, « B un par pièces »,
// sur la planche appli/arrosage-nourrice-3d-numeros-12.html. À douze voies, en vue éclatée, une
// soixantaine de pastilles s'entassaient : chaque électrovanne, chaque union portait le sien. Désormais le
// numéro d'une pièce se pose une fois, sur sa première pose ; toucher sa ligne dans la liste allume
// toutes les autres (« Voir »). Son autre choix du même soir, une nourrice à la fois une fois éclatée,
// vit dans vue.js.
//
// Sans three, pour que scripts/test-numeros-nourrice-3d.ts les éprouve.

// L'ORDRE DE LA LÉGENDE : chaque modèle à sa première pose dans la composition des deux nourrices. C'est
// l'ordre de la liste de l'écran (src/lib/arrosage/nourrice-eclatee.ts, `ordreDesNourrices`), même quand
// une seule nourrice est posée.
export function ordreDe(compo) {
  var ordre = [];
  compo.pieces.forEach(function (p) { if (ordre.indexOf(p.cle) < 0) ordre.push(p.cle); });
  return ordre;
}

// UN NUMÉRO PAR MODÈLE, sur sa première pose à l'écran ; une pose grisée (supprimée de la liste) ne le
// porte que si toutes celles de son modèle le sont. `entrees` : ce que la scène rend (`ecran`), chacune
// avec sa clé et son indice ; `grisee(indice)` dit si la pose est grisée.
export function unParModele(entrees, ordre, grisee) {
  var retenue = {};
  entrees.forEach(function (e) {
    var g = !!grisee(e.indice), r = retenue[e.cle];
    if (!r || (r.g && !g) || (r.g === g && e.indice < r.e.indice)) retenue[e.cle] = { e: e, g: g };
  });
  return Object.keys(retenue).map(function (cle) { var e = retenue[cle].e; e.numero = ordre.indexOf(cle) + 1; return e; })
    .sort(function (a, b) { return a.numero - b.numero; });
}

// UNE NOURRICE SEULE (éclatée, une à la fois), avec ses poses grisées telles qu'elles ont été comptées sur
// les deux : « 2 en moins » se compte sur la première nourrice d'abord (grisees.js).
export function seule(tout, compo, debut) {
  return Object.assign({}, compo, {
    pieces: compo.pieces.map(function (p, i) { return tout.pieces[debut + i].grisee ? Object.assign({}, p, { grisee: true }) : p; })
  });
}
