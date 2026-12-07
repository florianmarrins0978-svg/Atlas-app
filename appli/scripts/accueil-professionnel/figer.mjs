// Fige « Vos chantiers » tel que l'appli le peint (`src/app/page.tsx`,
// `EcranChantiers.tsx`), pour la planche « L'accueil, plus professionnel »
// (`appli/soignee/accueil-professionnel.html`). Sa demande du 7 décembre 2026 :
// « J'aimerais qu'elle fasse plus professionnelle. Là, j'ai l'impression
// qu'elle fait un peu enfantin. »
//
// Base de démonstration (`npm run db:seed`), serveur sur `ATLAS_ADRESSE`. Deux
// états : au repos, et « 3 autres devis à regarder » déplié. Usage :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/accueil-professionnel/figer.mjs <sortie.json>
import { writeFileSync } from "node:fs";
import { ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const sortie = process.argv[2];
if (!sortie) throw new Error("Donner le fichier de sortie.");

const { nav, contexte, page } = await ouvrir();
await page.waitForSelector('[data-atlas="nouveau-chantier"]', { timeout: 60000 });
await page.waitForTimeout(1200);
const css = await feuilles(page, contexte);
const repos = await corps(page, contexte);

await page.getByText(/autres devis à regarder/).click();
await page.waitForTimeout(900);
const deplie = await corps(page, contexte);

writeFileSync(sortie, JSON.stringify({ css, repos, deplie }));
console.log(`figé : css ${css.length} car., repos ${repos.html.length}, déplié ${deplie.html.length}`);
await nav.close();
