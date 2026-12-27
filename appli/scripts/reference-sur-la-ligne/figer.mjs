// Fige les VRAIS écrans de la planche « Sa référence sur la ligne » (sa
// question du 27 décembre 2026, sur le devis en cases : *« C'est bien par
// contre si la réf il y a un numéro comment on fait ? »*). Le lot 2 a posé la
// référence d'un prix fournisseur sur sa ligne ; une ligne tapée n'en a pas,
// et il ne peut pas l'écrire.
//
// Joués pour de vrai sur la base de démonstration (`ATLAS_ADRESSE`) :
//   devis      : le devis de « Pose de clôture », en cases, une ligne chiffrée
//                par le prix d'un fournisseur (inventé : « Négoce du Valois »),
//                choisi sous la ligne comme il le fait, et une ligne tapée ;
//   page-avant : la page que son client recevrait, composée par l'appli : la
//                case « Réf. » de la ligne tapée reste vide ;
//   page-apres : la même, la référence de la ligne tapée écrite en base, comme
//                la planche propose de la taper.
//
// Usage, sur une base de démonstration fraîche :
//   ATLAS_ADRESSE=http://localhost:3000 ADMIN_URL=postgresql://postgres@… \
//     node appli/scripts/reference-sur-la-ligne/figer.mjs <dossier>
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { BASE, ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const [SORTIE] = process.argv.slice(2);
if (!SORTIE || !process.env.ADMIN_URL) throw new Error("Usage : ADMIN_URL=… node appli/scripts/reference-sur-la-ligne/figer.mjs <dossier>");
mkdirSync(SORTIE, { recursive: true });
const psql = (sql) => execFileSync("psql", [process.env.ADMIN_URL, "-tA", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();

const DEMO = "(select id from entreprises where nom = 'Atelier Démo')";
const CHANTIER = psql(`select id from chantiers where nom = 'Pose de clôture' and entreprise_id = ${DEMO}`);
if (!CHANTIER) throw new Error("Le chantier « Pose de clôture » manque : la base de démonstration n'est pas amorcée.");
// Sa marge sur le matériel (la démo n'en a pas : sans elle, le prix d'un
// fournisseur ne se pose pas), son fournisseur et son prix, avec la référence
// de son catalogue.
psql(`insert into marges_achat (entreprise_id, materiel) values (${DEMO}, 1.30)
  on conflict (entreprise_id) do update set materiel = coalesce(marges_achat.materiel, 1.30)`);
psql(`delete from prix_achat where nom = 'Poteau acier galvanisé 1,50 m' and entreprise_id = ${DEMO}`);
psql(`delete from societes_achat where nom = 'Négoce du Valois' and entreprise_id = ${DEMO}`);
psql(`insert into societes_achat (entreprise_id, rubrique, nom) values (${DEMO}, 'fournisseur', 'Négoce du Valois')`);
psql(`insert into prix_achat (entreprise_id, societe_id, nom, reference, unite, prix_ht, source)
  select ${DEMO}, id, 'Poteau acier galvanisé 1,50 m', 'PG-150', 'u', 18.40, 'essai' from societes_achat where nom = 'Négoce du Valois'`);

const { nav, contexte, page } = await ouvrir();
const attendre = async () => {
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
let css = null;
const figer = async (nom) => {
  await toilesEnImages();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SORTIE}/${nom}-fige.png`, fullPage: true });
  css ??= await feuilles(page, contexte);
  const etat = await corps(page, contexte);
  writeFileSync(`${SORTIE}/${nom}.json`, JSON.stringify(etat));
  console.log(`${nom} : ${etat.html.length} caractères de DOM`);
};

// LE DEVIS EN CASES : le tableau de l'appli, tout prêt, validé comme il le fait.
await page.goto(`${BASE}/reglages/documents/allure`);
await attendre();
if ((await page.locator('[data-atlas="forme-tableau"]').getAttribute("aria-pressed")) !== "true") {
  await page.locator('[data-atlas="forme-tableau"]').click();
  await page.waitForURL(/\/allure\/tableau/, { timeout: 60000 });
  await attendre();
}
const barre = page.locator('[data-atlas="barre-enregistrer"] button');
if (await barre.filter({ hasText: "Valider le devis" }).count()) {
  await barre.click();
  await barre.filter({ hasText: "Enregistré" }).waitFor({ timeout: 20000 });
}

// SA COLONNE « Réf. », en tête des lignes, comme la lecture la rend d'un devis
// qui en a une (celui de son fournisseur) : le tableau tout prêt n'en porte
// pas. Sa largeur se prend à la désignation, la plus large.
psql(`update entreprises set doc_forme = jsonb_set(doc_forme, '{lignes,colonnes}',
  jsonb_build_array(jsonb_build_object('titre', 'Réf.', 'donnee', 'reference', 'largeur', 56))
  || (select jsonb_agg(case when c->>'donnee' = 'designation' then jsonb_set(c, '{largeur}', to_jsonb((c->>'largeur')::numeric - 56)) else c end order by o)
      from jsonb_array_elements(doc_forme->'lignes'->'colonnes') with ordinality as t(c, o)
      where c->>'donnee' <> 'reference'))
  where id = ${DEMO} and doc_forme is not null`);
console.log(psql(`select string_agg(c->>'titre' || ' ' || (c->>'largeur'), ' | ') from entreprises, jsonb_array_elements(doc_forme->'lignes'->'colonnes') c where id = ${DEMO}`));

// SES DEUX LIGNES, tapées comme lui : la première attend son prix et prend
// celui de son fournisseur sous la ligne ; la seconde a son prix tapé.
const ouvrirLeDevis = async () => {
  await page.goto(`${BASE}/chantiers/${CHANTIER}/devis-complet`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForSelector("text=Total TTC", { timeout: 120000 });
  await page.waitForTimeout(3000);
};
await ouvrirLeDevis();
const taper = async (aria, texte) => {
  await page.getByLabel(aria, { exact: true }).click();
  await page.keyboard.type(texte);
};
if (!(await page.getByLabel("Description 1", { exact: true }).textContent())?.trim()) {
  await taper("Description 1", "Poteau acier galvanisé 1,50 m");
  await page.getByLabel("Quantité 1").fill("12");
  await page.getByRole("button", { name: "Ajouter une ligne" }).first().click();
  await page.waitForTimeout(2000);
  await taper("Description 2", "Pose de clôture rigide, 25 m");
  await page.getByLabel("Prix unitaire 2").fill("1850");
  await page.getByLabel("Description 1", { exact: true }).click();
  await page.waitForTimeout(3000);
  await ouvrirLeDevis();
}
// Le prix de son fournisseur, sous la ligne qui attend le sien.
if (!/PG-150/.test(psql(`select coalesce(string_agg(reference, ','), '') from lignes_prix where chantier_id = '${CHANTIER}'`))) {
  const choix = page.getByRole("button", { name: /Négoce du Valois/ });
  await choix.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 200));
  await choix.click();
  await page.waitForTimeout(3000);
  await ouvrirLeDevis();
}
const lignes = psql(`select libelle || ' | ' || coalesce(reference, '∅') || ' | ' || coalesce(achat_retenu, '∅') from lignes_prix where chantier_id = '${CHANTIER}' order by ordre`);
console.log(lignes);
if (!/PG-150/.test(lignes)) throw new Error("Le prix du fournisseur n'a pas posé sa référence : la planche montrerait un état faux.");
await figer("devis");

// LA PAGE QUE SON CLIENT RECEVRAIT, avant puis après la référence tapée.
const pageDuDevis = async (nom) => {
  await ouvrirLeDevis();
  await page.locator('[data-atlas="apercu-pdf"]').click();
  await page.waitForSelector("canvas", { timeout: 120000 });
  await page.waitForTimeout(4000);
  await figer(nom);
};
await pageDuDevis("page-avant");
psql(`update lignes_prix set reference = 'CL-25R' where chantier_id = '${CHANTIER}' and libelle = 'Pose de clôture rigide, 25 m'`);
await pageDuDevis("page-apres");
psql(`update lignes_prix set reference = null where chantier_id = '${CHANTIER}' and libelle = 'Pose de clôture rigide, 25 m'`);

writeFileSync(`${SORTIE}/css.txt`, css);
await nav.close();
