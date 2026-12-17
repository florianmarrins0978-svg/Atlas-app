import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as prestationsRepo from "../src/server/repositories/prestations";
import { listerLignesPrix } from "../src/server/repositories/lignes-prix";
import { lireGrillePrix, poserPrixGrille, prixConnusDe } from "../src/server/repositories/grille-prix";
import { preparerPropositionPrix } from "../src/server/chiffrage/proposition-prix";
import { appliquerPropositionPrix } from "../src/server/chiffrage/appliquer-proposition";
import { apprendrePrixGrille } from "../src/server/services/apprendre-grille";
import { nettoyerBase } from "./_test-db";

// **Un prix de haie par essence, par le chemin qu'il emprunte — 15 décembre 2026.**
//
// *« Photinia, 15 € du mètre linéaire. Et puis si un jour je fais un devis avec
// une haie de thuya, il peut me proposer le prix de Photinia. Mais si moi je
// change et que je mets 20 €, il recréera une catégorie, thuya c'est 20 € le
// mètre linéaire. »*
//
// La règle pure vit dans `test-haie-par-essence.ts`. Cette suite joue SA
// séquence (`CLAUDE.md` §5 quater) : la proposition écrit la ligne du devis,
// il change le prix sur la ligne, l'apprentissage range, et le devis suivant
// propose. Elle entre par l'identifiant de la ligne, comme l'action
// `modifierLigne` : c'est lui qui donne les travaux de la ligne, donc
// l'essence. Un apprentissage éprouvé sans lui ne verrait jamais l'essence.

let reussites = 0;
let echecs = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    reussites++;
  } catch (err) {
    console.error(`❌ ${nom}\n   ${err instanceof Error ? err.message : err}`);
    echecs++;
  }
}

type Ctx = { entrepriseId: string; utilisateurId: string };

/** Un chantier de haie, tel que la dictée le laisse : nature, essence, longueur en colonne. */
async function chantierDeHaie(ctx: Ctx, espece: string | null, metres: number) {
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: `Haie ${espece ?? "sans essence"} ${metres} ml` });
  await prestationsRepo.ajouterPrestation(
    ctx,
    chantier.id,
    espece ? `Taille de haie de ${espece} (${metres} ml)` : `Taille de haie (${metres} ml)`,
    { nature: "haie", espece, quantite: `${metres}.00`, unite: "ml" }
  );
  return chantier;
}

/** La ligne de haie que la proposition a écrite sur le devis. */
async function ligneDeHaie(ctx: Ctx, chantierId: string) {
  await appliquerPropositionPrix(ctx, chantierId);
  const haie = (await listerLignesPrix(ctx, chantierId)).find((l) => /haie/i.test(l.libelle));
  assert.ok(haie, "la proposition n'a écrit aucune ligne de haie");
  return haie;
}

/** Son geste : il écrit un montant sur la ligne, et l'apprentissage suit (`modifierLigne`). */
async function ilEcrit(ctx: Ctx, chantierId: string, ligne: { id: string; libelle: string }, montant: string) {
  await apprendrePrixGrille(ctx, chantierId, { id: ligne.id, libelle: ligne.libelle, montant });
}

/** Ce que le devis dit du prix de la haie. */
async function calculDeLaHaie(ctx: Ctx, chantierId: string) {
  const p = await preparerPropositionPrix(ctx, chantierId);
  assert.ok(p, "aucune proposition");
  const haie = p.lignes.find((l) => /haie/i.test(l.libelle));
  assert.ok(haie, "aucune ligne de haie proposée");
  const detail = p.explication.calcul.map((c) => c.detail).join(" ");
  return { montant: haie.montant, detail };
}

async function main() {
  await nettoyerBase();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Haies" },
    { email: "haies@test.local", nom: "Le patron" }
  );
  const A: Ctx = { entrepriseId: entreprise.id, utilisateurId };
  // Un prix général venu d'un devis d'avant : le cas de sa base le 15 décembre.
  await poserPrixGrille(A, "haie", "ml", "12", "devis");

  console.log("\n=== Son exemple, dans l'ordre ===\n");

  await test("15 € écrits sur une haie de photinia : la catégorie Photinia naît, et le général suit", async () => {
    const chantier = await chantierDeHaie(A, "photinia", 20);
    const ligne = await ligneDeHaie(A, chantier.id);
    await ilEcrit(A, chantier.id, ligne, "300.00");
    const connus = await prixConnusDe(A, "haie");
    assert.equal(connus.get("ml|Photinia"), "15.00", `Photinia : ${connus.get("ml|Photinia")}`);
    assert.equal(connus.get("ml"), "15.00", "le général n'a pas pris le dernier prix pratiqué");
  });

  await test("une haie de thuya se voit proposer 15 €, et le devis dit que c'est un prix emprunté", async () => {
    const chantier = await chantierDeHaie(A, "thuya", 10);
    const { montant, detail } = await calculDeLaHaie(A, chantier.id);
    assert.equal(montant, "150.00");
    assert.match(detail, /Thuya n'a pas encore le sien/, `calcul : ${detail}`);
  });

  await test("il change pour 20 € : la catégorie Thuya naît, Photinia ne bouge pas", async () => {
    const chantier = await chantierDeHaie(A, "thuya", 10);
    const ligne = await ligneDeHaie(A, chantier.id);
    await ilEcrit(A, chantier.id, ligne, "200.00");
    const connus = await prixConnusDe(A, "haie");
    assert.equal(connus.get("ml|Thuya"), "20.00");
    assert.equal(connus.get("ml|Photinia"), "15.00", "Photinia a été réécrit par un devis de thuya");
  });

  await test("le photinia suivant reprend SON prix, pas le dernier pratiqué", async () => {
    const chantier = await chantierDeHaie(A, "photinia", 10);
    const { montant, detail } = await calculDeLaHaie(A, chantier.id);
    assert.equal(montant, "150.00", `photinia à ${montant} : le prix du thuya a servi`);
    assert.match(detail, /catégorie Photinia/, `calcul : ${detail}`);
  });

  await test("« thuyas » au pluriel retrouve la catégorie Thuya, sans en créer une seconde", async () => {
    const chantier = await chantierDeHaie(A, "thuyas", 10);
    const { montant } = await calculDeLaHaie(A, chantier.id);
    assert.equal(montant, "200.00");
    const ligne = await ligneDeHaie(A, chantier.id);
    await ilEcrit(A, chantier.id, ligne, "220.00");
    const essences = [...(await prixConnusDe(A, "haie")).keys()].filter((c) => c.startsWith("ml|"));
    assert.deepEqual(essences.sort(), ["ml|Photinia", "ml|Thuya"]);
    assert.equal((await prixConnusDe(A, "haie")).get("ml|Thuya"), "22.00");
  });

  console.log("\n=== Ce qu'il décide à la main ===\n");

  await test("un général posé à la main ne bouge plus, les catégories continuent d'apprendre", async () => {
    await poserPrixGrille(A, "haie", "ml", "18", "saisi");
    const chantier = await chantierDeHaie(A, "laurier", 10);
    const ligne = await ligneDeHaie(A, chantier.id);
    assert.equal(ligne.montant, "180.00", "le laurier n'a pas emprunté le général posé à la main");
    await ilEcrit(A, chantier.id, ligne, "250.00");
    const connus = await prixConnusDe(A, "haie");
    assert.equal(connus.get("ml"), "18.00", "un devis a réécrit le général qu'il avait posé");
    assert.equal(connus.get("ml|Laurier"), "25.00");
  });

  await test("les réglages lisent chaque catégorie par son nom", async () => {
    const cases = (await lireGrillePrix(A)).filter((c) => c.nature === "haie");
    const noms = cases.map((c) => c.cellule.libelle).sort();
    assert.deepEqual(noms, ["Laurier", "Photinia", "Prix du mètre linéaire", "Thuya"]);
  });

  await test("effacer le prix d'une catégorie la retire, et l'essence retombe sur le général", async () => {
    await poserPrixGrille(A, "haie", "ml|Laurier", "", "saisi");
    assert.equal((await prixConnusDe(A, "haie")).get("ml|Laurier"), undefined);
    const chantier = await chantierDeHaie(A, "laurier", 10);
    const { montant } = await calculDeLaHaie(A, chantier.id);
    assert.equal(montant, "180.00");
  });

  await test("une clé mal formée venue d'un navigateur n'écrit rien", async () => {
    await poserPrixGrille(A, "haie", "ml|photinia", "99", "saisi");
    await poserPrixGrille(A, "grumes", "ml|Photinia", "99", "saisi");
    const toutes = await lireGrillePrix(A);
    assert.ok(!toutes.some((c) => c.prix === "99.00"), "une clé hors règle a écrit un prix");
  });

  // Vague 2 des doublons (17 décembre 2026) : le prix au mètre se divisait en
  // virgule flottante, 1,13 € pour 2 m s'apprenait 0,56 €.
  await test("le prix au mètre appris se divise en décimal exact : 1,13 € pour 2 m, 0,57 €", async () => {
    const chantier = await chantierDeHaie(A, "photinia", 2);
    const ligne = await ligneDeHaie(A, chantier.id);
    await ilEcrit(A, chantier.id, ligne, "1.13");
    assert.equal((await prixConnusDe(A, "haie")).get("ml|Photinia"), "0.57");
  });

  console.log(`\n${reussites} réussite(s), ${echecs} échec(s).`);
  if (echecs > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
