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

async function principal() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext(ECRAN_DU_PATRON);
  const page = await contexte.newPage();
  await page.goto(`${ADRESSE}/bienvenue`, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: `body { padding-top: ${MARGE_DE_L_IPHONE}px; }` });

  const mesure = await page.evaluate(() => {
    const photo = document.querySelector('img[src*="porte-foret"]');
    const boite = photo?.getBoundingClientRect();
    return {
      photoTrouvee: Boolean(boite && boite.height > 0),
      haut: boite?.top ?? null,
      debordement: document.documentElement.scrollHeight - window.innerHeight,
    };
  });

  console.log("La porte, sous la barre d'état d'un iPhone");
  await cas("la photo est bien mesurée (une boîte de zéro pixel ne prouve rien)", async () => {
    if (!mesure.photoTrouvee) throw new Error("photo de la porte absente ou vide");
  });
  await cas("la photo commence tout en haut, sous l'heure", async () => {
    if (mesure.haut !== 0) throw new Error(`la photo commence à ${mesure.haut} px : un bandeau clair la précède`);
  });
  await cas("la porte ne déborde pas de l'écran", async () => {
    if (mesure.debordement > 0) throw new Error(`la page défile de ${mesure.debordement} px`);
  });

  await navigateur.close();
  console.log(echecs ? `\n${echecs} échec(s)` : "\nTout est vert");
  process.exit(echecs ? 1 : 0);
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
