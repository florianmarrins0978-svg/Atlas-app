// « Terminés » — les règles du mois qu'on feuillette, sans base de données.
//
// Trois choses que l'œil ne rattrape pas : dans quel mois tombe un chantier, ce
// que ce mois totalise, et ce qui reste à facturer TOUS MOIS CONFONDUS.
//
// **Refait le 22 août 2026 avec l'écran** (planche 90, proposition B). Les cas
// d'avant qui portaient encore quelque chose ont été gardés — un montant
// inconnu qui n'est pas zéro, une facture à 0,00 € qui se lit, « émise » comme
// seul état qui vaut facturé. Ceux qui décrivaient l'encart replié sont partis
// avec lui : une suite qui réclame ce que le patron a fait retirer rend son
// écran impossible à changer (`CLAUDE.md` §5 bis).

import assert from "node:assert/strict";
import {
  preparer,
  resumeDuMois,
  moisLePlusRecent,
  bornesDuFeuilletage,
  decalerMois,
  aFacturerPartout,
  factureesPartout,
  somme,
  formatEuros,
  libelleFacturee,
  libelleDateChantier,
  libelleEtatLigne,
  carreDuJour,
  numeroCourt,
  estFacture,
  trier,
  lireTri,
  estTriParDefaut,
  TRI_PAR_DEFAUT,
  type LigneTerminee,
} from "../src/lib/termines-par-mois";
import { moisEnTitre } from "../src/lib/jour";

let echecs = 0;

/** La ligne telle qu'elle se lit, morceaux recollés. */
const lue = (e: { avant: string; mot: string; apres: string }) => e.avant + e.mot + e.apres;
const lueFacturee = (f: { mot: string; suite: string }) => f.mot + f.suite;
function essai(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

const ligne = (p: Partial<LigneTerminee> & { id: string }): LigneTerminee => ({
  nom: `Chantier ${p.id}`,
  clientNom: null,
  datePlanifiee: null,
  factureNumero: null,
  factureDateEmission: null,
  factureStatut: null,
  totalTtc: null,
  totalPrevuTtc: null,
  devisDateEmission: null,
  ...p,
});

console.log("=== Le mois, et ce qu'il porte ===");

// **Quatre essais ont disparu le 23 août 2026, avec la phrase qu'ils gardaient.**
//
// Le décompte sous le mois — « 2 factures envoyées, et 620,00 € qui attendent
// leur facture » — a été remplacé, à sa demande, par celle qui vivait sous le
// titre : *« supprime ce qui est marqué sous le mois d'août et à la place tu
// écris la phrase qui est marquée sous Terminés »*. `libelleCompte` n'avait plus
// d'appelant : la garder éprouvée aurait fait croire qu'un écran l'affiche.
//
// Ce que ces essais tenaient encore de vivant — le pluriel, l'espace insécable
// des milliers — reste tenu par les essais de `resumeDuMois` ci-dessus, qui
// portent les mêmes chiffres.

essai("un chantier du 20 août est un chantier d'AOÛT, facturé ou non", () => {
  // Le sortir dans un bloc à part casserait le fil du temps : l'écran ne
  // raconterait plus le mois mais deux listes empilées.
  const mois = resumeDuMois(
    preparer([
      ligne({ id: "a", datePlanifiee: "2026-08-20", totalPrevuTtc: "1240.00" }),
      ligne({ id: "b", datePlanifiee: "2026-08-02", factureStatut: "emise", totalTtc: "1320.00" }),
    ]),
    "2026-08"
  );
  assert.equal(mois.lignes.length, 2);
  assert.equal(mois.aFacturer.length, 1);
  assert.equal(mois.facturees.length, 1);
});

essai("dans le mois, le plus récent en tête", () => {
  const lignes = preparer([
    ligne({ id: "vieux", datePlanifiee: "2026-08-02", factureStatut: "emise", totalTtc: "10.00" }),
    ligne({ id: "neuf", datePlanifiee: "2026-08-20", factureStatut: "emise", totalTtc: "20.00" }),
  ]);
  assert.deepEqual(lignes.map((l) => l.id), ["neuf", "vieux"]);
});

essai("deux chantiers du MÊME jour gardent leur ordre d'arrivée", () => {
  // Un comparateur qui répond « plus petit » à dates égales se contredit, et le
  // tri rend un ordre qu'aucune donnée n'explique : les deux factures du
  // 19 août du patron sortaient à l'envers de son écran. Trouvé sur la planche
  // 86, corrigé ici et dans la maquette.
  const lignes = preparer([
    ligne({ id: "premier", datePlanifiee: "2026-08-19", factureStatut: "emise", totalTtc: "240.00" }),
    ligne({ id: "second", datePlanifiee: "2026-08-19", factureStatut: "emise", totalTtc: "48.00" }),
  ]);
  assert.deepEqual(lignes.map((l) => l.id), ["premier", "second"]);
});

essai("le total du mois ne compte QUE ce qui est facturé", () => {
  // Mélanger le prévu et le facturé annoncerait un chiffre qui n'existe nulle
  // part : ni ce qui est rentré, ni ce qui attend. C'est exactement ce que la
  // maquette a fait une première fois — 5 868,00 €.
  const mois = resumeDuMois(
    preparer([
      ligne({ id: "a", datePlanifiee: "2026-08-02", factureStatut: "emise", totalTtc: "1320.00" }),
      ligne({ id: "b", datePlanifiee: "2026-08-20", totalPrevuTtc: "1240.00" }),
    ]),
    "2026-08"
  );
  assert.equal(mois.totalFacture, 1320);
  assert.equal(mois.totalPrevu, 1240);
});

essai("le montant affiché vient de la facture, sinon du devis", () => {
  const mois = resumeDuMois(
    preparer([
      ligne({ id: "a", datePlanifiee: "2026-08-02", factureStatut: "emise", totalTtc: "1320.00", totalPrevuTtc: "9999.00" }),
      ligne({ id: "b", datePlanifiee: "2026-08-20", totalPrevuTtc: "1240.00" }),
    ]),
    "2026-08"
  );
  assert.equal(mois.facturees[0].montant, 1320, "la facture doit primer sur le devis");
  assert.equal(mois.aFacturer[0].montant, 1240);
});

essai("une facture à 0,00 € se lit — elle ne se cache pas", () => {
  // Le patron en a une dans ses données réelles (F2026-0001). Sa réponse du
  // 10 août 2026 : on l'affiche telle quelle, sans commentaire.
  const mois = resumeDuMois(
    preparer([
      ligne({ id: "z", datePlanifiee: "2026-08-05", factureStatut: "emise", totalTtc: "0.00", factureNumero: "F2026-0001" }),
    ]),
    "2026-08"
  );
  assert.equal(mois.facturees.length, 1, "la facture nulle a disparu de l'écran");
  assert.equal(mois.facturees[0].montant, 0);
});

essai("un montant inconnu n'est pas zéro", () => {
  // Sinon on ne distinguerait plus une vraie facture à 0 € d'un devis muet.
  const mois = resumeDuMois(preparer([ligne({ id: "x", datePlanifiee: "2026-08-11" })]), "2026-08");
  assert.equal(mois.aFacturer[0].montant, null);
  assert.equal(mois.totalPrevu, 0, "un montant inconnu ne doit rien ajouter au total");
});

essai("un chantier sans date passe devant, il ne se perd pas au fond", () => {
  const lignes = preparer([
    ligne({ id: "a", datePlanifiee: "2026-08-02", factureStatut: "emise", totalTtc: "10.00" }),
    ligne({ id: "sans", datePlanifiee: null, factureStatut: "emise", totalTtc: "20.00" }),
  ]);
  assert.equal(lignes[0].id, "sans");
  assert.equal(lignes[0].cleMois, "", "un chantier sans date n'appartient à aucun mois");
});

console.log("\n=== Revenir dans le passé — sa demande du 22 août 2026 ===");

essai("l'écran s'ouvre sur le mois le plus récent qui porte quelque chose", () => {
  const lignes = preparer([
    ligne({ id: "j", datePlanifiee: "2026-07-28", factureStatut: "emise", totalTtc: "1860.00" }),
    ligne({ id: "a", datePlanifiee: "2026-08-02", factureStatut: "emise", totalTtc: "1320.00" }),
  ]);
  assert.equal(moisLePlusRecent(lignes), "2026-08");
});

essai("sans rien à montrer, aucun mois — l'écran ne feuillette pas un calendrier vide", () => {
  assert.equal(moisLePlusRecent([]), null);
  assert.equal(moisLePlusRecent(preparer([ligne({ id: "sans" })])), null);
});

essai("on recule sur le CALENDRIER, pas sur les mois qui portent quelque chose", () => {
  // Sauter d'août à mai parce que juin et juillet sont vides laisserait croire
  // que juin n'existe pas. L'écran doit pouvoir répondre « rien en juin ».
  assert.equal(decalerMois("2026-08", 1), "2026-07");
  assert.equal(decalerMois("2026-08", 3), "2026-05");
  assert.equal(decalerMois("2026-01", 1), "2025-12", "le passage d'année doit tenir");
  assert.equal(decalerMois("2025-12", -1), "2026-01", "et dans l'autre sens aussi");
  assert.equal(decalerMois("2026-08", 18), "2025-02");
});

essai("un mois sans rien rend une liste vide, pas une erreur", () => {
  const mois = resumeDuMois(
    preparer([ligne({ id: "a", datePlanifiee: "2026-08-02", factureStatut: "emise", totalTtc: "10.00" })]),
    "2026-07"
  );
  assert.equal(mois.lignes.length, 0);
  assert.equal(mois.totalFacture, 0);
});

essai("CE QUI ATTEND NE SUIT PAS LE MOIS — c'est tout l'objet de sa demande", () => {
  // « Il faut pouvoir revenir dans le passé si jamais on a du retard sur la
  // facturation. » Un chantier de juillet jamais facturé doit rester sous ses
  // yeux quand l'écran montre août — sinon il faudrait déjà savoir qu'il existe
  // pour aller le chercher.
  const lignes = preparer([
    ligne({ id: "aout", datePlanifiee: "2026-08-21", totalPrevuTtc: "620.00" }),
    ligne({ id: "retard", datePlanifiee: "2026-07-14", totalPrevuTtc: "890.00" }),
    ligne({ id: "faite", datePlanifiee: "2026-08-20", factureStatut: "emise", totalTtc: "1764.00" }),
  ]);
  const partout = aFacturerPartout(lignes);
  assert.deepEqual(partout.map((l) => l.id), ["aout", "retard"]);
  assert.equal(somme(partout), 1510);
  // Et le mois d'août, lui, n'en porte qu'un.
  assert.equal(resumeDuMois(lignes, "2026-08").aFacturer.length, 1);
  assert.equal(factureesPartout(lignes).length, 1);
});

essai("UN CHANTIER CLÔTURÉ EN AVANCE NE VIDE PAS L'ÉCRAN", () => {
  // Payé le 22 août 2026, deux suites rouges d'un coup. Clôturer un chantier
  // avant sa date le range dans « Terminés » en lui laissant sa date À VENIR.
  // L'écran s'ouvrait alors sur le mois prochain — vide — et tout le travail du
  // mois en cours avait disparu, sans rien qui dise pourquoi.
  const lignes = preparer([
    ligne({ id: "ce-mois", datePlanifiee: "2026-08-16", totalPrevuTtc: "300.00" }),
    ligne({ id: "en-avance", datePlanifiee: "2026-09-30", factureStatut: "emise", totalTtc: "500.00" }),
  ]);
  const { entree, borne } = bornesDuFeuilletage(lignes, "2026-08");
  assert.equal(entree, "2026-08", "l'écran doit s'ouvrir sur le mois courant, pas sur le futur");
  assert.equal(borne, "2026-09", "mais la flèche doit permettre d'aller voir le chantier en avance");
  assert.equal(resumeDuMois(lignes, entree).lignes.length, 1);
});

essai("sans rien ce mois-ci, on s'ouvre sur le dernier mois qui porte quelque chose", () => {
  // Après deux mois sans chantier, ouvrir sur un mois vide serait exact et
  // inutile : on montre le dernier travail plutôt qu'une page blanche.
  const lignes = preparer([
    ligne({ id: "juin", datePlanifiee: "2026-06-12", factureStatut: "emise", totalTtc: "500.00" }),
  ]);
  assert.deepEqual(bornesDuFeuilletage(lignes, "2026-08"), { entree: "2026-06", borne: "2026-08" });
});

essai("sans rien du tout, on s'ouvre sur le mois courant", () => {
  assert.deepEqual(bornesDuFeuilletage([], "2026-08"), { entree: "2026-08", borne: "2026-08" });
});

essai("« Août 2026 » s'écrit en toutes lettres, capitale en tête (le titre d'un mois de jour.ts)", () => {
  assert.equal(moisEnTitre("2026-08"), "Août 2026");
  assert.equal(moisEnTitre("2025-12"), "Décembre 2025");
});

console.log("\n=== Ce que l'écran ÉCRIT, au lieu de le coder ===");





essai("« F2026-0005 » se dit « Facture n° 5 », jamais « n° -5 »", () => {
  // Le tiret entrait dans le nombre sur la planche 90, et l'écran écrivait
  // « Facture n° -5 ». Aucun contrôle ne l'a vu : c'est la capture, regardée.
  assert.equal(numeroCourt("F2026-0005"), "Facture n° 5");
  assert.equal(numeroCourt("F2026-0012"), "Facture n° 12");
  assert.equal(numeroCourt("2026/0007"), "Facture n° 7");
  assert.equal(numeroCourt("SANS-CHIFFRE"), "Facture SANS-CHIFFRE", "un numéro qu'on ne sait pas lire se recopie");
});

essai("« Facturé le 20 août » vient de la DATE D'ÉMISSION, pas du chantier", () => {
  // Le chantier a pu être fait le 20 et facturé le 30 : lire `datePlanifiee`
  // affirmerait une date d'émission qu'on n'a pas.
  const [l] = preparer([
    ligne({
      id: "a",
      datePlanifiee: "2026-08-20",
      factureStatut: "emise",
      totalTtc: "10.00",
      factureNumero: "F2026-0005",
      factureDateEmission: "2026-08-30",
    }),
  ]);
  assert.equal(lueFacturee(libelleFacturee(l)), "Facturé le 30 août, Facture n° 5");
});

essai("« Facturé le 1ᵉʳ août » : le premier du mois comme partout (il écrivait « le 1 août »)", () => {
  const [l] = preparer([
    ligne({
      id: "a",
      datePlanifiee: "2026-07-28",
      factureStatut: "emise",
      totalTtc: "10.00",
      factureNumero: "F2026-0005",
      factureDateEmission: "2026-08-01",
    }),
  ]);
  assert.equal(lueFacturee(libelleFacturee(l)), "Facturé le 1ᵉʳ août, Facture n° 5");
});

essai("sans date d'émission, on ne l'invente pas", () => {
  const [l] = preparer([
    ligne({ id: "a", datePlanifiee: "2026-08-20", factureStatut: "emise", totalTtc: "10.00", factureNumero: "F2026-0005" }),
  ]);
  assert.equal(lueFacturee(libelleFacturee(l)), "Facture n° 5");
});

essai("le total tous mois confondus est celui de la phrase d'en-tête", () => {
  const lignes = preparer([
    ligne({ id: "a", datePlanifiee: "2026-08-02", factureStatut: "emise", totalTtc: "1320.00" }),
    ligne({ id: "j", datePlanifiee: "2026-07-28", factureStatut: "emise", totalTtc: "1860.00" }),
    ligne({ id: "x", datePlanifiee: "2026-08-20", totalPrevuTtc: "640.00" }),
  ]);
  assert.equal(somme(factureesPartout(lignes)), 3180);
  assert.equal(somme(aFacturerPartout(lignes)), 640);
});

essai("« émise » est le seul état qui vaut facturé", () => {
  // Une facture préparée mais non envoyée n'est pas partie : le chantier
  // attend toujours. Créer n'est pas envoyer.
  assert.equal(estFacture({ factureStatut: "emise" }), true);
  assert.equal(estFacture({ factureStatut: "brouillon" }), false);
  assert.equal(estFacture({ factureStatut: null }), false);
});

// ─── La date du chantier, et la ligne d'état — sa demande du 31 août 2026 ────

essai("la date du chantier s'écrit sans son année quand c'est celle du jour", () => {
  assert.equal(libelleDateChantier("2026-08-12", "2026"), "12 août");
  assert.equal(libelleDateChantier("2026-01-03", "2026"), "3 janvier");
  // Le premier du mois comme partout (`jour.ts`) : il écrivait « 1 août ».
  assert.equal(libelleDateChantier("2026-08-01", "2026"), "1ᵉʳ août");
});

essai("l'ANNÉE s'écrit dès que ce n'est plus celle du jour", () => {
  // C'est l'onglet « À facturer » qui l'impose : il mêle tous les mois, pour
  // rattraper un retard de facturation. « 14 septembre » sans année s'y lirait
  // comme le mois qui vient — et l'on croirait avoir facturé un chantier vieux
  // d'un an.
  assert.equal(libelleDateChantier("2025-09-14", "2026"), "14 septembre 2025");
  assert.equal(libelleDateChantier("2025-08-01", "2026"), "1ᵉʳ août 2025");
});

essai("sans date au planning, on n'invente rien", () => {
  assert.equal(libelleDateChantier(null, "2026"), "");
  assert.equal(libelleDateChantier("", "2026"), "");
});

// ─── LA DATE PASSE DANS LE CARRÉ — sa planche du 25 octobre 2026 ─────────────
// `appli/soignee/termines.html` : le jour du chantier en grand, à gauche de la
// rangée. La ligne d'état ne le répète donc plus.

essai("le carré porte le jour du chantier, son mois abrégé", () => {
  const [l] = preparer([ligne({ id: "a", datePlanifiee: "2026-10-09" })]);
  assert.deepEqual(carreDuJour(l, "2026"), { jour: 9, mois: "oct.", annee: null });
  const [s] = preparer([ligne({ id: "b", datePlanifiee: "2026-09-26" })]);
  assert.equal(carreDuJour(s, "2026")?.mois, "sept.");
  const [a] = preparer([ligne({ id: "c", datePlanifiee: "2026-08-27" })]);
  assert.equal(carreDuJour(a, "2026")?.mois, "août");
});

essai("le carré dit l'année quand ce n'est plus celle du jour", () => {
  // L'œil mêle tous les mois : « 14 sept. » d'il y a un an se lirait comme le mois qui vient.
  const [l] = preparer([ligne({ id: "a", datePlanifiee: "2025-09-14" })]);
  assert.deepEqual(carreDuJour(l, "2026"), { jour: 14, mois: "sept.", annee: "2025" });
});

essai("sans planning, le carré prend le jour de la facture ; sans rien, il n'y a pas de carré", () => {
  // Sa réponse du 25 octobre 2026 : la date à gauche est celle du chantier, et
  // une facture créée sans chantier daté prend le jour de sa création.
  const [f] = preparer([ligne({ id: "a", factureStatut: "emise", factureDateEmission: "2026-09-18" })]);
  assert.deepEqual(carreDuJour(f, "2026"), { jour: 18, mois: "sept.", annee: null });
  const [rien] = preparer([ligne({ id: "b" })]);
  assert.equal(carreDuJour(rien, "2026"), null);
});

essai("la ligne d'état ne porte plus que le montant prévu", () => {
  const [l] = preparer([ligne({ id: "a", datePlanifiee: "2026-08-12", totalPrevuTtc: "360.00" })]);
  // Le montant se compare par `formatEuros`, jamais par une chaîne écrite à la
  // main : l'espace qui précède le « € » est une espace fine insécable, et deux
  // caractères invisibles qui diffèrent font rougir un contrôle juste.
  assert.equal(lue(libelleEtatLigne(l, "2026")), `${formatEuros(360)} prévus`);
});

essai("un montant prévu de moins de deux euros s'accorde au singulier : « 1,50 € prévu »", () => {
  const [l] = preparer([ligne({ id: "a", datePlanifiee: "2026-08-12", totalPrevuTtc: "1.50" })]);
  assert.equal(lue(libelleEtatLigne(l, "2026")), `${formatEuros(1.5)} prévu`);
});

essai("« Pas encore facturé » n'est plus écrit nulle part", () => {
  // Sa demande du 31 août 2026, devant la planche : la capsule « À FACTURER »
  // disait déjà la même chose, sur la même ligne, à trois centimètres.
  const lignes = preparer([
    ligne({ id: "a", datePlanifiee: "2026-08-12", totalPrevuTtc: "360.00" }),
    ligne({ id: "b", datePlanifiee: "2026-08-26" }),
  ]);
  for (const l of lignes) {
    assert.ok(!/pas encore factur/i.test(lue(libelleEtatLigne(l, "2026"))), lue(libelleEtatLigne(l, "2026")));
  }
});

essai("sans devis envoyé, la ligne d'état est vide, et JAMAIS un «, » pendu", () => {
  const [l] = preparer([ligne({ id: "a", datePlanifiee: "2026-08-26" })]);
  assert.equal(lue(libelleEtatLigne(l, "2026")), "");
});

essai("sans date NI montant, la ligne d'état n'existe pas", () => {
  // L'écran n'affiche alors rien du tout : ni tiret, ni phrase de remplacement.
  // Un chantier clôturé sans être passé par le planning est dans ce cas.
  const [l] = preparer([ligne({ id: "a", termineAt: "2026-08-30T10:00:00Z" } as Partial<LigneTerminee> & { id: string })]);
  assert.equal(lue(libelleEtatLigne(l, "2026")), "");
});

essai("une fois facturé, la ligne dit la facture, le jour du chantier est dans le carré", () => {
  // « Facturé le 20 août » reste : aucun bouton ne le dit à sa place.
  const [l] = preparer([
    ligne({
      id: "a",
      datePlanifiee: "2026-08-09",
      factureStatut: "emise",
      factureDateEmission: "2026-08-20",
      totalTtc: "1240.00",
      factureNumero: "F2026-0005",
    }),
  ]);
  assert.equal(lue(libelleEtatLigne(l, "2026")), "Facturé le 20 août, Facture n° 5");
});

essai("« Facturé » sort SÉPARÉ, pour le gras doré (planche A du 24 septembre 2026)", () => {
  const [l] = preparer([
    ligne({
      id: "a",
      datePlanifiee: "2026-08-09",
      factureStatut: "emise",
      factureDateEmission: "2026-08-20",
      totalTtc: "1240.00",
      factureNumero: "F2026-0005",
    }),
  ]);
  assert.deepEqual(libelleEtatLigne(l, "2026"), {
    avant: "",
    mot: "Facturé",
    apres: " le 20 août, Facture n° 5",
  });
  // « Facture n° 5 » n'est pas « Facturé » : rien ne passe en doré.
  assert.deepEqual(
    libelleFacturee(
      preparer([ligne({ id: "b", factureStatut: "emise", factureNumero: "F2026-0005" })])[0]
    ),
    { mot: "", suite: "Facture n° 5" }
  );
  // Une rangée qui attend n'a pas de mot doré.
  const [attend] = preparer([ligne({ id: "c", datePlanifiee: "2026-08-12" })]);
  assert.equal(libelleEtatLigne(attend, "2026").mot, "");
});

// ─── SANS DATE DE PLANNING, C'EST LA FACTURE QUI DIT QUAND ──────────────────
//
// **Sa décision du 21 septembre 2026**, devant deux rangées « Mr. Julien » sans
// deuxième ligne : *« il faut même mettre la date du jour à laquelle on a créé
// la facture »*.
//
// Un chantier facturé sans être passé par le planning n'avait AUCUNE date :
// `cleMois` valait `""`, donc aucun mois ne le portait — l'œil le montrait tant
// qu'il attendait sa facture, et il disparaissait de l'écran le jour où elle
// partait, tout en comptant dans « N facturés ».

console.log("\n=== Sans date de planning : la facture dit quand ===");

essai("le mois vient de la facture quand le planning n'a rien posé", () => {
  const [l] = preparer([ligne({ id: "a", factureDateEmission: "2026-09-18" })]);
  assert.equal(l.cleMois, "2026-09");
});

essai("et le mois le retrouve, au lieu de le perdre", () => {
  const lignes = preparer([ligne({ id: "a", factureDateEmission: "2026-09-18" })]);
  assert.deepEqual(
    resumeDuMois(lignes, "2026-09").lignes.map((l) => l.id),
    ["a"]
  );
});

essai("la date de la facture va dans le carré de la rangée qui attend", () => {
  const [l] = preparer([ligne({ id: "a", factureDateEmission: "2026-09-18" })]);
  assert.equal(carreDuJour(l, "2026")?.jour, 18);
  assert.equal(lue(libelleEtatLigne(l, "2026")), "");
});

essai("le planning l'emporte quand les deux existent", () => {
  const [l] = preparer([
    ligne({ id: "a", datePlanifiee: "2026-09-11", factureDateEmission: "2026-09-18" }),
  ]);
  assert.equal(l.cleMois, "2026-09");
  assert.equal(carreDuJour(l, "2026")?.jour, 11);
});

essai("facturée sans date de planning, la date ne s'écrit PAS deux fois", () => {
  // « 18 septembre, Facturé le 18 septembre » est la répétition que le patron
  // fait retirer à chaque fois (`CLAUDE.md` §3) : c'est le mot en trop qui part.
  const [l] = preparer([
    ligne({
      id: "a",
      factureStatut: "emise",
      factureDateEmission: "2026-09-18",
      totalTtc: "480.00",
      factureNumero: "F2026-0012",
    }),
  ]);
  assert.equal(lue(libelleEtatLigne(l, "2026")), "Facturé le 18 septembre, Facture n° 12");
});

essai("une rangée sans date de facture se range toujours devant", () => {
  // Elle n'a plus aucune date connue — c'est le dernier cas où l'on n'écrit
  // rien plutôt que d'inventer.
  const lignes = preparer([
    ligne({ id: "datee", datePlanifiee: "2026-09-11" }),
    ligne({ id: "muette" }),
  ]);
  assert.deepEqual(lignes.map((l) => l.id), ["muette", "datee"]);
  assert.equal(lignes[0].cleMois, "");
});

essai("le tri place la facturée à SA date, pas en tête", () => {
  const lignes = preparer([
    ligne({ id: "vieux", datePlanifiee: "2026-08-01" }),
    ligne({ id: "sans-planning", factureDateEmission: "2026-09-18" }),
    ligne({ id: "recent", datePlanifiee: "2026-09-20" }),
  ]);
  assert.deepEqual(lignes.map((l) => l.id), ["recent", "sans-planning", "vieux"]);
});

// ─── Le bouton Filtre — sa demande du 27 septembre 2026 ─────────────────────
// Planche `appli/termines-l-ordre.html`, B retenue.

const quatre = () => preparer([
  ligne({ id: "costa", nom: "Mme Costa", datePlanifiee: "2026-09-02", devisDateEmission: "2026-08-18",
    factureStatut: "emise", factureDateEmission: "2026-09-18", totalTtc: "1120.00" }),
  ligne({ id: "frederic", nom: "Mr. Frédéric", datePlanifiee: "2026-09-08", devisDateEmission: "2026-08-25",
    factureStatut: "emise", factureDateEmission: "2026-09-25", totalTtc: "1240.00" }),
  ligne({ id: "huguette", nom: "Madame Huguette Aubry", datePlanifiee: "2026-09-12", devisDateEmission: "2026-08-29",
    totalPrevuTtc: "660.00" }),
  ligne({ id: "sans-devis", nom: "Mr. Julien", datePlanifiee: "2026-09-22" }),
]);
const ids = (l: { id: string }[]) => l.map((x) => x.id);

essai("par défaut, l'ordre d'avant : le chantier le plus récent en tête", () => {
  const l = quatre();
  assert.deepEqual(ids(trier(l, TRI_PAR_DEFAUT)), ids(l));
  assert.deepEqual(ids(l), ["sans-devis", "huguette", "frederic", "costa"]);
});

essai("chantier, du plus ancien", () => {
  assert.deepEqual(ids(trier(quatre(), { cle: "chantier", croissant: true })), ["costa", "frederic", "huguette", "sans-devis"]);
});

essai("devis : la facture sans devis va à la fin, dans les deux sens", () => {
  assert.deepEqual(ids(trier(quatre(), { cle: "devis", croissant: true })), ["costa", "frederic", "huguette", "sans-devis"]);
  assert.deepEqual(ids(trier(quatre(), { cle: "devis", croissant: false })), ["huguette", "frederic", "costa", "sans-devis"]);
});

essai("facturation : ce qui reste à facturer va à la fin, par jour du chantier", () => {
  assert.deepEqual(ids(trier(quatre(), { cle: "facture", croissant: true })), ["costa", "frederic", "sans-devis", "huguette"]);
});

essai("une facture préparée mais pas émise n'a pas de date de facturation", () => {
  const l = preparer([
    ligne({ id: "brouillon", datePlanifiee: "2026-09-01", factureStatut: "brouillon", factureDateEmission: "2026-09-01" }),
    ligne({ id: "emise", datePlanifiee: "2026-09-02", factureStatut: "emise", factureDateEmission: "2026-09-20" }),
  ]);
  assert.deepEqual(ids(trier(l, { cle: "facture", croissant: true })), ["emise", "brouillon"]);
});

essai("montant : un montant inconnu va à la fin, jamais compté zéro", () => {
  assert.deepEqual(ids(trier(quatre(), { cle: "montant", croissant: true })), ["huguette", "costa", "frederic", "sans-devis"]);
  assert.deepEqual(ids(trier(quatre(), { cle: "montant", croissant: false })), ["frederic", "costa", "huguette", "sans-devis"]);
});

essai("client : rangé sans la civilité, et à la française", () => {
  const l = preparer([
    ligne({ id: "z", nom: "Mme Zoé", datePlanifiee: "2026-09-01" }),
    ligne({ id: "e", nom: "Mr. Émile", datePlanifiee: "2026-09-02" }),
    ligne({ id: "b", nom: "Madame Bernard", datePlanifiee: "2026-09-03" }),
  ]);
  assert.deepEqual(ids(trier(l, { cle: "client", croissant: true })), ["b", "e", "z"]);
  assert.deepEqual(ids(trier(l, { cle: "client", croissant: false })), ["z", "e", "b"]);
});

essai("rangée par devis, la ligne dit la date du devis ; sans devis, rien de plus que le carré", () => {
  const [sansDevis, huguette] = quatre();
  assert.equal(lue(libelleEtatLigne(huguette, "2026", "devis")), `Devis du 29 août, ${formatEuros(660)} prévus`);
  assert.equal(lue(libelleEtatLigne(huguette, "2026")), `${formatEuros(660)} prévus`);
  assert.equal(lue(libelleEtatLigne(sansDevis, "2026", "devis")), "");
});

essai("un tri relu du téléphone : abîmé ou d'une autre version, l'ordre par défaut", () => {
  assert.deepEqual(lireTri(null), TRI_PAR_DEFAUT);
  assert.deepEqual(lireTri("pas du json"), TRI_PAR_DEFAUT);
  assert.deepEqual(lireTri('{"cle":"couleur","croissant":true}'), TRI_PAR_DEFAUT);
  assert.deepEqual(lireTri('{"cle":"devis"}'), TRI_PAR_DEFAUT);
  assert.deepEqual(lireTri('{"cle":"devis","croissant":true}'), { cle: "devis", croissant: true });
  assert.equal(estTriParDefaut(TRI_PAR_DEFAUT), true);
  assert.equal(estTriParDefaut({ cle: "chantier", croissant: true }), false);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} « Terminés » — ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
