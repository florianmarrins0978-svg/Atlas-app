/**
 * ─── GLISSER UNE LIGNE DE LA FACTURE, PAR SON GESTE ────────────────────────
 *
 * Sa demande du 17 décembre 2026 : *« pouvoir déplacer les cases en restant
 * appuyé dessus, en fait il faut faire exactement la même chose que pour les
 * devis, tout pareil »*. Le geste du devis (`test-glisser-une-ligne-e2e.ts`),
 * sur l'écran « Modifier la facture » : rester appuyé, glisser, lâcher.
 *
 * **On entre par sa porte** (`CLAUDE.md` §5 quater) : la souris presse, tient,
 * glisse et lâche ; puis le DOIGT, sur l'écran de son iPhone, là où la page
 * pourrait défiler à la place de la ligne. Ce qui est vérifié est en base,
 * rangé comme le papier le range (`lignesParBloc`) : l'ordre et le taux que la
 * facture enverra. La facture d'un devis se monte par les dépôts, sous le
 * compte de démonstration ; son écran, lui, se touche.
 */
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import type { Page } from "playwright";
import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import { pool, db } from "../src/server/db/client";
import { users, membresEntreprise } from "../src/server/db/schema";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { ajouterLigneDeFacture, majLigneDeFacture, terminerChantier } from "../src/server/repositories/factures";
import { lignesParBloc } from "../src/lib/reduction-devis";
import { ADRESSE } from "./_adresse";
import { BORD_PX } from "../src/components/atlas/useGlisserLesLignes";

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

/**
 * La facture d'un devis PARTI, en brouillon : trois lignes du devis
 * (300 + 450 + 250 € à 20 %), deux travaux en plus à 20 % (120 et 200 €) et un
 * à 10 % (90 €).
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
  const chantier = await chantiersRepo.creerChantier(ctx, { nom, clientId: client.id, adresseChantier: "10 rue des Lilas, Nantes" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Tonte de la pelouse", "300.00");
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "450.00");
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Évacuation des déchets verts", "250.00");
  await devisRepo.envoyerDevis(ctx, (await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id)).id);
  const facture = await terminerChantier(ctx, chantier.id);
  for (const [libelle, prix, taux] of [
    ["Dessouchage", "120", null],
    ["Massif de vivaces", "200", null],
    ["Terre végétale", "90", "10.00"],
  ] as const) {
    const l = await ajouterLigneDeFacture(ctx, facture.id, taux);
    if (!l.ok) throw new Error(`Montage : ligne refusée (${l.raison}).`);
    const e = await majLigneDeFacture(ctx, facture.id, l.ligne.id, { libelle, quantite: "1", prixUnitaire: prix });
    if (!e.ok) throw new Error(`Montage : ligne refusée (${e.raison}).`);
  }
  return { chantierId: chantier.id, factureId: facture.id };
}

type LigneEnBase = { libelle: string; tauxTva: string | null; supplement: boolean };

async function main() {
  const { chantierId, factureId } = await factureDUnDevis(`Glisser la facture ${Date.now()}`);
  const url = `${BASE}/chantiers/${chantierId}/facture/travaux-supplementaires`;

  /** La base, rangée comme le papier : « Le devis » puis « En plus », TVA par TVA. */
  const enBase = async () => {
    const { rows } = await pool.query<LigneEnBase & { taux_document: string }>(
      `SELECT l.libelle, l.taux_tva AS "tauxTva", l.supplement, f.taux_tva AS taux_document
         FROM lignes_facture l JOIN factures f ON f.id = l.facture_id
        WHERE l.facture_id = $1 ORDER BY l.ordre, l.id`,
      [factureId]
    );
    return lignesParBloc(rows, rows[0]!.taux_document).flatMap((b) => b.lignes);
  };
  const ordre = (lignes: { libelle: string }[]) => lignes.map((l) => l.libelle.split(" ")[0]).join(" ");
  async function attendreLaBase(attendu: string) {
    let lignes = await enBase();
    for (const essai of [1, 2, 3, 4, 5, 6]) {
      if (ordre(lignes) === attendu) break;
      await new Promise((r) => setTimeout(r, essai * 300));
      lignes = await enBase();
    }
    return lignes;
  }

  /**
   * Le chemin qui pose la ligne `de` au-delà du milieu de la ligne `vers`. La
   * distance se MESURE (la leçon de la suite du devis) : une ligne porte quatre
   * rangs sur son téléphone, et « à l'œil » la posait du mauvais côté.
   */
  async function trajet(page: Page, de: string, vers: string, cote: "dessus" | "dessous") {
    const places = page.locator("[data-glisser-ligne]");
    const rangDe = (debut: string) =>
      places.evaluateAll(
        (toutes, d) => toutes.findIndex((p) => (p.querySelector("[data-fs-zone]") as HTMLElement | null)?.innerText.startsWith(d)),
        debut
      );
    const [a, b] = [await rangDe(de), await rangDe(vers)];
    assert.ok(a >= 0 && b >= 0, `« ${de} » ou « ${vers} » n'est pas à l'écran`);
    const centre = async (rang: number) => {
      const r = (await places.nth(rang).boundingBox())!;
      return r.y + r.height / 2;
    };
    const dy = (await centre(b)) - (await centre(a)) + (cote === "dessous" ? 30 : -30);
    const unite = places.nth(a).locator("span", { hasText: /^Unité$/ }).first();
    // **C'est le trajet du doigt qui se centre, pas les deux lignes** : sur
    // l'écran du téléphone une ligne fait plus de 400 px, et le doigt en
    // parcourt presque autant ; centrées, les lignes laissaient son départ
    // au bord du haut, dans la bande qui fait défiler (batterie du 25 décembre 2026).
    const depart = (await unite.boundingBox())!;
    await page.evaluate((m) => scrollBy(0, m - innerHeight / 2), depart.y + depart.height / 2 + dy / 2);
    await page.waitForTimeout(200);
    const u = (await unite.boundingBox())!;
    const fin = { x: Math.round(u.x + 40), y: Math.round(u.y + u.height / 2), dy };
    // **Le doigt reste hors des bandes où la page défile d'elle-même**
    // (`BORD_PX`). Un trajet qui finissait à 2 px de la bande du bas y entrait
    // selon le rendu, et la page descendait sous la ligne : un rouge au hasard
    // (batterie du 25 décembre 2026), qui accusait le geste.
    const hauteur = await page.evaluate(() => innerHeight);
    for (const y of [fin.y, fin.y + dy]) {
      assert.ok(y > BORD_PX && y < hauteur - BORD_PX, `le trajet de « ${de} » vers « ${vers} » entre dans la bande où la page défile d'elle-même (y = ${Math.round(y)}, écran de ${hauteur} px)`);
    }
    return fin;
  }

  const soulevees = (page: Page) =>
    page.locator("[data-glisser-carte]").evaluateAll((c) => c.filter((e) => (e as HTMLElement).style.transform.includes("scale(1.025)")).length);

  /** Presse, tient, glisse par petits pas, lâche : le geste de la souris. */
  async function glisser(page: Page, t: { x: number; y: number; dy: number }) {
    await page.mouse.move(t.x, t.y);
    await page.mouse.down();
    await page.waitForTimeout(700);
    const levees = await soulevees(page);
    const pas = Math.ceil(Math.abs(t.dy) / 20);
    for (let k = 1; k <= pas; k++) {
      await page.mouse.move(t.x, t.y + (t.dy * k) / pas);
      await page.waitForTimeout(30);
    }
    await page.mouse.up();
    return levees;
  }

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();
  const seConnecter = async (p: Page) => {
    await p.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await p.fill('input[name="email"]', "demo@atlas.local");
    await p.fill('input[name="password"]', "demo1234");
    await p.click('button[type="submit"]');
    await p.waitForURL(`${BASE}/`, { timeout: 30_000 });
  };
  try {
    await seConnecter(page);
    await page.goto(url, { waitUntil: "networkidle" });

    await cas("LE DEVIS : la dernière ligne, tenue puis glissée vers le haut, passe en tête", async () => {
      assert.equal(await glisser(page, await trajet(page, "Évacuation", "Tonte", "dessus")), 1, "la ligne ne s'est pas soulevée");
      const lignes = await attendreLaBase("Évacuation Tonte Taille Dessouchage Massif Terre");
      assert.equal(ordre(lignes), "Évacuation Tonte Taille Dessouchage Massif Terre");
      assert.equal(lignes[0]!.supplement, false, "la ligne du devis est devenue un travail en plus");
    });

    await cas("EN PLUS : un travail en plus change de place parmi les travaux en plus", async () => {
      await glisser(page, await trajet(page, "Massif", "Dessouchage", "dessus"));
      const lignes = await attendreLaBase("Évacuation Tonte Taille Massif Dessouchage Terre");
      assert.equal(ordre(lignes), "Évacuation Tonte Taille Massif Dessouchage Terre");
    });

    await cas("EN PLUS : glissé jusque dans la TVA à 10 %, il en prend le taux, s'éclaire, et les totaux suivent", async () => {
      await glisser(page, await trajet(page, "Dessouchage", "Terre", "dessous"));
      await page.waitForTimeout(600);
      const eclat = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("[data-arrivee^='ligne:']")]
          .filter((e) => e.getAnimations().length > 0)
          .map((e) => (e.closest("[data-glisser-ligne]")?.querySelector("[data-fs-zone]") as HTMLElement | null)?.innerText.split(" ")[0])
      );
      assert.deepEqual(eclat, ["Dessouchage"], "la ligne passée dans l'autre TVA ne s'est pas éclairée");
      const lignes = await attendreLaBase("Évacuation Tonte Taille Massif Terre Dessouchage");
      assert.equal(ordre(lignes), "Évacuation Tonte Taille Massif Terre Dessouchage");
      assert.equal(lignes[5]!.tauxTva, "10.00", "la ligne n'a pas pris le taux de sa nouvelle TVA");
      assert.equal(lignes[5]!.supplement, true);
      // 1 000 + 200 = 1 200 € à 20 % ; 90 + 120 = 210 € à 10 %.
      const corps = (await page.locator("body").innerText()).replace(/\s+/g, " ");
      assert.match(corps, /240,00/, "la TVA à 20 % n'a pas suivi");
      assert.match(corps, /21,00/, "la TVA à 10 % n'a pas suivi");
    });

    await cas("une ligne du devis lâchée chez les travaux en plus reste au devis, au bout", async () => {
      await glisser(page, await trajet(page, "Tonte", "Massif", "dessous"));
      const lignes = await attendreLaBase("Évacuation Taille Tonte Massif Terre Dessouchage");
      assert.equal(ordre(lignes), "Évacuation Taille Tonte Massif Terre Dessouchage");
      assert.equal(lignes[2]!.supplement, false, "la ligne du devis est devenue un travail en plus");
      assert.equal(lignes[2]!.tauxTva, null, "la ligne du devis a changé de taux");
    });

    await cas("tenue DANS la description, la ligne ne se soulève pas et la case prend la main", async () => {
      const zone = page.locator('[role="textbox"][aria-label^="Description"]').nth(1);
      await zone.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await page.waitForTimeout(200);
      const b = (await zone.boundingBox())!;
      await page.mouse.move(Math.round(b.x + 20), Math.round(b.y + b.height / 2));
      await page.mouse.down();
      await page.waitForTimeout(700);
      const levees = await soulevees(page);
      await page.mouse.up();
      assert.equal(levees, 0, "un appui long dans la description soulève la ligne");
      assert.equal(
        await page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
        await zone.getAttribute("aria-label"),
        "la description ne prend pas la main sous le doigt"
      );
      await zone.evaluate((e) => (e as HTMLElement).blur());
      await page.waitForTimeout(600);
    });

    await cas("pendant le choix d'un forfait, un appui coche et ne soulève rien", async () => {
      await page.locator('[data-atlas="choisir-un-forfait"]').first().click();
      await page.waitForTimeout(300);
      const t = await trajet(page, "Massif", "Terre", "dessous");
      const levees = await glisser(page, t);
      await page.locator('[data-atlas="choisir-un-forfait"]').first().click();
      assert.equal(levees, 0, "la ligne s'est soulevée pendant le choix du forfait");
      await page.waitForTimeout(600);
      assert.equal(ordre(await enBase()), "Évacuation Taille Tonte Massif Terre Dessouchage");
    });

    await cas("au rechargement, tout est où il l'a lâché", async () => {
      await page.goto(url, { waitUntil: "networkidle" });
      const affiches = await page
        .locator('[role="textbox"][aria-label^="Description"]')
        .evaluateAll((t) => t.map((e) => (e as HTMLElement).innerText.split(" ")[0]).join(" "));
      assert.equal(affiches, "Évacuation Taille Tonte Massif Terre Dessouchage");
    });
    await contexte.close();

    // ─── Au doigt, sur l'écran de son iPhone ───────────────────────────────
    const telephone = await navigateur.newContext({ ...ECRAN_DU_PATRON });
    const doigt = await telephone.newPage();
    await seConnecter(doigt);
    await doigt.goto(url, { waitUntil: "networkidle" });
    const cdp = await telephone.newCDPSession(doigt);
    const toucher = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const defilement = () => doigt.evaluate(() => scrollY);

    await cas("AU DOIGT : un glissé rapide fait défiler la page, il ne déplace rien", async () => {
      const t = await trajet(doigt, "Taille", "Évacuation", "dessus");
      const avant = await defilement();
      await toucher("touchStart", t.x, t.y);
      for (let k = 1; k <= 10; k++) {
        await toucher("touchMove", t.x, t.y - k * 15);
        await doigt.waitForTimeout(16);
      }
      await toucher("touchEnd");
      await doigt.waitForTimeout(800);
      assert.notEqual(await defilement(), avant, "la page n'a pas défilé");
      assert.equal(ordre(await enBase()), "Évacuation Taille Tonte Massif Terre Dessouchage");
    });

    await cas("AU DOIGT : tenue puis glissée, la ligne monte et la page ne bouge pas", async () => {
      const t = await trajet(doigt, "Taille", "Évacuation", "dessus");
      const avant = await defilement();
      await toucher("touchStart", t.x, t.y);
      await doigt.waitForTimeout(700);
      assert.equal(await soulevees(doigt), 1, "le doigt tenu n'a pas soulevé la ligne");
      const pas = Math.ceil(Math.abs(t.dy) / 15);
      for (let k = 1; k <= pas; k++) {
        await toucher("touchMove", t.x, Math.round(t.y + (t.dy * k) / pas));
        await doigt.waitForTimeout(30);
      }
      const pendant = await defilement();
      await toucher("touchEnd");
      const lignes = await attendreLaBase("Taille Évacuation Tonte Massif Terre Dessouchage");
      assert.equal(pendant, avant, "la page a défilé sous la ligne tenue");
      assert.equal(ordre(lignes), "Taille Évacuation Tonte Massif Terre Dessouchage");
    });

    // Sa plainte du 24 décembre 2026 (« elle freeze et reste bloquée sur la
    // dernière ligne »), dite et éprouvée dans la suite du devis : le geste est
    // le même crochet, et la facture n'avait aucun passage de TVA au doigt.
    await cas("AU DOIGT : un travail en plus glissé jusque dans la TVA à 10 % se pose, s'écrit, et la suivante se soulève encore", async () => {
      const t = await trajet(doigt, "Massif", "Terre", "dessous");
      const avant = await defilement();
      await toucher("touchStart", t.x, t.y);
      await doigt.waitForTimeout(700);
      assert.equal(await soulevees(doigt), 1, "le doigt tenu n'a pas soulevé la ligne");
      const pas = Math.ceil(Math.abs(t.dy) / 15);
      for (let k = 1; k <= pas; k++) {
        await toucher("touchMove", t.x, Math.round(t.y + (t.dy * k) / pas));
        await doigt.waitForTimeout(30);
      }
      const pendant = await defilement();
      await toucher("touchEnd");
      await doigt.waitForTimeout(600);
      assert.equal(pendant, avant, "la page a sauté sous la ligne tenue");
      assert.equal(await soulevees(doigt), 0, "lâchée dans l'autre TVA, la ligne reste en l'air");
      const lignes = await attendreLaBase("Taille Évacuation Tonte Terre Massif Dessouchage");
      assert.equal(ordre(lignes), "Taille Évacuation Tonte Terre Massif Dessouchage", "la ligne n'est pas où le doigt l'a lâchée");
      assert.equal(lignes[4]!.tauxTva, "10.00", "la ligne n'a pas pris le taux de sa nouvelle TVA");

      const p = await trajet(doigt, "Taille", "Évacuation", "dessous");
      await toucher("touchStart", p.x, p.y);
      await doigt.waitForTimeout(700);
      const levees = await soulevees(doigt);
      await toucher("touchEnd");
      await doigt.waitForTimeout(700);
      assert.equal(levees, 1, "après ce glissé, plus aucune ligne ne se soulève");
    });
  } finally {
    await navigateur.close();
    await pool.end();
  }
  if (echecs > 0) {
    console.error(`\n✗ ${echecs} cas en échec`);
    process.exit(1);
  }
  console.log("\n✓ Sur la facture, la ligne tenue se pose où il l'a lâchée, dans son bloc.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
