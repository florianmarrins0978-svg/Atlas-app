import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as brouillonsRepo from "../src/server/repositories/brouillons-informations";
import * as tarifsRepo from "../src/server/repositories/tarifs";
import { ajouterLignePrix, listerLignesPrix } from "../src/server/repositories/lignes-prix";
import { apprendreDeLaLigne } from "../src/server/services/apprendre-de-la-ligne";
import { poserPrixGrille, prixConnusDe } from "../src/server/repositories/grille-prix";
import { enregistrerPrecisions, type Precision } from "../src/server/repositories/precisions-chantier";
import { confirmerBrouillon } from "../src/server/ai/services/brouillon-service";
import { appliquerPropositionPrix } from "../src/server/chiffrage/appliquer-proposition";
import { brouillonVide, type LigneExtraite, type PropositionExtraction } from "../src/server/ai/schemas/extraction";
import { CELLULE_GRUMES, CELLULE_HAIE, celluleEssence } from "../src/lib/grille-prix";
import { questionsRestantes } from "../src/server/services/devis-depuis-dictee";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

// **Un prix DICTÉ fait ce que fait un prix écrit — sa demande du 15 décembre
// 2026.** *« Je veux qu'à la dictée ça fonctionne aussi »*, puis : *« s'il te
// dit pour le cyprès, 2 points, démontage, et qu'il te donne le prix pour
// cette catégorie-là, je veux qu'elle s'inscrive ; même si on a des prix
// enregistrés, s'il a d'autres prix en tête et qu'il te les donne à la
// dictée, il faut les écrire »*.
//
// Le prix écrit à la main passait par `majLigneAction`, qui apprend ; le prix
// dicté arrivait par `appliquerPropositionPrix`, qui n'apprenait rien, et sa
// ligne perdait sa mesure (« 1 × 1 500 € » pour 30 m²). Chaque cas se joue
// sous `atlas_app`, de la dictée lue jusqu'à « Mes tarifs » et ses grilles.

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
type Dite = Partial<LigneExtraite> & { libelle: string };

let rang = 0;
async function entreprise(): Promise<Ctx> {
  rang++;
  const { entreprise: e, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Tarif dicté ${rang}` },
    { email: `tarif-dicte-${rang}-${Date.now()}@t.test` }
  );
  return { entrepriseId: e.id, utilisateurId };
}

/** Sa dictée, telle qu'un modèle la rend. */
function dictee(dites: Dite[], plus: Partial<PropositionExtraction> = {}): PropositionExtraction {
  return {
    ...brouillonVide(),
    ...plus,
    prestations: dites.map((d) => ({
      description: null,
      quantite: null,
      unite: null,
      nature: null,
      espece: null,
      prix: null,
      aConfirmer: false,
      ...d,
    })),
  };
}

/** De la dictée confirmée jusqu'au détail du devis : le chemin de `preparerDevisDepuisDictee`. */
async function dicter(
  A: Ctx,
  dites: Dite[],
  options: { plus?: Partial<PropositionExtraction>; precisions?: Precision[] } = {}
) {
  const c = await chantiersRepo.creerChantier(A, { nom: dites[0].libelle });
  await brouillonsRepo.enregistrerGeneration(A, c.id, dictee(dites, options.plus), dites.map((d) => d.libelle).join(", "));
  assert.ok((await confirmerBrouillon(A, c.id)).succes, "le brouillon se confirme");
  // Ce que l'arrêt d'avant-chiffrage lui demanderait, sur les travaux en base.
  const questions = (await questionsRestantes(A, c.id, [])).map((q) => q.id);
  if (options.precisions) await enregistrerPrecisions(A, c.id, options.precisions);
  const appli = await appliquerPropositionPrix(A, c.id);
  assert.ok(appli.succes, appli.succes ? "" : appli.erreur);
  return { c, questions, lignes: await listerLignesPrix(A, c.id), tarifs: await tarifsRepo.tarifsPourApprendre(A) };
}

function laLigne(lignes: Awaited<ReturnType<typeof listerLignesPrix>>, debut: string) {
  const l = lignes.find((x) => x.libelle.toLowerCase().startsWith(debut.toLowerCase()));
  assert.ok(l, `aucune ligne « ${debut} » : ${lignes.map((x) => x.libelle).join(" ; ")}`);
  return l;
}

/** La ligne telle qu'il la lit : quantité, unité, prix unitaire, montant. */
function lue(l: { quantite: string; unite: string | null; prixUnitaire: string; montant: string }) {
  return `${Number(l.quantite)} ${l.unite ?? "(sans unité)"} × ${Number(l.prixUnitaire)} = ${Number(l.montant)}`;
}

function leTarif(tarifs: Awaited<ReturnType<typeof tarifsRepo.tarifsPourApprendre>>, intitule: string) {
  return tarifs.filter((t) => t.intitule.toLowerCase() === intitule.toLowerCase());
}

function tarifLu(t: { prix: string; unite: string | null; origine: string | null; retire: boolean }) {
  return `${Number(t.prix)} ${t.unite ?? "(forfait)"}${t.origine === "devis" ? ", né d'un devis" : ""}${t.retire ? ", retiré" : ""}`;
}

async function main() {
  await nettoyerBase();

  // ─── Les unités : chaque ligne garde sa mesure, et le tarif naît à l'unité ──

  await test("pose de pavé, 30 m², 1 500 € : la ligne lit 30 m² × 50, le tarif naît à 50 € le m²", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Pose de pavé", quantite: "30", unite: "m²", prix: "1500" }]);
    assert.equal(lue(laLigne(lignes, "Pose de pavé")), "30 m² × 50 = 1500");
    assert.deepEqual(leTarif(tarifs, "Pose de pavé").map(tarifLu), ["50 m², né d'un devis"]);
  });

  await test("pose de pavé, 30 m², « 50 € le m² » : son prix à l'unité fait le total, 1 500 €", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Pose de pavé", quantite: "30", unite: "m²", prixUnitaire: "50" }]);
    assert.equal(lue(laLigne(lignes, "Pose de pavé")), "30 m² × 50 = 1500");
    assert.deepEqual(leTarif(tarifs, "Pose de pavé").map(tarifLu), ["50 m², né d'un devis"]);
  });

  await test("pose de bordures, 12 ml, « 25 € le mètre » : 12 ml × 25 = 300, tarif à 25 € le ml", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Pose de bordures", quantite: "12", unite: "ml", prixUnitaire: "25" }]);
    assert.equal(lue(laLigne(lignes, "Pose de bordures")), "12 ml × 25 = 300");
    assert.deepEqual(leTarif(tarifs, "Pose de bordures").map(tarifLu), ["25 ml, né d'un devis"]);
  });

  await test("apport de terre végétale, 8 m³, « 45 € le mètre cube » : 8 m³ × 45 = 360", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [
      { libelle: "Apport de terre végétale", quantite: "8", unite: "m³", prixUnitaire: "45" },
    ]);
    assert.equal(lue(laLigne(lignes, "Apport de terre végétale")), "8 m³ × 45 = 360");
    assert.deepEqual(leTarif(tarifs, "Apport de terre végétale").map(tarifLu), ["45 m³, né d'un devis"]);
  });

  await test("engazonnement, 12,5 m², « 8,40 € le m² » : un nombre à virgule, 12,5 × 8,4 = 105", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Engazonnement", quantite: "12,5", unite: "m²", prixUnitaire: "8,40" }]);
    assert.equal(lue(laLigne(lignes, "Engazonnement")), "12.5 m² × 8.4 = 105");
    assert.deepEqual(leTarif(tarifs, "Engazonnement").map(tarifLu), ["8.4 m², né d'un devis"]);
  });

  await test("les unités écrites en toutes lettres : « mètres carrés », « m2 », « mètres linéaires », « mètres cubes »", async () => {
    // Le modèle rend parfois son mot à lui : la ligne et le tarif doivent
    // tomber sur la même unité que s'il avait écrit « m² ».
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [
      { libelle: "Pose de dalles", quantite: "20", unite: "mètres carrés", prix: "800" },
      { libelle: "Pose de gazon", quantite: "50", unite: "m2", prixUnitaire: "9" },
      { libelle: "Pose de volige", quantite: "15", unite: "mètres linéaires", prixUnitaire: "12" },
      { libelle: "Apport de gravier", quantite: "3", unite: "mètres cubes", prix: "210" },
    ]);
    assert.equal(lue(laLigne(lignes, "Pose de dalles")), "20 m² × 40 = 800");
    assert.equal(lue(laLigne(lignes, "Pose de gazon")), "50 m² × 9 = 450");
    assert.equal(lue(laLigne(lignes, "Pose de volige")), "15 ml × 12 = 180");
    assert.equal(lue(laLigne(lignes, "Apport de gravier")), "3 m³ × 70 = 210");
    assert.deepEqual(leTarif(tarifs, "Pose de dalles").map(tarifLu), ["40 m², né d'un devis"]);
    assert.deepEqual(leTarif(tarifs, "Pose de gazon").map(tarifLu), ["9 m², né d'un devis"]);
    assert.deepEqual(leTarif(tarifs, "Pose de volige").map(tarifLu), ["12 ml, né d'un devis"]);
    assert.deepEqual(leTarif(tarifs, "Apport de gravier").map(tarifLu), ["70 m³, né d'un devis"]);
  });

  await test("1 m³ de sable à 80 € : un seul mètre cube reste un mètre cube, jamais un forfait", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Livraison de sable", quantite: "1", unite: "m³", prix: "80" }]);
    assert.equal(lue(laLigne(lignes, "Livraison de sable")), "1 m³ × 80 = 80");
    assert.deepEqual(leTarif(tarifs, "Livraison de sable").map(tarifLu), ["80 m³, né d'un devis"]);
  });

  await test("plantation de 5 arbustes pour 200 € : 5 × 40, le tarif est à l'unité", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Plantation d'arbustes", quantite: "5", unite: "arbuste", prix: "200" }]);
    const l = laLigne(lignes, "Plantation d'arbustes");
    assert.equal(`${Number(l.quantite)} × ${Number(l.prixUnitaire)} = ${Number(l.montant)}`, "5 × 40 = 200");
    const t = leTarif(tarifs, "Plantation d'arbustes");
    assert.equal(t.length, 1, "un tarif naît");
    assert.equal(Number(t[0].prix), 40, "à l'unité, jamais le total");
  });

  await test("nettoyage du chantier, 150 €, sans quantité : un forfait, et un tarif au forfait", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Nettoyage du chantier", prix: "150" }]);
    assert.equal(lue(laLigne(lignes, "Nettoyage du chantier")), "1 (sans unité) × 150 = 150");
    assert.deepEqual(leTarif(tarifs, "Nettoyage du chantier").map(tarifLu), ["150 (forfait), né d'un devis"]);
  });

  await test("pose de dalles, 30 m², 1 000 € : son prix reste 1 000 €, le tarif naît au m² (33,33 €)", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Pose de dalles", quantite: "30", unite: "m²", prix: "1000" }]);
    // 1 000 / 30 ne tombe pas au centime : 30 × 33,33 ferait 999,90 €, et l'on
    // ne change jamais le prix qu'il a dit.
    assert.equal(Number(laLigne(lignes, "Pose de dalles").montant), 1000);
    assert.deepEqual(leTarif(tarifs, "Pose de dalles").map(tarifLu), ["33.33 m², né d'un devis"]);
  });

  await test("trois travaux dictés ensemble : trois lignes mesurées, trois tarifs", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [
      { libelle: "Pose de pavé", quantite: "30", unite: "m²", prixUnitaire: "50" },
      { libelle: "Pose de bordures", quantite: "12", unite: "ml", prix: "300" },
      { libelle: "Apport de terre végétale", quantite: "8", unite: "m³", prixUnitaire: "45" },
    ]);
    assert.equal(lue(laLigne(lignes, "Pose de pavé")), "30 m² × 50 = 1500");
    assert.equal(lue(laLigne(lignes, "Pose de bordures")), "12 ml × 25 = 300");
    assert.equal(lue(laLigne(lignes, "Apport de terre végétale")), "8 m³ × 45 = 360");
    assert.deepEqual(
      tarifs.map(tarifLu).sort(),
      ["25 ml, né d'un devis", "45 m³, né d'un devis", "50 m², né d'un devis"]
    );
  });

  // ─── Ses prix enregistrés : son prix dicté s'écrit quand même ────────────

  await test("il a SON tarif pavé à 45 €, il dicte 50 € le m² : le devis porte 50, son tarif reste à 45", async () => {
    const A = await entreprise();
    await tarifsRepo.creerTarif(A, { intitule: "Pose de pavé", prix: "45", unite: "m²" });
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Pose de pavé", quantite: "30", unite: "m²", prixUnitaire: "50" }]);
    assert.equal(lue(laLigne(lignes, "Pose de pavé")), "30 m² × 50 = 1500");
    assert.deepEqual(leTarif(tarifs, "Pose de pavé").map(tarifLu), ["45 m²"]);
  });

  await test("un tarif pavé né d'un devis à 40 €, il dicte 50 € : le tarif suit son dernier prix", async () => {
    const A = await entreprise();
    await tarifsRepo.creerTarifAppris(A, { intitule: "Pose de pavé", prix: "40", unite: "m²" });
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Pose de pavé", quantite: "30", unite: "m²", prixUnitaire: "50" }]);
    assert.equal(lue(laLigne(lignes, "Pose de pavé")), "30 m² × 50 = 1500");
    assert.deepEqual(leTarif(tarifs, "Pose de pavé").map(tarifLu), ["50 m², né d'un devis"]);
  });

  await test("un tarif pavé qu'il a retiré : le devis porte son prix, le tarif ne revient pas", async () => {
    const A = await entreprise();
    const t = await tarifsRepo.creerTarif(A, { intitule: "Pose de pavé", prix: "45", unite: "m²" });
    await tarifsRepo.supprimerTarif(A, t.id);
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Pose de pavé", quantite: "30", unite: "m²", prixUnitaire: "50" }]);
    assert.equal(lue(laLigne(lignes, "Pose de pavé")), "30 m² × 50 = 1500");
    assert.deepEqual(leTarif(tarifs, "Pose de pavé").map(tarifLu), ["45 m², retiré"]);
  });

  await test("rejouer la même dictée : ni ligne doublée, ni tarif doublé", async () => {
    const A = await entreprise();
    const { c } = await dicter(A, [{ libelle: "Pose de pavé", quantite: "30", unite: "m²", prixUnitaire: "50" }]);
    const encore = await appliquerPropositionPrix(A, c.id);
    assert.equal(encore.succes, false, "la seconde fois ne réécrit rien");
    assert.equal((await listerLignesPrix(A, c.id)).length, 1);
    assert.equal(leTarif(await tarifsRepo.tarifsPourApprendre(A), "Pose de pavé").length, 1);
  });

  // ─── Ses grilles : le prix dicté s'y inscrit ──────────────────────────────

  await test("taille de haie de photinia, 40 ml, « 15 € du mètre » : 40 ml × 15, sa case photinia à 15 €", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [
      { libelle: "Taille de haie de photinia", quantite: "40", unite: "ml", nature: "haie", espece: "photinia", prixUnitaire: "15" },
    ]);
    assert.equal(lue(laLigne(lignes, "Taille de haie")), "40 ml × 15 = 600");
    const haie = await prixConnusDe(A, "haie");
    const photinia = celluleEssence("photinia");
    assert.ok(photinia, "la case du photinia existe");
    assert.equal(Number(haie.get(photinia.cle)), 15, "sa case photinia");
    assert.equal(Number(haie.get(CELLULE_HAIE)), 15, "et le prix général de la haie");
    assert.equal(tarifs.length, 0, "une haie s'apprend dans sa grille, pas dans Mes tarifs");
  });

  const cypres = (prix: string | null): Dite[] => [
    { libelle: "Démontage d'un cyprès", quantite: "1", unite: "arbre", nature: "abattage", espece: "cyprès", description: "45 cm au pied", prix },
  ];
  const sesReponses: Precision[] = [
    { sujet: "abattage.technique#1", libellePrestation: "Démontage d'un cyprès", valeur: "demontage", lisible: "Démontage" },
    { sujet: "abattage.diametre#1", libellePrestation: "Démontage d'un cyprès", valeur: "45", lisible: "45 cm" },
  ];

  await test("démontage d'un cyprès de 45 cm, 1 200 € : la case démontage 40 à 50 cm s'inscrit à 1 200 €", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, cypres("1200"), { precisions: sesReponses });
    assert.equal(Number(laLigne(lignes, "Démontage d'un cyprès").montant), 1200);
    assert.equal(Number((await prixConnusDe(A, "abattage")).get("demontage|d40")), 1200);
    assert.equal(tarifs.length, 0, "un abattage s'apprend dans sa grille");
  });

  await test("sa case démontage 40 à 50 cm posée à 800 €, il dicte 1 200 € : le devis porte 1 200, sa case reste à 800", async () => {
    const A = await entreprise();
    await poserPrixGrille(A, "abattage", "demontage|d40", "800");
    const { lignes } = await dicter(A, cypres("1200"), { precisions: sesReponses });
    assert.equal(Number(laLigne(lignes, "Démontage d'un cyprès").montant), 1200);
    assert.equal(Number((await prixConnusDe(A, "abattage")).get("demontage|d40")), 800);
  });

  await test("une case apprise d'un devis à 900 €, il dicte 1 200 € : la case suit son dernier prix", async () => {
    const A = await entreprise();
    await poserPrixGrille(A, "abattage", "demontage|d40", "900", "devis");
    const { lignes } = await dicter(A, cypres("1200"), { precisions: sesReponses });
    assert.equal(Number(laLigne(lignes, "Démontage d'un cyprès").montant), 1200);
    assert.equal(Number((await prixConnusDe(A, "abattage")).get("demontage|d40")), 1200);
  });

  // ─── La technique DITE, sans question à l'arrêt : son vrai chemin ─────────
  //
  // Les trois cas ci-dessus posent ses réponses à l'arrêt d'avant-chiffrage.
  // Or quand il DIT « démontage », l'arrêt ne demande rien : il l'a déjà dit
  // (`techniqueDeja`). Il n'y a alors aucune réponse en base, et c'est ce
  // chemin-là qu'il emprunte.

  await test("« démontage d'un cyprès, 45 cm au pied, 1 200 € » sans question à l'arrêt : la case démontage 40 à 50 cm s'inscrit", async () => {
    const A = await entreprise();
    const { questions, lignes, tarifs } = await dicter(A, cypres("1200"));
    assert.deepEqual(questions, [], "l'arrêt ne lui demande rien : il a tout dit");
    assert.equal(Number(laLigne(lignes, "Démontage d'un cyprès").montant), 1200);
    assert.equal(Number((await prixConnusDe(A, "abattage")).get("demontage|d40")), 1200);
    assert.equal(tarifs.length, 0, "un abattage s'apprend dans sa grille");
  });

  await test("« démontage avec rétention d'un chêne de 65 cm de diamètre, 2 000 € » : la case rétention 60 à 70 cm s'inscrit", async () => {
    const A = await entreprise();
    const chene: Dite[] = [
      { libelle: "Démontage avec rétention d'un chêne", quantite: "1", unite: "arbre", nature: "abattage", espece: "chêne", description: "65 cm de diamètre", prix: "2000" },
    ];
    const { questions } = await dicter(A, chene);
    assert.deepEqual(questions, [], "l'arrêt ne lui demande rien");
    const abattage = await prixConnusDe(A, "abattage");
    assert.equal(Number(abattage.get("demontage_retention|d60")), 2000, "la case rétention");
    assert.equal(abattage.get("demontage|d60"), undefined, "et pas la case du démontage simple");
  });

  await test("« abattage au pied d'un bouleau de 35 cm, 350 € » : la case au pied 30 à 40 cm s'inscrit", async () => {
    const A = await entreprise();
    const bouleau: Dite[] = [
      { libelle: "Abattage au pied d'un bouleau", quantite: "1", unite: "arbre", nature: "abattage", espece: "bouleau", description: "35 cm de diamètre", prix: "350" },
    ];
    const { questions } = await dicter(A, bouleau);
    assert.deepEqual(questions, [], "l'arrêt ne lui demande rien");
    assert.equal(Number((await prixConnusDe(A, "abattage")).get("au_pied|d30")), 350);
  });

  await test("sa case démontage 40 à 50 cm à 900 €, il dicte « démontage d'un cyprès, 45 cm au pied » sans prix : le devis prend 900", async () => {
    const A = await entreprise();
    await poserPrixGrille(A, "abattage", "demontage|d40", "900");
    const { questions, lignes } = await dicter(A, cypres(null));
    assert.deepEqual(questions, [], "l'arrêt ne lui demande rien");
    assert.equal(Number(laLigne(lignes, "Démontage d'un cyprès").montant), 900);
  });

  await test("« abattage d'un érable de 45 cm au pied » : 45 cm au pied est un diamètre, la technique se demande", async () => {
    const A = await entreprise();
    const { questions } = await dicter(A, [
      { libelle: "Abattage d'un érable de 45 cm au pied", quantite: "1", unite: "arbre", nature: "abattage", espece: "érable", prix: "900" },
    ]);
    assert.deepEqual(questions, ["abattage.technique#0"], "il n'a pas dit comment l'abattre");
    assert.equal((await prixConnusDe(A, "abattage")).size, 0, "sans technique, aucune case ne s'invente");
  });

  await test("évacuation de 3 tonnes de grumes, 300 € : sa case grumes s'inscrit à 100 € la tonne", async () => {
    const A = await entreprise();
    const { lignes } = await dicter(A, [
      { libelle: "Évacuation des grumes", quantite: "3", unite: "tonne", nature: "grumes", prix: "300" },
    ]);
    assert.equal(Number(laLigne(lignes, "Évacuation des grumes").montant), 300);
    assert.equal(Number((await prixConnusDe(A, "grumes")).get(CELLULE_GRUMES)), 100);
  });

  // ─── Avec la main d'œuvre dictée : le même apprentissage ──────────────────

  await test("2 jours à 2 hommes, et la pose de pavé à 50 € le m² : la ligne garde sa mesure, le tarif naît", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(
      A,
      [{ libelle: "Pose de pavé", quantite: "30", unite: "m²", prixUnitaire: "50" }],
      { plus: { dureePrevue: "2 jours", tailleEquipe: "2" } }
    );
    assert.equal(lue(laLigne(lignes, "Pose de pavé")), "30 m² × 50 = 1500");
    assert.deepEqual(leTarif(tarifs, "Pose de pavé").map(tarifLu), ["50 m², né d'un devis"]);
  });

  // ─── Ce qui n'est pas un prix qu'il a dit n'apprend rien ──────────────────

  await test("un travail sans prix dicté, chiffré par son tarif : aucun tarif de plus", async () => {
    const A = await entreprise();
    await tarifsRepo.creerTarif(A, { intitule: "Pose de pavé", prix: "45", unite: "m²" });
    const { lignes, tarifs } = await dicter(A, [{ libelle: "Pose de pavé", quantite: "30", unite: "m²" }]);
    assert.equal(lue(laLigne(lignes, "Pose de pavé")), "30 m² × 45 = 1350");
    assert.deepEqual(tarifs.map(tarifLu), ["45 m²"]);
  });

  await test("un prix dicté et un travail sans prix : seul le prix qu'il a dit devient un tarif", async () => {
    const A = await entreprise();
    const { lignes, tarifs } = await dicter(A, [
      { libelle: "Pose de pavé", quantite: "30", unite: "m²", prixUnitaire: "50" },
      { libelle: "Pose de bordures", quantite: "12", unite: "ml" },
    ]);
    assert.equal(lue(laLigne(lignes, "Pose de pavé")), "30 m² × 50 = 1500");
    assert.equal(laLigne(lignes, "Pose de bordures").aChiffrer, true, "la bordure attend son prix");
    assert.deepEqual(tarifs.map((t) => t.intitule), ["Pose de pavé"]);
  });

  // ─── Au micro du devis : « rajoute la pose de gazon, 20 m² à 12 € » ────────

  await test("une ligne ajoutée au micro du devis crée sa catégorie, comme une ligne tapée", async () => {
    const A = await entreprise();
    const c = await chantiersRepo.creerChantier(A, { nom: "Jardin" });
    // Ce qu'écrit la branche « ajouter » de `appliquerRetouchesAction`, puis sa leçon.
    const ligne = await ajouterLignePrix(A, c.id, "Pose de gazon en rouleau", "240.00", {
      quantite: "20",
      unite: "m²",
      prixUnitaire: "12",
    });
    await apprendreDeLaLigne(A, ligne);
    assert.deepEqual(
      leTarif(await tarifsRepo.tarifsPourApprendre(A), "Pose de gazon en rouleau").map(tarifLu),
      ["12 m², né d'un devis"]
    );
  });

  await test("une ligne ajoutée au micro sans prix (à chiffrer) n'enseigne rien", async () => {
    const A = await entreprise();
    const c = await chantiersRepo.creerChantier(A, { nom: "Jardin" });
    const ligne = await ajouterLignePrix(A, c.id, "Pose de gazon en rouleau", "0.00", { quantite: "20", unite: "m²", prixUnitaire: "0" });
    await apprendreDeLaLigne(A, ligne);
    assert.deepEqual(await tarifsRepo.tarifsPourApprendre(A), []);
  });

  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  await fermerLimiteur();
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
