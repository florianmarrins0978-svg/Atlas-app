import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { exigerLesOutils } from "./_outil-requis";
import { lancerNavigateur } from "./e2e-browser";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { reprendreDansChaqueContexte } = require("../appli/tests/reprendre-les-pannes.js");

exigerLesOutils("bash", "curl");

/**
 * « VÉRIFIER QUE CHAQUE ÉCRAN EST SERVI » NE ROUGIT PLUS SUR UN 503 PASSAGER
 * (`.github/workflows/pages.yml`), et rougit toujours sur une page absente.
 *
 * **Trouvé le 21 décembre 2026, en lisant les journaux de GitHub.** Depuis le
 * 19 décembre au soir, la vérification tombait une fois sur deux : chaque fois
 * UNE page au hasard répondait 503 (`ecran-anthracnose-platane.png`,
 * `arrosage-a-trancher.html`, `allure-de-mes-devis.html`…), puis 200 juste
 * après. La boucle d'environ 500 `curl` s'arrêtait au premier code autre que
 * 200, et la batterie contre le site en ligne qui suit était sautée. Un 503
 * dit « réessayez » (RFC 9110, §15.6.4) ; un 404 dit « absente ». Sa réponse
 * du 21 décembre : *« 2 ok »*.
 *
 * La suite joue l'étape TELLE QU'ELLE EST ÉCRITE dans `pages.yml` (son bloc
 * `run`, lu dans le fichier) contre un faux site local qui sert `appli/` :
 *   1. une page qui répond 503 une fois, puis 200 : l'étape passe ;
 *   2. une page qui répond toujours 503 : l'étape rougit et la nomme ;
 *   3. une page absente (404) : l'étape rougit, demandée une seule fois ;
 *   4. la racine qui répond 503 une fois : « Vérifier que la racine mène à
 *      l'appli », l'étape suivante, passe aussi ;
 *   5. une connexion qui tombe sans réponse : l'étape rougit ET nomme la page
 *      (`set -e` l'arrêtait avant le nom) ;
 *   6. la batterie en ligne (`appli/tests/e2e.js`) ouvre ses pages dans
 *      Chromium, par `reprendreDansChaqueContexte` : `nav.js` puis la page
 *      elle-même en 503 une fois, la page se rouvre et sa barre est là ; sans
 *      la reprise, elle manque (la contre-épreuve se joue à chaque fois) ; un
 *      404 ne se redemande pas.
 */

const RACINE = path.join(__dirname, "..");
const APPLI = path.join(RACINE, "appli");
const ETAPE = "Vérifier que chaque écran est servi";
const RACINE_DU_SITE = "Vérifier que la racine mène à l'appli";

/** Le bloc `run: |` d'une étape, tel que GitHub l'exécute. */
function scriptDeLEtape(etape: string): string {
  const lignes = readFileSync(path.join(RACINE, ".github/workflows/pages.yml"), "utf8").split("\n");
  const nom = lignes.findIndex((l) => l.trim() === `- name: ${etape}`);
  assert.ok(nom >= 0, `l'étape « ${etape} » n'est plus dans pages.yml`);
  const run = lignes.findIndex((l, i) => i > nom && l.trim() === "run: |");
  assert.ok(run > nom, "l'étape n'a plus de bloc run");
  const retrait = lignes[run + 1].length - lignes[run + 1].trimStart().length;
  const corps: string[] = [];
  for (const l of lignes.slice(run + 1)) {
    if (l.trim() !== "" && l.length - l.trimStart().length < retrait) break;
    corps.push(l.slice(retrait));
  }
  return corps.join("\n");
}

/** `COUPEE` : la connexion tombe sans réponse (curl rend « 000 »). */
const COUPEE = 0;
/** `avecCorps` : la panne rend une page d'erreur, comme GitHub ; sans, Chromium refuse de l'afficher. */
type Panne = { chemin: string; reponses: number[]; avecCorps?: boolean };

/**
 * Un site local qui sert `appli/`, sauf la page en panne, qui rend ses codes
 * dans l'ordre puis 200. Ce n'est pas un serveur de planche
 * (`test-scene-3d-au-repos.ts`, `rendre-nourrice-eclatee.mts`) : il compte les
 * demandes et injecte des pannes, ce qu'aucun des deux ne fait.
 */
async function fauxSite(panne: Panne) {
  const demandes = new Map<string, number>();
  const serveur = http.createServer((req, res) => {
    const chemin = decodeURIComponent((req.url ?? "/").split("?")[0]).replace(/^\/+/, "");
    const n = demandes.get(chemin) ?? 0;
    demandes.set(chemin, n + 1);
    if (chemin === panne.chemin && n < panne.reponses.length && panne.reponses[n] !== 200) {
      if (panne.reponses[n] === COUPEE) req.socket.destroy();
      else res.writeHead(panne.reponses[n]).end(panne.avecCorps ? `<h1>${panne.reponses[n]}</h1>` : undefined);
      return;
    }
    const fichier = path.join(APPLI, chemin === "" ? "index.html" : chemin);
    if (!fichier.startsWith(APPLI) || !existsSync(fichier) || !statSync(fichier).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200);
    createReadStream(fichier).pipe(res);
  });
  await new Promise<void>((ok) => serveur.listen(0, "127.0.0.1", ok));
  const { port } = serveur.address() as AddressInfo;
  const fermer = () => {
    // Chromium garde ses connexions ouvertes : sans les couper, `close` attend.
    serveur.closeAllConnections();
    return new Promise<void>((ok) => serveur.close(() => ok()));
  };
  return { adresse: `http://127.0.0.1:${port}/`, demandes, fermer };
}

function jouerLEtape(adresse: string, etape = ETAPE): Promise<{ code: number | null; sortie: string }> {
  return new Promise((ok) => {
    const p = spawn("bash", ["-c", scriptDeLEtape(etape)], { cwd: RACINE, env: { ...process.env, PAGE_URL: adresse } });
    let sortie = "";
    p.stdout.on("data", (d) => (sortie += d));
    p.stderr.on("data", (d) => (sortie += d));
    p.on("close", (code) => ok({ code, sortie }));
  });
}

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
  } catch (err) {
    echecs++;
    console.error(`❌ ${nom}`);
    console.error(`   ${(err as Error).message}`);
  }
}

// Une page que l'étape demande toujours, liée ou non depuis `essais.html`.
const PAGE = "nav.js";

async function main() {
  assert.ok(existsSync(path.join(APPLI, PAGE)), `${PAGE} n'est plus dans appli/ : la suite ne mesure rien`);
  // Le `curl` exigé plus haut est celui de l'étape : sans lui, elle ne mesure plus rien ici.
  assert.ok(scriptDeLEtape(ETAPE).includes("curl"), "l'étape n'appelle plus curl : la suite est à revoir");

  await cas("tout le site sert : l'étape passe (sans quoi les autres cas ne prouvent rien)", async () => {
    const site = await fauxSite({ chemin: PAGE, reponses: [] });
    const r = await jouerLEtape(site.adresse);
    await site.fermer();
    assert.equal(r.code, 0, `l'étape rougit sur le site entier :\n${r.sortie.split("\n").slice(-3).join("\n")}`);
    assert.ok(site.demandes.size > 50, `seulement ${site.demandes.size} pages demandées : la liste d'essais.html n'est plus lue`);
  });

  await cas("une page répond 503 une fois, puis 200 : l'étape passe", async () => {
    const site = await fauxSite({ chemin: PAGE, reponses: [503] });
    const r = await jouerLEtape(site.adresse);
    await site.fermer();
    assert.equal(r.code, 0, `un 503 passager fait rougir l'étape :\n${r.sortie.split("\n").slice(-2).join("\n")}`);
    assert.equal(site.demandes.get(PAGE), 2, "la page n'a pas été redemandée une seule fois");
  });

  await cas("une page répond toujours 503 : l'étape rougit et la nomme", async () => {
    const site = await fauxSite({ chemin: PAGE, reponses: [503, 503, 503, 503, 503, 503] });
    const r = await jouerLEtape(site.adresse);
    await site.fermer();
    assert.notEqual(r.code, 0, "une page en panne durable passe");
    assert.match(r.sortie, new RegExp(`Écran manquant ou en erreur : ${PAGE.replace(".", "\\.")}`));
  });

  await cas("une page absente (404) : l'étape rougit, sans la redemander", async () => {
    const site = await fauxSite({ chemin: PAGE, reponses: [404, 404, 404, 404] });
    const r = await jouerLEtape(site.adresse);
    await site.fermer();
    assert.notEqual(r.code, 0, "une page absente passe");
    assert.match(r.sortie, new RegExp(`404  ${PAGE.replace(".", "\\.")}`));
    assert.equal(site.demandes.get(PAGE), 1, "une page absente a été redemandée");
  });

  await cas("la racine répond 503 une fois : l'étape de la racine passe, et rougit sur une panne durable", async () => {
    const passagere = await fauxSite({ chemin: "", reponses: [503] });
    const r = await jouerLEtape(passagere.adresse, RACINE_DU_SITE);
    await passagere.fermer();
    assert.equal(r.code, 0, `un 503 passager sur la racine fait rougir l'étape :\n${r.sortie.trim()}`);
    assert.equal(passagere.demandes.get(""), 2, "la racine n'a pas été redemandée une seule fois");
    const durable = await fauxSite({ chemin: "", reponses: [503, 503, 503, 503, 503, 503] });
    const d = await jouerLEtape(durable.adresse, RACINE_DU_SITE);
    await durable.fermer();
    assert.notEqual(d.code, 0, "une racine en panne durable passe");
  });

  await cas("une connexion qui tombe sans réponse : l'étape rougit et nomme la page", async () => {
    const site = await fauxSite({ chemin: PAGE, reponses: [COUPEE] });
    const r = await jouerLEtape(site.adresse);
    await site.fermer();
    assert.notEqual(r.code, 0, "une connexion coupée passe");
    assert.match(r.sortie, new RegExp(`Écran manquant ou en erreur : ${PAGE.replace(".", "\\.")}`), `la page n'est pas nommée :\n${r.sortie.split("\n").slice(-3).join("\n")}`);
  });

  await cas("la batterie en ligne : une page ouverte en panne passagère se rouvre, un 404 non", async () => {
    /** La page `app.html` ouverte comme `e2e.js` l'ouvre, avec ou sans la reprise. */
    const ouvrir = async (panne: Panne, avecReprise: boolean) => {
      const site = await fauxSite(panne);
      const base = site.adresse.replace(/\/$/, "");
      const navigateur = await lancerNavigateur();
      try {
        if (avecReprise) reprendreDansChaqueContexte(navigateur, base);
        const page = await (await navigateur.newContext()).newPage();
        const reponse = await page.goto(`${base}/app.html`, { waitUntil: "domcontentloaded" }).catch((e: Error) => e);
        await page.waitForTimeout(150);
        const statut = reponse instanceof Error ? reponse.message.split("\n")[0] : reponse?.status();
        return { statut, liens: await page.locator(".arborea-appnav .link").count(), demandes: site.demandes };
      } finally {
        await navigateur.close();
        await site.fermer();
      }
    };
    const sans = await ouvrir({ chemin: "nav.js", reponses: [503] }, false);
    assert.equal(sans.liens, 0, `sans la reprise, la barre est là malgré nav.js en 503 (${sans.liens} liens) : le cas ne mesure rien`);
    const script = await ouvrir({ chemin: "nav.js", reponses: [503] }, true);
    assert.equal(script.liens, 5, `nav.js en 503 une fois : la barre a ${script.liens} liens au lieu de 5`);
    assert.equal(script.demandes.get("nav.js"), 2, "nav.js n'a pas été redemandé une seule fois");
    for (const avecCorps of [true, false]) {
      const page = await ouvrir({ chemin: "app.html", reponses: [503], avecCorps }, true);
      assert.equal(page.statut, 200, `la page en 503 une fois${avecCorps ? "" : ", sans corps,"} n'a pas été rouverte (${page.statut})`);
      assert.equal(page.liens, 5, "la page rouverte n'a pas sa barre");
    }
    const durable = await ouvrir({ chemin: "app.html", reponses: [503, 503, 503, 503, 503], avecCorps: true }, true);
    assert.equal(durable.statut, 503, "une page en panne durable ne finit pas sur son 503");
    assert.equal(durable.demandes.get("app.html"), 4, "une page en panne durable n'a pas été demandée quatre fois");
    for (const avecCorps of [true, false]) {
      const absente = await ouvrir({ chemin: "app.html", reponses: [404, 404, 404, 404], avecCorps }, true);
      assert.ok(absente.statut === 404 || String(absente.statut).includes("ERR_HTTP_RESPONSE_CODE_FAILURE"), `une page absente rend ${absente.statut}`);
      assert.equal(absente.demandes.get("app.html"), 1, "une page absente a été redemandée");
    }
  });

  console.log(`\n${echecs === 0 ? "✅" : "❌"} La vérification des pages servies : ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
