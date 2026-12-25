import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import assert from "node:assert/strict";
import { Pool } from "pg";
import type { Page } from "playwright";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";
import { guetterLeSaut, sautDeLaPage } from "./_saut-sous-le-doigt-e2e";
import { BORD_PX } from "../src/components/atlas/useGlisserLesLignes";

// GLISSER UNE LIGNE DU DEVIS, PAR SON GESTE : RESTER APPUYÉ, GLISSER, LÂCHER.
//
// **Sa demande du 7 décembre 2026 :** *« si on reste appuyé sur les lignes du
// devis, qu'on puisse les déplacer… je reste appuyé sur la ligne du milieu et
// hop, je peux la slider en bas ou en haut »*. Il a choisi la B de la planche
// (`appli/devis-glisser-une-ligne.html`) : la ligne peut aussi passer dans
// l'autre TVA, et en prend le taux.
//
// **On entre par sa porte** (`CLAUDE.md` §5 quater) : la souris presse, tient,
// glisse et lâche sur l'écran ; puis le DOIGT, sur l'écran de son iPhone, parce
// que c'est là que la page pourrait défiler à la place de la ligne. Ce qui est
// vérifié est en base : l'ordre et le taux que le devis enverra.
//
// L'état de départ (le devis de la planche) est posé en base : c'est le geste
// qui est éprouvé, et lui passe par l'écran.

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

async function seConnecter(page: Page) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
}

/** Le devis de la planche : trois lignes au taux du devis, une à 10 %. */
async function poserLeDevis(chantierId: string) {
  await pool.query(`DELETE FROM lignes_prix WHERE chantier_id = $1`, [chantierId]);
  const lignes: [string, string, string, string | null][] = [
    ["Taille de la haie de charmille", "40", "12.50", null],
    ["Débroussaillage du talus", "1", "380.00", null],
    ["Évacuation des déchets verts", "1", "180.00", null],
    ["Charmilles en motte", "12", "32.50", "10.00"],
  ];
  for (const [rang, [libelle, quantite, prix, taux]] of lignes.entries()) {
    await pool.query(
      `INSERT INTO lignes_prix (entreprise_id, chantier_id, libelle, montant, quantite, prix_unitaire, taux_tva, ordre)
       SELECT entreprise_id, id, $2, ($3::numeric * $4::numeric)::numeric(12,2), $3, $4, $5, $6 FROM chantiers WHERE id = $1`,
      [chantierId, libelle, quantite, prix, taux, rang]
    );
  }
}

const enBase = async (chantierId: string) =>
  (
    await pool.query<{ libelle: string; taux_tva: string | null }>(
      `SELECT libelle, taux_tva FROM lignes_prix WHERE chantier_id = $1 ORDER BY ordre, created_at, id`,
      [chantierId]
    )
  ).rows;
const ordre = (lignes: { libelle: string }[]) => lignes.map((l) => l.libelle.split(" ")[0]).join(" ");

/** Attendre que la base dise ce qu'on attend : l'écriture part à la suite des autres. */
async function attendreLaBase(chantierId: string, attendu: string) {
  let lignes = await enBase(chantierId);
  for (const essai of [1, 2, 3, 4, 5, 6]) {
    if (ordre(lignes) === attendu) break;
    await new Promise((r) => setTimeout(r, essai * 300));
    lignes = await enBase(chantierId);
  }
  return lignes;
}

/**
 * Un point de la ligne qui n'est pas un champ : l'intitulé « Unité », la ligne
 * posée au milieu de l'écran (loin des bords, où la page défile d'elle-même).
 */
async function prise(page: Page, libelle: string) {
  const places = page.locator("[data-glisser-ligne]");
  const rang = await places.evaluateAll(
    (toutes, debut) => toutes.findIndex((p) => (p.querySelector("[data-fs-zone]") as HTMLElement | null)?.innerText.startsWith(debut)),
    libelle
  );
  assert.ok(rang >= 0, `la ligne « ${libelle} » n'est pas à l'écran`);
  await places.nth(rang).evaluate((e) => e.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(200);
  const b = (await places.nth(rang).locator("span", { hasText: /^Unité$/ }).first().boundingBox())!;
  return { x: Math.round(b.x + 40), y: Math.round(b.y + b.height / 2) };
}

/**
 * Le chemin qui pose la ligne `de` au-delà du milieu de la ligne `vers`.
 *
 * **La distance se MESURE.** Une ligne de devis porte un libellé, une quantité,
 * un prix sur plusieurs rangs : elle fait plus de 200 px sur son téléphone, et
 * la première version de cette suite, qui glissait de 300 px « à l'œil », posait
 * la ligne devant sa voisine au lieu de derrière. Les deux lignes sont mises au
 * milieu de l'écran, loin des bords où la page défile d'elle-même.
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
  await page.evaluate(
    ([i, j]) => {
      const ps = document.querySelectorAll("[data-glisser-ligne]");
      const [ra, rb] = [ps[i]!.getBoundingClientRect(), ps[j]!.getBoundingClientRect()];
      scrollBy(0, (ra.top + ra.bottom + rb.top + rb.bottom) / 4 - innerHeight / 2);
    },
    [a, b]
  );
  await page.waitForTimeout(200);
  const centre = async (rang: number) => {
    const r = (await places.nth(rang).boundingBox())!;
    return r.y + r.height / 2;
  };
  const dy = (await centre(b)) - (await centre(a)) + (cote === "dessous" ? 30 : -30);
  const u = (await places.nth(a).locator("span", { hasText: /^Unité$/ }).first().boundingBox())!;
  return { x: Math.round(u.x + 40), y: Math.round(u.y + u.height / 2), dy };
}

const soulevees = (page: Page) =>
  page.locator("[data-glisser-carte]").evaluateAll((c) => c.filter((e) => (e as HTMLElement).style.transform.includes("scale(1.025)")).length);

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();
  await seConnecter(page);
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', `Mme Glisser ${Date.now()}`);
  const chantierId = await creerPuisFiche(page);
  const url = `${BASE}/chantiers/${chantierId}/devis-complet`;
  await poserLeDevis(chantierId);
  await page.goto(url, { waitUntil: "networkidle" });

  await cas("SA PHRASE : la ligne du milieu, tenue puis glissée vers le haut, passe en tête", async () => {
    const t = await trajet(page, "Débroussaillage", "Taille", "dessus");
    await page.mouse.move(t.x, t.y);
    await page.mouse.down();
    await page.waitForTimeout(700);
    assert.equal(await soulevees(page), 1, "la ligne ne s'est pas soulevée");
    const pas = Math.ceil(Math.abs(t.dy) / 20);
    for (let k = 1; k <= pas; k++) {
      await page.mouse.move(t.x, t.y + (t.dy * k) / pas);
      await page.waitForTimeout(30);
    }
    await page.mouse.up();
    const lignes = await attendreLaBase(chantierId, "Débroussaillage Taille Évacuation Charmilles");
    assert.equal(ordre(lignes), "Débroussaillage Taille Évacuation Charmilles");
    assert.equal(lignes[0]!.taux_tva, null, "rester dans sa TVA a changé son taux");
  });

  await cas("un doigt qui part tout de suite ne soulève rien", async () => {
    const p = await prise(page, "Taille");
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    for (let k = 1; k <= 10; k++) await page.mouse.move(p.x, p.y + k * 20);
    await page.waitForTimeout(700);
    await page.mouse.up();
    await page.waitForTimeout(800);
    assert.equal(ordre(await enBase(chantierId)), "Débroussaillage Taille Évacuation Charmilles");
  });

  // **La description est une case mise en forme, pas une `<textarea>`**
  // (8 décembre 2026, `DescriptionMiseEnForme`). Le geste ne la reconnaissait
  // pas comme un champ : à la souris il retenait l'appui, la case ne prenait
  // pas la main et le prix qu'on venait de taper ne partait jamais ; au doigt,
  // un appui long pour choisir des mots soulevait la ligne.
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

  await cas("LA B : glissée jusque dans la TVA à 10 %, elle en prend le taux, et les totaux suivent", async () => {
    const t = await trajet(page, "Évacuation", "Charmilles", "dessous");
    await page.mouse.move(t.x, t.y);
    await page.mouse.down();
    await page.waitForTimeout(700);
    const pas = Math.ceil(Math.abs(t.dy) / 20);
    for (let k = 1; k <= pas; k++) {
      await page.mouse.move(t.x, t.y + (t.dy * k) / pas);
      await page.waitForTimeout(30);
    }
    // Passée dans l'autre TVA, l'écran a recréé la ligne dans l'autre bloc :
    // c'est la nouvelle qui doit suivre le doigt, pas l'ancienne, détachée.
    assert.equal(await soulevees(page), 1, "dans l'autre TVA, la ligne ne suit plus le doigt");
    const defile = await page.evaluate(() => scrollY);
    await page.mouse.up();
    // Comme sur la planche : elle s'éclaire là où il l'a lâchée, et la page reste où il regarde.
    await page.waitForTimeout(600);
    const eclat = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("[data-arrivee^='ligne:']")]
        .filter((e) => e.getAnimations().length > 0)
        .map((e) => (e.closest("[data-glisser-ligne]")?.querySelector("[data-fs-zone]") as HTMLElement | null)?.innerText.split(" ")[0])
    );
    assert.deepEqual(eclat, ["Évacuation"], "la ligne passée dans l'autre TVA ne s'est pas éclairée");
    assert.equal(await page.evaluate(() => scrollY), defile, "la page a bougé sous la ligne posée");
    const lignes = await attendreLaBase(chantierId, "Débroussaillage Taille Charmilles Évacuation");
    assert.equal(ordre(lignes), "Débroussaillage Taille Charmilles Évacuation");
    assert.equal(lignes[3]!.taux_tva, "10.00", "la ligne n'a pas pris le taux de sa nouvelle TVA");
    // 880 € à 20 %, 390 + 180 = 570 € à 10 %.
    const corps = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    assert.match(corps, /176,00/, "la TVA à 20 % n'a pas suivi");
    assert.match(corps, /57,00/, "la TVA à 10 % n'a pas suivi");
  });

  await cas("au rechargement, tout est où il l'a lâché", async () => {
    await page.goto(url, { waitUntil: "networkidle" });
    const affiches = await page.locator('[role="textbox"][aria-label^="Description"]').evaluateAll((t) => t.map((e) => (e as HTMLElement).innerText.split(" ")[0]).join(" "));
    assert.equal(affiches, "Débroussaillage Taille Charmilles Évacuation");
  });

  await cas("tenue sans glisser, elle ouvre toujours « Déplacer cette ligne »", async () => {
    const p = await prise(page, "Taille");
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await page.waitForTimeout(700);
    assert.equal(await page.getByText("Déplacer cette ligne").count(), 1, "la feuille ne s'est pas ouverte");
    await page.getByRole("button", { name: "Annuler" }).last().click();
    await page.waitForTimeout(400);
    assert.equal(ordre(await enBase(chantierId)), "Débroussaillage Taille Charmilles Évacuation", "tenir sans glisser a déplacé la ligne");
  });
  await contexte.close();

  // ─── Au doigt, sur l'écran de son iPhone ───────────────────────────────
  // Le piège propre au téléphone : le doigt qui bouge fait défiler la page au
  // lieu de déplacer la ligne. Chromium rejoue les touchers comme Safari les
  // reçoit (`Input.dispatchTouchEvent`), défilement compris.
  const telephone = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const doigt = await telephone.newPage();
  await seConnecter(doigt);
  await poserLeDevis(chantierId);
  await doigt.goto(url, { waitUntil: "networkidle" });
  const cdp = await telephone.newCDPSession(doigt);
  const toucher = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const defilement = () => doigt.evaluate(() => scrollY);

  await cas("AU DOIGT : un glissé rapide fait défiler la page, il ne déplace rien", async () => {
    const p = await prise(doigt, "Débroussaillage");
    const avant = await defilement();
    await toucher("touchStart", p.x, p.y);
    for (let k = 1; k <= 10; k++) {
      await toucher("touchMove", p.x, p.y - k * 15);
      await doigt.waitForTimeout(16);
    }
    await toucher("touchEnd");
    await doigt.waitForTimeout(800);
    assert.notEqual(await defilement(), avant, "la page n'a pas défilé");
    assert.equal(ordre(await enBase(chantierId)), "Taille Débroussaillage Évacuation Charmilles");
  });

  await cas("AU DOIGT : tenue puis glissée, la ligne monte et la page ne bouge pas", async () => {
    const t = await trajet(doigt, "Débroussaillage", "Taille", "dessus");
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
    const lignes = await attendreLaBase(chantierId, "Débroussaillage Taille Évacuation Charmilles");
    assert.equal(pendant, avant, "la page a défilé sous la ligne tenue");
    assert.equal(ordre(lignes), "Débroussaillage Taille Évacuation Charmilles");
  });

  // **Sa plainte du 24 décembre 2026 :** *« c'est pas fluide et souvent ça bug,
  // elle freeze et reste bloquée sur la dernière ligne »*. Passée dans l'autre
  // TVA, la ligne est recréée ; le toucher, lui, reste adressé à l'ancienne,
  // détachée, et ses mouvements ne remontaient plus au tableau. La ligne restait
  // en l'air au bout du devis, rien ne s'écrivait, et plus aucune ligne ne se
  // soulevait ensuite. La souris (plus haut) ne le voyait pas : elle s'écoute
  // sur la page entière. Et au passage, la page sautait d'une ligne sous le
  // doigt (`overflow-anchor`).
  await cas("AU DOIGT : glissée jusque dans la TVA à 10 %, elle se pose, s'écrit, et la suivante se soulève encore", async () => {
    // **La ligne tenue dépasse en haut de l'écran.** C'est là que Chrome
    // s'ancre : sur la ligne même qu'on tient, recréée dans l'autre TVA, d'où
    // le saut. Mesuré par une sonde : la ligne à 5 px sous le haut, la page
    // sautait de 239 px ; à 0 px, rien. Sur son iPhone, où une ligne fait près
    // de 470 px, c'est le cas ordinaire. On la tient donc par « Prix unitaire
    // HT », posé juste sous la bande du haut où la page défile d'elle-même
    // (`BORD_PX`) : son haut passe au-dessus de l'écran, et le doigt finit dans
    // l'écran (quatrième batterie commune, 25 décembre 2026).
    const { dy } = await trajet(doigt, "Évacuation", "Charmilles", "dessous");
    const tenue = doigt.locator("[data-glisser-ligne]").filter({ has: doigt.locator("[data-fs-zone]", { hasText: /^Évacuation/ }) });
    const prix = tenue.locator("span", { hasText: /^prix unitaire ht$/i }).first();
    const avantDePlacer = (await prix.boundingBox())!;
    await doigt.evaluate((d) => scrollBy(0, d), avantDePlacer.y + avantDePlacer.height / 2 - (BORD_PX + 20));
    await doigt.waitForTimeout(200);
    const b = (await prix.boundingBox())!;
    const t = { x: Math.round(b.x + 40), y: Math.round(b.y + b.height / 2), dy };
    const hautDeLaLigne = (await tenue.boundingBox())!.y;
    const hauteur = doigt.viewportSize()!.height;
    assert.ok(hautDeLaLigne < 0, `la ligne tenue ne dépasse pas en haut de l'écran (${Math.round(hautDeLaLigne)} px) : ce cas ne mesure plus le saut`);
    assert.ok(t.y + dy < hauteur, `le doigt sortirait de l'écran (${Math.round(t.y + dy)} px sur ${hauteur})`);
    const avant = await guetterLeSaut(doigt);
    await toucher("touchStart", t.x, t.y);
    await doigt.waitForTimeout(700);
    assert.equal(await soulevees(doigt), 1, "le doigt tenu n'a pas soulevé la ligne");
    const pas = Math.ceil(Math.abs(t.dy) / 15);
    for (let k = 1; k <= pas; k++) {
      await toucher("touchMove", t.x, Math.round(t.y + (t.dy * k) / pas));
      await doigt.waitForTimeout(30);
    }
    // Chrome ancrait le défilement : la ligne recréée dans l'autre TVA, il
    // remontait la page d'une hauteur de ligne sous le doigt.
    const saut = await sautDeLaPage(doigt, avant);
    await toucher("touchEnd");
    await doigt.waitForTimeout(600);
    assert.equal(saut, 0, "la page a sauté sous la ligne tenue");
    assert.equal(await soulevees(doigt), 0, "lâchée dans l'autre TVA, la ligne reste en l'air");
    const lignes = await attendreLaBase(chantierId, "Débroussaillage Taille Charmilles Évacuation");
    assert.equal(ordre(lignes), "Débroussaillage Taille Charmilles Évacuation", "la ligne n'est pas où le doigt l'a lâchée");
    assert.equal(lignes[3]!.taux_tva, "10.00", "la ligne n'a pas pris le taux de sa nouvelle TVA");

    const p = await prise(doigt, "Taille");
    await toucher("touchStart", p.x, p.y);
    await doigt.waitForTimeout(700);
    const levees = await soulevees(doigt);
    await toucher("touchEnd");
    await doigt.waitForTimeout(700);
    assert.equal(levees, 1, "après ce glissé, plus aucune ligne ne se soulève");
  });

  await navigateur.close();
  await pool.end();
  if (echecs > 0) {
    console.error(`\n✗ ${echecs} cas en échec`);
    process.exit(1);
  }
  console.log("\n✓ Tenue, glissée, lâchée : la ligne se pose où il l'a lâchée, à la TVA où il l'a posée.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
