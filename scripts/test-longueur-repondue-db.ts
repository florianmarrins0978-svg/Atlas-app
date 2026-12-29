import assert from "node:assert";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as brouillonsRepo from "../src/server/repositories/brouillons-informations";
import { creerTarif } from "../src/server/repositories/tarifs";
import { poserPrixGrille } from "../src/server/repositories/grille-prix";
import { listerLignesPrix } from "../src/server/repositories/lignes-prix";
import { CELLULE_HAIE } from "../src/lib/grille-prix";
import { confirmerBrouillon } from "../src/server/ai/services/brouillon-service";
import { brouillonVide } from "../src/server/ai/schemas/extraction";
import { questionsRestantes, enregistrerPrecisionsEtReprendre } from "../src/server/services/devis-depuis-dictee";
import { precisionLisible } from "../src/lib/questions-chiffrage";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

// **La longueur qu'il répond à « Avant de chiffrer » est la quantité de sa haie.**
//
// Vu le 28 décembre 2026, en refigeant la visite guidée : il dicte « taille de
// la haie de thuyas », l'écran lui demande « Quelle longueur ? », il répond 25.
// Son tarif « Taille de haie de thuyas, 12 € le ml » sortait sur le devis
// « 1 × 12 € » : la réponse se rangeait dans les mesures du travail, que seule
// sa grille lisait, et la quantité de la ligne restait celle d'un forfait.
//
// La règle pure est éprouvée sans base (`test-quantite-commerciale.ts`). Ce que
// cette suite tient, depuis le geste (sa réponse envoyée) jusqu'à la ligne
// écrite en base sous `atlas_app` : chaque chemin d'un prix de haie garde ses
// 25 ml, et ce qu'il a dicté sans question ne bouge pas.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

type Ctx = { entrepriseId: string; utilisateurId: string };

async function entreprise(nom: string): Promise<Ctx> {
  const { entreprise: e, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom },
    { email: `longueur-${nom.toLowerCase().replace(/\W+/g, "-")}-${Date.now()}@t.test` }
  );
  return { entrepriseId: e.id, utilisateurId };
}

/** Le chantier dicté, confirmé : ce que l'écran a quand il pose ses questions. */
async function haieDictee(ctx: Ctx, quantite: string | null = null, unite: string | null = null, avecLeRamassage = false) {
  const c = await chantiersRepo.creerChantier(ctx, { nom: "La haie" });
  await brouillonsRepo.enregistrerGeneration(
    ctx,
    c.id,
    {
      ...brouillonVide(),
      prestations: [
        { libelle: "Taille de la haie de thuyas", description: null, quantite, unite, nature: "haie", espece: "thuya", aConfirmer: false },
        ...(avecLeRamassage
          ? [{ libelle: "Ramassage des déchets verts", description: null, quantite: null, unite: null, nature: "evacuation", espece: null, aConfirmer: false }]
          : []),
      ],
    },
    "dictée"
  );
  assert.ok((await confirmerBrouillon(ctx, c.id)).succes);
  return c.id;
}

/** Il répond à la question de longueur comme l'écran l'envoie (`DevisDepuisDictee.valider`). */
async function repondreLaLongueur(ctx: Ctx, chantierId: string, valeur: string) {
  const questions = await questionsRestantes(ctx, chantierId, []);
  const longueur = questions.find((q) => q.id.startsWith("haie.longueur"));
  assert.ok(longueur, `la longueur n'est pas demandée ; questions : ${questions.map((q) => q.id).join(", ") || "aucune"}`);
  const r = await enregistrerPrecisionsEtReprendre(ctx, chantierId, [
    { sujet: longueur!.id, libellePrestation: longueur!.libellePrestation, valeur, lisible: precisionLisible(longueur!, valeur) },
  ]);
  assert.equal(r.statut, "prepare", `la préparation n'a pas abouti : ${JSON.stringify(r)}`);
}

async function laLigne(ctx: Ctx, chantierId: string) {
  const lignes = await listerLignesPrix(ctx, chantierId);
  assert.equal(lignes.length, 1, `lignes : ${lignes.map((l) => l.libelle).join(" | ")}`);
  const l = lignes[0];
  return { quantite: Number(l.quantite), unite: l.unite, prixUnitaire: Number(l.prixUnitaire), montant: Number(l.montant) };
}

async function main() {
  await nettoyerBase();

  await test("SON TARIF AU ML : 25 ml répondus font 25 × 12 € = 300 €, plus « 1 × 12 € »", async () => {
    const A = await entreprise("Tarif");
    await creerTarif(A, { intitule: "Taille de haie de thuyas", prix: "12", unite: "ml" });
    const c = await haieDictee(A);
    await repondreLaLongueur(A, c, "25");
    assert.deepStrictEqual(await laLigne(A, c), { quantite: 25, unite: "ml", prixUnitaire: 12, montant: 300 });
  });

  // **Vu le 28 décembre 2026, en refigeant la visite guidée** : le ramassage suit
  // la haie sur sa ligne (sa règle du 7 août), et la ligne sortait à 1 × 12 €.
  await test("HAIE ET RAMASSAGE SUR UNE LIGNE : son tarif au ml × les 25 ml de la haie = 300 €", async () => {
    const A = await entreprise("Reunie");
    await creerTarif(A, { intitule: "Taille de haie de thuyas", prix: "12", unite: "ml" });
    await creerTarif(A, { intitule: "Ramassage des déchets verts", prix: "90", unite: "forfait" });
    const c = await haieDictee(A, null, null, true);
    await repondreLaLongueur(A, c, "25");
    const lignes = await listerLignesPrix(A, c);
    assert.equal(lignes.length, 1, `le ramassage a fait sa ligne : ${lignes.map((l) => l.libelle).join(" | ")}`);
    assert.deepStrictEqual(await laLigne(A, c), { quantite: 25, unite: "ml", prixUnitaire: 12, montant: 300 });
  });

  await test("SA GRILLE AU ML : le chemin qui marchait garde ses 25 ml", async () => {
    const A = await entreprise("Grille");
    assert.deepStrictEqual(await poserPrixGrille(A, "haie", CELLULE_HAIE, "15"), { ok: true });
    const c = await haieDictee(A);
    await repondreLaLongueur(A, c, "25");
    assert.deepStrictEqual(await laLigne(A, c), { quantite: 25, unite: "ml", prixUnitaire: 15, montant: 375 });
  });

  await test("SANS AUCUN PRIX : la ligne à chiffrer porte ses 25 ml, pour qu'il pose son prix sur la bonne mesure", async () => {
    const A = await entreprise("Sans prix");
    const c = await haieDictee(A);
    await repondreLaLongueur(A, c, "25");
    const l = await laLigne(A, c);
    assert.deepStrictEqual({ quantite: l.quantite, unite: l.unite, montant: l.montant }, { quantite: 25, unite: "ml", montant: 0 });
  });

  // **La revue des oublis du 28 décembre 2026** : la ligne réunie gardait « 1 »
  // quand aucun prix ne la chiffrait, alors que son tarif, posé ensuite, se
  // multiplie par les 25 ml de la haie (`mesureDuTravail`).
  await test("HAIE ET RAMASSAGE SANS AUCUN PRIX : la ligne réunie à chiffrer porte les 25 ml de la haie", async () => {
    const A = await entreprise("Reunie sans prix");
    const c = await haieDictee(A, null, null, true);
    await repondreLaLongueur(A, c, "25");
    const l = await laLigne(A, c);
    assert.deepStrictEqual({ quantite: l.quantite, unite: l.unite, montant: l.montant }, { quantite: 25, unite: "ml", montant: 0 });
  });

  await test("DICTÉE AVEC SA LONGUEUR : aucune question, et ses 20 ml dictés font la ligne", async () => {
    const A = await entreprise("Dictee");
    await creerTarif(A, { intitule: "Taille de haie de thuyas", prix: "12", unite: "ml" });
    const c = await haieDictee(A, "20", "ml");
    const questions = await questionsRestantes(A, c, []);
    assert.ok(!questions.some((q) => q.id.startsWith("haie.longueur")), "la longueur dictée est redemandée");
    const r = await enregistrerPrecisionsEtReprendre(A, c, []);
    assert.equal(r.statut, "prepare");
    assert.deepStrictEqual(await laLigne(A, c), { quantite: 20, unite: "ml", prixUnitaire: 12, montant: 240 });
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  await fermerLimiteur();
  await pool.end();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
