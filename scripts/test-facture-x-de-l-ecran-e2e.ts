import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { devices } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { factureNeuve } from "./_facture-neuve-e2e";
import { ADRESSE } from "./_adresse";
import { exigerLesOutils } from "./_outil-requis";
import { SANS_PLATEFORME, controler, joints, outilsDuJuge, regleDe, verifierPdfA } from "./_juger-facture-x";
import { serre, texteDuPdf } from "./_simulation-du-dossier";

/**
 * LA FACTUR-X QUE LE PATRON FAIT PARTIR DE L'ÉCRAN, jugée par les règles
 * officielles.
 *
 * Sa demande du 26 décembre 2026 : *« Je veux des tests réels pour être sûr que
 * ça fonctionne. »* `test-facture-x.ts` juge les factures que la règle écrit,
 * à partir de données posées à la main ; aucune suite ne jugeait le fichier
 * qu'une facture émise depuis l'écran laisse dans Cause. Et aucune ne le
 * pouvait : l'adresse du compte de démonstration n'a pas de code postal, donc
 * toute facture d'entreprise y partait en PDF ordinaire, sans Factur-X.
 *
 * Son chemin, par la porte d'entrée (`CLAUDE.md` §5 quater) :
 *
 *   1. l'adresse du siège reçoit son code postal, dans Réglages, Identité ;
 *   2. un chantier pour une société, son devis envoyé, sa facture créée ;
 *   3. dans Ses coordonnées, « Entreprise » allumée par son nom, puis son
 *      SIRET (`ficheAOuvrir`, `casesDuClient`) ;
 *   4. « Envoyer en PDF » : la facture s'arrête et son PDF descend, celui-là
 *      même que Cause archive (son empreinte en base) ;
 *   5. ce PDF est jugé : il porte une Factur-X ; veraPDF le dit PDF/A-3b ; les
 *      règles EN 16931 ne refusent rien ; les règles françaises ne refusent que,
 *      la pièce partant sans plateforme, `SANS_PLATEFORME` ; le pied imprime la mention d'une entreprise, mot pour
 *      mot ; le XML porte pénalités, 40 € et escompte, chacun sous son code.
 *
 * L'adresse du siège est rendue à la fin, même sur un échec : d'autres suites
 * lisent celle du jeu de démonstration.
 */

const BASE = ADRESSE;
const SIEGE = "10 rue des Artisans, 44000 Nantes";
const MENTION_ENTREPRISE =
  "En cas de retard de paiement, une pénalité au taux de trois fois le taux d'intérêt légal est exigible, " +
  "ainsi qu'une indemnité forfaitaire pour frais de recouvrement de 40 €. Pas d'escompte pour paiement anticipé.";

let reussis = 0;
let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
    reussis++;
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function main() {
  console.log("=== La Factur-X partie de l'écran, jugée par les règles officielles ===\n");
  // Sans Java, la suite se tait ICI, avant d'avoir touché à la base.
  exigerLesOutils("java");
  outilsDuJuge();

  const { rows: demo } = await pool.query<{ id: string; adresse: string | null }>(
    `SELECT e.id, e.adresse FROM entreprises e
       JOIN membres_entreprise m ON m.entreprise_id = e.id
       JOIN users u ON u.id = m.utilisateur_id
      WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  const entreprise = demo[0];
  if (!entreprise) throw new Error("le compte de démonstration n'a pas d'entreprise : la suite ne peut rien éprouver");

  const navigateur = await lancerNavigateur();
  try {
    const contexte = await navigateur.newContext({ ...devices["iPhone 13"], acceptDownloads: true });
    const page = await contexte.newPage();
    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    await cas("l'adresse du siège reçoit son code postal, dans Réglages", async () => {
      await page.goto(`${BASE}/reglages/identite`, { waitUntil: "networkidle" });
      const champ = page.getByLabel("Adresse du siège");
      await champ.fill(SIEGE);
      await champ.press("Tab");
      let lue: string | null = null;
      for (let essai = 0; essai < 40 && lue !== SIEGE; essai++) {
        await page.waitForTimeout(250);
        const { rows } = await pool.query<{ adresse: string | null }>(`SELECT adresse FROM entreprises WHERE id = $1`, [entreprise.id]);
        lue = rows[0]?.adresse ?? null;
      }
      assert.equal(lue, SIEGE, `la base garde « ${lue} »`);
    });

    const chantierId = await factureNeuve(page, `SARL Jardins Témoin ${Date.now()}`, { adresse: "18 avenue de la Gare, 44000 Nantes" });
    const { rows: avant } = await pool.query<{ id: string; numero: string; client_id: string }>(
      `SELECT f.id, f.numero_commercial AS numero, ch.client_id
         FROM factures f JOIN chantiers ch ON ch.id = f.chantier_id
        WHERE f.chantier_id = $1`,
      [chantierId]
    );
    const facture = avant[0];
    if (!facture) throw new Error("aucune facture créée pour ce chantier : la suite ne peut rien éprouver");

    await cas("« Entreprise » allumée par son nom, puis le SIRET du client, dans Ses coordonnées", async () => {
      await page.goto(`${BASE}/clients/${facture.client_id}/coordonnees`, { waitUntil: "networkidle" });
      // « SARL… » sans pastille s'ouvre sur « Entreprise » (sa A du 27 décembre
      // 2026, `ficheAOuvrir`) : l'appuyer l'éteindrait.
      assert.equal(await page.locator('[data-atlas="civilite-entreprise"]').getAttribute("aria-pressed"), "true");
      await page.locator('[data-atlas="siret-client"]').fill("987 654 321 00014");
      await page.getByRole("button", { name: "Enregistrer" }).click();
      // Enregistrer le repose d'où il vient : c'est la fin de l'écriture.
      await page.waitForURL((u) => !u.pathname.endsWith("/coordonnees"), { timeout: 30_000 });
      const { rows } = await pool.query<{ siret: string | null; civilite: string | null }>(
        `SELECT siret, civilite FROM clients WHERE id = $1`,
        [facture.client_id]
      );
      assert.equal(rows[0]?.civilite, "entreprise");
      assert.equal(rows[0]?.siret?.replace(/\s/g, ""), "98765432100014", `la base garde « ${rows[0]?.siret} »`);
    });

    let pdf: Uint8Array | null = null;
    await cas("« Envoyer en PDF » arrête la facture et fait descendre SON PDF", async () => {
      await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
      const pastille = page.locator('[data-atlas="telecharger-facture"]');
      await pastille.waitFor({ timeout: 60_000 });
      const descente = page.waitForEvent("download", { timeout: 90_000 });
      await pastille.click();
      const fichier = await descente;
      assert.equal(fichier.suggestedFilename(), `${facture.numero}.pdf`);
      pdf = new Uint8Array(readFileSync(await fichier.path()));
      const { rows } = await pool.query<{ statut: string; empreinte: string | null }>(
        `SELECT statut, pdf_checksum AS empreinte FROM factures WHERE id = $1`,
        [facture.id]
      );
      assert.equal(rows[0]?.statut, "emise", "le PDF est sorti, la facture n'est pas arrêtée");
      // Celui que Cause archive à l'émission, octet pour octet : c'est lui que
      // son lien sert et que la plateforme recevra.
      assert.equal(createHash("sha256").update(pdf).digest("hex"), rows[0]?.empreinte, "le PDF descendu n'est pas la pièce archivée");
    });
    if (!pdf) throw new Error("aucun PDF descendu : rien à juger");
    const octets: Uint8Array = pdf;

    let xml = "";
    await cas("le PDF descendu porte une Factur-X, en fichier joint « Alternative »", async () => {
      const lus = await joints(octets);
      const fx = lus.get("factur-x.xml");
      assert.ok(fx, `fichiers joints : ${[...lus.keys()].join(", ") || "aucun"} : la facture est partie en PDF ordinaire`);
      assert.equal(fx.relation, "/Alternative");
      xml = fx.texte;
      assert.match(xml, new RegExp(`<ram:ID>${facture.numero}</ram:ID>`), "le XML ne porte pas le numéro de la facture");
      // Le SIRET tapé à l'écran, réduit au SIREN, en identifiant légal de l'acheteur (BT-47).
      const acheteur = xml.match(/<ram:BuyerTradeParty>[\s\S]*?<\/ram:BuyerTradeParty>/)?.[0] ?? "";
      assert.ok(acheteur.includes('<ram:ID schemeID="0002">987654321</ram:ID>'), `l'acheteur du XML ne porte pas le SIREN tapé : ${acheteur}`);
    });

    await cas("veraPDF le dit PDF/A-3b", async () => {
      const { verdicts, erreurs } = verifierPdfA({ "piece.pdf": octets });
      assert.equal(verdicts.get("piece.pdf"), "PASS", `veraPDF : ${verdicts.get("piece.pdf") ?? "pas de verdict"}\n${erreurs.slice(-800)}`);
    });

    await cas("les règles EN 16931 ne refusent rien", async () => {
      assert.ok(xml, "pas de XML à juger");
      const fautes = controler({ "piece.xml": xml });
      assert.deepEqual(fautes.get("piece.xml") ?? [], []);
    });

    const attendues = [...SANS_PLATEFORME].sort();
    await cas(`les règles françaises ne refusent que ${attendues.join(" et ")}, sans plateforme reliée`, async () => {
      assert.ok(xml, "pas de XML à juger");
      const fautes = controler({ "piece.xml": xml }, outilsDuJuge().xsltFrancais).get("piece.xml") ?? [];
      assert.deepEqual([...new Set(fautes.map(regleDe))].sort(), attendues, fautes.join(" | "));
    });

    await cas("le cadre de facturation dit « Des prestations », la réponse du compte de démonstration (BT-23)", async () => {
      assert.ok(xml, "pas de XML à juger");
      assert.match(xml, /<ram:BusinessProcessSpecifiedDocumentContextParameter><ram:ID>S1<\/ram:ID><\/ram:BusinessProcessSpecifiedDocumentContextParameter>/);
    });

    await cas("pénalités, 40 € et escompte partent chacun sous son code", async () => {
      for (const code of ["PMD", "PMT", "AAB"]) {
        assert.equal(xml.split(`<ram:SubjectCode>${code}</ram:SubjectCode>`).length - 1, 1, `${code} absent ou doublé`);
      }
    });

    await cas("le pied imprime la mention d'une entreprise, mot pour mot", async () => {
      const texte = serre(await texteDuPdf(octets));
      assert.ok(texte.includes(serre(MENTION_ENTREPRISE)), "la mention imprimée n'est plus celle d'avant");
    });
  } finally {
    await navigateur.close();
    await pool.query(`UPDATE entreprises SET adresse = $1 WHERE id = $2`, [entreprise.adresse, entreprise.id]);
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} La Factur-X de l'écran : ${reussis} réussi(s), ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
