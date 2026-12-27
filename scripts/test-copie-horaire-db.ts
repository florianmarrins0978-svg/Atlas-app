import assert from "node:assert";
import http from "node:http";
import path from "node:path";
import os from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import pg from "pg";
import { cleDeLaCopie, reglagesManquants, resumerLaCopie, sauvegarder } from "./serveur-sauvegarde.mjs";

/**
 * LA COPIE HORAIRE DE LA PRODUCTION (SCW-16), JOUÉE PAR LA PORTE D'ENTRÉE.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * Une base « à la Scaleway » (elle n'appartient pas à `atlas_owner`), migrée
 * par le vrai migrateur, qui pose `sauvegarde_lit_tout` ; remplie par le jeu
 * de démonstration ; puis le vrai serveur de la copie, appelé comme le
 * déclencheur horaire l'appellera (POST /sauvegarder), sous `atlas_sauvegarde`,
 * qui ne traverse pas la RLS. La copie part dans un faux compartiment S3.
 *
 * Ce qui est tenu : le fichier déposé est la base entière, table par table ;
 * une copie amputée par la RLS n'est PAS déposée ; une ligne écrite pendant la
 * copie ne la fait pas jeter (l'instantané partagé) ; un dépôt refusé, deux
 * appels croisés, un réglage oublié se disent sans rien déposer.
 * ───────────────────────────────────────────────────────────────────────────
 */

const REFERENCE = process.env.DATABASE_ADMIN_URL;
if (!REFERENCE) {
  console.error("DATABASE_ADMIN_URL est requis (source scripts/monter-base-locale.sh).");
  process.exit(1);
}
const RACINE = path.join(import.meta.dirname, "..");
const MIGRATEUR = path.join(import.meta.dirname, "serveur-migrations.mjs");
const SERVEUR = path.join(import.meta.dirname, "serveur-sauvegarde.mjs");

function surLaBase(url: string, base: string, role?: string, motDePasse = ""): string {
  const u = new URL(url);
  u.pathname = `/${base}`;
  if (role) {
    u.username = role;
    u.password = motDePasse;
  }
  return u.toString();
}
const BASE = `atlas_copie_${process.pid}`;
const SUPER = surLaBase(process.env.ATLAS_BASE_SUPER ?? "postgresql://postgres:postgres_ci_pw@localhost:5432/postgres", "postgres");
const SUPER_BASE = surLaBase(SUPER, BASE);
const OWNER_BASE = surLaBase(REFERENCE, BASE);
// Le serveur se connecte SOUS ce rôle, comme en production : sur une base qui
// exige un mot de passe (celle des essais de GitHub), il lui en faut un. Il
// vit le temps de la suite, et celui d'avant est rendu à la fin.
const MOT_DE_PASSE_ESSAI = `essai-${process.pid}-${Date.now()}`;
const SAUVEGARDE_BASE = surLaBase(REFERENCE, BASE, "atlas_sauvegarde", MOT_DE_PASSE_ESSAI);

async function requete<T extends pg.QueryResultRow>(url: string, sql: string, valeurs: unknown[] = []) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    return (await c.query<T>(sql, valeurs)).rows;
  } finally {
    await c.end();
  }
}

async function attendre(port: number) {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/`)).ok) return;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw new Error(`le serveur du port ${port} n'a pas démarré`);
}

async function migrer() {
  const port = 19000 + Math.floor(Math.random() * 900);
  const enfant = spawn(process.execPath, [MIGRATEUR], { env: { ...process.env, PORT: String(port), DATABASE_URL: OWNER_BASE }, stdio: "ignore" });
  try {
    await attendre(port);
    const r = await fetch(`http://127.0.0.1:${port}/migrer`, { method: "POST" });
    return { statut: r.status, corps: await r.json() };
  } finally {
    enfant.kill("SIGTERM");
  }
}

// ── Le faux compartiment : il garde ce qu'on lui dépose, ou refuse. ─────────
type Depot = { chemin: string; corps: Buffer; entetes: http.IncomingHttpHeaders };
const depots: Depot[] = [];
let refuser = false;
const compartiment = http.createServer((req, res) => {
  const morceaux: Buffer[] = [];
  req.on("data", (m) => morceaux.push(m));
  req.on("end", () => {
    if (refuser) {
      res.writeHead(403, { "content-type": "application/xml" });
      return res.end('<?xml version="1.0" encoding="UTF-8"?><Error><Code>AccessDenied</Code><Message>refusé</Message></Error>');
    }
    // Le client S3 ajoute `?x-id=PutObject` : seul le chemin désigne l'objet.
    if (req.method === "PUT") depots.push({ chemin: decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname), corps: Buffer.concat(morceaux), entetes: req.headers });
    res.writeHead(200, { etag: '"essai"' });
    res.end();
  });
});

/** Un faux `pg_dump` devant le vrai : il peut ralentir, ou écrire en base après la copie. */
const ATELIER = mkdtempSync(path.join(os.tmpdir(), "atlas-copie-essai-"));
const VRAI_PG_DUMP = spawnSync("bash", ["-c", "command -v pg_dump"], { encoding: "utf8" }).stdout.trim();
writeFileSync(
  path.join(ATELIER, "pg_dump"),
  `#!/usr/bin/env bash
"${VRAI_PG_DUMP}" "$@"; code=$?
[ -n "\${ESSAI_PAUSE:-}" ] && sleep "$ESSAI_PAUSE"
[ -n "\${ESSAI_ECRIRE_APRES:-}" ] && psql "${SUPER_BASE}" -qtAc "$ESSAI_ECRIRE_APRES" > /dev/null
exit $code
`
);
chmodSync(path.join(ATELIER, "pg_dump"), 0o755);
const VRAI_PSQL = spawnSync("bash", ["-c", "command -v psql"], { encoding: "utf8" }).stdout.trim();
writeFileSync(
  path.join(ATELIER, "psql"),
  `#!/usr/bin/env bash
if [ -n "\${ESSAI_REFUSER_POLITIQUES:-}" ] && [[ "$*" == *pg_policies* ]]; then
  echo "ERROR:  permission denied for view pg_policies" >&2
  exit 1
fi
exec "${VRAI_PSQL}" "$@"
`
);
chmodSync(path.join(ATELIER, "psql"), 0o755);

function envDuServeur(portS3: number, autres: Record<string, string> = {}) {
  return {
    ...process.env,
    PATH: `${ATELIER}:${process.env.PATH}`,
    DATABASE_URL: SAUVEGARDE_BASE,
    SAUVEGARDE_S3_ENDPOINT: `http://127.0.0.1:${portS3}`,
    SAUVEGARDE_S3_REGION: "nl-ams",
    SAUVEGARDE_S3_BUCKET: "cause-sauvegardes",
    SAUVEGARDE_S3_ACCESS_KEY_ID: "essai",
    SAUVEGARDE_S3_SECRET_ACCESS_KEY: "essai",
    SAUVEGARDE_ESSAIS: "2",
    SAUVEGARDE_PAUSE_MS: "100",
    ...autres,
  };
}

async function avecLeServeur<T>(env: NodeJS.ProcessEnv, geste: (port: number) => Promise<T>): Promise<T> {
  const port = 19900 + Math.floor(Math.random() * 90);
  const enfant = spawn(process.execPath, [SERVEUR], { env: { ...env, PORT: String(port) }, stdio: ["ignore", "ignore", "inherit"] });
  try {
    await attendre(port);
    return await geste(port);
  } finally {
    enfant.kill("SIGTERM");
  }
}

async function appeler(port: number) {
  const r = await fetch(`http://127.0.0.1:${port}/sauvegarder`, { method: "POST" });
  return { statut: r.status, corps: (await r.json()) as Record<string, unknown> };
}

/** Lignes de données par table, telles que pg_dump les écrit. */
function comptesDuFichier(sql: string): Map<string, number> {
  const comptes = new Map<string, number>();
  let table: string | null = null;
  for (const ligne of sql.split("\n")) {
    const debut = /^COPY public\.([a-z_0-9]+) .* FROM stdin;$/.exec(ligne);
    if (debut) {
      table = debut[1];
      comptes.set(table, 0);
    } else if (ligne === "\\.") table = null;
    else if (table) comptes.set(table, (comptes.get(table) ?? 0) + 1);
  }
  return comptes;
}

async function comptesDeLaBase(): Promise<Map<string, number>> {
  const tables = await requete<{ t: string }>(SUPER_BASE, "SELECT relname AS t FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'");
  const comptes = new Map<string, number>();
  for (const { t } of tables) {
    const [{ n }] = await requete<{ n: number }>(SUPER_BASE, `SELECT count(*)::int AS n FROM public."${t}"`);
    if (n > 0) comptes.set(t, n);
  }
  return comptes;
}

let passes = 0;
let echecs = 0;
async function test(nom: string, corps: () => Promise<void> | void) {
  try {
    await corps();
    passes++;
    console.log(`  ✓ ${nom}`);
  } catch (err) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(err as Error).message.split("\n").slice(0, 12).join("\n    ")}`);
  }
}

async function principal() {
  console.log("Les règles pures de la copie");
  await test("la clé : UTC, marquée Z, à la seconde, sous horaire/", () => {
    assert.equal(cleDeLaCopie(new Date("2026-10-25T00:30:05Z")), "horaire/atlas-2026-10-25-003005Z.sql.gz");
  });
  await test("le résumé ne rend que des comptes, ou le nom de l'étape", () => {
    assert.deepEqual(resumerLaCopie(0, "…\n  ✓ Copie faite : 42 ligne(s) de données, 5000 octets.\n"), { ok: true, lignes: 42, octetsSql: 5000 });
    assert.deepEqual(resumerLaCopie(1, "❌ CE RÔLE NE VOIT PAS TOUTE LA BASE — la sauvegarde serait amputée."), { ok: false, etape: "rôle aveugle" });
    assert.deepEqual(resumerLaCopie(1, "ERROR: Key (email)=(client@exemple.fr) already exists"), { ok: false, etape: "inconnue" });
    assert.deepEqual(resumerLaCopie(0, "rien de reconnaissable"), { ok: false, etape: "résumé illisible" });
  });
  await test("chaque refus écrit par la copie a son étape dans la réponse", () => {
    // Un refus ajouté au script sans son étape partirait en « inconnue » : le
    // journal du conteneur le dirait, la réponse au déclencheur ne le dirait plus.
    const refus = ["scripts/_copier-base.sh", "scripts/_compter-lignes-sauvegarde.sh"].flatMap((f) =>
      readFileSync(path.join(RACINE, f), "utf8")
        .split("\n")
        .filter((l) => l.includes('echo "❌'))
        .map((l) => l.slice(l.indexOf("❌")).replace(/".*$/, ""))
    );
    assert.ok(refus.length >= 8, `${refus.length} refus lus`);
    const sansEtape = refus.filter((r) => resumerLaCopie(1, r).etape === "inconnue");
    assert.deepEqual(sansEtape, []);
  });
  await test("un réglage oublié se nomme, sans sa valeur, et rien ne part", async () => {
    assert.deepEqual(reglagesManquants({ DATABASE_URL: "x" }).slice(0, 2), ["SAUVEGARDE_S3_ENDPOINT", "SAUVEGARDE_S3_REGION"]);
    const r = await sauvegarder({ DATABASE_URL: "postgresql://personne@127.0.0.1:1/rien", SAUVEGARDE_S3_BUCKET: "b" } as unknown as NodeJS.ProcessEnv);
    assert.equal(r.statut, 500);
    assert.equal(r.corps.etape, "réglages");
    assert.ok(!JSON.stringify(r.corps).includes("personne"), "la réponse cite une valeur");
  });

  console.log("Une base à la Scaleway, remplie, copiée par le vrai serveur");
  await requete(SUPER, `DROP DATABASE IF EXISTS ${BASE}`);
  await requete(SUPER, `CREATE DATABASE ${BASE}`);
  await requete(SUPER_BASE, `GRANT ALL ON DATABASE ${BASE} TO atlas_owner; GRANT CREATE, USAGE ON SCHEMA public TO atlas_owner`);
  const avant = await requete<{ mdp: string | null }>(SUPER, "SELECT rolpassword AS mdp FROM pg_authid WHERE rolname = 'atlas_sauvegarde'");
  const sauvegardeExistait = avant.length > 0;
  if (!sauvegardeExistait) await requete(SUPER, "CREATE ROLE atlas_sauvegarde LOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT");
  await requete(SUPER, `ALTER ROLE atlas_sauvegarde PASSWORD '${MOT_DE_PASSE_ESSAI}'`);
  await new Promise<void>((r) => compartiment.listen(0, "127.0.0.1", () => r()));
  const portS3 = (compartiment.address() as { port: number }).port;

  try {
    const migration = await migrer();
    assert.equal(migration.statut, 200, `migrateur : ${JSON.stringify(migration.corps)}`);
    // Le jeu de démonstration, écrit en superutilisateur : de vraies lignes
    // dans des dizaines de tables sous RLS.
    const seed = spawnSync(process.execPath, [path.join(RACINE, "node_modules", "tsx", "dist", "cli.mjs"), path.join(RACINE, "src/server/db/seed.ts")], {
      cwd: RACINE,
      // Le jeu efface ce qu'il trouve et refuse une base qu'il ne connaît pas :
      // celle-ci est née dix lignes plus haut, et meurt à la fin de la suite.
      env: { ...process.env, DATABASE_URL: SUPER_BASE, DATABASE_ADMIN_URL: SUPER_BASE, ATLAS_SEED_FORCER: "oui-j-efface-tout", ATLAS_MDP_DEMO: "essai-copie-horaire" },
      encoding: "utf8",
      timeout: 5 * 60 * 1000,
    });
    assert.equal(seed.status, 0, `le jeu de démonstration n'a pas pris : ${(seed.stderr || seed.stdout).slice(-600)}`);
    const enBase = await comptesDeLaBase();
    await test(`la base a de la matière : ${enBase.size} tables remplies, ${[...enBase.values()].reduce((a, b) => a + b, 0)} lignes (au moins dix tables)`, () => assert.ok(enBase.size >= 10));

    await test("GET / : le serveur est vivant", () =>
      avecLeServeur(envDuServeur(portS3), async (port) => {
        const r = await fetch(`http://127.0.0.1:${port}/`);
        assert.equal(r.status, 200);
      })
    );

    const premiere = await avecLeServeur(envDuServeur(portS3), appeler);
    // Le rapport entre la base et sa copie déposée : c'est lui qui dit la
    // place que les copies prendront dans le compartiment.
    const [{ taille }] = await requete<{ taille: string }>(SUPER_BASE, "SELECT pg_database_size(current_database())::text AS taille");
    console.log(`    (base de ${taille} octets, copie déposée de ${premiere.corps.octets} octets, base lue en ${premiere.corps.duree_ms} ms)`);
    await test("POST /sauvegarder : 200, une clé datée, des lignes", () => {
      assert.equal(premiere.statut, 200, JSON.stringify(premiere.corps));
      assert.match(String(premiere.corps.cle), /^horaire\/atlas-\d{4}-\d{2}-\d{2}-\d{6}Z\.sql\.gz$/);
      assert.ok(Number(premiere.corps.lignes) > 0);
      assert.ok(Number(premiere.corps.duree_ms) > 0, "la durée de lecture n'est pas mesurée");
    });
    await test("un seul dépôt, dans le bon compartiment, sous cette clé", () => {
      assert.equal(depots.length, 1, `${depots.length} dépôt(s)`);
      assert.equal(depots[0].chemin, `/cause-sauvegardes/${premiere.corps.cle}`);
    });
    // Un compartiment verrouillé (Object Lock) refuse un dépôt sans empreinte
    // d'intégrité. Le client S3 l'envoie de lui-même, comme pour les fichiers
    // de l'appli dans `cause-fichiers`, verrouillé lui aussi.
    await test("le dépôt porte une empreinte d'intégrité, qu'exige un compartiment verrouillé", () => {
      const e = depots[0].entetes;
      assert.ok(Object.keys(e).some((k) => k.startsWith("x-amz-checksum-") || k === "content-md5"), Object.keys(e).join(", "));
    });
    await test("le fichier déposé est la base entière, table par table", () => {
      const sql = gunzipSync(depots[0].corps).toString("utf8");
      assert.match(sql, /^--\n-- PostgreSQL database dump/);
      const copie = comptesDuFichier(sql);
      const ecarts = [...enBase].filter(([t, n]) => copie.get(t) !== n).map(([t, n]) => `${t} : ${copie.get(t) ?? 0} copiée(s), ${n} en base`);
      assert.equal(ecarts.length, 0, ecarts.slice(0, 8).join("\n"));
      assert.equal([...copie.values()].reduce((a, b) => a + b, 0), premiere.corps.lignes);
    });

    // Une ligne écrite APRÈS la copie, avant le compte : sans l'instantané
    // partagé, le compte la verrait et jetterait une copie saine.
    await test("la table témoin de l'écriture pendant la copie est remplie", () => assert.ok(enBase.has("clients"), "clients vide : choisir une autre table"));
    const ecriture = `INSERT INTO clients (entreprise_id, nom) SELECT entreprise_id, 'Écrit pendant la copie' FROM clients LIMIT 1`;
    const pendant = await avecLeServeur(envDuServeur(portS3, { ESSAI_ECRIRE_APRES: ecriture }), appeler);
    await test("une ligne écrite pendant la copie ne la fait pas jeter", () => {
      assert.equal(pendant.statut, 200, JSON.stringify(pendant.corps));
      assert.equal(depots.length, 2);
    });
    await test("et le compte a bien lu l'instantané : la base vivante a une ligne de plus que la copie acceptée", async () => {
      // Sans l'instantané, le compte aurait vu cette ligne, et refusé la copie.
      const dansLaCopie = comptesDuFichier(gunzipSync(depots[1].corps).toString("utf8")).get("clients");
      const [{ n }] = await requete<{ n: number }>(SUPER_BASE, "SELECT count(*)::int AS n FROM clients");
      assert.equal(n, Number(dansLaCopie) + 1, `${dansLaCopie} dans la copie, ${n} en base`);
    });

    // Le contrôle des droits refusé par la base, la copie elle-même réussie :
    // un silence pris pour « aucune table aveugle » rouvrait le faux vert du
    // 27 août 2026.
    const sansControle = await avecLeServeur(envDuServeur(portS3, { ESSAI_REFUSER_POLITIQUES: "1" }), appeler);
    await test("le contrôle des droits refusé par la base : la copie est refusée, rien n'est déposé", () => {
      assert.equal(sansControle.statut, 500, JSON.stringify(sansControle.corps));
      assert.equal(sansControle.corps.etape, "question à la base");
      assert.equal(depots.length, 2, `${depots.length} dépôt(s)`);
    });

    // La politique de lecture retirée d'une table remplie : pg_dump obéit et
    // copie une partie des lignes. C'est la copie amputée du 27 août 2026.
    const aveugle = [...enBase.keys()].find((t) => t === "clients") ?? [...enBase.keys()][0];
    await requete(SUPER_BASE, `DROP POLICY sauvegarde_lit_tout ON public."${aveugle}"`);
    const amputee = await avecLeServeur(envDuServeur(portS3), appeler);
    await test("une copie amputée par la RLS : refusée, et rien n'est déposé", () => {
      assert.equal(amputee.statut, 500, JSON.stringify(amputee.corps));
      assert.equal(amputee.corps.etape, "rôle aveugle");
      assert.equal(depots.length, 2, `${depots.length} dépôt(s)`);
    });
    await requete(SUPER_BASE, `CREATE POLICY sauvegarde_lit_tout ON public."${aveugle}" FOR SELECT TO atlas_sauvegarde USING (true)`);

    refuser = true;
    const refusee = await avecLeServeur(envDuServeur(portS3), appeler);
    refuser = false;
    await test("un dépôt refusé : 502, l'étape et le code, sans rien de la base", () => {
      assert.equal(refusee.statut, 502, JSON.stringify(refusee.corps));
      assert.equal(refusee.corps.etape, "dépôt");
      assert.equal(refusee.corps.http, 403);
    });

    const croises = await avecLeServeur(envDuServeur(portS3, { ESSAI_PAUSE: "2" }), (port) => Promise.all([appeler(port), new Promise((r) => setTimeout(r, 300)).then(() => appeler(port))]));
    await test("deux appels croisés : une copie, et un 409 pour l'autre", () => {
      assert.deepEqual(croises.map((c) => c.statut).sort(), [200, 409], JSON.stringify(croises));
    });

    const sansBase = await avecLeServeur(envDuServeur(portS3, { DATABASE_URL: surLaBase(REFERENCE!, `${BASE}_absente`, "atlas_sauvegarde") }), appeler);
    await test("une base injoignable : 503, son code, et rien n'est déposé", () => {
      assert.equal(sansBase.statut, 503, JSON.stringify(sansBase.corps));
      assert.equal(sansBase.corps.etape, "base injoignable");
    });
    await test("aucune copie refusée n'a laissé de dépôt", () => assert.equal(depots.length, 3, `${depots.length} dépôt(s)`));
  } finally {
    compartiment.close();
    rmSync(ATELIER, { recursive: true, force: true });
    await requete(SUPER, `DROP DATABASE IF EXISTS ${BASE} WITH (FORCE)`);
    if (!sauvegardeExistait) await requete(SUPER, "DROP ROLE IF EXISTS atlas_sauvegarde");
    // L'empreinte gardée se repose telle quelle : PostgreSQL reconnaît une
    // empreinte SCRAM et ne la chiffre pas une seconde fois.
    else if (avant[0].mdp) await requete(SUPER, `ALTER ROLE atlas_sauvegarde PASSWORD '${avant[0].mdp.replace(/'/g, "''")}'`);
    else await requete(SUPER, "ALTER ROLE atlas_sauvegarde PASSWORD NULL");
  }

  console.log(`\n${passes} test(s) réussi(s), ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

principal().catch((err) => {
  console.error(err);
  process.exit(1);
});
