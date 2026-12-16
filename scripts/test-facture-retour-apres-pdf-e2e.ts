/**
 * ─── LA FACTURE REVIENT DU PDF TELLE QU'IL L'A LAISSÉE ──────────────────────
 *
 * **Le même défaut que le devis, côté facture — 16 décembre 2026.** Sa
 * remarque du jour portait sur le devis : *« Quand je clique sur aperçu et que
 * je reviens en arrière, le gras souligné du devis a disparu. »* La cause
 * (`ARCHITECTURE.md` §709) n'avait rien de propre au devis : au RETOUR,
 * Next.js ressort l'écran tel qu'il avait été rendu au chargement, tant
 * qu'aucune écriture ne l'a déclaré changé. Les écritures de la facture n'en
 * déclaraient aucune.
 *
 * Deux écrans, et ses deux allers-retours :
 *
 * - **la facture** : « Voir le PDF », puis la flèche Retour ou le retour du
 *   téléphone ;
 * - **la feuille où il la remplit** (« Remplir la facture ») : le retour du
 *   téléphone vers la facture, et « Revenir à la facture » puis le retour vers
 *   la feuille.
 *
 * Chaque cas pose deux questions : **l'écran** revient-il tel qu'il l'a
 * laissé, et **la base** garde-t-elle ce qu'il a fait une fois qu'il retouche ?
 * L'écran faux se répare d'un rechargement ; la base effacée ne se répare pas.
 */
import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import assert from "node:assert/strict";
import { Pool } from "pg";
import type { Page } from "playwright";
import { ADRESSE, ACCUEIL_EXACT } from "./_adresse";
import { factureNeuve } from "./_facture-neuve-e2e";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;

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

type EnBase = { libelle: string; forme: string | null; prix: string | null };

async function lignesEnBase(chantierId: string): Promise<EnBase[]> {
  return (
    await pool.query(
      `SELECT lf.libelle, lf.mise_en_forme::text AS forme, lf.prix_unitaire::text AS prix
         FROM lignes_facture lf JOIN factures f ON f.id = lf.facture_id
        WHERE f.chantier_id = $1 ORDER BY lf.supplement, lf.ordre`,
      [chantierId]
    )
  ).rows as EnBase[];
}

async function titreEnBase(chantierId: string): Promise<string | null> {
  return (await pool.query(`SELECT titre FROM factures WHERE chantier_id = $1`, [chantierId])).rows[0]?.titre ?? null;
}

/**
 * L'écran et la base se jugent TOUS LES DEUX : un écran faux qui arrêterait le
 * cas cacherait ce que sa retouche fait en base, et c'est cela qui compte.
 */
function releve() {
  const fautes: string[] = [];
  return {
    egal<T>(vu: T, attendu: T, faute: string) {
      if (vu !== attendu) fautes.push(`${faute} (vu ${JSON.stringify(vu)}, attendu ${JSON.stringify(attendu)})`);
    },
    conclure() {
      if (fautes.length) throw new Error(fautes.join("\n    "));
    },
  };
}

/** Attend que la base ait rattrapé l'écran : les écritures partent à la suite. */
async function quand<T>(lire: () => Promise<T>, vrai: (v: T) => boolean): Promise<T> {
  let v = await lire();
  for (const essai of [1, 2, 3, 4, 5, 6, 7, 8]) {
    if (vrai(v)) return v;
    await new Promise((r) => setTimeout(r, essai * 300));
    v = await lire();
  }
  return v;
}

/**
 * Ce que l'écran PEINT d'une zone : chaque bout de texte, gras ou non,
 * souligné ou non, lu sur le style calculé. La frappe pose `<b>`, le rendu
 * depuis la base un `<span>` stylé : les balises ne se comparent pas.
 */
const peint = (page: Page, selecteur: string) =>
  page.evaluate(`(() => {
    const zone = document.querySelector(${JSON.stringify(selecteur)});
    if (!zone) return "(absente)";
    const bouts = [];
    const marcheur = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT);
    for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
      if (!n.textContent.trim()) continue;
      const style = getComputedStyle(n.parentElement);
      let souligne = false;
      for (let e = n.parentElement; e && e !== zone.parentElement; e = e.parentElement) {
        if (getComputedStyle(e).textDecorationLine.includes("underline")) souligne = true;
      }
      bouts.push((Number(style.fontWeight) >= 600 ? "[gras]" : "") + (souligne ? "[souligné]" : "") + n.textContent);
    }
    return bouts.join(" | ");
  })()`) as Promise<string>;

const SUR_LA_FEUILLE = '[aria-label="Description de la ligne 1"]';
const SUR_LA_FACTURE = '[data-atlas="ligne-de-facture"] [data-atlas="libelle-de-ligne"]';

/** Sa porte : Terminés, « Créer une facture », la fiche, la facture. */
async function uneFactureDirecte(page: Page, nomClient: string): Promise<string> {
  await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });
  await page.click('[data-atlas="creer-une-facture"]');
  await page.waitForURL(/\/chantiers\/nouveau/, { timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  await page.fill('input[placeholder="Bernard"]', nomClient);
  await page.fill('input[placeholder="06 12 34 56 78"]', "06 14 22 87 30");
  await page.click('[data-atlas="action-facture-directe"]');
  await page.waitForURL(/\/chantiers\/[^/]+\/facture$/, { timeout: 20_000 });
  await page.waitForSelector('[data-atlas="envoyer-la-facture"]', { timeout: 20_000 });
  return page.url().split("/").slice(-2)[0];
}

const laFacture = (id: string) => `${BASE}/chantiers/${id}/facture`;
const laFeuille = (id: string) => `${BASE}/chantiers/${id}/facture/travaux-supplementaires`;

/** Une facture dont la feuille porte une ligne, écrite lors d'une visite d'avant. */
async function uneFactureAvecUneLigne(page: Page, nom: string): Promise<string> {
  const id = await uneFactureDirecte(page, nom);
  await page.click('[data-atlas="ajouter-travaux-supplementaires"]');
  await page.waitForURL(/travaux-supplementaires/, { timeout: 15_000 });
  await page.getByLabel("Description de la ligne 1").click();
  await page.keyboard.type("chêne:");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Réduction de la hauteur");
  await page.getByLabel("Prix unitaire de la ligne 1").click();
  await page.keyboard.type("1350");
  await page.getByLabel("Description de la ligne 1").click();
  await quand(
    () => lignesEnBase(id),
    (l) => l.length === 1 && l[0].prix === "1350.00" && l[0].libelle.includes("Réduction")
  );
  return id;
}

/** Son geste exact sur la feuille : toute la description, gras puis souligné. */
async function grasSouligne(page: Page, id: string): Promise<string> {
  await page.getByLabel("Description de la ligne 1").click();
  await page.keyboard.press("Control+Home");
  await page.keyboard.press("Control+Shift+End");
  await page.getByRole("button", { name: "Gras" }).click();
  await page.getByRole("button", { name: "Souligné" }).click();
  await page.getByLabel("Prix unitaire de la ligne 1").click();
  const lignes = await quand(
    () => lignesEnBase(id),
    (l) => l[0]?.forme != null
  );
  assert.ok(lignes[0].forme, "Le gras n'est pas arrivé en base : le cas ne mesure rien.");
  return lignes[0].forme;
}

/** Il retouche la ligne de la feuille sans rien changer. */
async function ilRetouche(page: Page) {
  await page.getByLabel("Description de la ligne 1").click();
  await page.keyboard.press("End");
  await page.getByLabel("Prix unitaire de la ligne 1").click();
  await page.getByLabel("Description de la ligne 1").click();
}

/** « Voir le PDF », puis le retour par la porte demandée. */
async function lePdfPuisRetour(page: Page, par: "fleche" | "navigateur") {
  const facture = page.url();
  await page.locator('[data-atlas="voir-facture"]').click();
  await page.waitForURL((u) => u.pathname.startsWith("/documents/pdf"));
  await page.locator('[data-atlas="page-pdf"]').first().waitFor({ timeout: 30_000 });
  if (par === "fleche") await page.getByRole("link", { name: "Retour", exact: true }).first().click();
  else await page.goBack();
  await page.waitForURL(facture);
  await page.getByLabel("Titre de la facture").waitFor();
}

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await contexte.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`);
  const marque = Date.now();

  console.log("La facture revient du PDF telle qu'il l'a laissée :");

  for (const par of ["fleche", "navigateur"] as const) {
    const porte = par === "fleche" ? "la flèche Retour" : "le retour du téléphone";

    await cas(`le titre, Voir le PDF, ${porte} : l'écran le montre, et le toucher ne remet pas l'ancien`, async () => {
      const id = await uneFactureAvecUneLigne(page, `M. Pdf titre ${par} ${marque}`);
      // Il revient plus tard à sa facture : c'est CE chargement que le retour ressortait.
      await page.goto(laFacture(id), { waitUntil: "networkidle" });
      const titre = page.getByLabel("Titre de la facture");
      await titre.fill("Élagage du chêne");
      await titre.blur();
      await quand(
        () => titreEnBase(id),
        (t) => t === "Élagage du chêne"
      );
      assert.equal(await titreEnBase(id), "Élagage du chêne", "Le titre n'est pas arrivé en base : le cas ne mesure rien.");

      await lePdfPuisRetour(page, par);
      const r = releve();
      r.egal(await titre.inputValue(), "Élagage du chêne", "Au retour du PDF, le titre affiché est l'ancien.");

      await titre.click();
      await titre.blur();
      await new Promise((r) => setTimeout(r, 1500));
      r.egal(await titreEnBase(id), "Élagage du chêne", "Toucher le titre au retour a remis l'ancien en base.");
      r.conclure();
    });
  }

  await cas("gras et souligné sur la feuille, le retour du téléphone : la facture les montre", async () => {
    const id = await uneFactureAvecUneLigne(page, `M. Feuille retour ${marque}`);
    // Il est d'abord passé par sa facture, puis l'a remplie : ce sont deux pages
    // de l'historique, et le retour ressort la première.
    await page.goto(laFacture(id), { waitUntil: "networkidle" });
    await page.click('[data-atlas="ajouter-travaux-supplementaires"]');
    await page.waitForURL(/travaux-supplementaires/, { timeout: 15_000 });
    await page.getByLabel("Description de la ligne 1").waitFor();
    await grasSouligne(page, id);

    await page.goBack();
    await page.waitForURL(laFacture(id));
    await page.locator(SUR_LA_FACTURE).first().waitFor();
    assert.match(
      await peint(page, SUR_LA_FACTURE),
      /\[gras\]\[souligné\]chêne/,
      "Au retour sur la facture, la ligne n'a plus le gras qu'il vient de poser."
    );
  });

  await cas("gras et souligné sur la feuille, Revenir à la facture, puis le retour : la feuille les montre, la base les garde", async () => {
    const id = await uneFactureAvecUneLigne(page, `M. Feuille aller ${marque}`);
    // Il revient plus tard remplir sa facture : c'est CE chargement que le retour ressortait.
    await page.goto(laFeuille(id), { waitUntil: "networkidle" });
    const forme = await grasSouligne(page, id);
    const avant = await peint(page, SUR_LA_FEUILLE);
    assert.match(avant, /\[gras\]\[souligné\]chêne/, `Le gras ne se peint pas avant même de partir : ${avant}`);

    await page.click('[data-atlas="revenir-a-la-facture"]');
    await page.waitForURL(laFacture(id));
    await page.getByLabel("Titre de la facture").waitFor();
    await page.goBack();
    await page.waitForURL(laFeuille(id));
    await page.getByLabel("Description de la ligne 1").waitFor();
    const r = releve();
    r.egal(await peint(page, SUR_LA_FEUILLE), avant, "Au retour sur la feuille, la description n'est plus celle qu'il a laissée.");

    await ilRetouche(page);
    const apres = await quand(
      () => lignesEnBase(id),
      (l) => l[0]?.forme !== forme
    );
    r.egal(apres[0].forme, forme, "Après le retour, retoucher la ligne a effacé le gras en base.");
    r.conclure();
  });

  await cas("le prix changé sur la feuille, Revenir à la facture, puis le retour : il reste, à l'écran et en base", async () => {
    const id = await uneFactureAvecUneLigne(page, `M. Feuille prix ${marque}`);
    await page.goto(laFeuille(id), { waitUntil: "networkidle" });
    await page.getByLabel("Prix unitaire de la ligne 1").fill("1480");
    await page.getByLabel("Description de la ligne 1").click();
    await quand(
      () => lignesEnBase(id),
      (l) => l[0]?.prix === "1480.00"
    );

    await page.click('[data-atlas="revenir-a-la-facture"]');
    await page.waitForURL(laFacture(id));
    await page.getByLabel("Titre de la facture").waitFor();
    await page.goBack();
    await page.waitForURL(laFeuille(id));
    await page.getByLabel("Description de la ligne 1").waitFor();
    const r = releve();
    r.egal(
      await page.getByLabel("Prix unitaire de la ligne 1").inputValue(),
      "1480",
      "Au retour sur la feuille, le prix affiché est l'ancien."
    );

    await ilRetouche(page);
    await new Promise((r) => setTimeout(r, 1500));
    r.egal((await lignesEnBase(id))[0].prix, "1480.00", "Retoucher la ligne a remis l'ancien prix en base.");
    r.conclure();
  });

  await cas("la facture envoyée, l'accueil, puis le retour : elle se montre arrêtée, plus à envoyer", async () => {
    const id = await factureNeuve(page, `M. Pdf envoi ${marque}`);
    // Il revient plus tard l'envoyer : c'est CE chargement que le retour ressortait.
    await page.goto(laFacture(id), { waitUntil: "networkidle" });
    await page.locator('[data-atlas="envoyer-la-facture"]').click();
    await page.locator("a[data-transmission-directe]").waitFor({ state: "attached", timeout: 30_000 });
    // Il revient de sa messagerie : l'écran le mène à l'accueil (`useRetourDeMessagerie`).
    await page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');
    await page.waitForURL(ACCUEIL_EXACT, { timeout: 30_000 });
    await page.goBack();
    await page.waitForURL(laFacture(id));
    await page
      .locator('[data-atlas="facture-arretee"]')
      .waitFor({ timeout: 5000 })
      .catch(() => {
        throw new Error("Au retour, la facture envoyée se montre encore à envoyer.");
      });
  });

  await navigateur.close();
  await pool.end();
  if (echecs) {
    console.error(`\n${echecs} cas en échec.`);
    process.exit(1);
  }
  console.log("\nTous les cas passent.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
