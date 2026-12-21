/**
 * LE RAYON D'IMPACT — combien de points d'entrée un fichier peut atteindre.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * **Sa décision du 14 septembre 2026.** La règle d'avant lisait le CHEMIN :
 * tout ce qui vivait dans `src/` valait batterie complète. Elle se trompait
 * dans les deux sens — 339 fichiers sur 697 n'atteignent qu'un seul point
 * d'entrée, et à l'inverse `src/lib/civilite.ts` en atteint 64 sans figurer
 * sur aucune liste de « fichiers centraux ».
 *
 * **Ce qui remplace le chemin, c'est le graphe d'imports inversé.** Il se
 * calcule, il ne se déclare pas : une session ne peut donc pas s'accorder un
 * niveau plus bas que ce que son lot touche vraiment.
 *
 * **UN POINT D'ENTRÉE N'EST PAS UNE CATÉGORIE À ÉNUMÉRER.** C'est un fichier
 * que personne n'importe : le routeur Next, un cron ou un script l'appelle
 * depuis l'extérieur du code. Une liste d'« entrypoints » aurait pourri comme
 * la liste de fichiers centraux ; cette définition-ci accueille toute seule le
 * générateur PDF ou le cron ajouté demain.
 *
 * **CE QU'IL NE VOIT PAS, et qui remonte donc le niveau ailleurs**
 * (`_niveau-de-risque.mjs`, motif « indéterminable ») :
 *   · un `fetch("/api/…")` — aucun lien d'import, donc aucun rayon ;
 *   · un `import()` dynamique dont le chemin est une variable ;
 *   · ce qui n'est pas du `.ts`/`.tsx` — une feuille de style, une image.
 * ═══════════════════════════════════════════════════════════════════════════
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const IGNORÉS = new Set(["node_modules", ".git", ".next", "dist", "coverage"]);

/**
 * Les fichiers de `src/`, lus SUR LE DISQUE et non dans l'index de git.
 *
 * Un fichier neuf pas encore enregistré est du code que le lot ajoute : ne pas
 * le voir le ferait passer pour « indéterminable », donc niveau 3, et le lot
 * le plus banal — une page neuve — serait le plus cher à livrer.
 */
function fichiersDeSrc(racine) {
  const trouvés = [];
  const parcourir = (dossier) => {
    let entrées;
    try {
      entrées = readdirSync(dossier, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entrée of entrées) {
      if (IGNORÉS.has(entrée.name)) continue;
      const complet = path.join(dossier, entrée.name);
      if (entrée.isDirectory()) parcourir(complet);
      else if (/\.(ts|tsx)$/.test(entrée.name)) {
        trouvés.push(path.relative(racine, complet).split(path.sep).join("/"));
      }
    }
  };
  parcourir(path.join(racine, "src"));
  return trouvés;
}

/** Le chemin visé par un import, ou `null` s'il sort de `src/`. */
function résoudre(depuis, spec, existe) {
  let base;
  if (spec.startsWith("@/")) base = "src/" + spec.slice(2);
  else if (spec.startsWith(".")) base = path.posix.normalize(path.posix.join(path.posix.dirname(depuis), spec));
  else return null;
  for (const suffixe of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
    if (existe.has(base + suffixe)) return base + suffixe;
  }
  return null;
}

/** Un chemin que `import`, `import()` ou `new URL(…, import.meta.url)` désignent. */
const DÉSIGNÉ = /(?:from\s+|import\s*\(\s*|new\s+URL\s*\(\s*)["']([^"']+)["']/g;

/**
 * Le fichier hors de `src/` qu'un import relatif désigne, s'il existe sur le
 * disque. Le code d'`appli/` écrit ses extensions, comme le veut un navigateur.
 */
function horsDeSrc(racine, depuis, spec) {
  if (!spec.startsWith(".")) return null;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(depuis), spec));
  if (base.startsWith("src/") || base.startsWith("..")) return null;
  for (const suffixe of ["", ".js", ".mjs", "/index.js"]) {
    const complet = path.join(racine, base + suffixe);
    if (existsSync(complet) && statSync(complet).isFile()) return base + suffixe;
  }
  return null;
}

/**
 * Un fichier que `src/` lit par son nom écrit en toutes lettres, sans
 * l'importer — 20 décembre 2026. Deux écritures, trouvées par la revue :
 *   · `path.join(process.cwd(), "appli", "visite-guidee.html")`, quand tous
 *     les morceaux sont écrits (`src/app/visite-guidee/route.ts`) ;
 *   · un nom servi depuis `public/`, la racine du site : `"/sw.js"`,
 *     `"/manifest.json"`, `"/arrosage-photos/nourrice-3d/places.json"`.
 * Un nom fabriqué à l'exécution (les photos de l'arrosage) ne se lit pas :
 * c'est la limite, écrite dans `TODO.md`.
 */
const PAR_LA_RACINE = /path\.(?:join|resolve)\(\s*process\.cwd\(\)\s*((?:,\s*["'][^"'\n]+["']\s*)+)\)/g;
const SERVI = /["'](\/?[\w@-][\w@.\/-]*\.\w+)["']/g;

function nommésHorsDeSrc(racine, source) {
  const trouvés = new Set();
  const fichier = (relatif) => {
    const complet = path.join(racine, relatif);
    return !relatif.startsWith("..") && !relatif.startsWith("src/") && existsSync(complet) && statSync(complet).isFile();
  };
  for (const m of source.matchAll(PAR_LA_RACINE)) {
    const morceaux = [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]);
    const relatif = path.posix.normalize(path.posix.join(...morceaux));
    if (fichier(relatif)) trouvés.add(relatif);
  }
  for (const m of source.matchAll(SERVI)) {
    const relatif = path.posix.normalize(path.posix.join("public", m[1]));
    if (relatif.startsWith("public/") && fichier(relatif)) trouvés.add(relatif);
  }
  return trouvés;
}

/**
 * CE QUE LE PRODUIT CHARGE HORS DE `src/` — 16 décembre 2026.
 *
 * L'écran de l'arrosage charge ses vues 3D depuis `appli/nourrice-3d/` et
 * `appli/robinet-3d/`, par `import()` et `new URL()`. Le graphe ne lisait que
 * `src/` : ces fichiers n'avaient aucun rayon, et leur chemin les faisait
 * passer pour des maquettes (niveau 1). On suit donc, de proche en proche, ce
 * que `src/` charge ailleurs, et ce que ces fichiers chargent à leur tour.
 * Chacun garde la liste des fichiers de `src/` qui le chargent : son rayon est
 * le leur.
 */
function chargesHorsDeSrc(racine, sources) {
  const chargésPar = new Map();
  const pile = [];
  const ajouter = (cible, chargeurs) => {
    if (!chargésPar.has(cible)) chargésPar.set(cible, new Set());
    const connus = chargésPar.get(cible);
    const avant = connus.size;
    for (const c of chargeurs) connus.add(c);
    if (connus.size > avant) pile.push(cible);
  };
  for (const [f, source] of sources) {
    for (const m of source.matchAll(DÉSIGNÉ)) {
      const cible = horsDeSrc(racine, f, m[1]);
      if (cible) ajouter(cible, [f]);
    }
    for (const cible of nommésHorsDeSrc(racine, source)) ajouter(cible, [f]);
  }
  // Une image ou une police chargée n'importe rien : seul le code se lit.
  while (pile.length) {
    const f = pile.pop();
    if (!/\.(js|mjs|jsx|ts|mts|tsx)$/.test(f)) continue;
    const texte = readFileSync(path.join(racine, f), "utf8");
    for (const m of texte.matchAll(DÉSIGNÉ)) {
      const cible = horsDeSrc(racine, f, m[1]);
      if (cible) ajouter(cible, chargésPar.get(f));
    }
    for (const cible of nommésHorsDeSrc(racine, texte)) ajouter(cible, chargésPar.get(f));
  }
  return chargésPar;
}

/**
 * Le graphe du dépôt, construit une fois et interrogé ensuite.
 *
 * Il coûte moins d'une seconde sur 697 fichiers, et il n'est construit que
 * lorsqu'une poussée vers `main` se présente : un déclencheur doit rendre la
 * main tout de suite (`CLAUDE.md` §1 bis).
 */
export function construireLeGraphe(racine) {
  const fichiers = fichiersDeSrc(racine);
  const existe = new Set(fichiers);
  const importéPar = new Map();
  // **Le sens DESCENDANT, et il manquait.** « Qui dépend de ce fichier »
  // décidait du rayon ; « de quoi ce fichier dépend » décide d'autre chose —
  // si ce que `main` vient d'apporter touche vraiment ce que le lot emploie
  // (sa règle du 17 septembre 2026, `_apres-fusion.mjs`).
  const importe = new Map();
  const sources = new Map();

  for (const f of fichiers) {
    let source;
    try {
      source = readFileSync(path.join(racine, f), "utf8");
    } catch {
      continue;
    }
    sources.set(f, source);
    for (const m of source.matchAll(DÉSIGNÉ)) {
      const cible = résoudre(f, m[1], existe);
      if (!cible) continue;
      if (!importéPar.has(cible)) importéPar.set(cible, new Set());
      importéPar.get(cible).add(f);
      if (!importe.has(f)) importe.set(f, new Set());
      importe.get(f).add(cible);
    }
  }

  const chargésPar = chargesHorsDeSrc(racine, sources);

  const estPointDentrée = (f) => existe.has(f) && !importéPar.get(f)?.size;

  /** Tout ce qui, de proche en proche, finit par dépendre de ce fichier. */
  const cône = (départ) => {
    const vus = new Set([départ]);
    const pile = [départ];
    while (pile.length) {
      for (const parent of importéPar.get(pile.pop()) ?? []) {
        if (!vus.has(parent)) {
          vus.add(parent);
          pile.push(parent);
        }
      }
    }
    return vus;
  };

  /** Tout ce dont ce fichier dépend, de proche en proche — lui compris. */
  const socle = (départ) => {
    const vus = new Set([départ]);
    const pile = [départ];
    while (pile.length) {
      for (const cible of importe.get(pile.pop()) ?? []) {
        if (!vus.has(cible)) {
          vus.add(cible);
          pile.push(cible);
        }
      }
    }
    return vus;
  };

  return {
    connaît: (f) => existe.has(f),
    /**
     * CE QUE CES FICHIERS TOUCHENT OU EMPLOIENT, ET CE QUI LES EMPLOIE.
     *
     * Les deux sens, et c'est délibéré : un lot casse par ce qu'il emploie —
     * une règle qui change sous lui — comme par ce qui l'emploie — un appelant
     * dont la signature ne correspond plus. La rencontre a lieu aux deux bouts.
     */
    entourage: (fichiers) => {
      const tout = new Set();
      for (const f of fichiers) {
        if (!existe.has(f)) continue;
        for (const x of socle(f)) tout.add(x);
        for (const x of cône(f)) tout.add(x);
      }
      return tout;
    },
    estPointDentrée,
    /** Les points d'entrée qu'un fichier peut atteindre — lui compris s'il en est un. */
    pointsAtteints: (f) => (existe.has(f) ? [...cône(f)].filter(estPointDentrée) : []),
    /** Combien il en atteint. C'est LE nombre sur lequel le niveau se décide. */
    rayon: (f) => (existe.has(f) ? [...cône(f)].filter(estPointDentrée).length : 0),
    /** Les fichiers de `src/` qui chargent ce fichier d'ailleurs, de proche en proche. Aucun : le produit ne le charge pas. */
    chargeurs: (f) => [...(chargésPar.get(f) ?? [])].sort(),
  };
}

/**
 * L'adresse par laquelle le patron atteint un écran.
 *
 * Coupée au premier segment variable : `clients/[id]/page.tsx` rend
 * `/clients`, parce que c'est ce qu'une suite navigateur écrit dans son
 * `goto` — l'identifiant, lui, est fabriqué à l'exécution.
 */
export function routeDeLEcran(fichier) {
  if (!/^src\/app\/.*\/(page|layout)\.tsx$/.test(fichier) && fichier !== "src/app/page.tsx") return null;
  const segments = fichier
    .replace(/^src\/app/, "")
    .replace(/\/(page|layout)\.tsx$/, "")
    .split("/")
    .filter((s) => s && !/^\(.*\)$/.test(s)); // les groupes de routes ne s'affichent pas
  const variable = segments.findIndex((s) => s.startsWith("["));
  const gardés = variable === -1 ? segments : segments.slice(0, variable);
  return "/" + gardés.join("/");
}
