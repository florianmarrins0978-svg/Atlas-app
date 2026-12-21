import assert from "node:assert/strict";
import {
  CHAMPS_DU_TABLEAU,
  cleDeLaPiece,
  compteDesClients,
  correctionRecue,
  entetePuisLignes,
  formatDuTableau,
  reglagesDesDecisions,
  grouperParClient,
  jourDuTableau,
  lignesCorrigees,
  lignesPourLeClient,
  lireCsv,
  lireLignes,
  montantDuTableau,
  genreDuTableau,
  normaliserAdresse,
  ordreDesDates,
  planDeRangement,
  reconnaitreColonnes,
  sansLesRetirees,
  type ClientConnu,
  type CorrectionDeLigne,
  type LigneLue,
} from "../src/lib/import-tableau";
import { complementsPourFiche } from "../src/lib/rapprochement-client";

// **IMPORTER UN TABLEAU DE DEVIS ET FACTURES** — ses demandes du 28 octobre
// 2026, planche `appli/soignee/clients-importer.html` : un export de son
// ancienne appli, une ligne par pièce ; Atlas crée les fiches et range chaque
// pièce sur la sienne. Sa règle : **« il faut zéro erreur ! Faut pas se tromper
// sur une adresse »**.
//
// Les lignes sont celles de la planche : Mme Lenoir écrit son adresse de deux
// façons (c'est la même), SCI Les Hêtres en a deux vraies, M. Bernard est déjà
// client à une autre adresse, et une facture n'a pas de nom.

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const ENTETES = ["Type", "N°", "Objet", "Date", "Client", "Adresse", "CP", "Ville", "Tél.", "Total TTC"];
const TABLEAU = [
  ENTETES,
  ["Devis", "D2025-0201", "Aménagement jardin", "03/04/2025", "Mme Lenoir", "14 rue Paul Bert", "44100", "Nantes", "06 12 48 30 77", "1 250,00"],
  ["Facture", "F2025-0163", "Aménagement jardin", "28/04/2025", "Mme Lenoir", "14, rue Paul-Bert", "44100", "NANTES", "06 12 48 30 77", "1 250,00"],
  ["Devis", "D2025-0187", "Élagage", "17/02/2025", "M. Guérin", "2 chemin des Vignes", "44120", "Vertou", "06 70 21 55 12", "2 640,00"],
  ["Facture", "F2025-0201", "Élagage", "14/03/2025", "M. Guérin", "2 chemin des Vignes", "44120", "Vertou", "06 70 21 55 12", "2 640,00"],
  ["Facture", "F2025-0122", "Taille de haie", "06/01/2025", "M. Bernard", "12 rue des Lilas", "44000", "Nantes", "06 33 18 90 41", "195,00"],
  ["Devis", "D2025-0244", "Entretien des espaces verts", "20/05/2025", "SCI Les Hêtres", "40 bd Victor Hugo", "44200", "Nantes", "02 40 11 22 33", "4 180,00"],
  ["Facture", "F2025-0230", "Entretien des espaces verts", "02/06/2025", "SCI Les Hêtres", "40 boulevard Victor-Hugo", "44200", "Nantes", "02 40 11 22 33", "4 180,00"],
  ["Facture", "F2025-0277", "Création de massifs", "03/09/2025", "SCI Les Hêtres", "12 rue de la Paix", "44000", "Nantes", "02 40 11 22 33", "960,00"],
  ["Devis", "D2025-0310", "Création d'une pelouse", "08/10/2025", "Mme Le Goff", "7 impasse du Lavoir", "44400", "Rezé", "", "780,00"],
  ["Facture", "F2024-0097", "Débroussaillage", "09/10/2024", "", "9 rue de la Gare", "44230", "Saint-Sébastien-sur-Loire", "06 81 44 02 19", "310,00"],
  // Le même numéro deux fois : il ne se range qu'une fois.
  ["Facture", "F2025-0122", "Taille de haie", "06/01/2025", "M. Bernard", "12 rue des Lilas", "44000", "Nantes", "06 33 18 90 41", "195,00"],
];

const BERNARD: ClientConnu = {
  id: "c-bernard",
  nom: "M. Bernard",
  telephone: "06 33 18 90 41",
  email: null,
  adresse: "21 quai de la Fosse, 44000 Nantes",
  creeLe: "2026-01-01",
};
const LE_GOFF_SANS_ADRESSE: ClientConnu = {
  id: "c-legoff",
  nom: "Mme Le Goff",
  telephone: null,
  email: null,
  adresse: null,
  creeLe: "2026-02-01",
};

function lire(grille = TABLEAU) {
  const r = reconnaitreColonnes(grille[0], grille.slice(1));
  return lireLignes(grille, { colonnes: r.colonnes, ordreDate: r.ordreDate === "doute" ? null : r.ordreDate });
}
const nomsDe = (l: LigneLue[]) => l.map((x) => x.numero).join(",");

console.log("=== Importer un tableau de devis et factures ===\n");

// ── Lire un CSV ──────────────────────────────────────────────────────────────
cas("un CSV français : point-virgule, guillemets, retour à la ligne dans une case, BOM", () => {
  const texte = '﻿Type;Client;Objet\r\nDevis;"Mme Lenoir";"Aménagement\njardin; côté rue"\r\n\r\nFacture;M. Guérin;"Le ""grand"" chêne"\r\n';
  const g = lireCsv(new TextEncoder().encode(texte));
  assert.deepEqual(g, [
    ["Type", "Client", "Objet"],
    ["Devis", "Mme Lenoir", "Aménagement\njardin; côté rue"],
    ["Facture", "M. Guérin", 'Le "grand" chêne'],
  ]);
});
cas("un CSV à virgules se lit aussi", () => {
  const g = lireCsv(new TextEncoder().encode('Type,Client,Total TTC\nFacture,M. Guérin,"2 640,00"\n'));
  assert.deepEqual(g[1], ["Facture", "M. Guérin", "2 640,00"]);
});
cas("un CSV écrit par un vieil Excel (Windows-1252) garde ses accents", () => {
  // « Élagage » en Windows-1252 : É = 0xC9.
  const octets = new Uint8Array([0x54, 0x79, 0x70, 0x65, 0x3b, 0x4f, 0x62, 0x6a, 0x65, 0x74, 0x0a, 0x44, 0x65, 0x76, 0x69, 0x73, 0x3b, 0xc9, 0x6c, 0x61, 0x67, 0x61, 0x67, 0x65]);
  assert.deepEqual(lireCsv(octets)[1], ["Devis", "Élagage"]);
});

// ── Reconnaître les colonnes ─────────────────────────────────────────────────
cas("un tableau ordinaire : chaque colonne reconnue, aucune hésitation", () => {
  const r = reconnaitreColonnes(ENTETES, TABLEAU.slice(1));
  assert.deepEqual(r.hesite, []);
  assert.equal(r.colonnes["Client"], 4);
  assert.equal(r.colonnes["Numéro"], 1);
  assert.equal(r.colonnes["Montant TTC"], 9);
  assert.equal(r.colonnes["Téléphone"], 8);
  assert.equal(r.colonnes["Code postal"], 6);
  assert.equal(r.colonnes["Adresse du chantier"], undefined, "aucune colonne de chantier dans ce tableau");
  assert.equal(r.ordreDate, "jma");
});
cas("deux colonnes de dates sans nom qui tranche : Atlas hésite, et ne choisit pas", () => {
  const r = reconnaitreColonnes(["Type", "N°", "Date 1", "Date 2", "Client", "Lieu intervention", "Total TTC"], []);
  assert.deepEqual(r.hesite, ["Date"]);
  assert.equal(r.colonnes["Date"], undefined);
  assert.deepEqual(r.candidats["Date"], [2, 3]);
  assert.equal(r.colonnes["Adresse du chantier"], 5, "« Lieu intervention » est l'adresse du chantier");
});
cas("la date d'échéance n'est pas la date de la pièce", () => {
  const r = reconnaitreColonnes(["Date", "Date d'échéance", "Client", "Type"], []);
  assert.deepEqual(r.hesite, []);
  assert.equal(r.colonnes["Date"], 0);
});
cas("« Adresse client » est l'adresse, pas le client ; « N° client » n'est pas le numéro de la pièce", () => {
  const r = reconnaitreColonnes(["N° client", "Nom", "Adresse client", "Adresse du chantier", "N° facture", "Type"], []);
  assert.equal(r.colonnes["Client"], 1);
  assert.equal(r.colonnes["Adresse"], 2);
  assert.equal(r.colonnes["Adresse du chantier"], 3);
  assert.equal(r.colonnes["Numéro"], 4);
});
cas("un total HT n'est jamais pris pour le TTC ; un « Total » sans précision fait hésiter", () => {
  assert.equal(reconnaitreColonnes(["Client", "Type", "Total HT"], []).colonnes["Montant TTC"], undefined);
  const r = reconnaitreColonnes(["Client", "Type", "Total"], []);
  assert.ok(r.hesite.includes("Montant TTC"), "« Total » peut être HT : on demande");
});
cas("sans colonne Type, Atlas demande ce que contient le tableau", () => {
  assert.ok(reconnaitreColonnes(["Client", "N°", "Date"], []).hesite.includes("Type"));
});
cas("tous les champs de la planche existent", () => {
  assert.deepEqual([...CHAMPS_DU_TABLEAU], ["Client", "Type", "Numéro", "Objet", "Date", "Adresse", "Code postal", "Ville", "Adresse du chantier", "Téléphone", "Montant TTC"]);
});

// ── Les dates ────────────────────────────────────────────────────────────────
cas("une date française se lit jour, mois, année", () => {
  assert.equal(jourDuTableau("03/04/2025", "jma"), "2025-04-03");
  assert.equal(jourDuTableau("3/4/25", "jma"), "2025-04-03");
  assert.equal(jourDuTableau("2025-04-03", "jma"), "2025-04-03", "une date ISO se lit quel que soit l'ordre");
  assert.equal(jourDuTableau("31/02/2025", "jma"), null, "un 31 février n'existe pas");
  assert.equal(jourDuTableau("", "jma"), null);
});
cas("une date d'Excel (un nombre de jours) se lit", () => {
  assert.equal(jourDuTableau("45750", "jma"), "2025-04-03");
});
cas("l'ordre se DÉDUIT de la colonne ; s'il ne se déduit pas, Atlas hésite", () => {
  assert.equal(ordreDesDates(["03/04/2025", "28/04/2025"]), "jma", "un 28 ne peut être qu'un jour");
  assert.equal(ordreDesDates(["04/03/2025", "04/28/2025"]), "mja", "une date américaine");
  assert.equal(ordreDesDates(["03/04/2025", "05/06/2025"]), "doute", "3 avril ou 4 mars : on demande");
  assert.equal(ordreDesDates(["2025-04-03", "45750"]), "amj");
  assert.equal(ordreDesDates(["", "rien"]), null);
});

// ── Montants, genres, adresses ───────────────────────────────────────────────
cas("un montant s'écrit de toutes les façons d'un tableau", () => {
  assert.equal(montantDuTableau("1 250,00"), "1250.00");
  assert.equal(montantDuTableau("1 250,00 €"), "1250.00");
  assert.equal(montantDuTableau("1.250,00"), "1250.00");
  assert.equal(montantDuTableau("1250.5"), "1250.50");
  assert.equal(montantDuTableau("1250"), "1250.00");
  assert.equal(montantDuTableau(""), null);
  assert.equal(montantDuTableau("à voir"), null);
  assert.equal(montantDuTableau("-120,00"), null, "un montant négatif est un avoir, pas un devis ni une facture");
});
cas("devis ou facture se lit dans le mot ; un avoir n'est ni l'un ni l'autre", () => {
  assert.equal(genreDuTableau("Facture"), "facture");
  assert.equal(genreDuTableau("FACT"), "facture");
  assert.equal(genreDuTableau("Devis"), "devis");
  assert.equal(genreDuTableau("Avoir"), null);
  assert.equal(genreDuTableau(""), null);
});
cas("la même adresse écrite autrement reste la même ; une autre adresse, non", () => {
  assert.equal(normaliserAdresse("14 rue Paul Bert, 44100 Nantes"), normaliserAdresse("14, rue Paul-Bert, 44100 NANTES"));
  assert.equal(normaliserAdresse("40 bd Victor Hugo, 44200 Nantes"), normaliserAdresse("40 boulevard Victor-Hugo, 44200 Nantes"));
  assert.notEqual(normaliserAdresse("40 bd Victor Hugo, 44200 Nantes"), normaliserAdresse("12 rue de la Paix, 44000 Nantes"));
});

// ── Les lignes ───────────────────────────────────────────────────────────────
cas("les lignes lues : un double compté une fois, la ligne sans nom gardée", () => {
  const l = lire();
  assert.equal(l.lignes.length, 10, "onze lignes, dont un double");
  assert.equal(l.doubles, 1);
  assert.equal(l.lignes.filter((x) => x.genre === "devis").length, 4);
  assert.equal(l.lignes.filter((x) => x.genre === "facture").length, 6);
  const lenoir = l.lignes[0];
  assert.deepEqual(
    [lenoir.genre, lenoir.numero, lenoir.objet, lenoir.jour, lenoir.montant, lenoir.nom, lenoir.adresse, lenoir.telephone],
    ["devis", "D2025-0201", "Aménagement jardin", "2025-04-03", "1250.00", "Mme Lenoir", "14 rue Paul Bert, 44100 Nantes", "06 12 48 30 77"]
  );
});
cas("une ligne ni devis ni facture n'est pas reprise, et se compte", () => {
  const l = lire([ENTETES, ["Avoir", "A1", "", "01/01/2025", "M. X", "", "", "", "", "-50,00"], TABLEAU[1]]);
  assert.equal(l.lignes.length, 1);
  assert.equal(l.ignorees, 1);
});
// **Une simple liste de clients n'est pas un tableau de pièces** : sans
// numéro, sans date et sans montant, une ligne ne devient pas une facture,
// même s'il a répondu « que des factures ». Ce serait inventer un document.
cas("une ligne sans numéro, sans date ni montant n'est pas une pièce", () => {
  const g = [["Client", "Adresse"], ["M. Contact", "1 rue Basse"], ["Mme Voisine", "2 rue Haute"]];
  const r = reglagesDesDecisions(g, { genreFixe: "facture" });
  assert.ok(r.ok);
  if (!r.ok) return;
  const l = lireLignes(g, r.reglages);
  assert.deepEqual([l.lignes.length, l.ignorees], [0, 2]);
});
cas("un code postal perdu par Excel (1000 pour 01000) retrouve son zéro", () => {
  const l = lire([ENTETES, ["Devis", "D1", "", "01/01/2025", "M. Ain", "3 rue Haute", "1000", "Bourg", "", "10,00"]]);
  assert.equal(l.lignes[0].adresse, "3 rue Haute, 01000 Bourg");
});

// ── Par client : ZÉRO ERREUR SUR UNE ADRESSE ─────────────────────────────────
cas("par client : Lenoir sans question, Les Hêtres a deux adresses, Bernard diffère de sa fiche", () => {
  const { groupes, sansNom } = grouperParClient(lire().lignes, [BERNARD], {});
  const parNom = Object.fromEntries(groupes.map((g) => [g.nom, g]));
  assert.equal(parNom["Mme Lenoir"].conflit, null, "deux écritures de la même adresse ne sont pas deux adresses");
  assert.equal(parNom["SCI Les Hêtres"].conflit, "deux");
  assert.equal(parNom["SCI Les Hêtres"].adresses.length, 2);
  assert.equal(parNom["M. Bernard"].conflit, "fiche");
  assert.equal(parNom["M. Bernard"].deja?.id, "c-bernard");
  assert.equal(sansNom.length, 1);
  // Ce qui attend une réponse passe en tête.
  assert.deepEqual(groupes.slice(0, 2).map((g) => g.conflit).sort(), ["deux", "fiche"]);
  assert.equal(nomsDe(parNom["SCI Les Hêtres"].lignes), "F2025-0277,F2025-0230,D2025-0244", "ses pièces, la plus récente d'abord");
});
cas("rien ne se range tant qu'une adresse attend sa réponse", () => {
  const p = planDeRangement(lire().lignes, [BERNARD], {}, {});
  assert.equal(p.ok, false);
  if (!p.ok) assert.equal(p.adresses, 2);
});
cas("ses réponses : la seconde adresse des Hêtres devient celle du chantier, Bernard garde la sienne", () => {
  const lignes = lire().lignes;
  const { groupes } = grouperParClient(lignes, [BERNARD], {});
  const hetres = groupes.find((g) => g.nom === "SCI Les Hêtres")!;
  const k = hetres.adresses.findIndex((a) => a.lieu.startsWith("40 bd"));
  const p = planDeRangement(lignes, [BERNARD], { [hetres.cle]: k, [groupes.find((g) => g.nom === "M. Bernard")!.cle]: "meme" }, {});
  assert.ok(p.ok);
  if (!p.ok) return;
  const h = p.clients.find((c) => c.nom === "SCI Les Hêtres")!;
  assert.equal(h.existant, null);
  assert.equal(h.adresse, "40 bd Victor Hugo, 44200 Nantes", "l'adresse telle qu'elle apparaît la première fois");
  assert.deepEqual(
    h.pieces.map((x) => [x.numero, x.chantier]),
    [["F2025-0277", "12 rue de la Paix, 44000 Nantes"], ["F2025-0230", null], ["D2025-0244", null]]
  );
  const b = p.clients.find((c) => c.existant === "c-bernard")!;
  assert.equal(b.pieces[0].chantier, "12 rue des Lilas, 44000 Nantes", "l'adresse du tableau reste sur sa pièce, comme chantier");
  assert.equal(p.sansNom, 1, "la ligne sans nom n'est pas rangée tant qu'on ne l'a pas tapé");
});
cas("« ce sont deux clients différents » : une fiche par adresse", () => {
  const lignes = lire().lignes;
  const { groupes } = grouperParClient(lignes, [], {});
  const hetres = groupes.find((g) => g.nom === "SCI Les Hêtres")!;
  const p = planDeRangement(lignes, [], { [hetres.cle]: "deux" }, {});
  assert.ok(p.ok);
  if (!p.ok) return;
  const fiches = p.clients.filter((c) => c.nom === "SCI Les Hêtres");
  assert.equal(fiches.length, 2);
  assert.deepEqual(fiches.map((f) => f.pieces.length).sort(), [1, 2]);
  assert.ok(fiches.every((f) => f.pieces.every((x) => x.chantier === null)));
});
cas("« c'est un autre client » : une nouvelle fiche à l'adresse du tableau, Bernard intact", () => {
  const lignes = lire().lignes;
  const { groupes } = grouperParClient(lignes, [BERNARD], {});
  const choix = Object.fromEntries(groupes.filter((g) => g.conflit).map((g) => [g.cle, g.conflit === "deux" ? 0 : "autre"]));
  const p = planDeRangement(lignes, [BERNARD], choix as Record<string, 0 | "autre">, {});
  assert.ok(p.ok);
  if (!p.ok) return;
  const b = p.clients.filter((c) => c.nom === "M. Bernard");
  assert.equal(b.length, 1);
  assert.equal(b[0].existant, null);
  assert.equal(b[0].adresse, "12 rue des Lilas, 44000 Nantes");
});
cas("un client déjà là, sans adresse : sa fiche reçoit celle du tableau (sa réponse du 28 octobre)", () => {
  const lignes = lire().lignes;
  const { groupes } = grouperParClient(lignes, [LE_GOFF_SANS_ADRESSE], {});
  const choix = Object.fromEntries(groupes.filter((g) => g.conflit).map((g) => [g.cle, 0]));
  const p = planDeRangement(lignes, [LE_GOFF_SANS_ADRESSE], choix, {});
  assert.ok(p.ok);
  if (!p.ok) return;
  const lg = p.clients.find((c) => c.existant === "c-legoff")!;
  assert.equal(lg.adresse, "7 impasse du Lavoir, 44400 Rezé", "l'adresse à compléter part avec la fiche ; le serveur n'écrit que dans le vide");
  assert.equal(lg.pieces[0].chantier, null);
});
cas("un nom tapé range sa pièce ; s'il est celui d'un client du tableau, elle le rejoint", () => {
  const lignes = lire().lignes;
  const { groupes, sansNom } = grouperParClient(lignes, [], {});
  const choix = Object.fromEntries(groupes.filter((g) => g.conflit).map((g) => [g.cle, 0]));
  const p = planDeRangement(lignes, [], choix, { [sansNom[0].rang]: { nom: "mme lenoir" } });
  assert.ok(p.ok);
  if (!p.ok) return;
  assert.equal(p.sansNom, 0);
  const lenoir = p.clients.find((c) => c.nom === "Mme Lenoir")!;
  assert.equal(lenoir.pieces.length, 3);
  // Son adresse n'est pas celle de Mme Lenoir : elle reste sur la pièce, comme chantier.
  assert.equal(lenoir.pieces.find((x) => x.numero === "F2024-0097")!.chantier, "9 rue de la Gare, 44230 Saint-Sébastien-sur-Loire");
});
cas("la colonne du chantier, quand elle existe, tranche sans question", () => {
  const entetes = [...ENTETES, "Lieu intervention"];
  const g = [
    entetes,
    [...TABLEAU[6], ""],
    [...TABLEAU[7], ""],
    ["Facture", "F2025-0277", "Création de massifs", "03/09/2025", "SCI Les Hêtres", "40 bd Victor Hugo", "44200", "Nantes", "02 40 11 22 33", "960,00", "12 rue de la Paix, 44000 Nantes"],
  ];
  const lignes = lire(g).lignes;
  const { groupes } = grouperParClient(lignes, [], {});
  assert.equal(groupes[0].conflit, null);
  const p = planDeRangement(lignes, [], {}, {});
  assert.ok(p.ok);
  if (!p.ok) return;
  assert.equal(p.clients[0].pieces.find((x) => x.numero === "F2025-0277")!.chantier, "12 rue de la Paix, 44000 Nantes");
});
cas("la clé d'une pièce : son numéro quand elle en a un, sinon tout ce qu'elle dit", () => {
  const [a] = lire().lignes;
  assert.equal(cleDeLaPiece(a), "devis|D2025-0201");
  assert.notEqual(cleDeLaPiece({ ...a, numero: null }), cleDeLaPiece({ ...a, numero: null, montant: "1.00" }));
});

// ── Ses réponses, et ce qui manque encore ───────────────────────────────────
cas("un tableau ordinaire se range sans aucune réponse", () => {
  const r = reglagesDesDecisions(TABLEAU, {});
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.reglages.ordreDate, "jma");
});
cas("deux dates : rien ne se range avant qu'il ait choisi, puis tout se lit avec SA colonne", () => {
  const g = [["Type", "Client", "Date 1", "Date 2"], ["Devis", "M. X", "03/04/2025", "28/05/2025"]];
  const avant = reglagesDesDecisions(g, {});
  assert.deepEqual(avant, { ok: false, manque: "Choisissez la colonne : date" });
  const apres = reglagesDesDecisions(g, { colonnes: { Date: 3 } });
  assert.ok(apres.ok);
  if (!apres.ok) return;
  assert.equal(lireLignes(g, apres.reglages).lignes[0].jour, "2025-05-28");
  // « Pas repris » est une réponse : les pièces se rangent sans date.
  assert.ok(reglagesDesDecisions(g, { colonnes: { Date: null } }).ok);
});
cas("une date qui se lit dans les deux sens attend qu'il le dise", () => {
  const g = [["Type", "Client", "Date"], ["Devis", "M. X", "03/04/2025"]];
  assert.deepEqual(reglagesDesDecisions(g, {}), { ok: false, manque: "Dites comment se lisent les dates" });
  const r = reglagesDesDecisions(g, { ordreDate: "mja" });
  assert.ok(r.ok);
  if (r.ok) assert.equal(lireLignes(g, r.reglages).lignes[0].jour, "2025-03-04");
});
cas("sans colonne Type, « que des factures » suffit ; sans client, rien ne passe", () => {
  const g = [["Client", "N°"], ["M. X", "F1"]];
  assert.deepEqual(reglagesDesDecisions(g, {}), { ok: false, manque: "Choisissez la colonne : type" });
  const r = reglagesDesDecisions(g, { genreFixe: "facture" });
  assert.ok(r.ok);
  if (r.ok) assert.equal(lireLignes(g, r.reglages).lignes[0].genre, "facture");
  assert.deepEqual(reglagesDesDecisions(g, { genreFixe: "facture", colonnes: { Client: null } }), { ok: false, manque: "Choisissez la colonne : client" });
});
cas("une colonne hors du tableau n'est pas une réponse", () => {
  const g = [["Type", "Client", "Date 1", "Date 2"], ["Devis", "M. X", "03/04/2025", "28/05/2025"]];
  const r = reglagesDesDecisions(g, { colonnes: { Date: 99 } });
  assert.ok(r.ok, "« 99 » laisse la date sans colonne : elle n'est simplement pas reprise");
  if (r.ok) assert.equal(r.reglages.colonnes["Date"], undefined);
});
cas("une ligne de titre au-dessus des colonnes est sautée", () => {
  const g = entetePuisLignes([["Export du 03/01/2026", "", ""], ["", "", ""], ["Type", "Client", "Total TTC"], ["Devis", "M. X", "10,00"]]);
  assert.deepEqual(g[0], ["Type", "Client", "Total TTC"]);
  assert.equal(g.length, 2);
});
cas("le format se lit au nom ; le .xls est reconnu, pour être refusé en le disant", () => {
  assert.equal(formatDuTableau("Export.CSV"), "csv");
  assert.equal(formatDuTableau("2025.xlsx"), "xlsx");
  assert.equal(formatDuTableau("vieux.xls"), "xls");
  assert.equal(formatDuTableau("facture.pdf"), null);
});

cas("les pastilles comptent les fiches qui naîtront, celles qui reçoivent, celles qui attendent", () => {
  const lignes = lire().lignes;
  const avant = compteDesClients(grouperParClient(lignes, [BERNARD], {}).groupes);
  assert.deepEqual(avant, { nouveaux: 3, deja: 0, aVerifier: 2 }, "Lenoir, Guérin, Le Goff ; Bernard et Les Hêtres attendent");
  const { groupes } = grouperParClient(lignes, [BERNARD], {});
  const choix = Object.fromEntries(groupes.filter((g) => g.conflit).map((g) => [g.cle, g.conflit === "deux" ? "deux" : "meme"])) as Record<string, "deux" | "meme">;
  assert.deepEqual(compteDesClients(grouperParClient(lignes, [BERNARD], choix).groupes), { nouveaux: 5, deja: 1, aVerifier: 0 });
});

// **DEPUIS LA FICHE D'UN CLIENT** — sa demande du 8 novembre 2026, planche
// `appli/client-importer-depuis-sa-fiche.html` : *« j'avais juste un devis à
// importer pour Bernard : est-ce que je peux, à partir de Bernard, cliquer sur
// importer un devis ? »*. Tout ce qui s'importe de là est à LUI : le nom lu ne
// décide plus de rien, et sa fiche ne se complète que d'une case vide, d'une
// adresse sans doute possible.
const piece = (rang: number, nom: string | null, adresse: string | null, telephone: string | null = null): LigneLue => ({
  rang,
  genre: rang % 2 ? "devis" : "facture",
  numero: `P-${rang}`,
  objet: null,
  jour: `2025-0${rang}-12`,
  montant: "480.00",
  nom,
  adresse,
  telephone,
  chantier: null,
});
const planDuClient = (lignes: LigneLue[], client: ClientConnu) => planDeRangement(lignesPourLeClient(lignes, client), [client], {}, {});
// Ce que le rangement écrira vraiment sur sa fiche : la règle du serveur, qui ne remplit qu'une case vide.
const ceQuiChange = (client: ClientConnu, c: { adresse: string | null; telephone: string | null }) =>
  complementsPourFiche(client, { nom: client.nom, adresse: c.adresse, telephone: c.telephone });
const chantiersParRang = (pieces: { rang: number; chantier: string | null }[]) =>
  Object.fromEntries(pieces.map((p) => [p.rang, p.chantier]));

cas("depuis sa fiche, tout va chez lui : un autre nom lu, un nom illisible, un autre téléphone", () => {
  const lignes = [piece(1, "Mme Durand", null, "06 99 99 99 99"), piece(2, null, null), piece(3, "Mr. Bernard", null)];
  const { groupes, sansNom } = grouperParClient(lignesPourLeClient(lignes, BERNARD), [BERNARD], {});
  assert.equal(sansNom.length, 0, "une pièce attend encore un nom");
  assert.equal(groupes.length, 1, "les pièces se répartissent sur plusieurs clients");
  assert.equal(groupes[0].deja?.id, BERNARD.id, "le client de la fiche n'est pas retrouvé");
  assert.equal(groupes[0].conflit, null, "une question se pose alors qu'il a dit qui c'est");
  const plan = planDuClient(lignes, BERNARD);
  assert.ok(plan.ok);
  assert.equal(plan.clients.length, 1);
  assert.equal(plan.clients[0].existant, BERNARD.id, "une fiche neuve naîtrait");
  assert.equal(plan.clients[0].pieces.length, 3);
  assert.deepEqual(ceQuiChange({ ...BERNARD, telephone: null }, plan.clients[0]), {}, "le téléphone d'une autre personne compléterait sa fiche");
});

cas("depuis sa fiche, une autre adresse lue reste sur la pièce, et sa fiche garde la sienne", () => {
  const plan = planDuClient([piece(1, "M. Bernard", "21 quai de la Fosse, 44000 Nantes"), piece(2, "M. Bernard", "4 rue des Tilleuls, 44120 Vertou")], BERNARD);
  assert.ok(plan.ok);
  assert.equal(plan.clients[0].existant, BERNARD.id);
  assert.deepEqual(ceQuiChange(BERNARD, plan.clients[0]), {}, "sa fiche changerait");
  assert.deepEqual(chantiersParRang(plan.clients[0].pieces), { 1: null, 2: "4 rue des Tilleuls, 44120 Vertou" });
});

cas("depuis sa fiche sans adresse : une seule adresse lue la complète ; deux restent sur leurs pièces", () => {
  const sansAdresse: ClientConnu = { ...BERNARD, adresse: null };
  const une = planDuClient([piece(1, "M. Bernard", "4 rue des Tilleuls, 44120 Vertou"), piece(2, null, "4, rue des Tilleuls 44120 Vertou")], sansAdresse);
  assert.ok(une.ok);
  assert.deepEqual(ceQuiChange(sansAdresse, une.clients[0]), { adresse: "4 rue des Tilleuls, 44120 Vertou" }, "l'adresse sans doute possible ne complète pas sa fiche vide");
  assert.deepEqual(chantiersParRang(une.clients[0].pieces), { 1: null, 2: null });
  const deux = planDuClient([piece(1, "M. Bernard", "4 rue des Tilleuls, 44120 Vertou"), piece(2, "M. Bernard", "9 rue Haute, 44000 Nantes")], sansAdresse);
  assert.ok(deux.ok);
  assert.equal(deux.clients[0].existant, sansAdresse.id, "deux adresses font naître deux fiches");
  assert.deepEqual(ceQuiChange(sansAdresse, deux.clients[0]), {}, "Atlas choisirait seul laquelle est la sienne");
  assert.deepEqual(chantiersParRang(deux.clients[0].pieces), { 1: "4 rue des Tilleuls, 44120 Vertou", 2: "9 rue Haute, 44000 Nantes" });
});

// ── Ce qu'il corrige avant de ranger — ses réponses du 21 décembre 2026 ─────
// *« 1 oui, 2 oui »*, puis *« il faut pouvoir modifier toutes les infos nom
// adresse num »* (planche `appli/soignee/corriger-un-import.html`).

cas("une correction venue de l'écran : des textes ou rien, « retirée » vraie ou rien", () => {
  for (const brut of [null, "M. Bernard", 3, {}, { retiree: false }, { retiree: "oui" }, { nom: 3 }]) {
    assert.equal(correctionRecue(brut), null, `${JSON.stringify(brut)} corrige quelque chose`);
  }
  assert.deepEqual(correctionRecue({ retiree: true, nom: "M. A", adresse: "", telephone: "06", pirate: "x" }), { retiree: true, nom: "M. A", adresse: "", telephone: "06" });
});

// Sa règle du 21 décembre 2026 : *« seulement les infos du client, celles qui
// créent sa fiche ; les infos des devis ou factures ne doivent pas pouvoir se
// modifier »*. Ni le serveur ni la règle ne prennent ce qui est à la pièce.
cas("ce qui est au devis ou à la facture ne se corrige pas : numéro, date, montant, objet, chantier, genre", () => {
  const aLaPiece = { numero: "F-9", jour: "2025-01-01", montant: "1.00", objet: "Autre", chantier: "9 rue Z, 44000 Nantes", genre: "devis" };
  assert.equal(correctionRecue(aLaPiece), null, "le serveur reçoit une correction de la pièce");
  assert.deepEqual(correctionRecue({ ...aLaPiece, nom: "M. A" }), { nom: "M. A" }, "le serveur garde ce qui est à la pièce à côté du nom");
  const lue = piece(1, "M. A", "1 rue A, 44000 Nantes", "06 00 00 00 01");
  const [corrigee] = lignesCorrigees([lue], { 1: { ...aLaPiece, nom: "M. B" } as CorrectionDeLigne });
  assert.deepEqual(
    [corrigee.numero, corrigee.jour, corrigee.montant, corrigee.objet, corrigee.chantier, corrigee.genre],
    [lue.numero, lue.jour, lue.montant, lue.objet, lue.chantier, lue.genre],
    "une correction a changé ce que la pièce dit"
  );
  assert.equal(corrigee.nom, "M. B");
});

cas("une ligne corrigée : le nom, l'adresse et le numéro remplacent la lecture ; vides, ils l'effacent ; absents, elle reste", () => {
  const lues = [piece(1, "M. Bernrd", "1 rue A, 44000 Nantes", "06 00 00 00 01"), piece(2, "Mme Lenoir", "2 rue B, 44000 Nantes", "06 00 00 00 02")];
  const [une, deux] = lignesCorrigees(lues, { 1: { nom: "  M.   Bernard ", adresse: "", telephone: "07 11 22 33 44" } });
  assert.deepEqual([une.nom, une.adresse, une.telephone], ["M. Bernard", null, "07 11 22 33 44"]);
  assert.equal(deux, lues[1], "une ligne qu'il n'a pas touchée a changé");
  assert.equal(lignesCorrigees([piece(1, "M. A", null)], { 1: { nom: "x".repeat(200) } })[0].nom!.length, 120, "un nom tapé n'est pas borné comme un nom lu");
});

cas("un nom illisible reste à part : celui qu'il tape ne fait pas de groupe", () => {
  const [l] = lignesCorrigees([piece(1, null, "9 rue de la Gare, 44230 Saint-Sébastien-sur-Loire")], { 1: { nom: "M. Tapé", adresse: "3 rue C, 44000 Nantes" } });
  assert.equal(l.nom, null);
  const p = planDeRangement([piece(1, null, "9 rue de la Gare, 44230 Saint-Sébastien-sur-Loire")], [], {}, { 1: { nom: "M. Tapé", adresse: "3 rue C, 44000 Nantes" } });
  assert.ok(p.ok);
  assert.deepEqual(p.clients.map((c) => [c.nom, c.adresse]), [["M. Tapé", "3 rue C, 44000 Nantes"]], "l'adresse corrigée d'une pièce sans nom n'est pas celle de sa fiche");
});

cas("une pièce retirée ne se range pas, et sa question part avec elle", () => {
  const lues = [piece(1, "M. Bernard", "9 rue Haute, 44000 Nantes", BERNARD.telephone), piece(2, "Mme Lenoir", "14 rue Paul Bert, 44100 Nantes")];
  assert.equal(planDeRangement(lues, [BERNARD], {}, {}).ok, false, "l'essai ne prouverait rien : Bernard n'attend pas sa réponse");
  const p = planDeRangement(lues, [BERNARD], {}, { 1: { retiree: true } });
  assert.ok(p.ok, "la question d'une pièce retirée attend encore");
  assert.deepEqual(p.clients.map((c) => [c.nom, c.pieces.map((x) => x.rang)]), [["Mme Lenoir", [2]]]);
  assert.deepEqual(sansLesRetirees(lues, { 1: { retiree: true }, 2: { nom: "x" } }).map((l) => l.rang), [2]);
});

cas("un nom corrigé rejoint le client du même nom dans l'import", () => {
  const p = planDeRangement([piece(1, "M. Bernrd", "1 rue A, 44000 Nantes"), piece(2, "M. Bernard", "1 rue A, 44000 Nantes")], [], {}, { 1: { nom: "M. Bernard" } });
  assert.ok(p.ok);
  assert.deepEqual(p.clients.map((c) => [c.nom, c.pieces.length]), [["M. Bernard", 2]], "deux fiches pour un même nom corrigé");
});

cas("un numéro corrigé change la fiche retrouvée : même nom, autre numéro, c'est quelqu'un d'autre", () => {
  const lue = [piece(1, "M. Bernard", "21 quai de la Fosse, 44000 Nantes", BERNARD.telephone)];
  const avant = planDeRangement(lue, [BERNARD], {}, {});
  assert.ok(avant.ok && avant.clients[0].existant === BERNARD.id, "l'essai ne prouverait rien : la fiche n'est pas retrouvée avant");
  const apres = planDeRangement(lue, [BERNARD], {}, { 1: { telephone: "07 00 00 00 00" } });
  assert.ok(apres.ok);
  assert.deepEqual([apres.clients[0].existant, apres.clients[0].telephone], [null, "07 00 00 00 00"]);
});

cas("une adresse corrigée devient celle de la nouvelle fiche, et n'est pas un chantier", () => {
  const p = planDeRangement([piece(1, "M. Neuf", "1 rue A, 44000 Nantes")], [], {}, { 1: { adresse: "2 rue B, 44000 Nantes" } });
  assert.ok(p.ok);
  assert.deepEqual([p.clients[0].adresse, p.clients[0].pieces[0].chantier], ["2 rue B, 44000 Nantes", null]);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Importer un tableau — ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
