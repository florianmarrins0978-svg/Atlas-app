/**
 * LE PLANCHER DU RETOUR ARRIÈRE (`scripts/plancher-du-retour.mjs`) — sa revue
 * du second temps du verrou, 27 décembre 2026 : après 0272, le retour arrière
 * manuel de Scaleway acceptait n'importe quel commit, y compris un code d'avant
 * 0271 qui crée les comptes sans contexte et dont les tournées de nuit ne voient
 * plus aucun compte.
 *
 * Ce que la suite exige :
 *   A. le vrai dossier `drizzle/` pose le plancher de 0272 sur 0271 ;
 *   B. dans un dépôt d'essai bâti ici (aucune dépendance à l'histoire du
 *      clone, qui peut être court), un commit sans la migration exigée est
 *      refusé, un commit qui l'a est accepté, un commit inconnu est refusé ;
 *   C. un plancher mal écrit (migration absente, ou postérieure) lève.
 *
 *   npx tsx scripts/test-plancher-du-retour.ts
 */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { migrationsDuDepot, planchers, planchersNonFranchis } from "./plancher-du-retour.mjs";

const RACINE = path.resolve(import.meta.dirname, "..");
const SCRIPT = path.join(RACINE, "scripts", "plancher-du-retour.mjs");

let echecs = 0;
let passes = 0;
function essai(nom: string, corps: () => void) {
  try {
    corps();
    passes++;
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : String(e)}`);
  }
}

function lancer(commit: string, depot: string) {
  const r = spawnSync(process.execPath, [SCRIPT, commit, "--depot", depot], { encoding: "utf8" });
  return { code: r.status, sortie: `${r.stdout}${r.stderr}` };
}

console.log("=== Le plancher du retour arrière ===\n");

essai("A. le dossier drizzle/ pose le plancher de 0272 sur 0271", () => {
  const p = planchers(migrationsDuDepot(RACINE));
  assert.ok(
    p.some((x) => x.migration === "0272_verrou_des_entreprises_allume.sql" && x.exige === "0271_verrou_des_entreprises.sql"),
    `0272 ne pose pas son plancher : un retour avant 0271 serait accepté. Lus : ${JSON.stringify(p)}`
  );
});

// Le dépôt d'essai : un commit d'avant (0001 seule), puis un commit qui ajoute
// 0002 et 0003, celle-ci contractant la base sous le plancher de 0002.
const depot = mkdtempSync(path.join(tmpdir(), "plancher-"));
try {
  const git = (...a: string[]) =>
    execFileSync("git", ["-C", depot, "-c", "user.name=essai", "-c", "user.email=essai@exemple.invalid", ...a], { encoding: "utf8" }).trim();
  git("init", "-q");
  mkdirSync(path.join(depot, "drizzle"));
  writeFileSync(path.join(depot, "drizzle", "0001_a.sql"), "SELECT 1;\n");
  git("add", ".");
  git("commit", "-q", "-m", "avant");
  const avant = git("rev-parse", "--short=12", "HEAD");
  writeFileSync(path.join(depot, "drizzle", "0002_b.sql"), "SELECT 2;\n");
  writeFileSync(path.join(depot, "drizzle", "0003_c.sql"), "-- Plancher du code : 0002_b.sql\nALTER TABLE t FORCE ROW LEVEL SECURITY;\n");
  git("add", ".");
  git("commit", "-q", "-m", "apres");
  const apres = git("rev-parse", "--short=12", "HEAD");

  essai("B. un commit sans la migration exigée est refusé, et le dit", () => {
    const r = lancer(avant, depot);
    assert.equal(r.code, 1, r.sortie);
    assert.match(r.sortie, /0003_c\.sql contracte la base : un code sans 0002_b\.sql/);
  });
  essai("B. un commit qui a la migration exigée est accepté", () => {
    const r = lancer(apres, depot);
    assert.equal(r.code, 0, r.sortie);
  });
  essai("B. un commit inconnu est refusé, jamais accepté", () => {
    const r = lancer("0123456789ab", depot);
    assert.equal(r.code, 1, r.sortie);
    assert.match(r.sortie, /introuvable/);
  });
  essai("B. un champ qui n'est pas un commit est refusé avant toute commande", () => {
    assert.equal(lancer("main; rm -rf /", depot).code, 2);
  });
} finally {
  rmSync(depot, { recursive: true, force: true });
}

essai("C. un plancher sur une migration absente, ou qui ne la précède pas, lève", () => {
  assert.throws(() => planchers([{ nom: "0003_c.sql", texte: "-- Plancher du code : 0002_b.sql\n" }]), /n'est pas dans drizzle/);
  assert.throws(
    () => planchers([{ nom: "0002_b.sql", texte: "-- Plancher du code : 0003_c.sql\n" }, { nom: "0003_c.sql", texte: "" }]),
    /ne la précède pas/
  );
  assert.deepEqual(planchersNonFranchis([{ migration: "0003_c.sql", exige: "0002_b.sql" }], () => true), []);
});

console.log(`\n${passes} réussi(s), ${echecs} échoué(s)`);
process.exit(echecs > 0 ? 1 : 0);
