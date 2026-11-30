// LES POSES GRISÉES : une pièce supprimée de la liste reste dessinée, sous le voile de « Voir », et elle
// seule (sa réponse du 24 novembre 2026 pour la pile du robinet, « grise-la » ; puis, le 29, la planche
// appli/arrosage-nourrice-3d-changee.html pour la nourrice, où une électrovanne sur cinq peut sortir).
//
// `combien` : pour chaque modèle, le nombre de poses qui sortent (Infinity : toutes). Ce sont les
// premières de leur modèle, dans l'ordre de la composition, comme le dessin de secours
// (src/lib/arrosage/nourrice-eclatee.ts, `etatsDesNourrices`), qui compte avec la même règle
// (`supprimeesParModele`). Une pose grisée porte `grisee: true` ; la scène la pose dans un lot à elle,
// sous le voile (nourrice-3d/scene.js, `poser`).
//
//   griserLesPoses(compo, { "electrovanne-100dv": 2 })   // les deux premières électrovannes
export function griserLesPoses(compo, combien) {
  if (!combien || !Object.keys(combien).length) return compo;
  var vues = {};
  return Object.assign({}, compo, {
    pieces: compo.pieces.map(function (p) {
      var j = vues[p.cle] || 0;
      vues[p.cle] = j + 1;
      return j < (combien[p.cle] || 0) ? Object.assign({}, p, { grisee: true }) : p;
    })
  });
}
