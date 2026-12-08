// Le logo inventé d'« Atelier Démo » (`logo-demo.svg`) en PNG à fond
// transparent : c'est ce que le patron téléverse, et ce que la fabrique du PDF
// embarque (`refusDuLogo` n'accepte que PNG et JPEG).
//
// Usage : node appli/scripts/logo-a-sa-place/logo-en-png.mjs <logo.svg> <logo.png>
import { readFileSync } from "node:fs";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";

const [SVG, PNG] = process.argv.slice(2);
const nav = await lancer();
const page = await (await nav.newContext({ viewport: { width: 480, height: 300 }, deviceScaleFactor: 2 })).newPage();
await page.setContent(`<html><body style="margin:0;background:transparent">${readFileSync(SVG, "utf8")}</body></html>`);
await page.locator("svg").screenshot({ path: PNG, omitBackground: true });
await nav.close();
