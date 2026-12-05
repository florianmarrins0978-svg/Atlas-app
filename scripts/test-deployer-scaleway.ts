import assert from "node:assert";
import http from "node:http";
import { spawn } from "node:child_process";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { etatDuDeploiement, sertLeCommit, versionAnnoncee } from "./deployer-scaleway.mjs";
import { resumerLeJournal } from "./serveur-migrations.mjs";

/**
 * LE DÉPLOIEMENT SUR SCALEWAY, ÉPROUVÉ SANS SCALEWAY.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * Le vrai déploiement ne se joue pas ici : il demande le compte du patron.
 * Ce qui se joue, c'est chaque décision de l'outil, contre une fausse API qui
 * répond comme la vraie (chemins et champs relevés dans le SDK officiel,
 * `@scaleway/sdk-container` 2.24.0, version v1), et le vrai migrateur contre une
 * vraie base quand elle est montée.
 *
 * Chaque cas qui doit ARRÊTER le déploiement est joué : un contrôle qui n'a
 * jamais rougi ne prouve rien (`AGENTS.md`). Le plus important est celui du
 * 4 décembre 2026 : `live` répond 200 alors que la configuration est fausse.
 * ───────────────────────────────────────────────────────────────────────────
 */

const OUTIL = path.join(import.meta.dirname, "deployer-scaleway.mjs");
const MIGRATEUR = path.join(import.meta.dirname, "serveur-migrations.mjs");

let passes = 0;
let echecs = 0;
async function test(nom: string, corps: () => Promise<void> | void) {
  try {
    await corps();
    passes++;
    console.log(`  ✓ ${nom}`);
  } catch (err) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(err as Error).message}`);
  }
}

function lancer(args: string[], env: Record<string, string>): Promise<{ code: number | null; sortie: string }> {
  return new Promise((resolve) => {
    const enfant = spawn(process.execPath, [OUTIL, ...args], {
      env: { ...process.env, SCW_SECRET_KEY: "cle-factice", SCW_REGION: "nl-ams", PAS_MS: "20", RELANCE_MS: "100", ATTENTE_DEPLOIEMENT_MS: "3000", ATTENTE_VERIFICATION_MS: "600", ...env },
    });
    let sortie = "";
    enfant.stdout.on("data", (d) => (sortie += d));
    enfant.stderr.on("data", (d) => (sortie += d));
    enfant.on("close", (code) => resolve({ code, sortie }));
  });
}

function serveur(gerer: (req: http.IncomingMessage, res: http.ServerResponse, corps: string) => void): Promise<{ url: string; fermer: () => void }> {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      let corps = "";
      req.on("data", (d) => (corps += d));
      req.on("end", () => gerer(req, res, corps));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, fermer: () => s.close() }));
  });
}

/**
 * Une fausse API Scaleway, celle de la version v1 (`@scaleway/sdk-container`
 * 2.24.0, `dist/v1`) : chemins `/containers/v1/…`, champs `image`,
 * `public_endpoint`, `updated_at`, plus de `ready_at`. Changer l'image
 * déploie aussitôt (statut `updating`).
 *
 * Et elle répond 404 « Container was not found » à l'ancienne v1beta1 : c'est
 * ce que Scaleway a répondu le 5 décembre 2026 pour un conteneur créé dans la
 * console, et ce qui a arrêté le premier déploiement.
 */
async function fausseApi(reaction: "redeploie" | "erreur" | "reste-pret") {
  const appels: string[] = [];
  const conteneur: Record<string, unknown> = {
    id: "c1",
    status: "ready",
    image: "rg/cause:ancien",
    updated_at: new Date(Date.now() - 3600_000).toISOString(),
    public_endpoint: "https://cause-c1.functions.fnc.nl-ams.scw.cloud",
    error_message: null,
  };
  let lectures = 0;
  const s = await serveur((req, res, corps) => {
    appels.push(`${req.method} ${req.url}`);
    if (req.headers["x-auth-token"] !== "cle-factice") {
      res.writeHead(401).end("{}");
      return;
    }
    if (!req.url?.startsWith("/containers/v1/")) {
      res.writeHead(404, { "content-type": "application/json" }).end('{"message":"Container was not found"}');
      return;
    }
    if (req.method === "PATCH") {
      conteneur.image = JSON.parse(corps).image;
      conteneur.updated_at = new Date().toISOString();
      if (reaction !== "reste-pret") conteneur.status = "updating";
      lectures = 0;
    }
    if (req.method === "POST" && req.url.endsWith("/redeploy")) {
      conteneur.status = "updating";
      lectures = 0;
    }
    if (req.method === "GET" && conteneur.status === "updating" && ++lectures >= 2) {
      if (reaction === "erreur") {
        conteneur.status = "error";
        conteneur.error_message = "image introuvable";
      } else {
        conteneur.status = "ready";
      }
    }
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(conteneur));
  });
  return { ...s, appels, conteneur };
}

async function principal() {
  console.log("Décisions pures");

  await test("prêt, mais aucun déploiement vu depuis la demande : pas fini", () => {
    const e = etatDuDeploiement({ status: "ready", image: "i:2" }, "i:2", false);
    assert.equal(e.fini, false);
    assert.equal(e.pretSansDeploiementVu, true);
  });
  await test("prêt APRÈS un déploiement vu, sur la bonne image : fini et vert", () => {
    assert.deepEqual(etatDuDeploiement({ status: "ready", image: "i:2" }, "i:2", true), { fini: true, ok: true });
  });
  await test("en cours de déploiement : pas fini", () => {
    assert.equal(etatDuDeploiement({ status: "updating", image: "i:2" }, "i:2", true).fini, false);
  });
  await test("statut error : fini et rouge, avec le message de Scaleway", () => {
    assert.deepEqual(etatDuDeploiement({ status: "error", image: "i:2", error_message: "boum" }, "i:2", true), { fini: true, ok: false, raison: "boum" });
  });
  await test("une autre image enregistrée (un second déploiement s'est croisé) : rouge", () => {
    assert.equal(etatDuDeploiement({ status: "ready", image: "i:3" }, "i:2", true).ok, false);
  });
  await test("la version se lit dans /api/health/banc, et le commit doit y être un mot entier", () => {
    const html = "<dl><dt>Version exécutée</dt><dd>04/12/2026 18:04, 4eb561bd3a1c, main</dd></dl>";
    assert.equal(versionAnnoncee(html), "04/12/2026 18:04, 4eb561bd3a1c, main");
    assert.equal(sertLeCommit(html, "4eb561bd3a1c"), true);
    assert.equal(sertLeCommit(html, "4eb561"), false);
    assert.equal(sertLeCommit("<p>rien</p>", "4eb561bd3a1c"), false);
  });
  await test("le résumé du migrateur ne garde que des comptes et un nom de fichier", () => {
    const vert = resumerLeJournal(0, "Application de 0214_x.sql...\n1 migration(s) appliquée(s) (213 déjà à jour).\n");
    assert.deepEqual(vert, { ok: true, appliquees: 1, dejaAJour: 213, migrationEnEchec: null });
    const rouge = resumerLeJournal(1, '❌ Échec de la migration 0215_y.sql — annulée intégralement.\nerror: Key (email)=(client@exemple.fr) already exists');
    assert.deepEqual(rouge, { ok: false, appliquees: null, dejaAJour: null, migrationEnEchec: "0215_y.sql" });
    assert.ok(!JSON.stringify(rouge).includes("client@exemple.fr"), "une donnée de client passerait dans un journal public");
  });

  console.log("Bascule, contre une fausse API Scaleway");

  await test("bascule : change l'image, attend le prêt, rend vert", async () => {
    const a = await fausseApi("redeploie");
    const r = await lancer(["basculer", "--conteneur", "c1", "--image", "rg/cause:neuf"], { SCW_API: a.url });
    a.fermer();
    assert.equal(r.code, 0, r.sortie);
    assert.equal(a.conteneur.image, "rg/cause:neuf");
    assert.ok(a.appels.includes("PATCH /containers/v1/regions/nl-ams/containers/c1"), a.appels.join(" | "));
  });
  // Le 5 décembre 2026 : l'ancienne API répondait 404 pour un conteneur bien là.
  await test("aucun appel ne vise l'ancienne API v1beta1", async () => {
    const a = await fausseApi("redeploie");
    await lancer(["basculer", "--conteneur", "c1", "--image", "rg/cause:neuf"], { SCW_API: a.url });
    a.fermer();
    assert.ok(a.appels.length > 0 && a.appels.every((x) => x.includes("/containers/v1/")), a.appels.join(" | "));
  });
  await test("l'image déjà servie n'est pas redéployée : vert, sans PATCH", async () => {
    const a = await fausseApi("redeploie");
    const r = await lancer(["basculer", "--conteneur", "c1", "--image", "rg/cause:ancien"], { SCW_API: a.url });
    a.fermer();
    assert.equal(r.code, 0, r.sortie);
    assert.ok(!a.appels.some((x) => x.startsWith("PATCH")), a.appels.join(" | "));
  });
  await test("image-actuelle lit le champ « image » de la v1", async () => {
    const a = await fausseApi("redeploie");
    const r = await lancer(["image-actuelle", "--conteneur", "c1"], { SCW_API: a.url });
    a.fermer();
    assert.equal(r.sortie.trim(), "rg/cause:ancien");
  });
  await test("bascule : un statut error arrête, code non nul", async () => {
    const a = await fausseApi("erreur");
    const r = await lancer(["basculer", "--conteneur", "c1", "--image", "rg/cause:neuf"], { SCW_API: a.url });
    a.fermer();
    assert.notEqual(r.code, 0);
    assert.match(r.sortie, /image introuvable/);
  });
  await test("bascule : si le changement d'image ne lance rien, le déploiement est demandé explicitement", async () => {
    const a = await fausseApi("reste-pret");
    const r = await lancer(["basculer", "--conteneur", "c1", "--image", "rg/cause:neuf"], { SCW_API: a.url });
    a.fermer();
    assert.equal(r.code, 0, r.sortie);
    assert.ok(a.appels.some((x) => x.endsWith("/containers/c1/redeploy")), a.appels.join(" | "));
  });
  await test("sans clé, rien ne part et le message nomme le secret manquant", async () => {
    const r = await lancer(["basculer", "--conteneur", "c1", "--image", "x"], { SCW_SECRET_KEY: "" });
    assert.notEqual(r.code, 0);
    assert.match(r.sortie, /SCW_SECRET_KEY/);
  });
  // Le 5 décembre 2026, Paris était fermé aux bases gérées : la pile est partie
  // à Amsterdam. Une région écrite en dur (fr-par) aurait visé des conteneurs
  // qui n'existent pas ; une région oubliée ne doit pas retomber sur Paris.
  await test("sans région, rien ne part et le message nomme la variable", async () => {
    const r = await lancer(["basculer", "--conteneur", "c1", "--image", "x"], { SCW_REGION: "" });
    assert.notEqual(r.code, 0);
    assert.match(r.sortie, /SCW_REGION/);
  });
  await test("la région donnée est celle qu'on appelle", async () => {
    const a = await fausseApi("redeploie");
    await lancer(["basculer", "--conteneur", "c1", "--image", "rg/cause:neuf"], { SCW_API: a.url });
    a.fermer();
    assert.ok(a.appels.length > 0 && a.appels.every((x) => x.includes("/regions/nl-ams/")), a.appels.join(" | "));
  });
  await test("la clé n'apparaît jamais dans ce que l'outil écrit", async () => {
    const a = await fausseApi("erreur");
    const r = await lancer(["basculer", "--conteneur", "c1", "--image", "rg/cause:neuf"], { SCW_API: a.url });
    a.fermer();
    assert.ok(!r.sortie.includes("cle-factice"));
  });

  console.log("Migrations : seulement sur un 200 du migrateur");

  async function fauxMigrateur(reponses: Array<[number, unknown]>) {
    let i = 0;
    return serveur((req, res) => {
      const [statut, corps] = reponses[Math.min(i++, reponses.length - 1)];
      res.writeHead(statut, { "content-type": "application/json" }).end(JSON.stringify(corps));
    });
  }
  await test("un migrateur qui se réveille (503) puis répond vert : vert", async () => {
    const a = await fausseApi("redeploie");
    const m = await fauxMigrateur([[503, {}], [200, { ok: true, appliquees: 1, dejaAJour: 213 }]]);
    const r = await lancer(["migrer", "--conteneur", "c1", "--image", "rg/cause-migrateur:neuf"], { SCW_API: a.url, MIGRATEUR_URL: `${m.url}/migrer` });
    a.fermer();
    m.fermer();
    assert.equal(r.code, 0, r.sortie);
  });
  await test("une migration en échec : rouge, et le nom du fichier est dit", async () => {
    const a = await fausseApi("redeploie");
    const m = await fauxMigrateur([[500, { ok: false, migrationEnEchec: "0215_y.sql" }]]);
    const r = await lancer(["migrer", "--conteneur", "c1", "--image", "rg/cause-migrateur:neuf"], { SCW_API: a.url, MIGRATEUR_URL: `${m.url}/migrer` });
    a.fermer();
    m.fermer();
    assert.notEqual(r.code, 0);
    assert.match(r.sortie, /0215_y\.sql/);
  });
  await test("un 200 qui ne dit pas ok:true n'est pas vert", async () => {
    const a = await fausseApi("redeploie");
    const m = await fauxMigrateur([[200, { statut: "vivant" }]]);
    const r = await lancer(["migrer", "--conteneur", "c1", "--image", "rg/cause-migrateur:neuf"], { SCW_API: a.url, MIGRATEUR_URL: `${m.url}/migrer` });
    a.fermer();
    m.fermer();
    assert.notEqual(r.code, 0);
  });

  console.log("Vérification de l'adresse publique");

  async function fausseAppli(live: number, ready: number, version: string) {
    return serveur((req, res) => {
      if (req.url === "/api/health/live") return void res.writeHead(live).end("{}");
      if (req.url === "/api/health/ready") return void res.writeHead(ready).end("{}");
      if (req.url === "/api/health/banc") return void res.writeHead(200).end(`<dt>Version exécutée</dt><dd>${version}</dd>`);
      res.writeHead(404).end();
    });
  }
  await test("tout répond et c'est le bon commit : vert", async () => {
    const s = await fausseAppli(200, 200, "04/12/2026 21:00, abc123def456, main");
    const r = await lancer(["verifier", "--url", s.url, "--commit", "abc123def456"], {});
    s.fermer();
    assert.equal(r.code, 0, r.sortie);
  });
  await test("live 200 mais ready 503 (configuration fausse) : ROUGE", async () => {
    const s = await fausseAppli(200, 503, "04/12/2026 21:00, abc123def456, main");
    const r = await lancer(["verifier", "--url", s.url, "--commit", "abc123def456"], {});
    s.fermer();
    assert.notEqual(r.code, 0);
    assert.match(r.sortie, /ready 503/);
  });
  await test("l'ancienne version sert encore : ROUGE", async () => {
    const s = await fausseAppli(200, 200, "03/12/2026 10:00, 000000000000, main");
    const r = await lancer(["verifier", "--url", s.url, "--commit", "abc123def456"], {});
    s.fermer();
    assert.notEqual(r.code, 0);
  });

  console.log("Le vrai migrateur");

  async function migrateurReel(env: Record<string, string>) {
    const port = 18000 + Math.floor(Math.random() * 1000);
    const enfant = spawn(process.execPath, [MIGRATEUR], { env: { ...process.env, PORT: String(port), MIGRATEUR_ESSAIS: "2", MIGRATEUR_PAUSE_MS: "100", ...env }, stdio: "ignore" });
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break;
      } catch {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    return { url: `http://127.0.0.1:${port}`, arreter: () => enfant.kill("SIGTERM") };
  }
  await test("base injoignable : 503, et la réponse ne dit pas plus que le code d'erreur", async () => {
    const m = await migrateurReel({ DATABASE_URL: "postgresql://x:motdepasse-secret@127.0.0.1:1/x" });
    const r = await fetch(`${m.url}/migrer`, { method: "POST" });
    const texte = await r.text();
    m.arreter();
    assert.equal(r.status, 503);
    assert.ok(!texte.includes("motdepasse-secret"));
  });
  await test("il ne fait rien d'autre que migrer : GET /migrer refusé", async () => {
    const m = await migrateurReel({ DATABASE_URL: "postgresql://x@127.0.0.1:1/x" });
    const r = await fetch(`${m.url}/migrer`);
    m.arreter();
    assert.equal(r.status, 404);
  });

  const admin = process.env.DATABASE_ADMIN_URL;
  if (admin) {
    await test("sur la base montée, sous atlas_owner : 200, ok, rien à appliquer de plus", async () => {
      const m = await migrateurReel({ DATABASE_URL: admin });
      const r = await fetch(`${m.url}/migrer`, { method: "POST" });
      const corps = await r.json();
      m.arreter();
      assert.equal(r.status, 200, JSON.stringify(corps));
      assert.equal(corps.ok, true);
      assert.equal(typeof corps.dejaAJour, "number");
    });
  } else {
    console.log("  (base non montée : le cas réel du migrateur n'est pas joué, DATABASE_ADMIN_URL absent)");
  }

  console.log(`\n${passes} réussi(s), ${echecs} échoué(s)`);
  process.exit(echecs > 0 ? 1 : 0);
}

void principal();
