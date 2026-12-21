import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { ecrireArchiveZip } from "../src/lib/archive-zip";
import { fichierDemandeALaVisionneuse } from "../src/lib/visionneuse-pdf";
import { ANNULER_PENDANT_MS } from "../src/lib/delai-annuler";
import { CIVILITES } from "../src/lib/civilite";
import { pool } from "../src/server/db/client";
import { enregistrerObjet } from "../src/server/storage";
import { photoCoucheeDuPdf } from "../src/server/import/lire-piece";
import { photoDeTelephone, pieceDAvant } from "./_piece-couchee";

// IMPORTER DEVIS ET FACTURES, par SON geste — 22 octobre 2026.
//
// La règle est éprouvée à part, sous la RLS vraie (`test-pieces-importees-db.ts`)
// et sans base (`test-import-pieces.ts`). Ce qui ne s'y voit pas, et que cette
// suite tient :
//
//   1. **la porte existe** sur l'écran Clients, et mène à l'import ;
//   2. **un zip choisi part, se lit et arrive « Par client »**, le même écran
//      qu'un tableau (sa demande du 31 octobre 2026) : le zip s'ouvre dans le
//      navigateur, les pièces partent une à une, la lecture tourne après la
//      réponse (`after`), et l'écran la suit ;
//   3. **ce qui n'est pas un document se nomme** et ne part pas ;
//   4. **ranger crée la fiche**, et la pièce s'y ouvre DANS la visionneuse :
//      une adresse qui ne finit pas par `/pdf` y serait refusée, et « Ouvrir »
//      ne peindrait rien (`visionneuse-pdf.ts`) ;
//   5. **« Annuler » défait le rangement**, la fiche créée s'en va, et l'import
//      reprend « Par client » pour ranger à nouveau ;
//   6. **« N documents rangés » part seul après six secondes**, sans recharger
//      (sa capture du 3 novembre 2026 : le bandeau ne partait jamais), et ce
//      qu'un rangement a laissé (un nom illisible) reprend sa place dans la
//      bande, puis à l'import ; « Annuler » n'y défait que ce second rangement ;
//   7. **supprimer ce client** pose la question de la sauvegarde, puis
//      emporte ses pièces importées ;
//   8. **ce qui a été lu se corrige avant de ranger** (21 décembre 2026) : une
//      croix retire une pièce, le crayon change nom, adresse et numéro, et une
//      facture seule sur sa fiche peut l'emporter (« Supprimer aussi ») ;
//   9. **un tableau CSV** (28 octobre 2026) se lit par client, attend sa
//      réponse sur deux adresses, range ses pièces sans PDF, et s'annule en
//      entier (`test-import-tableau.ts` et `test-import-tableau-db.ts` tiennent
//      la règle).
//
// **« Annuler » se touche dans ses six secondes** (`ANNULER_PENDANT_MS`) : la
// suite l'appuie dès le bandeau paru, et regarde la fiche APRÈS, jamais avant.

const BASE = ADRESSE;
// Des lettres seules : le lecteur arrête un nom au premier chiffre (un
// téléphone collé au nom), et « M. Importé4y2 » se lirait « M. Importé ».
const marque = Date.now().toString(26).replace(/[0-9]/g, (c) => "klmnopqrst"[Number(c)]);
// Écrit « M. » sur le PDF, rangé « Mr. » : l'écriture de l'appli (migration
// 0037), que l'écran montre et que la fiche porte.
const ECRIT = `M. Importé${marque}`;
const NOM = `${CIVILITES.mr} Importé${marque}`;

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function pdfAvecTexte(lignes: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const police = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([595, 842]);
  lignes.forEach((l, i) => page.drawText(l, { x: 50, y: 780 - i * 20, size: 12, font: police }));
  return doc.save();
}

async function leZip(): Promise<Buffer> {
  // La marque rend chaque pièce neuve : une empreinte déjà connue serait
  // écartée comme doublon, et la suite ne mesurerait rien la seconde fois.
  const facture = await pdfAvecTexte(["Jardins Eden", `FACTURE n° FI-${marque}`, "Date 12/03/2025", `Client : ${ECRIT}`, "8 rue du Port 44120 Vertou", "Total TTC 480,00"]);
  const devis = await pdfAvecTexte(["Jardins Eden", `DEVIS n° DI-${marque}`, "03/04/2025", `Pour ${ECRIT}`, "8 rue du Port 44120 Vertou", "Total TTC 1 250,00"]);
  // Un client sans civilité, que le texte ne sait pas nommer (les trois devis
  // de son import du 3 novembre 2026) : il reste à ranger quand les autres se
  // rangent.
  const sansNom = await pdfAvecTexte(["Jardins Eden", `FACTURE n° FS-${marque}`, "09/10/2024", "SARL Les Tilleuls", "Total TTC 310,00"]);
  const morceaux: Uint8Array[] = [];
  for await (const m of ecrireArchiveZip(
    [
      { nom: "2025/facture.pdf", contenu: facture },
      { nom: "2025/devis.pdf", contenu: devis },
      { nom: "2025/sans-nom.pdf", contenu: sansNom },
      { nom: "2025/notes.txt", contenu: new TextEncoder().encode("rien") },
    ],
    new Date()
  )) {
    morceaux.push(m);
  }
  return Buffer.concat(morceaux);
}

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 900 } });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

  await cas("la porte « Importer devis / facture » mène à l'import", async () => {
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    const porte = page.locator('[data-atlas="porte-import"]');
    await porte.waitFor({ state: "visible", timeout: 20_000 });
    assert.match((await porte.textContent()) ?? "", /Importer devis \/ facture/);
    await porte.click();
    await page.waitForURL(/\/clients\/importer/, { timeout: 20_000 });
  });

  await cas("un zip choisi se lit et arrive par client, comme un tableau, et ce qui n'est pas un document se nomme", async () => {
    await page.setInputFiles('[data-atlas="choisir-pieces"]', {
      name: "ancien-logiciel.zip",
      mimeType: "application/zip",
      buffer: await leZip(),
    });
    const ecran = page.locator('[data-atlas="import-tableau"]');
    await ecran.waitFor({ state: "visible", timeout: 120_000 });
    const texte = ((await ecran.textContent()) ?? "").replace(/\s+/g, " ");
    assert.match(texte, /3 documents lus/, `le compte des PDF lus manque : ${texte.slice(0, 300)}`);
    assert.match(texte, /notes\.txt/, `le fichier écarté n'est pas nommé : ${texte.slice(0, 300)}`);
    const client = page.locator('[data-atlas="client-lu"]', { hasText: NOM });
    assert.match((await client.innerText()).replace(/\s+/g, " "), /8 rue du Port, 44120 Vertou/, "l'adresse lue sur le PDF n'est pas montrée");
    assert.equal(await client.locator('[data-atlas="piece-lue"]').count(), 2, "les deux PDF ne sont pas sous leur client");
    assert.equal(await page.locator('[data-atlas="nom-ligne"]').count(), 1, "la pièce sans nom n'attend pas le sien");
    assert.equal((await page.locator('[data-atlas="ranger-tableau"]').textContent())?.trim(), "Ranger 2 documents");
  });

  await cas("« Annuler », dans ses six secondes, défait le rangement, et la fiche créée s'en va", async () => {
    await page.click('[data-atlas="ranger-tableau"]');
    await page.waitForURL(`${BASE}/clients`, { timeout: 60_000 });
    const bandeau = page.locator('[data-atlas="bandeau-rangement"]');
    await bandeau.waitFor({ state: "visible", timeout: 20_000 });
    assert.match(await bandeau.innerText(), /2 documents rangés/);
    await bandeau.getByRole("button", { name: "Annuler" }).click();
    await bandeau.waitFor({ state: "hidden", timeout: 20_000 });
    // Tout est revenu à ranger : la bande le dit aussitôt, sans recharger.
    await page.locator('[data-atlas="bande-import"]', { hasText: "3 documents lus" }).waitFor({ state: "visible", timeout: 20_000 });
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    assert.equal(await page.getByText(NOM, { exact: true }).count(), 0, "la fiche créée par le rangement est restée");
  });

  await cas("après « Annuler », l'import reprend « Par client », et se range à nouveau", async () => {
    // Annuler revient AVANT le rangement, pas avant l'envoi : les pièces sont
    // là, lues. Les laisser sans chemin de retour les rendrait invisibles, et
    // bloquerait l'envoi suivant, qui reprend le dernier envoi non rangé.
    await page.goto(`${BASE}/clients/importer`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="import-tableau"]').waitFor({ state: "visible", timeout: 60_000 });
    await page.click('[data-atlas="ranger-tableau"]');
    await page.waitForURL(`${BASE}/clients`, { timeout: 60_000 });
    await page.locator('[data-atlas="bandeau-rangement"]').waitFor({ state: "visible", timeout: 20_000 });
    assert.equal(await page.getByText(NOM, { exact: true }).count(), 1, "la fiche n'est pas revenue");
  });

  await cas("« 2 documents rangés » part seul après six secondes, et la pièce sans nom reprend sa place", async () => {
    // Sa capture du 3 novembre 2026 : « 48 documents rangés, Annuler » ne
    // partait jamais. Aucun rechargement ici : c'est la bande qui doit bouger.
    const bandeau = page.locator('[data-atlas="bandeau-rangement"]');
    await bandeau.waitFor({ state: "hidden", timeout: ANNULER_PENDANT_MS + 9_000 });
    const reste = page.locator('[data-atlas="bande-import"]');
    await reste.waitFor({ state: "visible", timeout: 10_000 });
    const texte = (await reste.innerText()).replace(/\s+/g, " ");
    assert.match(texte, /^1 document lu\b/, `la bande ne dit pas ce qui reste : ${texte}`);
    assert.match(texte, /1 à vérifier/, `la pièce sans nom n'est pas « à vérifier » : ${texte}`);
    assert.equal(await reste.getAttribute("href"), "/clients/importer");
  });

  await cas("ce qui reste se range à l'import, et « Annuler » ne défait que ce second rangement", async () => {
    await page.click('[data-atlas="bande-import"]');
    await page.waitForURL(/\/clients\/importer/, { timeout: 20_000 });
    const ecran = page.locator('[data-atlas="import-tableau"]');
    await ecran.waitFor({ state: "visible", timeout: 60_000 });
    // `innerText` et non `textContent` : celui-ci colle « lu » au mot suivant.
    assert.match((await ecran.innerText()).replace(/\s+/g, " "), /\b1 document lu\b/, "l'import ne reprend pas la seule pièce restée");
    // Le nom d'un client déjà là : la pièce va sur sa fiche, et c'est cette
    // fiche, née du PREMIER rangement, qu'un « Annuler » trop large viderait.
    await page.locator('[data-atlas="nom-ligne"]').fill(NOM);
    assert.equal((await page.locator('[data-atlas="ranger-tableau"]').textContent())?.trim(), "Ranger 1 document");
    await page.click('[data-atlas="ranger-tableau"]');
    await page.waitForURL(`${BASE}/clients`, { timeout: 60_000 });
    const bandeau = page.locator('[data-atlas="bandeau-rangement"]');
    await bandeau.waitFor({ state: "visible", timeout: 20_000 });
    // Une ligne entière : `\b` ne voit pas de bord après « é ».
    assert.match(await bandeau.innerText(), /^1 document rangé$/m);
    await bandeau.getByRole("button", { name: "Annuler" }).click();
    await bandeau.waitFor({ state: "hidden", timeout: 20_000 });
    const reste = page.locator('[data-atlas="bande-import"]');
    await reste.waitFor({ state: "visible", timeout: 20_000 });
    assert.match((await reste.innerText()).replace(/\s+/g, " "), /^1 document lu\b/, "« Annuler » a défait le premier rangement avec le second");

    // Rangée à nouveau : tout est rangé, et la bande part pour de bon.
    await page.goto(`${BASE}/clients/importer`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="import-tableau"]').waitFor({ state: "visible", timeout: 60_000 });
    await page.click('[data-atlas="ranger-tableau"]');
    await page.waitForURL(`${BASE}/clients`, { timeout: 60_000 });
    await bandeau.waitFor({ state: "visible", timeout: 20_000 });
    await bandeau.waitFor({ state: "hidden", timeout: ANNULER_PENDANT_MS + 9_000 });
    assert.equal(await page.locator('[data-atlas="bande-import"]').count(), 0, "une bande reste alors que tout est rangé");
  });

  await cas("ranger crée la fiche, et la pièce s'ouvre dans la visionneuse", async () => {
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    await page.getByText(NOM, { exact: true }).first().click();
    await page.locator('[data-atlas="registre"]').first().waitFor({ state: "visible", timeout: 20_000 });

    for (const [registre, genre] of [["Devis", "devis"], ["Factures", "facture"]] as const) {
      await page.locator(`[data-atlas="registre"]:text-is("${registre}")`).click();
      await page.locator('[role="tabpanel"]:not([hidden]) [data-atlas="piece"]').first().click();
      const ouvrir = page.locator('[data-atlas="piece-ouvrir"]');
      await ouvrir.waitFor({ state: "visible", timeout: 20_000 });
      const href = (await ouvrir.getAttribute("href")) ?? "";
      const fichier = fichierDemandeALaVisionneuse(href);
      assert.ok(fichier, `« Ouvrir » ne passe pas par la visionneuse : ${href}`);
      assert.match(fichier, new RegExp(`^/api/pieces-importees/${genre}/[^/]+/pdf$`));
      const r = await page.request.get(`${BASE}${fichier}`);
      assert.equal(r.status(), 200, `le fichier répond ${r.status()}`);
      assert.equal((await r.body()).subarray(0, 5).toString(), "%PDF-");
      await page.getByRole("button", { name: "Annuler" }).click();
      await ouvrir.waitFor({ state: "hidden", timeout: 15_000 });
    }
  });

  await cas("une facture importée par erreur se supprime seule, après sa feuille, et le client reste", async () => {
    // Sa demande du 21 décembre 2026 : *« Si jamais il importe une facture qui
    // n'est pas la facture de son entreprise, il s'est trompé, il peut pas la
    // supprimer »*, puis *« met le même bouton supprimer qui existe déjà dans
    // les clients »*.
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    await page.getByText(NOM, { exact: true }).first().click();
    await page.locator('[data-atlas="registre"]').first().waitFor({ state: "visible", timeout: 20_000 });
    const pieces = page.locator('[role="tabpanel"]:not([hidden]) [data-atlas="piece"]');
    await page.locator(`[data-atlas="registre"]:text-is("Devis")`).click();
    const devis = await pieces.count();
    await page.locator(`[data-atlas="registre"]:text-is("Factures")`).click();
    const factures = await pieces.count();
    assert.ok(factures > 0, "aucune facture importée sur la fiche");
    const titre = (await pieces.first().locator('[data-atlas="piece-titre"]').innerText()).trim();
    await pieces.first().click();
    const supprimer = page.locator('[data-atlas="supprimer-piece"]');
    await supprimer.waitFor({ state: "visible", timeout: 15_000 });
    assert.equal((await supprimer.textContent())?.trim(), "Supprimer cette facture");
    await supprimer.click();

    const confirmer = page.locator('[data-atlas="confirmer-suppression"]');
    await confirmer.waitFor({ state: "visible", timeout: 15_000 });
    assert.equal(await page.locator('[data-atlas="piece-ouvrir"]').count(), 0, "la feuille des gestes reste sous celle qui confirme");
    const feuille = (await confirmer.locator("xpath=..").innerText()).replace(/\s+/g, " ");
    assert.match(feuille, /Suppression définitive.*Facture n° .*ne compte plus dans Mon année/i, `la feuille ne dit pas ce qui part : ${feuille}`);
    assert.equal(await page.locator('[data-atlas="sauvegarde-ailleurs"]').count(), 0, "une pièce seule demande la sauvegarde de documents qu'elle n'a pas");
    assert.equal(await page.locator('[data-atlas="supprimer-aussi-le-client"]').count(), 0, "une fiche qui porte deux pièces propose de partir avec l'une d'elles");
    assert.ok(!(await confirmer.isDisabled()), "« Supprimer » reste fermé");
    await confirmer.click();

    await confirmer.waitFor({ state: "hidden", timeout: 30_000 });
    // La fiche se redessine sans elle, sans recharger (`declarerLEcriture`).
    await page.locator('[role="tabpanel"]:not([hidden]) [data-atlas="piece-titre"]', { hasText: titre }).waitFor({ state: "detached", timeout: 30_000 });
    await page.reload({ waitUntil: "networkidle" });
    await page.locator(`[data-atlas="registre"]:text-is("Factures")`).click();
    assert.equal(await pieces.count(), factures - 1, "la facture supprimée revient au rechargement, ou une autre est partie avec elle");
    await page.locator(`[data-atlas="registre"]:text-is("Devis")`).click();
    assert.equal(await pieces.count(), devis, "un devis du même client est parti avec la facture");
  });

  await cas("supprimer le client demande la sauvegarde, et emporte ses pièces", async () => {
    // Sa décision du 22 octobre 2026 : les pièces importées partent avec le
    // client, *« avec le même message »* : la case « J'ai sauvegardé ces
    // documents ailleurs » doit donc se poser pour un client qui n'a QUE des
    // pièces importées.
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    await page.getByText(NOM, { exact: true }).first().click();
    await page.locator('[data-atlas="registre"]').first().waitFor({ state: "visible", timeout: 20_000 });
    await page.click('[data-atlas="supprimer-client"]');
    const sauvegarde = page.locator('[data-atlas="sauvegarde-ailleurs"]');
    await sauvegarde.waitFor({ state: "visible", timeout: 15_000 });
    assert.ok(await page.locator('[data-atlas="confirmer-suppression"]').isDisabled(), "la suppression passe sans la question de la sauvegarde");
    await sauvegarde.click();
    await page.click('[data-atlas="confirmer-suppression"]');
    await page.waitForURL(`${BASE}/clients`, { timeout: 30_000 });
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    assert.equal(await page.getByText(NOM, { exact: true }).count(), 0, "le client est resté");
  });

  // ── Corriger un import avant de ranger — ses réponses du 21 décembre 2026 ──
  // *« 1 oui, 2 oui, 3 rajouter un bouton cliquable supprimer le client en
  // même temps »*, puis *« il faut pouvoir modifier toutes les infos nom
  // adresse num »* (planche `appli/soignee/corriger-un-import.html`).
  const LU = `${CIVILITES.mr} Malu${marque}`;
  const ETRANGER = `${CIVILITES.mr} Etranger${marque}`;
  const JUSTE = `${CIVILITES.mme} Juste${marque}`;
  // Un client qu'il a déjà, posé par cette suite : un client de l'amorçage
  // peut avoir changé avant elle, dans une batterie.
  const CONNU = `${CIVILITES.mr} Connu${marque}`;
  const TEL_CONNU = "06 41 41 41 41";
  async function leZipACorriger(): Promise<Buffer> {
    const mal = await pdfAvecTexte(["Jardins Eden", `FACTURE n° FC-${marque}`, "Date 14/03/2025", `Client : M. Malu${marque}`, "8 rue du Port 44120 Vertou", "Tél. 07 12 34 56 78", "Total TTC 220,00"]);
    // La facture d'une autre entreprise, glissée dans le même zip.
    const autre = await pdfAvecTexte(["Paysages Voisins", `FACTURE n° FE-${marque}`, "Date 15/03/2025", `Client : M. Etranger${marque}`, "2 rue Basse 44000 Nantes", "Total TTC 990,00"]);
    const morceaux: Uint8Array[] = [];
    for await (const m of ecrireArchiveZip(
      [
        { nom: "mal-lue.pdf", contenu: mal },
        { nom: "pas-a-moi.pdf", contenu: autre },
      ],
      new Date()
    )) {
      morceaux.push(m);
    }
    return Buffer.concat(morceaux);
  }

  await cas("à l'import, la croix retire une pièce, « Remettre » la rend, et le compte suit", async () => {
    await pool.query(
      `INSERT INTO clients (entreprise_id, nom, telephone)
       SELECT m.entreprise_id, $1, $2 FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id
        WHERE u.email = 'demo@atlas.local' LIMIT 1`,
      [CONNU, TEL_CONNU]
    );
    await page.goto(`${BASE}/clients/importer`, { waitUntil: "networkidle" });
    await page.setInputFiles('[data-atlas="choisir-pieces"]', { name: "a-corriger.zip", mimeType: "application/zip", buffer: await leZipACorriger() });
    await page.locator('[data-atlas="import-tableau"]').waitFor({ state: "visible", timeout: 120_000 });
    const ranger = page.locator('[data-atlas="ranger-tableau"]');
    assert.equal((await ranger.textContent())?.trim(), "Ranger 2 documents");
    const etranger = page.locator('[data-atlas="client-lu"]', { hasText: ETRANGER });
    await etranger.locator('[data-atlas="retirer-piece"]').click();
    assert.equal((await ranger.textContent())?.trim(), "Ranger 1 document", "la pièce retirée compte encore");
    assert.equal(await etranger.locator("[data-retiree]").count(), 1, "la pièce retirée n'est pas barrée à sa place");
    await etranger.locator('[data-atlas="remettre-piece"]').click();
    assert.equal((await ranger.textContent())?.trim(), "Ranger 2 documents", "« Remettre » ne rend pas la pièce");
    await etranger.locator('[data-atlas="retirer-piece"]').click();
    assert.equal((await ranger.textContent())?.trim(), "Ranger 1 document");
  });

  await cas("le crayon change le nom, l'adresse et le numéro lus, et la fiche naît corrigée ; la pièce retirée part", async () => {
    const lu = page.locator('[data-atlas="client-lu"]', { hasText: LU });
    assert.match((await lu.innerText()).replace(/\s+/g, " "), /8 rue du Port, 44120 Vertou, 07 12 34 56 78/, "l'adresse et le numéro lus ne sont pas montrés");
    await lu.locator('[data-atlas="changer-client"]').click();
    const etat = async () => (await lu.innerText()).replace(/\s+/g, " ");
    // Ses clients se proposent par le début d'un mot ; en toucher un reprend son nom et son numéro.
    await page.locator('[data-atlas="corriger-nom"]').fill(`Connu${marque.slice(0, 4)}`);
    const propose = page.locator('[data-atlas="nom-propose"]', { hasText: CONNU });
    await propose.waitFor({ state: "visible", timeout: 10_000 });
    await propose.click();
    assert.equal(await page.locator('[data-atlas="corriger-nom"]').inputValue(), CONNU);
    assert.equal(await page.locator('[data-atlas="corriger-telephone"]').inputValue(), TEL_CONNU, "la proposition n'a pas repris son numéro");
    assert.match(await etat(), /Déjà client, ses pièces s’ajoutent/, "la carte ne dit pas, pendant la frappe, qu'elle rangera chez lui");
    await page.locator('[data-atlas="corriger-nom"]').fill(`Mme Juste${marque}`);
    assert.match(await etat(), /Nouveau client/, "la carte ne suit pas le nom tapé");
    await page.locator('[data-atlas="corriger-adresse"] input, [data-atlas="corriger-adresse"] textarea').first().fill("3 place du Marché, 44000 Nantes");
    await page.locator('[data-atlas="corriger-telephone"]').fill("06 98 76 54 32");
    await page.keyboard.press("Escape");
    await page.locator('[data-atlas="valider-client"]').click();
    const juste = page.locator('[data-atlas="client-lu"]', { hasText: JUSTE });
    await juste.waitFor({ state: "visible", timeout: 10_000 });
    assert.match((await juste.innerText()).replace(/\s+/g, " "), /3 place du Marché, 44000 Nantes, 06 98 76 54 32/, "l'adresse ou le numéro corrigés ne sont pas montrés");
    assert.equal(await page.locator('[data-atlas="client-lu"]', { hasText: LU }).count(), 0, "le nom lu reste à côté du nom corrigé");

    await page.click('[data-atlas="ranger-tableau"]');
    await page.waitForURL(`${BASE}/clients`, { timeout: 60_000 });
    const bandeau = page.locator('[data-atlas="bandeau-rangement"]');
    await bandeau.waitFor({ state: "visible", timeout: 20_000 });
    assert.match(await bandeau.innerText(), /^1 document rangé$/m);
    const { rows: restes } = await pool.query(`SELECT id FROM pieces_importees WHERE numero = $1`, [`FE-${marque}`]);
    assert.equal(restes.length, 0, "la pièce retirée est restée en base");
    assert.equal(await page.getByText(ETRANGER, { exact: true }).count(), 0, "une fiche est née de la pièce retirée");

    await page.getByText(JUSTE, { exact: true }).first().click();
    await page.locator('[data-atlas="registre"]').first().waitFor({ state: "visible", timeout: 20_000 });
    const { rows: [fiche] } = await pool.query(`SELECT adresse, telephone FROM clients WHERE nom = $1`, [JUSTE]);
    assert.deepEqual(fiche, { adresse: "3 place du Marché, 44000 Nantes", telephone: "06 98 76 54 32" }, "la fiche ne porte pas ce qu'il a corrigé");
  });

  await cas("seule sur sa fiche, la facture l'emporte quand il coche « Supprimer aussi »", async () => {
    await page.locator(`[data-atlas="registre"]:text-is("Factures")`).click();
    await page.locator('[role="tabpanel"]:not([hidden]) [data-atlas="piece"]').first().click();
    await page.locator('[data-atlas="supprimer-piece"]').click();
    const aussi = page.locator('[data-atlas="supprimer-aussi-le-client"]');
    await aussi.waitFor({ state: "visible", timeout: 15_000 });
    assert.equal((await aussi.innerText()).trim(), `Supprimer aussi ${JUSTE}`);
    assert.equal(await aussi.getAttribute("aria-pressed"), "false", "la fiche part par défaut");
    const confirmer = page.locator('[data-atlas="confirmer-suppression"]');
    const feuille = () => confirmer.locator("xpath=..").innerText().then((t) => t.replace(/\s+/g, " "));
    assert.match(await feuille(), /Elle part de sa fiche/);
    await aussi.click();
    assert.match(await feuille(), /Elle part avec sa fiche/, "la phrase ne dit pas que la fiche part");
    const laFiche = new URL(page.url()).pathname;
    const journal = () => page.evaluate(() => sessionStorage.getItem("atlas:journal-de-navigation") ?? "");
    assert.ok((await journal()).includes(laFiche), "la fiche n'est pas au journal : le contrôle qui suit ne prouverait rien");
    await confirmer.click();
    await page.waitForURL(`${BASE}/clients`, { timeout: 30_000 });
    // La flèche de l'écran suivant ne doit pas ramener sur une fiche effacée (`SupprimerCeClient`).
    assert.ok(!(await journal()).includes(laFiche), "la fiche effacée est restée au journal de navigation");
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    assert.equal(await page.getByText(JUSTE, { exact: true }).count(), 0, "la fiche est restée");
    const { rows } = await pool.query(`SELECT id FROM pieces_importees WHERE numero = $1`, [`FC-${marque}`]);
    assert.equal(rows.length, 0, "la pièce est restée en base");
  });

  // Une pièce sans genre se retire comme les autres ; une pièce sans nom a son
  // crayon, pour l'adresse et le numéro (la revue du 21 décembre 2026).
  const ORMES = `Les Ormes${marque}`;
  async function leZipATrier(): Promise<Buffer> {
    const sansNom = await pdfAvecTexte(["Jardins Eden", `FACTURE n° FN-${marque}`, "Date 06/05/2025", "SARL Les Ormes", "Total TTC 150,00"]);
    const sansGenre = await pdfAvecTexte(["Jardins Eden", `Bon n° B-${marque}`, "Date 07/05/2025", `Client : M. Bon${marque}`, "Total TTC 50,00"]);
    const morceaux: Uint8Array[] = [];
    for await (const m of ecrireArchiveZip(
      [
        { nom: "sans-nom.pdf", contenu: sansNom },
        { nom: "sans-genre.pdf", contenu: sansGenre },
      ],
      new Date()
    )) {
      morceaux.push(m);
    }
    return Buffer.concat(morceaux);
  }
  await cas("sans genre, sa croix le retire ; sans nom, son crayon corrige l'adresse et le numéro ; tout retiré, le bouton dit « Retirer »", async () => {
    await page.goto(`${BASE}/clients/importer`, { waitUntil: "networkidle" });
    await page.setInputFiles('[data-atlas="choisir-pieces"]', { name: "a-trier.zip", mimeType: "application/zip", buffer: await leZipATrier() });
    await page.locator('[data-atlas="import-tableau"]').waitFor({ state: "visible", timeout: 120_000 });
    const ranger = page.locator('[data-atlas="ranger-tableau"]');
    const aDire = page.locator('[data-atlas="genres-a-dire"]');
    await aDire.waitFor({ state: "visible", timeout: 10_000 });
    await aDire.locator('[data-atlas="retirer-piece"]').click();
    assert.equal(await aDire.locator('[data-atlas="genre-piece"]').count(), 0, "la pièce retirée demande encore « devis ou facture »");
    const sansNom = page.locator('[data-atlas="sans-nom-lu"]');
    await sansNom.locator('[data-atlas="retirer-piece"]').click();
    assert.equal((await ranger.textContent())?.trim(), "Retirer 2 documents", "tout retiré, le bouton ne dit pas ce qu'il fait");
    assert.ok(await ranger.isEnabled(), "tout retiré, rien ne peut vider l'envoi");
    await sansNom.locator('[data-atlas="remettre-piece"]').click();

    await sansNom.locator('[data-atlas="changer-client"]').click();
    assert.equal(await page.locator('[data-atlas="corriger-nom"]').count(), 0, "le nom illisible se tape sous la pièce, pas au crayon");
    await page.locator('[data-atlas="corriger-adresse"] input, [data-atlas="corriger-adresse"] textarea').first().fill("7 allée des Ormes, 44300 Nantes");
    await page.keyboard.press("Escape");
    await page.locator('[data-atlas="corriger-telephone"]').fill("06 23 23 23 23");
    await page.locator('[data-atlas="valider-client"]').click();
    assert.match((await sansNom.innerText()).replace(/\s+/g, " "), /7 allée des Ormes, 44300 Nantes, 06 23 23 23 23/, "la pièce sans nom ne montre pas ce qu'il a corrigé");
    await page.locator('[data-atlas="nom-ligne"]').fill(ORMES);
    assert.equal((await ranger.textContent())?.trim(), "Ranger 1 document");
    await ranger.click();
    await page.waitForURL(`${BASE}/clients`, { timeout: 60_000 });
    const bandeau = page.locator('[data-atlas="bandeau-rangement"]');
    await bandeau.waitFor({ state: "visible", timeout: 20_000 });
    assert.match(await bandeau.innerText(), /^1 document rangé$/m);
    const { rows: bons } = await pool.query(`SELECT id FROM pieces_importees WHERE nom_lu LIKE $1`, [`%Bon${marque}%`]);
    assert.equal(bons.length, 0, "la pièce sans genre retirée est restée en base");
    const { rows: [fiche] } = await pool.query(`SELECT adresse, telephone FROM clients WHERE nom = $1`, [ORMES]);
    assert.deepEqual(fiche, { adresse: "7 allée des Ormes, 44300 Nantes", telephone: "06 23 23 23 23" }, "la fiche ne porte pas ce qu'il a corrigé");
    await bandeau.waitFor({ state: "hidden", timeout: 30_000 });
  });

  // ── Un tableau CSV — ses demandes du 28 octobre 2026 ────────────────────
  const CLIENT = `Mme Tableau${marque}`;
  const csv = [
    "Type;N°;Objet;Date;Client;Adresse;CP;Ville;Total TTC",
    `Devis;D-${marque}-1;Entretien des espaces verts;20/05/2025;${CLIENT};40 bd Victor Hugo;44200;Nantes;4 180,00`,
    `Facture;F-${marque}-2;Création de massifs;03/09/2025;${CLIENT};12 rue de la Paix;44000;Nantes;960,00`,
    `Facture;F-${marque}-3;Débroussaillage;09/10/2024;;9 rue de la Gare;44230;Saint-Sébastien-sur-Loire;310,00`,
  ].join("\n");

  /** Le tableau choisi, sa réponse sur deux adresses, le nom tapé, puis « Ranger » : le bandeau paraît. */
  async function rangerLeTableau() {
    await page.goto(`${BASE}/clients/importer`, { waitUntil: "networkidle" });
    await page.setInputFiles('[data-atlas="choisir-pieces"]', { name: "devis-factures.csv", mimeType: "text/csv", buffer: Buffer.from(csv, "utf8") });
    await page.locator('[data-atlas="import-tableau"]').waitFor({ state: "visible", timeout: 60_000 });
    const ranger = page.locator('[data-atlas="ranger-tableau"]');
    assert.equal((await ranger.textContent())?.trim(), "Vérifiez 1 adresse");
    assert.ok(await ranger.isDisabled(), "« Ranger » s'ouvre alors qu'une adresse attend sa réponse");
    // La sienne est la première ; l'autre restera sur sa pièce, comme chantier.
    await page.locator('[data-atlas="choix-adresse"]').getByRole("radio").first().click();
    await page.locator('[data-atlas="nom-ligne"]').fill(CLIENT);
    assert.equal((await ranger.textContent())?.trim(), "Ranger 3 documents");
    await ranger.click();
    await page.waitForURL(`${BASE}/clients`, { timeout: 60_000 });
    await page.locator('[data-atlas="bandeau-rangement"]').waitFor({ state: "visible", timeout: 20_000 });
  }

  await cas("un tableau se lit par client, et rien ne se range avant sa réponse sur deux adresses", rangerLeTableau);

  await cas("« Annuler » défait le tableau en entier : la fiche part, rien ne reste à relire", async () => {
    const bandeau = page.locator('[data-atlas="bandeau-rangement"]');
    await bandeau.getByRole("button", { name: "Annuler" }).click();
    await bandeau.waitFor({ state: "hidden", timeout: 20_000 });
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    assert.equal(await page.getByText(CLIENT, { exact: true }).count(), 0, "la fiche créée par le tableau est restée");
    await page.goto(`${BASE}/clients/importer`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="choisir-pieces"]').waitFor({ state: "attached", timeout: 20_000 });
    assert.equal(await page.locator('[data-atlas="import-tableau"]').count(), 0, "un tableau annulé se propose à ranger");
  });

  await cas("la pièce d'un tableau s'ouvre sur ses chiffres et son chantier, sans PDF à télécharger", async () => {
    // Le tableau se range à nouveau, et cette fois reste : la fiche se regarde
    // une fois « Annuler » passé, puis part par sa suppression.
    await rangerLeTableau();
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    await page.getByText(CLIENT, { exact: true }).first().click();
    await page.locator('[data-atlas="registre"]').first().waitFor({ state: "visible", timeout: 20_000 });
    await page.locator('[data-atlas="registre"]:text-is("Factures")').click();
    const piece = page.locator('[role="tabpanel"]:not([hidden]) [data-atlas="piece"]', { hasText: "Création de massifs" });
    assert.match((await piece.innerText()).replace(/\s+/g, " "), /960,00.*Chantier au 12 rue de la Paix/);
    await piece.click();
    const feuille = page.locator('[data-atlas="piece-du-tableau"]');
    await feuille.waitFor({ state: "visible", timeout: 15_000 });
    assert.match((await feuille.innerText()).replace(/\s+/g, " "), /960,00 € TTC.*Pas de PDF/);
    assert.equal(await page.locator('[data-atlas="piece-enregistrer"]').count(), 0, "« Télécharger » propose un PDF qui n'existe pas");
    assert.equal((await feuille.locator('[data-atlas="supprimer-piece"]').textContent())?.trim(), "Supprimer cette facture", "la ligne d'un tableau ne se supprime pas");
    await feuille.getByRole("button", { name: "Fermer" }).click();

    await page.click('[data-atlas="supprimer-client"]');
    await page.locator('[data-atlas="sauvegarde-ailleurs"]').click();
    await page.click('[data-atlas="confirmer-suppression"]');
    await page.waitForURL(`${BASE}/clients`, { timeout: 30_000 });
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    assert.equal(await page.getByText(CLIENT, { exact: true }).count(), 0, "le client du tableau est resté");
  });

  // ── Depuis la fiche d'un client — sa demande du 8 novembre 2026 ────────
  // Planche `appli/client-importer-depuis-sa-fiche.html` : *« j'avais juste un
  // devis à importer pour Bernard : est-ce que je peux, à partir de Bernard,
  // cliquer sur importer un devis ? »*. Le client existe avant l'import, sous
  // un nom que les PDF ne disent PAS : seul le geste de sa fiche peut les
  // ranger chez lui.
  const SUR_LA_FICHE = `${CIVILITES.mr} Fiche${marque}`;
  const AUTRE_NOM = `Durand${marque}`;
  await cas("depuis la fiche d'un client, « Importer devis / facture » range tout chez lui, et revient sur sa fiche", async () => {
    const { rows } = await pool.query(
      `INSERT INTO clients (entreprise_id, nom, telephone)
       SELECT m.entreprise_id, $1, '06 55 44 33 22' FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id
        WHERE u.email = 'demo@atlas.local' LIMIT 1
       RETURNING id`,
      [SUR_LA_FICHE]
    );
    assert.ok(rows[0], "le compte de démonstration est absent : la base n'est pas amorcée");
    const id = (rows[0] as { id: string }).id;
    await page.goto(`${BASE}/clients/${id}`, { waitUntil: "networkidle" });
    const porte = page.locator('[data-atlas="porte-import"]');
    await porte.waitFor({ state: "visible", timeout: 20_000 });
    await porte.click();
    await page.waitForURL(new RegExp(`/clients/importer\\?client=${id}$`), { timeout: 20_000 });
    assert.match(await page.locator("body").innerText(), new RegExp(SUR_LA_FICHE, "i"), "l'import ne dit pas chez qui il range");

    const devis = await pdfAvecTexte(["Jardins Eden", `DEVIS n° DF-${marque}`, "14/03/2025", `Client : Mme ${AUTRE_NOM}`, "12 allée des Tilleuls 44300 Nantes", "Total TTC 1 250,00"]);
    const facture = await pdfAvecTexte(["Jardins Eden", `FACTURE n° FF-${marque}`, "22/04/2025", "SARL Les Tilleuls", "Total TTC 1 250,00"]);
    await page.setInputFiles('[data-atlas="choisir-pieces"]', [
      { name: "devis.pdf", mimeType: "application/pdf", buffer: Buffer.from(devis) },
      { name: "facture.pdf", mimeType: "application/pdf", buffer: Buffer.from(facture) },
    ]);
    await page.locator('[data-atlas="import-tableau"]').waitFor({ state: "visible", timeout: 120_000 });
    const lus = page.locator('[data-atlas="client-lu"]');
    assert.equal(await lus.count(), 1, "les pièces se répartissent sur plusieurs clients");
    const carte = (await lus.innerText()).replace(/\s+/g, " ");
    assert.match(carte, new RegExp(SUR_LA_FICHE), `la carte ne porte pas son nom : ${carte}`);
    assert.match(carte, /Déjà client/, "le client de la fiche n'est pas reconnu");
    const ranger = page.locator('[data-atlas="ranger-tableau"]');
    assert.equal((await ranger.textContent())?.trim(), "Ranger 2 documents");
    await ranger.click();

    await page.waitForURL(`${BASE}/clients/${id}`, { timeout: 60_000 });
    await page.locator('[data-atlas="bandeau-rangement"]').waitFor({ state: "visible", timeout: 20_000 });
    const titres = async () => (await page.locator('[role="tabpanel"]:not([hidden]) [data-atlas="piece-titre"]').allInnerTexts()).join(" | ");
    assert.match(await titres(), new RegExp(`DF-${marque}`), "le devis n'est pas sur sa fiche");
    await page.locator('[data-atlas="registre"]:text-is("Factures")').click();
    assert.match(await titres(), new RegExp(`FF-${marque}`), "la facture n'est pas sur sa fiche");

    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    assert.equal(await page.getByText(AUTRE_NOM).count(), 0, "une fiche est née du nom lu sur le devis");
  });

  await cas("sa fiche se supprime avec les pièces importées depuis elle", async () => {
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    await page.getByText(SUR_LA_FICHE, { exact: true }).first().click();
    await page.click('[data-atlas="supprimer-client"]');
    await page.locator('[data-atlas="sauvegarde-ailleurs"]').click();
    await page.click('[data-atlas="confirmer-suppression"]');
    await page.waitForURL(`${BASE}/clients`, { timeout: 30_000 });
  });

  // ── Les comptes de l'écran, au singulier : la revue des oublis du 19 décembre 2026 ──
  // L'écran d'un tableau écrivait ses comptes au pluriel quel que soit le
  // nombre : « 1 lignes lues » pour un tableau d'une ligne, « Et 1 autres
  // clients, 1 pièces. » pour le client au-delà des trente montrés, « Ces 1
  // pièces sont déjà dans Cause » pour une ligne rangée deux fois.
  const UNE_PIECE = `${CIVILITES.mr} Seul${marque}`;
  const tete = "Type;N°;Objet;Date;Client;Adresse;CP;Ville;Total TTC";
  const nomDuRang = (i: number) => `${CIVILITES.mr} Compte${marque} ${String.fromCharCode(65 + Math.floor(i / 26))}${String.fromCharCode(97 + (i % 26))}`;
  const uneLigne = [tete, `Devis;D-${marque}-U;Tonte;20/05/2025;${UNE_PIECE};1 rue des Lilas;44000;Nantes;100,00`].join("\n");
  const trenteEtUn = [tete, ...Array.from({ length: 31 }, (_, i) => `Devis;D-${marque}-C${i};Tonte;20/05/2025;${nomDuRang(i)};${i + 1} rue des Lilas;44000;Nantes;100,00`)].join("\n");
  async function lireLeTableau(nom: string, contenu: string): Promise<string> {
    await page.goto(`${BASE}/clients/importer`, { waitUntil: "networkidle" });
    await page.setInputFiles('[data-atlas="choisir-pieces"]', { name: nom, mimeType: "text/csv", buffer: Buffer.from(contenu, "utf8") });
    const ecran = page.locator('[data-atlas="import-tableau"]');
    await ecran.waitFor({ state: "visible", timeout: 60_000 });
    return (await ecran.innerText()).replace(/\s+/g, " ");
  }

  await cas("un tableau d'une ligne dit « 1 ligne lue », et le client au-delà des trente montrés « 1 autre client, 1 pièce »", async () => {
    assert.match(await lireLeTableau("une-ligne.csv", uneLigne), /\b1 ligne lue\b/, "un tableau d'une ligne dit « 1 lignes lues »");
    assert.match(await lireLeTableau("trente-et-un.csv", trenteEtUn), /Et 1 autre client, 1 pièce\./, "le client au-delà des trente montrés se dit au pluriel");
    // Caché, le trente et unième n'avait ni croix ni crayon (la revue du 21 décembre 2026).
    const dernier = page.locator('[data-atlas="client-lu"]', { hasText: nomDuRang(30) });
    assert.equal(await dernier.count(), 0, "le trente et unième se montre d'emblée : le contrôle qui suit ne prouverait rien");
    await page.locator('[data-atlas="montrer-les-autres"]').click();
    await dernier.waitFor({ state: "visible", timeout: 10_000 });
    await dernier.locator('[data-atlas="retirer-piece"]').click();
    assert.equal((await page.locator('[data-atlas="ranger-tableau"]').textContent())?.trim(), "Ranger 30 documents", "la croix du trente et unième ne retire rien");
    assert.equal(await page.locator('[data-atlas="montrer-les-autres"]').count(), 0, "la phrase reste alors que tous se montrent");
  });

  // Un tableau corrigé avant de ranger : la route du tableau rejoue ses corrections.
  const DEUX = `${CIVILITES.mme} Deux${marque}`;
  const AILLEURS = `${CIVILITES.mr} Ailleurs${marque}`;
  const aCorriger = [
    tete,
    `Facture;F-${marque}-H;Tonte;20/06/2025;${DEUX};1 rue Haute;44000;Nantes;100,00`,
    `Facture;F-${marque}-M;Taille;21/06/2025;${DEUX};1 rue Hautte;44000;Nantes;200,00`,
    `Devis;D-${marque}-A;Élagage;22/06/2025;${AILLEURS};5 rue Basse;44000;Nantes;300,00`,
  ].join("\n");
  await cas("un tableau : chaque adresse lue se corrige sur ses pièces, la croix retire une ligne, et le rangement le rejoue", async () => {
    await lireLeTableau("a-corriger.csv", aCorriger);
    const ranger = page.locator('[data-atlas="ranger-tableau"]');
    assert.equal((await ranger.textContent())?.trim(), "Vérifiez 1 adresse", "l'adresse mal lue ne fait pas deux adresses");
    const deux = page.locator('[data-atlas="client-lu"]', { hasText: DEUX });
    await deux.locator('[data-atlas="changer-client"]').click();
    const cases = page.locator('[data-atlas="corriger-adresse"] input, [data-atlas="corriger-adresse"] textarea');
    assert.equal(await cases.count(), 2, "deux adresses lues, et pas une case pour chacune");
    const bonne = await cases.nth(0).inputValue();
    await cases.nth(1).fill(bonne);
    await page.keyboard.press("Escape");
    await page.locator('[data-atlas="valider-client"]').click();
    assert.equal((await ranger.textContent())?.trim(), "Ranger 3 documents", "l'adresse corrigée ne rejoint pas l'autre");
    await page.locator('[data-atlas="client-lu"]', { hasText: AILLEURS }).locator('[data-atlas="retirer-piece"]').click();
    assert.equal((await ranger.textContent())?.trim(), "Ranger 2 documents");
    await ranger.click();
    await page.waitForURL(`${BASE}/clients`, { timeout: 60_000 });
    const bandeau = page.locator('[data-atlas="bandeau-rangement"]');
    await bandeau.waitFor({ state: "visible", timeout: 20_000 });
    assert.match(await bandeau.innerText(), /^2 documents rangés$/m);
    const { rows: fiches } = await pool.query(`SELECT nom, adresse FROM clients WHERE nom IN ($1, $2)`, [DEUX, AILLEURS]);
    assert.deepEqual(fiches, [{ nom: DEUX, adresse: bonne }], "la fiche ne porte pas l'adresse corrigée, ou une fiche est née de la ligne retirée");
    const { rows: lignes } = await pool.query(`SELECT numero FROM pieces_importees WHERE numero LIKE $1 ORDER BY numero`, [`%-${marque}-%`]);
    assert.deepEqual(lignes.map((l) => l.numero).filter((n) => /-[HMA]$/.test(n)), [`F-${marque}-H`, `F-${marque}-M`], "la ligne retirée s'est rangée");
    await bandeau.waitFor({ state: "hidden", timeout: 30_000 });
  });

  await cas("une ligne déjà rangée se dit au singulier : « Cette pièce est déjà dans Cause »", async () => {
    await lireLeTableau("une-ligne.csv", uneLigne);
    await page.locator('[data-atlas="ranger-tableau"]').click();
    await page.waitForURL(`${BASE}/clients`, { timeout: 60_000 });
    // Le bandeau part seul : la ligne est alors rangée pour de bon.
    await page.locator('[data-atlas="bandeau-rangement"]').waitFor({ state: "hidden", timeout: 30_000 });
    await lireLeTableau("une-ligne.csv", uneLigne);
    await page.locator('[data-atlas="ranger-tableau"]').click();
    const refus = page.locator('[data-atlas="refus-tableau"]');
    await refus.waitFor({ state: "visible", timeout: 30_000 });
    assert.equal((await refus.textContent())?.trim(), "Cette pièce est déjà dans Cause : rien de nouveau à ranger.");

    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    await page.getByText(UNE_PIECE, { exact: true }).first().click();
    await page.click('[data-atlas="supprimer-client"]');
    await page.locator('[data-atlas="sauvegarde-ailleurs"]').click();
    await page.click('[data-atlas="confirmer-suppression"]');
    await page.waitForURL(`${BASE}/clients`, { timeout: 30_000 });
  });

  // Sa demande du 21 décembre 2026 : *« Code le redressement »*. Une photo
  // importée par l'ancien `photoEnPdf` est restée couchée dans son PDF : la voici
  // telle qu'elle est chez lui, et lui ouvre l'appli.
  await cas("une photo importée couchée par l'ancien dessin se redresse quand il ouvre l'appli, et s'ouvre debout", async () => {
    const { rows: [ent] } = await pool.query(
      `SELECT m.entreprise_id AS id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
    );
    assert.ok(ent, "le compte de démonstration est absent : la base n'est pas amorcée");
    const couchee = Buffer.from(await pieceDAvant((await photoDeTelephone(6)).octets));
    const objet = await enregistrerObjet(`entreprises/${ent.id}/pieces-importees`, couchee, ".pdf", "application/pdf");
    // Rangée, donc chez un client et dans un envoi rangé, comme les siennes.
    const { rows: [piece] } = await pool.query(
      `WITH envoi AS (INSERT INTO envois_pieces (entreprise_id, nom, attendues, range_le) VALUES ($1, 'photos', 1, now()) RETURNING id)
       INSERT INTO pieces_importees (entreprise_id, envoi_id, empreinte, fichier_cle, fichier_nom, statut, genre, client_id)
       SELECT $1, envoi.id, $2, $3, 'IMG_0001.JPG', 'rangee', 'facture', c.id FROM envoi, clients c WHERE c.entreprise_id = $1 LIMIT 1
       RETURNING id, envoi_id`,
      [ent.id, createHash("sha256").update(couchee).update(marque).digest("hex"), objet.storageKey]
    );
    assert.ok(piece, "le compte de démonstration n'a aucun client");
    try {
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      let cle = objet.storageKey;
      for (let essai = 0; essai < 40 && cle === objet.storageKey; essai++) {
        await page.waitForTimeout(500);
        cle = (await pool.query(`SELECT fichier_cle FROM pieces_importees WHERE id = $1`, [piece.id])).rows[0].fichier_cle;
      }
      assert.notEqual(cle, objet.storageKey, "vingt secondes après l'ouverture de l'appli, la pièce est encore couchée");
      const r = await page.request.get(`${BASE}/api/pieces-importees/facture/${piece.id}/pdf`);
      assert.equal(r.status(), 200, `la pièce répond ${r.status()}`);
      const pdf = new Uint8Array(await r.body());
      assert.equal(await photoCoucheeDuPdf(pdf), null, "la pièce servie est encore couchée");
      assert.deepEqual((await PDFDocument.load(pdf)).getPage(0).getSize(), { width: 200, height: 300 }, "la page servie n'a pas la forme de la photo vue");
    } finally {
      await pool.query(`DELETE FROM pieces_importees WHERE id = $1`, [piece.id]);
      await pool.query(`DELETE FROM envois_pieces WHERE id = $1`, [piece.envoi_id]);
    }
  });

  await navigateur.close();
  await pool.end();
  if (echecs > 0) {
    console.log(`\n✗ ${echecs} échec(s)`);
    process.exit(1);
  }
  console.log("\n✅ Un zip choisi se range sur la fiche de son client, et s'annule.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
