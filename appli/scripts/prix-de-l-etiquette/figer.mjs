// Fige la VRAIE feuille d'une étiquette lue, pour la planche « Le prix de
// l'étiquette » (`appli/soignee/prix-de-l-etiquette.html`). Sa demande du
// 29 décembre 2026, sur sa capture de la feuille du photinia : « Ça serait bien
// de pouvoir cliquer sur le prix, là, 35,90, prix sur l'étiquette, si jamais
// c'est le prix qu'on a envie d'afficher. On clique dessus et il s'affiche.
// Enfin, il se met en tant que prix. »
//
// Figée : la fiche d'un fournisseur, puis la feuille de l'étiquette lue, telle
// qu'elle s'ouvre (aucune TVA touchée). La lecture passe par un faux modèle,
// comme `appli/scripts/tva-du-prix-d-achat/figer.mjs` : la version bâtie
// refuse un modèle détourné, d'où le serveur de développement lancé ici.
//
// Usage, sur la base de démonstration amorcée :
//   DATABASE_URL=postgresql://postgres@localhost:5432/atlas_test npx tsx appli/scripts/prix-de-l-etiquette/figer.mjs <dossier>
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
if (!S) throw new Error("Usage : npx tsx appli/scripts/prix-de-l-etiquette/figer.mjs <dossier>");
mkdirSync(S, { recursive: true });
const RACINE = path.resolve(import.meta.dirname, "../../..");
const atelier = await prendreUnAtelier();
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL manque : un rôle qui traverse la RLS, sur la base de démonstration.");
const DATABASE_URL = baseDeLAtelier(process.env.DATABASE_URL, atelier);
process.env.ATLAS_ADRESSE = atelier.adresse;
const { ouvrir, feuilles, corps, BASE } = await import("../../../scripts/planche-figee/figer.mjs");

// Inventés : le fournisseur et ses prix. L'étiquette est celle du photinia de
// sa capture (pot de 10 L, 100 à 125 cm, 35,90 € TTC au public), sa référence
// remplacée par un code d'essai.
const NOM = "Pépinière du Val";
const PRIX = [
  ["Laurier du Portugal C10L 080/100", "pièce", "21.50", "Étiquette scannée le 29/12/2026"],
  ["Terreau universel, sac de 40 L", "sac", "8.90", "Tapé le 29/12/2026"],
];
const ETIQUETTE = { designation: "Photinia x fraseri 'Red Robin'", contenant: "C10L", taille: "100/125", reference: "0000000056779", prix_public_ttc: "35,90" };

const faux = http.createServer((req, res) => {
  let c = "";
  req.on("data", (d) => (c += d));
  req.on("end", () => {
    const systeme = String(JSON.parse(c).messages?.[0]?.content ?? "");
    // La porte du scan lit d'abord la photo comme un devis : elle se dit étiquette.
    const contenu = systeme.startsWith("Tu lis l'étiquette") ? ETIQUETTE : { etiquette: true, lignes: [] };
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
  const { rows } = await base.query("SELECT id FROM societes_achat WHERE nom = $1 AND entreprise_id = $2", [NOM, E]);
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
  const { rows: s } = await base.query("INSERT INTO societes_achat (entreprise_id, rubrique, nom, marge) VALUES ($1, 'fournisseur', $2, 1.20) RETURNING id", [E, NOM]);
  const SOCIETE = s[0].id;
  for (const [nom, unite, prix, source] of PRIX) {
    await base.query(
      "INSERT INTO prix_achat (entreprise_id, societe_id, nom, unite, prix_ht, taux_tva, source, releve_le) VALUES ($1, $2, $3, $4, $5, '10.00', $6, '2026-12-29')",
      [E, SOCIETE, nom, unite, prix, source]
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

  await page.goto(`${BASE}/reglages/fournisseurs?fiche=${SOCIETE}&partie=prix`, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="prix-achat"]').first().waitFor();
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  const [vise] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="scanner-une-etiquette"]').click()]);
  await vise.setFiles({ name: "etiquette.jpg", mimeType: "image/jpeg", buffer: photo });
  await page.locator('[data-atlas="feuille-etiquette"]').waitFor();
  await garder("1-etiquette");
} finally {
  await effacer();
  await base.end();
  await nav?.close();
  serveur.kill("SIGTERM");
  faux.close();
}
