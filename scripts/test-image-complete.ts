// L'image servie porte tout ce que son démarrage lit en source.
//
// **Ce contrôle existe à cause d'une panne de production.** Le 15 décembre
// 2026 à 17 h 47, `adf5f38` fait importer `scripts/_types-perimes.ts` par
// `next.config.ts`. L'étape « execution » du `Dockerfile` recopie ses fichiers
// un par un, et celui-là n'y était pas. La construction de l'image passe au
// vert (elle se fait dans l'étape d'avant, qui a tout le dépôt) ; c'est le
// conteneur qui meurt au démarrage, sur « Cannot find module
// './scripts/_types-perimes' ». Chaque déploiement Scaleway était ensuite
// remis à l'image d'avant : `app.cause.fr` n'a plus rien reçu jusqu'au
// 16 décembre, sans qu'aucune suite le voie, puisque aucune ne lisait le
// `Dockerfile`.
//
// Ce que la suite tient : pour chaque image, les fichiers que son démarrage
// lit EN SOURCE, puis tout ce qu'ils importent de proche en proche, doivent
// être recopiés à la même place dans l'étape qui la produit. Un `import type`
// ne compte pas : il s'efface à la transpilation.
//
// Ce qu'elle ne voit pas, et qui reste au jugement : un fichier lu par
// `readFileSync` ou `new URL(...)` plutôt qu'importé.

import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize, posix, resolve } from "node:path";

const RACINE = resolve(import.meta.dirname, "..");

/**
 * Ce que chaque image lit en source à son démarrage. Le reste de l'appli y
 * est déjà bâti (`.next`) et ne se relit pas.
 */
const PREMIERS: Record<string, { fichiers: string[]; pourquoi: string }> = {
  execution: {
    fichiers: ["next.config.ts"],
    pourquoi: "`next start` transpile la configuration en démarrant",
  },
  migrateur: {
    fichiers: ["scripts/serveur-migrations.mjs", "scripts/run-migrations.ts"],
    pourquoi: "son CMD, et les migrations qu'il lance par tsx",
  },
  sauvegarde: {
    // Les deux scripts bash ne sont pas importés mais lancés : sans les nommer
    // ici, la fermeture ne les verrait pas.
    fichiers: ["scripts/serveur-sauvegarde.mjs", "scripts/_copier-base.sh", "scripts/_compter-lignes-sauvegarde.sh"],
    pourquoi: "son CMD, et la copie qu'il lance par bash",
  },
};

const EXTENSIONS = [".ts", ".tsx", ".mts", ".js", ".mjs", ".cjs", ".json"];

/** Le texte sans ses commentaires : un « from » cité dans une phrase n'importe rien. */
function sansCommentaires(texte: string): string {
  return texte.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

/** Ce qu'un fichier importe pour de vrai, à l'exécution. */
export function importsDExecution(texte: string): string[] {
  const propre = sansCommentaires(texte);
  const trouves: string[] = [];
  const statiques = /\b(import|export)\s+(type\s+)?(?:[^"'`;]*?\sfrom\s*)?["']([^"']+)["']/g;
  for (const m of propre.matchAll(statiques)) if (!m[2]) trouves.push(m[3]);
  for (const m of propre.matchAll(/\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/g)) trouves.push(m[1]);
  return trouves;
}

/** Le fichier du dépôt qu'un chemin d'import désigne, ou `null` s'il vise un paquet. */
function resoudre(depuis: string, chemin: string): string | "introuvable" | null {
  let base: string;
  if (chemin.startsWith("./") || chemin.startsWith("../")) base = join(dirname(depuis), chemin);
  else if (chemin.startsWith("@/")) base = join("src", chemin.slice(2));
  else return null;
  const sansJs = base.replace(/\.(?:js|mjs|cjs)$/, "");
  const candidats = [base, ...EXTENSIONS.map((e) => sansJs + e), ...EXTENSIONS.map((e) => join(base, "index" + e))];
  for (const c of candidats) {
    const complet = join(RACINE, c);
    if (existsSync(complet) && statSync(complet).isFile()) return normalize(c).split("\\").join("/");
  }
  return "introuvable";
}

/** Les fichiers du dépôt qu'un démarrage lit, et qui l'a fait lire chacun. */
export function fermeture(premiers: string[]): Map<string, string> {
  const vus = new Map<string, string>();
  const aLire = premiers.map((f) => ({ fichier: f, par: "le démarrage" }));
  while (aLire.length > 0) {
    const { fichier, par } = aLire.pop()!;
    if (vus.has(fichier)) continue;
    vus.set(fichier, par);
    for (const chemin of importsDExecution(readFileSync(join(RACINE, fichier), "utf8"))) {
      const cible = resoudre(fichier, chemin);
      if (cible === "introuvable") throw new Error(`${fichier} importe « ${chemin} », qui n'existe pas dans le dépôt.`);
      if (cible) aLire.push({ fichier: cible, par: fichier });
    }
  }
  return vus;
}

type Copie = { sources: string[]; destination: string };

/** Les `COPY` de chaque étape, lignes continuées recollées. */
export function copiesParEtape(dockerfile: string): Map<string, Copie[]> {
  const etapes = new Map<string, Copie[]>();
  let courante: Copie[] | null = null;
  for (const ligne of dockerfile.replace(/\\\n/g, " ").split("\n")) {
    const instruction = ligne.trim();
    const etape = /^FROM\s+\S+\s+AS\s+(\S+)/i.exec(instruction);
    if (etape) {
      courante = [];
      etapes.set(etape[1], courante);
      continue;
    }
    if (!courante || !/^COPY\s/i.test(instruction)) continue;
    if (instruction.includes("[")) throw new Error(`COPY écrit en tableau, que cette suite ne sait pas lire : ${instruction}`);
    const mots = instruction.split(/\s+/).slice(1).filter((m) => !m.startsWith("--"));
    const destination = mots.pop()!;
    // `--from=construction` lit `/app/…`, le dépôt tel que `COPY . .` l'a posé.
    const sources = mots.map((s) => posix.normalize(s.replace(/^\/app\//, "")));
    if (sources.some((s) => s.includes("*"))) throw new Error(`COPY avec un motif, que cette suite ne sait pas lire : ${instruction}`);
    courante.push({ sources, destination });
  }
  return etapes;
}

/** Où une source se pose dans l'image, relatif au dossier de travail `/app`. */
function pose(source: string, copie: Copie): string {
  const dest = copie.destination.replace(/^\/app\/?/, "./");
  const dansUnDossier = copie.sources.length > 1 || dest.endsWith("/");
  const cible = dansUnDossier ? posix.join(dest, posix.basename(source)) : dest;
  return posix.normalize(cible).replace(/^\.\/?/, "").replace(/\/$/, "");
}

function estRecopie(fichier: string, copies: Copie[]): boolean {
  return copies.some((copie) =>
    copie.sources.some((source) => {
      const ou = pose(source, copie);
      if (source === fichier) return ou === fichier;
      return fichier.startsWith(source + "/") && posix.join(ou, fichier.slice(source.length + 1)) === fichier;
    })
  );
}

/** Ce que chaque image lira au démarrage sans l'avoir. */
export function manquants(dockerfile: string): { etape: string; fichier: string; par: string }[] {
  const etapes = copiesParEtape(dockerfile);
  const absents: { etape: string; fichier: string; par: string }[] = [];
  for (const [etape, { fichiers }] of Object.entries(PREMIERS)) {
    const copies = etapes.get(etape);
    // Une étape renommée ne doit pas rendre un vert sur rien.
    if (!copies || copies.length === 0) throw new Error(`L'étape « ${etape} » n'a aucun COPY dans le Dockerfile : renommée ? La suite ne mesure plus rien.`);
    for (const [fichier, par] of fermeture(fichiers)) {
      if (!estRecopie(fichier, copies)) absents.push({ etape, fichier, par });
    }
  }
  return absents;
}

let echecs = 0;
function cas(nom: string, epreuve: () => string | null) {
  const faute = epreuve();
  if (faute === null) {
    console.log(`  ✓ ${nom}`);
    return;
  }
  echecs++;
  console.log(`  ✗ ${nom}\n${faute}`);
}

const DOCKERFILE = readFileSync(join(RACINE, "Dockerfile"), "utf8");

console.log("L'image servie porte ce que son démarrage lit\n");

cas("chaque image recopie tout ce que ses premiers fichiers importent", () => {
  const absents = manquants(DOCKERFILE);
  if (absents.length === 0) return null;
  return absents
    .map(({ etape, fichier, par }) => `      étape « ${etape} » (${PREMIERS[etape].pourquoi}) : ${fichier}, importé par ${par}, n'y est pas recopié`)
    .join("\n");
});

cas("la mesure porte sur des fichiers, jamais sur zéro", () => {
  const execution = fermeture(PREMIERS.execution.fichiers);
  const migrateur = fermeture(PREMIERS.migrateur.fichiers);
  // next.config.ts lit au moins src/profil-banc ; le serveur des migrations, son amorce.
  if (!execution.has("src/profil-banc.ts")) return "      la fermeture de next.config.ts ne contient plus src/profil-banc.ts : la lecture des imports a cassé";
  if (!migrateur.has("scripts/_amorcer-base.mjs")) return "      la fermeture du migrateur ne contient plus scripts/_amorcer-base.mjs : la lecture des imports a cassé";
  return null;
});

cas("elle sait rougir : la panne du 15 décembre, reproduite", () => {
  const avant = DOCKERFILE.split("\n")
    .filter((l) => !/^COPY\b.*scripts\/_types-perimes\.ts/.test(l.trim()))
    .join("\n");
  if (avant === DOCKERFILE) return "      le Dockerfile ne recopie plus scripts/_types-perimes.ts par une ligne à lui : ce cas ne reproduit plus rien, à réécrire";
  const absents = manquants(avant);
  return absents.some((a) => a.etape === "execution" && a.fichier === "scripts/_types-perimes.ts")
    ? null
    : "      sans sa ligne, scripts/_types-perimes.ts n'est pas réclamé : la suite ne voit plus la panne qu'elle garde";
});

cas("un import type ne réclame rien, un import vrai si", () => {
  const lus = importsDExecution(
    'import type { A } from "./a";\nimport { b } from "./b";\nexport type { C } from "./c";\nexport { d } from "./d";\n// import { e } from "./e";\nconst f = await import("./f");\nimport "./g";\nimport {\n  h,\n} from "./h";'
  );
  const attendus = ["./b", "./d", "./g", "./h", "./f"];
  const ok = attendus.every((a) => lus.includes(a)) && !lus.some((l) => ["./a", "./c", "./e"].includes(l));
  return ok ? null : `      lus : ${JSON.stringify(lus)}`;
});

if (echecs > 0) {
  console.log(`\n${echecs} échec(s).`);
  process.exit(1);
}
console.log("\nTout est vert.");
