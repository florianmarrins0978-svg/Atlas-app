// LA MISE EN FORME D'UNE DESCRIPTION, COMME DANS WORD — son choix du
// 8 décembre 2026, la variante A de `appli/devis-mise-en-forme.html` :
// *« Parfait, code ça, pas besoin d'autres boutons ! »*
//
// ─── Ce qui s'écrit en base, et ce qui ne s'y écrit jamais ──────────────────
//
// La description reste du TEXTE SIMPLE (`libelle`) : la Factur-X, l'IA, la
// recherche, les leçons de prix et le planning la lisent telle quelle, et
// aucun ne doit apprendre à lire une forme. La forme vit à côté, dans
// `mise_en_forme`, et elle n'est qu'un habit du texte :
//
//   - **jamais du HTML**. Une page publique du devis qui rendrait du HTML
//     écrit par un compte serait une porte ouverte chez ses clients. La forme
//     est une liste de morceaux de texte et de drapeaux, relue ici contre une
//     liste fermée (`lireMiseEnForme`), et rendue en éléments, jamais en
//     balises recopiées ;
//   - **le texte gagne** (`formeDuLibelle`). Une forme dont le texte ne
//     redonne plus le libellé (l'IA l'a rédigé, la dictée l'a réécrit) ne
//     s'applique pas : la ligne se montre en texte simple, entière, plutôt
//     qu'habillée d'une forme qui ne lui correspond plus.
//
// Aucune limite de taille au texte (sa règle du 8 décembre : *« des patrons
// vont tout écrire dans une seule case »*). Les seules bornes portent sur la
// STRUCTURE (le nombre de morceaux), qu'aucun usage n'approche et qu'un envoi
// forgé pourrait gonfler.
//
// Le même module sert l'écran qui édite, le serveur qui enregistre, l'écran
// qui montre et le PDF : une seule lecture, jamais deux qui divergent.

/**
 * Une famille embarquée ; `fichier` nomme ses deux graisses.
 *
 * **La MÊME liste sert le bandeau des descriptions ET « L'allure de mes
 * devis »** (sa demande du 16 décembre 2026 : *« tu peux ajouter les 19
 * polices qu'on a dans l'appli »*). L'allure en tirait cinq d'une liste à elle,
 * avec les mêmes fichiers : deux listes, deux réponses à la même question.
 *
 * `genre` choisit le repli de l'écran tant que le fichier charge ; `dit` est la
 * ligne grise sous son nom dans « L'allure » (« Comme Calibri » sans lui) ;
 * `manque` nomme ce que le fichier ne dessine pas de ce qu'un devis écrit.
 */
export type FamilleMiseEnForme = {
  cle: string;
  nom: string;
  fichier: string;
  genre: "linéale" | "empattements" | "chasse fixe";
  /**
   * **Une famille qui ne dessine pas tout ce qu'un devis écrit n'habille pas un
   * document entier.** Arvo n'a pas le « € » : en police du devis, ses totaux
   * sortiraient sans lui, sans une erreur. Dans une description, un caractère
   * manquant s'écrit dans la police du document (`LISEZ-MOI.md`) ; pour le
   * document lui-même, il n'y a rien dessous. `test-polices-documents.ts`
   * vérifie dans les fichiers que ce champ dit vrai, dans les deux sens.
   */
  manque?: string;
} & (
  // Sa ligne grise dit quelque chose : sa jumelle (« Comme Calibri »), ou ce
  // qu'elle est. Une famille sans l'une ni l'autre afficherait « Comme undefined ».
  { comme: string; dit?: string } | { comme?: undefined; dit: string }
);

/**
 * Les dix-neuf familles libres de la planche, dans son ordre. « Celle
 * d'aujourd'hui » n'en est pas une : c'est l'absence de police, donc celle du
 * document (son allure).
 *
 * **Une famille n'entre ici qu'avec ses fichiers**, `src/server/pdf/polices/`
 * en 400 et 700 : le PDF les embarque, et l'écran reçoit les mêmes
 * (`/api/polices`).
 * `scripts/test-mise-en-forme.ts` le vérifie : une police choisie à l'écran que
 * le PDF ne saurait pas écrire serait un écran qui ment.
 *
 * **Elles habillent aussi le document entier** dans « L'allure de mes devis »
 * (`TYPOGRAPHIES`, 16 décembre 2026), toutes sauf celles qui ne dessinent pas
 * ce qu'un devis écrit (`manque`).
 */
export const FAMILLES_MISE_EN_FORME: readonly FamilleMiseEnForme[] = [
  { cle: "archivo-narrow", nom: "Archivo Narrow", fichier: "archivo-narrow", comme: "Arial Narrow", genre: "linéale", dit: "Étroite, tient plus de lignes" },
  { cle: "arimo", nom: "Arimo", fichier: "arimo", comme: "Arial", genre: "linéale" },
  { cle: "arvo", nom: "Arvo", fichier: "arvo", comme: "Rockwell", genre: "empattements", manque: "ŒŸœ€\u00a0" },
  { cle: "caladea", nom: "Caladea", fichier: "caladea", comme: "Cambria", genre: "empattements" },
  { cle: "carlito", nom: "Carlito", fichier: "carlito", comme: "Calibri", genre: "linéale" },
  { cle: "comic-neue", nom: "Comic Neue", fichier: "comic-neue", comme: "Comic Sans", genre: "linéale", manque: "Ÿ" },
  { cle: "cousine", nom: "Cousine", fichier: "cousine", comme: "Courier New", genre: "chasse fixe" },
  { cle: "eb-garamond", nom: "EB Garamond", fichier: "eb-garamond", comme: "Garamond", genre: "empattements", dit: "Empattements, classique" },
  { cle: "gelasio", nom: "Gelasio", fichier: "gelasio", comme: "Georgia", genre: "empattements" },
  { cle: "inter", nom: "Inter", fichier: "inter", genre: "linéale", dit: "Linéale, neutre" },
  { cle: "jost", nom: "Jost", fichier: "jost", comme: "Futura", genre: "linéale" },
  { cle: "lato", nom: "Lato", fichier: "lato", genre: "linéale", dit: "Linéale, ronde" },
  { cle: "libre-franklin", nom: "Libre Franklin", fichier: "libre-franklin", comme: "Franklin Gothic", genre: "linéale" },
  { cle: "lora", nom: "Lora", fichier: "lora", genre: "empattements", dit: "Empattements, souple" },
  { cle: "merriweather", nom: "Merriweather", fichier: "merriweather", genre: "empattements", dit: "Empattements, solide" },
  { cle: "montserrat", nom: "Montserrat", fichier: "montserrat", genre: "linéale", dit: "Linéale, géométrique" },
  { cle: "open-sans", nom: "Open Sans", fichier: "open-sans", genre: "linéale", dit: "Linéale, ouverte" },
  { cle: "roboto", nom: "Roboto", fichier: "roboto", genre: "linéale", dit: "Linéale, celle d'Android" },
  { cle: "tinos", nom: "Tinos", fichier: "tinos", comme: "Times New Roman", genre: "empattements" },
];

/**
 * Les tailles de Word, en points, jusqu'à 28. Celles d'après (36, 48, 72) sont
 * faites pour une affiche : dans la colonne d'une ligne, « suppression » s'y
 * coupe en trois, à l'écran comme sur le PDF.
 */
export const TAILLES_MISE_EN_FORME = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28] as const;

/** La taille d'une description sur le PDF, celle qu'on ne note donc pas. */
export const TAILLE_PAR_DEFAUT = 9;

/**
 * Une description s'écrit en 16 px à l'écran (l'iPhone grossit toute case plus
 * petite) et en 9 points sur le papier : un point du papier vaut donc 16/9 px
 * à l'écran, et les proportions de la planche sont celles du PDF.
 */
export const PX_PAR_POINT = 16 / 9;

/**
 * Ses quatre couleurs : l'encre, l'or et les deux teintes de l'allure.
 *
 * **Le noir est l'ENCRE, pas une couleur posée** (`encre`) : le choisir retire
 * la couleur des mots. Ils prennent alors l'encre de son allure sur le papier
 * et celle de sa charte à l'écran. Un noir écrit en dur se lirait noir sur la
 * feuille sombre des chartes Nuit et Sylve, c'est-à-dire plus du tout.
 */
export const SES_COULEURS: readonly { nom: string; hexa: string; encre?: true }[] = [
  { nom: "Noir", hexa: "#1c1c1a", encre: true },
  { nom: "Doré", hexa: "#b98b47" },
  { nom: "Vert pin", hexa: "#2f3b2f" },
  { nom: "Bordeaux", hexa: "#6e2433" },
];

/**
 * La valeur de passage du bandeau : le navigateur n'a pas de commande « sans
 * couleur » ni « sans police ». Le geste pose donc celle-ci, que rien d'autre
 * n'emploie, puis le bandeau la retire des mots qu'elle a touchés, qui
 * reprennent alors l'encre et la police du document.
 */
export const VALEUR_DE_PASSAGE = { couleur: "#010203", police: "cause-sans-police" } as const;

/** Le surligneur : l'or de l'appli, en voile, à l'écran comme sur le papier. */
export const SURLIGNEUR = { hexa: "#b98b47", opacite: 0.24 } as const;

// ─── L'arc-en-ciel : choisir exactement sa couleur ──────────────────────────
//
// Le spectre de la planche, en teinte (0 à 360), saturation et clarté (0 à 1).
// Ses dégradés se calculent ici : l'écran n'écrit aucune couleur de sa main.

/** Une teinte du spectre en `#rrggbb`. */
export function teinteEnHexa(h: number, s: number, v: number): string {
  const canal = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
  };
  return "#" + [canal(5), canal(3), canal(1)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** Le chemin inverse : le spectre s'ouvre sur la couleur des mots choisis. */
export function hexaEnTeinte(hexa: string): { h: number; s: number; v: number } {
  const [r, g, b] = (enHexa(hexa) ?? "#000000").slice(1).match(/../g)!.map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b);
  const ecart = max - Math.min(r, g, b);
  let h = 0;
  if (ecart) h = max === r ? ((g - b) / ecart) % 6 : max === g ? (b - r) / ecart + 2 : (r - g) / ecart + 4;
  return { h: (h * 60 + 360) % 360, s: max ? ecart / max : 0, v: max };
}

/** Le tour des teintes : la barre du spectre et la pastille « Autre couleur ». */
export const TOUR_DES_TEINTES: readonly string[] = [0, 60, 120, 180, 240, 300, 360].map((h) => teinteEnHexa(h, 1, 1));
export const NOIR_PUR = teinteEnHexa(0, 0, 0);
export const BLANC_PUR = teinteEnHexa(0, 0, 1);

export type Bout = {
  texte: string;
  gras?: true;
  italique?: true;
  souligne?: true;
  barre?: true;
  surligne?: true;
  /** `#rrggbb`, en minuscules. */
  couleur?: string;
  /** La clé d'une famille de `FAMILLES_MISE_EN_FORME`. */
  police?: string;
  /** En points, l'une de `TAILLES_MISE_EN_FORME`, jamais celle par défaut. */
  taille?: number;
};
export type Bloc = { liste?: "puces" | "numeros"; bouts: Bout[] };
export type MiseEnForme = { blocs: Bloc[] };

/** Bien au-delà de tout usage ; seul un envoi forgé l'approche. */
const MORCEAUX_AU_PLUS = 20_000;

const DRAPEAUX = ["gras", "italique", "souligne", "barre", "surligne"] as const;
const HEXA = /^#[0-9a-f]{6}$/;
const CLES_DES_FAMILLES = new Set(FAMILLES_MISE_EN_FORME.map((f) => f.cle));
const TAILLES = new Set<number>(TAILLES_MISE_EN_FORME);

export function familleDe(cle: string | undefined): FamilleMiseEnForme | null {
  return (cle && FAMILLES_MISE_EN_FORME.find((f) => f.cle === cle)) || null;
}

/** Deux morceaux qui portent la même forme se fondent en un. */
function memeForme(a: Bout, b: Bout): boolean {
  return (
    DRAPEAUX.every((d) => a[d] === b[d]) && a.couleur === b.couleur && a.police === b.police && a.taille === b.taille
  );
}

function porteUneForme(b: Bout): boolean {
  return DRAPEAUX.some((d) => b[d]) || !!b.couleur || !!b.police || b.taille !== undefined;
}

/**
 * Relit une forme venue d'ailleurs (l'écran, la base, un envoi forgé) contre
 * la liste fermée, et la rend dans sa forme canonique : morceaux voisins de
 * même forme fondus, morceaux vides retirés, valeurs par défaut omises.
 *
 * Rend `null` pour ce qui n'est pas une forme, ET pour une forme qui n'habille
 * rien (aucun style, aucune liste) : le texte simple suffit alors, et c'est ce
 * que la base garde.
 *
 * **Une valeur inconnue se retire, elle ne fait pas refuser la ligne** : une
 * police retirée de la liste demain ne doit pas rendre illisible un devis
 * d'hier. Ce qui n'a pas la forme d'une forme, lui, rend `null`.
 */
export function lireMiseEnForme(brut: unknown): MiseEnForme | null {
  if (!brut || typeof brut !== "object" || !Array.isArray((brut as MiseEnForme).blocs)) return null;
  const blocsBruts = (brut as { blocs: unknown[] }).blocs;
  if (blocsBruts.length === 0) return null;
  let morceaux = blocsBruts.length;
  const blocs: Bloc[] = [];
  for (const b of blocsBruts) {
    if (!b || typeof b !== "object" || !Array.isArray((b as Bloc).bouts)) return null;
    const { liste, bouts: boutsBruts } = b as { liste?: unknown; bouts: unknown[] };
    morceaux += boutsBruts.length;
    if (morceaux > MORCEAUX_AU_PLUS) return null;
    const bouts: Bout[] = [];
    for (const x of boutsBruts) {
      if (!x || typeof x !== "object") return null;
      const o = x as Record<string, unknown>;
      if (typeof o.texte !== "string" || o.texte.includes("\n") || o.texte.includes("\r")) return null;
      if (o.texte === "") continue;
      const bout: Bout = { texte: o.texte };
      for (const d of DRAPEAUX) if (o[d] === true) bout[d] = true;
      const couleur = typeof o.couleur === "string" ? o.couleur.toLowerCase() : "";
      if (HEXA.test(couleur)) bout.couleur = couleur;
      if (typeof o.police === "string" && CLES_DES_FAMILLES.has(o.police)) bout.police = o.police;
      if (typeof o.taille === "number" && TAILLES.has(o.taille) && o.taille !== TAILLE_PAR_DEFAUT) bout.taille = o.taille;
      const precedent = bouts.at(-1);
      if (precedent && memeForme(precedent, bout)) precedent.texte += bout.texte;
      else bouts.push(bout);
    }
    blocs.push(liste === "puces" || liste === "numeros" ? { liste, bouts } : { bouts });
  }
  const habille = blocs.some((b) => b.liste || b.bouts.some(porteUneForme));
  return habille ? { blocs } : null;
}

/** Le texte simple que la forme habille : ses lignes, sans les puces. */
export function texteDeLaForme(forme: MiseEnForme): string {
  return forme.blocs.map((b) => b.bouts.map((x) => x.texte).join("")).join("\n");
}

/**
 * LA forme à appliquer à un libellé, ou `null` : celle qui est valide ET dont
 * le texte redonne le libellé. Tout ce qui montre une description (l'écran, la
 * page du client, le PDF) passe par là.
 */
export function formeDuLibelle(libelle: string, brut: unknown): MiseEnForme | null {
  const forme = lireMiseEnForme(brut);
  return forme && texteDeLaForme(forme) === libelle ? forme : null;
}

/**
 * La forme dont le texte est celui de `trim()` : les espaces et les lignes
 * vides des deux bords s'en vont, la forme de ce qui reste ne bouge pas. Sans
 * elle, une description rognée (le forfait rogne chaque tâche) perdait toute
 * sa forme pour une espace en trop au bout.
 */
export function rognerLaForme(forme: MiseEnForme): MiseEnForme {
  const blocs: Bloc[] = forme.blocs.map((b) => ({ ...b, bouts: b.bouts.map((x) => ({ ...x })) }));
  while (blocs.length > 0) {
    const bouts = blocs[0].bouts;
    while (bouts.length > 0 && bouts[0].texte.trimStart() === "") bouts.shift();
    if (bouts.length > 0) {
      bouts[0].texte = bouts[0].texte.trimStart();
      break;
    }
    blocs.shift();
  }
  while (blocs.length > 0) {
    const bouts = blocs[blocs.length - 1].bouts;
    while (bouts.length > 0 && bouts[bouts.length - 1].texte.trimEnd() === "") bouts.pop();
    if (bouts.length > 0) {
      bouts[bouts.length - 1].texte = bouts[bouts.length - 1].texte.trimEnd();
      break;
    }
    blocs.pop();
  }
  return { blocs };
}

/**
 * La forme en lignes de texte simple : ce qui s'écrit quand la forme ne
 * s'applique pas, découpé comme elle (une ligne par `\n`).
 */
export function formeSimple(libelle: string): MiseEnForme {
  return { blocs: libelle.split("\n").map((ligne) => ({ bouts: ligne ? [{ texte: ligne }] : [] })) };
}

/**
 * Le style d'un morceau, en propriétés CSS. L'écran qui édite et celui qui
 * montre le prennent ici : la même forme se peint pareil partout.
 */
export function styleDuBout(b: Bout): Record<string, string> {
  const style: Record<string, string> = {};
  if (b.gras) style.fontWeight = "700";
  if (b.italique) style.fontStyle = "italic";
  const traits = [b.souligne && "underline", b.barre && "line-through"].filter(Boolean);
  if (traits.length) style.textDecorationLine = traits.join(" ");
  if (b.surligne) style.backgroundColor = voileDuSurligneur();
  if (b.couleur) style.color = b.couleur;
  const famille = familleDe(b.police);
  if (famille) style.fontFamily = `"${famille.nom}"`;
  if (b.taille !== undefined) style.fontSize = `${Math.round(b.taille * PX_PAR_POINT * 10) / 10}px`;
  return style;
}

export function voileDuSurligneur(): string {
  const [r, g, b] = SURLIGNEUR.hexa.slice(1).match(/../g)!.map((x) => parseInt(x, 16));
  return `rgba(${r}, ${g}, ${b}, ${SURLIGNEUR.opacite})`;
}

// ─── Relire la case que le bandeau a mise en forme ──────────────────────────
//
// Le bandeau passe par les commandes du navigateur (`execCommand`), comme la
// planche : elles laissent des `<b>`, `<i>`, `<u>`, `<strike>`, `<font>` ou des
// `<span style>` selon la commande, des `<div>` et des `<br>` pour les lignes,
// des `<ul>`/`<ol>` pour les listes. On n'en garde que ce que la liste fermée
// connaît : tout le reste (une image collée, un lien, une classe) se perd, et
// seul son texte reste.
//
// Écrit contre une interface minimale plutôt que le DOM : la règle s'éprouve
// sans navigateur (`scripts/test-mise-en-forme.ts`), et un vrai nœud du
// navigateur la satisfait tel quel.

export type StyleLu = {
  fontWeight?: string;
  fontStyle?: string;
  textDecoration?: string;
  textDecorationLine?: string;
  backgroundColor?: string;
  color?: string;
  fontFamily?: string;
  fontSize?: string;
};
export type NoeudLu = {
  nodeType: number;
  nodeName: string;
  nodeValue: string | null;
  childNodes: ArrayLike<NoeudLu>;
  getAttribute?: (nom: string) => string | null;
  style?: StyleLu;
};

type Forme = Omit<Bout, "texte">;
const TEXTE = 3;
const ELEMENT = 1;
const BLOCS = new Set(["DIV", "P", "LI", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "PRE"]);

/** « rgb(185, 139, 71) », « #B98B47 » ou « #abc » en `#rrggbb` ; sinon rien. */
export function enHexa(valeur: string | null | undefined): string | undefined {
  if (!valeur) return undefined;
  const v = valeur.trim().toLowerCase();
  if (HEXA.test(v)) return v;
  const court = v.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
  if (court) return `#${court[1]}${court[1]}${court[2]}${court[2]}${court[3]}${court[3]}`;
  const rgb = v.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (!rgb || (rgb[4] !== undefined && Number(rgb[4]) === 0)) return undefined;
  return "#" + [rgb[1], rgb[2], rgb[3]].map((x) => Math.min(255, Number(x)).toString(16).padStart(2, "0")).join("");
}

/** Une taille lue à l'écran, ramenée à la taille de Word la plus proche. */
function tailleLue(valeur: string | undefined): number | undefined {
  const px = valeur?.match(/^([\d.]+)px$/);
  if (!px) return undefined;
  const pt = Number(px[1]) / PX_PAR_POINT;
  const proche = TAILLES_MISE_EN_FORME.reduce((a, b) => (Math.abs(b - pt) < Math.abs(a - pt) ? b : a));
  return Math.abs(proche - pt) <= 0.3 ? proche : undefined;
}

function familleLue(valeur: string | null | undefined): string | undefined {
  const premiere = valeur?.split(",")[0]?.replace(/["']/g, "").trim().toLowerCase();
  return premiere ? FAMILLES_MISE_EN_FORME.find((f) => f.nom.toLowerCase() === premiere)?.cle : undefined;
}

/** Ce qu'un élément ajoute à la forme de ce qu'il contient. */
function formeDe(n: NoeudLu, dessus: Forme): Forme {
  const f: Forme = { ...dessus };
  const nom = n.nodeName;
  if (nom === "B" || nom === "STRONG") f.gras = true;
  if (nom === "I" || nom === "EM") f.italique = true;
  if (nom === "U") f.souligne = true;
  if (nom === "S" || nom === "STRIKE" || nom === "DEL") f.barre = true;
  if (nom === "MARK") f.surligne = true;
  if (nom === "FONT") {
    const couleur = enHexa(n.getAttribute?.("color"));
    if (couleur) f.couleur = couleur;
    const famille = familleLue(n.getAttribute?.("face"));
    if (famille) f.police = famille;
  }
  const s = n.style;
  if (s) {
    if (s.fontWeight === "bold" || Number(s.fontWeight) >= 600) f.gras = true;
    else if (s.fontWeight === "normal" || s.fontWeight === "400") delete f.gras;
    if (s.fontStyle === "italic" || s.fontStyle === "oblique") f.italique = true;
    else if (s.fontStyle === "normal") delete f.italique;
    const traits = `${s.textDecorationLine ?? ""} ${s.textDecoration ?? ""}`;
    if (traits.includes("underline")) f.souligne = true;
    if (traits.includes("line-through")) f.barre = true;
    if (s.backgroundColor) {
      if (enHexa(s.backgroundColor)) f.surligne = true;
      else if (/transparent|rgba\([^)]*,\s*0\s*\)/.test(s.backgroundColor)) delete f.surligne;
    }
    const couleur = enHexa(s.color);
    if (couleur) f.couleur = couleur;
    const famille = familleLue(s.fontFamily);
    if (famille) f.police = famille;
    else if (s.fontFamily) delete f.police;
    const taille = tailleLue(s.fontSize);
    if (taille !== undefined) f.taille = taille;
  }
  return f;
}

/**
 * La case du bandeau, en forme. Rend toujours une forme (jamais `null`) : son
 * texte est le libellé à enregistrer, et `lireMiseEnForme` dira ensuite s'il y
 * a une forme à garder.
 */
export function lireLaZone(racine: NoeudLu): MiseEnForme {
  const blocs: Bloc[] = [];
  let courant: Bloc | null = null;
  const ouvrir = (liste: Bloc["liste"]) => {
    courant = liste ? { liste, bouts: [] } : { bouts: [] };
    blocs.push(courant);
    return courant;
  };
  const parcourir = (n: NoeudLu, forme: Forme, liste: Bloc["liste"]) => {
    if (n.nodeType === TEXTE) {
      // La case garde ses espaces (`white-space: pre-wrap`) : un retour à la
      // ligne collé y reste un retour à la ligne, et il se voit comme tel.
      (n.nodeValue ?? "").split(/\r?\n|\r/).forEach((texte, i) => {
        if (i > 0) {
          if (!courant) ouvrir(liste);
          courant = null;
        }
        if (texte) (courant ?? ouvrir(liste)).bouts.push({ texte, ...forme });
      });
      return;
    }
    if (n.nodeType !== ELEMENT) return;
    const nom = n.nodeName;
    if (nom === "BR") {
      if (!courant) ouvrir(liste);
      courant = null;
      return;
    }
    if (nom === "UL" || nom === "OL") {
      courant = null;
      for (const c of Array.from(n.childNodes)) parcourir(c, forme, nom === "UL" ? "puces" : "numeros");
      courant = null;
      return;
    }
    const enfants = Array.from(n.childNodes);
    const sienne = formeDe(n, forme);
    if (BLOCS.has(nom)) {
      courant = null;
      const avant = blocs.length;
      for (const c of enfants) parcourir(c, sienne, liste);
      if (blocs.length === avant) ouvrir(liste);
      courant = null;
      return;
    }
    for (const c of enfants) parcourir(c, sienne, liste);
  };
  for (const c of Array.from(racine.childNodes)) parcourir(c, {}, undefined);
  if (blocs.length === 0) blocs.push({ bouts: [] });
  return { blocs };
}
