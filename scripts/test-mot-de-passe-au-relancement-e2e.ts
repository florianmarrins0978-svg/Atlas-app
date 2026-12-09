import assert from "node:assert/strict";
import http from "node:http";
import type { Route } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";

/**
 * LE MOT DE PASSE À RETAPER APRÈS AVOIR FERMÉ L'APPLI — son geste, dans un
 * vrai navigateur.
 *
 * Sa phrase du 7 décembre 2026, iPhone sous iOS 27.2.1, Cause en icône : *« je
 * la ferme et je réouvre et il faut que je rentre mon mdp à nouveau »*.
 *
 * **Ce que fait l'iPhone, d'après le signalement suivi** : à l'ouverture de
 * l'icône, la première requête part SANS le cookie de session, les suivantes
 * le portent (`src/lib/lancement-sans-cookie.ts`). On le reproduit ici : la
 * première page demandée est servie par une requête faite à côté, sans
 * cookie, avec les en-têtes d'une ouverture à froid ; tout le reste passe.
 *
 * **Sans la parade, il arrive sur la porte**, connecté pourtant : vu sur un
 * serveur d'essai le 7 décembre 2026 (la réponse sans cookie, un renvoi vers
 * `/bienvenue`, et la porte). Il doit arriver sur ses chantiers.
 *
 * Ce que ce contrôle ne prouve pas : que l'iPhone rende le cookie à la
 * seconde demande. Cela se voit sur son téléphone, et nulle part ailleurs.
 */

const BASE = ADRESSE;

type Reponse = { statut: number; entetes: Record<string, string>; corps: Buffer };

/**
 * La requête que l'iPhone envoie à l'ouverture, cookie retenu. `fetch` ne
 * convient pas : il remplace `Sec-Fetch-Mode` par `cors`, et la page n'est
 * alors plus une ouverture.
 */
function ouvertureSansCookie(adresse: string): Promise<Reponse> {
  return new Promise((resoudre, rejeter) => {
    const requete = http.get(
      adresse,
      { headers: { "sec-fetch-site": "none", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document" } },
      (reponse) => {
        const morceaux: Buffer[] = [];
        reponse.on("data", (m: Buffer) => morceaux.push(m));
        reponse.on("end", () =>
          resoudre({
            statut: reponse.statusCode ?? 0,
            entetes: Object.fromEntries(Object.entries(reponse.headers).map(([k, v]) => [k, String(v)])),
            corps: Buffer.concat(morceaux),
          })
        );
      }
    );
    requete.on("error", rejeter);
  });
}

async function main() {
  const navigateur = await lancerNavigateur();

  // ── 1. Connecté, cookie retenu à l'ouverture : il arrive chez lui ─────────
  const contexte = await navigateur.newContext();
  const page = await contexte.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 15_000 });
  await page.waitForLoadState("networkidle");

  let retenues = 0;
  let premiereReponse: number | null = null;
  await page.route("**/*", async (route: Route) => {
    const requete = route.request();
    if (!requete.isNavigationRequest() || retenues > 0) return route.continue();
    retenues++;
    const r = await ouvertureSansCookie(requete.url());
    premiereReponse = r.statut;
    return route.fulfill({ status: r.statut, headers: r.entetes, body: r.corps });
  });

  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  assert.equal(retenues, 1, "Aucune ouverture n'a été rejouée sans cookie : ce contrôle ne mesure rien.");
  try {
    await page.locator('a[href="/planning"]').first().waitFor({ state: "visible", timeout: 20_000 });
  } catch {
    assert.fail(
      `Arrivé sur ${new URL(page.url()).pathname} (première réponse : ${premiereReponse}) : connecté, il retape son mot de passe. ` +
        "C'est exactement ce qu'il signale (src/lib/lancement-sans-cookie.ts, src/middleware.ts)."
    );
  }
  assert.equal(new URL(page.url()).pathname, "/", "il doit retrouver ses chantiers, à l'adresse de son icône");
  console.log("✓ Le cookie retenu à l'ouverture, il retrouve ses chantiers sans mot de passe.");

  // ── 2. Sans session : la porte, une seule relance, jamais une boucle ──────
  const sansSession = await navigateur.newContext();
  const visiteur = await sansSession.newPage();
  let demandesDuPlanning = 0;
  visiteur.on("request", (r) => {
    if (r.isNavigationRequest() && new URL(r.url()).pathname === "/planning") demandesDuPlanning++;
  });
  await visiteur.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
  await visiteur.waitForURL(`${BASE}/bienvenue`, { timeout: 15_000 });
  await visiteur.waitForTimeout(1500);
  assert.equal(new URL(visiteur.url()).pathname, "/bienvenue", "sans session, la porte, et rien d'autre");
  assert.ok(
    demandesDuPlanning <= 2,
    `Le planning a été demandé ${demandesDuPlanning} fois : la page se redemande en boucle au lieu de mener à la porte.`
  );
  console.log(`✓ Sans session : la porte, après ${demandesDuPlanning} demande(s) du planning.`);

  await navigateur.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
