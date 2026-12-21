import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import {
  entreeAIgnorer,
  formatDuFichier,
  fusionnerLectures,
  lireChampsDuTexte,
  refusDeLEnvoi,
  relireReponseIA,
  RIEN_LU,
  texteSuffit,
  lignesDesPdf,
  type PieceLueDuPdf,
  statutApresLecture,
} from "../src/lib/import-pieces";
import { planDeRangement } from "../src/lib/import-tableau";
import { montantLu } from "../src/lib/import-tarifs";
import { mentionFranchise } from "../src/lib/franchise-tva";
import { CIVILITES, categorieDuClient } from "../src/lib/civilite";
import { entreesDuZip, lireEntree, ZipIllisible } from "../src/lib/lire-zip";
import { ecrireArchiveZip } from "../src/lib/archive-zip";
import { crc32 } from "../src/lib/archive-zip";
import { PDFDocument } from "pdf-lib";
import { protegerContreModification } from "../src/server/pdf/proteger-pdf";
import { refusDuPdfImporte } from "../src/server/import/lire-piece";

// IMPORTER DEVIS ET FACTURES : les règles pures — 22 octobre 2026.
//
// Les textes ci-dessous sont ceux que `pdfjs` tire de vrais PDF (Atlas écrit
// ses titres en capitales espacées) et de PDF d'autres logiciels tels qu'on
// les rencontre. Ce qui compte surtout : **ne jamais inventer un client**, et
// ne jamais coller la ligne suivante au nom (« M. Martins Total »).

// Le mot que l'appli écrit devant le nom, lu dans `civilite.ts` et jamais
// recopié : « Mr. » est sa forme (migration 0037), et la règle du nom rangé
// est celle de toute l'appli.
const MR = CIVILITES.mr;
const MME = CIVILITES.mme;

const echecs: string[] = [];
async function cas(nom: string, f: () => void | Promise<void>) {
  try {
    await f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    console.log(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : String(e)}`);
    echecs.push(nom);
  }
}

/** Un zip à une entrée compressée en deflate, comme l'écrivent Windows et macOS. */
function zipDeflate(nom: string, contenu: Uint8Array): Uint8Array {
  const n = Buffer.from(nom);
  const comp = deflateRawSync(contenu);
  const crc = crc32(contenu);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(comp.length, 18);
  local.writeUInt32LE(contenu.length, 22);
  local.writeUInt16LE(n.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(comp.length, 20);
  central.writeUInt32LE(contenu.length, 24);
  central.writeUInt16LE(n.length, 28);
  central.writeUInt32LE(0, 42);
  const debutCentral = 30 + n.length + comp.length;
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(1, 8);
  fin.writeUInt16LE(1, 10);
  fin.writeUInt32LE(46 + n.length, 12);
  fin.writeUInt32LE(debutCentral, 16);
  return Buffer.concat([local, n, comp, central, n, fin]);
}

async function main() {
  console.log("Les limites d'un envoi");

  await cas("2 000 documents passent, 2 001 sont refusés en disant quoi faire", () => {
    assert.equal(refusDeLEnvoi(2000, 900_000_000), null);
    assert.match(refusDeLEnvoi(4800, 100) ?? "", /4\s800.*2\s000 au plus.*une année par envoi/);
    assert.match(refusDeLEnvoi(10, 1_300_000_000) ?? "", /1 Go/);
    assert.match(refusDeLEnvoi(0, 0) ?? "", /Aucun/);
  });

  await cas("PDF, JPEG, PNG et zip ; le reste se nomme et ne part pas", () => {
    assert.equal(formatDuFichier("Facture 12.PDF"), "pdf");
    assert.equal(formatDuFichier("scan.jpeg"), "photo");
    assert.equal(formatDuFichier("2024.zip"), "zip");
    assert.equal(formatDuFichier("IMG_0001.HEIC"), null);
    assert.equal(formatDuFichier("compta.xlsx"), null);
  });

  await cas("ce que macOS et Windows glissent dans un zip est ignoré", () => {
    assert.ok(entreeAIgnorer("__MACOSX/2024/._f.pdf"));
    assert.ok(entreeAIgnorer("2024/"));
    assert.ok(entreeAIgnorer("2024/.DS_Store"));
    assert.ok(!entreeAIgnorer("2024/facture 12.pdf"));
  });

  console.log("\nLire le texte d'un PDF, sans IA");

  await cas("une facture d'Atlas : titre en capitales espacées, et le devis cité ne trompe pas", () => {
    const t = "Atelier Date 01/04/2026 Échéance 01/05/2026 Devis 2026-000001 F A C T U R E n° F2026-000001 C L I E N T L I E U D E S T R A V A U X M. Vasseur 0622000022 Total TTC 1 080,00 €";
    assert.deepEqual(lireChampsDuTexte(t), {
      genre: "facture",
      numero: "F2026-000001",
      jour: "2026-04-01",
      montantTtc: "1080.00",
      montantHt: null,
      nomLu: `${MR} Vasseur`,
      adresseLue: null,
      telephoneLu: "06 22 00 00 22",
      chantierLu: null,
      objetLu: null,
    });
  });

  await cas("la ligne suivante ne se colle pas au nom (« M. Martins Total »)", () => {
    assert.equal(lireChampsDuTexte("FACTURE n° F1 12/03/2025 Client : M. Martins Total TTC 480,00").nomLu, `${MR} Martins`);
    assert.equal(lireChampsDuTexte("DEVIS N° D-12 Madame Lenoir Adresse 3 rue X").nomLu, "Mme Lenoir");
  });

  await cas("le titre du tableau ne se colle pas au nom (« M. Bernard DÉSIGNATION »)", () => {
    const t = "D E V I S n° 2026-000001 C L I E N T L I E U D E S T R A V A U X M. Bernard D É S I G N A T I O N Q T É";
    assert.equal(lireChampsDuTexte(t).nomLu, `${MR} Bernard`);
  });

  await cas("un prénom se garde, la civilité se normalise", () => {
    assert.equal(lireChampsDuTexte("Devis n° 7 Monsieur Jean Dupont 12 rue").nomLu, `${MR} Jean Dupont`);
    assert.equal(lireChampsDuTexte("Facture n° 8 Mme DUPONT Marie").nomLu, "Mme DUPONT Marie");
  });

  await cas("une société sans adresse derrière elle n'est PAS devinée : rien ne dit qu'elle est le client", () => {
    assert.equal(lireChampsDuTexte("FACTURE n° F2024-0097 09/10/2024 SARL Les Tilleuls Total TTC 310,00").nomLu, null);
  });

  await cas("une date impossible ne se lit pas", () => {
    assert.equal(lireChampsDuTexte("Facture n° 9 le 31/02/2025").jour, null);
  });

  await cas("les montants à la française", () => {
    assert.equal(montantLu("1 250,00"), "1250.00");
    assert.equal(montantLu("1.250,00"), "1250.00");
  });

  // **Une seule lecture d'un montant, celle des tarifs** (16 décembre 2026).
  // Les pièces importées avaient leur copie, qui exigeait deux décimales : un
  // devis imprimé « 1 250 € » ou lu « 12,5 » par l'IA arrivait sans montant,
  // alors que la même cellule passait dans les tarifs.
  await cas("le total lu par l'IA se lit comme un prix de tarif, centimes écrits ou non", () => {
    const r = relireReponseIA('{"genre":"devis","montant_ttc":"1 250 €","montant_ht":"12,5"}');
    assert.equal(r?.montantTtc, "1250.00");
    assert.equal(r?.montantHt, "12.50");
  });

  console.log("\nLe nom du client, quelle que soit son écriture (3 novembre 2026)");

  // Sa demande : *« Il faut que M tout court fonctionne. Il faut que MR
  // fonctionne. Il faut que monsieur fonctionne. Pareil pour madame. […] Et
  // pour les collectivités, et puis pour les entreprises et les services
  // publics, c'est pareil. […] il faut juste reconnaître le nom à chaque
  // fois. »* Puis : *« MM pour madame ou Mm ou M ou M. »*, et *« dans la partie
  // désignation, il n'y aura jamais le nom. Le nom se situe souvent en haut, à
  // côté du nom de l'entreprise. »*
  //
  // Chaque texte est celui que pdfjs rend : les éléments bout à bout, l'en-tête
  // de l'artisan d'abord, le cadre du client, puis le tableau des lignes.

  const EDEN = "Jardins Eden 3 rue du Moulin 44100 Nantes 02 40 00 00 00";
  // Son en-tête à lui, recopié de ses devis : sa propre forme juridique, le
  // piège principal d'une lecture des entreprises.
  const ARBRE = "L'R de L'ARBRE EURL L'R DE L'ARBRE 2 B GRANDE RUE 78770 Auteuil - France Tél. 06 12 34 56 78 SIRET 123 456 789 00012";
  const SON_ENTREPRISE = "L'R de l'Arbre";
  const TABLEAU = "Réf. Désignation Qté P.U. HT Total HT 1,00 U Taille de haie 220,00 220,00 Total TTC 264,00";
  const CHEZ_LUI = "12 rue des Lilas 44000 Nantes";
  const devisPour = (client: string, enTete = EDEN) => `${enTete} DEVIS N° D-2025-031 Date 12/05/2025 ${client} ${TABLEAU}`;
  const nomDe = (client: string, enTete = EDEN, artisan: string | null = null) => lireChampsDuTexte(devisPour(client, enTete), artisan).nomLu;
  /** Toutes les écritures d'un coup : le rouge dit lesquelles manquent, pas seulement la première. */
  const ecarts = (attendus: readonly (readonly [string, string | null])[], lire: (ecrit: string) => string | null) =>
    attendus.flatMap(([ecrit, veut]) => {
      const lu = lire(ecrit);
      return lu === veut ? [] : [`« ${ecrit} » : ${lu === null ? "rien" : `« ${lu} »`} au lieu de ${veut === null ? "rien" : `« ${veut} »`}`];
    });

  await cas("Monsieur sous toutes ses écritures : M, M., Mr, MR, Mr., Monsieur, MONSIEUR, Messieurs", () => {
    const formes = ["M", "M.", "Mr", "MR", "Mr.", "Monsieur", "MONSIEUR", "Messieurs"];
    assert.deepEqual(ecarts(formes.map((f) => [`${f} Dupont ${CHEZ_LUI}`, `${MR} Dupont`] as const), (e) => nomDe(e)), []);
  });

  await cas("Madame sous toutes ses écritures, MM et Mm compris (sa règle, contre l'usage qui en fait des Messieurs)", () => {
    const formes = ["Mme", "MME", "Mme.", "Madame", "MADAME", "Mlle", "Melle", "Mademoiselle", "Mmes", "Mesdames", "MM", "Mm", "MM."];
    const attendus = formes.map((f) => [`${f} Dupont ${CHEZ_LUI}`, `${MME} Dupont`] as const);
    assert.deepEqual(ecarts([...attendus, [`MM DUPONT ${CHEZ_LUI}`, `${MME} DUPONT`]], (e) => nomDe(e)), []);
  });

  await cas("un couple garde ses deux civilités, dans l'écriture de l'appli", () => {
    const couple = `${MR} et ${MME}`;
    assert.deepEqual(
      ecarts(
        [
          [`M. et Mme Durand ${CHEZ_LUI}`, `${couple} Durand`],
          [`M et Mme Durand ${CHEZ_LUI}`, `${couple} Durand`],
          [`Mr et Mme Durand ${CHEZ_LUI}`, `${couple} Durand`],
          [`Monsieur et Madame Durand ${CHEZ_LUI}`, `${couple} Durand`],
          [`MONSIEUR ET MADAME DURAND ${CHEZ_LUI}`, `${couple} DURAND`],
          [`Mme et M. Durand ${CHEZ_LUI}`, `${MME} et ${MR} Durand`],
        ],
        (e) => nomDe(e)
      ),
      []
    );
  });

  await cas("le nom en capitales, le prénom avant ou après, les particules et les noms composés", () => {
    assert.deepEqual(
      ecarts(
        [
          [`Mme SANCHEZ Emmanuelle ${CHEZ_LUI}`, `${MME} SANCHEZ Emmanuelle`],
          [`MME SANCHEZ EMMANUELLE ${CHEZ_LUI}`, `${MME} SANCHEZ EMMANUELLE`],
          [`Monsieur Jean Dupont ${CHEZ_LUI}`, `${MR} Jean Dupont`],
          [`Mme Le Gall ${CHEZ_LUI}`, `${MME} Le Gall`],
          [`M. LE GALL ${CHEZ_LUI}`, `${MR} LE GALL`],
          [`M. De la Fontaine ${CHEZ_LUI}`, `${MR} De la Fontaine`],
          [`M. Jean de La Fontaine ${CHEZ_LUI}`, `${MR} Jean de La Fontaine`],
          [`Mme Dupont-Moreau ${CHEZ_LUI}`, `${MME} Dupont-Moreau`],
          [`Mme Marie-Claire Le Gall ${CHEZ_LUI}`, `${MME} Marie-Claire Le Gall`],
          [`Mme D'Arc ${CHEZ_LUI}`, `${MME} D'Arc`],
        ],
        (e) => nomDe(e)
      ),
      []
    );
  });

  await cas("un lieu-dit qui suit le nom n'entre pas dans le nom (« Mme Dupont Le Bourg 78490 Méré »)", () => {
    assert.equal(nomDe("Mme Dupont Le Bourg 78490 Méré"), `${MME} Dupont`);
  });

  await cas("le devis Sanchez, tel que recopié : le nom seul au-dessus et la personne sont une seule cliente", () => {
    const t = `${ARBRE} DEVIS N° D-2025-044 Date 15/05/2025 Sanchez Mme Sanchez Emmanuelle Hameau du Saut du Loup le Breuil 78890 Garancières France Réf. Désignation Qté P.U. HT 1,00 M Grillage rigide 25,00 25,00 Total TTC 30,00`;
    assert.equal(lireChampsDuTexte(t).nomLu, `${MME} Sanchez Emmanuelle`);
    assert.equal(lireChampsDuTexte(t, SON_ENTREPRISE).nomLu, `${MME} Sanchez Emmanuelle`);
  });

  await cas("« M Bertrand » sans point, sous son en-tête en EURL, se lit Mr. Bertrand", () => {
    const recopie = `${ARBRE} DEVIS N° D-2025-031 Date 12/05/2025 M Bertrand Rue Saint Roch 78490 Méré Réf. Désignation Qté P.U. HT 1,00 U 220,00 220,00 Total TTC 264,00`;
    const serre = "L'R de L'ARBRE EURL L'R DE L'ARBRE 2 B GRANDE RUE 78770 Auteuil - France M Bertrand Rue Saint Roch 78490 Méré Réf. Désignation Qté 1,00 U 220,00";
    for (const t of [recopie, serre]) {
      assert.equal(lireChampsDuTexte(t).nomLu, `${MR} Bertrand`, t.slice(0, 60));
      assert.equal(lireChampsDuTexte(t, SON_ENTREPRISE).nomLu, `${MR} Bertrand`, t.slice(0, 60));
    }
  });

  await cas("une mairie, une collectivité, un service public : le nom se lit, et va dans « Services publics »", () => {
    const publics = [
      "Mairie de Méré",
      "Commune de Bouguenais",
      "Ville de Nantes",
      "Conseil départemental des Yvelines",
      "Communauté de communes Sud Estuaire",
      "Communauté d'agglomération Clisson Sèvre et Maine",
      "Syndicat intercommunal des eaux",
      "CCAS de Rezé",
      "Collège Jean Moulin",
      "Lycée Hoche",
      "Hôpital de Versailles",
    ];
    assert.deepEqual(ecarts(publics.map((n) => [`${n} 2 rue de la Mairie 78490 Méré`, n] as const), (e) => nomDe(e, ARBRE, SON_ENTREPRISE)), []);
    for (const n of publics) assert.equal(categorieDuClient(n), "public", `« ${n} » n'irait pas dans « Services publics »`);
  });

  await cas("une entreprise cliente, forme juridique avant ou après, sous l'en-tête d'un artisan en EURL", () => {
    const entreprises = [
      "SARL Les Jardins du Lac",
      "Les Jardins du Lac SARL",
      "SAS Paysages Dupont",
      "SASU Vert Horizon",
      "EURL Martin Élagage",
      "SA Bâtiments de l'Ouest",
      "SCI Les Chênes",
      "SNC Dupont et Fils",
      "EI Paul Martin",
      "EIRL Martin",
      "Association Sportive de Méré",
      "Copropriété Les Tilleuls",
      "Syndic Gestion Martin",
    ];
    const lus = entreprises.map((n) => [`${n} 5 rue des Lilas 78490 Méré`, n] as const);
    // Son nom connu d'Atlas, ou non : l'en-tête reste le sien dans les deux cas.
    assert.deepEqual(ecarts(lus, (e) => nomDe(e, ARBRE, SON_ENTREPRISE)), []);
    assert.deepEqual(ecarts(lus, (e) => nomDe(e, ARBRE, null)), []);
    for (const n of entreprises) assert.equal(categorieDuClient(n), "entreprise", `« ${n} » n'irait pas dans « Vos partenaires »`);
  });

  await cas("l'adresse d'une entreprise cliente se lit après son nom, jamais celle de l'artisan", () => {
    const c = lireChampsDuTexte(devisPour("SARL Les Jardins du Lac 5 rue des Lilas 78490 Méré", ARBRE), SON_ENTREPRISE);
    assert.equal(c.nomLu, "SARL Les Jardins du Lac");
    assert.equal(c.adresseLue, "5 rue des Lilas, 78490 Méré");
  });

  console.log("\nLes pièges : zéro nom faux");

  await cas("son en-tête seul, en EURL, n'est jamais le client, même sans client lisible", () => {
    const t = `${ARBRE} DEVIS N° D-2025-060 Date 20/05/2025 Réf. Désignation Qté P.U. HT 1,00 M Grillage rigide 25,00 25,00 Total TTC 30,00`;
    assert.equal(lireChampsDuTexte(t).nomLu, null);
    assert.equal(lireChampsDuTexte(t, SON_ENTREPRISE).nomLu, null);
  });

  await cas("« 1,00 M Grillage », « 12 ML », « M2 », « 12 MM » sont des unités, jamais un nom", () => {
    const sansEntete = `${EDEN} DEVIS N° D-7 Date 12/05/2025 1,00 M Grillage rigide 25,00 25,00 12 ML Bordure 4,00 48,00 2,50 M2 Gazon 8,00 20,00 12 MM Gravier 3,00 36,00 Total TTC 87,60`;
    assert.equal(lireChampsDuTexte(sansEntete).nomLu, null);
    assert.equal(lireChampsDuTexte(`${EDEN} DEVIS N° D-7 Date 12/05/2025 ${TABLEAU.replace("1,00 U Taille de haie", "1,00 M Grillage")}`).nomLu, null);
    // Sans titre de tableau, une ligne qui cite le lieu ressemble au cadre d'un
    // client : c'est la quantité devant le « M » qui la trahit.
    assert.equal(lireChampsDuTexte(`${EDEN} DEVIS N° D-7 Date 12/05/2025 1,00 M Grillage posé Rue des Lilas 78490 Méré 25,00 Total TTC 30,00`).nomLu, null);
  });

  await cas("un second en-tête de l'artisan, suivi de son SIRET, n'est pas le client", () => {
    const t = "L'R de L'ARBRE 2 B GRANDE RUE 78770 Auteuil EURL L'R DE L'ARBRE 2 B GRANDE RUE 78770 Auteuil SIRET 123 456 789 00012 DEVIS N° D-2025-061 Date 20/05/2025 " + TABLEAU;
    assert.equal(lireChampsDuTexte(t).nomLu, null);
  });

  await cas("son entreprise imprimée APRÈS le cadre du client : son nom connu d'Atlas l'écarte", () => {
    const t = `DEVIS N° D-2025-062 Date 20/05/2025 Mme Lenoir 14 rue Paul Bert 44100 Nantes EURL L'R DE L'ARBRE 2 B GRANDE RUE 78770 Auteuil ${TABLEAU}`;
    assert.equal(lireChampsDuTexte(t, SON_ENTREPRISE).nomLu, `${MME} Lenoir`);
    // Sans son nom, rien ne dit laquelle des deux est la cliente.
    assert.equal(lireChampsDuTexte(t).nomLu, null);
  });

  await cas("un troisième mot fait douter : « M. Jean Pierre Dupont » n'est pas coupé en « Mr. Jean Pierre »", () => {
    assert.equal(nomDe(`M. Jean Pierre Dupont ${CHEZ_LUI}`), null);
  });

  await cas("un nom écrit dans les lignes du tableau n'est jamais le client", () => {
    const t = `${EDEN} DEVIS N° D-8 Date 12/05/2025 Désignation Qté P.U. HT 1,00 U Taille de haie chez Mme Dupont ${CHEZ_LUI} 220,00 Total TTC 264,00`;
    assert.equal(lireChampsDuTexte(t).nomLu, null);
  });

  await cas("deux noms qui ne s'accordent pas : rien, l'IA ou lui trancheront", () => {
    assert.equal(nomDe("Mme Lenoir 14 rue Paul Bert 44100 Nantes M. Durand 2 chemin des Vignes 44120 Vertou"), null);
    // Une personne dans le cadre d'une entreprise : laquelle des deux est le client ?
    assert.equal(nomDe("SARL Les Jardins du Lac M. Dupont 5 rue des Lilas 78490 Méré", ARBRE, SON_ENTREPRISE), null);
  });

  await cas("l'artisan qui signe de son nom (M. Florian Marrins) n'est pas son propre client", () => {
    const t = `M. Florian Marrins 2 rue de la Gare 78000 Versailles DEVIS N° D-9 Date 12/05/2025 Mme Lenoir 14 rue Paul Bert 44100 Nantes ${TABLEAU}`;
    assert.equal(lireChampsDuTexte(t, "Florian Marrins").nomLu, `${MME} Lenoir`);
    // Sans son nom, deux personnes : rien plutôt que le mauvais.
    assert.equal(lireChampsDuTexte(t).nomLu, null);
  });

  console.log("\nCe que l'IA rend, relu");

  await cas("une réponse bavarde ou cassée ne donne rien", () => {
    assert.equal(relireReponseIA("Je ne sais pas."), null);
    assert.equal(relireReponseIA("{ pas du json"), null);
  });

  await cas("une date ou un montant hors forme sont écartés, le reste gardé", () => {
    const r = relireReponseIA('Voici : {"genre":"facture","numero":"F-1","date":"2025-13-40","montant_ttc":"abc","client":"SARL Les Tilleuls"}');
    assert.deepEqual(r, {
      genre: "facture",
      numero: "F-1",
      jour: null,
      montantTtc: null,
      montantHt: null,
      nomLu: "SARL Les Tilleuls",
      adresseLue: null,
      telephoneLu: null,
      chantierLu: null,
      objetLu: null,
    });
  });

  // Le HT (migration 0181) : sa question du 8 novembre 2026 sur la limite des
  // factures importées. Lu tel qu'imprimé, jamais déduit du TTC.
  await cas("le HT se lit tel qu'imprimé, le dernier « Total HT »", () => {
    const t = "FACTURE n° F12 03/03/2025 M. Faucher Total HT 900,00 € TVA 20 % 180,00 € Total TTC 1 080,00 €";
    assert.equal(lireChampsDuTexte(t).montantHt, "900.00");
    assert.equal(lireChampsDuTexte(t).montantTtc, "1080.00");
    assert.equal(lireChampsDuTexte("FACTURE n° F13 Total hors taxes : 450,00 Total TTC 540,00").montantHt, "450.00");
  });

  await cas("en franchise, « 293 B » imprimé : le HT est le total à payer", () => {
    const t = "FACTURE n° 7 12/05/2025 Mme Lenoir Net à payer 500,00 € TVA non applicable, art. 293 B du CGI";
    assert.equal(lireChampsDuTexte(t).montantHt, "500.00");
  });

  // À partir du 1er janvier 2027, la franchise cite le CIBS, plus le CGI
  // (`franchise-tva.ts`) : chercher « 293 B » seul aurait laissé le HT inconnu
  // sur toute pièce en franchise de 2027.
  await cas("en franchise, la phrase du CIBS imprimée : le HT est le total à payer", () => {
    const t = `FACTURE n° 8 05/01/2027 Mme Lenoir Net à payer 500,00 € ${mentionFranchise("2027-01-05")}`;
    assert.equal(lireChampsDuTexte(t).montantHt, "500.00");
  });

  await cas("sans « Total HT » ni « 293 B », le HT reste inconnu : rien ne se déduit du TTC", () => {
    assert.equal(lireChampsDuTexte("FACTURE n° F14 M. Bernard Total TTC 1 200,00 €").montantHt, null);
  });

  await cas("l'IA rend le HT, et un HT hors forme est écarté", () => {
    assert.equal(relireReponseIA('{"genre":"facture","montant_ttc":"1080,00","montant_ht":"900,00"}')?.montantHt, "900.00");
    assert.equal(relireReponseIA('{"genre":"facture","montant_ht":"neuf cents"}')?.montantHt, null);
  });

  await cas("l'IA complète le texte sans l'écraser par du vide", () => {
    const texte = { ...RIEN_LU, genre: "facture" as const, numero: "F1", montantTtc: "10.00" };
    const ia = { ...RIEN_LU, nomLu: "SARL X" };
    assert.deepEqual(fusionnerLectures(ia, texte), { ...texte, nomLu: "SARL X" });
    assert.equal(statutApresLecture(fusionnerLectures(ia, texte)), "lue");
    assert.equal(statutApresLecture(texte), "a_verifier");
  });


  console.log("\nL'adresse et le téléphone du client, pour le même écran que les tableaux (31 octobre 2026)");

  await cas("une seule adresse après le nom : c'est la sienne, écrite comme sur une fiche", () => {
    const t = "Jardins Démo 3 rue du Moulin 44100 Nantes 02 40 00 00 00 FACTURE n° F2025-0148 12/03/2025 Client M. Martins 8 rue du Port 44120 Vertou 07 11 22 33 44 Total TTC 480,00";
    const c = lireChampsDuTexte(t);
    assert.equal(c.adresseLue, "8 rue du Port, 44120 Vertou");
    assert.equal(c.telephoneLu, "07 11 22 33 44");
  });

  await cas("l'adresse et le téléphone de l'artisan, en tête, ne sont jamais ceux du client", () => {
    const t = "Jardins Démo 3 rue du Moulin 44100 Nantes 02 40 00 00 00 FACTURE n° F1 Client M. Martins Total TTC 480,00 Jardins Démo 02 40 00 00 00";
    const c = lireChampsDuTexte(t);
    assert.equal(c.adresseLue, null);
    assert.equal(c.telephoneLu, null);
  });

  await cas("deux adresses différentes après le nom (client et lieu des travaux) : le texte ne choisit pas", () => {
    const t = "D E V I S n° D2025-0201 C L I E N T L I E U D E S T R A V A U X Mme Lenoir 14 rue Paul Bert 44100 Nantes 2 chemin des Vignes 44120 Vertou Total TTC 1 250,00";
    assert.equal(lireChampsDuTexte(t).adresseLue, null);
  });

  await cas("la même adresse écrite deux fois (client et lieu des travaux identiques) se garde", () => {
    const t = "D E V I S n° D2025-0201 Mme Lenoir 14 rue Paul Bert 44100 Nantes 14 rue Paul Bert 44100 Nantes Total TTC 1 250,00";
    assert.equal(lireChampsDuTexte(t).adresseLue, "14 rue Paul Bert, 44100 Nantes");
  });

  await cas("la ville s'arrête au mot suivant (« Nantes Total », « Nantes D É S I G N A T I O N »)", () => {
    assert.equal(lireChampsDuTexte("Facture n° 9 M. Bernard 12 rue des Lilas 44000 Nantes Total TTC 195,00").adresseLue, "12 rue des Lilas, 44000 Nantes");
    assert.equal(lireChampsDuTexte("Facture n° 9 M. Bernard 12 rue des Lilas 44000 Nantes D É S I G N A T I O N").adresseLue, "12 rue des Lilas, 44000 Nantes");
    assert.equal(lireChampsDuTexte("Devis n° 3 M. Guérin 2 chemin des Vignes 44115 Basse-Goulaine Objet").adresseLue, "2 chemin des Vignes, 44115 Basse-Goulaine");
  });

  await cas("une société en tête du texte, sans en-tête avant elle, ne donne ni nom ni adresse : c'est peut-être l'artisan", () => {
    const c = lireChampsDuTexte("FACTURE n° F2024-0097 SARL Les Tilleuls 5 rue X 44000 Nantes 06 12 34 56 78");
    assert.equal(c.nomLu, null);
    assert.equal(c.adresseLue, null);
    assert.equal(c.telephoneLu, null);
  });

  await cas("l'IA rend l'adresse, le téléphone et le lieu des travaux, relus", () => {
    const r = relireReponseIA('{"genre":"devis","numero":"D1","date":null,"montant_ttc":null,"client":"Mme Lenoir","adresse":"14 rue Paul Bert, 44100 Nantes","telephone":"06 12 48 30 77","chantier":"2 chemin des Vignes, 44120 Vertou"}');
    assert.equal(r?.adresseLue, "14 rue Paul Bert, 44100 Nantes");
    assert.equal(r?.telephoneLu, "06 12 48 30 77");
    assert.equal(r?.chantierLu, "2 chemin des Vignes, 44120 Vertou");
  });

  await cas("un lieu des travaux identique à l'adresse du client n'en est pas un", () => {
    const r = relireReponseIA('{"genre":"devis","numero":"D1","date":null,"montant_ttc":null,"client":"Mme Lenoir","adresse":"14 rue Paul Bert, 44100 Nantes","telephone":null,"chantier":"14, rue Paul-Bert 44100 NANTES"}');
    assert.equal(r?.chantierLu, null);
  });

  await cas("une pièce dont le texte dit tout sauf l'adresse demande encore l'IA", () => {
    const sansAdresse = { ...RIEN_LU, genre: "facture" as const, numero: "F1", nomLu: "M. Martins" };
    assert.equal(texteSuffit(sansAdresse), false);
    assert.equal(texteSuffit({ ...sansAdresse, adresseLue: "8 rue du Port, 44120 Vertou" }), true);
  });



  console.log("\nLe titre du devis : la ligne « Objet » (sa remarque du 3 novembre 2026)");

  await cas("« Objet : Elagage » donne le titre, et s'arrête au tableau qui suit", () => {
    // Le texte de son devis Beseme, tel qu'un autre logiciel l'imprime.
    const t = "EURL L'R DE L'ARBRE 2 B GRANDE RUE 78770 Auteuil Devis n° D-201803001 Date : 08-03-2018 BESEME Mr Mme Beseme 11 rue Baudelaire 78640 Saint Germain de la Grange France N/C Objet : Elagage Désignation Qté PU HT TVA Total HT Cèdre Bleu";
    assert.equal(lireChampsDuTexte(t).objetLu, "Elagage");
  });

  await cas("un objet de plusieurs mots se garde entier, les titres espacés l'arrêtent", () => {
    assert.equal(lireChampsDuTexte("Devis n° 3 M. Bernard Objet : Taille de haie et évacuation D É S I G N A T I O N Q T É").objetLu, "Taille de haie et évacuation");
    assert.equal(lireChampsDuTexte("Facture n° 4 OBJET: Création de massifs Quantité Prix").objetLu, "Création de massifs");
  });

  await cas("sans ligne « Objet », rien n'est inventé", () => {
    assert.equal(lireChampsDuTexte("Facture n° 9 M. Bernard Total TTC 195,00").objetLu, null);
  });

  await cas("l'IA rend l'objet, relu", () => {
    assert.equal(relireReponseIA('{"genre":"devis","numero":"D1","date":null,"montant_ttc":null,"client":null,"objet":"Elagage"}')?.objetLu, "Elagage");
  });

  console.log("\nLes PDF lus passent par la règle des tableaux (31 octobre 2026)");

  const pdfLu = (id: string, champs: Partial<PieceLueDuPdf>): PieceLueDuPdf => ({
    id,
    genre: "facture",
    numero: null,
    jour: null,
    montantTtc: null,
    nomLu: null,
    adresseLue: null,
    telephoneLu: null,
    chantierLu: null,
    objetLu: null,
    ...champs,
  });

  await cas("deux PDF du même client à la même adresse : une fiche, deux pièces, chacune retrouvée par son identifiant", () => {
    const { lignes, idDuRang, sansGenre } = lignesDesPdf(
      [
        pdfLu("a", { numero: "F1", nomLu: "Mme Lenoir", adresseLue: "14 rue Paul Bert, 44100 Nantes", jour: "2025-04-28" }),
        pdfLu("b", { genre: "devis", numero: "D1", nomLu: "Mme Lenoir", adresseLue: "14, rue Paul-Bert 44100 NANTES", jour: "2025-04-03" }),
      ],
      {}
    );
    assert.equal(sansGenre.length, 0);
    const plan = planDeRangement(lignes, [], {}, {});
    assert.ok(plan.ok);
    if (!plan.ok) return;
    assert.equal(plan.clients.length, 1);
    assert.equal(plan.clients[0].adresse, "14 rue Paul Bert, 44100 Nantes");
    assert.deepEqual(plan.clients[0].pieces.map((p) => idDuRang.get(p.rang)), ["a", "b"]);
  });

  await cas("deux vraies adresses pour un même nom : rien ne se range avant sa réponse, comme un tableau", () => {
    const { lignes } = lignesDesPdf(
      [
        pdfLu("a", { numero: "F1", nomLu: "M. Bernard", adresseLue: "12 rue des Lilas, 44000 Nantes" }),
        pdfLu("b", { numero: "F2", nomLu: "M. Bernard", adresseLue: "40 bd Victor Hugo, 44200 Nantes" }),
      ],
      {}
    );
    assert.deepEqual(planDeRangement(lignes, [], {}, {}), { ok: false, adresses: 1 });
  });

  await cas("l'objet lu sur le PDF devient le titre de sa ligne, comme la colonne Objet d'un tableau", () => {
    const { lignes } = lignesDesPdf([pdfLu("a", { numero: "D-201803001", nomLu: "Mme Beseme", objetLu: "Elagage" })], {});
    assert.equal(lignes[0].objet, "Elagage");
  });

  await cas("le lieu des travaux lu sur le PDF va sur la pièce, sans question", () => {
    const { lignes } = lignesDesPdf([pdfLu("a", { numero: "F1", nomLu: "M. Bernard", adresseLue: "12 rue des Lilas, 44000 Nantes", chantierLu: "2 chemin des Vignes, 44120 Vertou" })], {});
    const plan = planDeRangement(lignes, [], {}, {});
    assert.ok(plan.ok && plan.clients[0].pieces[0].chantier === "2 chemin des Vignes, 44120 Vertou");
  });

  await cas("un PDF dont on ne sait pas s'il est un devis ou une facture attend sa réponse, puis se range", () => {
    const pieces = [pdfLu("a", { genre: null, numero: "123", nomLu: "M. Guérin" })];
    const avant = lignesDesPdf(pieces, {});
    assert.equal(avant.lignes.length, 0);
    assert.deepEqual(avant.sansGenre.map((p) => p.id), ["a"]);
    const apres = lignesDesPdf(pieces, { a: "devis" });
    assert.equal(apres.lignes[0].genre, "devis");
    assert.equal(apres.sansGenre.length, 0);
  });

  await cas("un nom illisible se tape, comme pour un tableau", () => {
    const { lignes, idDuRang } = lignesDesPdf([pdfLu("a", { numero: "F9", montantTtc: "310.00" })], {});
    const rang = [...idDuRang.entries()].find(([, id]) => id === "a")![0];
    const plan = planDeRangement(lignes, [], {}, { [rang]: { nom: "SARL Les Tilleuls" } });
    assert.ok(plan.ok && plan.clients[0].nom === "SARL Les Tilleuls" && plan.sansNom === 0);
  });

  console.log("\nOuvrir un zip par morceaux");

  const pdf = new TextEncoder().encode("%PDF-1.7\n" + "contenu ".repeat(500));

  await cas("un zip écrit par Atlas (stockage) se lit entrée par entrée", async () => {
    const morceaux: Uint8Array[] = [];
    for await (const m of ecrireArchiveZip([{ nom: "2024/facture 1.pdf", contenu: pdf }, { nom: "2024/devis 2.pdf", contenu: pdf }], new Date())) morceaux.push(m);
    const zip = new Blob(morceaux.map((m) => new Uint8Array(m)));
    const entrees = await entreesDuZip(zip);
    assert.deepEqual(entrees.map((e) => e.chemin), ["2024/facture 1.pdf", "2024/devis 2.pdf"]);
    assert.deepEqual(await lireEntree(zip, entrees[1], 1_000_000), pdf);
  });

  await cas("un zip compressé (deflate) se lit aussi", async () => {
    const zip = new Blob([new Uint8Array(zipDeflate("f.pdf", pdf))]);
    const [e] = await entreesDuZip(zip);
    assert.equal(e.methode, 8);
    assert.deepEqual(await lireEntree(zip, e, 1_000_000), pdf);
  });

  await cas("une entrée qui gonfle au-delà du plafond est refusée (bombe)", async () => {
    const enorme = new Uint8Array(5_000_000);
    const zip = new Blob([new Uint8Array(zipDeflate("bombe.pdf", enorme))]);
    const [e] = await entreesDuZip(zip);
    await assert.rejects(lireEntree(zip, { ...e, taille: 10 }, 1_000_000), ZipIllisible);
  });

  await cas("un fichier qui n'est pas un zip est refusé en le disant", async () => {
    await assert.rejects(entreesDuZip(new Blob([pdf])), /pas un zip/);
  });

  console.log("\nUn PDF se garde s'il s'ouvre");

  await cas("une facture protégée contre la modification (comme celles d'Atlas) s'importe", async () => {
    // Payé le 22 octobre 2026 : pdf-lib les prenait pour des PDF verrouillés,
    // et six factures d'Atlas sur six étaient refusées au premier essai.
    const doc = await PDFDocument.create();
    doc.addPage();
    const protege = await protegerContreModification(await doc.save());
    assert.equal(await refusDuPdfImporte(protege), null);
  });

  await cas("ce qui n'est pas un PDF, ou ne s'ouvre pas, est refusé en le disant", async () => {
    assert.match((await refusDuPdfImporte(new TextEncoder().encode("bonjour"))) ?? "", /pas un PDF/);
    assert.match((await refusDuPdfImporte(new TextEncoder().encode("%PDF-1.7 abîmé"))) ?? "", /ne s'ouvre pas/);
  });

  if (echecs.length > 0) {
    console.log(`\n✗ ${echecs.length} échec(s)`);
    process.exit(1);
  }
  console.log("\n✅ L'import lit ce qui est écrit, et n'invente aucun client.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
