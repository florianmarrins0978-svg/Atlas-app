// Fige les VRAIS écrans de la planche « Le prix d'achat et sa TVA »
// (`appli/soignee/tva-du-prix-d-achat.html`). Ses demandes du 28 décembre
// 2026, sur le devis d'un fournisseur où chaque ligne porte sa TVA (20 %,
// 5,5 %) : « je me demande si on peut pas noter aussi la TVA que je vais payer
// quelque part », « on peut marquer le prix HT puis le prix avec la TVA que je
// vais payer », « l'appli prend le prix HT ». Et, le même jour : « Peu importe
// par quelle porte je passe, il doit pouvoir reconnaître et enregistrer un
// devis [ou] une étiquette ».
//
// Figés : la fiche d'un fournisseur sur « Prix », la feuille d'un prix touché,
// la feuille d'une étiquette lue, et la liste où une étiquette déposée sans
// fournisseur se refuse aujourd'hui. La lecture passe par un faux modèle, comme
// `scripts/eprouver-etiquette-importee.mts` : la version bâtie refuse un modèle
// détourné, d'où le serveur de développement que ce script lance lui-même.
//
// Usage, sur la base de démonstration amorcée :
//   DATABASE_URL=postgresql://postgres@localhost:5432/atlas_test npx tsx appli/scripts/tva-du-prix-d-achat/figer.mjs <dossier>
// Le fournisseur d'essai est effacé à la fin : la base reste telle qu'elle était.
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as attendre } from "node:timers/promises";
import sharp from "sharp";
import { baseDeLAtelier, prendreUnAtelier } from "../../../scripts/_atelier.ts";

const exiger = createRequire(import.meta.url);
const { Client } = exiger("pg");
const [S] = process.argv.slice(2);
if (!S) throw new Error("Usage : npx tsx appli/scripts/tva-du-prix-d-achat/figer.mjs <dossier>");
mkdirSync(S, { recursive: true });
const RACINE = path.resolve(import.meta.dirname, "../../..");
const atelier = await prendreUnAtelier();
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL manque : un rôle qui traverse la RLS, sur la base de démonstration.");
const DATABASE_URL = baseDeLAtelier(process.env.DATABASE_URL, atelier);
process.env.ATLAS_ADRESSE = atelier.adresse;
const { ouvrir, feuilles, corps, BASE } = await import("../../../scripts/planche-figee/figer.mjs");

const NOM = "Ferme des Coteaux";
// Un second fournisseur, sans prix : le choix d'un fournisseur en montre deux.
const AUTRE = "Pépinière du Val";
const LU_LE = "2026-12-28";
const PRIX = [
  ["Bûches de chêne 50 cm", "pièce", "2.50", "Lu sur le devis « Sapins de Noël » du 28/12/2026"],
  ["Nordmann coupé 150/175", "pièce", "18.00", "Lu sur le devis « Sapins de Noël » du 28/12/2026"],
  ["Nordmann coupé 200/250", "pièce", "26.00", "Lu sur le devis « Sapins de Noël » du 28/12/2026"],
  ["Photinia x fraseri 'Red Robin' C10L 100/125", "pièce", "24.00", "Étiquette scannée le 28/12/2026"],
];

// Le faux modèle : la consigne du devis dit ce que `devisLu` porte, celle de
// l'étiquette rend le photinia de sa photo du 28 décembre.
let devisLu = { etiquette: true, lignes: [] };
const faux = http.createServer((req, res) => {
  let c = "";
  req.on("data", (d) => (c += d));
  req.on("end", () => {
    const systeme = String(JSON.parse(c).messages?.[0]?.content ?? "");
    const contenu = systeme.startsWith("Tu lis l'étiquette")
      ? { designation: "Photinia x fraseri 'Red Robin'", contenant: "C10L", taille: "100/125", reference: "0000000056779", prix_public_ttc: "35,90" }
      : devisLu;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(contenu) }, finish_reason: "stop" }] }));
  });
});
await new Promise((r) => faux.listen(0, "127.0.0.1", r));
const serveur = spawn(process.execPath, [path.join(RACINE, "node_modules/next/dist/bin/next"), "dev", "-p", String(atelier.port)], {
  cwd: RACINE,
  env: {
    ...process.env,
    DATABASE_URL,
    ATLAS_URL_PUBLIQUE: "https://atlas-suites.test",
    ATLAS_DIST_DIR: ".next",
    ATLAS_EDITEUR_EMAIL: "",
    AUTH_TRUST_HOST: "true",
    TRANSCRIPTION_PROVIDER: "dev",
    LLM_PROVIDER: "openai",
    OPENAI_API_KEY: "cle-openai-de-test",
    OPENAI_BASE_URL: `http://127.0.0.1:${faux.address().port}`,
  },
  stdio: ["ignore", "ignore", "ignore"],
});

const base = new Client({ connectionString: DATABASE_URL });
await base.connect();
const { rows: ent } = await base.query("SELECT id FROM entreprises WHERE nom = 'Atelier Démo'");
if (!ent[0]) throw new Error("L'entreprise « Atelier Démo » manque : la base de démonstration n'est pas amorcée.");
const E = ent[0].id;
const effacer = async () => {
  const { rows } = await base.query("SELECT id FROM societes_achat WHERE nom = ANY($1::text[]) AND entreprise_id = $2", [[NOM, AUTRE], E]);
  const ids = rows.map((r) => r.id);
  if (!ids.length) return;
  await base.query("DELETE FROM prix_achat WHERE societe_id = ANY($1::uuid[])", [ids]);
  await base.query("DELETE FROM devis_recus WHERE societe_id = ANY($1::uuid[])", [ids]);
  await base.query("DELETE FROM societes_achat WHERE id = ANY($1::uuid[])", [ids]);
};

let nav;
try {
  for (let i = 0; i < 600; i++) {
    // Le serveur de développement n'écoute pas encore : ce n'est pas une panne.
    if (await fetch(`${BASE}/login`).then((r) => r.ok, () => false)) break;
    await attendre(500);
  }
  await effacer();
  const { rows: s } = await base.query("INSERT INTO societes_achat (entreprise_id, rubrique, nom) VALUES ($1, 'fournisseur', $2) RETURNING id", [E, NOM]);
  const SOCIETE = s[0].id;
  await base.query("INSERT INTO societes_achat (entreprise_id, rubrique, nom) VALUES ($1, 'fournisseur', $2)", [E, AUTRE]);
  for (const [nom, unite, prix, source] of PRIX) {
    await base.query(
      "INSERT INTO prix_achat (entreprise_id, societe_id, nom, unite, prix_ht, source, releve_le) VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [E, SOCIETE, nom, unite, prix, source, LU_LE]
    );
  }
  const ouvert = await ouvrir();
  nav = ouvert.nav;
  const { contexte, page } = ouvert;
  page.setDefaultTimeout(180_000);
  const garder = async (nom) => {
    await page.waitForTimeout(1200);
    writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    await page.screenshot({ path: `${S}/${nom}.png` });
  };
  const photo = await sharp({ create: { width: 640, height: 400, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();

  // ── La fiche, partie « Prix » ─────────────────────────────────────────────
  await page.goto(`${BASE}/reglages/fournisseurs?fiche=${SOCIETE}&partie=prix`, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="prix-achat"]').first().waitFor();
  await page.locator('[data-atlas="chercher-fiche"]').scrollIntoViewIfNeeded();
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await garder("1-prix");

  // ── La feuille d'un prix touché ───────────────────────────────────────────
  await page.locator('[data-atlas="changer-le-prix"]', { hasText: "Nordmann coupé 150/175" }).click();
  await page.locator('[data-atlas="feuille-du-prix"]').waitFor();
  await garder("2-changer");
  await page.keyboard.press("Escape");
  await page.goto(`${BASE}/reglages/fournisseurs?fiche=${SOCIETE}&partie=prix`, { waitUntil: "networkidle" });

  // ── La feuille d'une étiquette lue ─────────────────────────────────────────
  const [vise] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="scanner-une-etiquette"]').click()]);
  await vise.setFiles({ name: "etiquette.jpg", mimeType: "image/jpeg", buffer: photo });
  await page.locator('[data-atlas="feuille-etiquette"]').waitFor();
  await garder("3-etiquette");

  // ── Depuis la liste, une étiquette sans fournisseur : le refus d'aujourd'hui ─
  await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
  const [liste] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="fichier-devis-liste"]').click()]);
  await liste.setFiles({ name: "etiquette.jpg", mimeType: "image/jpeg", buffer: photo });
  await page.locator('[data-atlas="refus-fournisseurs"]').waitFor();
  await garder("4-liste-refus");

  // ── La feuille d'un document lu depuis la liste, sans fournisseur reconnu ──
  // Une ligne sans prix et aucun en-tête : la forme qu'une étiquette y prendra.
  devisLu = { etiquette: false, lignes: [{ designation: "Photinia x fraseri 'Red Robin' C10L 100/125", reference: "0000000056779", prix_unitaire_ht: null }] };
  await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
  const [encore] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="fichier-devis-liste"]').click()]);
  await encore.setFiles({ name: "etiquette.jpg", mimeType: "image/jpeg", buffer: photo });
  await page.locator('[data-atlas="devis-lu-sans-societe"]').waitFor();
  await garder("5-sans-societe");
  await page.locator('[data-atlas="ranger-ailleurs"]').click();
  await page.locator('[data-atlas="autres-societes"]').waitFor();
  await garder("6-autres");
} finally {
  await effacer();
  await base.end();
  await nav?.close();
  serveur.kill("SIGTERM");
  faux.close();
}
