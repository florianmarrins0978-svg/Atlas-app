import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import { ADRESSE } from "./_adresse";

// **La photo de la porte monte jusque sous l'heure — 5 décembre 2026.**
//
// Sa capture, depuis l'icône de son écran d'accueil : un bandeau clair sous
// l'heure, puis la forêt. Installée, l'appli s'ouvre en plein écran et
// `globals.css` pose `padding-top: env(safe-area-inset-top)` sur le corps,
// pour que la barre d'état ne recouvre pas les écrans. La porte, posée dans le
// flux, était poussée d'autant : la marge montrait le fond de la page, et la
// porte, haute d'un écran entier, débordait de la même hauteur.
//
// Vu ensuite sur la connexion : toute la porte de nuit était dans le même cas.
//
// Chromium vaut `env(safe-area-inset-top)` à zéro : la marge d'un iPhone est
// donc posée à la main sur le corps, à la hauteur de la sienne.

const MARGE_DE_L_IPHONE = 47;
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

// Ce qui se trouve à un pixel du haut : le corps de la page, c'est le bandeau.
async function mesurer(chemin: string) {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext(ECRAN_DU_PATRON);
  const page = await contexte.newPage();
  await page.goto(`${ADRESSE}${chemin}`, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: `body { padding-top: ${MARGE_DE_L_IPHONE}px; }` });
  const mesure = await page.evaluate(() => {
    const sousLHeure = document.elementFromPoint(window.innerWidth / 2, 1);
    return {
      sousLHeure: sousLHeure ? sousLHeure.tagName.toLowerCase() : null,
      debordement: document.documentElement.scrollHeight - window.innerHeight,
    };
  });
  await navigateur.close();
  return mesure;
}

async function principal() {
  console.log("La porte, sous la barre d'état d'un iPhone");
  for (const chemin of ["/bienvenue", "/login", "/creer-un-compte"]) {
    const m = await mesurer(chemin);
    await cas(`${chemin} : l'écran peint jusque sous l'heure`, async () => {
      if (m.sousLHeure === null) throw new Error("rien sous l'heure : mesure impossible");
      if (m.sousLHeure === "body" || m.sousLHeure === "html") throw new Error(`sous l'heure, c'est le ${m.sousLHeure} de la page : un bandeau clair`);
    });
    await cas(`${chemin} : l'écran ne déborde pas`, async () => {
      if (m.debordement > 0) throw new Error(`la page défile de ${m.debordement} px`);
    });
  }
  console.log(echecs ? `\n${echecs} échec(s)` : "\nTout est vert");
  process.exit(echecs ? 1 : 0);
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
