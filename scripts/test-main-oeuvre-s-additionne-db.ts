import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as brouillonsRepo from "../src/server/repositories/brouillons-informations";
import * as tarifsRepo from "../src/server/repositories/tarifs";
import { enregistrerPrecisions } from "../src/server/repositories/precisions-chantier";
import { poserPrixGrille } from "../src/server/repositories/grille-prix";
import { CELLULE_HAIE } from "../src/lib/grille-prix";
import { confirmerBrouillon } from "../src/server/ai/services/brouillon-service";
import { brouillonVide } from "../src/server/ai/schemas/extraction";
import { ecrireChoix, repartirMainOeuvre, SUJET_MAIN_OEUVRE } from "../src/lib/main-oeuvre-dictee";
import { appliquerPropositionPrix } from "../src/server/chiffrage/appliquer-proposition";
import { poserLaMainDoeuvreDeLaFeuille } from "../src/server/chiffrage/main-oeuvre-choisie";
import { ajouterLignePrix, listerLignesPrix, modifierLignePrix, poserLesPartsDeMainDoeuvre } from "../src/server/repositories/lignes-prix";
import { ajouterPrixAchat, creerSociete, reglerMarge } from "../src/server/repositories/fournisseurs-partenaires";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

// **TOUTE SA MAIN D'ŒUVRE S'ADDITIONNE, SUR UNE SEULE LIGNE** — sa demande du
// 25 décembre 2026 : *« si j'ajoute une main d'œuvre, je quitte puis je
// rajoute une main d'œuvre, ça ne les additionne pas, il faut ! »*, puis son
// équipe et ses partenaires réglés dans la même feuille, *« que tout
// s'additionne avant de cliquer sur ajouter, ensuite que tout soit additionné
// sur une seule ligne main d'œuvre »*. Elle remplace la planche du 18 novembre
// 2026 (la feuille CHANGEAIT sa ligne, un partenaire posait la sienne).
//
// Sous `atlas_app`, de sa dictée jusqu'aux lignes en base, par les fonctions
// que « Ajouter la main d'œuvre » et « Répartir » appellent.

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

const base = { description: null, quantite: null, unite: null, nature: null, espece: null, aConfirmer: false };

async function main() {
  await nettoyerBase();
  const { entreprise: e, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Sa ligne" },
    { email: `sa-ligne-${Date.now()}@t.test` }
  );
  const A = { entrepriseId: e.id, utilisateurId };
  await tarifsRepo.creerTarif(A, { intitule: "Main d'œuvre", prix: "400", unite: "jour/homme" });
  await poserPrixGrille(A, "haie", CELLULE_HAIE, "15");

  // Sa dictée : la taille de photinias, 2 hommes, 2 jours, sur une ligne.
  const c = await chantiersRepo.creerChantier(A, { nom: "Abattage et taille" });
  await brouillonsRepo.enregistrerGeneration(
    A,
    c.id,
    {
      ...brouillonVide(),
      prestations: [{ ...base, libelle: "Taille de photinias", nature: "haie", quantite: "50", unite: "ml" }],
      dureePrevue: "2 jours",
      tailleEquipe: "2 hommes",
    },
    "dictée"
  );
  assert.ok((await confirmerBrouillon(A, c.id)).succes);
  await enregistrerPrecisions(A, c.id, [
    {
      sujet: SUJET_MAIN_OEUVRE,
      libellePrestation: "Main d'œuvre",
      valeur: ecrireChoix({ mode: "ligne", parts: {}, retires: [] }),
      lisible: "main d'œuvre",
    },
  ]);
  const applique = await appliquerPropositionPrix(A, c.id);
  assert.ok(applique.succes, `la préparation du devis refuse : ${JSON.stringify(applique)}`);

  const lignes = () => listerLignesPrix(A, c.id);
  const deMainDoeuvre = async () => (await lignes()).filter((l) => l.mainDoeuvre);
  const sienne = (await deMainDoeuvre())[0];
  const equipe = (hommes: number, jours: number, tarif: string | null) => ({ qui: "equipe" as const, hommes, jours, tarif });

  await test("sa dictée : une ligne Main d'œuvre, 4 jour/homme, 1 600 €, qui garde ses 2 hommes", async () => {
    assert.equal((await deMainDoeuvre()).length, 1);
    assert.deepEqual(
      { q: Number(sienne.quantite), montant: Number(sienne.montant), hommes: sienne.hommesMainDoeuvre },
      { q: 4, montant: 1600, hommes: 2 }
    );
  });

  await test("ajouter 1 homme × 1 jour S'ADDITIONNE à sa ligne : 5 jour/homme, 2 000 €, et une seule", async () => {
    const r = await poserLaMainDoeuvreDeLaFeuille(A, c.id, null, [equipe(1, 1, "400")], sienne.id);
    assert.ok(r.ok && r.changee, `la feuille n'a pas ajouté à sa ligne : ${JSON.stringify(r)}`);
    const mo = await deMainDoeuvre();
    assert.equal(mo.length, 1, `deux lignes Main d'œuvre : ${mo.map((l) => l.montant).join(" et ")}`);
    assert.deepEqual(
      { id: mo[0].id, libelle: mo[0].libelle, q: Number(mo[0].quantite), unite: mo[0].unite, montant: Number(mo[0].montant) },
      { id: sienne.id, libelle: sienne.libelle, q: 5, unite: "jour/homme", montant: 2000 }
    );
    // 2 hommes sur sa ligne, 1 ajouté : personne ne sait plus combien ils sont.
    assert.equal(mo[0].hommesMainDoeuvre, null);
    const taille = (await lignes()).find((l) => l.libelle.startsWith("Taille"));
    assert.equal(Number(taille?.montant), 750, "le prix de la taille a bougé");
  });

  await reglerMarge(A, "mainOeuvre", "1.20");
  const durand = await creerSociete(A, "partenaire", "Élagage Durand");
  const journee = await ajouterPrixAchat(A, durand.id, { nom: "Démontage sur corde", unite: "journée", prixHt: "450", tauxTva: null, source: "essai" });
  const heure = await ajouterPrixAchat(A, durand.id, { nom: "Broyage", unite: "heure", prixHt: "50", tauxTva: null, source: "essai" });

  await test("son équipe ET 2 gars d'un partenaire 1,5 jour, dans le même geste : une ligne, 10 jour/homme, 4 420 €", async () => {
    // 2 000 € déjà là, + 1 homme × 2 jours × 400 € (800 €), + 2 gars × 1,5 jour × 540 € (1 620 €).
    const r = await poserLaMainDoeuvreDeLaFeuille(
      A,
      c.id,
      null,
      [equipe(1, 2, "400"), { qui: "partenaire", prixId: journee.id, quantite: 1.5, hommes: 2, margeTapee: "20" }],
      sienne.id
    );
    assert.ok(r.ok, `la feuille refuse : ${JSON.stringify(r)}`);
    const mo = await deMainDoeuvre();
    assert.deepEqual(
      mo.map((l) => ({ id: l.id, q: Number(l.quantite), unite: l.unite, pu: Number(l.prixUnitaire), montant: Number(l.montant) })),
      [{ id: sienne.id, q: 10, unite: "jour/homme", pu: 442, montant: 4420 }],
      "le partenaire n'est pas sur la même ligne, ou le total ne tombe pas juste"
    );
  });

  await test("des heures s'y mêlent : la ligne passe à 1 forfait, au total exact (4 600 €)", async () => {
    const r = await poserLaMainDoeuvreDeLaFeuille(A, c.id, null, [{ qui: "partenaire", prixId: heure.id, quantite: 3, margeTapee: "20" }], sienne.id);
    assert.ok(r.ok, `la feuille refuse : ${JSON.stringify(r)}`);
    const mo = await deMainDoeuvre();
    assert.deepEqual(
      mo.map((l) => ({ id: l.id, libelle: l.libelle, q: Number(l.quantite), unite: l.unite, montant: Number(l.montant) })),
      [{ id: sienne.id, libelle: sienne.libelle, q: 1, unite: "forfait", montant: 4600 }]
    );
  });

  await test("un morceau à chiffrer ne s'additionne pas : refus en mots, rien n'est écrit", async () => {
    const avant = (await lignes()).map((l) => [l.id, l.montant, l.unite]);
    const r = await poserLaMainDoeuvreDeLaFeuille(A, c.id, null, [equipe(1, 1, null)], sienne.id);
    assert.ok(!r.ok && /à chiffrer/.test(r.raison), `accepté : ${JSON.stringify(r)}`);
    assert.deepEqual((await lignes()).map((l) => [l.id, l.montant, l.unite]), avant, "un refus a écrit");
  });

  await test("une ligne qui n'est pas de la main d'œuvre ne reçoit rien, et le refus se dit", async () => {
    const avant = (await lignes()).map((l) => [l.id, l.montant]);
    const taille = (await lignes()).find((l) => l.libelle.startsWith("Taille"))!;
    for (const autre of [taille.id, "00000000-0000-0000-0000-000000000000"]) {
      const r = await poserLaMainDoeuvreDeLaFeuille(A, c.id, null, [equipe(1, 1, "400")], autre);
      assert.ok(!r.ok && /plus sur le devis/.test(r.raison), `accepté sur ${autre} : ${JSON.stringify(r)}`);
    }
    assert.deepEqual((await lignes()).map((l) => [l.id, l.montant]), avant, "un refus a écrit");
  });

  // **Répartie, elle s'ajoute aussi** : les parts s'additionnent à ce que les
  // travaux portent, et sa ligne reste où elle est.
  const taille = async () => (await lignes()).find((l) => l.libelle.startsWith("Taille"))!;

  await test("répartir deux fois 400 € ADDITIONNE les parts : la taille passe à 1 550 €, sa ligne ne bouge pas", async () => {
    for (const attendu of [{ montant: 1150, part: 400, jours: 1 }, { montant: 1550, part: 800, jours: 2 }]) {
      const t = await taille();
      const r = await poserLesPartsDeMainDoeuvre(A, c.id, repartirMainOeuvre("400.00", [t.id], {}), "400.00");
      assert.ok(r.ok, `la répartition refuse : ${JSON.stringify(r)}`);
      const apres = await taille();
      assert.deepEqual(
        { montant: Number(apres.montant), part: Number(apres.partMainDoeuvre), jours: Number(apres.joursMainDoeuvre) },
        attendu
      );
    }
    assert.deepEqual((await deMainDoeuvre()).map((l) => Number(l.montant)), [4600], "sa ligne a bougé");
  });

  await test("sans ligne de main d'œuvre, son équipe et un partenaire en posent UNE, additionnés", async () => {
    const c3 = await chantiersRepo.creerChantier(A, { nom: "Sans main d'œuvre" });
    const r = await poserLaMainDoeuvreDeLaFeuille(
      A,
      c3.id,
      null,
      [equipe(2, 1, "400"), { qui: "partenaire", prixId: journee.id, quantite: 1, hommes: 1, margeTapee: "20" }],
      null
    );
    assert.ok(r.ok && !r.changee, `la feuille refuse : ${JSON.stringify(r)}`);
    const mo = (await listerLignesPrix(A, c3.id)).filter((l) => l.mainDoeuvre);
    // 800 € + 540 € sur 3 jour/homme : 446,67 € n'y retombe pas, 1 forfait au total exact.
    assert.deepEqual(
      mo.map((l) => ({ q: Number(l.quantite), unite: l.unite, montant: Number(l.montant), aChiffrer: l.aChiffrer })),
      [{ q: 1, unite: "forfait", montant: 1340, aChiffrer: false }]
    );
  });

  // **Préparer le devis à nouveau** (rejouer la dictée) : il ne réécrit jamais
  // une ligne déjà là, il la refuse comme doublon. Sa ligne additionnée reste
  // donc la sienne, même passée au forfait, et une ligne renommée au doigt
  // aussi : elle se reconnaît à ce qu'elle est, pas à son nom ni à son unité.
  const c2 = await chantiersRepo.creerChantier(A, { nom: "Rejouer la dictée" });
  await brouillonsRepo.enregistrerGeneration(
    A,
    c2.id,
    {
      ...brouillonVide(),
      prestations: [{ ...base, libelle: "Taille de photinias", nature: "haie", quantite: "50", unite: "ml" }],
      dureePrevue: "2 jours",
      tailleEquipe: "2 hommes",
    },
    "dictée"
  );
  assert.ok((await confirmerBrouillon(A, c2.id)).succes);
  await enregistrerPrecisions(A, c2.id, [
    {
      sujet: SUJET_MAIN_OEUVRE,
      libellePrestation: "Main d'œuvre",
      valeur: ecrireChoix({ mode: "ligne", parts: {}, retires: [] }),
      lisible: "main d'œuvre",
    },
  ]);
  assert.ok((await appliquerPropositionPrix(A, c2.id)).succes);
  const deMainDoeuvre2 = async () => (await listerLignesPrix(A, c2.id)).filter((l) => l.mainDoeuvre);

  await test("préparer le devis à nouveau garde sa ligne additionnée, même au forfait", async () => {
    const [l] = await deMainDoeuvre2();
    assert.equal(l?.unite, "jour/homme", "la dictée n'a pas posé la ligne de son équipe");
    const r = await poserLaMainDoeuvreDeLaFeuille(A, c2.id, null, [{ qui: "partenaire", prixId: heure.id, quantite: 2, margeTapee: "20" }], l.id);
    assert.ok(r.ok, `la feuille refuse : ${JSON.stringify(r)}`);
    await appliquerPropositionPrix(A, c2.id);
    assert.deepEqual(
      (await deMainDoeuvre2()).map((x) => ({ q: Number(x.quantite), unite: x.unite, montant: Number(x.montant) })),
      [{ q: 1, unite: "forfait", montant: 1720 }],
      "la dictée a posé une seconde ligne, ou repris le dessus sur la sienne"
    );
  });

  await test("renommée au doigt, sa ligne reste la sienne : préparer à nouveau n'en pose pas une seconde", async () => {
    const [l] = await deMainDoeuvre2();
    await modifierLignePrix(A, l.id, { libelle: "Main d’œuvre de l’équipe" });
    await appliquerPropositionPrix(A, c2.id);
    assert.deepEqual(
      (await deMainDoeuvre2()).map((x) => [x.libelle, Number(x.montant)]),
      [["Main d’œuvre de l’équipe", 1720]],
      "deux lignes de main d'œuvre : la dictée a posé la sienne à côté"
    );
  });

  // **« Ajouter une TVA » puis « Main d'œuvre »** — sa capture du 30 décembre
  // 2026 : la TVA naît avec une ligne vide (`ajouterCategorieTvaAction`), et la
  // main d'œuvre se posait sous elle, la ligne vide restant entre les deux.
  const c3 = await chantiersRepo.creerChantier(A, { nom: "Une TVA à 10 %" });
  await test("la ligne vide de la TVA se remplit : une seule ligne, à sa place, Main d'œuvre à 10 %", async () => {
    const tracee = await ajouterLignePrix(A, c3.id, "Abattage", "300");
    const vide = await ajouterLignePrix(A, c3.id, "", "0.00", { tauxTva: "10.00" });
    const r = await poserLaMainDoeuvreDeLaFeuille(A, c3.id, "10.00", [equipe(1, 1, "400")], null, vide.id);
    assert.ok(r.ok, `la feuille refuse : ${JSON.stringify(r)}`);
    assert.equal(r.ligne.id, vide.id, "la main d'œuvre s'est posée sous la ligne vide au lieu de la remplir");
    const toutes = await listerLignesPrix(A, c3.id);
    assert.deepEqual(
      toutes.map((l) => ({ id: l.id, libelle: l.libelle, mo: l.mainDoeuvre, montant: Number(l.montant), taux: l.tauxTva, ordre: l.ordre })),
      [
        { id: tracee.id, libelle: "Abattage", mo: false, montant: 300, taux: null, ordre: tracee.ordre },
        { id: vide.id, libelle: "Main d’œuvre", mo: true, montant: 400, taux: "10.00", ordre: vide.ordre },
      ]
    );
  });

  await test("une ligne où quelque chose est écrit ne se remplit pas : la main d'œuvre se pose après", async () => {
    const [tracee] = await listerLignesPrix(A, c3.id);
    const r = await poserLaMainDoeuvreDeLaFeuille(A, c3.id, null, [equipe(1, 1, "400")], null, tracee.id);
    assert.ok(r.ok, `la feuille refuse : ${JSON.stringify(r)}`);
    assert.notEqual(r.ligne.id, tracee.id);
    assert.equal((await listerLignesPrix(A, c3.id)).find((l) => l.id === tracee.id)?.libelle, "Abattage");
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
