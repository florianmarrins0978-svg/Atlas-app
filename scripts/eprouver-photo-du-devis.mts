import { adresseDe, type ReglagesDuPapier } from "../src/lib/reglages-du-papier";
import http from "node:http";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as attendre } from "node:timers/promises";
import { Pool } from "pg";
import { lancerNavigateur } from "./e2e-browser";
import { PDFDocument } from "pdf-lib";
import { imagesRognees } from "./_images-entieres";
import { baseDeLAtelier, prendreUnAtelier } from "./_atelier";
import { ALLURE_PAR_DEFAUT, CONTRASTE_ACCENT_MINIMAL } from "../src/lib/allure-documents";
import { HAUTEUR_PAGE, LARGEUR_PAGE } from "../src/lib/places-du-papier";
import { contraste } from "../src/lib/chartes";

/**
 * SON GESTE, AU DOIGT : « Photographier mon devis », puis ce que l'écran dit et
 * ce que la base garde.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Pourquoi ce n'est pas une suite de la batterie.** Le fournisseur d'essai
 * (`LLM_PROVIDER=dev`) ne lit pas d'image, et la version bâtie refuse à raison
 * un modèle détourné (`OPENAI_BASE_URL`, `src/server/env.ts`). Ce script sert
 * donc le serveur de DÉVELOPPEMENT, branché sur un faux modèle qui rend ce que
 * gpt-4o a rendu sur de vrais devis (`docs/essais-photo-reprend-le-logo.md`
 * §5). Le reste est le vrai chemin : l'écran, l'action, la règle, la base.
 *
 * Joué le 17 décembre 2026 (`docs/lot-photo-d-un-devis.md`). Confronté au code
 * d'avant le lot, l'IBAN et le SIRET de l'autre entraient dans ses réglages.
 *
 * **Ce qu'il suppose** : `DATABASE_URL` sur un rôle qui traverse la RLS, et la
 * base de l'atelier amorcée (le compte de démonstration). Il change les moyens
 * de paiement et les textes posés d'« Atelier Démo » : une base d'essai, jamais
 * la sienne.
 *
 * **Ses phrases, depuis le 27 décembre 2026** (`docs/lot-forme-cause-toutes-les-phrases.md`) :
 * la photo ne remplit plus le bas de page ; chaque phrase se pose sur la page,
 * et il la retire d'un toucher sur « Placer mon logo ».
 *
 *     npx tsx scripts/eprouver-photo-du-devis.mts [préfixe des captures]
 * ───────────────────────────────────────────────────────────────────────────
 */

const RACINE = path.resolve(import.meta.dirname, "..");
const atelier = await prendreUnAtelier();
const BASE = atelier.adresse;
const urlBase = process.env.DATABASE_URL;
if (!urlBase) throw new Error("DATABASE_URL manque : un rôle qui traverse la RLS, sur une base amorcée.");
const DATABASE_URL = baseDeLAtelier(urlBase, atelier);
const sortie = process.argv[2] ?? path.join(tmpdir(), "geste-photo");

let reponse = "";
let appels = 0;
const faux = http.createServer((req, res) => {
  req.on("data", () => {});
  req.on("end", () => {
    appels++;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: reponse } }] }));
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
const brouillon = async (document: "devis" | "facture") => {
  const { rows } = await pool.query(
    `SELECT a.reglages FROM allures_documents a JOIN entreprises e ON e.id = a.entreprise_id
      WHERE e.nom = 'Atelier Démo' AND a.document = $1 AND a.etat = 'brouillon'`,
    [document]
  );
  return (rows[0]?.reglages ?? null) as ReglagesDuPapier | null;
};
const reglages = async () => {
  const r = await pool.query(`SELECT * FROM entreprises WHERE nom = 'Atelier Démo'`);
  if (r.rowCount !== 1) throw new Error(`entreprise de démonstration : ${r.rowCount} ligne(s), la base n'est pas amorcée`);
  const e = r.rows[0] as Record<string, unknown>;
  // Ce que la photo reprend de l'allure attend « Valider » dans un brouillon
  // (migration 0253) : c'est lui qu'on lit, tant qu'il existe.
  const b = await brouillon("devis");
  if (!b) return e;
  return {
    ...e,
    doc_fond: b.allure?.fond ?? null,
    doc_accent: b.allure?.accent ?? null,
    doc_places: b.places,
    logo_storage_key: b.logos.find((l) => l.id === null)?.cle ?? null,
    fond_storage_key: b.fond?.cle ?? null,
  };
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
  // Chaque page encodée en JPEG sur le téléphone se compte : une photo ne
  // s'encode qu'une fois, ce qui part au serveur est ce qui se montre.
  await page.addInitScript(() => {
    const encoder = HTMLCanvasElement.prototype.toBlob;
    Object.assign(window, { jpegsEncodes: 0 });
    HTMLCanvasElement.prototype.toBlob = function (rendre, type, qualite) {
      if (type === "image/jpeg") Object.assign(window, { jpegsEncodes: (window as unknown as { jpegsEncodes: number }).jpegsEncodes + 1 });
      return encoder.call(this, rendre, type, qualite);
    };
  });
  const jpegsEncodes = () => page.evaluate(() => (window as unknown as { jpegsEncodes: number }).jpegsEncodes);
  page.setDefaultTimeout(180_000);
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 120_000 });

  const image = readFileSync(path.join(RACINE, "public/apple-touch-icon.png"));
  /** Une phrase lue sous les lignes, telle que le modèle la désigne (`phrases`). */
  const phrase = (texte: string) => ({ phrases: [{ texte, cadre: [120, 760, 880, 785], couleur: "#2E7D32", police: null, gras: false, italique: false, centree: true }] });
  const textesDuBrouillon = async (papier: "devis" | "facture" = "devis") => (await brouillon(papier))?.places?.textes ?? [];
  const photographier = async (
    conditions: Record<string, unknown>,
    nom: string,
    couleurs: { fond?: string; accent?: string } = {},
    // Le logo et le fond de page, tels que le modèle les désigne (§746).
    designes: Record<string, unknown> = {},
    photo: Buffer = image,
    papier: "devis" | "facture" = "devis",
    fichier = { name: "devis.png", mimeType: "image/png" }
  ) => {
    reponse = JSON.stringify({
      fond: couleurs.fond ?? "#FFFFFF",
      accent: couleurs.accent ?? "#2F3B2F",
      police: { empattements: false, nom: null },
      conditions: { validite_jours: 30, acompte_pourcent: null, delai_paiement_jours: null, penalites: null, ...conditions },
      ...designes,
    });
    await page.goto(`${BASE}${adresseDe("/reglages/documents/allure", papier)}`, { waitUntil: "networkidle" });
    // Le seul passage hors du doigt : le sélecteur de fichiers du téléphone.
    const avant = appels;
    const choix = page.waitForEvent("filechooser");
    await page.click(`[data-atlas="photo-${papier}"]`);
    await (await choix).setFiles({ ...fichier, buffer: photo });
    const bloc = page.locator('[data-atlas="photo-repris"]');
    await bloc.waitFor({ timeout: 120_000 });
    await bloc.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${sortie}-${nom}.png` });
    return { texte: (await bloc.innerText()).replace(/\s+/g, " ").trim(), appele: appels - avant };
  };

  console.log(`=== Photographier mon devis, au doigt (${BASE}) ===`);
  const avant = await reglages();

  const a = await photographier(
    {
      moyens_paiement: "Virement bancaire IBAN FR76 3000 6000 0112 3456 7890 189 BIC AGRIFRPP",
    },
    "iban-siret",
    {},
    phrase("SARL Jardins du Val, 12 rue des Lilas 78200 Mantes, SIRET 812 345 678 00021")
  );
  console.log("  l'écran :", a.texte);
  verifier(a.appele === 1, "la photo est passée par le modèle", `appels : ${a.appele}`);
  verifier(/une phrase n.est pas reprise \(elle portait les coordonnées d.une entreprise\)/.test(a.texte), "l'écran dit que la phrase n'est pas reprise");
  verifier(!(await textesDuBrouillon()).some((t) => /SIRET/.test(t.valeur)), "la phrase de l'autre n'est pas sur sa page");
  const apresA = await reglages();
  verifier(apresA.moyens_paiement === "virement", "seul le virement se range dans ses moyens de paiement", JSON.stringify(apresA.moyens_paiement));
  verifier(apresA.texte_pied_documents === avant.texte_pied_documents, "son bas de page reste le sien", JSON.stringify(apresA.texte_pied_documents));
  // Les chiffres propres au compte de l'autre : « FR76 » seul est le début de
  // tout IBAN français, celui de la démonstration compris.
  verifier(!/0112 3456|AGRIFRPP|812 345/.test(JSON.stringify(apresA)), "ni l'IBAN ni le SIRET de l'autre dans sa ligne d'entreprise");

  const b = await photographier({}, "293b", {}, phrase("TVA non applicable, art. 293 B du CGI"));
  console.log("  l'écran :", b.texte);
  verifier(/la mention de TVA n.est pas reprise/.test(b.texte), "l'écran dit que la mention de TVA n'est pas reprise");
  verifier((await reglages()).texte_pied_documents === avant.texte_pied_documents, "son bas de page reste le sien après la 293 B");

  const c = await photographier({ moyens_paiement: "Carte bancaire ou virement" }, "hors-choix");
  console.log("  l'écran :", c.texte);
  verifier(/moyens de paiement sont à choisir à la main/.test(c.texte), "l'écran dit que les moyens de paiement sont à choisir");
  verifier((await reglages()).moyens_paiement === "virement", "un moyen hors des trois choix ne touche pas les siens");

  const SA_PHRASE = "Merci de votre confiance";
  const d = await photographier({ moyens_paiement: "Virement ou chèque" }, "propre", {}, phrase(SA_PHRASE));
  console.log("  l'écran :", d.texte);
  verifier(/Repris : .*vos mentions.*votre phrase/.test(d.texte), "des mentions propres et sa phrase sont reprises, et l'écran le dit");
  const apresD = await reglages();
  verifier(apresD.moyens_paiement === "virement, chèque", "les moyens sont dans ses réglages, rangés dans l'un des trois choix", JSON.stringify(apresD.moyens_paiement));
  verifier(apresD.texte_pied_documents === avant.texte_pied_documents, "sa phrase n'est plus recopiée dans son bas de page", JSON.stringify(apresD.texte_pied_documents));
  const posee = (await textesDuBrouillon()).find((t) => t.valeur === SA_PHRASE);
  verifier(!!posee && posee.visible && posee.t > HAUTEUR_PAGE / 2, "sa phrase est posée sous les lignes, allumée", JSON.stringify(posee));

  // Sa demande du 26 décembre 2026 : *« Avec la possibilité de la supprimer ou
  // non »*. Sur « Placer mon logo », sa ligne et son interrupteur.
  await page.goto(`${BASE}/reglages/documents/allure/placer`, { waitUntil: "networkidle" });
  const lignes = page.locator('[data-atlas^="placer-texte-choisir"]');
  await lignes.first().waitFor({ timeout: 120_000 });
  const reperes = await lignes.evaluateAll((ns) => ns.map((n) => [n.getAttribute("data-atlas") ?? "", (n as HTMLElement).innerText.trim()]));
  const saLigne = reperes.find(([, mots]) => mots === SA_PHRASE)?.[0];
  verifier(!!saLigne, "« Placer mon logo » montre sa phrase en une ligne", JSON.stringify(reperes));
  if (saLigne) {
    await page.click(`[data-atlas="${saLigne.replace("placer-texte-choisir", "bascule-placer-texte")}"]`);
    let eteinte = false;
    for (let i = 0; i < 50 && !eteinte; i++) {
      eteinte = (await textesDuBrouillon()).find((t) => t.valeur === SA_PHRASE)?.visible === false;
      if (!eteinte) await attendre(200);
    }
    verifier(eteinte, "son interrupteur la retire, et la base garde ses mots");
    await page.screenshot({ path: `${sortie}-phrase-retiree.png` });
  }

  // Le papier blanc teinté par la lumière, et un doré trop pâle pour écrire
  // « CLIENT » (17 décembre 2026, `docs/essais-photo-reprend-le-logo.md` §5).
  const e = await photographier({}, "accent-pale", { fond: "#F2ECE0", accent: "#F2DC9A" });
  console.log("  l'écran :", e.texte);
  verifier(/couleur d.accent est ajustée pour rester lisible/.test(e.texte), "l'écran dit que l'accent est ajusté");
  const apresE = await reglages();
  // Le fond qui s'imprime, pas la colonne : vide, elle vaut le fond par défaut
  // (`normaliserAllure`), et un accent changé l'y écrit en toutes lettres.
  const fondImprime = (v: unknown) => (typeof v === "string" ? v : ALLURE_PAR_DEFAUT.fond);
  const sonFond = fondImprime(apresE.doc_fond);
  verifier(sonFond === fondImprime(avant.doc_fond), "le papier de la photo ne repeint pas son fond", `${fondImprime(avant.doc_fond)} puis ${sonFond}`);
  const accentE = typeof apresE.doc_accent === "string" ? apresE.doc_accent : "";
  verifier(
    accentE !== "" && accentE !== "#f2dc9a" && contraste(accentE, sonFond) >= CONTRASTE_ACCENT_MINIMAL,
    "l'accent écrit se lit sur son fond",
    `${accentE} sur ${sonFond} : ${accentE ? contraste(accentE, sonFond).toFixed(2) : "rien"}`
  );

  // « PRENDRE CE LOGO » ET « GARDER LE MIEN », au doigt (sa planche du 16
  // décembre 2026, §746) : une page dont le logo est un vrai dessin en haut à
  // gauche. Le téléphone le découpe autour du cadre désigné, le montre, et
  // rien ne remplace le sien sans son geste.
  const atelierDuDessin = await navigateur.newPage({ viewport: { width: 620, height: 877 } });
  await atelierDuDessin.setContent(
    `<body style="margin:0;background:#fff;font:16px sans-serif;color:#444">
      <svg style="position:absolute;left:45px;top:38px" width="120" height="96">
        <circle cx="48" cy="48" r="44" fill="#2E6B3A"/><rect x="62" y="20" width="56" height="56" fill="#C8612B"/>
      </svg>
      <div style="position:absolute;left:60px;top:330px;width:500px;line-height:2.2">
        Devis n° 2026-118<br>Taille de la haie, évacuation des déchets verts<br>Total TTC 840,00 €
      </div></body>`
  );
  const devisAuDessin = await atelierDuDessin.screenshot({ type: "png" });
  await atelierDuDessin.close();
  const designes = {
    logo: { etat: "logo", cadre: [70, 43, 270, 155] },
    fond_de_page: { present: true, cadre: [150, 300, 850, 700], meme_dessin_que_logo: true },
  };
  const sesPlaces = (v: unknown) => (v ?? {}) as { tete?: { x: number; t: number; w: number }; fond?: { autre?: boolean } };

  const avantF = await reglages();
  await photographier({}, "logo-propose", {}, designes, devisAuDessin);
  const proposition = page.locator('[data-atlas="photo-logo"]');
  await proposition.waitFor({ timeout: 60_000 });
  await proposition.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${sortie}-logo-propose.png` });
  verifier(await page.locator('[data-atlas="photo-logo-case"] img').isVisible(), "le logo découpé se montre, à côté de « Prendre ce logo »");
  const vues = await imagesRognees(page);
  verifier(vues.mesurees >= 1 && vues.rognees.length === 0, "il s'y voit entier", `${vues.mesurees} mesurée(s), rognée(s) : ${vues.rognees.join(" ; ")}`);
  verifier((await reglages()).logo_storage_key === avantF.logo_storage_key, "rien ne change tant qu'il n'a pas touché");
  await page.click('[data-atlas="photo-logo-prendre"]');
  await proposition.waitFor({ state: "detached", timeout: 60_000 });
  const f = (await page.locator('[data-atlas="photo-repris"]').innerText()).replace(/\s+/g, " ").trim();
  console.log("  l'écran :", f);
  // « Ce qui s'imprime » le montre aussitôt, sans recharger la page.
  const montre = await page
    .waitForFunction(
      () => {
        const i = document.querySelector<HTMLImageElement>('[data-atlas="allure-apercu-colle"] img');
        return i && i.complete && i.naturalWidth > 0 ? i.getAttribute("src") : null;
      },
      null,
      { timeout: 30_000 }
    )
    .then((h) => h.jsonValue(), () => null);
  await page.locator('[data-atlas="allure-apercu-colle"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${sortie}-logo-pris.png` });
  verifier(/Repris : votre logo, sa place, le fond de page/.test(f), "l'écran dit que le logo, sa place et le fond sont repris");
  const apresF = await reglages();
  const cleF = apresF.logo_storage_key;
  verifier(typeof cleF === "string" && cleF !== avantF.logo_storage_key, "son logo est celui de la photo", `${String(avantF.logo_storage_key)} puis ${String(cleF)}`);
  verifier(typeof cleF === "string" && !!montre?.endsWith(cleF), "l'aperçu montre aussitôt le logo pris", String(montre));
  verifier(apresF.fond_storage_key === null, "le fond porte le logo, pas une autre image");
  const tete = sesPlaces(apresF.doc_places).tete;
  // La place lue sur la page : le dessin commence à 45 px sur 620, en haut.
  verifier(
    !!tete && Math.abs(tete.x / LARGEUR_PAGE - 45 / 620) < 0.03 && tete.t / HAUTEUR_PAGE < 0.08,
    "le logo est posé à la place que la photo montre",
    JSON.stringify(tete)
  );
  verifier(sesPlaces(apresF.doc_places).fond?.autre === false, "le fond de page est le sien, sous le texte");

  await photographier({}, "logo-garde", {}, designes, devisAuDessin);
  await proposition.waitFor({ timeout: 60_000 });
  await page.click('[data-atlas="photo-logo-garder"]');
  await proposition.waitFor({ state: "detached", timeout: 60_000 });
  const g = (await page.locator('[data-atlas="photo-repris"]').innerText()).replace(/\s+/g, " ").trim();
  console.log("  l'écran :", g);
  verifier(/Votre logo reste\./.test(g), "« Garder le mien » le dit");
  verifier((await reglages()).logo_storage_key === cleF, "et son logo reste le sien");

  // UNE PAGE SANS FOND (sa planche validée le 27 décembre 2026, et sa réponse
  // « 2 oui ») : la reprise éteint le sien, qui garde sa place pour revenir,
  // même s'il garde son logo.
  const fondAvant = (sesPlaces(apresF.doc_places) as { fond?: Record<string, unknown> }).fond;
  verifier(fondAvant?.visible === true, "avant, son fond est allumé", JSON.stringify(fondAvant));
  await photographier({}, "page-sans-fond", {}, { ...designes, fond_de_page: { present: false, cadre: null, meme_dessin_que_logo: null } }, devisAuDessin);
  await proposition.waitFor({ timeout: 60_000 });
  const sf = (await page.locator('[data-atlas="photo-repris"]').innerText()).replace(/\s+/g, " ").trim();
  console.log("  l'écran :", sf);
  verifier(/la page sans fond/.test(sf), "l'écran dit que la page est reprise sans fond");
  await page.click('[data-atlas="photo-logo-garder"]');
  await proposition.waitFor({ state: "detached", timeout: 60_000 });
  const apresSf = await reglages();
  const fondApres = (sesPlaces(apresSf.doc_places) as { fond?: Record<string, unknown> }).fond;
  verifier(
    fondApres?.visible === false && JSON.stringify({ ...fondApres, visible: true }) === JSON.stringify(fondAvant),
    "son logo gardé, son fond est éteint, à sa place, prêt à revenir",
    JSON.stringify(fondApres)
  );
  verifier(apresSf.logo_storage_key === cleF, "et son logo reste le sien");

  // LA PHOTO DE SA FACTURE (sa réponse du 22 décembre 2026) : elle ne règle que
  // la facture, et les mentions du devis restent les siennes.
  const avantH = await reglages();
  const h = await photographier({ moyens_paiement: "Chèque" }, "facture", { accent: "#6E2433" }, phrase("Un autre mot"), image, "facture");
  console.log("  l'écran :", h.texte);
  verifier(!/mentions/.test(h.texte), "la photo de la facture n'annonce aucune mention");
  verifier((await brouillon("facture"))?.allure?.accent === "#6e2433", "la facture attend « Valider » avec l'accent de sa photo");
  const apresH = await reglages();
  for (const colonne of ["moyens_paiement", "texte_pied_documents", "doc_accent", "logo_storage_key"]) {
    verifier(apresH[colonne] === avantH[colonne], `le devis garde : ${colonne}`, JSON.stringify(apresH[colonne]));
  }
  verifier((await textesDuBrouillon("facture")).some((t) => t.valeur === "Un autre mot"), "la phrase de la facture se pose sur la facture");
  verifier(!(await textesDuBrouillon("devis")).some((t) => t.valeur === "Un autre mot"), "et pas sur le devis");

  // SA PAGE, CE QUI A ÉTÉ LU ENCADRÉ (l'étape « Lu » de sa planche du
  // 27 décembre 2026) : un devis en cases, son logo, sa phrase sous les totaux.
  const atelierDesCases = await navigateur.newPage({ viewport: { width: 620, height: 877 } });
  const boite = (g: number, h: number, d: number, b: number, texte = "") =>
    `<div style="position:absolute;left:${g * 0.62}px;top:${h * 0.877}px;width:${(d - g) * 0.62}px;height:${(b - h) * 0.877}px;border:1px solid #333">${texte}</div>`;
  await atelierDesCases.setContent(
    `<body style="margin:0;background:#fff;font:12px sans-serif;color:#333">
      <svg style="position:absolute;left:${600 * 0.62}px;top:${20 * 0.877}px" width="190" height="110"><circle cx="55" cy="55" r="50" fill="#2E6B3A"/></svg>
      ${boite(60, 200, 550, 260, "N° devis, Date")}${boite(60, 340, 940, 620, "Réf, Désignation, Qté, Montant H")}${boite(560, 660, 940, 740, "Total HT, NET A PAYER")}
      <div style="position:absolute;left:${120 * 0.62}px;top:${760 * 0.877}px;width:${760 * 0.62}px;text-align:center;color:#2E7D32">Merci de votre confiance</div></body>`
  );
  const devisEnCases = await atelierDesCases.screenshot({ type: "png" });
  await atelierDesCases.close();
  const luEnCases = {
    logo: { etat: "logo", cadre: [600, 20, 910, 145] },
    ...phrase("Merci de votre confiance"),
    tableau: {
      cases: [{ titre: "N° devis", largeur: 250 }, { titre: "Date", largeur: 240 }],
      lignes: [{ titre: "Réf", largeur: 100 }, { titre: "Désignation", largeur: 500 }, { titre: "Qté", largeur: 80 }, { titre: "Montant H", largeur: 200 }],
      totaux: [{ titre: "Total HT", largeur: 190 }, { titre: "NET A PAYER", largeur: 190 }],
      cadres: { cases: [60, 200, 550, 260], lignes: [60, 340, 940, 620], tva: null, totaux: [560, 660, 940, 740] },
    },
  };
  const cadresDeLEcran = async () => {
    const figure = page.locator('[data-atlas="sa-page-lue"]');
    if (!(await figure.count())) return null;
    await figure.scrollIntoViewIfNeeded();
    return figure.evaluate((f) => {
      const r = f.getBoundingClientRect();
      const img = f.querySelector("img");
      return {
        chargee: !!img && img.complete && img.naturalWidth > 0,
        cadres: [...f.querySelectorAll<HTMLElement>('[data-atlas="sa-page-lue-cadre"]')].map((c, i, tous) => {
          const k = c.getBoundingClientRect();
          const nom = c.querySelector("b")!.getBoundingClientRect();
          return {
            nom: c.dataset.nom,
            // En millièmes de la page montrée, sans la marge de 5 points autour.
            cadre: [(k.left - r.left) / r.width + 5 / 595, (k.top - r.top) / r.height + 5 / 842, (k.right - r.left) / r.width - 5 / 595, (k.bottom - r.top) / r.height - 5 / 842].map((v) => Math.round(v * 1000)),
            cote: c.dataset.cote,
            surLaPhoto: nom.left >= r.left - 1 && nom.right <= r.right + 1 && nom.top >= r.top - 1 && nom.bottom <= r.bottom + 1,
            // Écrit en ligne : une fonction nommée ici arrive au navigateur sans son aide `__name`.
            surUnAutre: tous.some((o, j) => {
              const b = o.getBoundingClientRect();
              return j !== i && nom.left < b.right && b.left < nom.right && nom.top < b.bottom && b.top < nom.bottom;
            }),
            surUnNom: tous.some((o, j) => {
              const b = o.querySelector("b")!.getBoundingClientRect();
              return j !== i && nom.left < b.right && b.left < nom.right && nom.top < b.bottom && b.top < nom.bottom;
            }),
          };
        }),
      };
    });
  };
  const i = await photographier({}, "lu-en-cases", {}, luEnCases, devisEnCases);
  console.log("  l'écran :", i.texte);
  const vu = await cadresDeLEcran();
  await page.screenshot({ path: `${sortie}-lu-en-cases.png` });
  // L'écran entier : où le choix de la forme tombe sous sa page lue.
  await page.screenshot({ path: `${sortie}-lu-en-cases-entier.png`, fullPage: true });
  verifier(!!vu?.chargee, "sa page se montre sous « Repris »");
  verifier(
    JSON.stringify(vu?.cadres.map((c) => c.nom)) === JSON.stringify(["Logo", "Phrase", "2 cases", "4 colonnes", "2 totaux"]),
    "chaque partie lue porte son nom, comptée sur son devis",
    JSON.stringify(vu?.cadres.map((c) => c.nom))
  );
  const attendus = [luEnCases.logo.cadre, [120, 760, 880, 785], ...Object.values(luEnCases.tableau.cadres).filter((c) => c !== null)];
  verifier(
    !!vu && vu.cadres.every((c, k) => c.cadre.every((v, n) => Math.abs(v - attendus[k]![n]!) <= 3)),
    "chaque cadre est là où la lecture l'a vu",
    JSON.stringify(vu?.cadres.map((c) => c.cadre))
  );
  verifier(!!vu && vu.cadres.every((c) => c.surLaPhoto), "aucun nom ne sort de sa photo", JSON.stringify(vu?.cadres.map((c) => [c.nom, c.cote])));
  verifier(!!vu && vu.cadres.every((c) => !c.surUnAutre), "aucun nom ne tombe sur un autre cadre", JSON.stringify(vu?.cadres.filter((c) => c.surUnAutre).map((c) => c.nom)));
  verifier(!!vu && vu.cadres.every((c) => !c.surUnNom), "aucun nom ne tombe sur un autre nom", JSON.stringify(vu?.cadres.filter((c) => c.surUnNom).map((c) => c.nom)));
  verifier(/votre tableau/.test(i.texte) && !/votre tableau \(/.test(i.texte), "« Repris » dit « votre tableau », sans recompter ce que les cadres montrent");
  verifier((await jpegsEncodes()) === 1, "sa photo s'encode une fois : la page qui se montre est celle qui est partie", String(await jpegsEncodes()));

  // Le même devis en PDF, comme un scan : il part tel quel, et sa page peinte
  // sur le téléphone porte les cadres au même endroit.
  const pdf = await PDFDocument.create();
  const feuille = pdf.addPage([LARGEUR_PAGE, HAUTEUR_PAGE]);
  feuille.drawImage(await pdf.embedPng(devisEnCases), { x: 0, y: 0, width: LARGEUR_PAGE, height: HAUTEUR_PAGE });
  const devisEnPdf = Buffer.from(await pdf.save());
  await photographier({}, "lu-en-cases-pdf", {}, luEnCases, devisEnPdf, "devis", { name: "devis.pdf", mimeType: "application/pdf" });
  const vuP = await cadresDeLEcran();
  verifier(!!vuP?.chargee, "la page de son PDF se montre sous « Repris »");
  verifier(
    !!vuP && vuP.cadres.length === attendus.length && vuP.cadres.every((c, k) => c.cadre.every((v, n) => Math.abs(v - attendus[k]![n]!) <= 3)),
    "sur son PDF, chaque cadre est là où la lecture l'a vu",
    JSON.stringify(vuP?.cadres.map((c) => c.cadre))
  );
  verifier((await jpegsEncodes()) === 1, "son PDF part tel quel : seule la page montrée s'encode", String(await jpegsEncodes()));

  // Sa facture, la même page : son tableau ne se reprend pas, il ne s'encadre pas.
  await photographier({}, "lu-facture", {}, luEnCases, devisEnCases, "facture");
  const vuF = await cadresDeLEcran();
  verifier(JSON.stringify(vuF?.cadres.map((c) => c.nom)) === JSON.stringify(["Logo", "Phrase"]), "sur sa facture, ni cases ni colonnes encadrées", JSON.stringify(vuF?.cadres.map((c) => c.nom)));

  // Une seconde photo SUR LA MÊME PAGE, où rien ne s'encadre : les cadres de la
  // première partent. `photographier` recharge la page, qui oublierait tout seule.
  reponse = JSON.stringify({
    fond: "#FFFFFF",
    accent: "#2F3B2F",
    police: { empattements: false, nom: null },
    conditions: { validite_jours: 30, acompte_pourcent: null, delai_paiement_jours: null, penalites: null },
  });
  verifier((await cadresDeLEcran()) !== null, "avant la seconde photo, la première est encadrée");
  const avantJ = appels;
  const choixJ = page.waitForEvent("filechooser");
  await page.click('[data-atlas="photo-facture"]');
  await (await choixJ).setFiles({ name: "devis.png", mimeType: "image/png", buffer: devisEnCases });
  for (let k = 0; k < 600 && appels === avantJ; k++) await attendre(200);
  await page.waitForFunction(() => !!document.querySelector('[data-atlas="photo-repris"]') && !document.body.innerText.includes("Lecture…"), null, {
    timeout: 120_000,
  });
  verifier(appels === avantJ + 1 && (await cadresDeLEcran()) === null, "les cadres d'une photo précédente ne restent pas");

  await navigateur.close();
} catch (e) {
  echecs++;
  console.log("  ✗ le geste n'a pas pu se jouer :", (e as Error).message);
  console.log(journal.slice(-3000));
} finally {
  serveur.kill("SIGTERM");
  faux.close();
  await pool.end();
}
console.log(echecs === 0 ? "\n✅ 0 échec" : `\n❌ ${echecs} échec(s)`);
process.exit(echecs === 0 ? 0 : 1);
