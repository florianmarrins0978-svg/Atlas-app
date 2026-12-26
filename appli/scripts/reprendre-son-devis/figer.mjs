// Fige les VRAIS écrans de l'appli pour la planche « Reprendre son devis » (sa
// demande du 26 décembre 2026, après le devis d'Aqua Plus donné à l'appli :
// *« quand l'utilisateur donne son devis pour être repris, je pense que
// l'application doit vraiment reprendre exactement son en-tête »*).
//
// Joués pour de vrai sur la base de démonstration (`ATLAS_ADRESSE`) :
//   aujourdhui        : « L'allure de mes devis », Atelier Démo avec son logo
//                       inventé (`../logo-a-sa-place/logo-demo.svg`, en PNG) ;
//   placer-cases      : « Placer mon logo », le logo et la phrase verte du
//                       devis en cases posés comme la lecture les poserait
//                       (écrits dans `doc_places` de la démo) ;
//   placer-sans-cases : le même écran pour l'autre devis, sa phrase bleue sous
//                       le logo, en haut à gauche.
// Puis les pages que son client recevrait, composées par l'appli elle-même
// (`../fond-sur-quelles-pages/rendre.mts`), et chaque page en image.
//
// Usage : ATLAS_ADRESSE=http://localhost:3000 ADMIN_URL=postgresql://postgres@… DATABASE_URL=<atlas_app> \
//   node appli/scripts/reprendre-son-devis/figer.mjs <logo.png> <dossier>
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { BASE, ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const [LOGO, SORTIE] = process.argv.slice(2);
const psql = (sql) => execFileSync("psql", [process.env.ADMIN_URL, "-tA", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
const { nav, contexte, page } = await ouvrir();

const attendreLaPage = async () => {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2500);
};
// Les toiles de pdf.js perdent leur dessin une fois figées : chacune devient
// l'image de ce qu'elle montre, à sa place et à sa taille.
const toilesEnImages = () =>
  page.evaluate(() => {
    document.querySelectorAll("canvas").forEach((c) => {
      const img = document.createElement("img");
      img.src = c.toDataURL("image/png");
      img.alt = "";
      img.setAttribute("class", c.getAttribute("class") ?? "");
      img.setAttribute("style", c.getAttribute("style") ?? "");
      const r = c.getBoundingClientRect();
      if (!c.style.width) img.style.width = `${r.width}px`;
      if (!c.style.height) img.style.height = `${r.height}px`;
      c.replaceWith(img);
    });
  });
const figer = async (nom) => {
  await toilesEnImages();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SORTIE}/${nom}-fige.png`, fullPage: true });
  const etat = { css: await feuilles(page, contexte), corps: await corps(page, contexte) };
  writeFileSync(`${SORTIE}/${nom}.json`, JSON.stringify(etat));
  console.log(`${nom} : ${etat.corps.html.length} caractères de DOM`);
};

// Le texte tel que la lecture le poserait : sa police (dans la liste que le
// PDF embarque), sa taille, sa couleur, son alignement, sa place.
const texte = (valeur, style) =>
  JSON.stringify({ valeur, famille: "", taille: 11, gras: false, italique: false, souligne: false, surligne: false, aligne: "gauche", couleur: "#1c1c1a", arc: 0, a: 0, visible: true, ...style });
// Deux endroits. **Le brouillon** du devis, que « Placer mon logo » montre
// (`allures_documents`) : la reprise y écrit, et la barre « Valider le devis »
// paraît, comme chez lui. **Le devis validé**, que le PDF compose
// (`entreprises.doc_places`) : ce que son client recevra après « Valider ».
const enSql = (places) => places.replace(/'/g, "''");
// « Valider » efface le brouillon : la reprise en recrée un, son logo validé
// dedans, comme le fait l'appli au premier réglage.
const poserLeBrouillon = (places) =>
  psql(`insert into allures_documents (entreprise_id, document, etat, reglages)
    select id, 'devis', 'brouillon', jsonb_build_object('fond', null, 'allure', null, 'places', '${enSql(places)}'::jsonb,
      'logos', case when logo_storage_key is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('id', null, 'cle', logo_storage_key, 'mime', logo_mime)) end)
    from entreprises where nom = 'Atelier Démo'
    on conflict (entreprise_id, document, etat) do update set reglages = excluded.reglages`);
const sansBrouillon = () => psql("delete from allures_documents where document = 'devis' and etat = 'brouillon'");
const poserLeValide = (places) =>
  psql(`update entreprises set doc_places = ${places === null ? "null" : `'${enSql(places)}'::jsonb`}, fond_storage_key = null where nom = 'Atelier Démo'`);

// LE DEVIS EN CASES : son logo en haut à droite, sa phrase verte. **Sa place
// sous le tableau n'existe pas aujourd'hui** (`bornerTexte` garde le texte
// dans l'en-tête) : on la pose en tête, la planche la descend sous les lignes.
const cases = (visible) =>
  `{"tete":{"x":352,"t":30,"w":200,"a":0,"intensite":1,"visible":true},"texte":${texte("Le jardin qui pousse, l’eau qui suit", { famille: "archivo-narrow", taille: 14, aligne: "centre", couleur: "#1f7a3a", x: 200, t: 200, visible })}}`;
// L'AUTRE DEVIS : le logo en haut à gauche, sa phrase bleue juste dessous.
const SANS_CASES = `{"tete":{"x":36,"t":28,"w":150,"a":0,"intensite":1,"visible":true},"texte":${texte("Des jardins qui durent, saison après saison", { famille: "lora", taille: 13, italique: true, couleur: "#2456a6", x: 40, t: 128 })}}`;

// AUJOURD'HUI : son logo, aucune place réglée, aucun fond.
poserLeValide(null);
sansBrouillon();
await page.goto(`${BASE}/reglages/documents/allure`);
await page.waitForSelector('[data-atlas="logo-fichier"]', { state: "attached", timeout: 90000 });
await attendreLaPage();
if ((await page.locator('[data-atlas="logo-case"] img').count()) === 0) {
  await page.setInputFiles('[data-atlas="logo-fichier"]', LOGO);
  await page.waitForSelector('[data-atlas="logo-case"] img', { timeout: 60000 });
}
await page.waitForTimeout(4000);
await attendreLaPage();
// Son logo validé : le devis que son client reçoit le porte, et l'écran part
// sans brouillon en attente, comme chez lui un jour ordinaire.
const valider = page.getByRole("button", { name: "Valider le devis" });
if (await valider.count()) {
  await valider.click();
  await page.waitForSelector('button:has-text("Valider le devis")', { state: "detached", timeout: 60000 });
}
await attendreLaPage();
await figer("aujourdhui");

for (const [nom, places] of [
  ["cases", cases(true)],
  ["sans-cases", SANS_CASES],
]) {
  poserLeValide(null);
  poserLeBrouillon(places);
  await page.goto(`${BASE}/reglages/documents/allure/placer`);
  await page.waitForSelector('[data-atlas="placer-texte"]', { timeout: 90000 });
  await attendreLaPage();
  await page.locator('[data-atlas="placer-texte"]').click();
  await page.waitForTimeout(800);
  await figer(`placer-${nom}`);
}
await nav.close();

// Les pages que son client recevrait, composées par l'appli. Le devis en cases
// part sans son texte : posé en tête, il mentirait sur sa place.
const devisId = psql("select id from devis where statut = 'envoye' order by date_emission desc limit 1");
const utilisateurId = psql("select id from users where email = 'demo@atlas.local'");
const entrepriseId = psql(`select entreprise_id from devis where id = '${devisId}'`);
for (const [nom, places] of [
  ["cases", cases(false)],
  ["sans-cases", SANS_CASES],
]) {
  sansBrouillon();
  poserLeValide(places);
  execFileSync("npx", ["tsx", "appli/scripts/fond-sur-quelles-pages/rendre.mts", devisId, utilisateurId, entrepriseId, `${SORTIE}/devis-${nom}.pdf`], { stdio: "inherit" });
  execFileSync("pdftocairo", ["-png", "-r", "144", "-f", "1", "-l", "1", "-singlefile", `${SORTIE}/devis-${nom}.pdf`, `${SORTIE}/devis-${nom}-1`]);
  console.log(`devis-${nom}-1.png`);
}
