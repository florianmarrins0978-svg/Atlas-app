import http from "node:http";
import { spawn } from "node:child_process";
import path from "node:path";
import { setTimeout as attendre } from "node:timers/promises";
import { Pool } from "pg";
import sharp from "sharp";
import { lancerNavigateur } from "./e2e-browser";
import { baseDeLAtelier, prendreUnAtelier } from "./_atelier";

/**
 * SON GESTE, AU DOIGT : la photo d'une étiquette prise dans sa photothèque par
 * « Importer un fichier », sur la fiche d'un fournisseur (sa capture du
 * 28 décembre 2026 : « J'ai mis la photo de l'étiquette du Fautigna, ça n'a
 * pas fonctionné »). Elle se lisait comme un devis, se gardait sous « Devis »
 * et l'écran disait « 1 ligne laissée de côté ».
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Pourquoi ce n'est pas une suite de la batterie.** Le fournisseur d'essai
 * (`LLM_PROVIDER=dev`) ne lit pas d'image, et la version bâtie refuse un
 * modèle détourné (`OPENAI_BASE_URL`, `src/server/env.ts`). Comme
 * `eprouver-photo-du-devis.mts`, ce script sert le serveur de DÉVELOPPEMENT,
 * branché sur un faux modèle qui répond selon la consigne reçue : celle du
 * devis dit « étiquette », celle de l'étiquette rend le photinia. Le reste est
 * le vrai chemin : l'écran, l'action, la règle, la base. Ce que le VRAI modèle
 * répond à une étiquette ne s'éprouve qu'avec une clé créditée.
 *
 * **Ce qu'il suppose** : `DATABASE_URL` sur un rôle qui traverse la RLS, et la
 * base de l'atelier amorcée (le compte de démonstration). Il y crée un
 * fournisseur d'essai, effacé à la fin : une base d'essai, jamais la sienne.
 *
 *     npx tsx scripts/eprouver-etiquette-importee.mts [dossier des captures]
 * ───────────────────────────────────────────────────────────────────────────
 */

const RACINE = path.resolve(import.meta.dirname, "..");
const atelier = await prendreUnAtelier();
const BASE = atelier.adresse;
const urlBase = process.env.DATABASE_URL;
if (!urlBase) throw new Error("DATABASE_URL manque : un rôle qui traverse la RLS, sur une base amorcée.");
const DATABASE_URL = baseDeLAtelier(urlBase, atelier);
const sortie = process.argv[2] ?? path.join(RACINE, "..", "etiquette-importee");

const PHOTINIA = "Photinia x fraseri 'Red Robin'";
const ligneDuPhotinia = { designation: `${PHOTINIA} C10L 080/100`, reference: "3760187452319", prix_unitaire_ht: null };
/** Ce que la lecture du devis rend : une étiquette, ou un vrai devis. */
let devisLu: Record<string, unknown> = { etiquette: true, lignes: [ligneDuPhotinia] };
const consignes: string[] = [];
const faux = http.createServer((req, res) => {
  let corps = "";
  req.on("data", (d) => (corps += d));
  req.on("end", () => {
    const systeme = String(JSON.parse(corps).messages?.[0]?.content ?? "");
    consignes.push(systeme.startsWith("Tu lis l'étiquette") ? "étiquette" : systeme.startsWith("Tu lis un devis") ? "devis" : "autre");
    const contenu = systeme.startsWith("Tu lis l'étiquette")
      ? { designation: PHOTINIA, contenant: "C10L", taille: "080/100", reference: "3760187452319", prix_public_ttc: "29,90" }
      : devisLu;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(contenu) }, finish_reason: "stop" }] }));
  });
});
await new Promise<void>((r) => faux.listen(0, "127.0.0.1", r));
const portFaux = (faux.address() as { port: number }).port;

const serveur = spawn(process.execPath, [path.join(RACINE, "node_modules/next/dist/bin/next"), "dev", "-p", String(atelier.port)], {
  cwd: RACINE,
  env: {
    ...process.env,
    DATABASE_URL,
    ATLAS_URL_PUBLIQUE: "https://atlas-suites.test",
    // Un autre dossier de construction réécrit `tsconfig.json` sous `next dev`.
    ATLAS_DIST_DIR: ".next",
    ATLAS_EDITEUR_EMAIL: "",
    AUTH_TRUST_HOST: "true",
    TRANSCRIPTION_PROVIDER: "dev",
    LLM_PROVIDER: "openai",
    OPENAI_API_KEY: "cle-openai-de-test",
    OPENAI_BASE_URL: `http://127.0.0.1:${portFaux}`,
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let journal = "";
serveur.stdout.on("data", (d) => (journal += d));
serveur.stderr.on("data", (d) => (journal += d));

const pool = new Pool({ connectionString: DATABASE_URL });
const SOCIETE = `Pépinière de la photothèque ${Date.now()}`;
const enBase = async () => {
  const s = await pool.query(`SELECT id FROM societes_achat WHERE nom = $1`, [SOCIETE]);
  const id = s.rows[0]?.id;
  const devis = await pool.query(`SELECT count(*)::int AS n FROM devis_recus WHERE societe_id = $1`, [id]);
  const prix = await pool.query(
    `SELECT nom, unite, prix_ht::text AS prix, devis_recu_id FROM prix_achat WHERE societe_id = $1 AND deleted_at IS NULL ORDER BY nom`,
    [id]
  );
  return { devis: devis.rows[0].n as number, prix: prix.rows as { nom: string; unite: string; prix: string; devis_recu_id: string | null }[] };
};

let echecs = 0;
const verifier = (ok: boolean, nom: string, detail = "") => {
  if (!ok) echecs++;
  console.log(`  ${ok ? "✓" : "✗"} ${nom}${detail ? `\n    ${detail}` : ""}`);
};

try {
  let pret = false;
  for (let i = 0; i < 600 && !pret; i++) {
    // Le serveur de développement n'écoute pas encore : ce n'est pas une panne.
    pret = await fetch(`${BASE}/login`).then((r) => r.ok, () => false);
    if (!pret) await attendre(500);
  }
  if (!pret) throw new Error("le serveur de développement n'a jamais répondu");

  const navigateur = await lancerNavigateur();
  const page = await (await navigateur.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  page.setDefaultTimeout(180_000);
  // Ce que la page dit en rouge : la pastille « Issue » du serveur de développement le compte.
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(`pageerror : ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") erreurs.push(`console : ${m.text().slice(0, 400)}`);
  });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 120_000 });

  await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="nom-nouvelle-societe"]').fill(SOCIETE);
  await page.locator('[data-atlas="ajouter-societe"]').click();
  await page.locator('[data-atlas="societe"]', { hasText: SOCIETE }).first().click();
  await page.locator('[data-atlas="fiche-societe"]').waitFor();
  await page.locator('[data-atlas="partie-prix"]').click();

  const photo = await sharp({ create: { width: 640, height: 400, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  /** « Importer un fichier », puis « Photothèque » : le geste de sa capture. */
  const depuisLaPhototheque = async (nom: string) => {
    await page.locator('[data-atlas="importer-un-fichier"]').click();
    const [choix] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="importer-phototheque"]').click()]);
    await choix.setFiles({ name: nom, mimeType: "image/jpeg", buffer: photo });
  };

  // ── 1. L'étiquette importée s'ouvre comme scannée, rien ne se garde ──────
  await depuisLaPhototheque("photinia.jpg");
  const feuille = page.locator('[data-atlas="feuille-etiquette"]');
  await feuille.waitFor({ timeout: 120_000 });
  verifier((await feuille.innerText()).includes(PHOTINIA), "la feuille de l'étiquette s'ouvre sur le photinia", (await feuille.innerText()).replace(/\s+/g, " "));
  verifier((await page.locator('[data-atlas="garde-sans-prix"]').count()) === 0, "plus de « Devis gardé. 1 ligne laissée de côté »");
  verifier(JSON.stringify(consignes) === JSON.stringify(["devis", "étiquette"]), "lue comme un devis, puis comme une étiquette", JSON.stringify(consignes));
  verifier((await enBase()).devis === 0, "aucun devis n'est gardé");
  await page.screenshot({ path: `${sortie}-feuille.png` });

  // ── 2. « Ajouter, étiquette suivante » rouvre sa photothèque ─────────────
  await page.locator('[data-atlas="feuille-etiquette-case"]').fill("24");
  const [suivante] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="feuille-etiquette-valider"]').click()]);
  const capture = await suivante.element().getAttribute("capture");
  verifier(capture === null, "« étiquette suivante » rouvre la photothèque, pas l'appareil", `capture : ${capture}`);
  const fin = Date.now() + 15_000;
  let base = await enBase();
  while (base.prix.length === 0 && Date.now() < fin) {
    await attendre(250);
    base = await enBase();
  }
  verifier(
    JSON.stringify(base.prix) === JSON.stringify([{ nom: `${PHOTINIA} C10L 080/100`, unite: "pièce", prix: "24.00", devis_recu_id: null }]),
    "le photinia entre à 24 € la pièce, sans devis",
    JSON.stringify(base.prix)
  );

  // ── 3. Un devis par la même porte se garde toujours ──────────────────────
  devisLu = { etiquette: false, lignes: [{ designation: "Laurier du Portugal C5L 060/080", reference: "LAU05", unite: "U", prix_unitaire_ht: "11,20" }] };
  consignes.length = 0;
  await suivante.setFiles({ name: "devis.jpg", mimeType: "image/jpeg", buffer: photo });
  await page.locator('[data-atlas="lu-sur-le-devis"]').waitFor({ timeout: 120_000 });
  verifier((await enBase()).devis === 1, "un devis en photo se garde sous « Devis »");
  verifier(JSON.stringify(consignes) === JSON.stringify(["devis"]), "un devis n'est pas relu comme une étiquette", JSON.stringify(consignes));
  await page.screenshot({ path: `${sortie}-devis.png` });

  // ── 4. Le scan garde son appareil ─────────────────────────────────────────
  await page.locator('[data-atlas="laisser-le-devis"]').click();
  devisLu = { etiquette: true, lignes: [ligneDuPhotinia] };
  const [vise] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="scanner-une-etiquette"]').click()]);
  await vise.setFiles({ name: "etiquette.jpg", mimeType: "image/jpeg", buffer: photo });
  await feuille.waitFor({ timeout: 120_000 });
  await page.locator('[data-atlas="feuille-etiquette-case"]').fill("25");
  const [encore] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="feuille-etiquette-valider"]').click()]);
  verifier((await encore.element().getAttribute("capture")) === "environment", "après un scan, « étiquette suivante » rouvre l'appareil");

  // ── 4 bis. Un devis photographié par le scan se garde comme un devis ─────
  // Sa règle du 28 décembre 2026 : « Peu importe par quelle porte je passe ».
  devisLu = { etiquette: false, lignes: [{ designation: "Charme commun 125/150", reference: "CHA125", unite: "U", prix_unitaire_ht: "6,50" }] };
  consignes.length = 0;
  await encore.setFiles({ name: "devis-scanne.jpg", mimeType: "image/jpeg", buffer: photo });
  const luParLeScan = page.locator('[data-atlas="lu-sur-le-devis"]');
  await luParLeScan.waitFor({ timeout: 120_000 });
  verifier((await luParLeScan.innerText()).includes("Charme commun"), "un devis passé par « Scanner une étiquette » montre ses lignes");
  verifier((await enBase()).devis === 2, "un devis passé par le scan se garde sous « Devis »");
  // Par le scan, les deux lectures partent ensemble (`lireCeQuiArrive`) : leur ordre n'est pas sûr.
  const luesParLeScan = JSON.stringify([...consignes].sort());
  verifier(luesParLeScan === JSON.stringify(["devis", "étiquette"]), "par le scan, lue comme un devis et comme une étiquette, une fois chacune", luesParLeScan);
  const lit = page.locator('[data-atlas="lecture-etiquette"], [data-atlas="lecture-devis"]');
  const finLecture = Date.now() + 15_000;
  while ((await lit.count()) > 0 && Date.now() < finLecture) await attendre(250);
  verifier((await lit.count()) === 0, "la lecture finie, « Cause lit l’étiquette » s'efface");
  await page.screenshot({ path: `${sortie}-devis-scanne.png` });
  await page.locator('[data-atlas="laisser-le-devis"]').click();
  devisLu = { etiquette: true, lignes: [ligneDuPhotinia] };

  // ── 5. Sous « Devis », la photo d'une étiquette s'ouvre aussi comme scannée ─
  await page.locator('[data-atlas="partie-devis"]').click();
  const [sousDevis] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="photo-devis"]').click()]);
  await sousDevis.setFiles({ name: "etiquette-devis.jpg", mimeType: "image/jpeg", buffer: photo });
  await feuille.waitFor({ timeout: 120_000 });
  verifier((await feuille.innerText()).includes(PHOTINIA), "sous « Devis », la feuille de l'étiquette s'ouvre");
  await page.screenshot({ path: `${sortie}-sous-devis.png` });
  await page.locator('[data-atlas="feuille-etiquette-case"]').fill("26");
  await page.locator('[data-atlas="etiquette-terminer"]').click();
  await feuille.waitFor({ state: "detached" });
  verifier((await enBase()).devis === 2, "sous « Devis » non plus, l'étiquette ne se garde pas");

  // ── 6. Depuis la liste : chez quel fournisseur, puis son prix et sa TVA ──
  // Sa planche du 28 décembre 2026 (`appli/soignee/tva-du-prix-d-achat.html`).
  const depuisLaListe = async (nom: string) => {
    await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
    const [liste] = await Promise.all([page.waitForEvent("filechooser"), page.locator('[data-atlas="fichier-devis-liste"]').click()]);
    await liste.setFiles({ name: nom, mimeType: "image/jpeg", buffer: photo });
    const chez = page.locator('[data-atlas="chez-quel-fournisseur"]');
    await chez.waitFor({ timeout: 120_000 });
    return chez;
  };
  const chez = await depuisLaListe("etiquette-liste.jpg");
  const ditLaListe = (await chez.innerText()).replace(/\s+/g, " ");
  verifier(ditLaListe.includes("Chez quel fournisseur ?") && ditLaListe.includes(`Étiquette lue : ${PHOTINIA}, pot de 10 L, 80 à 100 cm.`), "depuis la liste, l'étiquette lue demande chez quel fournisseur", ditLaListe);
  await page.screenshot({ path: `${sortie}-liste.png` });
  await chez.locator('[data-atlas="chez-ce-fournisseur"]', { hasText: SOCIETE }).click();
  await feuille.waitFor();
  const surtitre = (await page.locator('[data-atlas="feuille-etiquette-chez"]').innerText()).replace(/\s+/g, " ").trim().toLowerCase();
  verifier(surtitre === `chez ${SOCIETE}`.toLowerCase(), "la feuille de l'étiquette dit chez qui elle entre", surtitre);
  await page.locator('[data-atlas="feuille-etiquette-case"]').fill("27");
  await feuille.locator('[data-atlas="pastille-tva"]', { hasText: "10 %" }).click();
  const paiera = (await page.locator('[data-atlas="feuille-etiquette-ttc"]').innerText()).replace(/\s+/g, " ");
  verifier(paiera === "Vous payez 29,70 € TTC, TVA 10 % comprise.", "la feuille dit ce qu'il paiera", paiera);
  await page.screenshot({ path: `${sortie}-liste-prix.png` });
  await page.locator('[data-atlas="etiquette-terminer"]').click();
  await page.locator('[data-atlas="fiche-societe"]').waitFor();
  const tvaEnBase = async (societe: string) =>
    (
      await pool.query(
        `SELECT p.id, p.prix_ht::text AS prix, p.taux_tva::text AS tva FROM prix_achat p JOIN societes_achat s ON s.id = p.societe_id
          WHERE s.nom = $1 AND p.deleted_at IS NULL`,
        [societe]
      )
    ).rows as { id: string; prix: string; tva: string | null }[];
  let posee = await tvaEnBase(SOCIETE);
  for (const finListe = Date.now() + 15_000; posee[0]?.prix !== "27.00" && Date.now() < finListe; posee = await tvaEnBase(SOCIETE)) await attendre(250);
  verifier(JSON.stringify(posee.map((p) => [p.prix, p.tva])) === JSON.stringify([["27.00", "10.00"]]), "le photinia entre chez lui à 27 € HT, TVA 10 %", JSON.stringify(posee));
  const ligneTva = page.locator('[data-atlas="tva-du-prix"]').first();
  const ttcVu = (await ligneTva.innerText()).replace(/\s+/g, " ");
  verifier(ttcVu === "29,70 € TTC", "sur sa fiche, la ligne dit son TTC sous le hors taxes", ttcVu);

  // ── 7. Sa TVA se change en touchant la ligne : sur place, rien de barré ──
  await page.locator('[data-atlas="changer-le-prix"]').first().click();
  const feuilleDuPrix = page.locator('[data-atlas="feuille-du-prix"]');
  await feuilleDuPrix.waitFor();
  verifier((await feuilleDuPrix.locator('[data-atlas="pastille-tva"][aria-pressed="true"]').innerText()).trim() === "10 %", "la feuille du prix s'ouvre sur sa TVA");
  await feuilleDuPrix.locator('[data-atlas="pastille-tva"]', { hasText: "20 %" }).click();
  await page.screenshot({ path: `${sortie}-feuille-du-prix.png` });
  await page.locator('[data-atlas="feuille-du-prix-valider"]').click();
  let changee = await tvaEnBase(SOCIETE);
  for (const finTva = Date.now() + 15_000; changee[0]?.tva !== "20.00" && Date.now() < finTva; changee = await tvaEnBase(SOCIETE)) await attendre(250);
  verifier(changee.length === 1 && changee[0].id === posee[0].id && changee[0].tva === "20.00", "seule sa TVA a changé, sur le même prix", JSON.stringify(changee));

  // ── 8. Depuis la liste, chez un nouveau fournisseur ──────────────────────
  const NOUVEAU = `${SOCIETE} bis`;
  const chezNouveau = await depuisLaListe("etiquette-nouveau.jpg");
  await chezNouveau.locator('[data-atlas="un-nouveau-fournisseur"]').click();
  await page.locator('[data-atlas="nom-du-nouveau-fournisseur"]').fill(NOUVEAU);
  await page.locator('[data-atlas="chez-le-nouveau"]').click();
  await feuille.waitFor();
  verifier((await tvaEnBase(NOUVEAU)).length === 0 && (await pool.query(`SELECT 1 FROM societes_achat WHERE nom = $1`, [NOUVEAU])).rowCount === 0, "le nouveau fournisseur ne naît pas avant son prix");
  await page.locator('[data-atlas="feuille-etiquette-case"]').fill("22");
  await page.locator('[data-atlas="etiquette-terminer"]').click();
  await page.locator('[data-atlas="fiche-societe"]', { hasText: NOUVEAU }).waitFor();
  let chezLui = await tvaEnBase(NOUVEAU);
  for (const finNouveau = Date.now() + 15_000; chezLui.length === 0 && Date.now() < finNouveau; chezLui = await tvaEnBase(NOUVEAU)) await attendre(250);
  // L'écran rechargé, aucune pastille ne reste touchée : sa TVA est à donner.
  verifier(JSON.stringify(chezLui.map((p) => [p.prix, p.tva])) === JSON.stringify([["22.00", null]]), "chez le nouveau, 22 € HT, sa TVA à donner", JSON.stringify(chezLui));
  const aDonner = (await page.locator('[data-atlas="tva-du-prix"]').first().innerText()).replace(/\s+/g, " ");
  verifier(aDonner === "TVA à donner", "sa ligne dit que sa TVA est à donner", aDonner);
  await page.screenshot({ path: `${sortie}-nouveau.png` });

  console.log("  ce que la page a dit en rouge :", erreurs.length === 0 ? "rien" : `\n    ${erreurs.join("\n    ")}`);
  await navigateur.close();
} catch (e) {
  echecs++;
  console.log("  ✗ le geste n'a pas pu se jouer :", (e as Error).message);
  console.log(journal.slice(-3000));
} finally {
  serveur.kill("SIGTERM");
  faux.close();
  // Le fournisseur d'essai part avec ce qu'il porte : la base reste telle qu'elle était.
  const essai = (await pool.query(`SELECT id FROM societes_achat WHERE nom = $1 OR nom = $2`, [SOCIETE, `${SOCIETE} bis`])).rows.map((r) => r.id);
  await pool.query(`DELETE FROM prix_achat WHERE societe_id = ANY($1::uuid[])`, [essai]);
  await pool.query(`DELETE FROM devis_recus WHERE societe_id = ANY($1::uuid[])`, [essai]);
  await pool.query(`DELETE FROM societes_achat WHERE id = ANY($1::uuid[])`, [essai]);
  await pool.end();
}
console.log(echecs === 0 ? "\n✅ 0 échec" : `\n❌ ${echecs} échec(s)`);
process.exit(echecs === 0 ? 0 : 1);
