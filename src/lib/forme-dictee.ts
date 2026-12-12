import {
  FAMILLES_MISE_EN_FORME,
  SES_COULEURS,
  TAILLES_MISE_EN_FORME,
  lireMiseEnForme,
  type Bloc,
  type Bout,
  type MiseEnForme,
} from "./mise-en-forme";

/**
 * LA MISE EN FORME QU'IL DICTE, comme on dicte à une secrétaire.
 *
 * Sa demande du 12 décembre 2026 : *« si je dis remise en état, tu me le
 * surlignes, tu me le mets en gras, police 20, ensuite deux petits points à la
 * ligne, tout ça il faut qu'ils comprennent »*, avec « tiret », « à la ligne »,
 * « espace », « saute une ligne », « souligné ».
 *
 * **Le modèle n'écrit jamais une forme : il écrit des balises fermées**, que
 * cette fonction pure relit contre la liste fermée de `mise-en-forme.ts`. Une
 * forme en JSON (blocs, morceaux, drapeaux) est trop longue pour qu'un modèle
 * la rende juste à chaque fois ; une balise qu'il écrit mal se lit comme du
 * texte, et ce texte reste le sien.
 *
 * Ce qui part en base reste ce que la case de la ligne écrit déjà : le texte
 * simple dans `libelle`, la forme à côté (`ARCHITECTURE.md`, la mise en forme
 * du 8 décembre). Le texte gagne toujours (`formeDuLibelle`).
 */

/** Ses couleurs dites, par leur nom ; le noir est l'encre, donc aucune couleur. */
const COULEURS_DITES = new Map(
  SES_COULEURS.map((c) => [sansAccent(c.nom).replace(/\s+/g, "-"), c.encre ? null : c.hexa] as const)
);

/** Une police dite par son nom libre ou par le nom qu'il connaît (« Arial »). */
function familleDite(valeur: string): string | undefined {
  const v = sansAccent(valeur).replace(/[\s_]+/g, "-");
  return FAMILLES_MISE_EN_FORME.find(
    (f) => f.cle === v || sansAccent(f.nom).replace(/\s+/g, "-") === v || (f.comme && sansAccent(f.comme).replace(/\s+/g, "-") === v)
  )?.cle;
}

/** « police 20 » se lit dans les tailles de Word ; un chiffre entre deux va à la plus proche. */
function tailleDite(valeur: string): number | undefined {
  const n = Number(valeur.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return TAILLES_MISE_EN_FORME.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
}

function sansAccent(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

const DRAPEAUX_DITS = { gras: "gras", italique: "italique", souligne: "souligne", barre: "barre", surligne: "surligne" } as const;

/** Une balise reconnue : `[gras]`, `[/gras]`, `[taille=20]`, `[couleur=bordeaux]`, `[police=arial]`. */
const BALISE = /\[(\/?)([a-zàâçéèêëîïôûùüÿ]+)(?:=([^\]\n]{1,40}))?\]/gi;
/** En tête de ligne : une puce, ou un numéro de liste. */
const DEBUT_DE_LISTE = /^\s*\[(puce|numero|numéro)\]\s*/i;

type Forme = Omit<Bout, "texte">;
type Ouverte = { nom: string; forme: Partial<Forme> };

function formeDeLaBalise(nom: string, valeur: string | undefined): Partial<Forme> | null {
  if (nom in DRAPEAUX_DITS) return valeur === undefined ? { [nom]: true } : null;
  if (valeur === undefined) return null;
  if (nom === "taille") {
    const t = tailleDite(valeur);
    return t === undefined ? null : { taille: t };
  }
  if (nom === "couleur") {
    const cle = sansAccent(valeur).replace(/\s+/g, "-");
    if (!COULEURS_DITES.has(cle)) return null;
    const hexa = COULEURS_DITES.get(cle);
    return hexa ? { couleur: hexa } : {};
  }
  if (nom === "police") {
    const cle = familleDite(valeur);
    return cle ? { police: cle } : null;
  }
  return null;
}

/**
 * Le texte balisé que le modèle a écrit, en texte simple et en forme.
 *
 * `texte` est ce qui s'écrit dans `libelle` ; `forme` est `null` quand rien
 * n'habille ce texte (aucune balise, ou que des balises inconnues). Une balise
 * ouverte sans être fermée habille jusqu'au bout ; une fermeture sans
 * ouverture se retire. Une balise inconnue reste du texte : ce qu'on ne sait
 * pas lire ne se jette pas.
 */
export function lireLaFormeDictee(balise: string): { texte: string; forme: MiseEnForme | null } {
  const ouvertes: Ouverte[] = [];
  const blocs: Bloc[] = [];
  for (const brute of balise.replace(/\r\n?/g, "\n").split("\n")) {
    let ligne = brute;
    const liste = ligne.match(DEBUT_DE_LISTE);
    const bloc: Bloc = liste ? { liste: /puce/i.test(liste[1]) ? "puces" : "numeros", bouts: [] } : { bouts: [] };
    if (liste) ligne = ligne.slice(liste[0].length);

    const forme = (): Forme => Object.assign({}, ...ouvertes.map((o) => o.forme));
    const pousser = (texte: string) => {
      if (texte) bloc.bouts.push({ texte, ...forme() });
    };
    let depuis = 0;
    for (const m of ligne.matchAll(BALISE)) {
      const nom = sansAccent(m[2]);
      const fermante = m[1] === "/";
      const reconnue = fermante ? nom in DRAPEAUX_DITS || ["taille", "couleur", "police"].includes(nom) : formeDeLaBalise(nom, m[3]);
      if (!reconnue) continue;
      pousser(ligne.slice(depuis, m.index));
      depuis = m.index + m[0].length;
      if (fermante) {
        const i = ouvertes.map((o) => o.nom).lastIndexOf(nom);
        if (i >= 0) ouvertes.splice(i, 1);
      } else {
        ouvertes.push({ nom, forme: reconnue as Partial<Forme> });
      }
    }
    pousser(ligne.slice(depuis));
    blocs.push(bloc);
  }

  // Les espaces au bord d'une ligne sont ceux d'une balise mal collée, jamais
  // les siens : « [gras] Remise en état [/gras] » s'écrit sans eux.
  for (const b of blocs) {
    const premier = b.bouts[0];
    if (premier) premier.texte = premier.texte.replace(/^\s+/, "");
    const dernier = b.bouts.at(-1);
    if (dernier) dernier.texte = dernier.texte.replace(/\s+$/, "");
    b.bouts = b.bouts.filter((x) => x.texte);
  }
  while (blocs.length > 1 && blocs[0].bouts.length === 0 && !blocs[0].liste) blocs.shift();
  while (blocs.length > 1 && blocs.at(-1)!.bouts.length === 0 && !blocs.at(-1)!.liste) blocs.pop();

  const texte = blocs.map((b) => b.bouts.map((x) => x.texte).join("")).join("\n");
  return { texte, forme: lireMiseEnForme({ blocs }) };
}

/**
 * La forme d'un libellé composé à partir de morceaux déjà habillés.
 *
 * Une ligne de devis née d'une dictée de chantier réunit souvent plusieurs
 * prestations, et ajoute dessous la façon de faire (`libelleAvecDetail`). Sa
 * forme se recompose ligne par ligne : une ligne du libellé qui commence par
 * le texte d'une ligne habillée reprend cet habit, le reste s'écrit simple.
 * `null` quand rien ne reste habillé.
 */
export function habillerLeLibelle(libelle: string, formes: readonly (unknown | null | undefined)[]): MiseEnForme | null {
  const habilles: Bloc[] = [];
  for (const brut of formes) {
    const forme = lireMiseEnForme(brut);
    if (forme) habilles.push(...forme.blocs.filter((b) => b.bouts.length > 0));
  }
  if (habilles.length === 0) return null;
  const texteDu = (b: Bloc) => b.bouts.map((x) => x.texte).join("");
  const blocs: Bloc[] = libelle.split("\n").map((ligne) => {
    const modele = habilles
      .filter((b) => ligne.startsWith(texteDu(b)))
      .sort((a, b) => texteDu(b).length - texteDu(a).length)[0];
    if (!modele) return { bouts: ligne ? [{ texte: ligne }] : [] };
    const reste = ligne.slice(texteDu(modele).length);
    const bouts = [...modele.bouts.map((x) => ({ ...x })), ...(reste ? [{ texte: reste }] : [])];
    return modele.liste ? { liste: modele.liste, bouts } : { bouts };
  });
  return lireMiseEnForme({ blocs });
}

/**
 * Ce que le modèle doit savoir de la ponctuation et de la mise en forme
 * dictées. Lue par les deux dictées, à travers `REDIGER_UN_LIBELLE`.
 */
export const DICTER_LA_FORME = `Il dicte aussi la ponctuation et la mise en forme, comme à une secrétaire. Ces mots sont des
ORDRES, jamais du texte : ils ne s'écrivent pas, ils s'appliquent, et seulement dans "libelle".
La transcription les écrit souvent de travers : « 2 points », « de point », « à la 6 ».
SANS ces mots, rien ne change : chaque travail dicté garde sa propre ligne de devis, comme avant.
Seuls « deux points » et « à la ligne » réunissent des éléments dans un même "libelle".

La ponctuation et les lignes :
- « deux points » : le signe « : ». Quand rien de compté ne suit (pas « deux points d'eau », pas
  « deux points d'arrosage ») et qu'il continue, ce qu'il dit ensuite appartient à la MÊME ligne de
  devis : un seul "libelle", le titre suivi de « : », puis chaque élément sur sa propre ligne,
  rédigé comme un libellé. La liste s'arrête quand il passe manifestement à un autre travail.
  « remise en état deux points fauchage de l'ensemble du terrain, nettoyage des murs, arrachage du lierre »
    donne "Remise en état :\\nFauchage de l'ensemble du terrain\\nNettoyage des murs\\nArrachage du lierre"
- « à la ligne », « retour à la ligne », « nouvelle ligne » : un retour à la ligne (\\n), dans le
  même "libelle".
- « saute une ligne », « nouveau paragraphe » : une ligne vide (\\n\\n).
- « tiret » : un tiret suivi d'un espace en tête de ligne, « - Fauchage du terrain ». Il l'a dit :
  c'est le seul tiret permis dans un libellé.
- « puce » : la ligne commence par [puce]. « numéro », « liste numérotée » : par [numero].
- « virgule », « point-virgule », « point d'interrogation », « point d'exclamation », « ouvrez les
  guillemets » et « fermez les guillemets » (« … »), « entre parenthèses » ou « ouvrez la
  parenthèse » et « fermez la parenthèse » : le signe. « point » en fin de libellé : rien.
- « espace » : un espace. « tout en majuscules », « en capitales » : le passage en majuscules.

La mise en forme, par balises fermées qui entourent EXACTEMENT les mots visés :
- « en gras » [gras]…[/gras], « en italique » [italique]…[/italique], « souligné »
  [souligne]…[/souligne], « barré » [barre]…[/barre], « surligné » [surligne]…[/surligne].
- « police 20 », « taille 20 », « en 20 » : [taille=20]…[/taille]. Tailles possibles :
  ${TAILLES_MISE_EN_FORME.join(", ")}.
- « en doré », « en bordeaux », « en vert pin » : [couleur=doré]…[/couleur], et seulement ces
  trois-là. « en noir » : aucune balise. Une autre couleur n'existe pas : ignore l'ordre.
- « police Arial », « en Times » : [police=…], avec l'un de ces noms et aucun autre :
  ${FAMILLES_MISE_EN_FORME.map((f) => (f.comme ? `${f.nom} (${f.comme})` : f.nom)).join(", ")}.
- L'ordre suit souvent les mots qu'il vise (« remise en état, tu me le mets en gras ») : il
  porte alors sur ce qu'il vient de dire. Plusieurs ordres sur les mêmes mots s'emboîtent :
  « remise en état, surligné, en gras, police 20, deux points à la ligne fauchage du terrain »
    donne "[surligne][gras][taille=20]Remise en état[/taille][/gras][/surligne] :\\nFauchage du terrain"
- Les balises ne vont que dans "libelle". "cible", "accompagne", "detail" et "description" s'écrivent
  sans balise.`;
