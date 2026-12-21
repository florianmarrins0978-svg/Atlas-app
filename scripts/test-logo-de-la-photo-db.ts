import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as logosRepo from "../src/server/repositories/logos-documents";
import { placesDeLaPhoto, type CadreDeLaPage } from "../src/lib/logo-de-la-photo";
import type { PagesDuFond } from "../src/lib/places-du-papier";
import { nettoyerBase, prouverIdentite } from "./_test-db";

/**
 * « PRENDRE CE LOGO », EN BASE (sa planche du 16 décembre 2026,
 * `appli/soignee/photo-reprend-le-logo.html`).
 *
 * `test-logo-de-la-photo.ts` tient la découpe et les places, sans base. Celle-ci
 * tient ce qu'aucune règle pure ne voit : le logo, sa place et le fond écrits
 * ENSEMBLE sous `atlas_app` (`prendreLeLogoDUnePhoto`), les fichiers rendus à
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

const SIEN = { storageKey: "entreprises/essai/logo/sien.png", mime: "image/png" };
const NEUF = { storageKey: "entreprises/essai/logo/de-la-photo.png", mime: "image/png" };
const FOND = { storageKey: "entreprises/essai/fond/image.jpg", mime: "image/jpeg" };
const CADRE_LOGO: CadreDeLaPage = [0.06, 0.04, 0.29, 0.16];
const CADRE_FOND: CadreDeLaPage = [0.15, 0.3, 0.85, 0.7];
const SES_PAGES: PagesDuFond = { document: true, conditions: false, retractation: false };

async function main() {
  console.log("=== « Prendre ce logo », en base ===\n");

  await essai("le logo de la photo remplace le sien, à la place qu'elle montre, et l'ancien fichier est rendu à effacer", async () => {
    await nettoyerBase();
    const ctx = await monter("Photo du logo");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { logo: SIEN });
    const anciens = await logosRepo.prendreLeLogoDUnePhoto(ctx, NEUF, false, (lues) => placesDeLaPhoto(lues, 2, CADRE_LOGO, null));
    assert.deepEqual(anciens, [SIEN.storageKey], "le fichier à effacer");
    const lu = await logosRepo.sesLogos(ctx);
    assert.equal(lu.logos[0]?.cle, NEUF.storageKey, "le logo en base n'est pas celui de la photo");
    assert.deepEqual(lu.places?.tete, placesDeLaPhoto(null, 2, CADRE_LOGO, null).tete, "la place écrite n'est pas celle de la photo");
    assert.equal(lu.places?.fond, undefined, "un fond est apparu sans que la photo en montre");
  });

  await essai("le fond pris avec : son image propre part, le fond porte le logo, et ses pages restent les siennes", async () => {
    await nettoyerBase();
    const ctx = await monter("Photo du fond");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { logo: SIEN });
    const avant = placesDeLaPhoto(null, 2, CADRE_LOGO, CADRE_FOND);
    await logosRepo.poserLImageDuFond(ctx, FOND, () => ({ ...avant, fond: { ...avant.fond!, autre: true, pages: SES_PAGES } }));
    const anciens = await logosRepo.prendreLeLogoDUnePhoto(ctx, NEUF, true, (lues) => placesDeLaPhoto(lues, 2, CADRE_LOGO, CADRE_FOND));
    assert.deepEqual([...anciens].sort(), [FOND.storageKey, SIEN.storageKey].sort(), "les fichiers à effacer");
    const lu = await logosRepo.sesLogos(ctx);
    assert.equal(lu.fond, null, "son image de fond est restée");
    assert.equal(lu.places?.fond?.autre, false, "le fond ne porte pas le logo");
    assert.deepEqual(lu.places?.fond?.pages, SES_PAGES, "les pages qu'il avait choisies ont changé");
  });

  await essai("sans fond sur la photo, son image de fond reste, et seul l'ancien logo est rendu à effacer", async () => {
    await nettoyerBase();
    const ctx = await monter("Photo sans fond");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { logo: SIEN });
    await logosRepo.poserLImageDuFond(ctx, FOND, (p) => p);
    const anciens = await logosRepo.prendreLeLogoDUnePhoto(ctx, NEUF, false, (lues) => placesDeLaPhoto(lues, 2, CADRE_LOGO, null));
    assert.deepEqual(anciens, [SIEN.storageKey]);
    assert.equal((await logosRepo.sesLogos(ctx)).fond, FOND.storageKey, "son image de fond a été retirée");
  });

  await essai("le même fichier pris deux fois n'est pas rendu à effacer : la ligne pointerait vers un fichier parti", async () => {
    await nettoyerBase();
    const ctx = await monter("Deux fois");
    await logosRepo.prendreLeLogoDUnePhoto(ctx, NEUF, false, (lues) => placesDeLaPhoto(lues, 2, CADRE_LOGO, null));
    const anciens = await logosRepo.prendreLeLogoDUnePhoto(ctx, NEUF, false, (lues) => placesDeLaPhoto(lues, 2, CADRE_LOGO, null));
    assert.deepEqual(anciens, []);
    assert.equal((await logosRepo.sesLogos(ctx)).logos[0]?.cle, NEUF.storageKey);
  });

  await essai("une autre entreprise ne pose rien chez lui", async () => {
    await nettoyerBase();
    const a = await monter("A");
    const b = await monter("B");
    await entreprisesRepo.mettreAJourEntreprise(a, { logo: SIEN });
    await logosRepo.prendreLeLogoDUnePhoto(b, NEUF, true, (lues) => placesDeLaPhoto(lues, 2, CADRE_LOGO, CADRE_FOND));
    const chezA = await logosRepo.sesLogos(a);
    assert.equal(chezA.logos[0]?.cle, SIEN.storageKey, "le logo de A a changé");
    assert.equal(chezA.places, null, "les places de A ont été écrites");
    assert.equal((await logosRepo.sesLogos(b)).logos[0]?.cle, NEUF.storageKey, "B n'a pas son logo");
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
