import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { factures } from "../src/server/db/schema";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import { avecUnLogoEnPlus, placeDuJour, type PlaceDuLogo, type PlacesDuPapier } from "../src/lib/places-du-papier";
import * as logosRepo from "../src/server/repositories/logos-documents";
import { nettoyerBase, prouverIdentite } from "./_test-db";

/**
 * LA PLACE DU LOGO, EN BASE : ce que le PDF ira y chercher (sa planche du
 * 8 décembre 2026, « Placer mon logo »).
 *
 * `test-places-du-papier.ts` tient la règle, `test-logo-a-sa-place-pdf.ts` le
 * papier. Celle-ci tient ce qu'aucune des deux ne voit : la colonne écrite
 * sous `atlas_app`, la place d'aujourd'hui écrite `null` (jamais en clair), une
 * saisie de travers qui ne lève pas, et **la place FIGÉE sur la facture le
 * jour où elle part** : une place changée ensuite ne réécrit pas une pièce
 * que le client a déjà.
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

const MAINTENANT = new Date("2026-12-09T09:00:00Z");
type Ctx = { utilisateurId: string; entrepriseId: string; sessionId: string };

async function monter(nom: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom },
    { email: `places-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  return { utilisateurId, entrepriseId: entreprise.id, sessionId: await prouverIdentite(utilisateurId) };
}

const PLACEE: PlacesDuPapier = { tete: { ...placeDuJour(400, 100), x: 300, t: 60, w: 180, a: 12, intensite: 0.5 } };

async function placesEnBase(ctx: Ctx) {
  return (await entreprisesRepo.getEntreprise(ctx))?.docPlaces ?? null;
}

async function main() {
  console.log("=== La place du logo, en base ===\n");

  await essai("une entreprise neuve n'a aucune place : son logo reste où il était", async () => {
    await nettoyerBase();
    const ctx = await monter("Neuve");
    assert.equal(await placesEnBase(ctx), null);
    assert.equal((await entreprisesRepo.allureDesDocuments(db, ctx.entrepriseId)).places, null);
  });

  await essai("une place réglée se relit telle quelle, et le PDF la reçoit", async () => {
    await nettoyerBase();
    const ctx = await monter("Placée");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { places: PLACEE });
    assert.deepEqual(await placesEnBase(ctx), PLACEE);
    assert.deepEqual((await entreprisesRepo.allureDesDocuments(db, ctx.entrepriseId)).places, PLACEE);
  });

  await essai("« Remettre le logo comme aujourd'hui » écrit null, jamais la place en clair", async () => {
    // Une place du jour écrite en clair figerait ses devis sur la taille de son
    // logo d'aujourd'hui : un logo changé demain ne reprendrait plus la sienne.
    await nettoyerBase();
    const ctx = await monter("Remise");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { places: PLACEE });
    await entreprisesRepo.mettreAJourEntreprise(ctx, { places: null });
    assert.equal(await placesEnBase(ctx), null);
  });

  await essai("une saisie de travers ne lève pas : elle retombe sur aujourd'hui", async () => {
    // Le message d'une exception d'action serveur n'atteint jamais son écran
    // (`AGENTS.md`) : le dépôt relit AVANT d'écrire, et le CHECK ne voit jamais
    // qu'un objet.
    await nettoyerBase();
    const ctx = await monter("De travers");
    const fausse = { tete: { x: "loin", t: 0, w: 10, a: 0, intensite: 1, visible: true } } as unknown as PlacesDuPapier;
    await entreprisesRepo.mettreAJourEntreprise(ctx, { places: fausse });
    assert.equal(await placesEnBase(ctx), null);
  });

  await essai("ce qui dépasse se borne, et une clé inconnue n'entre pas en base", async () => {
    await nettoyerBase();
    const ctx = await monter("Débordante");
    const brute = { tete: { ...PLACEE.tete, intensite: 7, a: 370, pirate: "x" }, autre: 1 } as unknown as PlacesDuPapier;
    await entreprisesRepo.mettreAJourEntreprise(ctx, { places: brute });
    const lu = (await placesEnBase(ctx)) as PlacesDuPapier;
    assert.ok(lu.tete, "la place bornée n'est pas en base");
    assert.equal(lu.tete.intensite, 1);
    assert.equal(lu.tete.a, 10);
    assert.deepEqual(Object.keys(lu), ["tete"]);
    assert.ok(!("pirate" in lu.tete), "une clé inconnue est entrée en base");
  });

  await essai("LA FACTURE FIGE LA PLACE du jour où elle part, et n'en change plus", async () => {
    await nettoyerBase();
    const ctx = await monter("Facturée");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { places: PLACEE });

    const client = await clientsRepo.creerClient(ctx, { nom: "Mme Grospiron", telephone: "0612345678" });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Taille de haie", adresseChantier: "5 rue des Lilas", clientId: client.id });
    await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille", "300.00");
    const v1 = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
    await devisRepo.envoyerDevis(ctx, v1.id);
    const facture = await terminerChantier(ctx, chantier.id, MAINTENANT);
    await emettreFacture(ctx, facture.id, MAINTENANT);

    // Il remet son logo comme avant, APRÈS l'envoi.
    await entreprisesRepo.mettreAJourEntreprise(ctx, { places: null });

    const enBase = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
      const [f] = await tx.select().from(factures).where(eq(factures.id, facture.id)).limit(1);
      return f;
    });
    assert.deepEqual(enBase.docPlaces, PLACEE, "la facture partie ne porte pas la place du jour de l'envoi");
  });

  await essai("une facture partie sans place porte null : la place d'avant, comme toutes les anciennes", async () => {
    await nettoyerBase();
    const ctx = await monter("Sans place");
    const client = await clientsRepo.creerClient(ctx, { nom: "M. Lambert", telephone: "0612345679" });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Tonte", adresseChantier: "1 rue Haute", clientId: client.id });
    await prixRepo.ajouterLignePrix(ctx, chantier.id, "Tonte", "120.00");
    const v1 = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
    await devisRepo.envoyerDevis(ctx, v1.id);
    const facture = await terminerChantier(ctx, chantier.id, MAINTENANT);
    await emettreFacture(ctx, facture.id, MAINTENANT);
    const enBase = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
      const [f] = await tx.select().from(factures).where(eq(factures.id, facture.id)).limit(1);
      return f;
    });
    assert.equal(enBase.docPlaces, null);
  });

  await essai("UNE ENTREPRISE NE VOIT PAS LA PLACE D'UNE AUTRE", async () => {
    await nettoyerBase();
    const a = await monter("Chez Dupont");
    const b = await monter("Chez Martin");
    await entreprisesRepo.mettreAJourEntreprise(a, { places: PLACEE });
    assert.equal(await placesEnBase(b), null, "B porte la place de A");
  });

  // ── Plusieurs logos, sa demande du 9 décembre 2026 (migration 0222) ──────
  const PLACE_DEUX: PlaceDuLogo = { ...placeDuJour(200, 100), x: 200, t: 40, w: 90 };
  const SIEN = { storageKey: "entreprises/essai/logo/sien.png", mime: "image/png" };
  const enPlus = (n: number) => ({ storageKey: `entreprises/essai/logos/${n}.png`, mime: "image/png" });
  const ajouter = (ctx: Ctx, n: number, place: PlaceDuLogo = PLACE_DEUX) =>
    logosRepo.ajouterUnLogoEnPlus(ctx, enPlus(n), (p, id) => avecUnLogoEnPlus(p, placeDuJour(400, 100), id, place));

  await essai("un logo en plus s'écrit sous atlas_app, avec sa place, après le sien", async () => {
    await nettoyerBase();
    const ctx = await monter("Deux logos");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { logo: SIEN });
    assert.equal(await ajouter(ctx, 1), true);
    const { logos, places } = await logosRepo.sesLogos(ctx);
    assert.equal(logos.length, 2);
    assert.deepEqual(logos[0], { id: null, cle: SIEN.storageKey });
    const id = logos[1].id;
    assert.ok(id, "le logo en plus n'a pas d'identifiant");
    assert.deepEqual(places?.autres?.[id], PLACE_DEUX, "sa place n'est pas en base : le PDF ne le poserait pas");
    assert.deepEqual(places?.tete, placeDuJour(400, 100), "le sien n'a pas pris la place du jour");
  });

  await essai("quatre logos au plus : le cinquième est refusé, et rien ne s'écrit", async () => {
    await nettoyerBase();
    const ctx = await monter("Quatre");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { logo: SIEN });
    for (const n of [1, 2, 3]) assert.equal(await ajouter(ctx, n), true, `le logo ${n + 1} est refusé`);
    assert.equal(await ajouter(ctx, 4), false, "un cinquième logo est entré");
    const { logos, places } = await logosRepo.sesLogos(ctx);
    assert.equal(logos.length, 4);
    assert.equal(Object.keys(places?.autres ?? {}).length, 3);
  });

  await essai("le sien retiré, le premier ajouté devient le sien, à sa place", async () => {
    await nettoyerBase();
    const ctx = await monter("Promu");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { logo: SIEN });
    await ajouter(ctx, 1);
    await ajouter(ctx, 2, { ...PLACE_DEUX, x: 320 });
    const parti = await logosRepo.retirerUnLogo(ctx, null);
    assert.equal(parti, SIEN.storageKey, "la clé à effacer n'est pas celle du sien");
    const e = await entreprisesRepo.getEntreprise(ctx);
    assert.equal(e?.logoStorageKey, enPlus(1).storageKey, "le premier ajouté n'est pas devenu le sien");
    const { logos, places } = await logosRepo.sesLogos(ctx);
    assert.equal(logos.length, 2);
    assert.deepEqual(places?.tete, PLACE_DEUX, "le promu n'a pas gardé sa place");
    assert.equal(Object.values(places?.autres ?? {})[0]?.x, 320);
  });

  await essai("un logo en plus retiré emporte sa place ; le dernier retiré rend la page d'aujourd'hui", async () => {
    await nettoyerBase();
    const ctx = await monter("Retraits");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { logo: SIEN });
    await ajouter(ctx, 1);
    const id = (await logosRepo.sesLogos(ctx)).logos[1].id as string;
    assert.equal(await logosRepo.retirerUnLogo(ctx, id), enPlus(1).storageKey);
    const apres = await logosRepo.sesLogos(ctx);
    assert.equal(apres.logos.length, 1);
    assert.equal(apres.places?.autres, undefined, "la place du logo retiré est restée");
    await logosRepo.retirerUnLogo(ctx, null);
    assert.equal(await placesEnBase(ctx), null);
    assert.equal((await entreprisesRepo.getEntreprise(ctx))?.logoStorageKey, null);
  });

  await essai("l'écran « Placer mon logo » n'écrit que les places des logos qui existent", async () => {
    await nettoyerBase();
    const ctx = await monter("Écran resté ouvert");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { logo: SIEN });
    await ajouter(ctx, 1);
    const id = (await logosRepo.sesLogos(ctx)).logos[1].id as string;
    const parti = "0f0e0d0c-0b0a-4908-8706-050403020100";
    await logosRepo.placerLesLogos(ctx, { tete: PLACEE.tete, autres: { [id]: PLACE_DEUX, [parti]: PLACE_DEUX } });
    const lu = (await placesEnBase(ctx)) as PlacesDuPapier | null;
    assert.deepEqual(Object.keys(lu?.autres ?? {}), [id], "la place d'un logo retiré est entrée en base");
  });

  await essai("UNE ENTREPRISE NE VOIT, NE CHANGE NI NE RETIRE LES LOGOS D'UNE AUTRE", async () => {
    await nettoyerBase();
    const a = await monter("Chez Dupont");
    const b = await monter("Chez Martin");
    await entreprisesRepo.mettreAJourEntreprise(a, { logo: SIEN });
    await ajouter(a, 1);
    const id = (await logosRepo.sesLogos(a)).logos[1].id as string;
    assert.equal((await logosRepo.sesLogos(b)).logos.length, 0, "B voit les logos de A");
    assert.equal(await logosRepo.retirerUnLogo(b, id), null, "B a retiré un logo de A");
    assert.equal(await logosRepo.changerUnLogoEnPlus(b, id, enPlus(9), (p) => p), null, "B a changé un logo de A");
    const chezA = await logosRepo.sesLogos(a);
    assert.equal(chezA.logos[1]?.cle, enPlus(1).storageKey, "le logo de A a bougé");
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
