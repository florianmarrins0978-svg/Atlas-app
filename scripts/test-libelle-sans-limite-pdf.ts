// UNE DESCRIPTION SANS LIMITE DE TAILLE, SUR LE PAPIER — sa demande du
// 8 décembre 2026 : *« je ne veux pas de limite de taille pour le libellé,
// parce qu'il y a des patrons qui vont tout écrire dans une seule case ; et il
// faut aussi aller vérifier que sur la facture, ça ne crée pas un défaut »*.
//
// Rien ne limite le libellé, ni à la saisie ni en base. Le défaut était sur le
// papier, que la facture, le devis et l'avoir partagent (`document-commun.ts`) :
//   - une ligne ne se coupant jamais, une description plus haute qu'une page
//     sortait du bas de la feuille, et sa fin était perdue ;
//   - seule dans son tableau, elle passait à la page 2 et laissait en page 1
//     un tableau vide ;
//   - un mot sans espace plus large que la colonne (une adresse, un trait de
//     séparation) débordait sur la quantité et les prix.
//
// Il ne lit que la trace du PDF : la règle vit dans `document-commun.ts`.

import assert from "node:assert/strict";
import { PDFDocument, StandardFonts, type PDFFont } from "pdf-lib";
import { composerDevisPdf, type DevisPdfData } from "../src/server/pdf/devis-pdf";
import { composerFacturePdf, type FacturePdfData } from "../src/server/pdf/facture-pdf";
import { PIED_DOCUMENT, type TraceDocument } from "../src/server/pdf/document-commun";

type Ligne = { id: string; libelle: string; quantite: string; unite: string; prixUnitaire: string; montant: string };

/** Des mots tous différents : on retrouve l'ordre et on voit ce qui manque. */
const mots = (n: number, prefixe = "branche") => Array.from({ length: n }, (_, i) => `${prefixe}${i}`).join(" ");
const courte = (i: number): Ligne => ({ id: `c${i}`, libelle: "Taille de haie de laurier", quantite: "25", unite: "ml", prixUnitaire: "24.00", montant: "600.00" });
const longue = (id: string, libelle: string): Ligne => ({ id, libelle, quantite: "1", unite: "forfait", prixUnitaire: "1250.00", montant: "1250.00" });

/** Identité de démonstration : le dépôt est public. */
function facture(lignes: Ligne[]): FacturePdfData {
  return {
    numeroCommercial: "F2026-000004", dateEmission: "2026-11-03", dateEcheance: "2026-12-03", numeroDevis: "2026-000072",
    entrepriseNom: "Atelier Démo", entrepriseAdresse: "12 rue des Lilas 78200 Mantes la Jolie", entrepriseSiret: "123 456 789 00012",
    entrepriseTelephone: "06 00 00 00 00", entrepriseEmail: "contact@atelier-demo.fr", entrepriseIban: "FR76 3000 1000 0000 0000 0000 000",
    clientNom: "M. Bernard", clientAdresse: "34 Rue Lecourbe 75015 Paris", clientTelephone: "06 12 34 56 78",
    adresseChantier: "34 Rue Lecourbe 75015 Paris", conditionsPaiement: "Merci de votre confiance.", devise: "EUR", tauxTva: "20.00",
    totalHt: "1250.00", totalTva: "250.00", totalTtc: "1500.00",
    lignes,
  };
}
function devis(lignes: Ligne[]): DevisPdfData {
  return {
    numeroCommercial: "2026-000072", numeroVersion: 1, statut: "brouillon", dateEmission: "2026-11-03", validiteJours: 30,
    entrepriseNom: "Atelier Démo", entrepriseAdresse: "12 rue des Lilas 78200 Mantes la Jolie", entrepriseSiret: "123 456 789 00012",
    entrepriseTelephone: "06 00 00 00 00", entrepriseEmail: "contact@atelier-demo.fr", entrepriseIban: "FR76 3000 1000 0000 0000 0000 000",
    clientCivilite: "mr", clientNom: "Bernard", clientAdresse: "34 Rue Lecourbe 75015 Paris", clientTelephone: "06 12 34 56 78",
    adresseChantier: "34 Rue Lecourbe 75015 Paris", conditionsPaiement: null, devise: "EUR", tauxTva: "20.00",
    titre: "Élagage", totalHt: "1250.00", totalTva: "250.00", totalTtc: "1500.00",
    lignes,
  };
}

const PIECES: [string, (l: Ligne[]) => Promise<{ trace: TraceDocument }>][] = [
  ["la facture", (l) => composerFacturePdf(facture(l))],
  ["le devis", (l) => composerDevisPdf(devis(l))],
];

/** Les morceaux de la description écrits sur le papier, dans l'ordre. */
const SA_DESCRIPTION = /\b(branche|bout)\d+|^[a-z0-9/:.?=&-]{12,}$/;
const sesTextes = (t: TraceDocument) => t.textes.filter((x) => x.taille === 9 && SA_DESCRIPTION.test(x.contenu));
const relue = (t: TraceDocument) => sesTextes(t).map((x) => x.contenu).join(" ");

/** Rien de la description sous le plancher, ni sur le pied de la dernière page. */
function horsDuPapier(t: TraceDocument): string | null {
  for (const x of sesTextes(t)) {
    if (x.y < PIED_DOCUMENT.plancher) return `« ${x.contenu.slice(0, 30)} » (page ${x.page}, y=${x.y.toFixed(0)}) sort du bas de la feuille`;
    if (t.pied && x.page === t.pied.page && x.y <= t.pied.haut) return `« ${x.contenu.slice(0, 30)} » (page ${x.page}) descend sur le pied`;
  }
  return null;
}

let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function main() {
  console.log("=== Une description sans limite de taille, sur le papier ===\n");

  await cas("plus haute qu'une page, elle continue sur la suivante : rien ne sort de la feuille, rien ne manque", async () => {
    for (const [piece, composer] of PIECES) {
      for (const n of [500, 1200]) {
        const libelle = mots(n);
        for (const lignes of [[longue("l", libelle)], [courte(0), longue("l", libelle), courte(1)]]) {
          const { trace } = await composer(lignes);
          const faute = horsDuPapier(trace);
          assert.equal(faute, null, `${piece}, ${libelle.length} caractères, ${lignes.length} ligne(s) : ${faute}`);
          assert.equal(relue(trace), libelle, `${piece}, ${libelle.length} caractères : la description relue sur le papier n'est pas entière, ou pas dans l'ordre`);
          assert.ok(new Set(sesTextes(trace).map((x) => x.page)).size > 1, `${piece} : le décor ne prouve rien, la description tient sur une page`);
        }
      }
    }
  });

  await cas("seule dans son tableau, elle commence en page 1 : jamais un tableau vide", async () => {
    for (const [piece, composer] of PIECES) {
      for (const n of [300, 500]) {
        const { trace } = await composer([longue("l", mots(n))]);
        const enPage1 = sesTextes(trace).filter((x) => x.page === 1).length;
        assert.ok(enPage1 > 0, `${piece}, ${n} mots : la page 1 n'a que l'en-tête du tableau, la description est partie en page ${sesTextes(trace)[0]?.page}`);
      }
    }
  });

  await cas("plus haute qu'une page, elle commence là où elle arrive : jamais une page presque blanche avant elle", async () => {
    for (const [piece, composer] of PIECES) {
      const { trace } = await composer([courte(0), longue("l", mots(1200))]);
      const courteEn = trace.elements.find((e) => e.cle === "ligne:c0");
      const debut = sesTextes(trace)[0];
      assert.ok(courteEn && debut, `${piece} : le décor ne se lit pas`);
      assert.equal(debut.page, courteEn.page, `${piece} : la description est partie en page ${debut.page}, laissant la page ${courteEn.page} blanche sous une seule ligne`);
    }
  });

  await cas("ses quantité et prix s'écrivent une fois, en face de son premier mot", async () => {
    const { trace } = await composerFacturePdf(facture([longue("l", mots(1200))]));
    const [premier, ...suivants] = sesTextes(trace);
    const prixEnFace = (d: { page: number; y: number }) =>
      trace.textes.filter((x) => x.page === d.page && Math.abs(x.y - d.y) < 0.01 && x.contenu.replace(/\s/g, "").startsWith("1250,00"));
    assert.equal(prixEnFace(premier).length, 2, "le prix unitaire et le total HT ne sont pas en face du premier mot de la description");
    assert.ok(suivants.every((d) => prixEnFace(d).length === 0), "un prix est réécrit plus bas, en face de la suite de la description");
  });

  await cas("chaque morceau a sa place dans la trace, page par page, et la suite se dit", async () => {
    const { trace } = await composerFacturePdf(facture([longue("l", mots(1200)), courte(1)]));
    const morceaux = trace.elements.filter((e) => e.cle === "ligne:l");
    const pages = new Set(sesTextes(trace).map((x) => x.page));
    assert.equal(morceaux.length, pages.size, `${morceaux.length} morceau(x) consigné(s) pour une description écrite sur ${pages.size} pages`);
    assert.ok(morceaux.every((m) => m.haut > m.bas), "un morceau n'a pas de hauteur");
    assert.ok(!morceaux[0].suite && morceaux.slice(1).every((m) => m.suite), "seuls les morceaux d'après le premier sont une suite");
    const apres = trace.elements.find((e) => e.cle === "ligne:c1");
    assert.ok(apres && apres.page === morceaux.at(-1)!.page && apres.haut <= morceaux.at(-1)!.bas, "la ligne suivante ne reprend pas sous la fin de la description");
  });

  await cas("une ligne qui tient sur une page ne se coupe toujours pas", async () => {
    for (let n = 5; n <= 40; n++) {
      const lignes = [...Array.from({ length: n }, (_, i) => courte(i)), longue("m", mots(150, "bout"))];
      const { trace } = await composerFacturePdf(facture(lignes));
      const pages = new Set(sesTextes(trace).map((x) => x.page));
      assert.equal(pages.size, 1, `après ${n} lignes, une description de 150 mots a été coupée entre les pages ${[...pages].join(" et ")}`);
    }
  });

  await cas("un mot plus large que la colonne se coupe, au lieu de couvrir la quantité et les prix", async () => {
    const helvetica: PDFFont = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    const adresse = "https://photos.exemple.fr/chantier/2026/saule-pleureur-cote-fosse/avant-apres?album=bernard&vue=toutes&format=grand";
    const trait = "-".repeat(160);
    for (const [piece, composer] of PIECES) {
      for (const mot of [adresse, trait]) {
        const { trace } = await composer([longue("l", `Photos du chantier : ${mot} fin`)]);
        const qte = trace.textes.find((x) => x.contenu.replace(/\s/g, "") === "QTÉ" && x.page === 1);
        assert.ok(qte, `${piece} : pas de colonne QTÉ`);
        const siens = trace.textes.filter((x) => x.taille === 9 && x.x < qte.x && x.page === 1 && /Photos|https|photos|-{5,}|[a-z]=|fin$/.test(x.contenu));
        assert.ok(siens.length > 1, `${piece} : la description n'est pas lue`);
        for (const x of siens) {
          const droite = x.x + helvetica.widthOfTextAtSize(x.contenu, 9);
          assert.ok(droite < qte.x, `${piece} : « ${x.contenu.slice(0, 30)}… » finit à ${droite.toFixed(0)}, sur la colonne QTÉ qui commence à ${qte.x.toFixed(0)}`);
        }
        assert.equal(siens.map((x) => x.contenu).join("").replace(/\s/g, ""), `Photos du chantier : ${mot} fin`.replace(/\s/g, ""), `${piece} : le mot coupé ne se relit pas entier`);
      }
    }
  });

  // Sous le total, le même défaut : le mot d'un quatrième acompte (jusqu'à
  // 60 caractères, « La B » du 20 décembre 2026) ou le libellé qu'il écrit à
  // un règlement passaient sous le montant, puis hors de la page.
  await cas("sous le total, un libellé long se plie dans sa colonne au lieu de couvrir le montant", async () => {
    const helvetica: PDFFont = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    const mot = "à la pose des fenêtres et des volets roulants du premier étage";
    const acomptes = [{ rang: 1, tauxCumule: "30" }, { rang: 2, tauxCumule: "50" }, { rang: 3, tauxCumule: "75" }, { rang: 4, tauxCumule: "90", moment: mot }];
    const libelle = "Acompte versé par chèque de la grand-mère du client pour la cuisine";
    const reglements = [{ date: "2026-11-02", montant: "300.00", moyen: "cheque" as const, numero: null, solde: false, libelle, acompteRang: null, factureDAcompte: null }];
    const cas: [string, Promise<{ trace: TraceDocument }>, string, string][] = [
      ["le devis", composerDevisPdf({ ...devis([longue("l", "Pose")]), statut: "envoye", acomptes }), `Acompte ${mot} 90 %`, "225,00"],
      ["la facture", composerFacturePdf({ ...facture([longue("l", "Pose")]), reglements }), libelle, "300,00"],
    ];
    for (const [piece, compose, attendu, montant] of cas) {
      const { trace } = await compose;
      const somme = trace.textes.find((x) => x.taille === 9 && x.x > 450 && x.contenu.replace(/\s/g, "").includes(`${montant}€`));
      assert.ok(somme, `${piece} : le montant ${montant} n'est pas sous le total`);
      const siens = trace.textes.filter((x) => x.taille === 9 && x.page === somme.page && Math.abs(x.x - (somme.x - 200)) < 60 && x.y <= somme.y && x.y > somme.y - 60 && x !== somme);
      const lu = siens.map((x) => x.contenu).join(" ");
      assert.ok(lu.replace(/\s/g, "").startsWith(attendu.replace(/\s/g, "")), `${piece} : le libellé ne se relit pas entier : « ${lu} »`);
      for (const x of siens.filter((x) => Math.abs(x.y - somme.y) < 1)) {
        const droite = x.x + helvetica.widthOfTextAtSize(x.contenu, 9);
        assert.ok(droite < somme.x - 6, `${piece} : « ${x.contenu.slice(0, 30)}… » finit à ${droite.toFixed(0)}, sur le montant qui commence à ${somme.x.toFixed(0)}`);
      }
      for (const x of siens) assert.ok(x.x + helvetica.widthOfTextAtSize(x.contenu, 9) <= somme.x + helvetica.widthOfTextAtSize(somme.contenu, 9) + 0.5, `${piece} : « ${x.contenu.slice(0, 30)}… » sort de la colonne des totaux`);
    }
  });

  console.log(`\nUne description sans limite : ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
