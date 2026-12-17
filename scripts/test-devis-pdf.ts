import assert from "node:assert/strict";
import {
  composerDevisPdf,
  PALETTE_DEVIS,
  PIED_DEVIS,
  type DevisPdfData,
  type TraceDevis,
} from "../src/server/pdf/devis-pdf";
import { TITRE_FORMULAIRE } from "../src/lib/retractation";
import { couleursDocument } from "../src/lib/design-tokens";
import { textesGris } from "./_couleurs-du-texte-pdf";

// Le devis d'Atlas doit être celui d'Arborea (`appli/devis-modele.html`).
//
// Le patron a ouvert le PDF d'Atlas à côté du sien : « le devis n'a rien à voir
// avec celui qu'on a fait pour arborea ». C'est le seul document que son client
// voit. Cette suite tient l'écart fermé — la structure du modèle, ses mentions,
// son écriture des montants — et surtout elle vérifie ce qu'un coup d'œil ne
// voit pas : qu'un devis long n'écrit pas par-dessus le cadre de signature.
//
// Ces contrôles savent échouer : chacun a été confronté à la version d'avant,
// et chacun l'a refusée (voir le journal de la conversation dans CHANGELOG.md).

const DEVIS: DevisPdfData = {
  numeroCommercial: "2026-0006",
  numeroVersion: 1,
  statut: "envoye",
  dateEmission: "2026-08-03",
  // **La validité est portée par le DEVIS depuis la migration 0040**, elle
  // n'est plus une constante du composeur (`ARCHITECTURE.md` §102). Trente
  // jours : ce que la constante écrivait, et ce que le rattrapage a posé sur
  // les devis existants. Absente, aucune ligne « Validité » ne s'imprime — un
  // artisan peut l'avoir retirée, et une ligne « Validité : — » ferait croire à
  // une donnée perdue.
  validiteJours: 30,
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
  conditionsPaiement:
    "Acompte de 30 % à la signature, solde à réception des travaux. Devis gratuit et sans engagement.",
  devise: "EUR",
  tauxTva: "10.00",
  totalHt: "2450.00",
  totalTva: "245.00",
  totalTtc: "2695.00",
  lignes: [
    {
      libelle:
        "Démontage d'un chêne en bordure de rue, avec rétention des charpentières au-dessus du portail",
      quantite: "1",
      prixUnitaire: "1400.00",
      montant: "1400.00",
    },
    { libelle: "Taille de haie de laurier, façade et retour", quantite: "18", prixUnitaire: "35.00", montant: "630.00" },
    {
      libelle: "Broyage sur place et bois coupé en 50 cm laissé au client",
      quantite: "1",
      prixUnitaire: "420.00",
      montant: "420.00",
    },
  ],
};

const contenus = (trace: TraceDevis) => trace.textes.map((t) => t.contenu);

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
  console.log("=== Le devis reprend le modèle d'Arborea ===");

  await cas("la date s'écrit jour/mois/année, jamais à l'endroit de la base", async () => {
    // Le patron, sur capture le 2026-08-04 : « la date est à l'envers ! C'est
    // jour/mois/année ». Le PDF imprimait `2026-08-03`, tel qu'il est stocké.
    // Le format ISO est parfait en base — il se trie tout seul — et illisible
    // sur une pièce présentée à un client.
    const { trace } = await composerDevisPdf(DEVIS);
    const textes = contenus(trace);
    assert.ok(textes.includes("03/08/2026"), `La date n'est pas au format français : ${JSON.stringify(textes.slice(0, 12))}`);
    assert.ok(!textes.includes("2026-08-03"), "La date brute de la base est imprimée telle quelle sur le devis.");
  });

  await cas("la structure du modèle est là, dans son ordre", async () => {
    const { trace } = await composerDevisPdf(DEVIS);
    const textes = contenus(trace);
    // Les intertitres du modèle, un par un. Un seul qui manque et le patron ne
    // reconnaît plus son document.
    // **Les colonnes des pros — sa planche du 14 septembre 2026.** Le numéro
    // ne vit plus dans les références : il est à droite du titre, « n° … ».
    // L'en-tête de colonne « TOTAL HT » et le récapitulatif « Total HT » ne
    // s'écrivent pas pareil, et c'est voulu (30 août 2026) : il les confondait.
    for (const attendu of [
      "Date",
      "Validité",
      "DEVIS",
      "CLIENT",
      "LIEU DES TRAVAUX",
      "DÉSIGNATION",
      "QTÉ",
      "UNITÉ",
      "P.U. HT",
      "TOTAL HT",
      "TVA %",
      "TOTAL TTC",
      "BASE HT",
      "Total HT",
      "Total TTC",
      "NOTES / CONDITIONS",
      "MODALITÉS DE PAIEMENT",
      "Bon pour accord, signature du client",
    ]) {
      assert.ok(textes.includes(attendu), `« ${attendu} » manque au devis.`);
    }
    // Ce devis n'a aucune remise : la colonne « Rem. % » ne s'y dessine pas
    // (15 septembre 2026). Elle n'apparaît que lorsqu'il en accorde une —
    // `test-papier-devis-facture.ts` tient les deux cas.
    assert.ok(!textes.includes("REM. %"), "« REM. % » s'écrit en tête d'un devis sans remise.");

    const rang = (t: string) => textes.indexOf(t);
    assert.ok(rang("DEVIS") < rang("CLIENT"), "Le titre doit précéder les parties.");
    assert.ok(rang("CLIENT") < rang("DÉSIGNATION"), "Les parties précèdent le tableau.");

    // **L'ÉMETTEUR N'APPARAÎT QU'UNE FOIS**, et c'est sa question du 18 août
    // 2026 : *« pourquoi il y a deux fois l'émetteur ? »*. L'en-tête le porte
    // en entier ; le bloc du bas le réécrivait mot pour mot. Le contrôle tient
    // les deux bouts — l'étiquette a disparu, et le nom de l'entreprise n'est
    // plus écrit deux fois.
    assert.ok(!textes.includes("ÉMETTEUR"), "le bloc « ÉMETTEUR » est revenu : il double l'en-tête");
    const foisLeNom = textes.filter((t) => t === DEVIS.entrepriseNom).length;
    assert.equal(foisLeNom, 1, `le nom de l'entreprise est écrit ${foisLeNom} fois sur le devis`);
    assert.ok(rang("DÉSIGNATION") < rang("Total TTC"), "Le tableau précède les totaux.");
    assert.ok(rang("Total TTC") < rang("NOTES / CONDITIONS"), "Les totaux précèdent les notes.");
  });

  await cas("les accents sont écrits, pas rabotés", async () => {
    const { trace } = await composerDevisPdf(DEVIS);
    const textes = contenus(trace);
    // La première version écrivait « EMETTEUR », « QTE », « MODALITES » et une
    // mention légale entièrement désaccentuée. Sur le seul document que le client
    // reçoit, cela se voit.
    for (const sans of ["EMETTEUR", "QTE", "MODALITES DE PAIEMENT"]) {
      assert.ok(!textes.includes(sans), `« ${sans} » est écrit sans son accent.`);
    }
    const mention = textes.find((t) => t.startsWith("Devis établi par"));
    assert.ok(mention, "La mention légale ne commence pas comme celle du modèle.");
    // La mention se lit d'un tenant, à partir de son début : la largeur coupe
    // ses lignes où elle veut, et la durée de validité nommée (3 octobre 2026)
    // a déplacé la coupure. Un contrôle d'accents ne doit pas dépendre d'elle.
    const debut = textes.findIndex((t) => t.startsWith("Devis établi"));
    const pied = textes.slice(debut, debut + 4).join(" ");
    assert.match(pied, /précédé/, "« précédé » a perdu ses accents.");
    assert.match(pied, /daté et signé/, "« daté et signé » a perdu ses accents.");
  });

  await cas("les montants s'écrivent comme dans le modèle : « 1 400,00 € »", async () => {
    const { trace } = await composerDevisPdf(DEVIS);
    const textes = contenus(trace);
    // `toLocaleString('fr-FR', {style:'currency'})` côté modèle : virgule
    // décimale, espace insécable aux milliers, symbole € — et non « 1400.00 EUR ».
    assert.ok(textes.includes("1 400,00 €"), "Le montant de ligne n'est pas au format français.");
    assert.ok(textes.includes("2 450,00 €"), "Le total HT n'est pas au format français.");
    assert.ok(textes.includes("2 695,00 €"), "Le total TTC n'est pas au format français.");
    // Le code monétaire en suffixe d'un nombre, et lui seul : chercher « EUR »
    // n'importe où accuserait « ÉMETTEUR », qui se termine par ces trois
    // lettres. Un contrôle qui désigne le mauvais coupable coûte plus cher que
    // pas de contrôle du tout.
    const codeEnSuffixe = textes.filter((t) => /\d\s?EUR$/.test(t));
    assert.deepEqual(
      codeEnSuffixe,
      [],
      "Le code « EUR » subsiste là où le modèle met le symbole."
    );
  });

  await cas("les intertitres portent la terre cuite des documents", async () => {
    const { trace } = await composerDevisPdf(DEVIS);
    // Le patron a comparé les deux devis côte à côte le 3 août 2026 et choisi la
    // terre cuite. C'est une décision, pas une déduction : ne pas la rouvrir au
    // motif que la page encore en ligne, elle, est verte.
    //
    // On constate la teinte des DOCUMENTS, pas l'accent de l'application.
    // La première version comparait à `colors.rust` : le jour où l'application
    // a repris le vert d'Arborea, ce contrôle a rougi — et il avait raison, le
    // devis suivait un jeton qui ne le concernait plus.
    for (const intertitre of ["CLIENT"]) {
      const pose = trace.textes.find((t) => t.contenu === intertitre);
      assert.ok(pose, `« ${intertitre} » manque au devis.`);
      assert.equal(
        pose.couleur.toLowerCase(),
        couleursDocument.accent.toLowerCase(),
        `« ${intertitre} » n'est pas dans la terre cuite des documents (${couleursDocument.accent}).`
      );
    }
    // Une seule source pour cette teinte : `couleursDocument`. Le devis l'a
    // un temps dupliquée en dur, et c'est ainsi qu'il s'est retrouvé solidaire
    // d'un jeton d'écran qui ne le concernait pas.
    assert.equal(
      PALETTE_DEVIS.titrePartie.toLowerCase(),
      couleursDocument.accent.toLowerCase(),
      "Le devis a cessé de suivre la teinte des documents."
    );
  });

  await cas("le devis est sur le papier crème du modèle, sur toutes ses pages", async () => {
    assert.equal(PALETTE_DEVIS.papier.toLowerCase(), "#faf9f5", "Le papier n'est plus celui du modèle.");

    // Un devis qui déborde : c'est la page supplémentaire qui risque de rester
    // blanche, puisqu'elle naît ailleurs dans le code que la première.
    const { trace } = await composerDevisPdf({
      ...DEVIS,
      lignes: Array.from({ length: 25 }, (_, i) => ({
        libelle: `Prestation ${i + 1}`,
        quantite: "1",
        prixUnitaire: "180.00",
        montant: "180.00",
      })),
    });
    assert.ok(trace.pages > 1, "Ce devis devrait déborder, sinon le contrôle ne prouve rien.");

    const pagesAvecFond = new Set(trace.fonds.map((f) => f.page));
    for (let page = 1; page <= trace.pages; page++) {
      assert.ok(pagesAvecFond.has(page), `La page ${page} est restée sur du blanc.`);
    }
    for (const fond of trace.fonds) {
      assert.equal(
        fond.couleur.toLowerCase(),
        PALETTE_DEVIS.papier.toLowerCase(),
        `La page ${fond.page} n'a pas le papier du modèle.`
      );
    }
  });

  await cas("le nom affiché est celui de l'entreprise, jamais Arborea", async () => {
    const { trace } = await composerDevisPdf(DEVIS);
    const textes = contenus(trace);
    assert.ok(textes.includes("Eden Nature"), "Le nom de l'entreprise manque en en-tête.");
    assert.ok(
      !textes.some((t) => t.includes("Arborea")),
      "Le devis porte le nom d'une autre entreprise — Atlas sert n'importe quel artisan."
    );
  });

  // Sa décision du 15 décembre 2026 : « il faut enlever la mention brouillon,
  // l'utilisateur sait que c'est un brouillon, il ne l'a pas envoyé encore ».
  await cas("un brouillon porte le titre du devis envoyé, sans « brouillon »", async () => {
    const { trace } = await composerDevisPdf({ ...DEVIS, statut: "brouillon" });
    assert.ok(contenus(trace).includes("DEVIS"), "Le titre « DEVIS » manque au brouillon.");
    assert.ok(
      !contenus(trace).some((t) => /brouillon/i.test(t)),
      "Le brouillon porte encore la mention qu'il a fait retirer."
    );
  });

  await cas("un champ absent laisse sa place vide, sans rien inventer", async () => {
    const { trace } = await composerDevisPdf({
      ...DEVIS,
      entrepriseIban: null,
      entrepriseSiret: null,
      conditionsPaiement: null,
      clientTelephone: null,
      adresseChantier: null,
    });
    const textes = contenus(trace);
    assert.ok(!textes.includes("MODALITÉS DE PAIEMENT"), "Un IBAN absent ne doit pas ouvrir son bloc.");
    assert.ok(!textes.includes("NOTES / CONDITIONS"), "Des conditions absentes ne doivent pas ouvrir leur bloc.");
    assert.ok(!textes.some((t) => t.startsWith("IBAN")), "Un IBAN a été inventé.");
    assert.ok(!textes.some((t) => t.startsWith("SIRET")), "Un SIRET a été inventé.");
    // Le pied, lui, reste : c'est ce que le client signe.
    assert.ok(textes.includes("Bon pour accord, signature du client"), "Le cadre de signature a disparu.");
  });

  await cas("une ligne CHIFFRÉE n'affiche jamais « à chiffrer », drapeau ou pas", async () => {
    // ═══════════════════════════════════════════════════════════════════════
    // **Sa capture du 31 août 2026, et c'est le pire des trois défauts du
    // jour.** Son devis portait « à chiffrer » en face du dessouchage et de la
    // tonte, un seul montant visible (560,00 €) — et un Total HT de
    // 2 280,00 €. Le document comptait 1 720 € que son tableau refusait de
    // montrer.
    //
    // Un devis bloqué se voit. Un devis dont le total ne correspond pas à ses
    // lignes PART chez le client : il additionne, n'y arrive pas, et cesse de
    // croire le reste.
    //
    // Le drapeau était resté levé sur des lignes qu'il avait chiffrées ; le
    // PDF le lisait seul. Un montant posé répond désormais à la question.
    // ═══════════════════════════════════════════════════════════════════════
    const { trace } = await composerDevisPdf({
      ...DEVIS,
      totalHt: "2280.00",
      totalTva: "456.00",
      totalTtc: "2736.00",
      lignes: [
        { libelle: "Dessouchage", quantite: "2", unite: "souche", prixUnitaire: "860.00", montant: "1720.00", aChiffrer: true },
        { libelle: "Démontage en rétention d'un érable", quantite: "1", prixUnitaire: "560.00", montant: "560.00" },
      ],
    });
    const textes = contenus(trace);
    assert.ok(
      !textes.includes("à chiffrer"),
      "Une ligne qui porte 1 720,00 € s'affiche encore « à chiffrer » : le total ne correspond plus au tableau."
    );

    // **La propriété qui compte, et elle vaut plus qu'une chaîne attendue :**
    // ce qui est imprimé doit faire le total imprimé. Les montants sont relus
    // en NOMBRES plutôt que comparés au mot près : le séparateur de milliers
    // est une espace insécable étroite, invisible dans un fichier source, et un
    // contrôle qui rougit sur ce caractère-là accuse le mauvais coupable.
    const montantsLus = textes
      .filter((t) => /^-?[\d\u202f\u00a0 ]+,\d{2}\s*€$/.test(t))
      .map((t) => Number(t.replace(/[^\d,]/g, "").replace(",", ".")));
    assert.ok(
      montantsLus.includes(2280),
      "Le Total HT n'a pas été lu — le contrôle ne mesure rien (`CLAUDE.md` §5)."
    );
    assert.ok(
      montantsLus.includes(1720) && montantsLus.includes(560),
      `Le tableau ne montre pas les deux montants qui font le total. Lus : ${montantsLus.join(", ")}`
    );
    // Et ils font bien le total : c'est la contradiction elle-même qu'on
    // interdit, pas seulement le mot « à chiffrer ».
    assert.strictEqual(1720 + 560, 2280, "le jeu d'essai ne représente plus sa capture");
  });

  await cas("une ligne VRAIMENT sans prix dit toujours « à chiffrer »", async () => {
    // La règle ne s'est pas retournée : un zéro affiché comme un montant se lit
    // « gratuit ». C'est ce que le drapeau existe pour éviter (26 août 2026),
    // et l'assouplissement ci-dessus ne doit pas l'emporter avec lui.
    const { trace } = await composerDevisPdf({
      ...DEVIS,
      totalHt: "560.00",
      totalTva: "112.00",
      totalTtc: "672.00",
      lignes: [
        { libelle: "Tonte de la pelouse", quantite: "1200", unite: "m²", prixUnitaire: "0", montant: "0", aChiffrer: true },
        { libelle: "Démontage en rétention d'un érable", quantite: "1", prixUnitaire: "560.00", montant: "560.00" },
      ],
    });
    const textes = contenus(trace);
    assert.ok(textes.includes("à chiffrer"), "Une ligne sans prix ne le dit plus.");
    assert.ok(
      !textes.some((t) => t === "0,00 €"),
      "Un travail non chiffré s'affiche à 0,00 € : le client le lira « gratuit »."
    );
  });

  await cas("un devis sans ligne le dit plutôt que de paraître tronqué", async () => {
    const { trace } = await composerDevisPdf({ ...DEVIS, lignes: [], totalHt: "0.00", totalTva: "0.00", totalTtc: "0.00" });
    assert.ok(contenus(trace).includes("Aucune ligne pour l'instant."), "Le tableau vide ne dit rien.");
  });

  await cas("un devis long ne recouvre jamais le cadre de signature", async () => {
    // Vingt-cinq prestations : rien d'extravagant pour un chantier d'élagage sur
    // plusieurs arbres. La version d'avant écrivait par-dessus la mention légale.
    const lignes = Array.from({ length: 25 }, (_, i) => ({
      libelle: `Prestation ${i + 1} — abattage par démontage avec rétention des charpentières et broyage sur place`,
      quantite: "1",
      prixUnitaire: "180.00",
      montant: "180.00",
    }));
    const { trace } = await composerDevisPdf({ ...DEVIS, lignes });

    assert.ok(trace.pages > 1, "Vingt-cinq lignes devraient déborder sur une deuxième page.");

    const cadre = trace.cadres.at(-1);
    assert.ok(cadre, "Le cadre de signature manque.");
    const hautCadre = cadre.y + cadre.hauteur;

    for (const t of trace.textes) {
      // Sur la dernière page, seuls le pied lui-même et le numéro de page vivent
      // sous le plancher.
      const estDuPied = t.taille <= 7.8 && t.y <= hautCadre + 24;
      if (estDuPied) continue;
      assert.ok(
        t.y >= PIED_DEVIS.plancher,
        `« ${t.contenu} » (page ${t.page}, y=${t.y.toFixed(1)}) descend sous le plancher ${PIED_DEVIS.plancher.toFixed(1)}, sur le numéro de page.`
      );
    }

    // Et l'en-tête des colonnes est redessiné : sinon la deuxième page est un
    // tableau de chiffres sans en-tête. On le vérifie page par page, et
    // seulement là où il y a des lignes — la dernière page ne porte parfois que
    // les totaux et le pied.
    const pagesAvecLignes = new Set(
      trace.textes.filter((t) => t.contenu.startsWith("Prestation ")).map((t) => t.page)
    );
    assert.ok(pagesAvecLignes.size > 1, "Les lignes devraient s'étaler sur plusieurs pages.");
    const pagesAvecEnTete = new Set(
      trace.textes.filter((t) => t.contenu === "DÉSIGNATION").map((t) => t.page)
    );
    for (const page of pagesAvecLignes) {
      assert.ok(
        pagesAvecEnTete.has(page),
        `La page ${page} porte des lignes mais aucun en-tête de colonnes.`
      );
    }

    // Un devis de plusieurs feuilles peut en perdre une : chacune se numérote.
    const numeros = contenus(trace).filter((t) => t.startsWith("Page "));
    assert.equal(numeros.length, trace.pages, "Chaque page devrait porter son numéro.");
    assert.ok(numeros.includes(`Page 1 / ${trace.pages}`), "La numérotation ne dit pas le total.");
  });

  // **Le formulaire de rétractation suit sur sa propre page** — 3 octobre
  // 2026 (L221-5, annexe de R221-1). Le devis lui-même tient toujours sur la
  // première ; c'est ce que ce contrôle défendait, et il le défend encore.
  await cas("un devis court tient sur une page, et le formulaire sur la suivante", async () => {
    const { trace } = await composerDevisPdf(DEVIS);
    assert.equal(trace.pages, 2, "Le devis et son formulaire devraient tenir sur deux pages.");
    const titre = trace.textes.find((t) => t.contenu.includes(TITRE_FORMULAIRE));
    assert.ok(titre, "le formulaire de rétractation manque");
    assert.equal(titre.page, 2, "le formulaire n'est pas sur sa propre page");
    const total = trace.textes.find((t) => t.contenu === "Total TTC");
    assert.equal(total?.page, 1, "le devis lui-même déborde sur une seconde page");
  });

  // Sa demande du 17 septembre 2026, redite le 17 décembre : « rien en gris ».
  // On lit ce que la page PEINT, avec la règle des documents du comptable ;
  // l'acompte demandé et la remise sont dedans, comme les mentions du pied.
  await cas("rien n'est écrit en gris sur le devis, acompte et remise compris", async () => {
    const { pdf, trace } = await composerDevisPdf({
      ...DEVIS,
      conditionsReglees: { acomptePourcent: "30" },
      reductionPourcent: "10",
      reductionMontant: "100.00",
    } as DevisPdfData);
    assert.ok(trace.textes.some((t) => /acompte/i.test(t.contenu)), "aucun acompte sous le total : le cas ne lit pas ce qu'il croit");
    const { total, encre, grises } = await textesGris(pdf);
    assert.ok(total > 30, `seulement ${total} textes relus`);
    assert.ok(encre, "l'encre du devis n'a pas été relue");
    assert.deepEqual(grises, [], `des textes du devis sont en gris : ${grises.join(", ")}`);
  });

  await cas("le PDF produit est un vrai PDF, non vide", async () => {
    const { pdf } = await composerDevisPdf(DEVIS);
    assert.ok(pdf.length > 2000, `PDF suspicieusement court : ${pdf.length} octets.`);
    assert.equal(Buffer.from(pdf.slice(0, 5)).toString(), "%PDF-", "L'en-tête PDF manque.");
  });

  if (echecs > 0) {
    console.error(`\n${echecs} contrôle(s) en échec.`);
    process.exit(1);
  }
  console.log("Tous les contrôles du devis PDF sont passés.");

}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
