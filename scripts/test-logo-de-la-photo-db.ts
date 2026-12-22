import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { placesDeLaPhoto, type CadreDeLaPage } from "../src/lib/logo-de-la-photo";
import { avecLeLogoDeLaPhoto } from "../src/lib/reglages-du-papier";
import type { PagesDuFond } from "../src/lib/places-du-papier";
import { nettoyerBase, prouverIdentite } from "./_test-db";
import { habiller, relire } from "./_allures";

/**
 * « PRENDRE CE LOGO », EN BASE (sa planche du 16 décembre 2026,
 * `appli/soignee/photo-reprend-le-logo.html`).
 *
 * `test-logo-de-la-photo.ts` tient la découpe et les places, sans base. Celle-ci
 * tient ce qu'aucune règle pure ne voit : le logo, sa place et le fond écrits
 * ENSEMBLE sous `atlas_app` (`reglerUnDocument`), les fichiers rendus à
 * effacer après l'écriture et eux seuls, et une autre entreprise qui ne touche
 * à rien. La session 3 l'avait noté « à faire avant main » ; écrite à la
 * fusion du 21 décembre 2026, avant la batterie commune.
 */

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

type Ctx = { utilisateurId: string; entrepriseId: string; sessionId: string };

async function monter(nom: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom },
    { email: `photo-logo-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  return { utilisateurId, entrepriseId: entreprise.id, sessionId: await prouverIdentite(utilisateurId) };
}

const SIEN = { cle: "entreprises/essai/logo/sien.png", mime: "image/png" };
const NEUF = { cle: "entreprises/essai/logo/de-la-photo.png", mime: "image/png" };
const FOND = { cle: "entreprises/essai/fond/image.jpg", mime: "image/jpeg" };
const CADRE_LOGO: CadreDeLaPage = [0.06, 0.04, 0.29, 0.16];
const CADRE_FOND: CadreDeLaPage = [0.15, 0.3, 0.85, 0.7];
const SES_PAGES: PagesDuFond = { document: true, conditions: false, retractation: false };

/** « Prendre ce logo » sur le devis et la facture, puis « Valider » : les fichiers à effacer. */
const prendre = async (ctx: Ctx, fond: CadreDeLaPage | null) =>
  (await habiller(ctx, (r) => avecLeLogoDeLaPhoto(r, NEUF, { largeur: 200, hauteur: 100 }, CADRE_LOGO, fond)))?.aEffacer;

async function main() {
  console.log("=== « Prendre ce logo », en base ===\n");

  await essai("le logo de la photo remplace le sien, à la place qu'elle montre, et l'ancien fichier est rendu à effacer", async () => {
    await nettoyerBase();
    const ctx = await monter("Photo du logo");
    await habiller(ctx, { logos: [{ id: null, ...SIEN }] });
    const anciens = await prendre(ctx, null);
    assert.deepEqual(anciens, [SIEN.cle], "le fichier à effacer");
    const lu = await relire(ctx);
    assert.equal(lu.logos[0]?.cle, NEUF.cle, "le logo en base n'est pas celui de la photo");
    assert.deepEqual(lu.places?.tete, placesDeLaPhoto(null, 2, CADRE_LOGO, null).tete, "la place écrite n'est pas celle de la photo");
    assert.equal(lu.places?.fond, undefined, "un fond est apparu sans que la photo en montre");
  });

  await essai("le fond pris avec : son image propre part, le fond porte le logo, et ses pages restent les siennes", async () => {
    await nettoyerBase();
    const ctx = await monter("Photo du fond");
    await habiller(ctx, { logos: [{ id: null, ...SIEN }] });
    const avant = placesDeLaPhoto(null, 2, CADRE_LOGO, CADRE_FOND);
    await habiller(ctx, { fond: FOND, places: { ...avant, fond: { ...avant.fond!, autre: true, pages: SES_PAGES } } });
    const anciens = await prendre(ctx, CADRE_FOND);
    assert.deepEqual([...(anciens ?? [])].sort(), [FOND.cle, SIEN.cle].sort(), "les fichiers à effacer");
    const lu = await relire(ctx);
    assert.equal(lu.fond, null, "son image de fond est restée");
    assert.equal(lu.places?.fond?.autre, false, "le fond ne porte pas le logo");
    assert.deepEqual(lu.places?.fond?.pages, SES_PAGES, "les pages qu'il avait choisies ont changé");
  });

  await essai("sans fond sur la photo, son image de fond reste, et seul l'ancien logo est rendu à effacer", async () => {
    await nettoyerBase();
    const ctx = await monter("Photo sans fond");
    await habiller(ctx, { logos: [{ id: null, ...SIEN }] });
    await habiller(ctx, { fond: FOND });
    const anciens = await prendre(ctx, null);
    assert.deepEqual(anciens, [SIEN.cle]);
    assert.equal((await relire(ctx)).fond?.cle, FOND.cle, "son image de fond a été retirée");
  });

  await essai("le même fichier pris deux fois n'est pas rendu à effacer : la ligne pointerait vers un fichier parti", async () => {
    await nettoyerBase();
    const ctx = await monter("Deux fois");
    await prendre(ctx, null);
    const anciens = await prendre(ctx, null);
    assert.deepEqual(anciens, []);
    assert.equal((await relire(ctx)).logos[0]?.cle, NEUF.cle);
  });

  await essai("une autre entreprise ne pose rien chez lui", async () => {
    await nettoyerBase();
    const a = await monter("A");
    const b = await monter("B");
    await habiller(a, { logos: [{ id: null, ...SIEN }] });
    await prendre(b, CADRE_FOND);
    const chezA = await relire(a);
    assert.equal(chezA.logos[0]?.cle, SIEN.cle, "le logo de A a changé");
    assert.equal(chezA.places, null, "les places de A ont été écrites");
    assert.equal((await relire(b)).logos[0]?.cle, NEUF.cle, "B n'a pas son logo");
  });

  console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
