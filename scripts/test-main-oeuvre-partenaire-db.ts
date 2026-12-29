import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { ajouterPrixAchat, creerSociete, reglerMarge } from "../src/server/repositories/fournisseurs-partenaires";
import { ligneDuChoix } from "../src/server/chiffrage/main-oeuvre-choisie";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

// **LA MAIN D'ŒUVRE D'UN PARTENAIRE, RELUE PAR LE SERVEUR** — sa plainte du
// 16 décembre 2026 : *« quand j'ajoute celle de mes partenaires elle s'affiche
// à 0 ; je veux également pouvoir marquer le nombre de gars pour les
// partenaires comme pour moi »*.
//
// La feuille envoie un CHOIX (le prix, la quantité, ses gars, la marge tapée),
// jamais un montant. Sous `atlas_app`, cette suite éprouve ce que le serveur
// en fait : le prix relu en base, la marge relue par la règle de Réglages, les
// gars bornés, et le prix d'une autre entreprise introuvable.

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

async function main() {
  await nettoyerBase();
  const creer = async (nom: string) => {
    const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom }, { email: `${nom.toLowerCase().replace(/\s/g, "-")}-${Date.now()}@t.test` });
    return { entrepriseId: entreprise.id, utilisateurId };
  };
  const A = await creer("Eden essai");
  const B = await creer("Voisin essai");

  // Son cas : un partenaire à la journée, AUCUNE marge enregistrée.
  const arbres = await creerSociete(A, "partenaire", "Arbres des jardins");
  const journee = await ajouterPrixAchat(A, arbres.id, { nom: "M.O", unite: "journée", prixHt: "350", tauxTva: null, source: "essai" });
  const heure = await ajouterPrixAchat(A, arbres.id, { nom: "Élagage", unite: "heure", prixHt: "60", tauxTva: null, source: "essai" });
  const m2 = await ajouterPrixAchat(A, arbres.id, { nom: "Pose de pavés", unite: "m²", prixHt: "40", tauxTva: null, source: "essai" });
  const chezLeVoisin = await ajouterPrixAchat(B, (await creerSociete(B, "partenaire", "Son partenaire")).id, {
    nom: "M.O",
    unite: "journée",
    prixHt: "1",
    tauxTva: null,
    source: "essai",
  });

  const ligne = async (choix: Parameters<typeof ligneDuChoix>[1]) => {
    const r = await ligneDuChoix(A, choix);
    if ("raison" in r) throw new Error(`refusé : ${r.raison}`);
    return r;
  };
  const refus = async (choix: Parameters<typeof ligneDuChoix>[1]) => {
    const r = await ligneDuChoix(A, choix);
    assert.ok("raison" in r, `accepté : ${JSON.stringify(r)}`);
    return r.raison;
  };

  await test("sa marge tapée, 20 %, et 2 gars × 2 jours : 4 jours à 420 €", async () => {
    const l = await ligne({ qui: "partenaire", prixId: journee.id, quantite: 2, hommes: 2, margeTapee: "20" });
    assert.deepEqual({ quantite: l.quantite, prix: l.prixUnitaire }, { quantite: "4", prix: "420.00" });
  });

  await test("la case vide : la ligne arrive À CHIFFRER, jamais au prix d'achat", async () => {
    const l = await ligne({ qui: "partenaire", prixId: journee.id, quantite: 1, margeTapee: "" });
    assert.equal(l.prixUnitaire, null);
  });

  await test("0 % : son prix, tel quel", async () => {
    const l = await ligne({ qui: "partenaire", prixId: journee.id, quantite: 1, margeTapee: "0" });
    assert.equal(l.prixUnitaire, "350.00");
  });

  await test("une page d'avant, sans case : la marge enregistrée, et un seul homme", async () => {
    assert.equal((await ligne({ qui: "partenaire", prixId: journee.id, quantite: 2 })).prixUnitaire, null, "vide n'est pas « sans marge »");
    await reglerMarge(A, "mainOeuvre", "1.20");
    const l = await ligne({ qui: "partenaire", prixId: journee.id, quantite: 2 });
    assert.deepEqual({ quantite: l.quantite, prix: l.prixUnitaire }, { quantite: "2", prix: "420.00" });
  });

  await test("à l'heure, 3 gars × 6,5 heures : 19,5 heures", async () => {
    const l = await ligne({ qui: "partenaire", prixId: heure.id, quantite: 6.5, hommes: 3, margeTapee: "10" });
    assert.deepEqual({ quantite: l.quantite, prix: l.prixUnitaire }, { quantite: "19.5", prix: "66.00" });
  });

  await test("au m², les gars ne multiplient rien", async () => {
    const l = await ligne({ qui: "partenaire", prixId: m2.id, quantite: 30, hommes: 3, margeTapee: "25" });
    assert.deepEqual({ quantite: l.quantite, prix: l.prixUnitaire }, { quantite: "30", prix: "50.00" });
  });

  await test("une marge qui ne se lit pas, ou au-delà de 200 % : refusée en mots", async () => {
    assert.equal(await refus({ qui: "partenaire", prixId: journee.id, quantite: 1, margeTapee: "vingt" }), "Tapez la marge en pour cent : 30 pour 30 %.");
    assert.equal(await refus({ qui: "partenaire", prixId: journee.id, quantite: 1, margeTapee: "250" }), "Au-delà de 200 %, vérifiez le chiffre.");
  });

  // La règle de la case et du calcul de l'écran (`quantiteAdmise`, la revue
  // des oublis du 19 décembre 2026) : 0,001 heure passait ici pour une
  // quantité, et la ligne s'écrivait à zéro heure.
  await test("une quantité arrondie à zéro, ou au-delà de ce que la case porte : refusée en mots", async () => {
    for (const quantite of [0, -1, 0.001, 100000, Number.NaN]) {
      assert.equal(await refus({ qui: "partenaire", prixId: heure.id, quantite, margeTapee: "10" }), "Écrivez une quantité au-dessus de zéro.", `${quantite} accepté`);
    }
    const l = await ligne({ qui: "partenaire", prixId: heure.id, quantite: 2.555, margeTapee: "10" });
    assert.equal(l.quantite, "2.56", "la ligne ne porte pas la quantité que l'écran montre");
  });

  await test("des gars qui ne se lisent pas : refusés, jamais arrondis", async () => {
    for (const hommes of [0, -2, 1.5, 100, Number.NaN]) {
      assert.match(await refus({ qui: "partenaire", prixId: journee.id, quantite: 1, hommes, margeTapee: "20" }), /nombre d'hommes/, `${hommes} accepté`);
    }
  });

  await test("le prix d'un partenaire d'une AUTRE entreprise n'existe pas pour lui", async () => {
    assert.match(await refus({ qui: "partenaire", prixId: chezLeVoisin.id, quantite: 1, margeTapee: "20" }), /n'existe plus/);
  });

  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  await fermerLimiteur();
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
