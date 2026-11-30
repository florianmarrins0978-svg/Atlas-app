/* eslint-disable @typescript-eslint/no-unused-vars --
   **Ce fichier est une COPIE OCTET POUR OCTET de `appli/arrosage-calcul.js`**,
   et `scripts/verifier-arrosage-une-seule-source.mjs` refuse qu'elles divergent.

   Il porte donc des fonctions que le serveur n'appelle jamais : la mémorisation
   dans le navigateur, la mise en forme des nombres.
   Les retirer ici ferait diverger les deux copies — c'est-à-dire créer
   exactement le second calcul que `CLAUDE.md` §3 interdit, celui qui finit par
   ne plus dire la même chose que le premier.

   Le prix de l'identité, c'est ce silence. Il vaut mieux que deux calculs. */
// **CE FICHIER EST UNE COPIE DE `appli/arrosage-calcul.js`**, et c'est la
// première chose à savoir en l'ouvrant.
//
// **Pourquoi une copie et non une réécriture.** Le patron a demandé le 20 août
// 2026 de coder l'outil d'arrosage dans l'application. Le calcul existait déjà,
// éprouvé sur son téléphone depuis le 17 août : le récrire en TypeScript aurait
// produit une SECONDE façon de calculer un plan d'arrosage, et deux calculs qui
// divergent se paient en matériel commandé de travers (`CLAUDE.md` §3).
//
// **Pourquoi il était reprenable tel quel.** Il ne touche ni au document ni à
// la fenêtre : seules `enregistrer` et `charger` lisent `localStorage`, et elles
// sont gardées. Tout ce qui s'affiche vit dans les pages.
//
// **CE QUI SE PASSE SI L'UN DES DEUX CHANGE :**
// `scripts/verifier-arrosage-une-seule-source.mjs` compare les deux fichiers et
// ROUGIT à la moindre divergence. Une correction faite d'un côté doit être
// reportée de l'autre, tant que les deux existent.
//
// **Ils ne doivent pas coexister longtemps.** Une fois que le patron aura validé
// l'écran de l'application, `appli/arrosage.html` et ses deux scripts n'ont plus
// de raison d'être. C'est ouvert dans `TODO.md`.

import { CATALOGUE } from "./catalogue.js";

/* ═══════════════════════════════════════════════════════════════════════════
   LE CALCUL D'ARROSAGE — sorti de la page le 17 août 2026, et voici pourquoi.

   Jusqu'ici, tout vivait dans `arrosage.html` : le catalogue d'un côté, et
   dans la page à la fois le CALCUL (où se posent les arroseurs, comment se
   coupent les réseaux, ce qu'il faut acheter) et le RENDU (les champs, les
   panneaux, le SVG).

   **Une seconde page devait montrer la même chose autrement** — sa demande du
   17 août au soir : entrer par la photo du croquis, et n'obtenir que le plan
   en couleur et la liste des pièces. Recopier le calcul dedans aurait produit
   deux versions de la même règle, et le §3 du dépôt l'interdit pour une raison
   qui a déjà coûté : quand le plan et le compte se sont mis à diverger, un
   arroseur en trop est apparu sur une capture, cerclé en rouge.

   **Ce fichier ne dessine RIEN.** Il ne connaît ni `document`, ni un seul
   identifiant d'élément — sauf `charger`/`enregistrer`, qui touchent
   `localStorage` et rien d'autre. Tout ce qui s'affiche reste dans les pages.

   **La clé de sauvegarde se choisit AVANT de charger ce fichier**, par
   `window.CLE_ETAT`. Sans quoi la page d'essai écraserait le jardin qu'il a
   saisi dans l'outil — deux pages, deux jardins, une seule règle.
   ═══════════════════════════════════════════════════════════════════════════ */

var CLE_ETAT = (typeof window !== 'undefined' && window.CLE_ETAT) || 'atlas-arrosage';

/* ── Mise en forme française ─────────────────────────────────────────────── */
function nb(x, d){ d = d === undefined ? 2 : d;
  return (Math.round(x * Math.pow(10,d)) / Math.pow(10,d)).toFixed(d).replace('.', ','); }

function enregistrer(){
  try { localStorage.setItem(CLE_ETAT, JSON.stringify(etat)); } catch (e) {}
}
function charger(){
  try { var v = localStorage.getItem(CLE_ETAT); return v ? JSON.parse(v) : null; } catch (e) { return null; }
}

/* ═══════════════════════════════════════════════════════════════════════════
   LE MATÉRIEL VIENT DU CATALOGUE, plus de cette page.

   Sa demande du 17 août : ses photos d'arroseurs et ses nomenclatures entrent
   dans une base, et l'outil calcule dessus. `arrosage-catalogue.js` est cette
   base. Tant qu'une valeur y porte `source: 'provisoire'`, l'écran le signale :
   une portée qu'on croit juste et qui ne l'est pas fait acheter le mauvais
   nombre d'arroseurs, et c'est lui qui revient poser les manquants.
   ═══════════════════════════════════════════════════════════════════════════ */

/* Le modèle retenu pour un type d'arroseur, dans la marque choisie.

   **La buse se choisit sur la ZONE, pas dans l'absolu** : on prend la plus
   grande dont le rayon tienne dans le plus petit côté. Une 18-VAN qui porte à
   5,4 m sur un massif de 3 m arrose surtout le mur d'en face.

   **CETTE RÈGLE EST À CONFIRMER** — c'est la plus grande buse qui tient, donc
   le moins d'arroseurs possible. S'il en choisit une autre (confort de pose,
   régularité, stock d'agence), une ligne suffit à la changer. L'écran l'annonce
   plutôt que de la cacher dans le calcul. */
/* **UNE ZONE SE PAVE-T-ELLE AVEC CETTE BUSE ?** Coins occupés aux deux bouts,
   et entre deux têtes voisines un recouvrement (portée réglée ÷ écart) de
   80 à 100 % : pour une portée de 10 m, de 10 m à 12,5 m.

   **Depuis le 22 novembre 2026, cette règle-ci ne vaut plus que pour les
   TUYÈRES.** Une turbine se pose aux écartements de Rain Bird (`poseRainBird`,
   ci-dessous) : sa décision, et son pourquoi, y sont écrits.

   **La portée se RÈGLE, sa réponse du 16 octobre 2026.** Une turbine se bride à
   la vis jusqu'à 40 % ; la tête bridée tient la même règle. Avant, une buse
   qui portait 10,1 m ne pouvait pas paver 20 m (écart 10 m, 10 cm sous la
   portée) : la pelouse de 20 × 12 partait sur la grosse buse et six vannes. On
   bride donc le moins possible : la portée réglée est la plus grande que
   l'écart le plus serré permette.

   **`tolerant` élargit la règle à 75 à 105 %.** Elle ne sert que si elle fait
   gagner des sous, un réseau ou une gamme : c'est `poser()` qui en juge, en
   comparant aux poses strictes.

   On prend le moins de têtes possible (écart maximal), puis l'on ajoute une
   rangée du côté le plus lâche tant que la règle ne tient pas sur les deux.
   Rend `null` quand il faudrait brider plus que sa vis ne le permet : c'est
   alors la BUSE qui est trop grande, et il en faut une plus petite.

   **`bridage` : ce que SA vis retire au plus, la fraction d'Aqua Plus.** Sa
   décision du 16 octobre 2026 : *« prends la règle d'Aqua Plus et supprime la
   mienne »*. Les 40 % pour toutes les turbines disparaissent : 25 % pour la
   5000 Plus et la Mini 8, 35 % pour la 3504, rien pour celles dont le
   catalogue ne dit rien, et rien pour une tuyère (`bridageDe`). */
function poseSelonSaRegle(L, l, portee, bridage, tolerant, tour, turbine){
  if (!(L > 0) || !(l > 0) || !(portee > 0)) return null;
  if (turbine) return poseRainBird(L, l, portee, bridage, tolerant, tour);
  var rMin = tolerant ? RECOUVREMENT_MIN_TOLERE : RECOUVREMENT_MIN;
  var rMax = tolerant ? RECOUVREMENT_MAX_TOLERE : RECOUVREMENT_MAX;
  var plancher = portee * (1 - (bridage || 0));
  var nx = Math.max(2, Math.ceil(L * rMin / portee - 1e-9) + 1);
  var ny = Math.max(2, Math.ceil(l * rMin / portee - 1e-9) + 1);
  for (var t = 0; t < 400; t++){
    var ex = L / (nx - 1), ey = l / (ny - 1);
    var reglee = Math.min(portee, Math.min(ex, ey) * rMax);
    if (reglee < plancher - 0.01) return null;
    if (Math.max(ex, ey) * rMin <= reglee + 0.01){
      // **Une buse qui ne fait pas le tour ne pave pas un intérieur** (les 4, 6
      // et 8-VAN, 330° au plus) : au milieu, elle laisserait un trou.
      if (tour === false && nx > 2 && ny > 2) return null;
      return { nx:nx, ny:ny, ecartX:ex, ecartY:ey, reglee:Math.round(reglee * 100) / 100 };
    }
    if (ex >= ey) nx++; else ny++;
  }
  return null;
}

/* ══ UNE TURBINE SE POSE AUX ÉCARTEMENTS DE RAIN BIRD ═══════════════════════

   **Sa décision du 22 novembre 2026** : *« Non prend les écartement de
   rainbird »*, puis *« Oui, Rain Bird »* devant ce qu'ils coûtent (son carré de
   12 × 12 passe de 1 à 2 réseaux, son 30 × 22 de 2 à 3) et *« Toujours sans
   vent »*. Le manuel de conception Rain Bird, p. 41 à 43, relevé dans
   `docs/arrosage-manuel-rain-bird.md`, donne sans vent :

   | la pose | entre deux têtes voisines, au plus |
   |---|---|
   | carré | 55 % du diamètre arrosé, soit 1,1 × la portée |
   | rectangle | 60 % sur un côté (1,2 ×), 50 % sur l'autre (1,0 ×) |

   **Deux lignes du manuel, et rien entre elles.** Une grille de 1,15 × 1,05 n'est
   ni l'une ni l'autre ; le manuel ne dit rien d'elle, et l'on ne lui invente pas
   une règle (`CLAUDE.md` §4 ter, « aucune valeur ne se devine »).

   **Ce qui ne bouge pas.** « Jamais moins que la portée » (sa règle du 17 août) :
   la vis bride la tête jusqu'à l'écart le plus serré, dans la limite de SA vis
   (`bridage`, la fraction d'Aqua Plus). Et `tolerant` garde ses 105 %, quand ils
   gagnent un réseau ou une gamme. **Ce qui s'en va : ses 75 %**, qui espaçaient
   jusqu'à 1,33 × la portée, bien au-delà de Rain Bird.

   **Les tuyères n'y passent pas** (sa réponse du même soir, *« Mes 7 en
   quinconce »*). Une tuyère ne se bride pas : sur son couloir de 10 × 2, aucune
   pose Rain Bird ne tenait aussi « jamais moins que la portée », et la seule
   possible doublait ses tuyères. Elles gardent ses 80 % et son damier.

   **Pourquoi une recherche et non l'élargissement d'un côté à la fois**, comme
   pour les tuyères : le rectangle tient parfois avec MOINS de têtes que le carré
   (son 16 × 10 : six têtes à 8 m sur 10 m), et l'élargissement passerait à côté.
   On prend donc, pour chaque nombre de colonnes, le moins de rangées qui tient,
   et l'on garde la grille au plus petit nombre de têtes. */
var RAIN_BIRD_CARRE = 1.1;
var RAIN_BIRD_RECTANGLE_LONG = 1.2;
var RAIN_BIRD_RECTANGLE_COURT = 1.0;

function ecartRainBird(ex, ey, reglee){
  var grand = Math.max(ex, ey), petit = Math.min(ex, ey);
  return grand <= RAIN_BIRD_CARRE * reglee + 0.01 ||
         (grand <= RAIN_BIRD_RECTANGLE_LONG * reglee + 0.01 &&
          petit <= RAIN_BIRD_RECTANGLE_COURT * reglee + 0.01);
}

function poseRainBird(L, l, portee, bridage, tolerant, tour){
  var rMax = tolerant ? RECOUVREMENT_MAX_TOLERE : RECOUVREMENT_MAX;
  var plancher = portee * (1 - (bridage || 0));
  // Au-delà, deux têtes seraient plus proches que la portée la plus bridée.
  var colonnes = Math.max(2, Math.floor(L * rMax / plancher + 1e-9) + 1);
  var rangees = Math.max(2, Math.floor(l * rMax / plancher + 1e-9) + 1);
  var retenue = null;
  for (var nx = 2; nx <= colonnes; nx++){
    if (retenue && nx * 2 >= retenue.nx * retenue.ny) break;
    for (var ny = 2; ny <= rangees; ny++){
      if (retenue && nx * ny >= retenue.nx * retenue.ny) break;
      var ex = L / (nx - 1), ey = l / (ny - 1);
      var reglee = Math.min(portee, Math.min(ex, ey) * rMax);
      // Une rangée de plus ne fait que resserrer : la suite serait pire.
      if (reglee < plancher - 0.01) break;
      if (!ecartRainBird(ex, ey, reglee)) continue;
      // **Une buse qui ne fait pas le tour ne pave pas un intérieur.**
      if (tour === false && nx > 2 && ny > 2) break;
      retenue = { nx:nx, ny:ny, ecartX:ex, ecartY:ey, reglee:Math.round(reglee * 100) / 100 };
      break;
    }
  }
  return retenue;
}

function estTurbine(buse){
  return Boolean(buse && buse.pourType === 'turbine');
}

/* ══ LE DÉBIT ET LA PORTÉE D'UNE BUSE À LA PRESSION DU CHANTIER ═════════════

   **Sa demande du 22 août 2026**, une fois ce qui manquait mis devant lui :
   *« oui code le »*.

   **Le catalogue ne donne qu'UNE valeur par buse, à UNE pression de
   référence** — 2,5 bar pour ses turbines Rain Bird, 2 bar pour ses tuyères
   VAN. Le calcul les prenait telles quelles, quelle que soit la pression du
   chantier. Sur un robinet à 2 bar au lieu de 2,5, cela met **un arroseur de
   trop par réseau** : la pression tombe, les turbines sortent à moitié, et le
   gazon jaunit en bout de ligne — le défaut le plus cher, parce qu'il ne se
   voit qu'en août, quand la tranchée est refermée depuis longtemps.

   ── LE DÉBIT : de la physique, pas un abaque ────────────────────────────────

   L'eau qui sort d'un orifice va d'autant plus vite que la pression est forte,
   et sa vitesse suit la RACINE CARRÉE de la pression (Torricelli). Le débit
   fait de même :

       Q(P) = Q_catalogue × √(P / P_catalogue)

   Une 5004 buse 3,0 donnée 0,71 m³/h à 2,5 bar en donne 0,63 à 2 bar, 0,78 à
   3. **Cela se corrige dans les DEUX sens** : sous-estimer un débit chargerait
   trop un réseau, ce qui est précisément le défaut qu'on cherche à éviter.

   ── LA PORTÉE : on ne corrige QUE vers le bas ───────────────────────────────

   Aucune loi simple ne donne la portée d'un jet. La balistique pure la ferait
   suivre la pression, mais l'air freine le jet et l'écrase : les tables des
   constructeurs montrent une variation bien plus douce, de l'ordre de la
   racine cubique. C'est l'exposant retenu ici — et **il n'est PAS relevé de
   ses catalogues à lui**. C'est une estimation, elle est signalée comme telle
   plutôt que présentée comme acquise (`CLAUDE.md` §4).

   D'où la prudence qui l'accompagne : **au-dessus de la pression de référence,
   la portée du catalogue est conservée**. Gonfler une portée sur une
   estimation ferait espacer les arroseurs davantage, et un espacement trop
   large est un trou d'arrosage qu'on ne découvre qu'en juillet. En dessous, on
   réduit : resserrer la pose ajoute des têtes sur la ZONE, que le découpage
   répartira sur une vanne de plus — jamais sur la même. C'est le sens sûr, et
   il coûte une électrovanne, pas un chantier (`CLAUDE.md` §4 ter, redressé par
   lui le 22 août : *« un arroseur de trop fait que le réseau ne peut pas se
   lever »*).

   ⚠ **La pression retenue est celle de la SOURCE**, pas celle qui reste au
   pied du dernier arroseur : les pertes du réseau lui-même ne sont pas encore
   calculées (`TODO.md`). Cette correction est donc un progrès, pas une
   garantie — et l'écran ne dit rien d'autre. */
var EXPOSANT_PORTEE = 1 / 3;

/* ══ QUELLE PRESSION SERT À DIMENSIONNER LES BUSES ══════════════════════════

   **Ce n'est plus celle de la source depuis le 22 août 2026 au soir**, et c'est
   le dernier trou connu qui se ferme. Une buse était ramenée à la pression du
   compteur ; or entre le compteur et le dernier arroseur d'une ligne il se perd
   l'amenée, l'électrovanne, la ligne elle-même, ses raccords et l'antenne Ø16 —
   de l'ordre d'un demi-bar à trois quarts de bar sur un jardin ordinaire.
   Dimensionner sur la pression du compteur, c'était donc prêter aux arroseurs
   de bout de ligne une portée qu'ils n'ont pas.

   **`null` veut dire « la source », et c'est l'état de la première passe** :
   il faut bien un premier plan pour savoir ce que le réseau va perdre. Voir
   `decouper`. */
var pressionDeCalcul = null;

function pressionRetenue(){
  return pressionDeCalcul !== null ? pressionDeCalcul : (Number(etat.pression) || 0);
}

/* La portée d'une buse à une pression donnée : réduite sous la pression de
   référence, jamais gonflée au-dessus. Une seule écriture de la loi, pour le
   choix des buses et pour la vérification du plan retenu (`decouper`). */
function porteeALaPression(b, reelle){
  var reference = Number(b.pression) || 0;
  if (!(reference > 0) || !(reelle > 0)) return b.rayon;
  var rapport = reelle / reference;
  return rapport < 1
    ? Math.round(b.rayon * Math.pow(rapport, EXPOSANT_PORTEE) * 100) / 100
    : b.rayon;
}

function buseALaPression(b){
  var reference = Number(b.pression) || 0;
  var reelle = pressionRetenue();
  // Sans pression connue des deux côtés, on ne corrige rien : une correction
  // menée sur un zéro rendrait un débit nul, c'est-à-dire un plan qui paraît
  // tenir sur n'importe quel réseau.
  if (!(reference > 0) || !(reelle > 0) || Math.abs(reelle - reference) < 0.01) return b;

  var rapport = reelle / reference;
  var debit = {};
  Object.keys(b.debit).forEach(function(angle){
    if (b.debit[angle] == null) return;
    debit[angle] = Math.round(b.debit[angle] * Math.sqrt(rapport) * 1000) / 1000;
  });

  var corrigee = {};
  Object.keys(b).forEach(function(k){ corrigee[k] = b[k]; });
  corrigee.debit = debit;
  corrigee.rayon = porteeALaPression(b, reelle);
  corrigee.rayonCatalogue = b.rayon;
  corrigee.debitCatalogue = b.debit;
  corrigee.pressionRetenue = reelle;
  return corrigee;
}

function modelePour(type, plusPetitCote, dims, refImposee){
  var marque = marqueCourante();

  // **Les buses sont ramenées à la pression du chantier AVANT tout choix.**
  // Le pavage, le débit et la pluviométrie travaillent ensuite sur les mêmes
  // valeurs : corriger plus tard reviendrait à choisir une buse sur sa fiche
  // et à la poser sur autre chose.
  //
  // **Et l'on retrie**, car deux buses de pressions de référence différentes
  // ne se réduisent pas du même facteur : l'ordre du catalogue, décroissant
  // par portée, pourrait ne plus l'être après correction — et tout le choix
  // « la plus grande qui tient » repose sur cet ordre.
  // **Gardées en mémoire par pression** : la recherche de la pression de
  // choix (`decouper`) pose chaque zone des centaines de fois, et chaque pose
  // recorrigeait tout le catalogue. C'était les deux tiers du temps d'un plan.
  var cleMemo = marque + '|' + type + '|' + pressionRetenue();
  var buses = BUSES_A_LA_PRESSION[cleMemo] || (BUSES_A_LA_PRESSION[cleMemo] = CATALOGUE.busesDe(marque, type)
    .map(buseALaPression)
    .sort(function(x, y){ return y.rayon - x.rayon; }));
  if (buses.length){
    var b = null;
    // **Une buse peut être IMPOSÉE** — c'est ainsi que `poser()` essaie les
    // autres avant de trancher (23 août 2026). Sans cela, il faudrait recopier
    // ici le pavage, le quinconce et le calcul de débit, c'est-à-dire écrire une
    // seconde façon de poser des arroseurs (`CLAUDE.md` §3).
    if (refImposee){
      for (var k = 0; k < buses.length; k++) if (buses[k].ref === refImposee) b = buses[k];
    }
    if (!b && dims && dims.L > 0 && dims.l > 0){
      // De la plus grande portée à la plus petite : la première qui pave les
      // deux côtés selon sa règle est la bonne — c'est le moins d'arroseurs
      // possible SANS enfreindre l'écart minimum.
      for (var i = 0; i < buses.length; i++){
        if (poseSelonSaRegle(dims.L, dims.l, buses[i].rayon, bridageDe(buses[i]), false, faitLeTour(buses[i]), estTurbine(buses[i]))){
          b = buses[i]; break;
        }
      }
    }
    if (!b){
      var tenue = buses.filter(function(x){ return !plusPetitCote || x.rayon <= plusPetitCote; });
      b = tenue[0] || buses[buses.length - 1];
    }
    return {
      m: {
        ref: b.ref, nom: type === 'tuyere' ? 'Tuyère' : 'Turbine', detail: b.nom,
        marque: nomDeMarque(b.marqueCle),
        marqueCle: b.marqueCle, type: type, portee: b.rayon, pression: b.pression,
        // **Une valeur corrigée doit pouvoir remonter à sa source.** Sans
        // cela, l'écran annonce « portée 4,8 m » là où le catalogue dit 5,2 et
        // personne ne sait plus lequel des deux croire devant le fournisseur.
        porteeCatalogue: b.rayonCatalogue || b.rayon,
        pressionRetenue: b.pressionRetenue || b.pression,
        debit360: b.debit[360], debitParAngle: b.debit, colisage: b.colisage,
        source: b.source, buse: b,
        famille: 'Arroseurs'
      },
      // Les autres buses de cette marque qui PAVENT la zone, du plus grand
      // rayon au plus petit. C'est le champ des possibles que `poser()` explore.
      candidates: (dims && dims.L > 0 && dims.l > 0)
        ? buses.filter(function(x){
            return poseSelonSaRegle(dims.L, dims.l, x.rayon, bridageDe(x), false, faitLeTour(x), estTurbine(x)) ||
                   poseSelonSaRegle(dims.L, dims.l, x.rayon, bridageDe(x), true, faitLeTour(x), estTurbine(x));
          }).map(function(x){ return x.ref; })
        : [],
      // Corps de CETTE marque, pas tous marques confondues : Rain Bird peut
      // être complet pendant que Toro n'a encore aucun corps.
      sansCorps: CATALOGUE.corps.filter(function(c){ return c.marqueCle === marque; }).length === 0
    };
  }

  // **Rien pour cette marque : rien, et le plan le dit** (`manquants`). Le
  // repli sur une « Tuyère » générique posait des têtes inventées sans que
  // l'écran le dise ; il est retiré avec elle le 16 octobre 2026.
  return { m: null };
}

function marqueCourante(){
  var connues = CATALOGUE.marques.map(function(x){ return x.cle; });
  return connues.indexOf(etat.marque) >= 0 ? etat.marque : CATALOGUE.marqueParDefaut();
}
function nomDeMarque(cle){
  var m = CATALOGUE.marques.filter(function(x){ return x.cle === cle; })[0];
  return m ? m.nom : cle;
}

/* **LE CORPS DE TUYÈRE COURANT — ET POURQUOI IL VIT ICI.**

   `listeMateriel` l'appelle pour compter un corps sous chaque tuyère. Il était
   resté dans `arrosage.html` à l'extraction du calcul (18 août) : la liste
   partait donc en `ReferenceError` dès qu'un jardin posait une tuyère, sur
   TOUTE page qui n'est pas `arrosage.html` — et l'écran rendait « la liste se
   remplit dès qu'un jardin est lu », c'est-à-dire un vide qui ressemble à un
   état normal. Les deux suites étaient vertes : aucune ne demandait la liste
   d'un jardin MIXTE. Une pièce de calcul qui reste dans un écran est une pièce
   que le second écran n'a pas. */
function corpsCourant(){
  var chez = CATALOGUE.corpsDe(marqueCourante());
  var choisi = chez.filter(function(c){ return c.ref === etat.corps; })[0];
  return choisi || CATALOGUE.corpsParDefaut(marqueCourante());
}

/* La famille de plantes commande le rythme : un potager ne s'arrose pas comme
   une haie. Deux familles dans un secteur, c'est l'une des deux qui perd. */
/* Ses espacements de goutte-à-goutte, le 17 août 2026 :

     « Espacement de 80 cm pour le goutte-à-goutte dans les massifs. À demander
      lors de la rédaction à l'utilisateur s'il veut une ligne ou deux lignes
      de goutte-à-goutte pour ses haies arbustes. Pour le potager, espacé de
      70 cm. »

   Un massif et un potager se mesurent donc en SURFACE (on y couche des lignes
   parallèles), une haie en LONGUEUR (une ou deux lignes, à son choix). C'est
   pour cela que le massif ne se saisit plus en mètres linéaires : demander des
   mètres de gaine à quelqu'un « qui ne connaît rien en arrosage » — ses mots —
   revient à lui faire faire le calcul qu'on lui promettait. */
var TYPES = {
  gazon:   { nom:'Pelouse',  forme:'surface',  famille:'gazon',    materiels:['turbine','tuyere'] },
  massif:  { nom:'Massif',   forme:'nappe',    famille:'arbustes' },
  haie:    { nom:'Haie',     forme:'lineaire', famille:'arbustes' },
  potager: { nom:'Potager',  forme:'nappe',    famille:'potager',  ecartLignes:0.70 }
};

/* LES LIGNES DE GOUTTE-À-GOUTTE D'UNE HAIE ET D'UN MASSIF — ses règles des 21
   et 22 octobre 2026 : *« mets l'espacement aussi tous les 50 cm d'office en
   partant de 0,50 et pas de 0, donc pour 2 m ça fait 4 lignes »*, *« massif,
   tu peux faire tous les 60 cm d'office »*, et l'écart se tape ou le nombre se
   choisit. La première ligne est à un écart du bord, la dernière peut toucher
   l'autre (sa réponse « oui »). D'où une ligne par écart entier, arrondi
   au-dessous, et jamais moins d'une.

   **Le potager garde sa règle**, bords compris à 70 cm : il n'en a pas parlé.
   L'écran de dessin lit ces deux nombres ICI, et nulle part ailleurs : deux
   façons de compter les lignes finiraient par commander deux longueurs de
   tube. */
var ECARTS_GOUTTE = { haie: 0.50, massif: 0.60 };
/* Sa demande du 22 octobre 2026, sur la planche : « il faut aussi qu'on puisse
   renseigner l'écart entre deux lignes ». Deux écarts donc : du BORD à la
   première ligne, et ENTRE deux lignes ; sans bord donné, le bord vaut l'écart
   (2 m à 50 cm font toujours 4 lignes). La dernière peut toucher l'autre bord. */
function lignesPourEcart(largeur, ecart, bord){
  var b = bord > 0 ? bord : ecart;
  // Le millionième ajouté n'est pas une marge : 2 ÷ 0,5 doit rester 4.
  return largeur > 0 && ecart > 0 && largeur >= b - 1e-9 ? Math.max(1, Math.floor((largeur - b) / ecart + 1e-9) + 1) : 1;
}
/* Le côté sur lequel les lignes se comptent. Sa demande du 22 octobre 2026 :
   « demander s'il veut le poser dans la longueur ou dans la largeur, parce que
   c'est pas la même chose ». Posées dans la longueur, elles se comptent sur la
   largeur ; sans choix, elles courent sur le grand côté. */
function sensDesLignes(L, l, sens){
  var s = sens === 'longueur' || sens === 'largeur' ? sens : (L >= l ? 'longueur' : 'largeur');
  return s === 'longueur' ? { sens:s, long:L, travers:l } : { sens:s, long:l, travers:L };
}

var MARGE = 0.85;         // on ne charge jamais un secteur jusqu'au robinet

/* ═══════════════════════════════════════════════════════════════════════
   LA RÈGLE DE POSE — la sienne, le 17 août 2026, et elle a corrigé l'inverse.

     « 80 % minimum entre chaque arroseur. Donc portée 5 m : distance entre
      chaque arroseur ~5,50 m, 6 m max, 5 m étant la perfection. Jamais moins.
      En dessous de 5 m, 4 m, 3 m : JAMAIS. »

   Ce que ça veut dire, et ce que l'outil faisait de travers :

   · LE RECOUVREMENT SE MESURE SUR L'ÉCART, PAS SUR LA PORTÉE. 80 % de
     recouvrement = portée / écart ≥ 0,80, donc écart ≤ portée / 0,80. Pour une
     portée de 5 m : jusqu'à 6,25 m d'écart, et il dit 6 m — on retient sa
     limite, pas la mienne.
   · L'ÉCART IDÉAL VAUT LA PORTÉE (« 5 m étant la perfection »), c'est-à-dire
     la pose tête-bêche.
   · ON NE RESSERRE JAMAIS SOUS LA PORTÉE. L'outil posait un arroseur tous les
     0,8 × portée — soit 4 m pour une portée de 5. C'est précisément le cas
     qu'il écrit en majuscules. Un arroseur de plus tous les quatre mètres,
     c'est un secteur de plus, un devis plus cher, et un client qui compare.
   ═══════════════════════════════════════════════════════════════════════ */
// **Ses chiffres du 16 octobre 2026.** Le 17 août il avait dit « 6 m max pour
// une portée de 5 » (1,20) ; le 16 octobre : « 12,5, je me suis trompé dans mes
// calculs ». C'est le second qui vaut : 80 % de recouvrement, 1,25 × la portée.
// **Pour les tuyères seulement depuis le 22 novembre 2026** : une turbine se pose
// aux écartements de Rain Bird (`poseRainBird`), et ses 75 % ne la concernent plus.
var RECOUVREMENT_MIN = 0.80;          // portée réglée / écart
var RECOUVREMENT_MAX = 1.00;
var RECOUVREMENT_MIN_TOLERE = 0.75;   // seulement si cela gagne un réseau ou une gamme
var RECOUVREMENT_MAX_TOLERE = 1.05;
/* Ce que la vis d'une buse lui retire au plus : la fraction écrite sur SON
   corps par Aqua Plus. Une tuyère ne se règle pas à la vis (sa réponse du
   16 octobre 2026) ; une turbine dont le catalogue ne dit rien ne se bride pas
   non plus, plutôt que de lui prêter une vis que rien ne décrit. */
/* La pression sous laquelle une tête ne se lève pas : celle de SA fiche, sur son
   corps pour une turbine (Aqua Plus), sur sa buse ou son corps pour une tuyère.
   `null` quand aucune fiche ne la donne : le plan ne peut alors rien garantir,
   et on ne lui prête pas une pression que rien ne décrit. */
function pressionMinDe(buse){
  if (!buse) return null;
  if (buse.pourType === 'turbine'){
    var c = CATALOGUE.corpsDeLaBuse(buse);
    return c && c.pressionMin > 0 ? c.pressionMin : null;
  }
  if (buse.pressionMin > 0) return buse.pressionMin;
  var t = corpsCourant();
  return t && t.pressionMin > 0 ? t.pressionMin : null;
}

/* Une buse fait-elle le tour entier ? Les 4, 6 et 8-VAN s'arrêtent à 330°
   (fiche Rain Bird) : elles ne vont qu'aux coins et aux bords, sa réponse du
   16 octobre 2026. Sans buse connue, on ne restreint rien. */
function faitLeTour(buse){
  return !buse || buse.debit[360] != null;
}

function bridageDe(buse){
  if (!buse || buse.pourType !== 'turbine') return 0;
  var c = CATALOGUE.corpsDeLaBuse(buse);
  return c && c.bridage > 0 ? c.bridage : 0;
}

/* Quinconce au-delà de quatre arroseurs, carré en dessous — sa règle du
   17 août. Et dans les deux cas : « les derniers arroseurs doivent toujours
   être dans les coins ». Le pourtour est donc régulier, coins compris, et
   seules les rangées INTÉRIEURES se décalent d'un demi-écart. */
var QUINCONCE_AU_DELA_DE = 4;

/* ══ CE QU'IL A SAISI, ET CE QUE L'OUTIL A APPRIS DEPUIS ════════════════════

   **`charger() || défauts` était un piège, et il s'est refermé le 17 août.**
   Dès qu'une sauvegarde existait, l'objet de défauts était entièrement sauté —
   donc TOUT CHAMP AJOUTÉ APRÈS SA PREMIÈRE VISITE arrivait `undefined` chez
   lui, et chez lui seul. Le champ « du compteur au regard » s'ouvrait vide,
   le verdict Ø25/Ø32 ne pouvait plus se calculer, et rien ne le disait : la
   page d'un nouveau venu était juste, celle du patron non.

   On part donc TOUJOURS des défauts, et on pose sa saisie par-dessus. Ses
   valeurs gagnent toujours ; les champs qu'il n'a jamais vus prennent la
   valeur du jour. C'est ce qui permet d'ajouter un réglage sans casser les
   jardins déjà enregistrés — et il y aura d'autres réglages. */
var DEFAUTS = {
  seau:10, temps:20, pression:3, compteur:null, corps:null,
  marque:null, // null = la marque par défaut du catalogue (Rain Bird)
  amenee:30, pe25:120, sonde:false, croquis:null,
  // La couronne de tube de goutte-à-goutte que vend son fournisseur, en mètres.
  couronne:50,
  // Du regard à la première tête, en mètres. Lu sur le croquis quand il montre
  // la nourrice (`geometrie-croquis.ts`) ; zéro sinon, et l'écran le dit.
  regardVersZone:0,
  zones:[
    { id:1, nom:'Pelouse arrière', type:'gazon',   L:18, l:12, materiel:'auto' },
    // **Plus de tuyères imposées sur une grande pelouse (17 août).** Les deux
    // pelouses étaient auparavant forcées en tuyères pour montrer la bascule ;
    // sa règle du jour l'interdit — « un carré de douze par dix, c'est que des
    // arroseurs, pas de tuyères ». Un jardin d'exemple qui la viole enseigne
    // le contraire de ce qu'il vient de dire, et c'est le premier écran qu'on
    // ouvre. Les deux pelouses sont donc sur « au mieux ».
    { id:2, nom:'Pelouse avant',   type:'gazon',   L:12, l:8,  materiel:'auto' },
    // Et les tuyères se montrent là où elles ont leur place, dans SON exemple
    // à lui : « un long couloir qui fait dix mètres sur deux mètres de large ».
    { id:6, nom:'Couloir latéral', type:'gazon',   L:10, l:2,  materiel:'auto' },
    { id:3, nom:'Massifs',         type:'massif',  L:15, l:2.4, materiel:'gaine' },
    { id:4, nom:'Haie',            type:'haie',    ml:60, lignes:1, materiel:'gaine' },
    { id:5, nom:'Potager',         type:'potager', L:8,  l:3,   materiel:'gaine' }
  ]
};

var etat = (function(){
  var sauve = charger();
  if (!sauve) return DEFAUTS;
  var e = {};
  Object.keys(DEFAUTS).forEach(function(k){ e[k] = DEFAUTS[k]; });
  // Sa saisie l'emporte, champ par champ — sauf pour ce qu'il n'a jamais eu.
  Object.keys(sauve).forEach(function(k){ if (sauve[k] !== undefined) e[k] = sauve[k]; });
  // Une clé disparue du produit (le `pe32` d'avant le calcul de diamètre) ne
  // doit pas traîner : elle ne sert plus, et elle ferait croire à un réglage.
  delete e.pe32;
  return e;
})();
var prochainId = 100;

/* ── Le calcul ───────────────────────────────────────────────────────────── */
function debitDisponible(){
  var s = Number(etat.seau) || 0, t = Number(etat.temps) || 0;
  if (s <= 0 || t <= 0) return 0;
  return (s / t) * 3.6;
}

/* ══ LA PERTE DE CHARGE D'UNE AMENÉE, ET LE CHOIX Ø25 / Ø32 ═════════════════

   Sa règle du 17 août : « Du compteur au regard : Ø25 par défaut. Passer en
   Ø32 UNIQUEMENT si le calcul hydraulique démontre que le Ø25 est
   insuffisant. » Le défaut est donc le Ø25, et le Ø32 doit se MÉRITER — il
   coûte plus cher et se pose moins bien.

   La formule est celle de Hazen-Williams, l'usage en arrosage, avec C = 150
   pour le polyéthylène lisse :

       perte (m) = 10,67 × L × (Q/C)^1,852 / D^4,87      Q en m³/s, D en m

   **Le débit retenu est celui du PLUS GROS SECTEUR, pas la somme** : les
   vannes s'ouvrent l'une après l'autre, jamais ensemble — c'est tout l'objet
   du découpage. Prendre la somme surdimensionnerait chaque chantier.

   ⚠ **CE QUE CE CALCUL NE CONTIENT PAS, et il faut le dire à l'écran :** les
   pertes des antennes, des raccords, de l'électrovanne et du disconnecteur.
   Un verdict « le Ø25 suffit » est donc un PLANCHER, pas une garantie. Ce
   qu'il tranche sûrement, c'est l'inverse : si le Ø25 ne passe déjà pas en
   ignorant tout le reste, il ne passera jamais. */
function perteDeCharge(debitM3h, longueurM, dInterieurMm){
  if (!(debitM3h > 0) || !(longueurM > 0) || !(dInterieurMm > 0)) return 0;
  var q = debitM3h / 3600;          // m³/s
  var d = dInterieurMm / 1000;      // m
  var metres = 10.67 * longueurM * Math.pow(q / 150, 1.852) / Math.pow(d, 4.87);
  return metres / 10.2;             // 10,2 m de colonne d'eau = 1 bar
}

/* ══ LE SEUIL EN MÈTRES : À PARTIR DE COMBIEN LE Ø25 NE SUFFIT PLUS ═════════

   **Sa demande du 22 août 2026 :** *« ils sont également en capacité de me
   dire, passé un certain nombre de mètres linéaires, qu'il faut passer du PEHD
   en diamètre vingt-cinq à celui en diamètre trente-deux. J'aimerais que mon
   outil arrosage puisse faire la même chose. »*

   Le calcul savait déjà répondre OUI ou NON sur UNE longueur saisie (`amenee`
   ci-dessous). Ce qu'il ne savait pas dire, c'est **à partir de combien** — or
   c'est le seul chiffre utile avant de creuser : il se compare au mètre ruban
   sur place, au lieu de ressaisir la longueur trois fois pour trouver la
   bascule à tâtons.

   C'est la formule de la perte de charge, retournée. De

       perte = 10,67 × L × (Q/C)^1,852 / D^4,87 / 10,2

   on tire la longueur que le budget de perte autorise :

       L max = budget × 10,2 × D^4,87 / (10,67 × (Q/C)^1,852)

   **Le budget, c'est ce qui reste APRÈS les buses** : la pression à la source
   moins celle à laquelle la buse posée est donnée au catalogue. Une 5004
   donnée à 2,8 bar sur une source à 3 bar ne laisse que 0,2 bar — d'où des
   seuils courts, et ils sont justes : c'est exactement pourquoi le métier
   réclame 3 bar dynamiques au minimum. */
function longueurMaxEn(budgetBar, debitM3h, dInterieurMm){
  if (!(budgetBar > 0) || !(debitM3h > 0) || !(dInterieurMm > 0)) return 0;
  var q = debitM3h / 3600;          // m³/s
  var d = dInterieurMm / 1000;      // m
  return budgetBar * 10.2 * Math.pow(d, 4.87) / (10.67 * Math.pow(q / 150, 1.852));
}

/* ══ PLUS DE PLAFOND DE VITESSE : LA PRESSION AU BOUT DÉCIDE SEULE ═════════

   **Sa décision du 16 octobre 2026 :** *« je ne veux pas que tu brides les
   réseaux. Je veux que tu prennes le calcul de débit pression […] la seule
   chose à prendre en compte, c'est la perte de charge dans le tuyau. »*

   Jusque-là, un réseau ne portait jamais plus que 1,5 m/s dans son tuyau
   (1,53 m³/h en Ø25, 2,87 en Ø32), règle de l'art des fournisseurs contre le
   coup de bélier. Rien ne bride l'eau dans un tuyau : ce plafond était le
   NÔTRE, et il ajoutait des vannes là où la pression tenait. Ce qui reste,
   et suffit à ce que tout se lève : la source moins sa marge
   (`limiteParVoie`), et la pression mini de chaque tête au bout de la pire
   ligne, pertes comprises (`decouper`, `seLeve`). */

/* ══ CE QUE LE RÉSEAU LUI-MÊME MANGE, DU REGARD AU DERNIER ARROSEUR ═════════

   **Sa demande du 22 août 2026**, après qu'on lui a dit ce qui manquait
   encore : *« oui corrige la 1 »*.

   Jusqu'ici, le seul calcul de perte portait sur l'AMENÉE (compteur → regard),
   et l'écran l'avouait : *« ce calcul ne compte QUE l'amenée — ni les antennes,
   ni les raccords, ni l'électrovanne »*. Ce qui restait au pied du DERNIER
   arroseur d'une ligne, personne ne le savait. Or c'est lui qui décide : s'il
   ne reçoit pas la pression à laquelle sa buse est donnée, il porte moins loin
   que le plan ne le suppose, et le coin de pelouse qu'il devait atteindre
   jaunit en juillet.

   ── LE DÉBIT DÉCROÎT LE LONG DE LA LIGNE, ET C'EST TOUT LE CALCUL ───────────

   Entre la vanne et le premier arroseur passe le débit du réseau entier ;
   entre le premier et le deuxième, ce débit moins une tête ; et ainsi de suite
   jusqu'au dernier, qui ne reçoit plus que le sien. Compter le débit total sur
   toute la longueur — ce qui serait plus simple — surestime la perte du double
   ou plus (0,46 bar contre 0,20 sur une ligne de six têtes) : assez pour
   condamner des plans qui tiennent, et un avertissement qui parle à tort
   s'apprend à être ignoré (`CLAUDE.md` §4 ter).

   On parcourt donc les têtes DANS L'ORDRE OÙ LE TUYAU LES VISITE — celui que
   `decouper` a déjà établi — et l'on somme tronçon par tronçon.

   **Les distances se mesurent en Manhattan**, pas à vol d'oiseau : un tuyau
   suit les axes, c'est la règle du dépôt sur les tranchées.

   ── CE QU'ON AJOUTE, ET D'OÙ ÇA VIENT ───────────────────────────────────────

   | | Valeur | Source |
   |---|---|---|
   | l'électrovanne | sa fiche, au débit de la vanne | catalogue Rain Bird, Valves, p. 89 (17 octobre 2026) |
   | les raccords (tés, coudes) | +15 % du linéaire | **non relevée** — règle de l'art |
   | l'antenne PEBD Ø16 | calculée, 2 m par tête | longueur relevée de sa nomenclature |

   **Deux de ces trois valeurs ne sont pas dans ses catalogues**, et cela
   s'écrit plutôt que de se taire. Elles sont posées EN MAJORANT : une perte
   surestimée conclut « pression insuffisante » plus tôt, donc pose un arroseur
   de plus — le sens où se tromper coûte 30 € au lieu d'un chantier. Le jour où
   il relève les vraies, elles se corrigent ici, à un seul endroit.

   ⚠ **CE QUI N'EST TOUJOURS PAS COMPTÉ :** le trajet du regard jusqu'à la
   première tête. Il dépend de l'endroit où la nourrice est posée dans le
   jardin, et aucune saisie ne le donne aujourd'hui. La perte rendue est donc
   un PLANCHER, et l'écran le dit. */
/* La perte de SON électrovanne, la 100-DV 1", lue sur la fiche Rain Bird au
   débit de la vanne (`CATALOGUE.electrovanneDV.perte`) : entre deux lignes, au
   prorata ; sous la première, la première. Au-delà de la dernière (9 m³/h), la
   fiche ne dit rien : on rend la dernière, et aucun jardin n'y arrive. */
function perteElectrovanne(debitM3h){
  var t = CATALOGUE.electrovanneDV.perte;
  if (!(debitM3h > t[0][0])) return t[0][1];
  for (var i = 1; i < t.length; i++){
    if (debitM3h <= t[i][0]){
      return t[i-1][1] + (t[i][1] - t[i-1][1]) * (debitM3h - t[i-1][0]) / (t[i][0] - t[i-1][0]);
    }
  }
  return t[t.length - 1][1];
}
var MAJORATION_RACCORDS = 0.15;  // +15 % du linéaire — règle de l'art, non relevée
var METRES_ANTENNE = 2;          // PEBD Ø16 par tête — sa nomenclature du 17 août
var DIAMETRE_INT_PEBD16 = 12.4;  // mm, Ø16 PN6 — le plus étroit, donc le plus prudent

/* **LE TUYAU D'UN RÉSEAU : Ø25, SAUF S'IL A CHOISI LE Ø32** — sa règle du
   20 octobre 2026 : *« il fait le calcul en diamètre 25 ; si le 25 ne passe
   pas, il rajoute un réseau »*, et le Ø32 se choisit réseau par réseau, sur
   l'écran, pour voir ce qu'il fait gagner. Le choix vise le réseau par son
   NUMÉRO : quand le plan se refait avec un réseau de moins, le choix reste au
   même rang, et c'est ce que l'écran montre. */
function tuyauDuReseau(i){
  var choix = etat.diametres && etat.diametres.reseaux;
  return choix && choix[i] === 32 ? CATALOGUE.tuyaux.pe32 : CATALOGUE.tuyaux.pe25;
}

function perteDuReseau(secteur, i){
  var pts = secteur && secteur.points;
  var t25 = tuyauDuReseau(i);
  // **Sans les têtes, on ne conclut pas.** Un goutte-à-goutte n'a pas de ligne
  // d'arroseurs : rendre zéro serait dire « aucune perte », ce qui est faux.
  // On rend `null`, et l'appelant sait qu'il n'y a rien à dire.
  if (!pts || pts.length < 1) return null;

  var lineaire = 0;
  // Le débit qui passe encore dans le tronçon menant à la tête i : c'est la
  // somme de ce que boivent cette tête et toutes celles qui la suivent.
  var restant = pts.reduce(function(s, p){ return s + (p.debit || 0); }, 0);
  var debitDuReseau = restant;

  /* **LE TRAJET DU REGARD À LA PREMIÈRE TÊTE — comblé le 22 août 2026 au soir.**

     C'était le dernier morceau non compté, et je lui avais dit qu'aucune saisie
     ne le donnait. Sa réponse : *« j'ai pas besoin de lui dire, il a tous les
     métrés du terrain, il a juste à calculer »*. Il avait raison — le croquis
     porte la nourrice ET les zones, et les cotes donnent l'échelle. C'est la
     LECTURE qui ne relevait pas les places (`geometrie-croquis.ts`).

     **Tout le débit du réseau passe par ce tronçon**, puisqu'aucune tête n'y a
     encore puisé : c'est le morceau le plus chargé de toute la ligne, et donc
     celui qui perd le plus au mètre.

     Zéro tant que la place de la nourrice n'a pas été lue — et l'écran le dit
     plutôt que de laisser croire que le trajet est compté. */
  var versLaZone = Number(etat.regardVersZone) || 0;
  var amont = perteDeCharge(debitDuReseau, versLaZone, t25.dInterieur);
  for (var i = 1; i < pts.length; i++){
    restant -= (pts[i-1].debit || 0);
    var l = Math.abs(pts[i].x - pts[i-1].x) + Math.abs(pts[i].y - pts[i-1].y);
    lineaire += perteDeCharge(restant, l, t25.dInterieur);
  }

  // L'antenne de la DERNIÈRE tête : c'est elle qui subit tout le reste, et
  // c'est sa pression qui décide de la portée en bout de ligne.
  var unitaire = secteur.debitUnitaire || 0;
  var antenne = perteDeCharge(unitaire, METRES_ANTENNE, DIAMETRE_INT_PEBD16);

  return {
    lineaire: lineaire,
    amont: amont,
    raccords: (lineaire + amont) * MAJORATION_RACCORDS,
    electrovanne: perteElectrovanne(debitDuReseau),
    antenne: antenne,
    total: (lineaire + amont) * (1 + MAJORATION_RACCORDS) + perteElectrovanne(debitDuReseau) + antenne
  };
}

/* La perte du réseau LE PLUS DÉFAVORABLE — et elle vaut pour tout le jardin.

   **Pourquoi la pire, et non chacune la sienne.** Dimensionner chaque réseau à
   sa propre pression donnerait des buses différentes d'une vanne à l'autre sur
   une même pelouse : deux portées, deux espacements, un plan qu'on ne sait pas
   poser. On retient donc la pire, ce qui revient à poser partout la buse qui
   tient au point le plus mal alimenté. C'est le sens sûr (`CLAUDE.md` §4 ter),
   et cela coûte au pire une vanne de plus sur les réseaux les mieux servis —
   jamais une tête de plus sur une vanne déjà chargée. */
function pirePerteDeReseau(d){
  var pire = 0;
  (d.secteurs || []).forEach(function(s, i){
    var p = perteDuReseau(s, i);
    if (p && p.total > pire) pire = p.total;
  });
  return pire;
}

/* Ce que devient l'amenée compteur → regard, une fois le jardin découpé. */
function amenee(d){
  var longueur = Number(etat.amenee) || 0;
  // **LE SECOND REGARD** (sa planche du 29 novembre 2026) : au-delà de six voies, le tuyau du té au second
  // regard fait la distance qu'il a tapée. Le plus gros réseau peut être sur le second : sa perte se compte
  // sur l'amenée et ce tuyau ensemble, comme le calcul compte déjà le pire (le plus gros débit, la pire
  // ligne). Vide, la longueur n'est pas devinée, et le plan dit qu'elle est à mesurer (`manquants`).
  var second = d.secteurs.length > 6 && etat.regards && Number(etat.regards.distance) > 0 ? Number(etat.regards.distance) : 0;
  var pire = d.secteurs.reduce(function(s, x){ return Math.max(s, x.debit || 0); }, 0);
  // La pression dont les buses posées ont besoin : celle à laquelle leur
  // portée et leur débit sont donnés au catalogue. En dessous, la portée
  // annoncée n'est plus la bonne et tout le pavage est faux.
  var exigee = 0;
  etat.zones.forEach(function(z){
    var p = poser(z);
    if (p.m && p.m.pression) exigee = Math.max(exigee, p.m.pression);
  });
  var t25 = CATALOGUE.tuyaux.pe25, t32 = CATALOGUE.tuyaux.pe32;
  var perte25 = perteDeCharge(pire, longueur + second, t25.dInterieur);
  var perte32 = perteDeCharge(pire, longueur + second, t32.dInterieur);
  var source = Number(etat.pression) || 0;
  var budget = source - exigee;

  // **La longueur seule fait passer en Ø32** depuis le 16 octobre 2026 : la
  // perte cumulée mange le budget. La vitesse n'est plus un motif.
  var tropLoin = longueur + second > 0 && pire > 0 && exigee > 0 && (source - perte25 < exigee);
  var suffit = !tropLoin;
  var motif = tropLoin ? 'longueur' : null;
  // **L'outil PROPOSE, il peut refuser** — sa règle du 20 octobre 2026 : le
  // Ø32 que l'outil propose sur l'amenée, il peut le remettre en Ø25 (et
  // l'inverse). La perte comptée est celle du tuyau RETENU : un plan posé en
  // Ø32 et calculé en Ø25 mettrait un réseau de trop, et l'inverse un réseau
  // de moins qui ne se lève pas.
  var choix = etat.diametres && etat.diametres.amenee;
  var diametre = choix === 25 || choix === 32 ? choix : (suffit ? 25 : 32);

  return { longueur:longueur, secondRegard:second, debit:pire, exigee:exigee, source:source,
           perte25:perte25, perte32:perte32, suffit:suffit, motif:motif,
           auRegard: source - (diametre === 25 ? perte25 : perte32),
           perte: diametre === 25 ? perte25 : perte32,
           diametre: diametre,
           propose: suffit ? 25 : 32,
           longueurMax25: longueurMaxEn(budget, pire, t25.dInterieur),
           longueurMax32: longueurMaxEn(budget, pire, t32.dInterieur),
           // Au-delà, même le Ø32 perd trop : c'est le Ø40 ou un secteur de
           // plus, et cela se DIT plutôt que de sortir un plan qui ne tiendra pas.
           insuffisantMemeEn32: longueur > 0 && pire > 0 && exigee > 0 && (source - perte32 < exigee),
           budget: budget,
           provisoire: (diametre === 25 ? t25 : t32).source === 'provisoire' };
}

/* ══ TUYÈRE OU TURBINE : SA RÈGLE DU 17 AOÛT, ET ELLE CORRIGE UN SEUIL FAUX ══

   « Les tuyères, on s'en sert uniquement pour les petits espaces. Donc
     inférieur à trois mètres cinquante, quatre mètres grand max. Sinon après
     on passe en 3504 ou plus gros. Généralement quand tu as un carré de douze
     mètres par dix, c'est que des arroseurs, pas de tuyères. Les tuyères c'est
     vraiment lorsque derrière un massif il y a une petite zone, un carré de
     trois par trois, ou un long couloir de dix mètres sur deux de large. »

   Le seuil était à 8 m, et il est à 4. L'écart n'est pas cosmétique : une
   pelouse de 12 × 8 partait en tuyères, c'est-à-dire en une pluviométrie
   trois fois plus forte, beaucoup plus de têtes et beaucoup plus de débit —
   donc des secteurs en plus, et une facture qui n'a rien à voir.

   **C'est le PETIT CÔTÉ qui décide, et lui seul** : ses deux exemples le
   disent — le couloir de 10 × 2 m prend des tuyères malgré ses 10 m de long,
   le carré de 12 × 10 n'en prend aucune. Une tuyère porte 3 à 5 m ; ce qu'elle
   ne peut pas faire, c'est traverser une largeur.

   4 m est la limite HAUTE (« grand max »), 3,50 m le cas courant. On retient
   donc 4 m comme frontière, et l'écran écrit la règle pour qu'il la corrige
   d'un coup d'œil s'il la voulait plus serrée.

   Rend un TYPE ('turbine', 'tuyere', 'gaine'), pas une référence : la
   référence dépend de la marque choisie, et elle peut changer sous les pieds
   de la zone quand il bascule de Rain Bird à Toro. Garder un type laisse ses
   zones intactes à la bascule — ce qu'un changement de marque doit faire. */
var TUYERE_JUSQUA = 4;      // mètres, sur le PETIT côté — « 4 m grand max »
var TUYERE_CONFORT = 3.5;   // le cas courant, écrit à l'écran

function materielDe(z){
  if (TYPES[z.type].forme !== 'surface') return 'gaine';
  if (z.materiel === 'turbine' || z.materiel === 'tuyere') return z.materiel;
  var petit = Math.min(Number(z.L)||0, Number(z.l)||0);
  return petit > TUYERE_JUSQUA ? 'turbine' : 'tuyere';
}

/* Les positions réelles d'une pose — la SEULE fonction qui les calcule.
   `poser()` (pour compter et chiffrer) et `dessinerPlans()` (pour le SVG) s'y
   réfèrent tous les deux : deux calculs séparés auraient fini par diverger
   (règle du §3 du dépôt), et c'est justement ce qui s'est produit avant cette
   version — le plan déplaçait des arroseurs sans jamais en retirer, ce qui
   entassait deux têtes voisines d'un côté et laissait un trou de l'autre.

   Le quinconce n'est pas un DÉCALAGE des points existants : c'est une rangée
   sur deux qui porte UN ARROSEUR DE MOINS, posé entre chaque paire de la
   rangée alignée. C'est ce qui rend le quinconce plus économe qu'une grille
   carrée — sinon ce n'est qu'une grille carrée déplacée, donc ni plus économe
   ni mieux couverte, juste plus confuse à l'œil (« un arroseur en trop »,
   signalé le 17 août). Les coins et les bords restent alignés, sur SA règle :
   « les derniers arroseurs doivent toujours être dans les coins ». */
function pointsDeLaPose(nx, ny, ecartX, ecartY, quinconce){
  // ── LE QUINCONCE EST UN DAMIER — son croquis du 18 août 2026 ─────────────
  //
  // *« Dans les couloirs, le but c'est de poser les tuyères en quinconce, car
  // le but c'est que celle de gauche recouvre quasi 100 % jusqu'à celle de
  // droite. Donc le quinconce est optimal. »* Puis son croquis, sans
  // ambiguïté : un couloir à **14** arroseurs alignés, le même à **7** en
  // quinconce — une tête sur deux, en alternant les bords.
  //
  // **C'est exactement un damier : on garde le point (i, j) quand i + j est
  // pair.** Sur deux rangées, cela donne son alternance ; sur davantage, le
  // vrai quinconce triangulaire.
  //
  // **Ce que la version d'avant faisait, et pourquoi c'était faux.** Elle ne
  // décalait que les rangées INTÉRIEURES d'un demi-écart, en gardant tout le
  // pourtour. Un couloir n'ayant que deux rangées, toutes deux en bord, il
  // n'y avait **aucun quinconce du tout** — c'est la grille alignée qu'il a vue
  // à l'écran, et ses 12 tuyères là où il en pose 7.
  //
  // **Et deux coins perdent leur tête, ce qu'il a validé le 18 août** (« oui,
  // ça me va ») : sur un damier, deux coins opposés portent un i + j impair.
  // Ils restent arrosés — c'est `couvreTout` qui l'exige —, simplement sans
  // arroseur dessus. Cela révise sa règle du 17 août (« les derniers arroseurs
  // toujours dans les coins »), qui valait pour la pose alignée.
  var pts = [];
  for (var j = 0; j < ny; j++){
    for (var i = 0; i < nx; i++){
      if (quinconce && (i + j) % 2 !== 0) continue;
      var bordRangee = (j === 0 || j === ny - 1);
      var coin = bordRangee && (i === 0 || i === nx - 1);
      var bord = bordRangee || i === 0 || i === nx - 1;
      pts.push({ x: i * ecartX, y: j * ecartY, zone: coin ? 'coin' : (bord ? 'bord' : 'interieur') });
    }
  }
  return pts;
}

/* ── EST-CE QUE TOUT LE TERRAIN EST ARROSÉ ? ────────────────────────────────

   **Cette fonction existe parce qu'un damier ne couvre pas toujours.** Retirer
   une tête sur deux double la distance entre voisins d'une même rangée : si
   l'écart de départ était au maximum de sa tolérance (1,20 × portée), le coin
   abandonné se retrouve à sec. On ne le SUPPOSE donc pas — on le mesure, et
   `poser` resserre tant que ce n'est pas vrai.

   **On échantillonne au dixième de la portée.** Ni plus fin (cette fonction est
   appelée à chaque frappe), ni plus grossier : un manque plus petit que le
   dixième d'une portée n'existe pas sur un chantier, et le doute penche du bon
   côté puisqu'un échantillon manqué ne fait que resserrer la pose.

   **Elle refuse de conclure sans matière** — le piège du 15 août : sans tête,
   ou sur une zone de dimension nulle, elle rend `false` plutôt qu'un vrai qui
   n'aurait rien regardé. */
/* La plus courte distance entre deux têtes d'un damier de pas (ex, ey) : deux
   pas sur une même rangée ou colonne, ou la diagonale d'un bord à l'autre.
   C'est ELLE que « jamais moins que la portée » compare, pas le pas. */
function distanceEntreTetesDuDamier(ex, ey){
  return Math.min(2 * ex, 2 * ey, Math.sqrt(ex * ex + ey * ey));
}

function couvreTout(points, portee, L, l){
  if (!points || !points.length || !(portee > 0) || !(L > 0) || !(l > 0)) return false;
  var pas = portee / 10, p2 = portee * portee;
  for (var x = 0; x <= L + 1e-9; x = Math.min(x + pas, L + 1e-9)){
    for (var y = 0; y <= l + 1e-9; y = Math.min(y + pas, l + 1e-9)){
      var atteint = false;
      for (var k = 0; k < points.length; k++){
        var dx = x - points[k].x, dy = y - points[k].y;
        if (dx*dx + dy*dy <= p2 + 1e-9){ atteint = true; break; }
      }
      if (!atteint) return false;
      if (y >= l) break;
    }
    if (x >= L) break;
  }
  return true;
}

/* **La gamme d'un arroseur, pour aller au moins cher** (sa règle du
   16 octobre 2026 : « plus tu montes en gamme, plus l'arroseur va loin, plus il
   coûte cher »). Le calcul ne connaît pas ses prix : la gamme se lit donc à la
   plus grande portée que son corps sait donner, toutes buses confondues. Une
   tuyère passe avant toute turbine. */
function gammeDe(m){
  if (!m || !m.buse || m.type !== 'turbine') return 0;
  var base = modeleDe(m);
  if (!(base in GAMMES)){
    GAMMES[base] = CATALOGUE.buses.reduce(function(max, b){
      return b.ref.split('-B')[0] === base ? Math.max(max, Number(b.rayon) || 0) : max;
    }, 0);
  }
  return GAMMES[base];
}
// Le catalogue ne change pas pendant la vie du module : la gamme d'un corps non plus.
var GAMMES = {};

/* Le modèle d'un arroseur, sans sa buse : la 3504, la 5004 Plus. */
function modeleDe(m){
  return m && m.buse ? m.buse.ref.split('-B')[0] : (m && m.ref) || null;
}

function poser(z, refImposee, tolerant){
  // **Sa buse imposée à la zone gagne sur tout** — ajouté le 23 août 2026 avec
  // la discussion. Quand il demande « passe en 15-VAN », c'est un paramètre du
  // calcul qui se pose, pas un dessin qu'on retouche : le plan se refait
  // entièrement, et la boucle du « moins de vannes » se tait, puisqu'il a
  // choisi. Il reste averti de ce que ça coûte (`discuter-plan.ts`).
  if (!refImposee && z.buse) refImposee = z.buse;
  var petitCote = Math.min(Number(z.L)||0, Number(z.l)||0);
  var dims = { L: Number(z.L)||0, l: Number(z.l)||0 };
  var cle = materielDe(z), choix;
  if (cle === 'gaine'){
    choix = { m: CATALOGUE.gaines[0] || null };
  } else {
    choix = modelePour(cle, petitCote || null, dims, refImposee);
    // Si le type retenu d'office ne donne aucune pose valable, on essaie
    // l'autre AVANT de rendre une alerte : une turbine qui ne tient pas sur une
    // petite zone n'est pas une fatalité, c'est une tuyère.
    //
    // **Mais ce repli NE PEUT PLUS ramener une grande zone aux tuyères**
    // (17 août) : au-delà de 4 m de petit côté, sa règle est sans exception —
    // « sinon on passe en 3504 ou plus gros ». Si aucune turbine ne pave, il
    // faut le DIRE, pas retomber en silence sur un matériel qu'il a exclu :
    // le plan serait posable et faux, ce qui est le pire des deux.
    var repliPermis = Math.min(dims.L, dims.l) <= TUYERE_JUSQUA;
    if (z.materiel === 'auto' && choix.m && dims.L > 0 &&
        !poseSelonSaRegle(dims.L, dims.l, choix.m.portee, bridageDe(choix.m.buse), false, faitLeTour(choix.m.buse), estTurbine(choix.m.buse))){
      var vers = cle === 'turbine' ? 'tuyere' : 'turbine';
      if (vers === 'turbine' || repliPermis){
        var autre = modelePour(vers, petitCote || null, dims);
        if (autre.m && poseSelonSaRegle(dims.L, dims.l, autre.m.portee, bridageDe(autre.m.buse), false, faitLeTour(autre.m.buse), estTurbine(autre.m.buse))){
          choix = autre; cle = vers;
        }
      }
    }
  }
  var m = choix.m;
  if (!m) return { cle:cle, m:null, nombre:0, debit:0, nx:0, ny:0 };
  var r = { cle:cle, m:m };

  if (TYPES[z.type].forme === 'surface'){
    var L = Number(z.L)||0, l = Number(z.l)||0;
    if (L <= 0 || l <= 0) return Object.assign(r, { nombre:0, debit:0, nx:0, ny:0 });
    // On écarte AU MAXIMUM dans sa limite, puis on répartit : c'est le moins
    // d'arroseurs possible sans jamais descendre sous la portée RÉGLÉE.
    var pose = poseSelonSaRegle(L, l, m.portee, bridageDe(m.buse), Boolean(tolerant), faitLeTour(m.buse), estTurbine(m.buse));
    // Sans pose qui tienne, l'écart le plus large que SA règle permette :
    // Rain Bird pour une turbine, ses 80 % pour une tuyère.
    var ecartMax = estTurbine(m.buse) ? m.portee * RAIN_BIRD_CARRE : m.portee / RECOUVREMENT_MIN;
    var nx = pose ? pose.nx : Math.max(2, Math.ceil(L / ecartMax) + 1);
    var ny = pose ? pose.ny : Math.max(2, Math.ceil(l / ecartMax) + 1);
    // Une buse imposée qui ne fait pas le tour, sur une zone à intérieur : on
    // ne la pose pas, et le plan le dit (`manquants`).
    if (!faitLeTour(m.buse) && nx > 2 && ny > 2){
      return Object.assign(r, { nombre:0, debit:0, nx:0, ny:0, tourIncomplet:true });
    }
    var ecartX = L / (nx - 1), ecartY = l / (ny - 1);
    // **La portée à laquelle la tête se règle sur le terrain** : celle de la
    // buse, ou moins si elle est bridée. C'est elle que le plan affiche, et
    // elle seule qui juge l'écart.
    var portee = pose ? pose.reglee : m.portee;
    r.porteeReglee = portee;
    r.tolerant = Boolean(tolerant);
    r.ecart = Math.max(ecartX, ecartY);
    r.ecartX = ecartX; r.ecartY = ecartY;
    // « Jamais moins que la portée. » Quand la zone est trop étroite pour cette
    // buse, l'écart tombe sous la portée quoi qu'on fasse — puisque les coins
    // doivent rester occupés. L'écran le DIT au lieu de rendre une pose qu'il
    // refuse : c'est le signe qu'il faut une buse plus petite.
    // L'écart entre deux têtes voisines sert aussi à `decouper()`, qui vérifie
    // que la règle tient encore à la pression qui arrive vraiment.
    r.ecartEntreTetes = Math.min(ecartX, ecartY);
    r.tropSerre = !pose;
    // ── LE QUINCONCE : ON L'ESSAIE, ON LE MESURE, ON RESSERRE ────────────
    //
    // Sa règle du 18 août, croquis à l'appui : un couloir à 14 arroseurs
    // alignés se pose à **7** en quinconce. Le damier retire une tête sur
    // deux — mais il double du même coup la distance entre voisins d'une
    // rangée, et le coin abandonné peut se retrouver à sec.
    //
    // **On ne le suppose donc pas : on le mesure** (`couvreTout`), et l'on
    // resserre la grille tant que ce n'est pas couvert — en allongeant
    // toujours du côté où l'écart est le plus grand, pour rester régulier.
    // La boucle s'arrête d'elle-même : dès que le damier ne coûte plus moins
    // que l'aligné, on garde l'aligné, qui couvre par construction.
    //
    // **Le compte se décide sur la grille ALIGNÉE** (sa règle du 17 août :
    // « quinconce dès qu'il y a plus de 4 arroseurs »), avant que le damier
    // n'en retire.
    //
    // **LE DAMIER EST POUR LES TUYÈRES — sa règle du 18 août, retrouvée le
    // 11 septembre 2026.** *« Dans les couloirs, le but c'est de poser les
    // tuyères en quinconce. »* Ses turbines, elles, se posent alignées : c'est
    // le carré de 12 × 12 qu'il a dessiné le 23 août, neuf têtes, et qu'il n'a
    // pas rouvert. Tenter le damier sur les turbines aurait remplacé ses neuf
    // par six, sans qu'il l'ait demandé.
    //
    // **Et il l'a confirmé le 11 septembre 2026 au soir — « la A »** — devant la
    // planche `appli/arrosage-a-trancher.html` qui lui montrait les deux poses
    // calculées : neuf turbines alignées plutôt que six en damier (où le
    // recouvrement entre deux têtes voisines tombe à 72 %). Le damier reste aux
    // tuyères des couloirs. Ce n'est plus une question ouverte.
    var quinconceVoulu = cle === 'tuyere' && (nx * ny) > QUINCONCE_AU_DELA_DE;
    var alignes = pointsDeLaPose(nx, ny, ecartX, ecartY, false);
    var points = alignes;
    if (quinconceVoulu){
      var ax = nx, ay = ny, essai = null;
      for (var t = 0; t < 40; t++){
        var ex2 = L / (ax - 1), ey2 = l / (ay - 1);
        var damier = pointsDeLaPose(ax, ay, ex2, ey2, true);
        if (damier.length >= alignes.length) break;      // plus rien à gagner
        // **ON NE RESSERRE PAS SOUS LA PORTÉE — sa règle du 17 août :** *« jamais
        // moins que la portée »*. La boucle resserrait tant que le damier ne
        // couvrait pas, sans plancher : sur un 12 × 12 en 3504 buse 0,75, elle
        // finissait à 4 m d'écart pour une portée de 5,14.
        //
        // **Ce que cela coûtait, et qu'il a vu le 23 août** (« cinq réseaux pour
        // ça ??????? ») : la pose sortait marquée « trop serrée », donc écartée
        // au moment de comparer les buses — et c'est précisément celle qui
        // tenait sur UNE vanne. Le tour de vis de trop disqualifiait la bonne
        // réponse. Quand le damier ne couvre pas en respectant l'écart, on
        // garde la grille ALIGNÉE, qui couvre par construction.
        //
        // **ET LA PORTÉE SE MESURE ENTRE DEUX TÊTES, PAS SUR LE PAS DES
        // COLONNES — corrigé le 11 septembre 2026.** Sur un damier, deux
        // têtes voisines ne sont jamais à un pas l'une de l'autre : sur le
        // même bord elles sont à DEUX pas, et d'un bord à l'autre en diagonale.
        // Mesurer le pas refusait son couloir de 10 × 2 à sept tuyères
        // (pas 1,67 m, portée 1,80 — mais 2,60 m entre deux têtes), et le
        // renvoyait à douze alignées : sa règle du 18 août, morte le 24 août
        // quand le contrôle rouge a été réécrit au lieu d'être compris.
        if (distanceEntreTetesDuDamier(ex2, ey2) < portee - 0.01) break;
        if (couvreTout(damier, portee, L, l)){
          essai = { pts: damier, nx: ax, ny: ay, ecartX: ex2, ecartY: ey2 };
          break;
        }
        if (ex2 >= ey2) ax++; else ay++;
      }
      if (essai){
        points = essai.pts;
        nx = essai.nx; ny = essai.ny;
        ecartX = essai.ecartX; ecartY = essai.ecartY;
        r.ecart = Math.max(ecartX, ecartY);
        r.ecartX = ecartX; r.ecartY = ecartY;
        // « Trop serré » se juge lui aussi entre deux têtes du damier.
        r.ecartEntreTetes = distanceEntreTetesDuDamier(ecartX, ecartY);
        r.tropSerre = r.ecartEntreTetes < portee - 0.01;
      } else {
        quinconceVoulu = false;   // le damier ne couvre pas : on reste aligné
      }
    }
    var coins = points.filter(function(pt){ return pt.zone === 'coin'; }).length;
    var bords = points.filter(function(pt){ return pt.zone === 'bord'; }).length;
    var inter = points.filter(function(pt){ return pt.zone === 'interieur'; }).length;
    // Un arroseur de bord ne tourne que d'un demi-tour, un coin d'un quart.
    // **Le débit de chaque arc est LU au catalogue quand il y est**, pas déduit
    // en divisant : sur les petites buses, quatre fois le quart de tour ne fait
    // pas le tour complet (6-VAN : 0,27 contre 0,32). Diviser aurait surestimé.
    var q = m.debitParAngle ? m.debitParAngle[90]  : m.debit360 / 4;
    var d = m.debitParAngle ? m.debitParAngle[180] : m.debit360 / 2;
    r.nx = nx; r.ny = ny; r.points = points; r.nombre = points.length;
    r.quinconce = quinconceVoulu;
    r.debit = coins*q + bords*d + (inter ? inter*m.debit360 : 0);
    // Le débit de CHAQUE tête, porté par le point lui-même : c'est ce qui
    // permet au découpage de répartir les arroseurs entre les vannes en
    // sachant ce que chacun boit, au lieu de diviser le total en parts égales
    // qu'aucune coupe réelle ne produit.
    points.forEach(function(pt){
      pt.debit = pt.zone === 'coin' ? q : (pt.zone === 'bord' ? d : m.debit360);
    });
    r.sansCorps = choix.sansCorps;

    // ── LE MOINS DE VANNES D'ABORD, LE MOINS D'ARROSEURS ENSUITE ──────────
    //
    // **Sa colère du 23 août 2026 : « cinq réseaux pour ça ??????? »** — sur un
    // jardin de 12 × 12 et 8 × 8. Il avait raison, et le critère était à
    // l'envers.
    //
    // `modelePour` prenait LA PLUS GRANDE buse qui pave : le moins d'arroseurs
    // possible. Mais une grosse buse boit beaucoup. Sur son 12 × 12, quatre
    // 5000 Plus buse 3,0 demandaient 2,79 m³/h — soit TROIS vannes à elles
    // seules, quand une voie n'en passe que 1,53. Les mêmes 144 m² en 3504
    // buse 0,75 tiennent sur UNE vanne : neuf arroseurs, mais neuf arroseurs se
    // posent une fois, alors qu'une vanne coûte une électrovanne, une station
    // de programmateur, sa tranchée et son créneau d'arrosage.
    //
    // **On mesure donc chaque buse au lieu de la supposer.** C'est pour cela
    // que la boucle rappelle `poser()` plutôt que de recalculer un pavage :
    // deux façons de poser des arroseurs finiraient par diverger
    // (`CLAUDE.md` §3). L'appel récursif porte une buse imposée, donc il ne
    // rappelle pas cette boucle — la profondeur est de un.
    if (!refImposee && choix.candidates && choix.candidates.length > 0){
      var plafond = limiteParVoie();
      // Les vannes se COMPTENT par la coupe du plan, tête par tête : un débit
      // total divisé par la limite ignorait qu'un arroseur ne se partage pas.
      var vannesDe = function(pose){
        return couperEnVannes(pose.points, plafond).length;
      };
      // **Sa règle du 16 octobre 2026 : aller au moins cher.** Le moins de
      // réseaux, puis la gamme la moins chère, puis le moins d'arroseurs ; à
      // égalité, la tête la moins bridée (*« autant passer sur des arroseurs
      // moins puissants que de trop brider des plus puissants »*).
      var noter = function(pose){
        return { r: pose, vannes: vannesDe(pose), gamme: gammeDe(pose.m), nombre: pose.nombre,
                 bridage: pose.m.portee > 0 ? 1 - pose.porteeReglee / pose.m.portee : 0 };
      };
      var avant = function(a, b){
        if (a.vannes !== b.vannes) return a.vannes < b.vannes;
        if (a.gamme !== b.gamme) return a.gamme < b.gamme;
        if (a.nombre !== b.nombre) return a.nombre < b.nombre;
        return a.bridage < b.bridage - 1e-9;
      };
      var strict = null, tolere = null;
      var essayer = function(pose){
        if (!pose.m || !(pose.debit > 0) || pose.tropSerre) return;
        var n = noter(pose);
        if (pose.tolerant){ if (!tolere || avant(n, tolere)) tolere = n; }
        else if (!strict || avant(n, strict)) strict = n;
      };
      essayer(r);
      choix.candidates.forEach(function(ref){
        if (!(m && ref === m.ref)) essayer(poser(z, ref, false));
        essayer(poser(z, ref, true));
      });
      // **Les 5 % de plus ne servent que s'ils font gagner des sous** : un
      // réseau de moins, ou une gamme moins chère. Un arroseur de moins ne
      // suffit pas, la règle de 80 à 100 % reste la règle.
      var meilleur = strict;
      if (tolere && (!strict || tolere.vannes < strict.vannes ||
          (tolere.vannes === strict.vannes && tolere.gamme < strict.gamme))) meilleur = tolere;
      if (meilleur && meilleur.r !== r) return meilleur.r;
    }
  } else if (TYPES[z.type].forme === 'nappe') {
    // Des lignes parallèles dans la largeur, à l'écart qu'il a donné. La
    // première et la dernière longent les bords : d'où le « + 1 ».
    var L2 = Number(z.L)||0, l2 = Number(z.l)||0;
    if (L2 <= 0 || l2 <= 0) return Object.assign(r, { nombre:0, debit:0 });
    if (z.type === 'massif'){
      // Les lignes courent dans le sens qu'il a choisi, sur le grand côté
      // sans choix : un massif de 3 × 6 et un de 6 × 3 prennent alors le même
      // tube. Ce qu'il a donné passe avant l'office : le nombre de lignes, ou
      // les deux écarts (ce sont eux qui voyagent quand le massif est coupé en
      // morceaux, chacun ayant sa largeur).
      var cote = sensDesLignes(L2, l2, z.sensLignes), travers = cote.travers, long = cote.long;
      var choisies = Math.floor(Number(z.lignes)) || 0, ecartDonne = Number(z.ecartLignes) || 0, bordDonne = Number(z.ecartBord) || 0;
      var nm = choisies >= 1 ? choisies
        : lignesPourEcart(travers, ecartDonne > 0 ? ecartDonne : ECARTS_GOUTTE.massif, bordDonne > 0 ? bordDonne : ECARTS_GOUTTE.massif);
      nm = Math.min(LIGNES_MASSIF_MAX, nm);
      r.lignes = nm; r.ecartLignes = travers / nm;
      r.nombre = Math.round(nm * long);
      r.debit = r.nombre * m.debitMetre;
      return r;
    }
    var e = TYPES[z.type].ecartLignes;
    // **Le millionième ajouté n'est pas une marge** : 2,4 ÷ 0,80 vaut
    // 2,9999999999999996 en virgule flottante, et l'arrondi par le bas
    // retirait une ligne à un massif de 2,40 m (trouvé le 16 octobre 2026).
    var lignes = Math.max(1, Math.floor(l2 / e + 1e-9) + 1);
    r.lignes = lignes; r.ecartLignes = e;
    r.nombre = Math.round(lignes * L2);
    r.debit = r.nombre * m.debitMetre;
  } else {
    // Une haie : combien de lignes, c'est LUI qui décide — sa consigne du
    // 17 août ; l'écran de dessin les propose à 50 cm (`lignesPourEcart`).
    // Une haie lue sur une photo n'a pas de largeur : une ligne.
    var ml = Number(z.ml)||0;
    // **Autant de lignes qu'il en faut** — sa correction du 18 octobre 2026 :
    // « si le carré il est plus grand, peut-être qu'il en faudra 4, 5 ». Le
    // nombre vient de lui (la largeur le propose, il décide) ; plafonné à 20,
    // au-delà ce n'est plus une haie. Sans nombre lisible, une ligne.
    var n2 = Math.max(1, Math.min(20, Math.floor(Number(z.lignes)) || 1));
    r.lignes = n2;
    r.nombre = Math.round(ml * n2);
    r.debit = r.nombre * m.debitMetre;
  }
  return r;
}

/* Le taux réellement obtenu sur une pose : portée / écart. Affiché pour qu'il
   vérifie d'un regard que rien ne descend sous ses 80 %. */
function recouvrementObtenu(portee, ecart){
  return ecart > 0 ? portee / ecart : 0;
}

/* ══ CE QU'UN RÉSEAU PEUT PORTER : CE QUE LA SOURCE DONNE ═══════════════════

   ~~Le plus petit de la source et du tuyau~~ (sa déduction du 22 août 2026,
   *« en diamètre vingt-cinq c'est 1,76 m³/h, le calcul doit se faire
   là-dessus »*, puis 1,53 avec ses tubes) : **barré le 16 octobre 2026 sur sa
   décision**, *« je ne veux pas que tu brides les réseaux »*. Le tuyau ne
   plafonne plus rien ; c'est la pression au dernier arroseur qui refuse un
   plan trop chargé, pertes du tuyau comprises. */
/* ══ LA PRESSION DE CHOIX DESCEND JUSQU'À CE QUI ARRIVE VRAIMENT ════════════

   Le serpent se mord la queue : la pression au pied du dernier arroseur dépend
   de ce que le réseau perd, ce qui dépend du débit des buses, qui dépend de la
   pression. On ne peut pas commencer par la fin.

   **On part de la source, et l'on ne fait que DESCENDRE :**

   1. on fait un plan à chaque pression de choix, de la source au plancher,
      de centième en centième ;
   2. on mesure ce que perdent l'amenée et le pire réseau DE CE PLAN, donc ce
      qui arrive vraiment au dernier arroseur ;
   3. on ne garde que les plans qui TIENNENT à cette pression-là : les portées
      ne sont pas prêtées (il arrive au moins la pression de choix), chaque
      vanne reste sous la limite d'une voie au débit réel, et deux têtes ne
      sont pas plus près que leur portée réelle (sa règle du 17 août) ;
   4. parmi eux, le moins de vannes, puis le moins d'arroseurs (sa règle du
      23 août), puis le plus proche de ce qui arrive.

   **Ce qui a été faux du 22 août au 16 octobre 2026.** Le calcul s'arrêtait à
   deux passes, au motif qu'une troisième « remonterait la pression ». Il
   choisissait les buses à la pression laissée par le plan de la passe 1, puis
   annonçait celle du plan de la passe 2 ; et quand la passe 2 change de plan,
   le second peut perdre PLUS que le premier. Mesuré : buses choisies jusqu'à
   0,31 bar au-dessus de ce qui arrive (`ARCHITECTURE.md` §467).

   **Quatre façons ont été essayées le 16 octobre, et trois écartées.**

   | | ce qui n'allait pas |
   |---|---|
   | sauter à la pression qui arrive | enjambe des plans : 20 × 12 à 3 bar, six vannes quand trois tenaient |
   | s'arrêter au premier plan sûr | retient le plus HAUT, pas le meilleur : 28 × 24 à 3,5 bar, cinq vannes quand quatre tenaient |
   | n'accepter que les plans exacts | il n'en existe pas toujours (la pression saute quand la buse change), et le seul exact peut être absurde : 16 × 14 à 2,5 bar, sept vannes quand trois tenaient |
   | **retenu : les trois épreuves physiques** | un plan est bon s'il marche à la pression qui arrive, quelle que soit celle qui l'a choisi |

   **Et l'on ne descend jamais sous un demi-bar de marge** (`PLANCHER_UTILE`) :
   en dessous, ce n'est plus un ajustement de portée, c'est un réseau qui ne
   fonctionne pas, et cela se DIT à l'écran plutôt que de sortir un plan bâti
   sur une pression que rien ne garantit. */
var PLANCHER_UTILE = 0.5;   // bar : sous ce reste, on ne raffine plus, on alerte
var TOLERANCE_CHOIX = 0.01; // bar : en deçà, l'écart ne change aucune portée lisible
var PAS_CHOIX = 0.01;       // bar : la finesse avec laquelle on cherche la pression de choix
var PAS_GROSSIER = 0.05;    // bar : le premier passage, avant de descendre au centième
var SURPRESSION_ADMISE = 0.2; // bar : au plus 5 % de débit en plus qu'affiché, vérifié contre la limite

/* Ce qu'une seule voie peut porter, en m³/h : ce que la source donne, moins
   sa marge. **Sortie en fonction le 23 août 2026** parce que le CHOIX DE LA
   BUSE en a besoin lui aussi : deux façons de calculer la même limite
   finiraient par choisir une buse pour un plafond que le découpage n'applique
   pas. */
function limiteParVoie(){
  var deLaSource = debitDisponible() * MARGE;
  return LIMITE_IMPOSEE !== null ? Math.min(deLaSource, LIMITE_IMPOSEE) : deLaSource;
}

// Posée par `decouper` quand la pression oblige à charger moins chaque vanne,
// et gardée pour tout le plan : le choix des buses et la liste des pièces
// doivent voir la même limite que le découpage.
var LIMITE_IMPOSEE = null;
var VANNES_EN_PLUS_MAX = 12;

// Vidée à chaque plan : la marque et la pression changent d'un jardin à l'autre.
var BUSES_A_LA_PRESSION = {};

function decouper(){
  BUSES_A_LA_PRESSION = {};
  LIMITE_IMPOSEE = null;
  var source = Number(etat.pression) || 0;
  // **La première passe part TOUJOURS de la source**, sinon un appel précédent
  // laisserait sa pression derrière lui et deux plans identiques
  // différeraient selon ce qui a été calculé avant.
  pressionDeCalcul = null;
  var d = decouperUneFois();
  // Sans perte de réseau calculable (que du goutte-à-goutte) ou sans pression
  // connue, il n'y a rien à chercher : aucune buse ne dépend de la pression.
  if (!(source > 0) || !(pirePerteDeReseau(d) > 0)) return finirLePlan(decouperUneFois(true), source, true);

  var trouve = chercherUnPlan(source);
  if (trouve) return trouve;

  /* **UNE VANNE DE PLUS, TANT QUE LA PRESSION NE TIENT PAS** — sa règle du
     16 octobre 2026 : le moins de réseaux possible, mais *« il faut que les
     arroseurs se lèvent, sans exception »*. Le plafond de vitesse (1,53 m³/h
     en Ø25) retirait ce cas sans le dire ; sans lui, une source de 9 m³/h
     posait tout sur UNE vanne, qui ne laissait rien au bout. On retire donc
     de la charge à chaque vanne, une vanne à la fois, jusqu'à ce que toutes
     les têtes se lèvent. */
  var demande = d.demande;
  var deLaSource = limiteParVoie();
  var dejaLa = deLaSource > 0 ? Math.max(1, Math.ceil(demande / deLaSource - 1e-9)) : 1;
  for (var n = dejaLa + 1; demande > 0 && n <= dejaLa + VANNES_EN_PLUS_MAX; n++){
    LIMITE_IMPOSEE = demande / n * (1 + 1e-6);
    trouve = chercherUnPlan(source);
    if (trouve) return trouve;
  }
  LIMITE_IMPOSEE = null;
  // **Aucun plan ne tient au-dessus du plancher** : la pression ne suffit pas
  // à porter ce jardin. On rend le plan de la source, et il porte l'ALERTE.
  pressionDeCalcul = null;
  return finirLePlan(decouperUneFois(true), source, false);
}

/* Le meilleur plan à la limite d'une voie en cours : `null` si aucun ne tient
   au-dessus du plancher. */
function chercherUnPlan(source){
  // On essaie chaque pression de choix, de la source au plancher, et l'on ne
  // garde que les plans qui TIENNENT à la pression qui arrive vraiment au
  // dernier arroseur (les trois épreuves ci-dessous). Le réseau perd TOUJOURS au moins l'électrovanne (`perteDuReseau`) : aucune
  // pression au-dessus de la source moins cette perte ne peut arriver au bout,
  // on n'y cherche donc pas.
  var limite = limiteParVoie();
  // La vanne perd au moins ce que sa fiche donne au plus petit débit.
  var depart = Math.round((source - perteElectrovanne(0) + TOLERANCE_CHOIX) * 100) / 100;

  // Un plan à la pression de choix `p`, jugé à la pression qui arrive : `null`
  // s'il ne tient pas, sinon ce qui le classe.
  var evaluer = function(p, egales){
    pressionDeCalcul = p;
    var essai = decouperUneFois(egales);
    var arrive = source - amenee(essai).perte - pirePerteDeReseau(essai);
    var signature = essai.secteurs.length + '|' + essai.poses.map(function(x){ return x.buse ? x.buse.ref : ''; }).join(',');
    // Les portées ont été prises à `p` : à la pression qui arrive, chacune doit
    // porter au moins autant. Au-dessus de sa pression de référence, une
    // portée ne bouge plus (`porteeALaPression`) : quelques centièmes de moins
    // n'y enlèvent rien, et ce serait refuser un plan qui arrose.
    var tient = !essai.poses.some(function(x){
      return x.buse && porteeALaPression(x.buse, arrive) < x.portee - 0.01;
    });
    // **Et chaque tête SE LÈVE** — sa règle du 16 octobre 2026 : *« il ne faut
    // pas qu'on décide de mettre 5 arroseurs et qu'il n'y en ait que 4 qui se
    // lèvent »*. Ce qui arrive au dernier arroseur doit tenir la pression mini
    // de SA fiche ; jusque-là, une 5000 Plus se posait à 0,82 bar pour 1,7.
    if (tient && !essai.poses.every(function(x){ return seLeve(x.buse, arrive); })) tient = false;
    // Et il ne doit pas en arriver BEAUCOUP PLUS : les buses boiraient plus
    // que compté (√P), et une buse choisie à 2 bar peut sortir de sa plage à
    // 4,5. Un plan choisi bien sous ce qui arrive n'est pas le plan de ce
    // jardin. `SURPRESSION_ADMISE` laisse passer le saut de pression qui suit un
    // changement de buse ; au-delà, le plan est d'un autre jardin.
    var horsMarge = arrive > p + SURPRESSION_ADMISE;
    // Et chaque vanne doit encore tenir sous la limite d'une voie au débit
    // réel.
    var gonfle = arrive - p > TOLERANCE_CHOIX ? Math.sqrt(arrive / p) : 1;
    if (tient && limite > 0 && essai.secteurs.some(function(s){ return s.debit * gonfle > limite + 1e-9; })) tient = false;
    if (!tient) return { p: p, tient: false, signature: signature };
    return { d: essai, p: p, tient: true, horsMarge: horsMarge, signature: signature, arrive: arrive,
             vannes: essai.secteurs.length,
             gamme: essai.poses.reduce(function(t, x){ return t + (x.gamme || 0); }, 0),
             tetes: essai.secteurs.reduce(function(t, s){ return t + (s.points ? s.points.length : 0); }, 0),
             ecart: Math.abs(p - arrive) };
  };
  // Sa règle du 16 octobre : le moins de réseaux, puis la gamme la moins
  // chère, puis le moins d'arroseurs ; à égalité, le plus proche de ce qui
  // arrive.
  var retenu = null, secours = null;
  var garder = function(e){
    if (!e.tient) return;
    /* **Le secours, hors de la marge.** Quand le plan change de buse, la
       pression qui arrive peut sauter de plus de 0,2 bar au-dessus de celle
       qui choisit, et aucun plan ne tombe dans la marge. Le plan d'en dessous
       marche pourtant : ses portées tiennent, ses vannes aussi au débit réel.
       Le refuser donnait une alerte « pression trop basse » sur un jardin à
       1,4 bar (28 × 26 à 2 bar). On garde le plus proche de ce qui arrive, et
       il ne sert que si rien ne tient dans la marge. */
    if (e.horsMarge){
      if (!secours || e.ecart < secours.ecart) secours = e;
      return;
    }
    var r = retenu;
    if (!r || e.vannes < r.vannes || (e.vannes === r.vannes && (e.gamme < r.gamme ||
        (e.gamme === r.gamme && (e.tetes < r.tetes || (e.tetes === r.tetes && e.ecart < r.ecart)))))) retenu = e;
  };

  /* **De cinq en cinq centièmes, puis au centième là où quelque chose change.**
     Un plan coûtait jusqu'à 3,6 s quand chaque centième était essayé. Entre deux
     points voisins qui rendent le même plan, tenu ou non des deux côtés, il n'y
     a rien à trouver : on ne descend au centième qu'entre deux points qui
     diffèrent (une buse, un nombre de vannes, ou le verdict). */
  /* **Chaque pression s'essaie aussi en parts égales** (`partsEgales`), et
     c'est ce plan-là qui se juge, puisque c'est lui qui se pose. Mais le
     NOMBRE de vannes vient du remplissage : une coupe plus égale perd moins, et
     la laisser choisir lui ferait retenir des plans à une vanne de moins.
     N'essayer le partage qu'à la pression du plan retenu ne suffisait pas : il
     perd parfois un peu plus que le remplissage, ses portées ne tiennent plus à
     cette pression-là, et le remplissage restait (16 × 10 et 8 × 8, une pelouse
     coupée en 5 + 1 qui tenait seule sur une vanne). */
  var egaux = [];
  var essayer = function(p){
    var e = evaluer(p);
    garder(e);
    var eg = evaluer(p, true);
    if (eg.tient) egaux.push(eg);
    return e;
  };
  var grossiers = [];
  for (var p = depart; p >= PLANCHER_UTILE - 1e-9; p = Math.round((p - PAS_GROSSIER) * 1000) / 1000){
    grossiers.push(essayer(p));
  }
  for (var k = 0; k + 1 < grossiers.length; k++){
    var a = grossiers[k], b = grossiers[k + 1];
    if (a.tient === b.tient && a.signature === b.signature) continue;
    for (var q = Math.round((a.p - PAS_CHOIX) * 1000) / 1000; q > b.p + 1e-9; q = Math.round((q - PAS_CHOIX) * 1000) / 1000){
      essayer(q);
    }
  }
  // **Un plan où chaque pelouse partagée l'est à un arroseur près passe
  // devant tout autre**, même s'il coûte une vanne : sa règle des parts égales
  // (*« autant faire deux réseaux à 5, c'est plus safe »*), qui refuse aussi le
  // 5 + 1 qu'un remplissage fait pour gagner une vanne en mêlant deux pelouses.
  // Dans la marge d'abord, puis hors marge au plus près de ce qui arrive,
  // comme `garder`. Sans plan égal qui tienne, l'ancien choix reste : le plan
  // partagé aux vannes du plan retenu, sinon le remplissage.
  var aEgalite = function(e, c){
    return e.gamme < c.gamme || (e.gamme === c.gamme && (e.tetes < c.tetes || (e.tetes === c.tetes && e.ecart < c.ecart)));
  };
  var vraimentEgaux = egaux.filter(function(e){ return partageEgal(e.d); });
  var dansLaMarge = vraimentEgaux.filter(function(e){ return !e.horsMarge; });
  var egal = avecLaPression(dansLaMarge, function(e){ return e.arrive; }, aEgalite);
  if (!egal) vraimentEgaux.forEach(function(e){ if (!egal || e.ecart < egal.ecart) egal = e; });
  retenu = retenu || secours;
  var choisi = egal;
  if (!choisi && retenu){
    egaux.forEach(function(e){
      if (e.vannes === retenu.vannes && (!e.horsMarge || retenu.horsMarge) && (!choisi || aEgalite(e, choisi))) choisi = e;
    });
    choisi = choisi || retenu;
  }
  if (choisi){
    pressionDeCalcul = choisi.p;
    return finirLePlan(choisi.d, source, true);
  }
  return null;
}

/* **UNE VANNE DE PLUS DÈS QU'ELLE DONNE 0,1 BAR AU DERNIER ARROSEUR — sa règle
   du 23 novembre 2026.** Devant son 16 × 10 et 8 × 8 à 3 bar, trois plans : il
   a choisi les 3 vannes en 3504 (2,21 bar au bout) plutôt que les 2 vannes en
   5000 Plus (2,06), parce qu'il y a *« plus de pression au bout »*, et la
   limite : *« dès 0,1 bar gagné »*. Le moins de vannes reste le point de
   départ (sa règle du 16 octobre) ; chaque vanne de plus doit y ajouter
   0,1 bar, sans quoi elle ne vaut pas son prix. À nombre de vannes égal,
   `aEgalite` départage (la gamme, puis les têtes). */
var GAIN_PAR_VANNE = 0.1; // bar au dernier arroseur, pour une vanne de plus
function avecLaPression(plans, pression, aEgalite){
  var parVannes = {};
  plans.forEach(function(e){
    if (!parVannes[e.vannes] || aEgalite(e, parVannes[e.vannes])) parVannes[e.vannes] = e;
  });
  var choisi = null;
  Object.keys(parVannes).map(Number).sort(function(a, b){ return a - b; }).forEach(function(n){
    var e = parVannes[n];
    if (!choisi || pression(e) >= pression(choisi) + GAIN_PAR_VANNE * (n - choisi.vannes) - 1e-9) choisi = e;
  });
  return choisi;
}

/* Chaque pelouse sur plusieurs vannes y a-t-elle le même nombre de têtes, à
   une près ? Se lit dans `reseauDuPoint`, qui dit la vanne de chaque tête. */
function partageEgal(d){
  var parZone = {};
  Object.keys(d.reseauDuPoint || {}).forEach(function(cle){
    var zone = cle.split(':')[0], vanne = d.reseauDuPoint[cle];
    if (!parZone[zone]) parZone[zone] = {};
    parZone[zone][vanne] = (parZone[zone][vanne] || 0) + 1;
  });
  return Object.keys(parZone).every(function(zone){
    var n = Object.keys(parZone[zone]).map(function(v){ return parZone[zone][v]; });
    return n.length < 2 || Math.max.apply(null, n) - Math.min.apply(null, n) <= 1;
  });
}

/* Une tête se lève-t-elle à cette pression ? Sans pression mini relevée, on ne
   peut pas le dire : c'est non.

   **LE MINIMUM DE LA FICHE, COMME RAIN BIRD — sa décision du 23 novembre
   2026 au soir.** Il avait posé une marge le même jour : 2,0 bar au dernier
   arroseur pour la 3504 et la 5000 Plus, leur minimum plus 0,3. Devant ce
   qu'elle coûtait (à 2 bar au compteur, l'électrovanne mange 0,23 bar à elle
   seule, et plus aucun jardin de turbines ne passait), et devant la plage de
   Rain Bird (la 3504 de 1,7 à 3,8 bar, ses portées publiées à 1,7) : *« tu
   prends la règle de Rainbird, si c'est 1,7 bar et pas 2, tu prends leur
   règle »*. La marge, quand il y en a, vient de sa règle d'une vanne de plus
   dès qu'elle donne 0,1 bar au bout (`avecLaPression`). */
function seLeve(buse, pression){
  if (!buse) return true;
  var min = pressionMinDe(buse);
  return min !== null && pression >= min - 1e-9;
}

function finirLePlan(d, source, tient){
  /* **CE QU'ON AFFICHE VIENT DU PLAN RETENU, ET DE LUI SEUL.** Publier les
     pertes d'un plan intermédiaire à côté du plan retenu mettrait deux pertes
     d'amenée différentes dans le même écran, et c'est le pire des cas : on
     relit sans méfiance, on ne retombe pas sur ses pieds, et c'est toute la
     liste dont on doute. */
  d.perteAmenee = amenee(d).perte;
  d.perteReseau = pirePerteDeReseau(d);
  d.pressionAuxArroseurs = source > 0 ? source - d.perteAmenee - d.perteReseau : 0;
  // **Le raffinement a-t-il eu lieu ?** L'écran doit pouvoir le dire : un plan
  // calculé à la pression de la source et un plan calculé au pied du dernier
  // arroseur ne se valent pas, et le second est le seul qui engage.
  d.pressionRaffinee = pressionDeCalcul !== null;
  // Sous le plancher, aucune buse ne tient ses caractéristiques : c'est une
  // alerte, pas un ajustement. Elle se lit sur le plan RETENU.
  d.pressionTropBasse = source > 0 && (!tient || d.pressionAuxArroseurs < PLANCHER_UTILE ||
    !(d.poses || []).every(function(x){ return seLeve(x.buse, d.pressionAuxArroseurs); }));
  d.pressionDeChoix = pressionRetenue();
  return d;
}

/* ══ COMBIEN DE VANNES, ET QUELLES TÊTES SUR CHACUNE ═══════════════════════

   **Une seule coupe, pour le plan ET pour le choix des buses.** Jusqu'au
   16 octobre 2026, le choix des buses estimait les vannes en divisant le débit
   TOTAL par la limite d'une voie, comme si l'eau se partageait au litre près.
   Or un arroseur ne se coupe pas : six têtes à 0,78 m³/h sous une limite de
   1,53 ne tiennent pas à deux par vanne. L'estimation disait quatre vannes, le
   plan en posait six, et le choix gardait la grosse buse. Sur un balayage de
   1 190 pelouses, 26 perdaient ainsi une vanne de trop. Deux façons de compter
   les vannes avaient divergé (`CLAUDE.md` §3) ; il n'en reste qu'une.

   **On coupe AU POINT PRÈS, pas à la rangée.** Couper seulement entre rangées
   paraissait plus propre, jusqu'à ce que la pelouse avant le démente : sa
   rangée du milieu boit 1,77 m³/h à elle seule, au-dessus de la limite de
   1,53. Insécable, elle fabriquait un secteur en dépassement. Une rangée
   longue alimentée par deux vannes, une à chaque bout, est pourtant ce qu'on
   pose tous les jours.

   **Et l'on VISE l'équilibre au lieu de remplir à ras bord.** Remplir jusqu'à
   la limite donnait 9 têtes sur une vanne et 2 sur l'autre : juste au sens du
   débit, absurde au sens du chantier. On calcule donc d'abord combien de
   vannes il faudrait, puis on répartit autour de cette moyenne, en gardant la
   limite comme garde-fou dur, jamais franchi.

   `elements` : les têtes dans l'ordre où le tuyau les visite, chacune avec son
   `debit`. Rend les paquets, un par vanne, dans le même ordre. */
function couperEnVannes(elements, limite){
  var total = elements.reduce(function(s,x){ return s + x.debit; }, 0);
  var combien = limite > 0 ? Math.max(1, Math.ceil(total / limite)) : 1;
  var visee = total / combien;
  var paquets = [[]], debits = [0];
  elements.forEach(function(x){
    var i = paquets.length - 1;
    var trop = debits[i] + x.debit;
    var ouvrirUnAutre = paquets[i].length > 0 && (
      (paquets.length < combien && trop > visee + 1e-9) ||   // l'équilibre visé
      (limite > 0 && trop > limite + 1e-9)                   // le garde-fou dur
    );
    if (ouvrirUnAutre){ paquets.push([]); debits.push(0); i++; }
    paquets[i].push(x); debits[i] += x.debit;
  });
  return paquets;
}

/* ══ UNE PARCELLE SUR PLUSIEURS VANNES SE PARTAGE EN PARTS ÉGALES ══════════

   **Sa règle du 23 novembre 2026 :** *« à partir du moment où il doit y avoir
   deux réseaux d'arroseurs sur la même parcelle, ça sert à rien de faire un
   réseau à 6 arroseurs et un réseau à 4. Autant faire deux réseaux à 5. C'est
   plus safe. »* Le remplissage seul ne le tenait pas : il vise l'équilibre du
   GROUPE (toutes les pelouses du même matériel), et le reste tombait sur la
   dernière vanne. Sur 20 × 15 et 12 × 12, la seconde pelouse partait en 8 + 1.

   **Le nombre de vannes ne bouge pas : c'est le remplissage qui le donne**, et
   ce partage ne fait que redistribuer les têtes entre ces vannes. Il ne sert
   donc qu'au plan RETENU, jamais à la recherche du plan (`chercherUnPlan`) :
   une coupe plus égale perd moins, et la recherche y aurait trouvé des plans à
   une vanne de moins, donc moins de marge. C'est l'inverse de ce qu'il a
   demandé, et de sa réponse du même jour : *« pour être le plus safe possible,
   vaut mieux qu'il y ait 3 réseaux que 2 »*.

   Deux partages, dans cet ordre : chaque parcelle à part, puis le groupe entier
   quand le remplissage a mêlé deux parcelles sur une vanne pour en économiser
   une (sans quoi le reste repartait seul, 6 + 1 sur 15 × 15 et 12 × 6), et
   seulement entre arroseurs du même modèle. Le
   premier qui tient l'emporte. Chaque parcelle à part tient dès qu'elle garde
   le même nombre de vannes, aucune au-dessus de la limite. Le groupe entier
   tient s'il ne charge aucune vanne plus que le remplissage, ne mêle pas plus
   de parcelles, **et ne perd pas plus que le remplissage** : un balayage de
   1 800 jardins a montré que, sans cette condition, une vanne moins chargée
   pouvait courir plus loin (jusqu'à 0,17 bar de moins au dernier arroseur).
   Sinon le remplissage reste tel quel.

   `premier` : le numéro du premier réseau du groupe, pour le diamètre que
   chaque réseau a reçu (`tuyauDuReseau`). */
function partsEgales(elements, remplis, limite, premier){
  var parcelles = [];
  elements.forEach(function(x){
    var derniere = parcelles[parcelles.length - 1];
    if (derniere && derniere[0].zoneId === x.zoneId) derniere.push(x); else parcelles.push([x]);
  });
  var aPart = [];
  parcelles.forEach(function(pc){
    var seule = couperEnVannes(pc, limite);
    aPart = aPart.concat(egaliser(pc, seule.length, limite) || seule);
  });
  // Le groupe entier ne se repartage qu'entre arroseurs du même modèle : *« les
  // 3005 avec les 3005 ; s'il y a des 3005 et des 5000, tu peux pas diviser
  // 3005 et 5000 »* (23 novembre 2026). Sinon la vanne qui mêle deux pelouses
  // reste telle que le remplissage l'a faite.
  var unSeulModele = elements.every(function(x){ return x.modele === elements[0].modele; });
  // **Chaque parcelle sur ses vannes à elle passe d'abord**, dès que le nombre
  // de vannes ne change pas et qu'aucune ne dépasse la limite : 16 × 10 et
  // 8 × 8 en 5000 Plus, le remplissage coupait la première pelouse en 5 + 1
  // pour équilibrer le groupe, quand elle tenait seule sur une vanne. Sa marge
  // de 0,3 bar au dernier arroseur se vérifie ensuite sur le plan partagé
  // (`chercherUnPlan`), comme sur tout plan.
  if (aPart.length === remplis.length && !(limite > 0 && laPlusChargee(aPart) > limite + 1e-9)) return aPart;
  var groupe = unSeulModele ? egaliser(elements, remplis.length, limite) : null;
  if (groupe && groupe.length === remplis.length &&
      laPlusChargee(groupe) <= laPlusChargee(remplis) + 1e-9 &&
      melangees(groupe) <= melangees(remplis) &&
      pirePerteDesPaquets(groupe, premier) <= pirePerteDesPaquets(remplis, premier) + 1e-9) return groupe;
  return remplis;
}

/* La pire perte de ces vannes, comptée comme celle du plan (`perteDuReseau`). */
function pirePerteDesPaquets(paquets, premier){
  return paquets.reduce(function(pire, pq, k){
    var debit = pq.reduce(function(t,x){ return t + x.debit; }, 0);
    var p = perteDuReseau({ points: pq.map(function(x){ return x.pt; }), debitUnitaire: pq.length ? debit / pq.length : 0 }, premier + k);
    return p && p.total > pire ? p.total : pire;
  }, 0);
}

function laPlusChargee(paquets){
  return paquets.reduce(function(m, pq){
    return Math.max(m, pq.reduce(function(t,x){ return t + x.debit; }, 0));
  }, 0);
}

/* Combien de vannes arrosent plus d'une parcelle. */
function melangees(paquets){
  return paquets.filter(function(pq){
    return pq.some(function(x){ return x.zoneId !== pq[0].zoneId; });
  }).length;
}

/* Couper des têtes en `combien` vannes d'un seul tenant, au plus près de parts
   égales. **Le plus près se mesure aux écarts à la moyenne, au carré** : le
   plus gros paquet seul ne suffit pas à juger, car 3 + 3 + 3 + 1 et
   3 + 2 + 3 + 2 ont le même plus gros, et seul le second est égal. Rend null
   quand aucune coupe ne tient sous la limite. */
function egaliser(tetes, combien, limite){
  var n = tetes.length;
  if (combien <= 1 || combien > n) return null;
  var cumul = [0];
  tetes.forEach(function(x, i){ cumul.push(cumul[i] + x.debit); });
  var moyenne = cumul[n] / combien;
  var cout = [], coupe = [];
  for (var j = 0; j <= combien; j++){
    cout.push([]); coupe.push([]);
    for (var i = 0; i <= n; i++){ cout[j].push(Infinity); coupe[j].push(-1); }
  }
  cout[0][0] = 0;
  for (j = 1; j <= combien; j++){
    for (i = j; i <= n; i++){
      for (var m = j - 1; m < i; m++){
        if (cout[j-1][m] === Infinity) continue;
        var d = cumul[i] - cumul[m];
        if (limite > 0 && d > limite + 1e-9) continue;
        var c = cout[j-1][m] + (d - moyenne) * (d - moyenne);
        // À égalité, la coupe la plus tardive : les premières vannes prennent
        // l'arroseur de plus, comme le remplissage (5 + 4, et non 4 + 5).
        if (c <= cout[j][i] + 1e-12){ cout[j][i] = c; coupe[j][i] = m; }
      }
    }
  }
  if (cout[combien][n] === Infinity) return null;
  var paquets = [];
  for (i = n, j = combien; j > 0; j--){
    var debut = coupe[j][i];
    paquets.unshift(tetes.slice(debut, i));
    i = debut;
  }
  return paquets;
}

/* `egales` : vrai pour le plan retenu seul (`partsEgales`). */
function decouperUneFois(egales){
  var dispo = debitDisponible();
  var limite = limiteParVoie();
  var groupes = {}, ordre = [], poses = [];
  etat.zones.forEach(function(z){
    var p = poser(z);
    if (p.debit <= 0) return;
    // La clé du groupe ne contient que le matériel et la famille de plantes.
    // Un secteur est du câblage.
    //
    // **LA PLUVIOMÉTRIE N'EN FAIT PLUS PARTIE — sa décision du 23 août 2026 :**
    // *« ne prends pas en compte la pluviométrie »*. Elle y était depuis le
    // 17 août, et c'est LUI qui l'y avait mise (« ça ne se mélange jamais ») ;
    // c'est donc lui qui l'en retire, et il n'y a rien à rouvrir ici.
    //
    // **Ce que cela change, pour qui reprendra ce fichier.** Deux turbines de
    // buses différentes peuvent désormais partager une vanne. Elles versent
    // alors des millimètres/heure différents pour une même ouverture de vanne.
    // Il le sait, il arbitre à l'arrosage.
    //
    // **Aucune durée n'est calculée** (sa décision du 18 octobre 2026 : « on ne
    // donne pas les durées d'arrosage ni les périodes à arroser ») : les besoins
    // par saison, qui n'avaient aucune source venue de lui, sont retirés avec elles.
    //
    // **DEUX MODÈLES DE TURBINE NE PARTAGENT JAMAIS UNE VANNE — sa décision du
    // 23 novembre 2026**, devant 10 × 6 et 8 × 8 à 2 bar, où une vanne portait
    // deux 5000 Plus et trois 3504 : *« Non, jamais ensemble »*. Le modèle entre
    // donc dans la clé des turbines. Les buses d'un même modèle partagent
    // toujours une vanne (la décision du 23 août ci-dessus) ; les tuyères ont un
    // seul corps pour tout le jardin, et rien ne change pour elles.
    var clef = p.cle + '|' + TYPES[z.type].famille + (p.cle === 'turbine' ? '|' + modeleDe(p.m) : '');
    if (!groupes[clef]) { groupes[clef] = { zones:[], nomDeZone:{}, membres:[], debit:0, m:p.m, cle:p.cle }; ordre.push(clef); }
    groupes[clef].zones.push(z.nom || TYPES[z.type].nom);
    // **Le nom de chaque zone, retrouvable par son identifiant.** Un secteur ne
    // dessert pas forcément tout le groupe : il faut pouvoir nommer LES SIENNES.
    groupes[clef].nomDeZone[z.id] = z.nom || TYPES[z.type].nom;
    groupes[clef].membres.push({ zoneId: z.id, modele: modeleDe(p.m), points: p.points });
    groupes[clef].debit += p.debit;
    groupes[clef].nombre = (groupes[clef].nombre || 0) + p.nombre;
    if (p.m && p.m.buse && p.ecartEntreTetes > 0){
      poses.push({ ecartEntreTetes: p.ecartEntreTetes, portee: p.porteeReglee || p.m.portee, gamme: gammeDe(p.m),
                   buse: CATALOGUE.buses.filter(function(x){ return x.ref === p.m.ref; })[0] });
    }
    groupes[clef].forme = TYPES[z.type].forme;
  });

  // **`reseauxDeZone` : quelle zone est sur quelles vannes.** `reseauDuPoint`
  // ne répond que pour une TÊTE — et un massif n'en a aucune. Le plan ne
  // pouvait donc pas colorier la bande du goutte-à-goutte, alors que sa vanne
  // occupe bien une voie de la nourrice : on voyait « nourrice 3 voies » avec
  // deux couleurs au dessin, et rien ne disait où passait la troisième.
  // **LE GOUTTE-À-GOUTTE EST NUMÉROTÉ EN DERNIER — 18 octobre 2026.** Les
  // réseaux suivaient l'ordre des zones du croquis, alors que la nourrice qu'il
  // a validée met les voies de goutte-à-goutte à droite : un massif dessiné en
  // troisième était « réseau 3 » sur le plan et voie 4 dans le regard (*« sur le
  // plan tu as mis réseau 3 pour le goutte-à-goutte, sauf que pour la nourrice
  // il est sur le réseau 4 »*). Le réseau N est la voie N, partout.
  var gouttes = function(c){ return groupes[c].m.famille === 'Goutte-à-goutte'; };
  ordre = ordre.filter(function(c){ return !gouttes(c); }).concat(ordre.filter(gouttes));
  var secteurs = [], reseauDuPoint = {}, reseauxDeZone = {};
  var noterZone = function(zoneId, i){
    if (!reseauxDeZone[zoneId]) reseauxDeZone[zoneId] = [];
    if (reseauxDeZone[zoneId].indexOf(i) < 0) reseauxDeZone[zoneId].push(i);
  };
  ordre.forEach(function(clef){
    var g = groupes[clef];
    var premier = secteurs.length;
    // **UN SECTEUR NOMME LES ZONES QU'IL ARROSE, PAS CELLES DE SON GROUPE.**
    //
    // *Défaut révélé le 23 août 2026 par le retrait de la pluviométrie.* Tant
    // qu'elle coupait, un groupe ne portait qu'un modèle et se répartissait
    // presque toujours sur une seule zone : nommer le groupe entier revenait au
    // même. Depuis, deux pelouses de buses différentes tombent dans le même
    // groupe — et la coupe par points contiguës peut retomber exactement sur
    // leur limite. L'écran annonçait alors « Devant + Derrière » pour une vanne
    // qui n'arrose que « Devant ». Un plan qui nomme la mauvaise zone fait
    // creuser au mauvais endroit.
    var nommer = function(points){
      if (!points || !points.length) return g.zones.join(' + ');
      var vues = [];
      points.forEach(function(x){
        var nom = g.nomDeZone[x.zoneId];
        if (nom && vues.indexOf(nom) < 0) vues.push(nom);
      });
      return vues.length ? vues.join(' + ') : g.zones.join(' + ');
    };

    var ajouter = function(debit, combien, rang, points, membres){
      secteurs.push({
        // **`membres` porte le zoneId, `points` ne le porte pas.** Les têtes
        // rendues par `poser()` ne savent pas de quelle zone elles viennent :
        // c'est le découpage qui l'a noté, et lui seul peut nommer.
        nom: nommer(membres),
        part: combien > 1 ? rang + ' sur ' + combien : null,
        famille: g.m.famille,
        debit: debit,
        // **Les têtes du réseau, dans l'ordre où le tuyau les visite.** Sans
        // elles, la perte de charge de la ligne ne se calcule pas : il faut
        // savoir combien de mètres séparent chaque arroseur du suivant, et
        // quel débit passe encore dans ce tronçon-là.
        points: points || null,
        // Le débit unitaire d'une tête, pour la perte de son antenne Ø16.
        debitUnitaire: points && points.length ? debit / points.length : 0
      });
    };

    // **QUEL ARROSEUR EST SUR QUELLE VANNE** — ce que le découpage ne disait
    // pas jusqu'ici. Il comptait « il faut 4 secteurs » sans jamais dire
    // lesquels des arroseurs y étaient, et le plan ne pouvait donc pas les
    // colorier (sa demande du 17 août : « un petit plan avec le nombre de
    // réseaux, avec des couleurs différentes »).
    //
    // **La coupe se fait par RANGÉES CONTIGUËS, et elle REMPLIT jusqu'à la
    // limite** — deux choses, et chacune corrige un défaut.
    //
    // Contiguës : sur un chantier, une vanne dessert une bande d'un seul
    // tenant, pas un arroseur sur deux. Une coupe alternée donnerait le même
    // compte et un plan impossible à poser.
    //
    // Et remplie pour de vrai, au lieu de diviser le total en parts égales :
    // une première version annonçait deux secteurs « à 0,88 m³/h » quand la
    // coupe par rangées en mettait 7 d'un côté et 4 de l'autre. Le plan
    // montrait alors une répartition que la liste des secteurs démentait —
    // exactement la divergence que le §3 du dépôt interdit. Ici, le nombre de
    // secteurs SORT du remplissage : on ferme une vanne quand la rangée
    // suivante la ferait déborder.
    // Les têtes dans L'ORDRE DE POSE (rangée par rangée, et de gauche à droite
    // dans chaque rangée) : c'est `pointsDeLaPose` qui les engendre ainsi, et
    // c'est l'ordre dans lequel un tuyau les visiterait.
    var suite = [];
    g.membres.forEach(function(mb){
      if (!mb.points) return;
      mb.points.forEach(function(pt){ suite.push({ zoneId: mb.zoneId, modele: mb.modele, pt: pt, debit: pt.debit || 0 }); });
    });

    if (!suite.length){
      // Goutte-à-goutte : pas de têtes à répartir, la gaine se coupe où l'on
      // veut. La division en parts égales reste juste pour elle.
      var n = limite > 0 ? Math.max(1, Math.ceil(g.debit / limite)) : 1;
      for (var i=0;i<n;i++){
        ajouter(g.debit / n, n, i+1, null);
        g.membres.forEach(function(mb){ noterZone(mb.zoneId, premier + i); });
      }
      return;
    }

    // La coupe elle-même vit dans `couperEnVannes` : le choix des buses s'en
    // sert aussi, et deux façons de compter les vannes finiraient par diverger.
    var paquets = couperEnVannes(suite, limite);
    if (egales) paquets = partsEgales(suite, paquets, limite, premier);
    var debits = paquets.map(function(pq){ return pq.reduce(function(t,x){ return t + x.debit; }, 0); });
    paquets.forEach(function(pq, i){
      ajouter(debits[i], paquets.length, i+1, pq.map(function(x){ return x.pt; }), pq);
      pq.forEach(function(x){
        reseauDuPoint[x.zoneId + ':' + x.pt.x.toFixed(3) + ':' + x.pt.y.toFixed(3)] = premier + i;
        noterZone(x.zoneId, premier + i);
      });
    });
  });
  return { secteurs:secteurs, dispo:dispo, limite:limite, reseauDuPoint:reseauDuPoint, poses:poses,
           reseauxDeZone:reseauxDeZone,
           demande: etat.zones.reduce(function(s,z){ return s + poser(z).debit; }, 0) };
}

/**
 * La quantité, écrite comme il la lit — sa demande du 23 août 2026 :
 * *« pour le calcul des pièces, 13x et pas 13 u »*.
 *
 * **Le « u » ne disparaît pas du calcul, seulement de l'écran.** L'unité reste
 * dans les données (`{ q, u }`) : c'est elle qui distingue une pièce qu'on
 * compte d'un tuyau qu'on mesure, et le fournisseur ne commande pas
 * « 80x de PE Ø25 ». Ce qui change, c'est le mot affiché devant une pièce.
 *
 * **Une seule fonction pour les deux écrans** — la page publiée et
 * l'application. Deux façons d'écrire la même quantité finiraient par
 * diverger, et c'est ce que `CLAUDE.md` §3 interdit.
 */
function quantiteEcrite(q, u){
  return u === 'u' ? q + 'x' : q + ' ' + u;
}

function voiesProgrammateur(n){
  var tailles = [4,6,8,12,16,24];
  for (var i=0;i<tailles.length;i++) if (tailles[i] >= n) return tailles[i];
  return n;
}

/* Les couleurs des réseaux — les siennes en tête (bleu, vert, jaune),
   puis de quoi tenir au-delà sans que deux voisines se confondent. Le NUMÉRO
   reste écrit à côté : c'est lui qui identifie le réseau, la couleur ne fait
   que le retrouver d'un coup d'œil. */
var COULEURS_RESEAU = ['#2F6FB5','#3E8F4E','#D9A520','#B5502F','#7A4FA3','#1F8A8A','#B5417F','#6B7A2F'];
function couleurReseau(i){ return COULEURS_RESEAU[i % COULEURS_RESEAU.length]; }

/* ══ CE QUI MANQUE SE DIT SOUS LE PLAN ══════════════════════════════════════

   Sa règle : « ce qui n'est pas calculé se DIT à l'écran ». Depuis que les
   lignes provisoires sont retirées (16 octobre 2026), deux trous ne sont plus
   comblés par de l'inventé : une zone dont la marque n'a aucun matériel qui
   convienne, et une nourrice de plus de voies que ses fiches. Chacun rend sa
   phrase ; l'écran la pose avec les autres réserves. */
/* ══ LES SORTIES DU GOUTTE-À-GOUTTE, ses règles du 16 octobre 2026 ═══════

   *« Tous les 100 m on refait une sortie en 25 ou 32 »*, et *« 100 m max dans
   tous les cas »*, ligne comme boucle. Une zone a donc au moins une sortie par
   tranche de 100 m de tube, et au moins une par vanne qui la dessert : deux
   vannes n'alimentent pas le même bout de tube.

   À chaque sortie, ses pièces, mot pour mot :
   *« le coude taraudé 3/4" sur lequel on vient visser un T égal Palaplast
   diamètre 16 en 3/4" »*, et *« au-delà, le Ø25 continue, un té égal fait la
   nouvelle sortie »*. Sur une vanne de goutte-à-goutte, la dernière sortie
   ferme la ligne Ø25 ; chaque autre part d'un té égal. D'où, par vanne,
   autant de coudes taraudés que de sorties, et un té égal de moins.

   Ce qui se visse sur le coude dépend de SA réponse, posée par zone
   (*« est-ce qu'il veut qu'une seule ligne de goutte-à-goutte ? »*) :

   | `sortieGoutte` | la pose | les pièces Palaplast |
   |---|---|---|
   | 'boucle' | deux lignes, circuit fermé | le té MID6321, aucun bouchon |
   | 'deux-bouts' | une ligne partie d'un té, deux bouts | le té MID6321, deux bouchons MID6371 |
   | 'ligne' | une seule ligne ouverte | le coude MID6341, et un bouchon MID6371 au bout |
   | absente | la question n'a pas de réponse | rien, et le plan le dit |

   **Le coude pour une ligne seule** : sa réponse du 17 octobre 2026, « le
   coude ». Jamais de filtre : *« on ne pose jamais de filtre, jamais »*.

   **LE TUBE SE COMMANDE PAR COURONNES DE 50 M, ET CHAQUE RACCORD DE COURONNES
   PREND UNE JONCTION** — sa réponse du 17 octobre 2026 : *« prends la réf
   d'Aqua Plus, ça sera 50 m par 50 m, donc faut prévoir une jonction droite à
   chaque fois pour rajouter s'il y a plus que 50 m »*. Une ligne de 75 m prend
   donc une couronne entière, 25 m d'une seconde, et une jonction MID6301
   entre les deux. Le bout qui reste d'une couronne entamée sert à une autre
   ligne qu'il finit sans raccord ; il n'en recolle jamais deux, sinon une
   jonction manquerait (`couronnesDuTube`). */
var METRES_PAR_SORTIE = 100;
var RACCORD_LIGNE_SEULE = 'MID6341';
// Un massif de 100 m de large à 40 cm : 250 lignes. Au-delà, ce n'est plus un massif qu'on saisit.
var LIGNES_MASSIF_MAX = 250;
var SORTIES_GOUTTE = ['boucle', 'deux-bouts', 'ligne'];

function sortiesGoutte(d){
  var zones = [], sorties = 0, lignes = [];
  etat.zones.forEach(function(z){
    var p = poser(z);
    if (!p.m || p.m.type !== 'gaine' || !p.nombre) return;
    var deLaZone = (d.reseauxDeZone || {})[z.id] || [];
    var vannes = deLaZone.length || 1;
    // Le millionième retiré : 200 m font deux sorties, pas trois.
    var n = Math.max(Math.ceil(p.nombre / METRES_PAR_SORTIE - 1e-9), vannes);
    var reponse = SORTIES_GOUTTE.indexOf(z.sortieGoutte) >= 0 ? z.sortieGoutte : null;
    // **La vanne de chaque sortie**, pour que le plan trace le Ø25 jusqu'à elle
    // (21 octobre 2026) : les sorties d'une zone se répartissent sur ses vannes.
    var reseaux = [];
    for (var k = 0; k < n; k++) reseaux.push(deLaZone.length ? deLaZone[k % deLaZone.length] : undefined);
    zones.push({ id: z.id, nom: z.nom || TYPES[z.type].nom, sorties: n, reponse: reponse, reseaux: reseaux });
    sorties += n;
    // Chaque sortie porte sa part du tube de la zone : c'est une ligne, ou une
    // boucle, d'un seul tenant.
    for (var i = 0; i < n; i++) lignes.push(p.nombre / n);
  });
  var vannes = combienGoutteAGoutte(d);
  var c = couronnesDuTube(lignes);
  return { zones: zones, sorties: sorties, tesEgaux: Math.max(0, sorties - vannes),
           couronnes: c.couronnes, jonctions: c.jonctions };
}

/* Combien de couronnes, et combien de jonctions pour les raccorder. Chaque
   ligne prend ses couronnes entières, puis un bout ; les bouts se rangent dans
   les couronnes entamées, le plus long d'abord, sans jamais en couper un en
   deux. Une ligne de L mètres a donc ⌈L ÷ C⌉ − 1 jonctions, ni plus ni moins,
   C étant la longueur d'une couronne.

   **50 m ou 100 m, selon son fournisseur.** Sa règle du 16 octobre 2026 disait
   50 m (« ça sera 50 m par 50 m ») ; le 18 octobre il a demandé le choix, pour
   un fournisseur qui vend en couronnes de 100 m. Les deux seules longueurs
   acceptées sont celles-là : une autre valeur garde 50 m. */
var COURONNES_VENDUES = [50, 100];
function metresParCouronne(){
  return COURONNES_VENDUES.indexOf(Number(etat.couronne)) >= 0 ? Number(etat.couronne) : 50;
}
function couronnesDuTube(lignes){
  var pleines = 0, jonctions = 0, bouts = [];
  var METRES_PAR_COURONNE = metresParCouronne();
  lignes.forEach(function(l){
    // Le millionième retiré : 50 m tiennent dans une couronne, sans jonction.
    var entieres = Math.floor(l / METRES_PAR_COURONNE + 1e-9);
    var reste = l - entieres * METRES_PAR_COURONNE;
    if (reste < 1e-6) reste = 0;
    pleines += entieres;
    jonctions += Math.max(0, entieres + (reste ? 1 : 0) - 1);
    if (reste) bouts.push(reste);
  });
  var entamees = [];
  bouts.sort(function(a, b){ return b - a; }).forEach(function(b){
    for (var i = 0; i < entamees.length; i++){
      if (entamees[i] + b <= METRES_PAR_COURONNE + 1e-9){ entamees[i] += b; return; }
    }
    entamees.push(b);
  });
  return { couronnes: pleines + entamees.length, jonctions: jonctions };
}

function manquants(d){
  var phrases = [];
  var marque = nomDeMarque(marqueCourante());
  etat.zones.forEach(function(z){
    var p = poser(z);
    if (p.m) return;
    var quoi = p.cle === 'gaine' ? 'aucun tube de goutte-à-goutte'
             : p.cle === 'turbine' ? 'aucune turbine ' + marque
             : 'aucune tuyère ' + marque;
    phrases.push((z.nom || 'Une zone') + ' : ' + quoi + ' au catalogue, elle n’est pas arrosée.');
  });
  etat.zones.forEach(function(z){
    if (poser(z).tourIncomplet){
      phrases.push((z.nom || 'Une zone') + ' : sa buse ne fait pas le tour entier, elle ne se pose qu’aux coins et aux bords.');
    }
  });
  var sg = sortiesGoutte(d);
  sg.zones.forEach(function(zg){
    if (!zg.reponse){
      phrases.push(zg.nom + ' : une seule ligne de goutte-à-goutte ou une boucle ? Ses raccords ne sont pas comptés.');
    }
  });
  // La pression au bout du tube : ni sa pression mini, ni son diamètre
  // intérieur ne sont relevés (Aqua Plus 2026 p. 48 n'en dit rien). Le calcul
  // ne la vérifie donc pas, et ce silence se dit (§4 ter, règle 3).
  if (sg.zones.length){
    phrases.push('Goutte-à-goutte : la pression au bout des lignes n’est pas vérifiée, la fiche du tube Toro manque.');
  }
  var nourrices = d.secteurs.length ? CATALOGUE.voiesDesNourrices(d.secteurs.length) : [];
  if (!nourrices){
    phrases.push('Nourrice de ' + d.secteurs.length + ' voies : aucune fiche, ses pièces ne sont pas comptées.');
  } else if (nourrices.length > 1){
    // Sa règle du 23 novembre 2026 : deux nourrices, deux regards, un té sur l'amenée.
    var distance = etat.regards && Number(etat.regards.distance) > 0 ? Number(etat.regards.distance) : 0;
    phrases.push('Deux nourrices de ' + nourrices.join(' et ') + ' voies, chacune dans son regard' + (distance ? '.' : ' : le tuyau du té au second regard est à mesurer.'));
  }
  return phrases;
}

function listeMateriel(d){
  var lignes = [], compte = {}, modeles = {};
  // Le tracé du réseau latéral, sa règle du 17 août (planche 73) : un té
  // (« Départ »/« Milieu ») à chaque point sauf le dernier de sa rangée, qui
  // porte un coude (« Fin »). Et depuis le regard, plusieurs lignes
  // parallèles — un té de JONCTION à chaque rangée où le tronc continue vers
  // la suivante, mais RIEN à la dernière : le tuyau s'y courbe sans pièce à
  // couper. D'où, par secteur de `ny` rangées et `nombre` points au total :
  // (nombre − ny) tés de ligne, `ny` coudes de fin, (ny − 1) jonctions.
  var totalPointsReseau = 0, totalRangeesReseau = 0, totalJonctionsReseau = 0;
  etat.zones.forEach(function(z){
    var p = poser(z);
    if (!p.nombre || !p.m) return;
    // Compté par RÉFÉRENCE : c'est elle qui part chez le fournisseur, et elle
    // change quand il bascule de marque. Compter par type ferait commander
    // « des turbines » sans dire lesquelles.
    compte[p.m.ref] = (compte[p.m.ref] || 0) + p.nombre;
    modeles[p.m.ref] = p.m;
    if (p.ny){
      totalPointsReseau += p.nombre;
      totalRangeesReseau += p.ny;
      totalJonctionsReseau += Math.max(0, p.ny - 1);
    }
  });
  var totalArroseurs = 0, totalGaine = 0;
  Object.keys(compte).forEach(function(ref){
    var m = modeles[ref];
    if (m.type === 'gaine'){ totalGaine += compte[ref]; return; }
    totalArroseurs += compte[ref];
    lignes.push({ ref: m.ref,
                  nom: (m.marqueCle === 'generique' ? '' : m.marque + ' ') +
                       m.nom + 's ' + m.detail +
                       (m.colisage ? ', par ' + m.colisage : ''),
                  q: compte[ref], u:'u' });
  });
  if (totalGaine){
    var g = CATALOGUE.gaines[0];
    // Le libellé d'Aqua Plus, mot pour mot : c'est ce qu'il demande au comptoir.
    // Compté en couronnes, comme il le commande (`couronnesDuTube`).
    // La couronne choisie (50 ou 100 m). La référence d'Aqua Plus est celle de SA
    // couronne : sur une autre longueur, elle désignerait un autre produit.
    var parCouronne = metresParCouronne();
    lignes.push({ ref:g.ref, nom:g.nom + ', couronne de ' + parCouronne + ' m',
                  q: sortiesGoutte(d).couronnes, u:'u', sansReference: parCouronne !== g.colisage });
  }
  // **UN CORPS PAR ARROSEUR, MAIS LE CORPS DE SA FAMILLE.** Une tuyère prend
  // le corps qu'il a choisi à l'écran (10 cm sans option par défaut, sa
  // décision du 17 août) ; une turbine prend le corps de SA série — la buse
  // 0,75 du 3504 ne va que dans un corps 3504, il n'y a rien à trancher là
  // (`CATALOGUE.corpsDeLaBuse`).
  //
  // **Ce partage est né d'un défaut vu SUR L'ÉCRAN, pas d'un test.** Le jour
  // où les turbines sont devenues posables (sa règle du 17 août sur leur
  // débit), cette liste comptait encore un corps de TUYÈRE pour les 22
  // arroseurs du jardin — dont 11 turbines — et 22 coudes SBE en 1/2" quand
  // les turbines se raccordent en 3/4". Les suites étaient toutes vertes :
  // aucune ne regardait le corps par famille. C'est la capture qui l'a montré,
  // la cinquième fois dans ce dépôt (§5).
  //
  // Sans corps enregistré pour la marque courante, on ne compte rien plutôt
  // que de compter un corps qui n'existe pas dans son catalogue.
  var parCorps = {}, corpsDe = {};
  Object.keys(compte).forEach(function(ref){
    var m = modeles[ref];
    if (m.type === 'gaine') return;
    var c = m.type === 'turbine' ? CATALOGUE.corpsDeLaBuse(m.buse) : corpsCourant();
    if (!c) return;
    parCorps[c.ref] = (parCorps[c.ref] || 0) + compte[ref];
    corpsDe[c.ref] = c;
  });
  Object.keys(parCorps).forEach(function(cref){
    var c = corpsDe[cref];
    // Une virgule, jamais un tiret entre deux mots (sa règle du 22 septembre 2026).
    lignes.push({ ref:c.ref, nom:c.nom + ', ' + c.detail, q: parCorps[cref], u:'u' });
  });
  // « Sous les arroseurs il faut obligatoirement des coudes SBE, choisis-les
  // en fonction des diamètres, un à chaque fois par arroseur » — sa consigne
  // du 17 août. Le taraudage vient du CORPS posé, pas du hasard : un 1800 se
  // raccorde en 1/2", un PGP Ultra en 3/4". Un jardin qui mêle turbines et
  // tuyères porte donc les DEUX diamètres, chacun pour sa part — c'est
  // exactement ce que la version précédente ne savait pas faire.
  var parFiletage = {};
  Object.keys(parCorps).forEach(function(cref){
    var f = corpsDe[cref].filetage;
    if (f) parFiletage[f] = (parFiletage[f] || 0) + parCorps[cref];
  });
  //
  // **UN PRODUIT, UNE LIGNE — et c'est la suite de sa consigne du 18 août.**
  // Les deux SBE portaient « (haut, au corps) » et « (bas, sur la ligne) » :
  // l'emploi de la pièce, pas sa désignation. Les retirer sans plus aurait
  // produit DEUX lignes identiques dès qu'un corps est en 3/4" (les grosses
  // turbines) — même référence en haut et en bas —, ce qui se lit comme un
  // défaut de comptage. On additionne donc par RÉFÉRENCE : il commande un
  // produit et une quantité, pas un emplacement.
  var parSbe = {}, ordreSbe = [];
  var noterSbe = function(coude, q){
    if (!coude) return;
    if (!parSbe[coude.ref]) { parSbe[coude.ref] = { c: coude, q: 0 }; ordreSbe.push(coude.ref); }
    parSbe[coude.ref].q += q;
  };
  Object.keys(parFiletage).forEach(function(f){
    noterSbe(CATALOGUE.coudes.filter(function(c){ return c.filetage === f; })[0], parFiletage[f]);
  });
  // **Un DEUXIÈME SBE, celui du bas** — sa planche du 17 août sur le réseau
  // latéral : chaque arroseur (départ, milieu ou fin de ligne) porte 1 SBE
  // 3/4" au raccord de tuyauterie, TOUJOURS 3/4" quel que soit le corps —
  // c'est le té ou le coude de la ligne qui impose ce diamètre, pas le corps.
  // Ce raccord-là ne manque à aucun arroseur, contrairement au té/coude de
  // ligne qui dépend du TRACÉ (voir plus bas) : compté ici sans attendre.
  if (totalArroseurs){
    var sbeBas = CATALOGUE.coudes.filter(function(c){ return c.filetage === '3/4'; })[0];
    // Même RÉFÉRENCE que le SBE du haut quand le corps est aussi en 3/4"
    // (grosses turbines) : c'est exactement pourquoi les deux emplois
    // s'additionnent au lieu de faire deux lignes.
    noterSbe(sbeBas, totalArroseurs);
    // « Environ 2 m de PEBD rigide Ø16 » entre la ligne et l'arroseur, par
    // position — sa valeur, pas une supposition. Approximative comme elle
    // l'a donnée : elle varie selon la profondeur réelle de pose.
    var pebd = CATALOGUE.piecesReseau['pebd16'];
    // Le « (~2 m par arroseur) » qui suivait a été retiré le 18 août, même
    // consigne que pour les tés : c'est la règle du COMPTE, pas la désignation
    // de la pièce. Elle reste écrite juste au-dessus, où elle sert.
    lignes.push({ ref:'pebd16', nom:pebd.nom, q: totalArroseurs * 2, u:'ml' });
  }
  // Les SBE, une fois les DEUX emplois comptés : une ligne par référence.
  ordreSbe.forEach(function(ref){
    var e = parSbe[ref];
    lignes.push({ ref: ref, nom: e.c.nom + ', ' + e.c.detail, q: e.q, u:'u' });
  });
  // **Le tracé du réseau latéral — comptable depuis sa réponse du 17 août
  // (planche 73) : « c'est le B », plusieurs lignes parallèles, avec sa
  // correction sur le té et le coude.** Un té à chaque point de ligne sauf le
  // dernier de sa rangée (qui porte le coude de fin), et une jonction par
  // rangée où le tronc continue au-delà — jamais à la dernière, qui se courbe
  // sans pièce à couper.
  //
  // **CE QUI EST COMPTÉ SE DIT ; POURQUOI, NON — sa consigne du 18 août.** Les
  // lignes portaient « (départ/milieu de ligne) », « (fin de ligne) »,
  // « (jonction, non taraudé) » : *« ce sont des données pour toi, pour que tu
  // comprennes les endroits où doit y avoir des tés et les autres où c'est des
  // tés taraudés. Mais pour l'utilisateur, il n'a pas besoin de ces infos-là.
  // Donc tu peux les supprimer, mais tu les gardes pour toi. »*
  //
  // Il commande ces pièces chez son fournisseur : la désignation doit être
  // celle du catalogue, rien de plus. Le raisonnement reste ici, où il sert —
  // le supprimer, c'est le reperdre à la prochaine conversation.
  //
  // **Les références, elles, ne changent pas.** Deux lignes ne peuvent pas se
  // confondre une fois le commentaire retiré : le té de ligne est taraudé
  // (25×3/4"×25), la jonction ne l'est pas (25×25×25), et le coude de fin est
  // un coude. Ce sont trois produits différents, pas trois emplois d'un même.
  // Les sorties du goutte-à-goutte prennent les MÊMES pièces Ø25 que les
  // lignes d'arroseurs : un coude taraudé par sortie, un té égal par sortie
  // qui n'est pas la dernière de sa vanne (`sortiesGoutte`). Une référence, une
  // ligne : elles s'additionnent à celles des arroseurs.
  var sg = sortiesGoutte(d);
  var coudesDeLigne = totalRangeesReseau + sg.sorties;
  var jonctions = totalJonctionsReseau + sg.tesEgaux;
  if (totalPointsReseau || sg.sorties){
    var teLigne = CATALOGUE.piecesReseau['te-taraude-25-34-25'];
    var coudeLigne = CATALOGUE.piecesReseau['coude-taraude-25-34'];
    var totalTesLigne = totalPointsReseau - totalRangeesReseau;
    if (totalTesLigne > 0) lignes.push({ ref:'te-taraude-25-34-25', nom: teLigne.nom, q: totalTesLigne, u:'u' });
    lignes.push({ ref:'coude-taraude-25-34', nom: coudeLigne.nom, q: coudesDeLigne, u:'u' });
    if (jonctions > 0){
      var jonction = CATALOGUE.piecesReseau['te-25-25-25'];
      lignes.push({ ref:'te-25-25-25', nom: jonction.nom, q: jonctions, u:'u' });
    }
  }
  // Ce qui se visse sur le coude, selon sa réponse par zone.
  var palaplast = {};
  var noterPalaplast = function(ref, q){ if (ref && q > 0) palaplast[ref] = (palaplast[ref] || 0) + q; };
  sg.zones.forEach(function(zg){
    if (zg.reponse === 'boucle') noterPalaplast('MID6321', zg.sorties);
    if (zg.reponse === 'deux-bouts'){ noterPalaplast('MID6321', zg.sorties); noterPalaplast('MID6371', 2 * zg.sorties); }
    if (zg.reponse === 'ligne'){ noterPalaplast(RACCORD_LIGNE_SEULE, zg.sorties); noterPalaplast('MID6371', zg.sorties); }
  });
  // Les jonctions entre couronnes, quelle que soit la pose.
  noterPalaplast('MID6301', sg.jonctions);
  ['MID6321', 'MID6341', 'MID6352', 'MID6301', 'MID6371'].forEach(function(ref){
    if (!palaplast[ref]) return;
    var x = CATALOGUE.pieceAjoutable(ref);
    lignes.push({ ref: ref, nom: x.nom, q: palaplast[ref], u:'u' });
  });
  if (d.secteurs.length){
    // **Sa fiche de nourrice, ou rien.** Électrovanne, regard, clarinette,
    // programmateur : tout ce qu'il a relevé dans le regard, avec les VRAIES
    // références. Au-delà de ses six fiches, les lignes génériques qui
    // tenaient la place sont retirées (16 octobre 2026) : le plan dit qu'il
    // manque la fiche (`manquants`), il ne la compose pas.
    // Une nourrice, ou deux au-delà de six voies (`fichesNourrices`, 23 novembre 2026).
    var fiche = CATALOGUE.fichesNourrices(d.secteurs.length, combienGoutteAGoutte(d));
    if (fiche){
      fiche.pieces.forEach(function(x){
        var p = CATALOGUE.piece(x.ref);
        if (!p) return;
        lignes.push({ ref:x.ref, nom:(p.marque ? p.marque + ' ' : '') + p.nom, q:x.q, u:'u' });
      });
    }
    // Pièces de tête de réseau, pas du regard : jamais dans une fiche de
    // nourrice, toujours présentes.
    //
    // **LE DISCONNECTEUR NE FIGURE PLUS — sa décision du 18 août :** *« le
    // disconnecteur, tu peux le supprimer à tout jamais, je n'en mets
    // jamais. »* La liste sert à commander ce qu'IL pose ; y laisser une pièce
    // qu'il écarte à chaque chantier, c'est lui faire décompter une ligne à
    // chaque commande. Ne pas le remettre « par prudence » : la question a été
    // posée et tranchée, et ce commentaire existe pour éviter qu'on la
    // rouvre.
    /* ══ LE RÉDUCTEUR EST POUR LE GOUTTE-À-GOUTTE, ET POUR LUI SEUL ══════════

       **ET C'EST SON « RÉGULATEUR DE PRESSION FF 3/4" », DEPUIS LE 16 OCTOBRE
       2026.** Sa fiche de nourrice le pose déjà sur chaque voie de
       goutte-à-goutte (`ficheNourrice`). La ligne « Réducteur de pression »
       ci-dessous, générique et sans référence, le comptait une seconde fois ;
       elle est retirée sur sa consigne : *« garde celui-là ! Régulateur de
       pression FF 3/4" »*. Le récit qui suit dit pourquoi la pièce existe.

       **Sa règle du 22 août 2026, en deux temps.** Il était d'abord facturé
       d'office sur chaque chantier — une pièce que j'avais posée sans source
       (`source:'provisoire'`). Sa notice Rain Bird m'a fait le conditionner à
       la pression : *« if pressure is greater than 80 psi (5,5 bar), install a
       pressure regulator »*. Faux aussi, et il l'a corrigé aussitôt :
       **« non, remets-le, il est utilisé pour le goutte-à-goutte seulement »**.

       C'est son métier qui parle, et la notice de la vanne ne pouvait pas le
       dire : une gaine de goutteurs travaille à basse pression — une bien plus
       basse que ce qu'un réseau d'arroseurs demande. Sans réducteur, les
       goutteurs se déboîtent ou débitent n'importe quoi. La pression de la
       SOURCE n'y change rien : même à 3 bar, le goutte-à-goutte en a besoin ;
       même à 6, un réseau de turbines n'en veut pas.

       **La leçon vaut au-delà de cette pièce.** Une notice de constructeur dit
       ce que le MATÉRIEL supporte, jamais ce que le CHANTIER exige. Prendre
       l'une pour l'autre a retiré du devis une pièce qui devait y être. */
    if (etat.sonde){
      var sonde = CATALOGUE.materiel.filter(function(x){ return x.regle === 'option'; })[0];
      if (sonde) lignes.push({ ref:sonde.ref, nom:sonde.nom, q:1, u:'u' });
    }
  }
  return lignes;
}

/* Combien des voies de CE jardin alimentent une zone goutte-à-goutte : c'est
   ce qui décide de la fiche RÉELLEMENT posée (`CATALOGUE.ficheNourrice`). */
function combienGoutteAGoutte(d){
  return d.secteurs.filter(function(s){ return s.famille === 'Goutte-à-goutte'; }).length;
}

/* ═══════════════════════════════════════════════════════════════════════════
   LA PORTE D'ENTRÉE DU CÔTÉ SERVEUR — ajoutée le 20 août 2026.

   Le calcul ci-dessus travaille sur un `etat` global : c'est ce qu'il fallait
   pour une page où chaque frappe recalcule tout. L'application, elle, appelle
   une fonction et reçoit un résultat.

   `calculerPlan` fait le pont, et rien de plus : elle POSE l'état, appelle le
   découpage et la liste de matériel qui existent déjà, et rend ce qu'ils
   rendent. **Aucune règle n'est réécrite ici** — c'est tout l'intérêt de
   reprendre ce fichier au lieu d'en écrire un second.

   Elle restaure l'état d'origine en sortant : deux appels de suite ne doivent
   pas se contaminer, et sur un serveur ils sont concurrents.
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * @param {{seau?:number, temps?:number, pression?:number, compteur?:string,
 *          marque?:string, corps?:string, sonde?:boolean,
 *          zones:Array<{id?:number,type:string,nom?:string,L?:number,l?:number,ml?:number,
 *                       x?:number,y?:number}>,
 *          amenee?:number, regardVersZone?:number}} entree
 */
export function calculerPlan(entree) {
  const avant = etat;
  try {
    etat = {};
    Object.keys(DEFAUTS).forEach(function (k) { etat[k] = DEFAUTS[k]; });
    Object.keys(entree).forEach(function (k) { if (entree[k] !== undefined) etat[k] = entree[k]; });
    // Chaque zone a besoin d'un identifiant : c'est par lui que le découpage
    // dit quelle zone est sur quelle vanne.
    etat.zones = (entree.zones || []).map(function (z, i) {
      return Object.assign({}, z, { id: z.id !== undefined ? z.id : i + 1 });
    });

    const d = decouper();
    return {
      debitDisponible: debitDisponible(),
      secteurs: d.secteurs,
      demande: d.demande,
      limite: d.limite,
      // **Ce que le trajet mange, du compteur au dernier arroseur.** C'est le
      // chiffre qui manquait : sans lui, un plan pouvait espacer ses arroseurs
      // sur une portée que la pression réelle ne leur donne pas.
      perteAmenee: d.perteAmenee,
      perteReseau: d.perteReseau,
      pressionAuxArroseurs: d.pressionAuxArroseurs,
      pressionRaffinee: d.pressionRaffinee,
      pressionTropBasse: d.pressionTropBasse,
      // **La pression à laquelle les buses ont été CHOISIES.** Elle ne doit
      // jamais dépasser `pressionAuxArroseurs` : sinon les portées retenues
      // sont celles d'une pression qui n'arrive pas (§467).
      pressionDeChoix: d.pressionDeChoix,
      reseauxDeZone: d.reseauxDeZone,
      voies: voiesProgrammateur(d.secteurs.length),
      couleurs: d.secteurs.map(function (_, i) { return couleurReseau(i); }),
      // **UNE RÉFÉRENCE, OU RIEN** (sa consigne du 22 août : « tu ne dois
      // surtout pas inventer de prix ni de référence »). La clé interne reste
      // dans `ref` — les contrôles s'en servent pour identifier une ligne —
      // mais `reference` ne porte que ce qui a été RELEVÉ sur ses documents.
      // C'est `reference` que l'écran montre, et rien d'autre.
      materiel: listeMateriel(d).map(function (l) {
        return Object.assign({}, l, { reference: l.sansReference ? null : CATALOGUE.referenceDe(l.ref) });
      }),
      manquants: manquants(d),
      // **Les sorties du goutte-à-goutte, comptées une fois.** La liste de
      // l'application lit ses raccords Ø25 sur le plan dessiné, et le massif n'y
      // a pas de tête : sans ce compte, elle perdait le coude taraudé de chaque
      // sortie et le té égal des suivantes (18 octobre 2026).
      goutteAGoutte: (function () { var sg = sortiesGoutte(d); return { sorties: sg.sorties, tesEgaux: sg.tesEgaux }; })(),
      amenee: amenee(d),
      // **L'ESTIMATION DE PORTÉE SE DIT** (`CLAUDE.md` §4). Le débit corrigé
      // est de la physique ; la portée, elle, suit un exposant qui n'est pas
      // relevé de ses catalogues. Quand il a servi — c'est-à-dire quand la
      // pression du chantier est SOUS celle du catalogue —, l'écran le
      // signale plutôt que de rendre une portée comme un fait.
      porteeEstimee: etat.zones.some(function (z) {
        const m = poser(z).m;
        return Boolean(m && m.porteeCatalogue && m.portee < m.porteeCatalogue - 0.001);
      }),
      pression: Number(etat.pression) || 0,
      // **OÙ SONT LES ARROSEURS, ET SUR QUELLE VANNE** — ajouté le 23 août 2026
      // pour que le plan puisse enfin se DESSINER dans l'application.
      //
      // Tout était déjà calculé : `poser()` engendre les points depuis le
      // 17 août, `decouper()` sait depuis le 19 lequel va sur quelle vanne.
      // Rien ne SORTAIT, et le plan restait un dessin fait à la main dans les
      // maquettes, aux cotes de son jardin du 21 août. Ajouter un second calcul
      // des positions aurait fabriqué la divergence que `CLAUDE.md` §3
      // interdit : c'est donc une simple mise au jour.
      dessin: dessinDesZones(d),
    };
  } finally {
    etat = avant;
    // **La pression de calcul est une globale, et elle doit mourir avec
    // l'appel.** Sans ce reset, un second appel poserait ses buses à la
    // pression du jardin précédent tant que `decouper` n'a pas repassé — et
    // sur un serveur, deux artisans calculent en même temps.
    pressionDeCalcul = null;
  }
}

/**
 * Les zones à leur place sur le terrain, avec leurs têtes et leurs réseaux.
 *
 * **Les points remontent en coordonnées ABSOLUES.** `poser()` les rend relatifs
 * au coin de la zone — ce qui suffit pour compter, jamais pour dessiner : deux
 * pelouses auraient alors des arroseurs aux mêmes coordonnées et se
 * superposeraient. Le décalage se fait ici, une seule fois, et le tracé n'a
 * plus à savoir qu'il a existé.
 *
 * **`x` et `y` valent zéro quand le croquis ne les donne pas**, et l'écran
 * refuse alors de dessiner plutôt que d'empiler les zones à l'origine — un plan
 * faux est pire qu'un plan absent (`CLAUDE.md` §4 bis).
 */
function dessinDesZones(d){
  var sg = sortiesGoutte(d);
  return etat.zones.map(function(z){
    var zg = sg.zones.find(function(x){ return x.id === z.id; });
    var p = poser(z);
    var ox = Number(z.x) || 0, oy = Number(z.y) || 0;
    return {
      id: z.id,
      nom: z.nom || TYPES[z.type].nom,
      type: z.type,
      x: ox, y: oy, L: Number(z.L) || 0, l: Number(z.l) || 0,
      /** 'turbine', 'tuyere' ou 'gaine' — c'est elle qui décide de la forme dessinée. */
      cle: p.cle,
      modele: p.m ? p.m.nom : null,
      buse: p.m ? (p.m.detail || null) : null,
      // La portée RÉGLÉE : celle de la buse, ou moins si elle est bridée à la
      // vis. C'est le chiffre que le poseur règle sur le terrain.
      portee: p.m ? (Number(p.porteeReglee || p.m.portee) || 0) : 0,
      bridee: Boolean(p.m && p.porteeReglee && p.porteeReglee < p.m.portee - 0.01),
      // **Les sorties du goutte-à-goutte, une par vanne qui l'alimente au moins**
      // (`sortiesGoutte`) : le réseau de chacune. Le plan trace le Ø25 jusqu'à
      // elles ; sans cela, aucun tuyau n'allait vers un massif (21 octobre 2026).
      sorties: zg ? zg.reseaux : [],
      // Les mètres de tube de la zone : sans eux, l'écran ne disait pas si une
      // couronne de 50 m suffit (sa question du 21 octobre 2026).
      metresDeTube: p.m && p.m.type === 'gaine' ? (p.nombre || 0) : 0,
      points: (p.points || []).map(function(pt){
        return {
          x: ox + pt.x, y: oy + pt.y,
          // La clé est celle que `decouper()` a posée : elle se lit sur les
          // coordonnées RELATIVES, celles d'avant le décalage.
          reseau: d.reseauDuPoint[z.id + ':' + pt.x.toFixed(3) + ':' + pt.y.toFixed(3)]
        };
      })
    };
  });
}

export { quantiteEcrite, ECARTS_GOUTTE, lignesPourEcart, sensDesLignes };

/** Les marques et les corps proposés — pour les menus de l'écran. */
export function optionsCatalogue() {
  return {
    marques: CATALOGUE.marques.filter(function (m) { return !m.cache; }),
    corps: CATALOGUE.corps,
  };
}
