// ═══════════════════════════════════════════════════════════════════════════
// `npm run voir` NE PHOTOGRAPHIE JAMAIS LA PORTE À LA PLACE DE L'ÉCRAN
// ═══════════════════════════════════════════════════════════════════════════
//
// **Trouvé le 17 décembre 2026, sur un serveur froid.** La commande demandée
// pour `/reglages/documents/conditions` a rendu le texte de `/bienvenue`, la
// porte d'entrée, et elle a fini en succès. Elle attendait 800 ms après le
// clic sur « Se connecter » ; la connexion en a pris 2 800 sur un serveur qui
// compilait encore. L'écran demandé partait donc sans le cookie de session, et
// le middleware le renvoyait à la porte. Rien ne le disait : une session qui
// lit la sortie croit avoir REGARDÉ l'écran, et c'est exactement la faute que
// la commande existe pour empêcher (`.claude/rules/regarder-l-ecran.md`).
//
// Ce contrôle tient quatre bouts :
//   1. une connexion refusée fait échouer la commande, et elle dit pourquoi ;
//   2. une connexion qui marche rend l'écran DEMANDÉ, et le nomme ;
//   3. un écran qui mène ailleurs la fait échouer, en nommant les deux ;
//   4. les documents à accepter se franchissent : l'appli pose ce mur à chaque
//      nouvelle version des conditions, et la commande le cherchait trop tôt,
//      avant que l'appli y renvoie.
//
// Jouée seule, sans `ATLAS_ADRESSE`, elle vise `localhost:3000` : chez lui,
// ce peut être l'atelier d'une autre session. Le lanceur des suites la pose.
//
// Le serveur froid lui-même ne se rejoue pas ici : le lanceur des suites a
// déjà compilé `/login` quand cette suite passe. Le refus le remplace, et il
// ferme la même porte : la commande n'a plus le droit de conclure sans avoir
// vu la connexion aboutir.
// ═══════════════════════════════════════════════════════════════════════════
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Pool } from "pg";

const TSX = path.join(__dirname, "..", "node_modules", "tsx", "dist", "cli.mjs");
const dossier = mkdtempSync(path.join(tmpdir(), "voir-"));

function voir(chemin: string, env: Record<string, string> = {}) {
  const r = spawnSync(process.execPath, [TSX, path.join(__dirname, "voir-un-ecran.mts"), chemin, "--dossier", dossier], {
    cwd: path.join(__dirname, ".."),
    encoding: "utf8",
    env: { ...process.env, ...env },
    timeout: 180_000,
  });
  return { code: r.status, sortie: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message.split("\n").join("\n    ")}`);
  }
}

console.log("\n📸 npm run voir rend l'écran demandé, ou échoue en le disant");

// Une adresse qui n'existe nulle part : le seuil de connexion se compte par
// adresse, et celle du compte de démonstration reste ainsi intacte pour les
// suites suivantes.
cas("une connexion refusée fait échouer la commande, avec le message de l'écran", () => {
  const r = voir("/reglages/documents/conditions", { ATLAS_EMAIL: `personne-${Date.now()}@cause.invalid` });
  assert.notEqual(r.code, 0, `la commande a rendu un succès sur une connexion refusée :\n${r.sortie.slice(0, 600)}`);
  assert.match(r.sortie, /connexion/i, `le refus ne parle pas de la connexion :\n${r.sortie.slice(0, 600)}`);
  assert.match(r.sortie, /incorrect/i, `le message de l'écran de connexion n'est pas rendu :\n${r.sortie.slice(0, 600)}`);
});

cas("une connexion qui marche rend l'écran demandé, et le nomme", () => {
  const r = voir("/reglages/documents/conditions");
  assert.equal(r.code, 0, `la commande a échoué :\n${r.sortie.slice(0, 600)}`);
  const entete = r.sortie.split("\n").find((l) => l.startsWith("── "));
  assert.ok(entete, `aucun en-tête « ── chemin ── adresse » :\n${r.sortie.slice(0, 600)}`);
  assert.match(entete, /── \/reglages\/documents\/conditions ── \S+\/reglages\/documents\/conditions$/, entete);
});

// Un écran qui mène ailleurs, ici la page du code de double vérification sans
// connexion en attente (`src/app/login/code/page.tsx:18`) : ce qui est atteint
// n'est pas ce qui est demandé, et la commande le dit au lieu de rendre l'autre
// écran sous le nom du premier. Aucune liste de murs à tenir : la règle compare
// l'adresse demandée à l'adresse atteinte.
cas("un écran qui mène ailleurs fait échouer la commande, en nommant les deux adresses", () => {
  const r = voir("/login/code");
  assert.notEqual(r.code, 0, `la commande a rendu un succès sur un autre écran que celui demandé :\n${r.sortie.slice(0, 600)}`);
  assert.match(r.sortie, /\/login\/code a mené à \/\S*/, `le refus ne nomme pas les deux adresses :\n${r.sortie.slice(0, 600)}`);
});

// Les acceptations du compte de démonstration sont relevées, retirées le temps
// du cas, puis remises telles quelles : les suites suivantes retrouvent la base
// qu'elles attendent, que le cas passe ou non.
async function sansSesAcceptations(fn: () => void) {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const qui = "(SELECT id FROM users WHERE email = 'demo@atlas.local')";
  const { rows } = await pool.query(`SELECT * FROM acceptations_documents WHERE utilisateur_id = ${qui}`);
  try {
    assert.ok(rows.length > 0, "le compte de démonstration n'a aucune acceptation : rien à retirer, le cas ne mesurerait rien");
    await pool.query(`DELETE FROM acceptations_documents WHERE utilisateur_id = ${qui}`);
    fn();
  } finally {
    await pool.query(`DELETE FROM acceptations_documents WHERE utilisateur_id = ${qui}`);
    for (const r of rows) {
      const colonnes = Object.keys(r);
      await pool.query(
        `INSERT INTO acceptations_documents (${colonnes.join(", ")}) VALUES (${colonnes.map((_, i) => `$${i + 1}`).join(", ")})`,
        colonnes.map((c) => r[c]),
      );
    }
    await pool.end();
  }
}

async function main() {
  await sansSesAcceptations(() =>
    cas("les documents à accepter se franchissent, et l'écran demandé est rendu", () => {
      const r = voir("/reglages/documents/conditions");
      assert.equal(r.code, 0, `la commande n'a pas franchi les documents à accepter :\n${r.sortie.slice(0, 600)}`);
      assert.match(r.sortie, /── \/reglages\/documents\/conditions ── \S+\/reglages\/documents\/conditions\n/, r.sortie.slice(0, 300));
    }),
  );

  rmSync(dossier, { recursive: true, force: true });
  console.log(echecs === 0 ? "\n✅ 0 échec" : `\n❌ ${echecs} échec(s)`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
