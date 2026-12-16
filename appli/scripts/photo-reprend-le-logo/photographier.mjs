// Rend la facture inventée comme la capture d'écran d'un téléphone (bandes
// sombres dessus et dessous, comme sa photo du 16 décembre 2026).
// Usage : node appli/scripts/photo-reprend-le-logo/photographier.mjs <sortie.png>
import { fileURLToPath } from "node:url";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";

const nav = await lancer();
const page = await nav.newPage({ viewport: { width: 1290, height: 2796 } });
await page.goto(new URL("./facture-photo.html", import.meta.url).href);
await page.waitForLoadState("networkidle");
await page.screenshot({ path: process.argv[2] });
await nav.close();
console.log(`photo : ${fileURLToPath(new URL("./facture-photo.html", import.meta.url))}`);
