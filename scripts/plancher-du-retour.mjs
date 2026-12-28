#!/usr/bin/env node
/**
 * LE PLANCHER DU RETOUR ARRIÈRE : refuser de remettre un code qui ne tourne plus
 * sur la base.
 *
 * Le retour arrière manuel de Scaleway (`revenir-en-arriere-scaleway.yml`) fait
 * servir l'image d'un commit sans toucher à la base. C'est sûr tant que la base
 * n'a fait qu'étendre (`.claude/rules/deployment-safety.md`) ; une migration qui
 * CONTRACTE laisse derrière elle des versions qui n'y tournent plus. La
 * première, 0272 (le verrou de `entreprises`, 27 décembre 2026) : un code
 * d'avant 0271 y crée les comptes sans contexte, ce que la base refuse, et ses
 * tournées de nuit n'y voient plus aucun compte, sans une erreur. Rien ne
 * l'aurait dit : la vérification de l'adresse publique ne regarde que la
 * réponse et la version.
 *
 * **La règle vient des migrations elles-mêmes.** Une migration qui contracte
 * porte la ligne `-- Plancher du code : <migration>.sql` : un code qui n'a pas
 * cette migration dans son `drizzle/` ne tourne plus après elle. Le commit
 * visé est refusé s'il lui en manque une. Aucune liste à tenir ici.
 *
 *   node scripts/plancher-du-retour.mjs <commit> [--depot <dossier>]
 *
 * Le dépôt doit avoir l'histoire du commit visé (`fetch-depth: 0` dans le
 * workflow) : un commit introuvable est un refus, jamais un accord.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const MARQUE = /^--\s*Plancher du code\s*:\s*(\d{4}_[a-z0-9_]+\.sql)\s*$/im;

/**
 * Les planchers que posent les migrations : `{ migration, exige }`. Un plancher
 * qui vise une migration absente ou postérieure est une faute d'écriture, et
 * lève : il ne protégerait rien en laissant croire le contraire.
 *
 * @param {{ nom: string, texte: string }[]} migrations
 * @returns {{ migration: string, exige: string }[]}
 */
export function planchers(migrations) {
  const noms = new Set(migrations.map((m) => m.nom));
  return migrations.flatMap((m) => {
    const trouve = MARQUE.exec(m.texte);
    if (!trouve) return [];
    const exige = trouve[1];
    if (!noms.has(exige)) throw new Error(`${m.nom} pose son plancher sur ${exige}, qui n'est pas dans drizzle/.`);
    if (exige >= m.nom) throw new Error(`${m.nom} pose son plancher sur ${exige}, qui ne la précède pas.`);
    return [{ migration: m.nom, exige }];
  });
}

/**
 * Les planchers que le commit visé ne franchit pas : ceux dont il n'a pas la migration.
 *
 * @param {{ migration: string, exige: string }[]} lesPlanchers
 * @param {(migration: string) => boolean} aLaMigration
 */
export function planchersNonFranchis(lesPlanchers, aLaMigration) {
  return lesPlanchers.filter((p) => !aLaMigration(p.exige));
}

/**
 * Les migrations du dossier `drizzle/` d'un dépôt, avec leur texte.
 *
 * @param {string} depot
 * @returns {{ nom: string, texte: string }[]}
 */
export function migrationsDuDepot(depot) {
  const dossier = path.join(depot, "drizzle");
  return readdirSync(dossier)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((nom) => ({ nom, texte: readFileSync(path.join(dossier, nom), "utf8") }));
}

function principal(args) {
  const commit = args[0];
  const i = args.indexOf("--depot");
  const depot = i === -1 ? process.cwd() : args[i + 1];
  if (!commit || !/^[0-9a-f]{7,40}$/.test(commit)) {
    console.error(`::error::« ${commit ?? ""} » n'est pas un commit.`);
    return 2;
  }
  const git = (...a) => execFileSync("git", ["-C", depot, ...a], { stdio: ["ignore", "pipe", "ignore"] });
  try {
    git("rev-parse", "--verify", "--quiet", `${commit}^{commit}`);
  } catch {
    console.error(`::error::Le commit ${commit} est introuvable dans l'histoire du dépôt : le plancher ne peut pas être vérifié, le retour est refusé.`);
    return 1;
  }
  const manquent = planchersNonFranchis(planchers(migrationsDuDepot(depot)), (migration) => {
    try {
      git("cat-file", "-e", `${commit}:drizzle/${migration}`);
      return true;
    } catch {
      return false;
    }
  });
  if (manquent.length > 0) {
    for (const p of manquent) {
      console.error(`::error::${p.migration} contracte la base : un code sans ${p.exige} n'y tourne plus, et ${commit} ne l'a pas.`);
    }
    console.error("Retour refusé : choisir un commit qui contient ces migrations (l'écran Réglages, ou le nom de l'image servie avant).");
    return 1;
  }
  console.log(`Plancher franchi : ${commit} contient toutes les migrations qu'exige la base.`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  process.exit(principal(process.argv.slice(2)));
}
