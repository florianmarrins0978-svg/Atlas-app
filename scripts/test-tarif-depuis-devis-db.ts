import assert from "node:assert/strict";
import { db, pool } from "../src/server/db/client";
import { membresEntreprise, users } from "../src/server/db/schema";
import { withEntreprise } from "../src/server/db/with-entreprise";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as prestationsRepo from "../src/server/repositories/prestations";
import { ajouterLignePrix, listerLignesPrix, modifierLignePrix } from "../src/server/repositories/lignes-prix";
import { creerTarif, listerTarifs, modifierTarif, supprimerTarif } from "../src/server/repositories/tarifs";
import { preparerPropositionPrix } from "../src/server/chiffrage/proposition-prix";
import { apprendreTarif } from "../src/server/services/apprendre-tarif";
import type { Ctx } from "../src/server/repositories/context";
import { nettoyerBase } from "./_test-db";

// **Une tâche qu'elle ne connaît pas devient un tarif, par le chemin qu'il
// emprunte — 15 décembre 2026.**
//
// *« Je fais un devis, pose de pavé, et je mets 50 € du mètre carré. À chaque
// fois qu'il y a une tâche qu'elle ne connaît pas, elle crée une catégorie
// avec un prix. »*
//
// La règle pure vit dans `test-tarif-depuis-devis.ts`. Ici, SA séquence : il
// ajoute la ligne au devis, l'enregistrement la rend, l'apprentissage lit la
// ligne enregistrée (comme `modifierLigne`), et le devis suivant reprend le
// tarif par son nom, multiplié par SA quantité.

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

/** Son geste : une ligne écrite à la main sur le devis, prix et quantité tapés. */
async function ilEcrit(ctx: Ctx, chantierId: string, libelle: string, quantite: string, unite: string | null, prixUnitaire: string) {
  const neuve = await ajouterLignePrix(ctx, chantierId, libelle, "0");
  const ligne = await modifierLignePrix(ctx, neuve.id, { quantite, unite, prixUnitaire });
  assert.ok(ligne, "la ligne n'a pas été enregistrée");
  await apprendreTarif(ctx, ligne);
  return ligne;
}

const tarifNomme = async (ctx: Ctx, intitule: string) => (await listerTarifs(ctx)).filter((t) => t.intitule === intitule);

/** Le devis d'un chantier dicté : une prestation, sa quantité, son unité. */
async function devisDicte(ctx: Ctx, libelle: string, quantite: string, unite: string) {
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: libelle });
  await prestationsRepo.ajouterPrestation(ctx, chantier.id, libelle, { quantite, unite });
  const p = await preparerPropositionPrix(ctx, chantier.id);
  assert.ok(p, "aucune proposition");
  const ligne = p.lignes.find((l) => l.libelle.toLowerCase().includes(libelle.toLowerCase().slice(0, 10)));
  assert.ok(ligne, `aucune ligne pour « ${libelle} » : ${p.lignes.map((l) => l.libelle).join(", ")}`);
  return ligne;
}

async function main() {
  await nettoyerBase();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Pavés" },
    { email: "paves@test.local", nom: "Le patron" }
  );
  const A: Ctx = { entrepriseId: entreprise.id, utilisateurId };
  const chantier = await chantiersRepo.creerChantier(A, { nom: "Cour pavée" });

  console.log("\n=== Son exemple ===\n");

  await test("50 € le m² sur une pose de pavé : le tarif « Pose de pavé » naît, à 50 € le m²", async () => {
    await ilEcrit(A, chantier.id, "Pose de pavé", "30", "m²", "50");
    const [t, ...autres] = await tarifNomme(A, "Pose de pavé");
    assert.ok(t, "aucun tarif n'est né");
    assert.equal(autres.length, 0, "deux tarifs pour la même tâche");
    assert.equal(t.prix, "50.00", `prix : ${t.prix} (le total de la ligne a-t-il été pris ?)`);
    assert.equal(t.unite, "m²");
    assert.equal(t.origine, "devis");
  });

  await test("le devis suivant reprend 50 € le m², multiplié par SA surface", async () => {
    const ligne = await devisDicte(A, "Pose de pavé", "12", "m²");
    assert.equal(ligne.montant, "600.00", `montant : ${ligne.montant}`);
  });

  await test("il écrit 55 € sur une autre pose de pavé : le tarif né d'un devis suit", async () => {
    await ilEcrit(A, chantier.id, "Pose de pavé (20 m²)", "20", "m²", "55");
    const tarifs = await tarifNomme(A, "Pose de pavé");
    assert.equal(tarifs.length, 1, "une seconde catégorie est née pour le même nom");
    assert.equal(tarifs[0].prix, "55.00");
  });

  await test("un nom plus précis fait sa propre catégorie, et le devis la choisit", async () => {
    await ilEcrit(A, chantier.id, "Pose de pavé granit", "10", "m²", "80");
    assert.equal((await tarifNomme(A, "Pose de pavé granit"))[0]?.prix, "80.00");
    assert.equal((await tarifNomme(A, "Pose de pavé"))[0]?.prix, "55.00", "« Pose de pavé » a été réécrit");
    const ligne = await devisDicte(A, "Pose de pavé granit", "10", "m²");
    assert.equal(ligne.montant, "800.00", `granit à ${ligne.montant} : « Pose de pavé » a servi, ou la ligne est restée à chiffrer`);
  });

  console.log("\n=== Ce qu'il décide reste à lui ===\n");

  await test("un tarif qu'il a posé lui-même ne bouge pas", async () => {
    await creerTarif(A, { intitule: "Pose de bordures", prix: "30", unite: "ml" });
    await ilEcrit(A, chantier.id, "Pose de bordures", "10", "ml", "35");
    const [t] = await tarifNomme(A, "Pose de bordures");
    assert.equal(t.prix, "30.00", "un devis a réécrit le tarif qu'il avait posé");
  });

  await test("deux tâches apprises sur le même devis : chacune son prix, le devis ne bloque pas", async () => {
    // La garde « plusieurs tarifs » comptait TOUS les tarifs du devis : pavé
    // et bordures, chacun le sien, passaient pour deux tarifs en concurrence,
    // et le devis entier restait sans une ligne.
    const cour = await chantiersRepo.creerChantier(A, { nom: "Cour et allée" });
    await prestationsRepo.ajouterPrestation(A, cour.id, "Pose de pavé granit", { quantite: "10", unite: "m²" });
    await prestationsRepo.ajouterPrestation(A, cour.id, "Pose de bordures", { quantite: "10", unite: "ml" });
    const p = await preparerPropositionPrix(A, cour.id);
    assert.ok(p);
    assert.notEqual(p.origine, "tarifs_ambigus", `bloqué : ${p.tarifsCandidats.map((t) => t.intitule).join(", ")}`);
    assert.equal(p.lignes.find((l) => l.libelle.startsWith("Pose de pavé granit"))?.montant, "800.00");
    assert.equal(p.lignes.find((l) => l.libelle.startsWith("Pose de bordures"))?.montant, "300.00");
  });

  await test("une pose de pavé tout court, quand le granit existe aussi : « Pose de pavé », pas une hésitation", async () => {
    const ligne = await devisDicte(A, "Pose de pavé", "12", "m²");
    assert.equal(ligne.montant, "660.00", `montant : ${ligne.montant} (55 € le m² attendu)`);
  });

  await test("un tarif né d'un devis qu'il retouche devient le sien", async () => {
    const [t] = await tarifNomme(A, "Pose de pavé");
    await modifierTarif(A, t.id, { prix: "52" });
    await ilEcrit(A, chantier.id, "Pose de pavé", "10", "m²", "60");
    const [apres] = await tarifNomme(A, "Pose de pavé");
    assert.equal(apres.prix, "52.00", "sa retouche a été écrasée par un devis");
    assert.equal(apres.origine, null);
  });

  await test("un tarif qu'il a retiré ne revient pas", async () => {
    await ilEcrit(A, chantier.id, "Nettoyage du chantier", "1", null, "150");
    const [t] = await tarifNomme(A, "Nettoyage du chantier");
    assert.ok(t, "le forfait n'est pas né");
    await supprimerTarif(A, t.id);
    await ilEcrit(A, chantier.id, "Nettoyage du chantier", "1", null, "180");
    assert.equal((await tarifNomme(A, "Nettoyage du chantier")).length, 0, "le tarif retiré est revenu");
  });

  console.log("\n=== Ce qui n'en crée pas ===\n");

  await test("une haie s'apprend dans sa grille, pas dans les tarifs", async () => {
    await ilEcrit(A, chantier.id, "Taille de haie de photinia", "20", "ml", "15");
    assert.equal((await tarifNomme(A, "Taille de haie de photinia")).length, 0);
  });

  await test("un devis écrit par le commercial crée et corrige comme le sien, sans toucher ce qu'il a posé", async () => {
    // Sa réponse du 15 décembre 2026 : *« si c'est un devis qui a été créé, il
    // faut quand même que ça crée un tarif, même si ça a été créé par un
    // salarié »*. Ses tarifs posés à la main restent à lui, quel que soit
    // l'auteur du devis.
    const [commercial] = await db
      .insert(users)
      .values({ email: "commercial@paves.local", nom: "Le commercial" })
      .returning({ id: users.id });
    await withEntreprise(A.utilisateurId, A.entrepriseId, async (tx) => {
      await tx.insert(membresEntreprise).values({ entrepriseId: A.entrepriseId, utilisateurId: commercial.id, role: "commercial" });
    });
    const C: Ctx = { utilisateurId: commercial.id, entrepriseId: A.entrepriseId };
    await ilEcrit(C, chantier.id, "Pose de dalles", "10", "m²", "45");
    assert.equal((await tarifNomme(A, "Pose de dalles"))[0]?.prix, "45.00", "le devis du commercial n'a pas créé de tarif");
    await ilEcrit(C, chantier.id, "Pose de pavé granit", "10", "m²", "90");
    assert.equal((await tarifNomme(A, "Pose de pavé granit"))[0]?.prix, "90.00", "le devis du commercial n'a pas corrigé le tarif né d'un devis");
    await ilEcrit(C, chantier.id, "Pose de bordures", "10", "ml", "40");
    assert.equal((await tarifNomme(A, "Pose de bordures"))[0]?.prix, "30.00", "le commercial a réécrit un tarif posé par le patron");
  });

  await test("les lignes du devis restent intactes, quoi que l'apprentissage fasse", async () => {
    const lignes = await listerLignesPrix(A, chantier.id);
    assert.ok(lignes.some((l) => l.libelle === "Pose de pavé" && l.prixUnitaire === "60.00"));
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
