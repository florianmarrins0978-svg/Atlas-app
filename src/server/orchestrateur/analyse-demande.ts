// Segmente un texte libre (dictée, demande client, e-mail collé) en éléments
// exploitables.
//
// **Ce que cette fonction a détruit, et qu'elle ne doit plus détruire.** Le
// patron a écrit trois lignes :
//
//     Taille de haie laurier 20 m linéaires
//     Abattage chêne mort, couper le bois en 50 cm fendre laisser sur place
//     Estimation 2 jours 2 hommes broyeur plus camion plus fendeuse
//
// et l'écran lui a rendu UNE prestation — « Taille de haie laurier 20 m
// linéaires⏎Abattage chêne mort » — aucun matériel, aucune gestion de déchets.
// Deux fautes, toutes deux silencieuses :
//
// 1. le découpage ignorait les retours à la ligne, alors qu'une dictée met
//    naturellement un élément par ligne : deux prestations se retrouvaient
//    collées dans un même libellé ;
// 2. un segment contenant la durée ou l'équipe était **jeté en entier**. Sa
//    troisième ligne portait tout son matériel — broyeur, camion, fendeuse —
//    et il a disparu sans laisser de trace, pas même un « non détecté ».
//
// D'où la règle qui gouverne ce fichier : **rien de ce qui a été dicté ne
// disparaît**. Un mot qu'on ne sait pas classer ressort dans une prestation à
// vérifier, jamais dans le vide. `scripts/test-analyse-dictee.ts` l'éprouve mot
// à mot sur la dictée ci-dessus.
//
// La reconnaissance métier réelle reste le travail du catalogue
// (RechercherPrestation) et, à terme, d'un vrai modèle de langage — ces
// heuristiques ne comprennent rien, elles se contentent de ne rien perdre.

import { SUITE_DE_MOTS_NOMBRES } from "../../lib/nombres-dictes";
import { dureeDite, DE_TRAVAIL, LIEN_DE_FOURCHETTE, UNITE_DITE } from "../../lib/disponibilites";

// Vocabulaire de matériel. Il était celui d'un plaquiste (plaque, rail, colle,
// enduit) dans une application faite pour un élagueur : « broyeur », « camion »
// et « fendeuse » n'y figuraient pas, et l'écran affichait « Rien de détecté
// dans la dictée » en face de trois machines nommées.
//
// Les unités (m², kg, litre) en ont été retirées : une unité n'est pas un
// matériel. « Taille de haie 20 m² » finissait classée en matériel.
export const MOTS_MATERIEL =
  /broyeur|camion|fendeuse|tron[çc]onneuse|nacelle|remorque|rogneuse|d[ée]broussailleuse|souffleur|taille[- ]haies?|[ée]lagueuse|perche|treuil|grue|mini[- ]?pelle|chargeuse|plateau|[ée]chelle|harnais|corde|plaque|sac|rail|montant|carrelage|colle|joint|enduit|vis|profil/i;

export const MOTS_AMBIGUS = /environ|peut[- ]être|je pense|sans doute|à confirmer/i;

// Les mots d'un nombre viennent de la lecture commune : la liste d'ici
// s'arrêtait à dix, et « douze jours » n'était pas une durée (19 décembre 2026).
const NOMBRE = `(?:\\d+|${SUITE_DE_MOTS_NOMBRES})`;

// Les frontières de mot ne sont pas décoratives. Sans elles, `jours?` se
// déclenchait à l'intérieur de « journée » : « Une journée » était lu comme la
// durée « Une jour », et le segment amputé laissait une prestation nommée
// « née ». Trouvé par l'invariant de non-perte, pas à la relecture.
//
// « journée » et « semaine » sont des durées que le patron dicte réellement, et
// « journ[ée]e » passe avant « jour » : une alternative plus courte placée
// devant gagnerait la course et remettrait le défaut.
//
// « de travail » fait partie de la durée : coupée avant, elle restait en
// prestation, et « 15 jours de travail » se relisait comme « quinze jours »,
// l'expression qui veut dire deux semaines (`dureeDite`, sa décision du
// 20 décembre 2026).
//
// L'unité, le lien d'une fourchette et « de travail » sont ceux de la lecture
// d'une durée (`disponibilites.ts`) : une liste écrite ici ne gardait que
// « à », et « entre 10 et 15 jours » devenait « 15 jours », puis deux semaines.
export const REGEX_DUREE = new RegExp(
  `\\b(?:entre\\s+)?${NOMBRE}\\s*(?:${LIEN_DE_FOURCHETTE}\\s*${NOMBRE}\\s*)?(?:demi[- ])?${UNITE_DITE}\\b(?:\\s+de\\s+jours\\b)?(?:\\s+${DE_TRAVAIL}\\b)?`,
  "i"
);
const DUREES = new RegExp(REGEX_DUREE.source, "gi");
export const REGEX_EQUIPE = new RegExp(`\\b${NOMBRE}\\s*(?:hommes?|ouvriers?|gars|personnes?)\\b`, "i");

// Séparateurs de segments.
//
// Le retour à la ligne compte autant que la ponctuation : c'est la façon dont
// on écrit une liste sur un téléphone, et c'était le premier oubli.
//
// « plus » et « et » séparent aussi — « broyeur plus camion plus fendeuse » est
// une énumération dictée, pas un nom de machine.
//
// La virgule et le point ne coupent PAS entre deux chiffres : « 1,5 m » et
// « 1.5 m » restent entiers. Le découpage précédent en faisait « 1 » et « 5 m »,
// et la quantité se perdait.
const SEPARATEURS = /\r?\n|;|(?<!\d)[,.]|[,.](?!\d)|\s+(?:plus|et)\s+/i;

// **Le « et » d'un nombre dit en lettres ne sépare rien** : « vingt et un
// jours » laissait « vingt » et « un jours » en prestations (19 décembre
// 2026). Il se marque avant la découpe, d'un caractère que personne ne dicte,
// et la marque part ensuite. Ce qu'est un nombre en lettres, c'est la lecture
// commune qui le dit (`SUITE_DE_MOTS_NOMBRES`).
const MARQUE_DU_NOMBRE = "\u0000";
const SUITE_DE_NOMBRES = new RegExp(SUITE_DE_MOTS_NOMBRES, "gi");

// Le « et » d'une fourchette non plus : « entre 10 et 15 jours » laissait
// « entre 10 » en prestation (20 décembre 2026). La durée se marque avant les
// nombres, que la marque couperait sinon.
function sansCoupure(morceau: string): string {
  return morceau.replace(/\bet\b/gi, (et) => `${MARQUE_DU_NOMBRE}${et}${MARQUE_DU_NOMBRE}`);
}

function decouper(texte: string): string[] {
  return texte
    .replace(DUREES, sansCoupure)
    .replace(SUITE_DE_NOMBRES, sansCoupure)
    .split(SEPARATEURS)
    .map((s) => s.replaceAll(MARQUE_DU_NOMBRE, ""));
}

// Amorces de dictée qui n'appartiennent à aucune prestation : « Estimation 2
// jours 2 hommes… » commence par un mot qui annonce, pas par un travail.
//
// La phrase entière est avalée, pas seulement le verbe. « J'estime le temps de
// travaux à 2 jours » laissait sinon « j'estime le temps de travaux à » —
// et cette bribe se retrouvait **imprimée comme une prestation sur le devis du
// client**. Ce qui est annoncé (« 2 jours ») est retenu par ailleurs, dans la
// durée : rien de ce qui compte ne se perd ici.
const AMORCES =
  /^(?:j['’]\s*)?(?:estimation|estim[ée]e?s?|estime|pr[ée]voir|[àa] pr[ée]voir|pr[ée]vu[e]?s?|compter|il faut)\b(?:\s+(?:le|la|les|de|du|des|[àa]|en|temps|dur[ée]e|travaux|travail|intervention|main[- ]d['’]œuvre))*\s*:?\s*/i;

// Ce qui, resté seul après nettoyage, ne constitue pas un élément : mots de
// liaison, articles, restes de ponctuation. Le seuil de longueur ne suffit pas
// — « des » et « sur » passeraient.
const RESIDU_SANS_CONTENU = /^(?:[\s'’\-–—:]*|(?:de|du|des|le|la|les|un|une|au|aux|en|et|plus|avec|pour|sur|dans|par|l['’])\s*)+$/i;

export type AnalyseDemande = {
  prestations: string[];
  materiel: string[];
  ambiguites: string[];
  dureeTexte: string | null;
  equipeTexte: string | null;
  /**
   * Ce qui a été retiré des prestations parce que cela **annonce** au lieu de
   * décrire un travail : « j'estime le temps de travaux à ».
   *
   * Rendu à l'appelant, et non jeté : l'invariant de `test-analyse-dictee.ts`
   * est que rien de ce qui a été dicté ne disparaisse. Ces phrases finissent en
   * remarque du brouillon — visibles par le patron, absentes du devis du
   * client, qui n'a que faire de lire « j'estime le temps de travaux à ».
   */
  annonces: string[];
};

function nettoyer(texte: string): string {
  return texte.replace(/\s+/g, " ").trim();
}

export function analyserDemandeTexte(texte: string): AnalyseDemande {
  const segments = decouper(texte)
    .map(nettoyer)
    .filter((s) => s.length > 0);

  const dureeMatch = texte.match(REGEX_DUREE);
  const equipeMatch = texte.match(REGEX_EQUIPE);

  const prestations: string[] = [];
  const materiel: string[] = [];
  const ambiguites: string[] = [];
  const annonces: string[] = [];

  for (const segment of segments) {
    // L'ambiguïté se signale, elle ne fait plus disparaître le segment. « Environ
    // 20 m de haie » est une prestation — incertaine, donc à confirmer, mais une
    // prestation : la mettre uniquement dans les ambiguïtés la retirait de
    // l'écran, et le patron perdait la moitié de sa dictée en disant « environ ».
    if (MOTS_AMBIGUS.test(segment)) ambiguites.push(segment);

    // La durée et l'équipe sont retirées du segment, pas le segment de la liste.
    // C'est cette ligne qui a mangé « broyeur plus camion plus fendeuse ».
    let reste = segment;
    if (dureeMatch) reste = reste.replace(dureeMatch[0], " ");
    if (equipeMatch) reste = reste.replace(equipeMatch[0], " ");
    const avantAmorce = nettoyer(reste);
    reste = nettoyer(avantAmorce.replace(AMORCES, ""));

    if (!reste || RESIDU_SANS_CONTENU.test(reste)) {
      // La phrase annonçait quelque chose ; ce quelque chose est retenu
      // ailleurs (durée, équipe). On garde tout de même sa trace : rien de ce
      // qui a été dicté ne disparaît sans laisser d'adresse.
      if (avantAmorce && !RESIDU_SANS_CONTENU.test(avantAmorce)) annonces.push(avantAmorce);
      continue;
    }

    if (MOTS_MATERIEL.test(reste)) materiel.push(reste);
    else prestations.push(reste);
  }

  return {
    prestations,
    materiel,
    ambiguites,
    dureeTexte: dureeMatch ? dureeDite(dureeMatch[0]) : null,
    equipeTexte: equipeMatch?.[0] ?? null,
    annonces,
  };
}
