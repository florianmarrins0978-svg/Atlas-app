/**
 * ─── AVANT L'ENVOI, CORRIGER LA FACTURE D'UN DEVIS, PAR SON GESTE ──────────
 *
 * Sa demande du 17 décembre 2026 : *« Ce que je veux, c'est que avant
 * d'envoyer la facture, je puisse supprimer des lignes si je le souhaite et je
 * puisse modifier le prix des lignes si je le souhaite. Et qu'en fonction de si
 * je supprime une ligne ou si je modifie le prix, que le total bouge en
 * conséquence. »*
 *
 * Ce que la suite éprouve, par SA porte (`CLAUDE.md` §5 quater) : la facture
 * d'un devis parti, « Travaux en plus », puis les lignes du devis elles-mêmes.
 * Le prix d'une ligne du devis se tape, le Total TTC de l'écran suit, la base
 * l'écrit et le garde au rechargement ; la croix retire une ligne, le total
 * baisse tout de suite, « Annuler » la rend, et sans annuler elle part de la
 * base ; « dont main d'œuvre » reste sous le total. La facture d'un devis
 * se monte par les dépôts, sous le compte de démonstration : son écran, lui,
 * se touche au doigt. Les repères visés sont des `data-atlas` ou les libellés
 * lus par un lecteur d'écran, jamais un mot affiché (`CLAUDE.md` §5 bis).
 */
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool, db } from "../src/server/db/client";
import { users, membresEntreprise } from "../src/server/db/schema";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { majMainDoeuvreDeFacture, terminerChantier } from "../src/server/repositories/factures";
import { poserReglementRecu } from "../src/server/repositories/paiements-facture";
import { ADRESSE } from "./_adresse";

const BASE = ADRESSE;
let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Les montants portent une espace fine et une insécable : on les ramène à l'espace. */
const lisible = (t: string) => t.replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim();

/** Attend que la base dise ce qu'on attend, et rend ce qu'elle disait. */
async function quandLaBase<T>(lire: () => Promise<T>, voulu: (v: T) => boolean): Promise<T> {
  let v = await lire();
  for (const essai of [1, 2, 3, 4, 5, 6, 7]) {
    if (voulu(v)) return v;
    await new Promise((r) => setTimeout(r, essai * 600));
    v = await lire();
  }
  return v;
}

/** Attend que l'écran dise ce qu'on attend : la réponse du serveur repeint après coup. */
async function quandLEcran(page: Page, repere: string, voulu: (t: string) => boolean): Promise<string> {
  let t = "";
  for (const essai of [0, 1, 2, 3, 4, 5, 6]) {
    if (essai > 0) await page.waitForTimeout(essai * 300);
    t = lisible((await page.locator(`[data-atlas="${repere}"]`).first().textContent()) ?? "");
    if (voulu(t)) return t;
  }
  return t;
}

/**
 * Un chantier dont le devis est PARTI, et sa facture en brouillon : trois
 * lignes du devis, 300 + 450 + 250 = 1 000 € HT, 1 200 € TTC, et « dont main
 * d'œuvre » à 900 €.
 */
async function factureDUnDevis(nom: string): Promise<{ chantierId: string; factureId: string }> {
  const [demo] = await db.select().from(users).where(eq(users.email, "demo@atlas.local")).limit(1);
  if (!demo) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const [m] = await db
    .select({ e: membresEntreprise.entrepriseId })
    .from(membresEntreprise)
    .where(eq(membresEntreprise.utilisateurId, demo.id))
    .limit(1);
  const ctx = { utilisateurId: demo.id, entrepriseId: m!.e };
  const client = await clientsRepo.creerClient(ctx, { nom: `Client ${nom}`, telephone: "06 79 98 45 14" });
  // L'adresse du chantier est une mention de la facture : sans elle, l'envoi
  // refuserait avant la règle que le dernier cas éprouve.
  const chantier = await chantiersRepo.creerChantier(ctx, { nom, clientId: client.id, adresseChantier: "10 rue des Lilas, Nantes" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Tonte de la pelouse", "300.00");
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "450.00");
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Évacuation des déchets verts", "250.00");
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  const facture = await terminerChantier(ctx, chantier.id);
  const mo = await majMainDoeuvreDeFacture(ctx, facture.id, "900");
  if (!mo.ok) throw new Error(`Montage : « dont main d'œuvre » refusé (${mo.raison}).`);
  // L'acompte reçu à la signature, noté quand la facture valait 1 200 € : la
  // règle de la saisie le laisse passer, et c'est ensuite que le total baisse.
  const acompte = await poserReglementRecu(ctx, facture.id, {
    date: "2026-12-01",
    montant: "600.00",
    moyen: "virement",
    numero: null,
  });
  if (!acompte.ok) throw new Error(`Montage : l'acompte est refusé (${acompte.raison}).`);
  return { chantierId: chantier.id, factureId: facture.id };
}

type Ligne = { id: string; libelle: string; prix: string; montant: string; supplement: boolean };

async function main() {
  const nom = `Corriger la facture ${Date.now()}`;
  const { chantierId, factureId } = await factureDUnDevis(nom);
  const lignes = async () =>
    (
      await pool.query(
        `SELECT id, libelle, prix_unitaire::text AS prix, montant::text AS montant, supplement
           FROM lignes_facture WHERE facture_id = $1 ORDER BY ordre, id`,
        [factureId]
      )
    ).rows as Ligne[];
  const mainDoeuvre = async () =>
    ((await pool.query(`SELECT main_doeuvre_ht::text AS mo FROM factures WHERE id = $1`, [factureId])).rows[0] as {
      mo: string | null;
    }).mo;

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 900 } });
  const page = await contexte.newPage();
  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    // ── SA PORTE : la facture, puis « Travaux en plus » ─────────────────────
    await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
    await page.click('[data-atlas="ajouter-travaux-supplementaires"]');
    await page.waitForURL(/travaux-supplementaires/, { timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    const duDevis = page.locator('[data-atlas="ligne-du-devis"]');

    await cas("les trois lignes du devis sont à l'écran, et le Total TTC vaut 1 200 €", async () => {
      assert.equal(await duDevis.count(), 3, "les lignes du devis ne sont pas à l'écran");
      const total = await quandLEcran(page, "total-ttc", (t) => t === "1 200,00 €");
      assert.equal(total, "1 200,00 €");
    });

    await cas("le prix d'une ligne du devis se tape : le Total TTC suit, la base l'écrit", async () => {
      const prix = page.locator('input[aria-label="Prix unitaire de la ligne 2"]');
      assert.equal(await prix.count(), 1, "le prix de la ligne du devis n'est pas une case");
      await prix.click();
      await prix.fill("400");
      await page.keyboard.press("Tab");
      // 300 + 400 + 250 = 950 HT, 1 140 TTC.
      const total = await quandLEcran(page, "total-ttc", (t) => t === "1 140,00 €");
      assert.equal(total, "1 140,00 €", "le Total TTC de l'écran ne suit pas le prix tapé");
      const enBase = await quandLaBase(lignes, (ls) => ls[1]?.prix === "400.00");
      assert.deepEqual(
        enBase.map((l) => [l.libelle, l.montant, l.supplement]),
        [
          ["Tonte de la pelouse", "300.00", false],
          ["Taille de la haie", "400.00", false],
          ["Évacuation des déchets verts", "250.00", false],
        ],
        "la base ne porte pas le prix tapé, ou la ligne a changé de bloc"
      );
    });

    await cas("le prix corrigé reste après rechargement, dans le bloc du devis", async () => {
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await duDevis.count(), 3);
      assert.equal(await page.locator('[data-atlas="ligne-supplement"]').count(), 0, "une ligne du devis est passée « en plus »");
      const total = await quandLEcran(page, "total-ttc", (t) => t === "1 140,00 €");
      assert.equal(total, "1 140,00 €");
    });

    await cas("la croix retire une ligne : le total baisse tout de suite, « Annuler » la rend", async () => {
      const croix = page.locator('[data-atlas="ligne-du-devis"] [data-atlas="croix-ligne"]');
      assert.equal(await croix.count(), 3, "une ligne du devis n'a pas sa croix");
      await croix.nth(2).click();
      // 300 + 400 = 700 HT, 840 TTC : l'écran ne compte plus la ligne retirée.
      assert.equal(await quandLEcran(page, "total-ttc", (t) => t === "840,00 €"), "840,00 €", "le total ne suit pas le retrait");
      assert.equal(await duDevis.count(), 2);
      await page.getByRole("button", { name: /Annuler le retrait/ }).click();
      assert.equal(await quandLEcran(page, "total-ttc", (t) => t === "1 140,00 €"), "1 140,00 €", "« Annuler » ne rend pas le total");
      assert.equal(await duDevis.count(), 3);
      assert.equal((await lignes()).length, 3, "« Annuler » n'a pas empêché le retrait en base");
    });

    await cas("sans annuler, la ligne part de la base, et « dont main d'œuvre » reste sous le total", async () => {
      // « Dont main d'œuvre » vaut 900 € : retirer la tonte et l'évacuation
      // laisse 400 € HT, et la part ne peut pas dépasser le tout.
      const croix = page.locator('[data-atlas="ligne-du-devis"] [data-atlas="croix-ligne"]');
      await croix.nth(2).click();
      await croix.nth(0).click();
      assert.equal(await quandLEcran(page, "total-ttc", (t) => t === "480,00 €"), "480,00 €");
      // Le tiroir écrit à sa fermeture : six secondes, ou en quittant l'écran.
      const restantes = await quandLaBase(lignes, (ls) => ls.length === 1);
      assert.deepEqual(restantes.map((l) => l.libelle), ["Taille de la haie"], "les lignes retirées sont encore en base");
      assert.equal(await quandLaBase(mainDoeuvre, (mo) => mo === "400.00"), "400.00", "« dont main d'œuvre » dépasse le total HT en base");
      const lu = await page.locator('[data-atlas="montant-main-doeuvre"]').inputValue();
      assert.equal(lisible(lu).replace(/\s/g, ""), "400", "l'écran montre une main d'œuvre plus grande que le total");
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await duDevis.count(), 1);
      assert.equal(await quandLEcran(page, "total-ttc", (t) => t === "480,00 €"), "480,00 €");
    });

    await cas("la facture relue porte le total corrigé", async () => {
      await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
      const texte = lisible((await page.locator("main").textContent()) ?? "");
      assert.ok(texte.includes("480,00 €"), "la page de la facture ne porte pas le total corrigé");
      assert.ok(!texte.includes("Tonte de la pelouse"), "la ligne retirée est encore sur la facture");
    });

    await cas("l'acompte reçu passe le total corrigé : l'envoi refuse, et la phrase le dit", async () => {
      // 600 € reçus avant les corrections, 480 € de facture après : la pièce
      // partait avec « Net à payer 0,00 € » sous un acompte plus grand qu'elle.
      await page.locator('[data-atlas="envoyer-la-facture"]').click();
      // Le refus de l'envoi s'affiche dans l'alerte de l'écran (`role="alert"`),
      // une fois la réponse du serveur revenue.
      let dit = "";
      for (const essai of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
        if (essai > 0) await page.waitForTimeout(essai * 400);
        // Une alerte vide reste dans l'écran : seules celles qui disent quelque chose comptent.
        dit = (await page.getByRole("alert").allTextContents()).map(lisible).filter(Boolean).join(" | ");
        if (dit.includes("règlements")) break;
      }
      assert.equal(
        dit,
        "Les règlements reçus (600,00 €) dépassent le total de la facture (480,00 €) : corrigez un règlement ou une ligne avant de l'envoyer.",
        "le refus n'arrive pas à l'écran avec sa phrase"
      );
      const statut = (await pool.query(`SELECT statut FROM factures WHERE id = $1`, [factureId])).rows[0]?.statut;
      assert.equal(statut, "brouillon", "la facture est partie avec un acompte plus grand qu'elle");
    });
  } finally {
    await contexte.close();
    await navigateur.close();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Corriger la facture d'un devis avant l'envoi, par son geste : ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
