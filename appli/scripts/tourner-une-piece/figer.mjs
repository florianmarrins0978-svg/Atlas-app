// Fige le VRAI écran d'une pièce importée couchée, pour la planche « Tourner
// une pièce » (sa demande du 21 décembre 2026 : *« il faut mettre la
// possibilité de les tourner »*).
//
// La pièce posée est le cas que le redressement automatique ne voit pas : une
// facture photographiée à plat sur une table, que le téléphone a lui-même
// rangée de côté. Son étiquette ne dit rien (1) : rien ne permet de savoir
// qu'elle est couchée, sauf l'œil. Elle est inventée, et posée chez un client
// de la démonstration, puis ouverte comme il l'ouvre : sa fiche, la pièce,
// « Ouvrir ».
//
// Usage, DEPUIS le dossier du serveur (son `.storage` reçoit le PDF) :
//   DATABASE_URL=postgresql://postgres@localhost:5432/<base> ATLAS_ADRESSE=http://localhost:<port> \
//     node <ce dossier>/figer.mjs <dossier de sortie>
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { BASE, ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const exiger = createRequire(import.meta.url);
const sharp = exiger("sharp");
const { PDFDocument } = exiger("pdf-lib");
const { Client } = exiger("pg");

const [SORTIE] = process.argv.slice(2);
const NOM_DU_FICHIER = "IMG_2041.jpg";
const NUMERO = "F-118";

const FACTURE = `<!doctype html><meta charset="utf-8">
<body style="margin:0;background:#cbc3b4">
<div id="papier" style="width:640px;height:905px;box-sizing:border-box;margin:40px;padding:48px 52px 60px;background:#fbfaf6;color:#262622;font:16px/1.5 Georgia,serif;box-shadow:0 6px 24px rgba(0,0,0,.25)">
  <div style="display:flex;justify-content:space-between;align-items:flex-start">
    <div><b style="font-size:22px">Négoce Démo</b><br>Matériaux et fournitures<br>12 rue des Essais, 44000 Nantes</div>
    <div style="text-align:right"><b style="font-size:24px;letter-spacing:.06em">FACTURE</b><br>n° ${NUMERO}<br>12 décembre 2026</div>
  </div>
  <div style="margin:36px 0 26px">Doit : Atelier Démo</div>
  <table style="width:100%;border-collapse:collapse">
    <tr style="border-bottom:1px solid #999"><th style="text-align:left;padding:6px 0">Désignation</th><th>Qté</th><th style="text-align:right">PU HT</th><th style="text-align:right">Total HT</th></tr>
    <tr><td style="padding:6px 0">Terreau horticole 40 L</td><td style="text-align:center">12</td><td style="text-align:right">9,50</td><td style="text-align:right">114,00</td></tr>
    <tr><td style="padding:6px 0">Paillage de pin, sac 50 L</td><td style="text-align:center">10</td><td style="text-align:right">12,00</td><td style="text-align:right">120,00</td></tr>
    <tr><td style="padding:6px 0">Tuteurs châtaignier 1,50 m</td><td style="text-align:center">30</td><td style="text-align:right">2,50</td><td style="text-align:right">75,00</td></tr>
    <tr><td style="padding:6px 0">Bordure acier 1 m</td><td style="text-align:center">8</td><td style="text-align:right">12,50</td><td style="text-align:right">100,00</td></tr>
  </table>
  <div style="margin-top:28px;text-align:right">Total HT 409,00 €<br>TVA 20 % 81,80 €<br><b style="font-size:19px">Total TTC 490,80 €</b></div>
  <div style="margin-top:40px;font-size:13px">Payée par carte le 12 décembre 2026. Merci de votre visite.</div>
</div></body>`;

const { nav, contexte, page } = await ouvrir();

// La photo : le papier sur la table, pris de côté, sans étiquette.
const studio = await contexte.newPage();
await studio.setViewportSize({ width: 760, height: 1040 });
await studio.setContent(FACTURE);
const boite = await studio.locator("#papier").boundingBox();
const prise = await studio.screenshot({ clip: { x: boite.x - 28, y: boite.y - 28, width: boite.width + 56, height: boite.height + 56 } });
await studio.close();
// Couchée vers la gauche : un quart de tour dans le sens des aiguilles la remet debout.
const photo = await sharp(prise).rotate(270).jpeg({ quality: 84 }).toBuffer();

// Le PDF tel que l'import le range : une page à la taille de la photo.
const doc = await PDFDocument.create();
const image = await doc.embedJpg(photo);
doc.addPage([image.width, image.height]).drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
const pdf = Buffer.from(await doc.save());

const base = new Client({ connectionString: process.env.DATABASE_URL });
await base.connect();
const {
  rows: [demo],
} = await base.query(
  `SELECT m.entreprise_id AS entreprise, (SELECT c.id FROM clients c WHERE c.entreprise_id = m.entreprise_id ORDER BY c.nom LIMIT 1) AS client
     FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
);
if (!demo?.client) throw new Error("la démonstration n'a ni entreprise ni client : la base n'est pas amorcée");
const cle = `entreprises/${demo.entreprise}/pieces-importees/${randomUUID()}.pdf`;
mkdirSync(path.dirname(path.join(process.cwd(), ".storage", cle)), { recursive: true });
writeFileSync(path.join(process.cwd(), ".storage", cle), pdf);
// Rangée dans un envoi rangé, comme les siennes. Une pose précédente part d'abord.
await base.query(
  `DELETE FROM envois_pieces WHERE id IN (SELECT envoi_id FROM pieces_importees WHERE entreprise_id = $1 AND fichier_nom = $2)`,
  [demo.entreprise, NOM_DU_FICHIER]
);
await base.query(
  `WITH envoi AS (INSERT INTO envois_pieces (entreprise_id, nom, attendues, range_le) VALUES ($1, $4, 1, now()) RETURNING id)
   INSERT INTO pieces_importees (entreprise_id, envoi_id, empreinte, fichier_cle, fichier_nom, statut, genre, numero, jour, montant_ttc, client_id)
   SELECT $1, envoi.id, $2, $3, $4, 'rangee', 'facture', $5, '2026-12-12', 490.80, $6 FROM envoi`,
  [demo.entreprise, createHash("sha256").update(pdf).digest("hex"), cle, NOM_DU_FICHIER, NUMERO, demo.client]
);
await base.end();

const attendre = async () => {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2500);
};

// Sa fiche, ses factures, la pièce : la feuille Enregistrer, Ouvrir, Partager.
await page.goto(`${BASE}/clients/${demo.client}`);
await page.locator('[data-atlas="registre"]').first().waitFor({ state: "visible", timeout: 90000 });
await page.locator('[data-atlas="registre"]:text-is("Factures")').click();
await page.locator('[role="tabpanel"]:not([hidden]) [data-atlas="piece"]', { hasText: NUMERO }).first().click();
const ouvrirLaPiece = page.locator('[data-atlas="piece-ouvrir"]');
await ouvrirLaPiece.waitFor({ state: "visible", timeout: 30000 });
await attendre();
mkdirSync(SORTIE, { recursive: true });
await page.screenshot({ path: `${SORTIE}/feuille-figee.png` });
const feuille = await corps(page, contexte);

// « Ouvrir » : la visionneuse, la pièce peinte par pdf.js. Chaque toile devient
// l'image de ce qu'elle montre, à sa place : une toile figée perd son dessin.
await ouvrirLaPiece.click();
await page.waitForSelector("canvas", { timeout: 60000 });
await attendre();
const toiles = await page.evaluate(() => {
  const n = document.querySelectorAll("canvas").length;
  document.querySelectorAll("canvas").forEach((c) => {
    const img = document.createElement("img");
    img.src = c.toDataURL("image/png");
    img.alt = c.getAttribute("aria-label") ?? "";
    img.setAttribute("data-page-figee", "");
    img.setAttribute("class", c.getAttribute("class") ?? "");
    img.setAttribute("style", c.getAttribute("style") ?? "");
    const r = c.getBoundingClientRect();
    if (!c.style.width) img.style.width = `${r.width}px`;
    if (!c.style.height) img.style.height = `${r.height}px`;
    c.replaceWith(img);
  });
  return n;
});
console.log(`${toiles} toile(s) changée(s) en image`);
await page.screenshot({ path: `${SORTIE}/visionneuse-figee.png`, fullPage: true });
const visionneuse = await corps(page, contexte);

writeFileSync(`${SORTIE}/piece.json`, JSON.stringify({ css: await feuilles(page, contexte), feuille, visionneuse }));
console.log(`figé : feuille ${feuille.html.length} caractères, visionneuse ${visionneuse.html.length}`);
await nav.close();
