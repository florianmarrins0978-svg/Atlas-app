import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert";
import type { Page, Route } from "playwright";
import { ADRESSE } from "./_adresse";

// **Sa capture du 6 décembre 2026, rejouée dans un vrai navigateur.**
//
// Sur son iPhone, depuis l'icône de Cause, la page anglaise de Next.js :
// « This page couldn't load. Reload to try again, or go back. » C'est l'écran
// que Next.js pose quand le GABARIT RACINE tombe au navigateur et que
// l'application n'a pas de `global-error.tsx`. Il ne dit rien de la cause, et
// la panne ne se reproduisait nulle part ailleurs que sur son téléphone.
//
// **Ce que cette suite éprouve** : qu'une panne du gabarit racine donne l'écran
// d'erreur de Cause, en français, AVEC la cause écrite dessus, et plus jamais
// la page anglaise.
//
// **Comment la panne est posée.** Il faut une erreur levée au navigateur, dans
// un composant du gabarit racine, sur une version bâtie : c'est ce que voit
// son téléphone. On ne glisse aucun piège dans le code servi. Le navigateur
// réécrit, à la volée, le morceau qui porte le cadre de l'application : la
// classe de son cadre (`CadreApplication.tsx`) y devient une exception. Le
// serveur reste intact ; seule la page qui l'a demandé tombe, exactement comme
// la sienne.

const BASE = ADRESSE;

/** La classe du cadre, telle que le morceau bâti la porte en clair. */
const CLASSE_DU_CADRE = '"atlas-cadre mx-auto flex max-w-md flex-col bg-paper"';
/** Ce qui la remplace : une exception levée au rendu du cadre. */
const MESSAGE_DE_LA_PANNE = "Panne essai du cadre de Cause";
const PIEGE = `(()=>{throw new TypeError("${MESSAGE_DE_LA_PANNE}")})()`;

async function connecter(page: Page) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
}

/**
 * Réécrit le morceau qui porte le cadre. Rend une promesse tenue dès qu'il a
 * été trouvé : sans elle, un cadre qui aurait changé de classe ferait passer
 * la suite au vert sans avoir rien cassé.
 */
async function pieger(page: Page): Promise<() => boolean> {
  let trouve = false;
  await page.route("**/_next/static/chunks/**", async (route: Route) => {
    const reponse = await route.fetch();
    const corps = await reponse.text();
    if (!corps.includes(CLASSE_DU_CADRE)) return route.fulfill({ response: reponse, body: corps });
    trouve = true;
    return route.fulfill({ response: reponse, body: corps.split(CLASSE_DU_CADRE).join(PIEGE) });
  });
  return () => trouve;
}

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

async function main() {
  const navigateur = await lancerNavigateur();

  await test("Le gabarit tombe : l'écran de Cause, en français, avec la cause", async () => {
    const contexte = await navigateur.newContext();
    const page = await contexte.newPage();
    await connecter(page);

    // Un nouveau contexte de chargement : le morceau du cadre déjà en mémoire
    // ne serait pas redemandé, donc jamais réécrit.
    const aEtePiege = await pieger(page);
    await page.goto(`${BASE}/`, { waitUntil: "load" });

    await page
      .waitForSelector('h1:has-text("Une erreur")', { state: "visible", timeout: 60_000 })
      .catch(async () => {
        const vu = (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 300);
        throw new Error(
          aEtePiege()
            ? `pas d'écran d'erreur de Cause. À l'écran : « ${vu} »`
            : "le morceau du cadre n'a pas été trouvé : la classe du cadre a changé, la suite ne casse plus rien"
        );
      });

    const texte = await page.locator("body").innerText();
    assert.doesNotMatch(texte, /This page couldn.t load|Reload to try again/i, "la page anglaise de Next.js est revenue");
    assert.match(texte, new RegExp(MESSAGE_DE_LA_PANNE), "la cause n'est pas écrite sur l'écran");
    assert.match(texte, /Réessayer/, "aucun geste pour sortir de la panne");

    // `lang="fr"` : sans lui, Safari propose de traduire l'écran d'erreur.
    const langue = await page.locator("html").getAttribute("lang");
    assert.equal(langue, "fr");
    await contexte.close();
  });

  await navigateur.close();
  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  if (failed > 0) process.exit(1);
}

main();
