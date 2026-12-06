import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { lumiere } from "../src/lib/chartes";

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
// **Puis, sur son iPhone, le bandeau est resté** (5 décembre 2026, 0 h 21,
// sa capture après la mise en ligne). Trois pages d'essai ouvertes depuis leur
// icône (6 décembre, 1 h 10) l'ont tranché : sous l'heure, l'iPhone peint le
// FOND DE LA PAGE (`html`, `body`), quel que soit l'écran posé dessus et quelle
// que soit la couleur déclarée (`theme-color`). Seule la page au fond sombre
// n'avait pas de bandeau. Le fond de la page doit donc être celui de la porte.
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
      couleurDuHaut: document.querySelector('meta[name="theme-color"]')?.getAttribute("content") ?? null,
      fondDeLaPage: [document.documentElement, document.body].map((e) => getComputedStyle(e).backgroundColor),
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
    await cas(`${chemin} : la couleur déclarée pour le haut est sombre`, async () => {
      if (!m.couleurDuHaut) throw new Error("aucune couleur déclarée (theme-color)");
      if (lumiere(m.couleurDuHaut) > 0.2) throw new Error(`la page déclare ${m.couleurDuHaut} : un voile clair sous l'heure`);
    });
    await cas(`${chemin} : le fond de la page est sombre`, async () => {
      for (const fond of m.fondDeLaPage) {
        // Un fond transparent se lit « noir » : ce serait un vert sans mesure.
        if (/^rgba\(.*,\s*0\)$/.test(fond)) throw new Error(`fond transparent : rien à mesurer`);
        const canaux = fond.match(/\d+(\.\d+)?/g)?.slice(0, 3).map(Number);
        if (!canaux || canaux.length < 3) throw new Error(`fond illisible : ${fond}`);
        const hex = "#" + canaux.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
        if (lumiere(hex) > 0.2) throw new Error(`le fond de la page est ${fond} : un bandeau clair sous l'heure`);
      }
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
