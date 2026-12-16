// E6 : le logo découpé, posé par le vrai geste « Changer », à la place que la
// photo montre, et le devis rendu par l'appli (rendre.mts) : ce qu'il verrait.
// Usage : BANC=<dossier> ATLAS_ADRESSE=http://localhost:3001 node rendre-dans-le-devis.mjs <ident--modele>[:#fond] …
// Écrit dans la base de DÉMONSTRATION (doc_places, doc_fond), jamais ailleurs.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { BASE, ouvrir } from "../../../../scripts/planche-figee/figer.mjs";
const B = (process.env.BANC ?? "/tmp/banc-photo-logo").replace(/\/?$/, "/");
const A = process.env.ADMIN_URL ?? "postgresql://postgres@localhost:5432/atlas_test";
const psql = (sql) => execFileSync("psql", [A, "-tA", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
const cadres = JSON.parse(readFileSync(B + "cadres-sortis.json", "utf8"));
const cas = process.argv.slice(2);
const { nav, page } = await ouvrir();
const LP = 595.28, HP = 841.89;
const DEVIS = psql("select id from devis where statut='envoye' order by date_emission desc limit 1");
const U = psql("select id from users where email='demo@atlas.local'");
const E = psql(`select entreprise_id from devis where id='${DEVIS}'`);
// ce que la démonstration portait avant : rendu tel quel à la fin
const avant = JSON.parse(psql(`select json_build_object('places', doc_places, 'fond', doc_fond) from entreprises where id = '${E}'`));
const litteral = (v) => (v === null ? "null" : `'${String(v).replaceAll("'", "''")}'`);
for (const c of cas) {
  const [ident, fond] = c.split(":");
  const k = cadres[ident];
  await page.goto(`${BASE}/reglages/documents/allure`);
  await page.waitForSelector('[data-atlas="logo-fichier"]', { state: "attached", timeout: 90000 });
  await page.waitForLoadState("networkidle");
  const fichier = `${B}decoupes-pages/${ident}.png`;
  if ((await page.locator('[data-atlas="logo-case"] img').count()) === 0) {
    await page.setInputFiles('[data-atlas="logo-fichier"]', fichier);
  } else {
    const [choix] = await Promise.all([page.waitForEvent("filechooser"), page.click('[data-atlas="logo-choisir"]')]);
    await choix.setFiles(fichier);
  }
  await page.waitForTimeout(4000);
  await page.waitForLoadState("networkidle");
  const [x0, y0, x1, y1] = k.logo;
  const places = { tete: { x: +(x0 * LP).toFixed(1), t: +(y0 * HP).toFixed(1), w: +((x1 - x0) * LP).toFixed(1), a: 0, intensite: 1, visible: true } };
  if (k.fond && k.fond_meme) {
    const [f0, g0, f1] = k.fond;
    const largeur = (f1 - f0) * LP;
    places.fond = { x: +(f0 * LP).toFixed(1), t: +(g0 * HP).toFixed(1), w: +largeur.toFixed(1), a: 0, intensite: 0.12, visible: true, autre: false };
  }
  psql(`update entreprises set doc_places = '${JSON.stringify(places)}'::jsonb, doc_fond = ${fond ? `'${fond}'` : "null"} where id = '${E}'`);
  const sortie = `${B}e6/${ident}`;
  execFileSync("npx", ["tsx", "appli/scripts/fond-sur-quelles-pages/rendre.mts", DEVIS, U, E, `${sortie}.pdf`], {
    cwd: new URL("../../../../", import.meta.url).pathname, env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? "postgresql://atlas_app:atlas_app_ci_pw@localhost:5432/atlas_test" }, stdio: "inherit", timeout: 120000,
  });
  execFileSync("pdftocairo", ["-png", "-r", "100", "-f", "1", "-l", "1", `${sortie}.pdf`, sortie]);
  console.log(ident, JSON.stringify(places));
}
psql(`update entreprises set doc_places = ${avant.places === null ? "null" : `${litteral(JSON.stringify(avant.places))}::jsonb`}, doc_fond = ${litteral(avant.fond)} where id = '${E}'`);
await nav.close();
