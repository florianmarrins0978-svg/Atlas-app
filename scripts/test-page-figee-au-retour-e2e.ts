import assert from "node:assert/strict";
import type { Route } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { DELAI_SANS_CHANGEMENT_MS } from "../src/lib/retour-de-veille";

/**
 * LA PAGE INERTE AU RETOUR — son geste, dans un vrai navigateur.
 *
 * Sa phrase du 7 décembre 2026 : *« quand je quitte l'appli et que je reviens
 * genre 5-6 minutes après, ma page sur laquelle j'étais est restée ouverte,
 * mais elle devient bloquée, inerte, je peux plus rien faire »*. iPhone, Cause
 * en icône sur l'écran d'accueil, n'importe quel écran ; seule issue : fermer
 * l'appli.
 *
 * **Sa séquence, pas la nôtre** (`AGENTS.md`) : l'accueil ouvert, six minutes
 * ailleurs, le retour. L'accueil se relit alors tout seul
 * (`VeilleDesNouvelles`), et c'est cette relecture que le téléphone perd : on
 * la retient ici sans jamais y répondre. Puis il touche « Planning ».
 *
 * **Sans la garde, il reste sur l'accueil pour toujours** : vu rouge le
 * 7 décembre 2026 sur une appli Next 16.4.6 à part, la même séquence, douze
 * secondes après le toucher (`TODO.md`). Le planning doit s'ouvrir.
 *
 * Ce que ce contrôle ne prouve pas : qu'un iPhone se comporte comme la requête
 * retenue ici. Cela se voit sur son téléphone, et nulle part ailleurs.
 */

const BASE = ADRESSE;
const ABSENCE_MS = 6 * 60_000;
/**
 * Comptée APRÈS les trois secondes d'observation : la garde rouvre à
 * `DELAI_SANS_CHANGEMENT_MS` du toucher, et la page entière se charge en quelques
 * secondes. **Pas plus large** : sans la garde, le planning finit aussi par
 * s'ouvrir, au bout de 26 s (vu le 9 décembre 2026 sur une version bâtie sans
 * elle). Une patience de 25 s le laissait passer au vert, et le contrôle ne
 * distinguait plus rien.
 */
const PATIENCE_MS = DELAI_SANS_CHANGEMENT_MS + 7_000;

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext();
  // Le navigateur sans tête ne se cache jamais : on lui fait dire « caché »
  // puis « visible », comme un téléphone qu'on quitte et qu'on reprend. Posé
  // avant tout script de la page, la garde lit cette valeur dès son chargement.
  //
  // **En chaîne, et non en fonction** (`e2e-browser.ts`) : `tsx` nomme le
  // `get` par `__name`, qui n'existe pas dans la page. Écrit en fonction, le
  // script tombait avant de poser la propriété, la page ne se croyait jamais
  // cachée, et rien ne partait au retour : rouge le 9 décembre 2026.
  await contexte.addInitScript(`
    window.__visibilite = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: function () { return window.__visibilite; },
    });
  `);
  // L'horloge de la page, pour que six minutes passent sans les attendre.
  await contexte.clock.install();
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  // **Il regarde l'accueil avant de partir.** Le chargement donne un `focus`,
  // et la veille ne relit pas deux fois en deux secondes (`REPOS_MS`) : partie
  // dans la foulée, la page revenait dans ce repos, rien ne partait, et le
  // contrôle ne mesurait rien (vu le 9 décembre 2026).
  await page.waitForTimeout(4000);

  // Ce que le téléphone perd : la relecture de l'accueil partie au retour.
  let armee = false;
  const retenues: Route[] = [];
  await page.route("**/*", (route) => {
    const requete = route.request();
    const entetes = requete.headers();
    const relecture =
      armee &&
      requete.method() === "GET" &&
      entetes["rsc"] === "1" &&
      !entetes["next-router-prefetch"] &&
      !entetes["next-router-segment-prefetch"] &&
      new URL(requete.url()).pathname === "/";
    if (relecture) {
      retenues.push(route);
      return;
    }
    return route.continue();
  });

  await page.evaluate(() => {
    (window as unknown as { __visibilite: string }).__visibilite = "hidden";
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.setSystemTime(Date.now() + ABSENCE_MS);
  armee = true;
  await page.evaluate(() => {
    (window as unknown as { __visibilite: string }).__visibilite = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(800);
  assert.ok(
    retenues.length > 0,
    "Aucune relecture de l'accueil n'est partie au retour : ce contrôle n'a rien retenu, il ne mesure donc rien (VeilleDesNouvelles a-t-elle changé ?)."
  );

  const touche = Date.now();
  await page.locator('a[href="/planning"]').first().click();
  await page.waitForTimeout(3000);
  console.log(`  trois secondes après le toucher : ${new URL(page.url()).pathname}`);

  try {
    await page.waitForURL(`${BASE}/planning`, { timeout: PATIENCE_MS });
  } catch {
    assert.fail(
      `Toujours sur ${new URL(page.url()).pathname} ${Math.round((Date.now() - touche) / 1000)} s après avoir touché « Planning » : c'est exactement la page inerte qu'il signale (src/instrumentation-client.ts, src/lib/retour-de-veille.ts).`
    );
  }
  await page.waitForLoadState("domcontentloaded");
  console.log(`✓ Le planning s'ouvre ${Math.round((Date.now() - touche) / 1000)} s après le toucher, la relecture restant sans réponse.`);

  await navigateur.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
