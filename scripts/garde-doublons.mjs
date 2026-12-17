#!/usr/bin/env node
/**
 * UN DOUBLON SE DIT À LA SECONDE OÙ IL S'ÉCRIT, pas cinquante minutes plus tard.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Sa demande du 16 décembre 2026 :** *« je veux que la règle pas de doublons
 * et pas de rustines passe en priorité »*.
 *
 * `test-pas-de-doublon.ts` REFUSE dans la batterie. Mais une session peut
 * écrire toute une fonction, ses appelants et ses tests avant de l'entendre,
 * et défaire coûte alors une heure. Ce garde parle dès que le fichier est
 * enregistré : la fonction qu'on vient d'exporter existe déjà ailleurs dans
 * `src/`, voici où.
 *
 * **Il AVERTIT, il ne bloque pas**, et c'est délibéré. Déplacer une fonction
 * d'un fichier à un autre crée un doublon le temps du geste ; un garde qui
 * refuserait ce geste juste se ferait contourner le jour même, et l'on
 * perdrait la protection sans le voir. Le refus est le métier de la batterie.
 *
 * **Il lit la même règle que la batterie** (`_doublons.mjs`) : il se tait sur
 * un doublon déjà dans la dette, et parle dès qu'un nom neuf apparaît en double
 * ou qu'un doublon connu gagne une copie, exportée ou locale. Branché APRÈS l'écriture
 * (`PostToolUse`) : il lit le fichier tel qu'il est vraiment, plutôt qu'un
 * morceau d'édition.
 * ───────────────────────────────────────────────────────────────────────────
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  estUnSourceDeSrc,
  fonctionsDe,
  lireSrc,
  doublonsDe,
  copiesLocalesDe,
  ecartsALaDette,
  DETTE,
  DETTE_LOCALE,
  CE_QU_ON_FAIT,
} from "./_doublons.mjs";

const OUTILS_QUI_ECRIVENT = new Set(["Write", "Edit", "MultiEdit"]);
const RACINE_DU_DEPOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * L'avertissement pour un fichier qu'on vient d'écrire, ou `null`.
 *
 * `racine` se donne pour que la suite qui l'éprouve puisse lui montrer un
 * `src/` de son choix.
 */
export function avertissement(outil, entree, racine = RACINE_DU_DEPOT) {
  if (!OUTILS_QUI_ECRIVENT.has(outil)) return null;
  const chemin = entree?.file_path;
  if (typeof chemin !== "string") return null;
  const relatif = path.relative(racine, path.resolve(racine, chemin)).replace(/\\/g, "/");
  if (!estUnSourceDeSrc(relatif)) return null;

  let texte;
  try {
    texte = readFileSync(path.join(racine, relatif), "utf8");
  } catch {
    // Le fichier n'existe plus (l'écriture a échoué) : rien à comparer.
    return null;
  }
  const { exportees, locales } = fonctionsDe(texte, relatif);
  const noms = [...exportees, ...locales];
  if (noms.length === 0) return null;

  // La même comparaison que la batterie, restreinte aux noms de CE fichier.
  const lu = lireSrc(racine, noms);
  const exportsEnDouble = ecartsALaDette(doublonsDe(lu.exportees), DETTE);
  const copiesLocales = ecartsALaDette(copiesLocalesDe(lu.exportees, lu.locales), DETTE_LOCALE);
  // Un export en double ne concerne ce fichier que par ce qu'il EXPORTE : sa
  // fonction locale du même nom est une copie locale, comptée juste dessous.
  const graves = [
    ...[...exportsEnDouble.nouveaux, ...exportsEnDouble.enTrop]
      .filter((d) => exportees.includes(d.nom))
      .map((d) => ({ ...d, sorte: "exportée" })),
    ...[...copiesLocales.nouveaux, ...copiesLocales.enTrop].map((d) => ({
      ...d,
      sorte: "locale",
      fichiers: [...d.fichiers, ...(lu.exportees.get(d.nom) ?? [])],
    })),
  ];
  if (graves.length === 0) return null;

  const lignes = [`Doublon : ${relatif} déclare une fonction dont le nom existe déjà ailleurs dans src/.`, ""];
  for (const { nom, fichiers, sorte } of graves) {
    lignes.push(`  ${nom} (copie ${sorte}), aussi dans :`);
    for (const f of fichiers.filter((f) => f !== relatif)) lignes.push(`    ${f}`);
  }
  lignes.push(
    "",
    CE_QU_ON_FAIT,
    "",
    "Si c'est un déplacement en cours, finir le geste : l'ancienne copie se SUPPRIME.",
    "`scripts/test-pas-de-doublon.ts` refuse ce doublon dans la batterie."
  );
  return lignes.join("\n");
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("garde-doublons.mjs")) {
  let brut = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (c) => {
    brut += c;
  });
  process.stdin.on("end", () => {
    let message = null;
    try {
      const { tool_name: outil, tool_input: entree } = JSON.parse(brut || "{}");
      message = avertissement(outil, entree);
    } catch (e) {
      // Un avertissement n'a pas le droit de gêner une session : on le dit sur
      // la sortie d'erreur, et l'on se tait.
      process.stderr.write(`garde-doublons : entrée illisible (${e instanceof Error ? e.message : e})\n`);
    }
    process.stdout.write(
      JSON.stringify(message ? { hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: message } } : {})
    );
  });
}
