import assert from "node:assert/strict";
import { composerFactureDAcomptePdf, composerFacturePdf, type FacturePdfData } from "../src/server/pdf/facture-pdf";
import { composerDevisPdf } from "../src/server/pdf/devis-pdf";
import { couleursDocument } from "../src/lib/design-tokens";
import { PIED_DOCUMENT, type TraceDocument } from "../src/server/pdf/document-commun";
import { textesGris } from "./_couleurs-du-texte-pdf";

// La facture est la seconde pièce que le client reçoit — et la seule qu'il
// paie. Elle partage sa feuille avec le devis (`document-commun.ts`), ce que
// cette suite vérifie aussi : deux mises en page qui divergent, c'est le patron
// qui l'apprend par son client.
//
// Ce qui distingue une facture d'un devis n'est pas cosmétique :
// une date d'échéance qui fait courir les pénalités, une mention légale
// obligatoire, et **aucun cadre de signature** — une facture se règle.

const FACTURE: FacturePdfData = {
  numeroCommercial: "F-2026-0004",
  dateEmission: "2026-08-03",
  dateEcheance: "2026-09-02",
  numeroDevis: "2026-0006",
  entrepriseNom: "Eden Nature",
  entrepriseAdresse: "10 rue des Artisans, 78200 Buchelay",
  entrepriseSiret: "123 456 789 00012",
  entrepriseTelephone: "06 79 98 45 14",
  entrepriseEmail: "contact@eden-nature.fr",
  entrepriseIban: "FR76 3123 3123 4500 2348 1091 175",
  clientNom: "M. Bernard",
  clientAdresse: "10 rue des Moutons, 78200 Buchelay",
  clientTelephone: "06 12 34 56 78",
  adresseChantier: "10 rue des Moutons, 78200 Buchelay",
  conditionsPaiement: "Merci de votre confiance.",
  devise: "EUR",
  tauxTva: "10.00",
  totalHt: "2450.00",
  totalTva: "245.00",
  totalTtc: "2695.00",
  lignes: [
    {
      libelle: "Démontage d'un chêne en bordure de rue, avec rétention des charpentières",
      quantite: "1",
      prixUnitaire: "1400.00",
      montant: "1400.00",
    },
    { libelle: "Taille de haie de laurier", quantite: "18", prixUnitaire: "35.00", montant: "630.00" },
    { libelle: "Broyage sur place", quantite: "1", prixUnitaire: "420.00", montant: "420.00" },
  ],
};

const contenus = (trace: TraceDocument) => trace.textes.map((t) => t.contenu);

let echecs = 0;
function cas(nom: string, verifier: () => void | Promise<void>) {
  return Promise.resolve()
    .then(verifier)
    .then(
      () => console.log(`  ✓ ${nom}`),
      (e: Error) => {
        echecs++;
        console.error(`  ✗ ${nom}\n    ${e.message}`);
      }
    );
}

async function main() {
  console.log("=== La facture, sur le modèle du patron ===");

  await cas("elle porte ses références : numéro, émission, échéance", async () => {
    const { trace } = await composerFacturePdf(FACTURE);
    const textes = contenus(trace);
    // Le numéro est à droite du titre (« n° F-2026-0004 »), les références
    // disent « Date » et « Échéance » — sa planche du 14 septembre 2026.
    for (const attendu of ["FACTURE", "Date", "Échéance"]) {
      assert.ok(textes.includes(attendu), `« ${attendu} » manque à la facture.`);
    }
    assert.ok(textes.includes("n° F-2026-0004"), "Le numéro de facture n'est pas imprimé à droite du titre.");
    // Jour/mois/année, comme sur le devis : « la date est à l'envers ! C'est
    // jour/mois/année » (le patron, sur capture, le 2026-08-04). La facture est
    // la pièce la plus lue des deux — une date à l'envers y fait douter du reste.
    assert.ok(textes.includes("02/09/2026"), `L'échéance n'est pas au format français : ${JSON.stringify(textes.slice(0, 12))}`);
    assert.ok(textes.includes("03/08/2026"), "La date d'émission n'est pas au format français.");
    assert.ok(!textes.includes("2026-09-02"), "La date brute de la base est imprimée telle quelle sur la facture.");
  });

  await cas("une échéance absente laisse sa ligne vide, sans en inventer une", async () => {
    const { trace } = await composerFacturePdf({ ...FACTURE, dateEcheance: null });
    const textes = contenus(trace);
    assert.ok(
      !textes.includes("Échéance"),
      "Une échéance inconnue ne doit pas ouvrir sa ligne — c'est elle qui fait courir les pénalités."
    );
    // Le reste de la pièce tient debout sans elle.
    assert.ok(textes.includes("FACTURE"), "La facture a disparu avec son échéance.");
  });

  await cas("elle rappelle le devis dont elle naît", async () => {
    const { trace } = await composerFacturePdf(FACTURE);
    // Le devis d'origine est une référence de l'en-tête — « Devis · 2026-0006 »
    // —, plus une phrase (sa planche du 14 septembre 2026).
    const textes = contenus(trace);
    assert.ok(textes.includes("Devis") && textes.includes("2026-0006"), "Sans ce rappel, le client doit rapprocher deux pièces lui-même.");
    const { trace: sansDevis } = await composerFacturePdf({ ...FACTURE, numeroDevis: null });
    assert.ok(!contenus(sansDevis).includes("Devis"), "Un numéro de devis inconnu ne doit pas ouvrir sa ligne.");
  });

  await cas("la facture d'acompte dit ses références par la liste de la facture : sa date, son devis, ce qu'elle facture ; ni échéance ni date des travaux", async () => {
    const donnees = { ...FACTURE, dateTravaux: "2026-07-20", categorieOperations: "prestations" as const, noteDeLAcompte: "Acompte de 30 %" };
    const facture = contenus((await composerFacturePdf(donnees)).trace);
    for (const attendu of ["Échéance", "Travaux réalisés", "Opérations", "Prestations de services"]) assert.ok(facture.includes(attendu), `« ${attendu} » manque à la facture`);
    const acompte = contenus((await composerFactureDAcomptePdf(donnees)).trace);
    for (const attendu of ["Date", "03/08/2026", "Devis", "2026-0006", "Opérations", "Prestations de services"]) {
      assert.ok(acompte.includes(attendu), `« ${attendu} » manque à la facture d'acompte`);
    }
    assert.ok(!acompte.includes("Échéance"), "la facture d'acompte, née payée, imprime une échéance");
    assert.ok(!acompte.includes("Travaux réalisés"), "la facture d'acompte imprime une date des travaux");
  });

  await cas("elle porte les mentions légales de retard de paiement", async () => {
    const { trace } = await composerFacturePdf(FACTURE);
    const pied = contenus(trace).join(" ");
    assert.match(pied, /pénalité/, "La pénalité de retard n'est pas mentionnée.");
    assert.match(pied, /trois fois le taux d'intérêt légal/, "Le taux de pénalité n'est pas dit.");
    assert.match(pied, /Pas d'escompte/, "L'absence d'escompte n'est pas mentionnée.");
    // **Les 40 € ne se réclament qu'à un professionnel** (C. com. L441-10,
    // D441-5 ; check-up légal du 4 octobre 2026) : obligatoires pour lui, dus
    // par personne d'autre.
    const particulier = { ...FACTURE, clientCivilite: "mr" as const };
    assert.doesNotMatch(contenus((await composerFacturePdf(particulier)).trace).join(" "), /40 €/, "Les 40 € sont réclamés à un particulier.");
    const pro = contenus((await composerFacturePdf({ ...FACTURE, clientCivilite: "entreprise" })).trace).join(" ");
    assert.match(pro, /indemnité forfaitaire pour frais de recouvrement de 40 €/, "L'indemnité manque sur la facture d'une entreprise.");
  });

  await cas("la franchise de TVA ne s'imprime que si la TVA est nulle", async () => {
    // Une facture qui affiche « TVA (10 %) » ET « TVA non applicable » se
    // contredit sous les yeux du client, et devient fausse.
    const { trace: avecTva } = await composerFacturePdf(FACTURE);
    assert.ok(
      !contenus(avecTva).some((t) => t.includes("293 B")),
      "La franchise est annoncée alors qu'une TVA de 10 % est facturée."
    );
    const { trace: sansTva } = await composerFacturePdf({
      ...FACTURE,
      tauxTva: "0.00",
      totalTva: "0.00",
      totalTtc: "2450.00",
    });
    assert.ok(
      contenus(sansTva).some((t) => t.includes("293 B")),
      "Une facture sans TVA doit dire sur quel fondement."
    );
  });

  await cas("la phrase de la franchise suit le jour de la facture : 293 B en 2026, L. 233-3 dès 2027", async () => {
    // L'ordonnance n° 2026-671 du 27 juillet 2026 crée l'article L. 233-3 du
    // CIBS, en vigueur le 1er janvier 2027 : le citer plus tôt, c'est citer un
    // article qui n'existe pas encore. Une facture rééditée garde la phrase de
    // SON jour, pas celle du jour où on la retélécharge.
    const enFranchise = { ...FACTURE, tauxTva: "0.00", totalTva: "0.00", totalTtc: "2450.00", regimeTva: "franchise" as const };
    const fin2026 = contenus((await composerFacturePdf({ ...enFranchise, dateEmission: "2026-12-31" })).trace).join(" ");
    assert.match(fin2026, /TVA non applicable, art\. 293 B du CGI/, "Le 31 décembre 2026, la facture cite encore l'article 293 B.");
    assert.doesNotMatch(fin2026, /L\. 233-3/, "Le 31 décembre 2026, l'article L. 233-3 n'est pas encore en vigueur.");
    const debut2027 = contenus((await composerFacturePdf({ ...enFranchise, dateEmission: "2027-01-01" })).trace).join(" ");
    assert.match(debut2027, /TVA non applicable, article L\. 233-3 du code des impositions sur les biens et services/, "Dès le 1er janvier 2027, la facture cite l'article L. 233-3 du CIBS.");
    assert.doesNotMatch(debut2027, /293 B/, "Dès 2027, la facture ne doit pas porter deux fondements.");
  });

  await cas("elle ne porte aucun cadre de signature", async () => {
    const { trace } = await composerFacturePdf(FACTURE);
    assert.deepEqual(trace.cadres, [], "Une facture ne se signe pas, elle se règle.");
    assert.ok(
      !contenus(trace).some((t) => t.includes("Bon pour accord")),
      "« Bon pour accord » invite le client à croire qu'il lui reste à accepter."
    );
  });

  await cas("elle porte la terre cuite des documents, comme le devis", async () => {
    const { trace } = await composerFacturePdf(FACTURE);
    // **Un seul intertitre de partie depuis le 18 août 2026** : l'émetteur
    // figurait deux fois — en-tête et bloc du bas — et le bloc a disparu.
    for (const intertitre of ["CLIENT"]) {
      const pose = trace.textes.find((t) => t.contenu === intertitre);
      assert.ok(pose, `« ${intertitre} » manque à la facture.`);
      assert.equal(
        pose.couleur.toLowerCase(),
        couleursDocument.accent.toLowerCase(),
        `« ${intertitre} » n'est pas dans la teinte des documents.`
      );
    }
  });

  await cas("elle partage sa mise en page avec le devis", async () => {
    // Le modèle du patron donne aux deux pièces la même feuille. Si l'une
    // dérive, c'est son client qui le lui apprend.
    const { trace: f } = await composerFacturePdf(FACTURE);
    const { trace: d } = await composerDevisPdf({
      ...FACTURE,
      numeroVersion: 1,
      statut: "envoye",
    });
    const reperes = ["CLIENT", "LIEU DES TRAVAUX", "DÉSIGNATION", "QTÉ", "UNITÉ", "P.U. HT", "TOTAL TTC", "Total TTC"];
    for (const repere of reperes) {
      const pf = f.textes.find((t) => t.contenu === repere);
      const pd = d.textes.find((t) => t.contenu === repere);
      assert.ok(pf && pd, `« ${repere} » manque à l'une des deux pièces.`);
      assert.equal(
        Math.round(pf.x),
        Math.round(pd.x),
        `« ${repere} » n'est pas à la même abscisse sur la facture et sur le devis.`
      );
    }
  });

  await cas("une facture longue ne recouvre pas sa mention légale", async () => {
    const lignes = Array.from({ length: 25 }, (_, i) => ({
      libelle: `Prestation ${i + 1} — abattage par démontage avec rétention et broyage sur place`,
      quantite: "1",
      prixUnitaire: "180.00",
      montant: "180.00",
    }));
    const { trace } = await composerFacturePdf({ ...FACTURE, lignes });
    assert.ok(trace.pages > 1, "Vingt-cinq lignes devraient déborder.");
    for (const t of trace.textes) {
      const estDuPied = t.taille <= 7.8 && t.y <= PIED_DOCUMENT.plancher;
      if (estDuPied) continue;
      assert.ok(
        t.y >= PIED_DOCUMENT.plancher,
        `« ${t.contenu} » (page ${t.page}) descend sous le plancher, sur le numéro de page.`
      );
    }
  });

  // Sa demande du 17 septembre 2026, redite le 17 décembre pour le devis et
  // la facture : « rien en gris ». La palette le dit (`teintesDe`, §378) ; ici
  // on lit ce que la page PEINT, opération par opération, avec la règle des
  // documents du comptable. L'acompte reçu et l'échéance sont dedans : ce sont
  // les lignes « douces » qui ont été grises.
  await cas("rien n'est écrit en gris sur la facture, acomptes compris", async () => {
    const reglements = [{ date: "2026-08-10", montant: "800.00", moyen: "virement" as const, numero: null, solde: false, libelle: null, acompteRang: 1, factureDAcompte: null }];
    const { pdf, trace } = await composerFacturePdf({ ...FACTURE, reglements, acomptesDuDevis: [{ rang: 1, tauxCumule: "30" }] });
    assert.ok(trace.textes.some((t) => t.contenu.startsWith("-") && t.contenu.includes("800,00")), "l'acompte reçu n'est pas sous le total : le cas ne lit pas ce qu'il croit");
    const { total, encre, grises } = await textesGris(pdf);
    assert.ok(total > 30, `seulement ${total} textes relus`);
    assert.ok(encre, "l'encre de la facture n'a pas été relue");
    assert.deepEqual(grises, [], `des textes de la facture sont en gris : ${grises.join(", ")}`);
  });

  // « La B » du 20 décembre 2026 : au-delà du troisième, l'acompte porte le
  // mot qu'il a écrit sur le devis, et la facture le reprend tel quel.
  await cas("un quatrième acompte : la facture reprend son mot dans le mode de règlement", async () => {
    const acomptesDuDevis = [
      { rang: 1, tauxCumule: "30" },
      { rang: 2, tauxCumule: "50" },
      { rang: 3, tauxCumule: "75" },
      { rang: 4, tauxCumule: "90", moment: "à la pose des fenêtres" },
    ];
    const notes = contenus((await composerFacturePdf({ ...FACTURE, acomptesDuDevis })).trace).join(" ").replace(/\s+/g, " ");
    assert.match(notes, /75 % à l'avancement, 90 % à la pose des fenêtres, solde/, `le mode de règlement de la facture perd son mot : ${notes}`);
  });

  await cas("le PDF produit est un vrai PDF, non vide", async () => {
    const { pdf } = await composerFacturePdf(FACTURE);
    assert.ok(pdf.length > 2000, `PDF suspicieusement court : ${pdf.length} octets.`);
    assert.equal(Buffer.from(pdf.slice(0, 5)).toString(), "%PDF-", "L'en-tête PDF manque.");
  });

  if (echecs > 0) {
    console.error(`\n${echecs} contrôle(s) en échec.`);
    process.exit(1);
  }
  console.log("Tous les contrôles de la facture PDF sont passés.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
