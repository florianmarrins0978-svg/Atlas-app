import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MICRO_SIMULE = path.join(__dirname, "fixtures", "fake-mic.wav");
const BASE = ADRESSE;

// **LA DICTÉE COUPÉE PAR LA VEILLE PART QUAND MÊME** — sa panne du
// 28 décembre 2026 : *« mon téléphone s'est mis en veille parce que je n'ai pas
// touché l'écran pendant la dictée, je l'ai rouvert, j'ai continué à dicter,
// mais impossible d'envoyer la dictée, elle continuait à tourner »*.
//
// La veille coupe le micro : sa piste se termine, et le navigateur arrête
// l'enregistrement de lui-même. Ce que la suite joue est exactement cela (la
// piste arrêtée sous la page), puis son geste à lui : l'avion. Avant la
// correction, l'avion attendait une fin d'enregistrement déjà passée, et
// tournait sans fin (`magnetophone.ts`).

let echecs = 0;

async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function main() {
  const navigateur = await lancerNavigateur({
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      `--use-file-for-fake-audio-capture=${MICRO_SIMULE}`,
    ],
  });
  const contexte = await navigateur.newContext({ permissions: ["microphone"] });
  // Le flux du micro reste à portée de la suite, pour le couper comme la veille.
  await contexte.addInitScript(() => {
    const demander = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => {
      const flux = await demander(c);
      (window as unknown as { __fluxDuMicro: MediaStream }).__fluxDuMicro = flux;
      return flux;
    };
  });
  // Le verrou de l'écran, compté : pris pendant qu'il dicte, rendu à la coupure.
  // **En texte, pas en fonction** : `tsx` enrobe chaque fonction nommée d'un
  // `__name(…)` qui n'existe pas dans la page, et le faux verrou y levait sans
  // bruit (vu le 28 décembre 2026 : « pris 1, rendus 0 »).
  await contexte.addInitScript({
    content: `
      window.__verrouDeLEcran = { pris: 0, rendus: 0 };
      WakeLock.prototype.request = function () {
        window.__verrouDeLEcran.pris++;
        return Promise.resolve({ release: function () { window.__verrouDeLEcran.rendus++; return Promise.resolve(); } });
      };
    `,
  });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', `Dictée coupée e2e ${Date.now()}`);
  const chantierId = await creerPuisFiche(page);
  await page.goto(`${BASE}/chantiers/${chantierId}/coordonnees`, { waitUntil: "networkidle" });

  const anneau = page.locator('[data-atlas="anneau-note-vocale"]');
  const couper = () =>
    page.evaluate(() => {
      (window as unknown as { __fluxDuMicro: MediaStream }).__fluxDuMicro.getTracks().forEach((p) => p.stop());
    });

  // Coupée avant la première seconde, l'avion ne part pas (le double appui de
  // la dictée B) : l'écran ne doit pas lui dire « Envoyez ».
  await cas("coupée avant la première seconde, l'écran dit de jeter, et la poubelle rend le micro", async () => {
    await anneau.locator(".atlas-micro").click();
    await page.locator('[data-atlas="dictee-jeter"]').waitFor({ timeout: 5_000 });
    await couper();
    await page.getByText("Le micro s'est coupé. Jetez, puis redictez.").waitFor({ timeout: 5_000 });
    await page.locator('[data-atlas="dictee-jeter"]').click();
    await anneau.locator(".atlas-micro").waitFor({ timeout: 5_000 });
    assert.equal(await page.getByText("Le micro s'est coupé", { exact: false }).count(), 0, "la coupure reste dite après la poubelle");
  });

  await anneau.locator(".atlas-micro").click();
  await page.waitForTimeout(2200);

  const verrou = () => page.evaluate(() => ({ ...(window as unknown as { __verrouDeLEcran: { pris: number; rendus: number } }).__verrouDeLEcran }));
  await cas("l'écran reste allumé pendant qu'il dicte", async () => {
    // Compté depuis le début de la page : la dictée jetée plus haut a pris et rendu le sien.
    const v = await verrou();
    assert.ok(v.pris >= 2, "aucun verrou de l'écran pendant la dictée : la veille coupera le micro");
    assert.equal(v.pris - v.rendus, 1, "le verrou est rendu alors qu'il dicte encore");
  });

  await couper();

  await cas("la coupure se dit, et le chrono s'arrête sur le son gardé", async () => {
    await page.getByText("Le micro s'est coupé", { exact: false }).waitFor({ timeout: 5_000 });
    const avant = (await anneau.innerText()).match(/\d+:\d{2}/)?.[0];
    await page.waitForTimeout(2200);
    const apres = (await anneau.innerText()).match(/\d+:\d{2}/)?.[0];
    assert.ok(avant, "aucun chrono sous l'anneau");
    assert.equal(apres, avant, "le chrono compte encore un son qui n'est plus capté");
    await page.screenshot({ path: "/tmp/atlas-vu/dictee-coupee.png" });
    const v = await verrou();
    assert.equal(v.rendus, v.pris, `l'écran reste verrouillé allumé après la coupure (pris ${v.pris}, rendus ${v.rendus})`);
  });

  await cas("l'avion envoie ce qui a été dit avant la coupure, au lieu de tourner", async () => {
    await page.locator('[data-atlas="dictee-envoyer"]').click();
    const preparation = page.locator('[data-atlas="preparation-automatique"]');
    await Promise.any([
      preparation.waitFor({ timeout: 60_000 }),
      page.waitForURL(/\/devis-complet$/, { timeout: 60_000 }),
    ]).catch(async () => {
      const vu = (await anneau.count()) > 0 ? (await anneau.innerText()).replace(/\s+/g, " ").trim() : "absent";
      throw new Error(`60 s après l'avion, la dictée coupée n'est pas partie. Adresse : ${page.url()}, anneau : « ${vu} »`);
    });
  });

  await navigateur.close();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} La dictée coupée par la veille — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
