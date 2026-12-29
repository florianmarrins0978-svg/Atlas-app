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
import { preparerPropositionPrix, questionMainOeuvre } from "../src/server/chiffrage/proposition-prix";
import { brouillonVide, type PropositionExtraction } from "../src/server/ai/schemas/extraction";
import { ecrireChoix, SUJET_MAIN_OEUVRE, type ChoixMainOeuvre } from "../src/lib/main-oeuvre-dictee";
import { appliquerPropositionPrix } from "../src/server/chiffrage/appliquer-proposition";
import { getOuCreerDevisBrouillon } from "../src/server/repositories/devis";
import { listerLignesPrix, modifierLignePrix } from "../src/server/repositories/lignes-prix";
import { enregistrerPrecisionsEtReprendre, questionsRestantes } from "../src/server/services/devis-depuis-dictee";
import { fermerLimiteur } from "../src/server/rate-limit";
import { ajouterPrixAchat, creerSociete, reglerMarge, reglerMargeSociete } from "../src/server/repositories/fournisseurs-partenaires";
import { nettoyerBase } from "./_test-db";

// **La main d'œuvre qu'il dicte, au prix de SES tarifs** : ses messages du
// 21 octobre 2026, avec ses chiffres à lui (capture de « Mes tarifs ») :
//
// - *« deux hommes et une mini pelle, sur les deux il y en a un qui sera
//   affilié à la mini pelle : ça fait 400 plus 500 par jour »* ;
// - *« à partir du moment où il dicte deux jours à trois, il compte de la main
//   d'œuvre : il faut lui demander comment la répartir ; s'il ne parle pas de
//   jours et d'hommes, ce sont les prix des grilles qui l'emportent »* ;
// - son devis 067 : un tarif « Évacuation » reconnu construisait le devis
//   ENTIER avec lui, et l'abattage, le démontage et la main d'œuvre
//   disparaissaient.
//
// Sous `atlas_app`, du brouillon jusqu'aux lignes proposées.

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

async function sonEntreprise(n: string) {
  const { entreprise: e, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `MO ${n}` },
    { email: `mo-${n}-${Date.now()}@t.test` }
  );
  const A = { entrepriseId: e.id, utilisateurId };
  for (const [intitule, prix, unite] of [
    ["Broyeur", "250", "forfait"],
    ["Mini pelle", "400", "forfait"],
    ["Fendeuse", "150", "forfait"],
    ["Mains d'œuvre plus mini pelle", "500", "forfait"],
    ["Évacuation", "150", "forfait"],
    ["Main d'œuvre", "400", "jour/homme"],
  ] as const) {
    await tarifsRepo.creerTarif(A, { intitule, prix, unite });
  }
  await poserPrixGrille(A, "haie", CELLULE_HAIE, "15");
  return A;
}

async function chantierDicte(
  A: { entrepriseId: string; utilisateurId: string },
  dictee: Partial<PropositionExtraction>
) {
  const c = await chantiersRepo.creerChantier(A, { nom: "Dicté" });
  await brouillonsRepo.enregistrerGeneration(A, c.id, { ...brouillonVide(), ...dictee }, "dictée");
  assert.ok((await confirmerBrouillon(A, c.id)).succes);
  return c;
}

const lignes = async (A: { entrepriseId: string; utilisateurId: string }, id: string) =>
  (await preparerPropositionPrix(A, id))!.lignes.map((l) => [l.libelle, l.montant === null ? null : Number(l.montant)]);

async function repondre(A: { entrepriseId: string; utilisateurId: string }, id: string, choix: ChoixMainOeuvre) {
  await enregistrerPrecisions(A, id, [
    { sujet: SUJET_MAIN_OEUVRE, libellePrestation: "Main d'œuvre", valeur: ecrireChoix(choix), lisible: "main d'œuvre" },
  ]);
}

async function main() {
  await nettoyerBase();

  await test("« deux hommes et une mini pelle, une journée » : 400 € de main d'œuvre plus 500 € de mini pelle avec son homme", async () => {
    const A = await sonEntreprise("deux");
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Terrassement d'une allée" }],
      materiel: [{ ...base, libelle: "Mini pelle" }],
      dureePrevue: "1 jour",
      tailleEquipe: "2 hommes",
    });
    assert.deepEqual(await lignes(A, c.id), [
      ["Terrassement d'une allée", 400],
      ["Mini pelle", 500],
    ]);
  });

  await test("son devis 067, deux jours à trois avec mini pelle : rien ne disparaît, 1 600 € de main d'œuvre et 2 × 500 € de mini pelle", async () => {
    const A = await sonEntreprise("067");
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Abattage d'un chêne mort", nature: "abattage", espece: "chêne", quantite: "1", unite: "arbre" },
        { ...base, libelle: "Démontage d'un arbre en rétention", nature: "abattage" },
        { ...base, libelle: "Évacuation du bois", quantite: "10", unite: "tonne" },
      ],
      materiel: [{ ...base, libelle: "Broyeur" }, { ...base, libelle: "Mini-pelle" }],
      dureePrevue: "2 jours",
      tailleEquipe: "3 hommes",
    });
    const l = await lignes(A, c.id);
    const total = l.reduce((s, [, m]) => s + Number(m ?? 0), 0);
    assert.ok(l.some(([n]) => /Abattage d'un chêne mort/.test(String(n))), "l'abattage est sur le devis");
    assert.ok(l.some(([n, m]) => n === "Mini-pelle" && m === 1000), `la mini pelle, deux jours avec son homme : ${JSON.stringify(l)}`);
    assert.ok(l.some(([n, m]) => n === "Broyeur" && m === 250));
    assert.equal(total, 1600 + 1000 + 250, JSON.stringify(l));
  });

  // **Sa capture du 6 décembre 2026, sur un compte neuf** : aucun tarif, aucune
  // grille. Trois défauts sur un seul devis : *« l'application a quand même
  // posé un prix, alors que je n'ai pas dicté de prix »* (1 100 € sur le
  // cerisier : sa journée à trois hommes multipliée par des coûts que personne
  // n'avait réglés, un chef d'équipe compté en plus), *« il ne m'a pas affiché
  // la main d'œuvre »* (elle était fondue dans ces 1 100 €), et *« la taille du
  // chêne, la taille du charme, il n'a rien séparé »*. Les trois arbres
  // partageaient une ligne, et leurs trois détails s'empilaient au pied, sous
  // le pin : *« il a tout mélangé »*. Les détails sont ceux de sa capture,
  // chacun à son arbre.
  await test("compte neuf, une journée à trois hommes : aucun prix inventé, la main d'œuvre sur sa ligne, un arbre par ligne", async () => {
    const { entreprise: e, utilisateurId } = await entreprisesRepo.creerEntreprise(
      { nom: "MO compte neuf" },
      { email: `mo-neuf-${Date.now()}@t.test` }
    );
    const A = { entrepriseId: e.id, utilisateurId };
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Démontage d'un cerisier", nature: "abattage", espece: "cerisier", description: "50 cm" },
        { ...base, libelle: "Évacuation du bois", nature: "evacuation" },
        {
          ...base,
          libelle: "Élagage d'un chêne",
          nature: "elagage",
          espece: "chêne",
          detail: "Taille de cohabitation avec la maison, réduction de la hauteur.",
        },
        { ...base, libelle: "Taille d'un charme", nature: "elagage", espece: "charme", detail: "Taille en tête de chat." },
        // **Un seul travail sur le pin** (6 décembre 2026) : *« l'élagage du pin
        // et l'échenillage, c'était la même chose »*. Ce que le modèle doit
        // rendre depuis la règle de l'invite (`extraction-service.ts`), éprouvée
        // avec sa clé par `npm run verifier:chaine-dictee`.
        {
          ...base,
          libelle: "Élagage d'un pin",
          nature: "elagage",
          espece: "pin",
          detail: "Suppression du bois mort et des nids de chenilles.",
        },
      ],
      materiel: [{ ...base, libelle: "Camion" }, { ...base, libelle: "Broyeur" }],
      dureePrevue: "1 jour",
      tailleEquipe: "3 hommes",
    });

    // Sans son prix du jour, il n'y a rien à répartir : aucune carte.
    assert.equal((await questionMainOeuvre(A, c.id)).question, null);

    const p = (await preparerPropositionPrix(A, c.id))!;
    assert.equal(p.prixPropose, null, `un prix est sorti de nulle part : ${JSON.stringify(p.lignes)}`);
    assert.ok(p.lignes.every((l) => l.montant === null), JSON.stringify(p.lignes));
    assert.deepEqual(
      p.lignes.map((l) => [l.libelle.split("\n")[0], l.mainDoeuvre === true]),
      [
        ["Main d’œuvre", true],
        ["Démontage d'un cerisier", false],
        ["Élagage d'un chêne", false],
        ["Taille d'un charme", false],
        ["Élagage d'un pin", false],
        // **Le camion ne va jamais sur le devis** : sa règle du 5 août 2026,
        // redite le 6 décembre devant ce devis. Le broyeur garde sa ligne.
        ["Broyeur", false],
      ]
    );
    const ligneMO = p.lignes[0];
    assert.equal(ligneMO.quantite, "3", "une journée à trois hommes, ce sont trois jours/homme");
    assert.equal(ligneMO.unite, "jour/homme");
    assert.equal(ligneMO.hommesMainDoeuvre, 3);
    assert.match(p.explication.donneesManquantes.join(" | "), /prix du jour par homme n'est pas réglé/);
    assert.doesNotMatch(p.explication.origine, /prix d'achat/, "aucun achat n'a rien chiffré");

    // Le chemin de sa dictée jusqu'au devis : rien de chiffré, donc les lignes
    // s'écrivent « à chiffrer », et la main d'œuvre reste de la main d'œuvre.
    const r = await enregistrerPrecisionsEtReprendre(A, c.id, []);
    assert.equal(r.statut, "prepare");
    if (r.statut !== "prepare") return;
    assert.equal(r.rapport.prixImpossible, "Aucun de vos prix ne correspond, ni celui du jour par homme.");
    const ecrites = await listerLignesPrix(A, c.id);
    assert.ok(
      ecrites.every((l) => l.aChiffrer && Number(l.montant) === 0),
      `une ligne porte un prix : ${JSON.stringify(ecrites.map((l) => [l.libelle, l.montant]))}`
    );
    const mo = ecrites.filter((l) => l.mainDoeuvre);
    assert.equal(mo.length, 1, `la main d'œuvre dictée manque au devis : ${JSON.stringify(ecrites.map((l) => l.libelle))}`);
    assert.equal(Number(mo[0].quantite), 3);
    assert.equal(mo[0].unite, "jour/homme");
    assert.equal(mo[0].hommesMainDoeuvre, 3, "la feuille Main d'œuvre doit se rouvrir sur ses trois hommes");
    assert.equal(
      ecrites.filter((l) => /chêne|charme|Élagage d'un pin/.test(l.libelle)).length,
      3,
      `le chêne, le charme et le pin sont entassés : ${JSON.stringify(ecrites.map((l) => l.libelle))}`
    );
    assert.ok(
      !ecrites.some((l) => /camion/i.test(l.libelle)),
      `le camion est sur le devis : ${JSON.stringify(ecrites.map((l) => l.libelle))}`
    );
    // Chaque détail sous SON arbre, et aucun sous un autre.
    for (const attendu of [
      "Élagage d'un chêne\nTaille de cohabitation avec la maison, réduction de la hauteur.",
      "Taille d'un charme\nTaille en tête de chat.",
      "Élagage d'un pin\nSuppression du bois mort et des nids de chenilles.",
    ]) {
      assert.ok(
        ecrites.some((l) => l.libelle === attendu),
        `attendu « ${attendu.replace("\n", " / ")} » : ${JSON.stringify(ecrites.map((l) => l.libelle))}`
      );
    }
  });

  await test("sans jours ni hommes, sa grille l'emporte : 20 ml × 15 €, et la mini pelle seule à 400 €", async () => {
    const A = await sonEntreprise("grille");
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" }],
      materiel: [{ ...base, libelle: "Mini pelle" }],
    });
    assert.deepEqual(await lignes(A, c.id), [
      ["Taille de haie de laurier", 300],
      ["Mini pelle", 400],
    ]);
    assert.equal((await questionMainOeuvre(A, c.id)).dictee, false, "aucune question de main d'œuvre");
  });

  await test("la question se pose quand il dicte des jours et des hommes, avec la part de sa grille déjà posée", async () => {
    const A = await sonEntreprise("question");
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" },
        { ...base, libelle: "Taille de cohabitation avec la maison" },
      ],
      dureePrevue: "1 jour",
      tailleEquipe: "2 hommes",
    });
    const { dictee, question } = await questionMainOeuvre(A, c.id);
    assert.equal(dictee, true);
    assert.ok(question?.mainOeuvre, "la carte de la main d'œuvre est posée");
    assert.equal(Number(question!.mainOeuvre!.total), 800);
    const haie = question!.mainOeuvre!.travaux.find((t) => /haie/.test(t.libelle));
    assert.equal(Number(haie?.grille), 300, "le prix de sa grille accompagne le travail");
    // Sans réponse : réparti, la haie à sa case, le reste à l'autre travail.
    assert.deepEqual(await lignes(A, c.id), [
      ["Taille de haie de laurier", 300],
      ["Taille de cohabitation avec la maison", 500],
    ]);
  });

  await test("un montant écrit à l'euro près arrive au devis tel quel : 297 € et 503 €, pas 300 € et 500 €", async () => {
    // Sa réponse du 27 octobre 2026 : « si la main d'œuvre c'est 397, ça pourra
    // pas être arrondi à 10 ». La barre montrait 297 €, le devis écrivait 300 €.
    const A = await sonEntreprise("ecrit");
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" },
        { ...base, libelle: "Taille de cohabitation avec la maison" },
      ],
      dureePrevue: "1 jour",
      tailleEquipe: "2 hommes",
    });
    const { question } = await questionMainOeuvre(A, c.id);
    const cle = (motif: RegExp) => question!.mainOeuvre!.travaux.find((t) => motif.test(t.libelle))!.cle;
    await repondre(A, c.id, { mode: "reparti", parts: { [cle(/haie/)]: 297, [cle(/cohabitation/)]: 503 }, retires: [] });
    assert.deepEqual(await lignes(A, c.id), [
      ["Taille de haie de laurier", 297],
      ["Taille de cohabitation avec la maison", 503],
    ]);
  });

  await test("« sur une ligne Main d'œuvre » : la ligne Main d'œuvre à 2 jour/homme × 400 €, puis la haie à sa grille", async () => {
    const A = await sonEntreprise("ligne");
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" }],
      dureePrevue: "1 jour",
      tailleEquipe: "2 hommes",
    });
    await repondre(A, c.id, { mode: "ligne", parts: {}, retires: [] });
    const p = (await preparerPropositionPrix(A, c.id))!;
    assert.deepEqual(
      p.lignes.map((l) => [l.libelle, Number(l.montant), l.quantite, l.unite]),
      [
        ["Main d’œuvre", 800, "2", "jour/homme"],
        ["Taille de haie de laurier", 300, "20", "ml"],
      ]
    );
  });

  // **Son devis de Luc, 12 rue Marcadet, le 9 novembre 2026** : trois travaux,
  // une journée à trois, « sur une ligne Main d'œuvre ». Il a reçu UNE case
  // « Main d'œuvre : taille de haie de photinia, élagage d'un frêne,
  // plantation d'un olivier », les trois détails collés dessous. Sa demande :
  // *« une ligne main d'œuvre avec la journée à trois hommes, donc 1 200 €, et
  // en plus de ça chaque tâche a son prix : le photinia, 20 mètres linéaires à
  // 10 €, 200 € »* (`appli/soignee/devis-main-d-oeuvre-et-prix.html`).
  await test("« sur une ligne Main d'œuvre », son devis de Luc : la main d'œuvre à 1 200 €, puis chaque travail sur SA ligne, à SON prix, avec SON détail", async () => {
    const A = await sonEntreprise("luc");
    await poserPrixGrille(A, "haie", CELLULE_HAIE, "10");
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Taille de haie de photinia", nature: "haie", quantite: "20", unite: "ml", detail: "Taille des 3 faces." },
        { ...base, libelle: "Élagage d'un frêne", nature: "elagage", detail: "Taille de cohabitation avec la maison." },
        { ...base, libelle: "Plantation d'un olivier", detail: "Avec apport de terreau et d'engrais." },
      ],
      dureePrevue: "1 jour",
      tailleEquipe: "3 hommes",
    });
    await repondre(A, c.id, { mode: "ligne", parts: {}, retires: [] });
    const p = (await preparerPropositionPrix(A, c.id))!;
    assert.deepEqual(
      p.lignes.map((l) => [l.libelle, l.montant === null ? null : Number(l.montant), l.quantite, l.unite, l.mainDoeuvre === true]),
      [
        ["Main d’œuvre", 1200, "3", "jour/homme", true],
        ["Taille de haie de photinia", 200, "20", "ml", false],
        ["Élagage d'un frêne", null, "1", null, false],
        ["Plantation d'un olivier", null, "1", null, false],
      ]
    );
    // La ligne de main d'œuvre ne vend aucun travail : c'est ce qui collait
    // les trois détails sous elle.
    assert.deepEqual(p.lignes[0].prestationIds, []);
    assert.ok(p.lignes.slice(1).every((l) => l.prestationIds.length === 1), "chaque travail vend SA prestation");

    assert.ok((await appliquerPropositionPrix(A, c.id)).succes);
    assert.deepEqual(
      (await listerLignesPrix(A, c.id)).map((l) => [l.libelle, l.montant, l.aChiffrer, l.mainDoeuvre]),
      [
        ["Main d’œuvre", "1200.00", false, true],
        ["Taille de haie de photinia\nTaille des 3 faces.", "200.00", false, false],
        ["Élagage d'un frêne\nTaille de cohabitation avec la maison.", "0.00", true, false],
        ["Plantation d'un olivier\nAvec apport de terreau et d'engrais.", "0.00", true, false],
      ]
    );
    const d = await getOuCreerDevisBrouillon(A, c.id);
    assert.equal(d.totalHt, "1400.00", "la main d'œuvre PLUS le prix de chaque travail");
    assert.equal(d.mainDoeuvreHt, "1200.00", "« dont main d'œuvre HT » compte la ligne, pas la haie");
  });

  // **Sa planche du 16 novembre 2026, son « ok » du 17**
  // (`appli/soignee/carte-main-d-oeuvre-sur-une-ligne.html`) : sur une ligne,
  // la croix ne changeait rien au prix d'un travail, elle sort donc de ce mode.
  // Une croix posée en « Répartis » reste dans sa réponse quand il passe « sur
  // une ligne » ; elle ne doit plus rien changer au devis. Elle déplaçait la
  // ligne Main d'œuvre derrière le travail barré, que la carte ne montre plus
  // barré.
  await test("« sur une ligne », une croix posée avant en « Répartis » ne change plus rien au devis", async () => {
    const A = await sonEntreprise("ligne-croix");
    await poserPrixGrille(A, "haie", CELLULE_HAIE, "10");
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Taille de haie de photinia", nature: "haie", quantite: "20", unite: "ml" },
        { ...base, libelle: "Élagage d'un frêne", nature: "elagage" },
        { ...base, libelle: "Plantation d'un olivier" },
      ],
      dureePrevue: "1 jour",
      tailleEquipe: "3 hommes",
    });
    const { question } = await questionMainOeuvre(A, c.id);
    const travaux = question!.mainOeuvre!.travaux;
    const devis = async (retires: string[]) => {
      await repondre(A, c.id, { mode: "ligne", parts: {}, retires });
      return (await preparerPropositionPrix(A, c.id))!.lignes.map((l) => [l.libelle, l.montant === null ? null : Number(l.montant)]);
    };
    const sansCroix = await devis([]);
    assert.deepEqual(sansCroix, [
      ["Main d’œuvre", 1200],
      ["Taille de haie de photinia", 200],
      ["Élagage d'un frêne", null],
      ["Plantation d'un olivier", null],
    ]);
    assert.deepEqual(await devis([travaux[0].cle]), sansCroix, "la haie barrée en « Répartis » a déplacé la main d'œuvre");
    assert.deepEqual(await devis(travaux.map((t) => t.cle)), sansCroix, "tout barré en « Répartis » a envoyé la main d'œuvre en bas");
    // Ce que la carte montre à la place de la croix : le prix de chaque travail sur ce devis.
    assert.deepEqual(
      travaux.map((t) => [t.libelle, t.prixSurUneLigne === null ? null : Number(t.prixSurUneLigne)]),
      [
        ["Taille de haie de photinia", 200],
        ["Élagage d'un frêne", null],
        ["Plantation d'un olivier", null],
      ]
    );
  });

  // **Le partenaire pris sur la question** : son « B » du 4 novembre 2026
  // (`appli/soignee/main-oeuvre-dictee-partenaires.html`). Le prix se relit en
  // base, jamais sur la parole de l'écran : une quantité mentie à la journée ne
  // passe pas, et le prix d'une autre entreprise non plus.
  const sesPartenaires = async (A: { entrepriseId: string; utilisateurId: string }) => {
    await reglerMarge(A, "mainOeuvre", "1.20");
    const durand = await creerSociete(A, "partenaire", "Élagage Durand");
    await reglerMargeSociete(A, durand.id, "1.35");
    const morel = await creerSociete(A, "partenaire", "Terrassement Morel");
    const journee = await ajouterPrixAchat(A, durand.id, { nom: "Démontage sur corde", unite: "journée", prixHt: "450", tauxTva: null, source: "essai" });
    const heure = await ajouterPrixAchat(A, morel.id, { nom: "Mini-pelle avec chauffeur", unite: "heure", prixHt: "60", tauxTva: null, source: "essai" });
    return { journee, heure };
  };

  await test("la question porte ses partenaires et les jours dictés", async () => {
    const A = await sonEntreprise("partenaires-question");
    const { journee } = await sesPartenaires(A);
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" }],
      dureePrevue: "2 jours",
      tailleEquipe: "2 hommes",
    });
    const mo = (await questionMainOeuvre(A, c.id)).question!.mainOeuvre!;
    assert.equal(mo.jours, 2);
    const p = mo.partenaires.find((x) => x.id === journee.id);
    assert.ok(p, `le prix de son partenaire est dans la question : ${JSON.stringify(mo.partenaires)}`);
    assert.equal(p!.venteHt, "607.50", "450 € × 1,35, sa marge à lui");
  });

  await test("un partenaire pris à la journée : 2 jours × 450 € × 1,35, quoi que l'écran envoie, et son nom reste hors de la ligne", async () => {
    const A = await sonEntreprise("partenaire-ligne");
    const { journee } = await sesPartenaires(A);
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" }],
      dureePrevue: "2 jours",
      tailleEquipe: "2 hommes",
    });
    await repondre(A, c.id, { mode: "ligne", parts: {}, retires: [], partenaire: { prixId: journee.id, quantite: 99 } });
    const p = (await preparerPropositionPrix(A, c.id))!;
    assert.deepEqual(
      p.lignes.map((l) => [l.libelle, Number(l.montant), l.quantite, l.unite, l.mainDoeuvre]),
      [
        // Sa réponse du 19 novembre 2026 : le nom du partenaire ne part pas
        // chez le client. Il reste dans le calcul, que lui seul lit.
        ["Main d’œuvre", 1215, "2", "journée", true],
        ["Taille de haie de laurier", 300, "20", "ml", undefined],
      ]
    );
    assert.ok(
      p.explication.calcul.some((x) => /Élagage Durand/.test(x.detail) && /2 jours × 450\s€, plus 35\s%/.test(x.detail)),
      JSON.stringify(p.explication.calcul)
    );
  });

  await test("un partenaire à l'heure, réparti : les travaux se partagent 10 h × 60 € × 1,20", async () => {
    const A = await sonEntreprise("partenaire-reparti");
    const { heure } = await sesPartenaires(A);
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" },
        { ...base, libelle: "Taille de cohabitation avec la maison" },
      ],
      dureePrevue: "1 jour",
      tailleEquipe: "2 hommes",
    });
    await repondre(A, c.id, { mode: "reparti", parts: {}, retires: [], partenaire: { prixId: heure.id, quantite: 10 } });
    const p = (await preparerPropositionPrix(A, c.id))!;
    const total = p.lignes.reduce((s, l) => s + Number(l.montant ?? 0), 0);
    assert.equal(total, 720, JSON.stringify(p.lignes));
    assert.equal(
      p.lignes.reduce((s, l) => s + Number(l.partMainDoeuvre ?? 0), 0),
      720,
      "« dont main d'œuvre » compte le prix du partenaire"
    );
  });

  await test("le prix d'une autre entreprise ne passe pas : la main d'œuvre arrive à chiffrer, et la phrase le dit", async () => {
    const A = await sonEntreprise("partenaire-etranger");
    const B = await sonEntreprise("partenaire-autre");
    const { journee: chezB } = await sesPartenaires(B);
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" }],
      dureePrevue: "2 jours",
      tailleEquipe: "2 hommes",
    });
    await repondre(A, c.id, { mode: "ligne", parts: {}, retires: [], partenaire: { prixId: chezB.id, quantite: 2 } });
    const p = (await preparerPropositionPrix(A, c.id))!;
    assert.deepEqual(p.lignes.map((l) => l.montant), [null, "300.00"], JSON.stringify(p.lignes));
    assert.ok(p.explication.donneesManquantes.some((m) => /partenaire/.test(m)), JSON.stringify(p.explication.donneesManquantes));
  });

  // **Une seule ligne de main d'œuvre, partenaire dicté compris** (la revue du
  // 25 décembre 2026, `ARCHITECTURE.md` §769). Renommée au doigt, sa ligne ne
  // se reconnaissait plus au nom, et un partenaire dicté ensuite, avec son
  // unité, en posait une seconde à côté : la même main d'œuvre deux fois.
  await test("un partenaire dicté après sa ligne renommée n'en pose pas une seconde", async () => {
    const A = await sonEntreprise("partenaire-apres-sa-ligne");
    const { journee } = await sesPartenaires(A);
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" }],
      dureePrevue: "2 jours",
      tailleEquipe: "2 hommes",
    });
    await repondre(A, c.id, { mode: "ligne", parts: {}, retires: [] });
    assert.ok((await appliquerPropositionPrix(A, c.id)).succes);
    const deMainDoeuvre = async () => (await listerLignesPrix(A, c.id)).filter((l) => l.mainDoeuvre);
    const [sienne] = await deMainDoeuvre();
    assert.ok(sienne, "la dictée n'a pas posé sa main d'œuvre");
    await modifierLignePrix(A, sienne.id, { libelle: "Main d’œuvre de l’équipe" });
    await repondre(A, c.id, { mode: "ligne", parts: {}, retires: [], partenaire: { prixId: journee.id, quantite: 2 } });
    await appliquerPropositionPrix(A, c.id);
    assert.deepEqual(
      (await deMainDoeuvre()).map((l) => [l.libelle, l.montant]),
      [["Main d’œuvre de l’équipe", sienne.montant]],
      "le partenaire dicté a posé une seconde ligne de main d'œuvre"
    );
  });

  // **Son cas, par la dictée — 16 décembre 2026.** La feuille du devis comptait
  // déjà ses gars et sa marge ; la carte « Avant de chiffrer » ne les avait
  // pas, et sa réponse les perdait en route : un partenaire sans marge
  // enregistrée arrivait à chiffrer, et deux hommes en valaient un.
  await test("son cas par la dictée : 350 € la journée, 2 jours, 2 hommes, 20 % tapés font 4 jours à 420 €", async () => {
    const A = await sonEntreprise("partenaire-gars-marge");
    const societe = await creerSociete(A, "partenaire", "Paysages Leroy");
    const journee = await ajouterPrixAchat(A, societe.id, { nom: "Ouvrier paysagiste", unite: "journée", prixHt: "350", tauxTva: null, source: "essai" });
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" }],
      dureePrevue: "2 jours",
      tailleEquipe: "2 hommes",
    });
    await repondre(A, c.id, {
      mode: "ligne",
      parts: {},
      retires: [],
      partenaire: { prixId: journee.id, quantite: 2, hommes: 2, margeTapee: "20" },
    });
    const p = (await preparerPropositionPrix(A, c.id))!;
    const mo = p.lignes.find((l) => l.mainDoeuvre);
    assert.deepEqual(
      mo && [Number(mo.montant), mo.quantite, mo.unite],
      [1680, "4", "journée"],
      `2 hommes × 2 jours × 350 € × 1,20 : ${JSON.stringify(p.lignes)}`
    );
    assert.ok(
      p.explication.calcul.some((x) => /Paysages Leroy/.test(x.detail) && /2 hommes × 2 jours × 350\s€, plus 20\s%/.test(x.detail)),
      JSON.stringify(p.explication.calcul)
    );
  });

  await test("une marge tapée qui ne se lit pas ne chiffre rien : la main d'œuvre arrive à chiffrer, et la phrase le dit", async () => {
    const A = await sonEntreprise("partenaire-marge-illisible");
    const { journee } = await sesPartenaires(A);
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" }],
      dureePrevue: "2 jours",
      tailleEquipe: "2 hommes",
    });
    await repondre(A, c.id, { mode: "ligne", parts: {}, retires: [], partenaire: { prixId: journee.id, quantite: 2, margeTapee: "beaucoup" } });
    const p = (await preparerPropositionPrix(A, c.id))!;
    assert.deepEqual(p.lignes.map((l) => l.montant), [null, "300.00"], JSON.stringify(p.lignes));
    assert.ok(p.explication.donneesManquantes.some((m) => /marge/i.test(m)), JSON.stringify(p.explication.donneesManquantes));
  });

  // **« dont main d'œuvre HT » voit la main d'œuvre DICTÉE** (2 novembre 2026).
  // La préparation du devis écrivait la ligne « Main d'œuvre : … » sans son
  // drapeau, et les parts réparties fondues dans le prix de chaque travail :
  // le devis portait 800 € de main d'œuvre et n'en annonçait aucune sous le
  // total, ce que le client lit pour son crédit d'impôt.
  await test("« sur une ligne Main d'œuvre » : la ligne est de la main d'œuvre, et « dont » la compte", async () => {
    const A = await sonEntreprise("ligne-dont");
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" }],
      dureePrevue: "1 jour",
      tailleEquipe: "2 hommes",
    });
    await repondre(A, c.id, { mode: "ligne", parts: {}, retires: [] });
    const p = (await preparerPropositionPrix(A, c.id))!;
    assert.deepEqual(
      p.lignes.map((l) => [l.libelle, l.mainDoeuvre === true, l.partMainDoeuvre ?? null]),
      [
        ["Main d’œuvre", true, null],
        ["Taille de haie de laurier", false, null],
      ]
    );
    assert.ok((await appliquerPropositionPrix(A, c.id)).succes);
    const [ligne] = await listerLignesPrix(A, c.id);
    assert.equal(ligne.mainDoeuvre, true, "la ligne écrite n'est pas une ligne de main d'œuvre");
    const d = await getOuCreerDevisBrouillon(A, c.id);
    assert.equal(d.mainDoeuvreHt, "800.00", "« dont main d'œuvre HT » ne voit pas la ligne");
  });

  await test("réparti : chaque travail garde SA part, « dont » compte toute la main d'œuvre et pas la grille d'un travail sorti", async () => {
    const A = await sonEntreprise("reparti-dont");
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" },
        { ...base, libelle: "Taille de cohabitation avec la maison" },
        { ...base, libelle: "Démontage d'un érable", nature: "abattage" },
      ],
      dureePrevue: "1 jour",
      tailleEquipe: "2 hommes",
    });
    const { question } = await questionMainOeuvre(A, c.id);
    const cle = (motif: RegExp) => question!.mainOeuvre!.travaux.find((t) => motif.test(t.libelle))!.cle;
    // La haie sort par la croix : elle prend sa grille (300 €), qui n'est pas de la main d'œuvre dictée.
    await repondre(A, c.id, {
      mode: "reparti",
      parts: { [cle(/cohabitation/)]: 297, [cle(/érable/)]: 503 },
      retires: [cle(/haie/)],
    });
    const p = (await preparerPropositionPrix(A, c.id))!;
    assert.deepEqual(
      p.lignes.map((l) => [l.libelle, Number(l.montant), l.mainDoeuvre === true, l.partMainDoeuvre ?? null]),
      [
        ["Démontage d'un érable", 503, false, "503.00"],
        ["Taille de haie de laurier", 300, false, null],
        ["Taille de cohabitation avec la maison", 297, false, "297.00"],
      ]
    );
    assert.ok((await appliquerPropositionPrix(A, c.id)).succes);
    const ecrites = await listerLignesPrix(A, c.id);
    assert.deepEqual(
      ecrites.map((l) => [l.libelle, l.mainDoeuvre, l.partMainDoeuvre]),
      [
        ["Démontage d'un érable", false, "503.00"],
        ["Taille de haie de laurier", false, null],
        ["Taille de cohabitation avec la maison", false, "297.00"],
      ]
    );
    const d = await getOuCreerDevisBrouillon(A, c.id);
    assert.equal(d.totalHt, "1100.00");
    assert.equal(d.mainDoeuvreHt, "800.00", "« dont main d'œuvre HT » ne compte pas les parts réparties");
  });

  await test("la croix rend un travail à sa grille, ou le laisse à chiffrer et le dit", async () => {
    const A = await sonEntreprise("croix");
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" },
        { ...base, libelle: "Plantation d'une glycine" },
        { ...base, libelle: "Démontage d'un érable", nature: "abattage" },
      ],
      dureePrevue: "1 jour",
      tailleEquipe: "2 hommes",
    });
    const { question } = await questionMainOeuvre(A, c.id);
    const cle = (motif: RegExp) => question!.mainOeuvre!.travaux.find((t) => motif.test(t.libelle))!.cle;
    await repondre(A, c.id, { mode: "reparti", parts: {}, retires: [cle(/haie/), cle(/glycine/)] });
    const p = (await preparerPropositionPrix(A, c.id))!;
    const l = new Map(p.lignes.map((x) => [x.libelle, x.montant === null ? null : Number(x.montant)]));
    assert.equal(l.get("Taille de haie de laurier"), 300, "la haie à sa case de grille");
    assert.equal(l.get("Plantation d'une glycine"), null, "la glycine à chiffrer, jamais à zéro");
    assert.equal(l.get("Démontage d'un érable"), 800, "la main d'œuvre entière sur ce qui reste dedans");
    assert.ok(
      p.explication.donneesManquantes.some((d) => /glycine.*pas de prix dans votre grille/i.test(d)),
      "la phrase dit que la glycine sera à chiffrer"
    );
  });

  await test("après trois fois le même choix, la question ne se pose plus et son choix s'applique", async () => {
    const A = await sonEntreprise("retenu");
    for (let i = 0; i < 3; i++) {
      const c = await chantierDicte(A, {
        prestations: [{ ...base, libelle: `Tonte ${i}` }],
        dureePrevue: "1 jour",
        tailleEquipe: "1 homme",
      });
      await repondre(A, c.id, { mode: "ligne", parts: {}, retires: [] });
    }
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Tonte du fond" }],
      dureePrevue: "1 jour",
      tailleEquipe: "1 homme",
    });
    const { dictee, question } = await questionMainOeuvre(A, c.id);
    assert.equal(dictee, true);
    assert.equal(question, null, "la question ne revient pas");
    assert.deepEqual(await lignes(A, c.id), [
      ["Main d’œuvre", 400],
      ["Tonte du fond", null],
    ]);
  });

  await test("la carte main d'œuvre S'AJOUTE aux questions de grille, elle ne les fait pas taire", async () => {
    // Rouge de la batterie commune du 22 octobre 2026 (test-questions-chiffrage-e2e) :
    // le premier jet taisait la technique dès que des jours étaient dictés,
    // contre sa décision du 6 août (« il demande si ça change le prix »).
    const A = await sonEntreprise("questions");
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Abattage d'un chêne mort", nature: "abattage" }],
      dureePrevue: "1 jour",
      tailleEquipe: "2 hommes",
    });
    const ids = (await questionsRestantes(A, c.id, [])).map((q) => q.id.split("#")[0]);
    assert.ok(ids.includes("abattage.technique"), `la technique n'est plus demandée : ${ids.join(", ")}`);
    assert.ok(ids.includes(SUJET_MAIN_OEUVRE), `la carte main d'œuvre manque : ${ids.join(", ")}`);
  });

  await test("rejouer la dictée sur un devis déjà écrit n'est pas un prix impossible", async () => {
    // Le second appui de test-devis-depuis-dictee-e2e : « figure déjà au détail »
    // arrêtait l'écran sur un prix « impossible » au lieu de mener au devis.
    const A = await sonEntreprise("rejeu");
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Terrassement d'une allée" }],
      dureePrevue: "1 jour",
      tailleEquipe: "1 homme",
    });
    assert.ok((await appliquerPropositionPrix(A, c.id)).succes);
    const second = await appliquerPropositionPrix(A, c.id);
    assert.equal(second.succes, false, "rien n'est écrit deux fois");
    assert.ok(!second.succes && second.dejaAuDetail, "le second appui se sait déjà au devis");
  });

  // **Trouvé le 19 décembre 2026, en cherchant un cas de test** : la durée se
  // lisait au chiffrage par un lecteur à lui, qui ne gardait que l'entier.
  // « une demi-journée » comptait une journée entière de main d'œuvre, « une
  // journée et demie » (ce que la molette de la fiche écrit) une seule.
  await test("« une journée et demie » à un homme : 1,5 jour de main d'œuvre, pas 1", async () => {
    const A = await sonEntreprise("jour-et-demi");
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" },
        { ...base, libelle: "Taille de cohabitation avec la maison" },
      ],
      dureePrevue: "une journée et demie",
      tailleEquipe: "1 homme",
    });
    const { question } = await questionMainOeuvre(A, c.id);
    assert.equal(Number(question!.mainOeuvre!.total), 600, "1,5 jour × 400 €");
    assert.match(question!.mainOeuvre!.detail, /^1 homme pendant 1,5 jour, /);
  });

  await test("« une demi-journée » à deux hommes : une journée de main d'œuvre, pas deux", async () => {
    const A = await sonEntreprise("demi-journee");
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" },
        { ...base, libelle: "Taille de cohabitation avec la maison" },
      ],
      dureePrevue: "une demi-journée",
      tailleEquipe: "2 hommes",
    });
    const { question } = await questionMainOeuvre(A, c.id);
    assert.equal(Number(question!.mainOeuvre!.total), 400, "0,5 jour × 2 hommes × 400 €");
  });

  // La quantité d'une ligne chiffrée par ses prix d'achat passait par le même
  // lecteur (`completerParSesAchats`) : « 2,5 m³ » devenait 2.
  await test("2,5 m³ de terre achetés 30 € le m³, plus 20 % : 90 €, et la quantité dictée reste 2,5", async () => {
    const A = await sonEntreprise("quantite");
    await reglerMarge(A, "materiel", "1.20");
    const fournisseur = await creerSociete(A, "fournisseur", "Terres du Val");
    await ajouterPrixAchat(A, fournisseur.id, { nom: "Terre végétale", unite: "m3", prixHt: "30", tauxTva: null, source: "essai" });
    const c = await chantierDicte(A, {
      prestations: [{ ...base, libelle: "Terre végétale", quantite: "2,5", unite: "m3" }],
    });
    const p = (await preparerPropositionPrix(A, c.id))!;
    const terre = p.lignes.find((l) => /Terre végétale/.test(l.libelle));
    assert.ok(terre, JSON.stringify(p.lignes));
    assert.equal(Number(terre!.montant), 90, JSON.stringify(terre));
    assert.equal(Number(terre!.quantite), 2.5, JSON.stringify(terre));
  });

  // Les nombres dits en lettres : chaque lecteur avait sa table, arrêtée à
  // trois ou à dix, et le chiffrage prenait le plus petit mot trouvé plutôt
  // que le premier dit (19 décembre 2026).
  await test("« deux hommes et un apprenti » pendant un jour : deux hommes, pas un", async () => {
    const A = await sonEntreprise("equipe-en-mots");
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" },
        { ...base, libelle: "Taille de cohabitation avec la maison" },
      ],
      dureePrevue: "1 jour",
      tailleEquipe: "deux hommes et un apprenti",
    });
    const { question } = await questionMainOeuvre(A, c.id);
    assert.equal(Number(question!.mainOeuvre!.total), 800, "1 jour × 2 hommes × 400 €");
    assert.match(question!.mainOeuvre!.detail, /^2 hommes pendant 1 jour, /);
  });

  await test("« douze jours » à un homme : douze jours de main d'œuvre", async () => {
    const A = await sonEntreprise("douze-jours");
    const c = await chantierDicte(A, {
      prestations: [
        { ...base, libelle: "Taille de haie de laurier", nature: "haie", quantite: "20", unite: "ml" },
        { ...base, libelle: "Taille de cohabitation avec la maison" },
      ],
      dureePrevue: "douze jours",
      tailleEquipe: "1 homme",
    });
    const { question } = await questionMainOeuvre(A, c.id);
    assert.equal(Number(question!.mainOeuvre!.total), 4800, "12 jours × 400 €");
  });

  await test("« Quatre sacs de ciment » achetés 8 € le sac, plus 25 % : 40 €, quatre sacs", async () => {
    const A = await sonEntreprise("quatre-sacs");
    await reglerMarge(A, "materiel", "1.25");
    const fournisseur = await creerSociete(A, "fournisseur", "Négoce du Val");
    await ajouterPrixAchat(A, fournisseur.id, { nom: "Sac de ciment", unite: "u", prixHt: "8", tauxTva: null, source: "essai" });
    // Dans le matériel, là où la dictée le range : son libellé est sa seule
    // quantité (`completerParSesAchats`). Une ligne de travail porte la sienne.
    const c = await chantierDicte(A, { materiel: [{ ...base, libelle: "Quatre sacs de ciment" }] });
    const p = (await preparerPropositionPrix(A, c.id))!;
    const ciment = p.lignes.find((l) => /ciment/i.test(l.libelle));
    assert.ok(ciment, JSON.stringify(p.lignes));
    assert.equal(Number(ciment!.montant), 40, JSON.stringify(ciment));
    assert.equal(Number(ciment!.quantite), 4, JSON.stringify(ciment));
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
