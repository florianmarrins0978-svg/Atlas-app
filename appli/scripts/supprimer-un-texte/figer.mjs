// Fige le VRAI « Placer mon logo » pour la planche « Supprimer un texte » (sa
// réponse du 27 décembre 2026, « 2 oui », à la question : « Un texte se retire
// avec son interrupteur, mais ne se supprime pas. Éteint avec ses mots, il
// compte toujours dans les 6. Une vraie suppression avec retour arrière se
// dessine d'abord aussi. Tu la veux ? »).
//
// Joués pour de vrai sur la base de démonstration (`ATLAS_ADRESSE`), l'écran
// tel que la branche du lot 1 le sert, trois textes posés dans le brouillon :
//   choisi         : la phrase verte choisie, ses outils ouverts ;
//   retire-choisi  : le texte éteint choisi (aujourd'hui, rien ne s'ouvre) ;
//   sans-la-verte  : le même brouillon sans la phrase verte, ce que l'écran
//                    montre une fois la phrase supprimée ;
//   sans-l-eteint  : le même brouillon sans le texte éteint.
// `composer.mjs` n'y ajoute que le changement : « Supprimer le texte » et la
// ligne barrée qui garde « Remettre ».
//
// Usage : ATLAS_ADRESSE=http://localhost:3000 ADMIN_URL=postgresql://postgres@… \
//   node appli/scripts/supprimer-un-texte/figer.mjs <logo.png> <dossier>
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
  // Le badge du serveur de développement (« 1 Issue » : React y demande
  // eval(), que la politique de sécurité refuse) n'est pas de l'appli.
  await page.evaluate(() => document.querySelectorAll("nextjs-portal").forEach((n) => n.remove()));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SORTIE}/${nom}-fige.png`, fullPage: true });
  const etat = { css: await feuilles(page, contexte), corps: await corps(page, contexte) };
  writeFileSync(`${SORTIE}/${nom}.json`, JSON.stringify(etat));
  console.log(`${nom} : ${etat.corps.html.length} caractères de DOM`);
};

const texte = (valeur, style) => ({ valeur, famille: "", taille: 11, gras: false, italique: false, souligne: false, surligne: false, aligne: "gauche", couleur: "#1c1c1a", arc: 0, a: 0, visible: true, ...style });
// Trois textes, comme une photo de devis les rendrait : un en tête, la phrase
// verte sous les lignes (« Placer mon logo » la range sous le total), et un
// texte éteint qui garde ses mots.
const EN_TETE = texte("Jardins et terrasses", { famille: "arvo", gras: true, taille: 12, aligne: "droite", x: 380, t: 150 });
const VERTE = texte("Le jardin qui pousse, l’eau qui suit", { famille: "archivo-narrow", taille: 14, aligne: "centre", couleur: "#1f7a3a", x: 200, t: 700 });
const ETEINT = texte("Devis gratuit sous 48 heures", { famille: "lora", italique: true, taille: 12, couleur: "#2456a6", x: 40, t: 150, visible: false });
const TETE = { x: 36, t: 28, w: 130, a: 0, intensite: 1, visible: true };

// Le devis validé ne porte aucune place : tout ce que l'écran montre est dans
// le brouillon, comme après une photo de son devis, et « Valider le devis »
// paraît comme chez lui.
psql("update entreprises set doc_places = null, fond_storage_key = null where nom = 'Atelier Démo'");
const poserLeBrouillon = (textes) =>
  psql(`insert into allures_documents (entreprise_id, document, etat, reglages)
    select id, 'devis', 'brouillon', jsonb_build_object('fond', null, 'allure', null, 'places', '${JSON.stringify({ tete: TETE, textes }).replace(/'/g, "''")}'::jsonb,
      'logos', case when logo_storage_key is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('id', null, 'cle', logo_storage_key, 'mime', logo_mime)) end)
    from entreprises where nom = 'Atelier Démo'
    on conflict (entreprise_id, document, etat) do update set reglages = excluded.reglages`);

// Son logo d'abord, l'inventé d'« Atelier Démo » (`../logo-a-sa-place/`) : la
// base d'essai garde celui qu'une suite y a laissé.
psql("delete from allures_documents where document = 'devis'");
psql("delete from logos_documents where entreprise_id = (select id from entreprises where nom = 'Atelier Démo')");
psql("update entreprises set logo_storage_key = null, logo_mime = null where nom = 'Atelier Démo'");
await page.goto(`${BASE}/reglages/documents/allure`);
await page.waitForSelector('[data-atlas="logo-fichier"]', { state: "attached", timeout: 90000 });
await attendreLaPage();
if ((await page.locator('[data-atlas="logo-case"] img').count()) === 0) {
  await page.setInputFiles('[data-atlas="logo-fichier"]', LOGO);
  await page.waitForSelector('[data-atlas="logo-case"] img', { timeout: 60000 });
  await page.waitForTimeout(4000);
  const valider = page.getByRole("button", { name: "Valider le devis" });
  if (await valider.count()) {
    await valider.click();
    await page.waitForSelector('button:has-text("Valider le devis")', { state: "detached", timeout: 60000 });
  }
}

for (const [nom, textes, choisir] of [
  ["choisi", [EN_TETE, VERTE, ETEINT], "placer-texte-choisir-2"],
  ["retire-choisi", [EN_TETE, VERTE, ETEINT], "placer-texte-choisir-3"],
  ["sans-la-verte", [EN_TETE, ETEINT], null],
  ["sans-l-eteint", [EN_TETE, VERTE], null],
]) {
  poserLeBrouillon(textes);
  await page.goto(`${BASE}/reglages/documents/allure/placer`);
  await page.waitForSelector('[data-atlas="placer-texte-choisir"]', { timeout: 90000 });
  await attendreLaPage();
  if (choisir) {
    await page.locator(`[data-atlas="${choisir}"]`).click();
    await page.waitForTimeout(800);
  }
  await figer(nom);
}
await nav.close();
