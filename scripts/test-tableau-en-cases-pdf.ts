import assert from "node:assert/strict";
import { PDFDocument, StandardFonts, type PDFFont } from "pdf-lib";
import { composerDevisPdf, type DevisPdfData } from "../src/server/pdf/devis-pdf";
import { PIED_DOCUMENT, type TexteTrace, type TraceDocument } from "../src/server/pdf/document-commun";
import { SIGNATURE_ESSAI_OCTETS } from "./_signature-essai";
import { LIBELLE_TOTAL_A_PAYER } from "../src/lib/lignes-du-papier";
import { MENTION_AUTOLIQUIDATION } from "../src/lib/autoliquidation";
import { HAUT_DU_PIED_DE_PAGE, HAUTEUR_PAGE } from "../src/lib/places-du-papier";
import {
  ajouterUneColonne,
  basculerLaTva,
  formeLue,
  formeDeLAppli,
  montrerLaDonnee,
  situationOrdinaire,
  type FormeEnCases,
  type Partie,
} from "../src/lib/tableau-en-cases";

// LE DEVIS EN CASES, SUR LE PAPIER (sa planche du 27 décembre 2026).
//
// Ce qu'il a validé à l'écran doit être ce que son client reçoit, dans chaque
// situation qu'un artisan peut avoir : TVA ou franchise, autoliquidation,
// remise, main d'œuvre, acomptes, un devis de plusieurs pages, une référence
// longue, une ligne encore à chiffrer, la case TVA retirée. On lit la trace du
// document : chaque texte, et le cadre de chaque partie avec ses colonnes.
// Un contrôle de plus vaut pour toutes : aucun texte ne sort de sa colonne.

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

const LARGEUR = 595.28;
const MARGE = 31.2;
const DROITE = LARGEUR - MARGE;
/** Aucun texte qu'il pose ne descend sous cette hauteur, comptée du bas de la page. */
const LIMITE_DES_TEXTES_POSES = HAUTEUR_PAGE - HAUT_DU_PIED_DE_PAGE;
const PLANCHER_DE_TOUJOURS = PIED_DOCUMENT.plancher;

const FORME_DE_L_APPLI = formeDeLAppli(situationOrdinaire("assujettie", "devis"));

/** Sa forme lue sur un devis de fournisseur inventé : « Réf » en tête, ses intitulés à lui. */
const FORME_LUE = formeLue(
  {
    cases: [{ titre: "N° devis", largeur: 90 }, { titre: "Date", largeur: 80 }, { titre: "Début", largeur: 110 }],
    lignes: [
      { titre: "Réf", largeur: 60 },
      { titre: "Désignation", largeur: 250 },
      { titre: "Qté", largeur: 40 },
      { titre: "Px unitaire", largeur: 70 },
      { titre: "Montant H", largeur: 90 },
    ],
    totaux: [{ titre: "Total HT", largeur: 70 }, { titre: "TVA", largeur: 60 }, { titre: "NET A PAYER", largeur: 80 }],
  },
  situationOrdinaire("assujettie", "devis")
)!;

const BASE: DevisPdfData = {
  entrepriseNom: "Atelier Démo",
  entrepriseAdresse: "10 rue des Artisans, 44000 Nantes",
  entrepriseSiret: "12345678900011",
  entrepriseTelephone: "02 40 00 00 00",
  clientNom: "Mme Bracquemont",
  clientAdresse: "3 allée des Tilleuls, 44300 Nantes",
  devise: "EUR",
  tauxTva: "20.00",
  numeroCommercial: "2026-0042",
  numeroVersion: 1,
  statut: "envoye",
  dateEmission: "2026-12-27",
  validiteJours: 30,
  lignes: [
    { id: "l1", libelle: "Taille de haie", quantite: "12", unite: "m", prixUnitaire: "25.00", montant: "300.00", reference: "HAI40" },
    { id: "l2", libelle: "Évacuation des déchets verts", quantite: "1", unite: "forfait", prixUnitaire: "80.00", montant: "80.00" },
  ],
  totalHt: "380.00",
  totalTva: "76.00",
  totalTtc: "456.00",
} as DevisPdfData;

const serre = (t: string) => t.replace(/\s+/g, "");

async function polices() {
  const doc = await PDFDocument.create();
  return { sans: await doc.embedFont(StandardFonts.Helvetica), gras: await doc.embedFont(StandardFonts.HelveticaBold) };
}
let P: { sans: PDFFont; gras: PDFFont };
const largeurDe = (t: TexteTrace) => (t.gras ? P.gras : P.sans).widthOfTextAtSize(t.contenu, t.taille);

async function devis(extra: Partial<DevisPdfData>, forme: FormeEnCases | null = FORME_DE_L_APPLI, sansChiffrage = false) {
  const { trace } = await composerDevisPdf({ ...BASE, ...extra } as DevisPdfData, { forme, sansChiffrage });
  verifierQueRienNeDeborde(trace);
  return trace;
}

const parties = (trace: TraceDocument, partie: Partie) => (trace.parties ?? []).filter((p) => p.partie === partie);
const unePartie = (trace: TraceDocument, partie: Partie) => {
  const trouvees = parties(trace, partie);
  assert.equal(trouvees.length, 1, `la partie « ${partie} » tombe ${trouvees.length} fois`);
  return trouvees[0];
};
/** Les intitulés d'une partie, colonne par colonne : un intitulé passé à la ligne se relit d'un morceau. */
const titres = (trace: TraceDocument, partie: Partie) => {
  const p = unePartie(trace, partie);
  return p.colonnes.map((c) =>
    trace.textes
      .filter((t) => t.page === p.page && t.gras && t.y < p.y + p.hauteur && t.y > p.y + p.hauteur - 30 && t.x >= c.x && t.x < c.x + c.largeur)
      .sort((a, b) => b.y - a.y)
      .map((t) => t.contenu)
      .join(" ")
  );
};

/**
 * Le texte `contenu` tombe dans la colonne `donnee` de la partie : entre ses
 * deux traits, et entre le haut et le bas du cadre de sa page.
 */
function dansSaColonne(trace: TraceDocument, partie: Partie, donnee: string, contenu: string, alignement?: "droite" | "centre") {
  const textes = trace.textes.filter((t) => serre(t.contenu) === serre(contenu));
  assert.ok(textes.length, `« ${contenu} » ne s'imprime nulle part`);
  const ou = textes.flatMap((t) =>
    (trace.parties ?? [])
      .filter((p) => p.partie === partie && p.page === t.page && t.y > p.y && t.y < p.y + p.hauteur)
      .flatMap((p) => p.colonnes.filter((c) => c.donnee === donnee && t.x >= c.x - 0.01 && t.x + largeurDe(t) <= c.x + c.largeur + 0.01).map((c) => ({ t, c })))
  );
  assert.ok(ou.length, `« ${contenu} » n'est pas dans la colonne « ${donnee} » de « ${partie} »`);
  if (alignement) {
    const { t, c } = ou[0];
    const ecart = alignement === "droite" ? c.x + c.largeur - 4 - (t.x + largeurDe(t)) : c.x + c.largeur / 2 - (t.x + largeurDe(t) / 2);
    assert.ok(Math.abs(ecart) < 0.6, `« ${contenu} » n'est pas calé ${alignement === "droite" ? "à droite" : "au centre"} (écart ${ecart.toFixed(2)})`);
  }
}

/** Le contrôle commun : un texte posé dans un cadre tient dans la colonne où il commence. */
function verifierQueRienNeDeborde(trace: TraceDocument) {
  for (const p of trace.parties ?? []) {
    for (const t of trace.textes) {
      if (t.page !== p.page || t.y <= p.y || t.y >= p.y + p.hauteur || t.x < p.x || t.x >= p.x + p.largeur) continue;
      const c = p.colonnes.find((col) => t.x >= col.x && t.x < col.x + col.largeur);
      assert.ok(c, `« ${t.contenu} » est entre deux colonnes de « ${p.partie} »`);
      const depasse = t.x + largeurDe(t) - (c.x + c.largeur);
      assert.ok(depasse <= 0.01, `« ${t.contenu} » sort de sa colonne de « ${p.partie} » de ${depasse.toFixed(1)} pt`);
    }
  }
}

async function main() {
  P = await polices();
  console.log("=== Le devis en cases, sur le papier ===\n");

  await essai("devis ordinaire : chaque partie a son cadre, chaque chiffre est dans sa case", async () => {
    const trace = await devis({});
    for (const partie of ["cases", "lignes", "tva", "totaux"] as const) assert.equal(unePartie(trace, partie).page, 1);
    dansSaColonne(trace, "cases", "numero", "2026-0042", "centre");
    dansSaColonne(trace, "cases", "date", "27/12/2026", "centre");
    dansSaColonne(trace, "lignes", "designation", "Taille de haie");
    dansSaColonne(trace, "lignes", "quantite", "12", "droite");
    dansSaColonne(trace, "lignes", "unite", "m", "centre");
    dansSaColonne(trace, "lignes", "pu", "25,00 €", "droite");
    dansSaColonne(trace, "lignes", "montant", "300,00 €", "droite");
    dansSaColonne(trace, "lignes", "ttc", "360,00 €", "droite");
    dansSaColonne(trace, "tva", "base", "380,00 €");
    dansSaColonne(trace, "tva", "montant", "76,00 €");
    dansSaColonne(trace, "totaux", "ht", "380,00 €", "centre");
    dansSaColonne(trace, "totaux", "tva", "76,00 €", "centre");
    dansSaColonne(trace, "totaux", "ttc", "456,00 €", "centre");
    assert.deepEqual(titres(trace, "lignes"), ["Désignation", "Qté", "Unité", "P.U. HT", "Total HT", "TVA %", "Total TTC"]);
  });

  await essai("les parties se suivent sans se chevaucher : cases, lignes, puis la bande des totaux", async () => {
    const trace = await devis({});
    const [cases, lignes, tva, totaux] = (["cases", "lignes", "tva", "totaux"] as const).map((p) => unePartie(trace, p));
    assert.ok(cases.y > lignes.y + lignes.hauteur, "les lignes montent sur les cases");
    assert.ok(lignes.y > totaux.y + totaux.hauteur && lignes.y > tva.y + tva.hauteur, "les totaux montent sur les lignes");
    assert.ok(tva.x + tva.largeur < totaux.x, "la case TVA mord sur les totaux");
    assert.ok(Math.abs(totaux.x + totaux.largeur - DROITE) < 0.01, "les totaux ne sont pas calés à droite");
    assert.ok(Math.abs(lignes.x - MARGE) < 0.01 && Math.abs(lignes.x + lignes.largeur - DROITE) < 0.01, "les lignes ne vont pas d'un bord à l'autre");
  });

  await essai("la bande du haut : « DEVIS » à gauche, le client à droite, sur la même hauteur ; plus d'en-tête Cause", async () => {
    const trace = await devis({});
    const titre = trace.textes.find((t) => t.contenu === "DEVIS" && t.taille === 22);
    assert.ok(titre, "« DEVIS » en 22 n'est pas imprimé");
    assert.ok(Math.abs(titre.x - MARGE) < 0.01, "« DEVIS » n'est pas à la marge");
    const client = trace.textes.find((t) => t.contenu === "Mme Bracquemont");
    assert.ok(client?.gras, "le nom du client n'est pas en gras");
    assert.ok(Math.abs(client.x - (DROITE - 200)) < 0.01, "le client n'est pas à droite");
    assert.ok(Math.abs(client.y - titre.y - 11) < 0.01, `le client et « DEVIS » ne partagent pas leur bande (${client.y} / ${titre.y})`);
    assert.equal(trace.enTete?.ensemble, true, "la règle de l'en-tête n'est pas celle de la bande");
    assert.ok(!trace.textes.some((t) => t.contenu === "Atelier Démo" && t.taille === 22), "l'en-tête Cause est encore imprimé");
    assert.ok(unePartie(trace, "cases").y + unePartie(trace, "cases").hauteur < client.y, "les cases montent sur le client");
  });

  // Ses coordonnées au bas de CHAQUE page, comme son devis de fournisseur et
  // sa planche ; rien d'autre de la page ne descend jusqu'à elles.
  const basDePage = (trace: TraceDocument, page: number) =>
    trace.textes.filter((t) => t.page === page && t.gras && t.taille <= 8 && t.y <= LIMITE_DES_TEXTES_POSES).sort((a, b) => b.y - a.y);
  const auBasDeLaPage = (trace: TraceDocument, page: number) => {
    const lignes = basDePage(trace, page);
    assert.ok(lignes.length >= 1, `page ${page} : ses coordonnées ne sont pas imprimées`);
    // Sous la place qu'aucun texte posé n'atteint, et jamais sous 5 points.
    assert.ok(lignes[0].y + lignes[0].taille <= LIMITE_DES_TEXTES_POSES + 0.01, `page ${page} : ses coordonnées montent à ${(lignes[0].y + lignes[0].taille).toFixed(1)}`);
    assert.ok(lignes.every((l) => l.taille >= 5), `page ${page} : ses coordonnées passent sous 5 points`);
    assert.ok(lignes[0].contenu.startsWith("Atelier Démo"), `page ${page} : son nom n'est pas en tête (« ${lignes[0].contenu} »)`);
    assert.match(serre(lignes.map((l) => l.contenu).join(" ")), /10ruedesArtisans.*0240000000/);
    for (const l of lignes) assert.ok(Math.abs(l.x + largeurDe(l) / 2 - LARGEUR / 2) < 0.6, `page ${page} : « ${l.contenu} » n'est pas centrée`);
    assert.ok(Math.abs(lignes[lignes.length - 1].y - MARGE) < 0.01, `page ${page} : elles ne sont pas sur la ligne du numéro de page`);
    const haut = lignes[0].y + lignes[0].taille;
    const dessous = trace.textes.filter((t) => t.page === page && !lignes.includes(t) && !/^Page \d+ \/ \d+$/.test(t.contenu) && t.y - 2 < haut);
    assert.deepEqual(dessous.map((t) => t.contenu), [], `page ${page} : un texte descend sur ses coordonnées`);
    for (const p of (trace.parties ?? []).filter((x) => x.page === page)) assert.ok(p.y > haut, `page ${page} : le cadre « ${p.partie} » descend sur ses coordonnées`);
    return haut;
  };

  await essai("ses coordonnées au bas de la page, centrées, son nom en tête, sous le pied", async () => {
    const trace = await devis({});
    // Un devis court tient sur sa page ; la suivante est son formulaire de rétractation.
    assert.equal(trace.pied?.page, 1, "le devis court ne tient plus sur une page");
    const haut = auBasDeLaPage(trace, 1);
    assert.ok(trace.pied.bas > haut, "le pied descend sur ses coordonnées");
    assert.deepEqual(basDePage(trace, 2).map((t) => t.contenu), [], "son formulaire de rétractation porte ses coordonnées");
  });

  await essai("ses coordonnées sur chaque page d'un long devis, le numéro à droite, et pas sur ses conditions", async () => {
    const lignes = Array.from({ length: 30 }, (_, i) => ({
      id: `l${i}`,
      libelle: `Poste ${i + 1}\nLa description de ce poste, assez longue pour prendre trois lignes dans la colonne de la désignation, et pousser le devis sur plusieurs pages.`,
      quantite: "1",
      unite: "u",
      prixUnitaire: "10.00",
      montant: "10.00",
    }));
    const trace = await devis({ lignes, totalHt: "300.00", totalTva: "60.00", totalTtc: "360.00", conditionsReglees: { acomptePourcent: "30" } });
    const pagesDuDevis = [...new Set(trace.textes.filter((t) => /^Poste \d+$/.test(t.contenu)).map((t) => t.page)), trace.pied!.page].filter((p, i, a) => a.indexOf(p) === i);
    assert.ok(pagesDuDevis.length >= 3, `seulement ${pagesDuDevis.length} page(s) de devis : rien à éprouver`);
    assert.ok(trace.pages > Math.max(...pagesDuDevis), "ses conditions ne sont pas en annexe : rien à éprouver");
    for (const page of pagesDuDevis) auBasDeLaPage(trace, page);
    for (let page = Math.max(...pagesDuDevis) + 1; page <= trace.pages; page++) {
      assert.deepEqual(basDePage(trace, page).map((t) => t.contenu), [], `page ${page} : ses conditions portent ses coordonnées`);
    }
    for (let page = 1; page <= trace.pages; page++) {
      const numero = trace.textes.find((t) => t.page === page && t.contenu === `Page ${page} / ${trace.pages}`);
      assert.ok(numero && Math.abs(numero.x + largeurDe(numero) - DROITE) < 0.6, `page ${page} : le numéro n'est pas à droite`);
      for (const l of basDePage(trace, page)) assert.ok(l.x + largeurDe(l) < numero.x - 4, `page ${page} : ses coordonnées touchent le numéro`);
    }
  });

  await essai("des coordonnées longues passent sur deux lignes, et le contenu s'arrête au-dessus sur chaque page", async () => {
    // La première ligne grandit d'une ligne de description, et le devis d'une
    // ligne, à chaque tour : le bas de chaque page glisse, et une rangée puis
    // le pied finissent par tomber au ras du bas.
    for (const [n, k, client] of [12, 16, 20, 24, 28, 32, 36, 40].flatMap((n) =>
      [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => [BASE.clientAdresse, "3 allée, 44300 Nantes"].map((c) => [n, k, c] as const))
    )) {
      const lignes = Array.from({ length: n }, (_, i) => ({
        id: `l${i}`,
        libelle: `Poste ${i + 1}` + (i === 0 ? "\nUne ligne de description.".repeat(k) : ""),
        quantite: "1",
        unite: "u",
        prixUnitaire: "10.00",
        montant: "10.00",
      }));
      const trace = await devis({
        lignes,
        clientAdresse: client,
        totalHt: `${n * 10}.00`,
        totalTva: `${n * 2}.00`,
        totalTtc: `${n * 12}.00`,
        entrepriseEmail: "contact@atelier-demo-des-jardins-de-l-erdre.fr",
        entrepriseNumeroTva: "FR12123456789",
        entrepriseAdresse: "10 rue des Artisans, zone artisanale du Bois de la Chaise, 44000 Nantes",
      });
      const pagesDuDevis = [...new Set([...trace.textes.filter((t) => /^Poste \d+$/.test(t.contenu)).map((t) => t.page), trace.pied!.page])];
      for (const page of pagesDuDevis) {
        assert.equal(basDePage(trace, page).length, 2, `${n} lignes, k=${k}, page ${page} : ses coordonnées longues ne passent pas sur deux lignes`);
        try {
          const haut = auBasDeLaPage(trace, page);
          if (page === trace.pied!.page) assert.ok(trace.pied!.bas > haut, `le pied descend sur ses coordonnées (bas ${trace.pied!.bas.toFixed(1)})`);
        } catch (e) {
          throw new Error(`${n} lignes, k=${k} : ${(e as Error).message}`);
        }
      }
    }
  });

  await essai("l'en-tête chargé d'une société rapetisse sous la place des textes posés, sans rien perdre", async () => {
    const societe = {
      entrepriseNom: "Les Jardins de la Vallée de l'Erdre et du Cens",
      entrepriseFormeJuridique: "SARL",
      entrepriseCapitalSocial: "150000.00",
      entrepriseVilleRcs: "Nantes",
      entrepriseAdresse: "12 boulevard des Professionnels de l'Horticulture, ZA de la Grande Lande, 44119 Treillières",
      entrepriseEmail: "contact.jardins-vallee-erdre@exemple-de-domaine.fr",
      entrepriseNumeroRm: "RM 44 123 456 789",
      entrepriseNumeroTva: "FR12123456789",
    };
    const lignes = Array.from({ length: 30 }, (_, i) => ({ id: `l${i}`, libelle: `Poste ${i + 1}`, quantite: "1", unite: "u", prixUnitaire: "10.00", montant: "10.00" }));
    const trace = await devis({ ...societe, lignes, totalHt: "300.00", totalTva: "60.00", totalTtc: "360.00" } as Partial<DevisPdfData>);
    const pagesDuDevis = [...new Set([...trace.textes.filter((t) => /^Poste \d+$/.test(t.contenu)).map((t) => t.page), trace.pied!.page])];
    for (const page of pagesDuDevis) {
      const bande = basDePage(trace, page);
      // À 6 points, il lui fallait trois lignes, qui montaient au-dessus de la place des textes posés.
      assert.ok(bande[0].taille < 6, `page ${page} : ${bande.length} ligne(s) à ${bande[0].taille} points, rien à éprouver`);
      const tout = serre(bande.map((l) => l.contenu).join(" "));
      for (const mot of ["LesJardinsdelaVallée", "ErdreetduCens", "capitalde150000", "RCSNantes", "ZAdelaGrandeLande", "RM44123456789", "FR12123456789"]) {
        assert.ok(tout.includes(serre(mot)), `page ${page} : « ${mot} » manque à ses coordonnées`);
      }
      const haut = bande[0].y + bande[0].taille;
      const dessous = trace.textes.filter((t) => t.page === page && !bande.includes(t) && !/^Page \d+ \/ \d+$/.test(t.contenu) && t.y - 2 < haut);
      assert.deepEqual(dessous.map((t) => t.contenu), [], `page ${page} : un texte descend sur ses coordonnées`);
      assert.ok(haut <= LIMITE_DES_TEXTES_POSES + 0.01, `page ${page} : elles montent à ${haut.toFixed(1)}`);
    }
  });

  await essai("une identité démesurée passe sur plus de trois lignes à 5 points : rien ne se perd, et le devis reste au-dessus", async () => {
    // Une adresse de près de 370 lettres : au delà de 545 caractères environ,
    // trois lignes à 5 points ne suffisent plus. La quatrième monte de quelques
    // points dans la place des textes posés (`TODO.md`), le corps jamais.
    const demesuree = {
      entrepriseNom: "Les Jardins de la Vallée de l'Erdre et du Cens",
      entrepriseFormeJuridique: "SARL",
      entrepriseCapitalSocial: "150000.00",
      entrepriseVilleRcs: "Nantes",
      entrepriseAdresse:
        "Bâtiment B, troisième étage, porte de gauche après l'ascenseur, 12 boulevard des Professionnels de l'Horticulture et du Paysage, ZA de la Grande Lande, lieu dit la Petite Métairie, chemin rural numéro quatre, au fond de l'impasse des Vergers, derrière la coopérative agricole et le hangar des Établissements Durand, 44119 Treillières, Loire Atlantique, France",
      entrepriseEmail: "contact.jardins-vallee-erdre@exemple-de-domaine.fr",
      entrepriseNumeroRm: "RM 44 123 456 789",
      entrepriseNumeroTva: "FR12123456789",
    };
    const lignes = Array.from({ length: 30 }, (_, i) => ({ id: `l${i}`, libelle: `Poste ${i + 1}`, quantite: "1", unite: "u", prixUnitaire: "10.00", montant: "10.00" }));
    const trace = await devis({ ...demesuree, lignes, totalHt: "300.00", totalTva: "60.00", totalTtc: "360.00" } as Partial<DevisPdfData>);
    const pagesDuDevis = [...new Set([...trace.textes.filter((t) => /^Poste \d+$/.test(t.contenu)).map((t) => t.page), trace.pied!.page])];
    for (const page of pagesDuDevis) {
      // Ses lignes jusqu'où elles montent, au delà de la place des textes posés.
      const bande = trace.textes.filter((t) => t.page === page && t.y < 70 && !/^Page \d+ \/ \d+$/.test(t.contenu)).sort((a, b) => b.y - a.y);
      assert.ok(bande.length > 3 && bande[0]!.taille === 5, `page ${page} : ${bande.length} ligne(s) à ${bande[0]?.taille} points, rien à éprouver`);
      const tout = serre(bande.map((l) => l.contenu).join(" "));
      for (const mot of ["LesJardinsdelaVallée", "capitalde150000", "RCSNantes", "cheminruralnuméroquatre", "LoireAtlantique,France", "RM44123456789", "FR12123456789"]) {
        assert.ok(tout.includes(serre(mot)), `page ${page} : « ${mot} » manque à ses coordonnées`);
      }
      const haut = bande[0]!.y + bande[0]!.taille;
      const dessous = trace.textes.filter((t) => t.page === page && !bande.includes(t) && !/^Page \d+ \/ \d+$/.test(t.contenu) && t.y - 2 < haut);
      assert.deepEqual(dessous.map((t) => t.contenu), [], `page ${page} : le devis descend sur ses coordonnées`);
    }
  });

  await essai("ses annexes gardent le plancher de toujours : ses coordonnées n'y sont pas, la place reste au texte", async () => {
    // Un seul long article qui passe sur une deuxième page : ses lignes vont de
    // 11 en 11, et la page pleine s'arrête à la dernière qui tient sur le plancher.
    const article = "Article. Les travaux sont exécutés selon les règles de l'art et les normes en vigueur au jour du devis, sous réserve d'accès au chantier.";
    const conditions = { acomptePourcent: "30", conditionsGenerales: Array.from({ length: 160 }, () => article).join(" ") };
    // Ses coordonnées sur deux lignes : sur la page du devis, elles relèvent le plancher de dix points.
    const longues = {
      conditionsReglees: conditions,
      entrepriseEmail: "contact@atelier-demo-des-jardins-de-l-erdre.fr",
      entrepriseNumeroTva: "FR12123456789",
      entrepriseAdresse: "10 rue des Artisans, zone artisanale du Bois de la Chaise, 44000 Nantes",
    };
    const enCases = await devis(longues);
    assert.equal(basDePage(enCases, 1).length, 2, "ses coordonnées tiennent sur une ligne : rien à éprouver");
    const cause = await devis(longues, null);
    // Leur première page, pleine dès qu'elles en prennent deux avant le formulaire de rétractation.
    const basDesPagesPleines = (t: TraceDocument) => {
      assert.ok(t.pages >= t.pied!.page + 3, `ses conditions tiennent sur une page (${t.pages} pages) : rien à éprouver`);
      return [Math.min(...t.textes.filter((x) => x.page === t.pied!.page + 1 && !/^Page \d+ \/ \d+$/.test(x.contenu)).map((x) => x.y))];
    };
    const pleines = basDesPagesPleines(enCases);
    assert.ok(pleines.every((y) => y - 11 >= PLANCHER_DE_TOUJOURS && y - 22 < PLANCHER_DE_TOUJOURS), `ses annexes s'arrêtent à ${pleines.map((y) => y.toFixed(1)).join(", ")}`);
    assert.deepEqual(pleines, basDesPagesPleines(cause), "ses annexes ne s'arrêtent pas où s'arrêtent celles de la forme Cause");
    assert.deepEqual(basDePage(enCases, enCases.pied!.page + 1).map((t) => t.contenu), [], "ses conditions portent ses coordonnées");
  });

  await essai("la forme Cause garde ses coordonnées en tête et son numéro de page au milieu", async () => {
    const lignes = Array.from({ length: 40 }, (_, i) => ({ id: `l${i}`, libelle: `Poste ${i + 1}`, quantite: "1", unite: "u", prixUnitaire: "10.00", montant: "10.00" }));
    const trace = await devis({ lignes, totalHt: "400.00", totalTva: "80.00", totalTtc: "480.00" }, null);
    assert.ok(trace.pages >= 2, "rien à éprouver sur une page");
    assert.ok(trace.textes.some((t) => t.contenu === "Atelier Démo" && t.taille === 22 && t.page === 1), "son nom n'est plus en tête");
    const numero = trace.textes.find((t) => t.contenu === `Page 1 / ${trace.pages}`)!;
    assert.ok(Math.abs(numero.x + largeurDe(numero) / 2 - LARGEUR / 2) < 0.6, "le numéro de la forme Cause n'est plus au milieu");
    for (let page = 1; page <= trace.pages; page++) assert.deepEqual(basDePage(trace, page).map((t) => t.contenu), [], `page ${page} : la forme Cause porte un bas de page`);
  });

  await essai("sa forme lue : ses intitulés à lui, la référence dans sa colonne, ses cases en haut", async () => {
    const trace = await devis({}, FORME_LUE);
    assert.deepEqual(titres(trace, "lignes"), ["Réf", "Désignation", "Qté", "Px unitaire", "Montant H"]);
    dansSaColonne(trace, "lignes", "reference", "HAI40");
    dansSaColonne(trace, "lignes", "montant", "300,00 €", "droite");
    dansSaColonne(trace, "totaux", "ttc", "456,00 €");
    assert.ok(titres(trace, "totaux").includes("NET A PAYER"), "son intitulé « NET A PAYER » est perdu");
    assert.ok(!trace.textes.some((t) => t.contenu === "Unité"), "une colonne qu'il n'a pas s'est ajoutée");
    // L'exemple que « Votre tableau » montre sous chaque intitulé : la première rangée, telle qu'imprimée.
    // Les montants portent une espace insécable avant « € » : comparés en espaces simples.
    const exemples = (partie: Partie) => Object.fromEntries(parties(trace, partie)[0].colonnes.map((c) => [c.donnee ?? "vide", c.exemple.replace(/\s/g, " ")]));
    assert.deepEqual(exemples("lignes"), { reference: "HAI40", designation: "Taille de haie", quantite: "12", pu: "25,00 €", montant: "300,00 €" });
    assert.equal(exemples("cases").numero, "2026-0042");
    assert.equal(exemples("cases").date, "27/12/2026");
    assert.equal(exemples("totaux").ttc, "456,00 €");
  });

  await essai("franchise : ni TVA ni TTC nulle part, « Total à payer », la mention de la franchise", async () => {
    const trace = await devis({ regimeTva: "franchise", tauxTva: "0.00", totalTva: "0.00", totalTtc: "380.00" });
    assert.equal(parties(trace, "tva").length, 0, "la case TVA s'imprime en franchise");
    assert.deepEqual(titres(trace, "lignes"), ["Désignation", "Qté", "Unité", "P.U. HT", "Total HT"]);
    assert.deepEqual(titres(trace, "totaux"), ["Total HT", LIBELLE_TOTAL_A_PAYER]);
    dansSaColonne(trace, "totaux", "ttc", "380,00 €");
    assert.ok(trace.textes.some((t) => /TVA non applicable/.test(t.contenu)), "la mention de la franchise manque");
  });

  await essai("autoliquidation : ni case TVA ni total de TVA, la mention de l'autoliquidation", async () => {
    const trace = await devis({ autoliquidation: true, totalTva: "0.00", totalTtc: "380.00" });
    assert.equal(parties(trace, "tva").length, 0, "la case TVA s'imprime en autoliquidation");
    assert.ok(!titres(trace, "totaux").includes("TVA"), "la TVA reste aux totaux");
    assert.ok(titres(trace, "totaux").includes(LIBELLE_TOTAL_A_PAYER), "le total n'est pas « à payer »");
    assert.ok(serre(trace.textes.map((t) => t.contenu).join(" ")).includes(serre(MENTION_AUTOLIQUIDATION)), "la mention de l'autoliquidation manque");
  });

  await essai("remise de 10 % : sa colonne avant le total de chaque ligne, sa case avant le total HT", async () => {
    const trace = await devis({
      reductionPourcent: "10.00",
      reductionMontant: "38.00",
      totalHt: "342.00",
      totalTva: "68.40",
      totalTtc: "410.40",
    });
    const lignes = titres(trace, "lignes");
    assert.equal(lignes.indexOf("Rem. %") + 1, lignes.indexOf("Total HT"), `la remise n'est pas avant le total : ${lignes.join(", ")}`);
    const totaux = titres(trace, "totaux");
    assert.equal(totaux.indexOf("Remise") + 1, totaux.indexOf("Total HT"), `la case remise n'est pas avant le total HT : ${totaux.join(", ")}`);
    dansSaColonne(trace, "totaux", "remise", "- 38,00 €");
    dansSaColonne(trace, "totaux", "ht", "342,00 €");
    dansSaColonne(trace, "lignes", "montant", "270,00 €", "droite");
    const remises = trace.textes.filter((t) => t.contenu === "10");
    assert.equal(remises.length, 2, "chaque ligne ne porte pas sa remise");
    dansSaColonne(trace, "lignes", "remise", "10", "centre");
  });

  await essai("main d'œuvre : sa case, avant la TVA", async () => {
    const trace = await devis({ mainDoeuvreHt: "300.00" });
    const totaux = titres(trace, "totaux");
    assert.equal(totaux.indexOf("Dont main d’œuvre") + 1, totaux.indexOf("TVA"), `la main d'œuvre n'est pas avant la TVA : ${totaux.join(", ")}`);
    dansSaColonne(trace, "totaux", "mo", "300,00 €");
  });

  await essai("acomptes : la case « Acompte » porte leur somme, l'échéancier s'écrit sous la bande", async () => {
    const ajoutee = ajouterUneColonne(FORME_DE_L_APPLI, "totaux", "devis");
    assert.ok("forme" in ajoutee);
    const n = ajoutee.forme.totaux.colonnes.length - 1;
    const montree = montrerLaDonnee(ajoutee.forme, "totaux", n, "acompte", situationOrdinaire("assujettie", "devis"));
    assert.ok("forme" in montree);
    const trace = await devis(
      { acomptes: [{ rang: 1, tauxCumule: "30", moment: "à la signature" }, { rang: 2, tauxCumule: "60", moment: "au démarrage" }] },
      montree.forme
    );
    dansSaColonne(trace, "totaux", "acompte", "273,60 €");
    const totaux = unePartie(trace, "totaux");
    const echeancier = trace.textes.filter((t) => /^Acompte/.test(t.contenu) && t.y < totaux.y);
    assert.equal(echeancier.length, 2, "l'échéancier n'est pas sous la bande des totaux");
  });

  await essai("case TVA retirée : elle ne s'imprime pas, les totaux gardent leur TVA", async () => {
    const trace = await devis({}, basculerLaTva(FORME_DE_L_APPLI));
    assert.equal(parties(trace, "tva").length, 0);
    dansSaColonne(trace, "totaux", "tva", "76,00 €");
  });

  await essai("une ligne à chiffrer : « à chiffrer » au total, ni prix ni TTC inventés", async () => {
    const trace = await devis({
      lignes: [
        ...BASE.lignes,
        { id: "l3", libelle: "Abattage du pin", quantite: "1", unite: "u", prixUnitaire: "0.00", montant: "0.00", aChiffrer: true },
      ],
    });
    dansSaColonne(trace, "lignes", "montant", "à chiffrer", "droite");
    const ligne = trace.textes.find((t) => t.contenu === "Abattage du pin")!;
    const memeRangee = trace.textes.filter((t) => t.page === ligne.page && Math.abs(t.y - ligne.y) < 1).map((t) => t.contenu);
    assert.ok(!memeRangee.some((c) => /0,00/.test(c)), `un prix s'est inventé : ${memeRangee.join(" | ")}`);
  });

  await essai("une référence longue passe à la ligne dans sa colonne, et la rangée grandit pour elle", async () => {
    const trace = await devis(
      {
        lignes: [
          { id: "l1", libelle: "Gazon", quantite: "1", unite: "u", prixUnitaire: "50.00", montant: "50.00", reference: "TER 50 ROULEAU PRO XL" },
          { id: "l2", libelle: "Arrosage", quantite: "1", unite: "u", prixUnitaire: "50.00", montant: "50.00" },
        ],
        totalHt: "100.00",
        totalTva: "20.00",
        totalTtc: "120.00",
      },
      FORME_LUE
    );
    const lignes = unePartie(trace, "lignes");
    const colonne = lignes.colonnes.find((c) => c.donnee === "reference")!;
    const morceaux = trace.textes.filter((t) => t.page === lignes.page && t.y > lignes.y && t.y < lignes.y + lignes.hauteur && t.x >= colonne.x && t.x < colonne.x + colonne.largeur && !t.gras);
    assert.ok(morceaux.length >= 2, `la référence ne passe pas à la ligne : ${morceaux.map((t) => t.contenu).join(" | ")}`);
    assert.equal(serre(morceaux.map((t) => t.contenu).join("")), "TER50ROULEAUPROXL", "la référence a perdu des lettres");
    const suivante = trace.textes.find((t) => t.contenu === "Arrosage")!;
    assert.ok(suivante.y < Math.min(...morceaux.map((t) => t.y)) - 5, "la ligne suivante monte sur la référence");
  });

  await essai("un devis de plusieurs pages : un cadre par page, ses intitulés en tête de chaque page", async () => {
    const lignes = Array.from({ length: 30 }, (_, i) => ({
      id: `l${i}`,
      libelle: `Poste ${i + 1}\nLa description de ce poste, assez longue pour prendre trois lignes dans la colonne de la désignation, et pousser le devis sur plusieurs pages.`,
      quantite: "1",
      unite: "u",
      prixUnitaire: "10.00",
      montant: "10.00",
    }));
    const trace = await devis({ lignes, totalHt: "300.00", totalTva: "60.00", totalTtc: "360.00" });
    assert.ok(trace.pages >= 3, `seulement ${trace.pages} page(s) : rien à éprouver`);
    const cadres = parties(trace, "lignes");
    const pagesAvecLignes = [...new Set(trace.textes.filter((t) => /^Poste \d+$/.test(t.contenu)).map((t) => t.page))];
    assert.deepEqual(cadres.map((c) => c.page), pagesAvecLignes, "une page de lignes n'a pas son cadre");
    for (const page of pagesAvecLignes) {
      assert.ok(trace.textes.some((t) => t.page === page && t.contenu === "Désignation" && t.gras), `page ${page} : les intitulés manquent`);
    }
    for (const c of cadres) assert.ok(c.y > MARGE + 14 - 1, `page ${c.page} : le cadre descend sous le plancher (${c.y.toFixed(1)})`);
    for (let i = 0; i < 30; i++) dansSaColonne(trace, "lignes", "designation", `Poste ${i + 1}`);
    // Chaque page porte l'exemple de la première ligne du devis, pas de la sienne.
    for (const c of cadres) assert.equal(c.colonnes.find((x) => x.donnee === "designation")?.exemple, lignes[0].libelle);
  });

  await essai("le lieu des travaux s'écrit sous le client, seulement quand il est ailleurs", async () => {
    const ailleurs = await devis({ adresseChantier: "8 chemin des Vignes, 44120 Vertou" });
    const lieu = ailleurs.textes.find((t) => serre(t.contenu).includes("8chemindesVignes"));
    assert.ok(lieu && Math.abs(lieu.x - (DROITE - 200)) < 0.01, "le lieu des travaux n'est pas sous le client");
    const memeAdresse = await devis({ adresseChantier: BASE.clientAdresse });
    assert.ok(!memeAdresse.textes.some((t) => /LIEU/.test(t.contenu)), "un lieu des travaux identique se répète");
  });

  await essai("son titre s'écrit sous « DEVIS », ou dans sa case quand il la montre, jamais deux fois", async () => {
    const sousDevis = await devis({ titre: "Jardin de derrière" });
    assert.equal(sousDevis.textes.filter((t) => t.contenu === "Jardin de derrière").length, 1);
    const ajoutee = ajouterUneColonne(FORME_DE_L_APPLI, "cases", "devis");
    assert.ok("forme" in ajoutee);
    const n = ajoutee.forme.cases.colonnes.length - 1;
    const montree = montrerLaDonnee(ajoutee.forme, "cases", n, "titre", situationOrdinaire("assujettie", "devis"));
    assert.ok("forme" in montree);
    const dansLaCase = await devis({ titre: "Jardin de derrière" }, montree.forme);
    assert.equal(dansLaCase.textes.filter((t) => serre(t.contenu).includes("Jardin")).length >= 1, true);
    const ecrits = dansLaCase.textes.filter((t) => serre(t.contenu).includes("Jardin"));
    for (const t of ecrits) assert.ok(t.taille !== 10.5, "le titre s'écrit encore sous « DEVIS »");
  });

  // Le devis signé depuis son lien se recompose par ce chemin (`composerLeDevisSigne`).
  await essai("signé en ligne, le devis en cases porte la signature dans son encadré, sous les totaux", async () => {
    const { trace } = await composerDevisPdf(BASE, { forme: FORME_DE_L_APPLI, signature: { png: SIGNATURE_ESSAI_OCTETS, nom: "Mme Lefèvre", jour: "2026-11-18" } });
    verifierQueRienNeDeborde(trace);
    assert.equal(trace.signatures.length, 1, `${trace.signatures.length} signature(s) posée(s) au lieu d'une`);
    const [s] = trace.signatures;
    const [c] = trace.cadres;
    assert.ok(c && s.page === c.page, "la signature n'est pas sur la page de son encadré");
    assert.ok(s.x >= c.x && s.y >= c.y && s.x + s.largeur <= c.x + c.largeur && s.y + s.hauteur <= c.y + c.hauteur, "la signature déborde de l'encadré");
    const totaux = unePartie(trace, "totaux");
    assert.ok(c.page > totaux.page || c.y + c.hauteur <= totaux.y, "l'encadré monte sur les totaux");
    assert.ok(serre(trace.textes.map((t) => t.contenu).join(" ")).includes(serre("Signé en ligne par Mme Lefèvre, le 18/11/2026.")));
  });

  await essai("la feuille de chantier ne prend pas la forme : la même qu'en forme Cause", async () => {
    const enCases = await devis({}, FORME_DE_L_APPLI, true);
    const cause = await devis({}, null, true);
    assert.deepEqual(enCases, cause);
  });

  await essai("le contrôle commun sait échouer : un texte posé de travers dans un cadre est vu", async () => {
    const trace = await devis({});
    const lignes = unePartie(trace, "lignes");
    const colonne = lignes.colonnes.find((c) => c.donnee === "quantite")!;
    const faux: TexteTrace = { ...trace.textes[0], contenu: "1 234 567,89 €", x: colonne.x + 2, y: lignes.y + 10, page: lignes.page, taille: 9, gras: false };
    assert.throws(() => verifierQueRienNeDeborde({ ...trace, textes: [...trace.textes, faux] }), /sort de sa colonne/);
  });

  console.log(echecs === 0 ? "\nTout est vert." : `\n${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main();
