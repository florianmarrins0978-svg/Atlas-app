import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { composerDevisPdf, type DevisPdfData } from "../src/server/pdf/devis-pdf";
import { composerFacturePdf, type FacturePdfData } from "../src/server/pdf/facture-pdf";
import { tailleDuLogo } from "../src/server/pdf/document-commun";
import { photoCoucheeDuPdf, photoEnPdf } from "../src/server/import/lire-piece";
import { photoDeTelephone as photo, pieceDAvant } from "./_piece-couchee";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { fondDuJour, placeDuJour } from "../src/lib/places-du-papier";
import { orientationDuJpeg } from "../src/lib/exif";
import { poseRangee, type Orientation } from "../src/lib/orientation-image";
import { composerDossierComptable } from "../src/server/pdf/dossier-comptable-pdf";
import { composerFicheSecuritePdf } from "../src/server/pdf/fiche-securite-pdf";
import { composerAttestationFiscale } from "../src/server/pdf/attestation-fiscale-pdf";
import { contenuVide } from "../src/lib/fiche-securite";
import { calculerLAttestation, contenuDeLAttestationFiscale } from "../src/lib/attestation-fiscale";

/**
 * UNE PHOTO DEBOUT SE POSE DEBOUT SUR LE PAPIER — 16 décembre 2026, sur son
 * « Ensuite code » aux points restés ouverts du lot du fond.
 *
 * Un téléphone range une photo prise debout couchée, avec une étiquette EXIF
 * qui dit de la tourner. Le navigateur la lit, pdf-lib non : l'écran la
 * montrait debout, le papier la posait de côté. Le logo, le fond, la photo
 * de l'attestation d'assurance, les tickets du dossier du comptable, les
 * photos des fiches de sécurité, une facture importée en photo : tous
 * passaient par pdf-lib sans l'étiquette.
 *
 * **L'oracle est la table de la norme EXIF**, écrite ici à part : pour chaque
 * orientation, où se trouvent la ligne 0 et la colonne 0 de l'image rangée.
 * Le calcul du PDF ne la lit pas ; s'il se trompait, les deux divergeraient.
 *
 * **Ce qui se lit dans le PDF lui-même** : la matrice que pdf.js trouve au
 * moment de peindre l'image. Une trace dirait « posé » sans rien dire du sens.
 */

type Bord = "haut" | "bas" | "gauche" | "droite";

/** La norme EXIF (CIPA DC-008), tag 0x0112 : où sont la ligne 0 et la colonne 0 de l'image rangée. */
const NORME: Record<number, { ligne0: Bord; colonne0: Bord }> = {
  1: { ligne0: "haut", colonne0: "gauche" },
  2: { ligne0: "haut", colonne0: "droite" },
  3: { ligne0: "bas", colonne0: "droite" },
  4: { ligne0: "bas", colonne0: "gauche" },
  5: { ligne0: "gauche", colonne0: "haut" },
  6: { ligne0: "droite", colonne0: "haut" },
  7: { ligne0: "droite", colonne0: "bas" },
  8: { ligne0: "gauche", colonne0: "bas" },
};

/**
 * Où la norme montre le point (s, t) de l'image rangée (s le long d'une
 * ligne, depuis la colonne 0 ; t le long d'une colonne, depuis la ligne 0),
 * en fraction de l'image vue : p de gauche à droite, q de haut en bas.
 */
function vu(orientation: number, s: number, t: number): { p: number; q: number } {
  const { ligne0, colonne0 } = NORME[orientation];
  if (ligne0 === "haut" || ligne0 === "bas") {
    return { p: colonne0 === "gauche" ? s : 1 - s, q: ligne0 === "haut" ? t : 1 - t };
  }
  return { p: ligne0 === "gauche" ? t : 1 - t, q: colonne0 === "haut" ? s : 1 - s };
}

type Matrice = [number, number, number, number, number, number];
const IDENTITE: Matrice = [1, 0, 0, 1, 0, 0];

/** A puis B appliqué d'abord : ce que `cm` fait de la matrice courante. */
function composer(a: Matrice, b: Matrice): Matrice {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}
const appliquer = (m: Matrice, u: number, v: number) => ({ x: m[0] * u + m[2] * v + m[4], y: m[1] * u + m[3] * v + m[5] });

/**
 * Les matrices de chaque image peinte, lues par pdf.js comme un visionneur :
 * sur une page, ou sur toutes (`page` absent).
 */
async function imagesPeintes(pdf: Uint8Array, page?: number): Promise<Matrice[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), useSystemFonts: false, verbosity: pdfjs.VerbosityLevel.ERRORS }).promise;
  const peintes: Matrice[] = [];
  const dessins = [pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintImageMaskXObject];
  for (const n of page ? [page] : Array.from({ length: doc.numPages }, (_, i) => i + 1)) {
    const ops = await (await doc.getPage(n)).getOperatorList();
    const pile: Matrice[] = [];
    let courante = IDENTITE;
    ops.fnArray.forEach((f, i) => {
      if (f === pdfjs.OPS.save) pile.push(courante);
      else if (f === pdfjs.OPS.restore) courante = pile.pop() ?? IDENTITE;
      else if (f === pdfjs.OPS.transform) courante = composer(courante, ops.argsArray[i] as Matrice);
      else if (dessins.includes(f)) peintes.push(courante);
    });
  }
  await doc.destroy();
  return peintes;
}

/** Debout ou non, la taille que l'œil voit : couchée de 5 à 8. */
const tailleVue = (orientation: number) => (orientation >= 5 ? { largeur: 200, hauteur: 300 } : { largeur: 300, hauteur: 200 });

/**
 * L'image peinte par `m` tombe-t-elle dans la boîte (x, y, l, h) dans le sens
 * que la norme dit ? On suit trois coins de l'image rangée : ils fixent tout.
 * `angle` tourne la boîte autour de son centre, en degrés, dans le sens du PDF.
 */
function verifierLeSens(m: Matrice, orientation: number, boite: { x: number; y: number; l: number; h: number; angle?: number }, quoi: string) {
  const a = ((boite.angle ?? 0) * Math.PI) / 180;
  const cx = boite.x + boite.l / 2;
  const cy = boite.y + boite.h / 2;
  for (const [s, t] of [[0, 0], [1, 0], [0, 1]]) {
    // L'image rangée, dans le carré que le PDF peint : sa ligne 0 en haut (v = 1).
    const peint = appliquer(m, s, 1 - t);
    const { p, q } = vu(orientation, s, t);
    const dx = boite.x + p * boite.l - cx;
    const dy = boite.y + (1 - q) * boite.h - cy;
    const attendu = { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) };
    assert.ok(
      Math.abs(peint.x - attendu.x) < 0.01 && Math.abs(peint.y - attendu.y) < 0.01,
      `${quoi}, orientation ${orientation} : le coin (${s}, ${t}) de la photo tombe en (${peint.x.toFixed(1)}, ${peint.y.toFixed(1)}), la norme le veut en (${attendu.x.toFixed(1)}, ${attendu.y.toFixed(1)})`
    );
  }
}

/**
 * Une photo posée droite, sans connaître sa boîte — revue du 20 décembre
 * 2026 : chaque PDF calcule la sienne, et celle qui partirait de la taille
 * RANGÉE l'écraserait. La boîte se relit donc sur le papier, autour de
 * l'image peinte : elle doit avoir la forme de la photo vue, et chaque coin
 * de la photo doit y tomber où la norme le veut.
 */
function verifierDebout(m: Matrice, orientation: number, quoi: string) {
  const coins = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => appliquer(m, u, v));
  const xs = coins.map((c) => c.x), ys = coins.map((c) => c.y);
  const boite = { x: Math.min(...xs), y: Math.min(...ys), l: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  const { largeur, hauteur } = tailleVue(orientation);
  assert.ok(
    Math.abs(boite.l / boite.h - largeur / hauteur) < 0.01,
    `${quoi}, orientation ${orientation} : posée en ${boite.l.toFixed(1)} × ${boite.h.toFixed(1)}, la photo vue a la forme ${largeur} × ${hauteur}`
  );
  verifierLeSens(m, orientation, boite, quoi);
}

const FACTURE: FacturePdfData = {
  numeroCommercial: "F2026-000052",
  dateEmission: "2026-12-16",
  entrepriseNom: "Jardins Démo",
  entrepriseSiret: "123 456 789 00012",
  clientNom: "Lambert",
  clientCivilite: "mr",
  devise: "EUR",
  tauxTva: "20.00",
  totalHt: "100.00",
  totalTva: "20.00",
  totalTtc: "120.00",
  lignes: [{ libelle: "Tonte", quantite: "1", prixUnitaire: "100.00", montant: "100.00" }],
};

const DEVIS: DevisPdfData = {
  numeroCommercial: "2026-0052",
  numeroVersion: 1,
  statut: "envoye",
  dateEmission: "2026-12-16",
  entrepriseNom: "Jardins Démo",
  entrepriseSiret: "123 456 789 00012",
  clientNom: "Lambert",
  clientCivilite: "mr",
  devise: "EUR",
  tauxTva: "20.00",
  totalHt: "100.00",
  totalTva: "20.00",
  totalTtc: "120.00",
  lignes: [{ libelle: "Tonte", quantite: "1", prixUnitaire: "100.00", montant: "100.00" }],
};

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
  console.log("=== Une photo debout se pose debout sur le papier ===\n");
  const ORIENTATIONS = [1, 2, 3, 4, 5, 6, 7, 8];

  await cas("sous tout angle, la pose rangée met chaque coin de la photo où la norme le veut", async () => {
    for (const o of ORIENTATIONS) {
      for (const angle of [0, 30, -90, 175]) {
        const vue = { x: 40, y: 120, largeur: 200, hauteur: 300, angle };
        const r = poseRangee(o as Orientation, vue);
        // Ce que `drawImage` fait de la pose : (x, y), tourné de son angle, étiré à sa largeur et sa hauteur.
        const a = (r.angle * Math.PI) / 180;
        const m: Matrice = [r.largeur * Math.cos(a), r.largeur * Math.sin(a), -r.hauteur * Math.sin(a), r.hauteur * Math.cos(a), r.x, r.y];
        for (const [s, t] of [[0, 0], [1, 0], [0, 1]]) {
          const peint = appliquer(m, s, 1 - t);
          const { p, q } = vu(o, s, t);
          const b = (angle * Math.PI) / 180;
          const dx = p * vue.largeur, dy = (1 - q) * vue.hauteur;
          const attendu = { x: vue.x + dx * Math.cos(b) - dy * Math.sin(b), y: vue.y + dx * Math.sin(b) + dy * Math.cos(b) };
          assert.ok(
            Math.abs(peint.x - attendu.x) < 1e-6 && Math.abs(peint.y - attendu.y) < 1e-6,
            `orientation ${o}, ${angle}° : le coin (${s}, ${t}) tombe en (${peint.x.toFixed(2)}, ${peint.y.toFixed(2)}), la norme le veut en (${attendu.x.toFixed(2)}, ${attendu.y.toFixed(2)})`
          );
        }
      }
    }
  });

  await cas("droite, la pose est rendue telle quelle : un papier sans étiquette ne change pas d'un octet", async () => {
    // Les valeurs, pas l'objet : c'est elles que `drawImage` écrit. Strict, pour
    // qu'un -0 né du calcul se voie (un cosinus négatif, à 180°).
    for (const angle of [0, -5, 90, 180, 270, 33.3]) {
      const vue = { x: 12.5, y: 700, largeur: 80, hauteur: 40, angle };
      assert.deepStrictEqual(poseRangee(1, vue), vue, `angle ${angle}`);
    }
  });

  await cas("chaque photo d'essai porte bien son étiquette, après le nettoyage du serveur", async () => {
    for (const o of ORIENTATIONS) assert.equal(orientationDuJpeg((await photo(o)).octets), o === 1 ? null : o, `orientation ${o}`);
  });

  await cas("sa taille est celle que l'œil voit : la place du logo se calcule dessus", async () => {
    for (const o of ORIENTATIONS) assert.deepEqual(await tailleDuLogo(await photo(o)), tailleVue(o), `orientation ${o}`);
  });

  await cas("en tête d'une facture, le logo est peint dans le sens de la norme", async () => {
    for (const o of ORIENTATIONS) {
      const { largeur, hauteur } = tailleVue(o);
      const { pdf, trace } = await composerFacturePdf(FACTURE, { logo: await photo(o), places: { tete: placeDuJour(largeur, hauteur) }, archivable: true });
      const [m] = await imagesPeintes(pdf, 1);
      assert.ok(m, "aucune image peinte");
      const [b] = trace.logos;
      verifierLeSens(m, o, { x: b.x, y: b.y, l: b.largeur, h: b.hauteur }, "le logo");
    }
  });

  await cas("en fond de page, même tourné par lui, le fond est peint dans le sens de la norme", async () => {
    for (const o of ORIENTATIONS) {
      const { largeur, hauteur } = tailleVue(o);
      const image = await photo(o);
      const { pdf, trace } = await composerDevisPdf(DEVIS, {
        logo: image,
        places: { tete: { ...placeDuJour(largeur, hauteur), visible: false }, fond: { ...fondDuJour(largeur / hauteur), a: 20 } },
      });
      const fond = trace.imagesDeFond.find((f) => f.page === 1);
      assert.ok(fond, "le fond n'est pas sur la première page");
      const peintes = await imagesPeintes(pdf, 1);
      assert.equal(peintes.length, 1, `la première page peint ${peintes.length} images, le fond seul attendu`);
      verifierLeSens(peintes[0], o, { x: fond.x, y: fond.y, l: fond.largeur, h: fond.hauteur, angle: -(fond.angle ?? 0) }, "le fond");
    }
  });

  await cas("une facture importée en photo devient une page debout", async () => {
    for (const o of ORIENTATIONS) {
      const { octets } = await photo(o);
      const pdf = await photoEnPdf(octets, "image/jpeg");
      const { largeur, hauteur } = tailleVue(o);
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), verbosity: pdfjs.VerbosityLevel.ERRORS }).promise;
      const [, , l, h] = (await doc.getPage(1)).view;
      await doc.destroy();
      assert.deepEqual({ l, h }, { l: largeur, h: hauteur }, `orientation ${o} : la page n'a pas la forme de la photo vue`);
      const [m] = await imagesPeintes(pdf, 1);
      verifierLeSens(m, o, { x: 0, y: 0, l: largeur, h: hauteur }, "la page importée");
    }
  });

  await cas("une pièce importée couchée par l'ancien dessin se reconnaît, se redresse, et garde sa photo octet pour octet", async () => {
    for (const o of ORIENTATIONS.slice(1)) {
      const { octets } = await photo(o);
      const jpeg = await photoCoucheeDuPdf(await pieceDAvant(octets));
      assert.ok(jpeg, `orientation ${o} : la pièce couchée n'est pas reconnue`);
      assert.ok(Buffer.from(jpeg).equals(Buffer.from(octets)), `orientation ${o} : la photo tirée du PDF n'est plus celle qui a été rangée`);
      const [m] = await imagesPeintes(await photoEnPdf(jpeg, "image/jpeg"), 1);
      verifierDebout(m, o, "la pièce redressée");
    }
    // Du 22 octobre au 17 décembre, les pièces sont sorties de pdf-lib 1.17.1,
    // que le dépôt n'installe plus : sa pièce, figée, prouve que ce dessin-là
    // se reconnaît aussi.
    const jpeg = await photoCoucheeDuPdf(readFileSync("scripts/fixtures/piece-couchee-pdf-lib-1.17.1.pdf"));
    assert.ok(jpeg, "une pièce rangée par pdf-lib 1.17.1 n'est pas reconnue");
    assert.equal(orientationDuJpeg(jpeg), 6, "la photo tirée de la pièce de pdf-lib 1.17.1 a perdu son étiquette");
    const [m] = await imagesPeintes(await photoEnPdf(jpeg, "image/jpeg"), 1);
    verifierDebout(m, 6, "la pièce de pdf-lib 1.17.1 redressée");
  });

  await cas("une pièce déjà debout, une photo sans tour, un PDF de texte ou de deux pages ne se reconnaissent jamais", async () => {
    for (const o of ORIENTATIONS) {
      const { octets } = await photo(o);
      assert.equal(await photoCoucheeDuPdf(await photoEnPdf(octets, "image/jpeg")), null, `orientation ${o} : une pièce rangée debout serait tournée une seconde fois`);
    }
    assert.equal(await photoCoucheeDuPdf(await pieceDAvant((await photo(1)).octets)), null, "une photo sans tour serait recomposée");
    const texte = await PDFDocument.create();
    texte.addPage([595, 842]).drawText("Facture", { x: 50, y: 780, size: 12, font: await texte.embedFont(StandardFonts.Helvetica) });
    assert.equal(await photoCoucheeDuPdf(await texte.save()), null, "un PDF de texte serait pris pour une photo");
    const deux = await PDFDocument.create();
    for (const o of [6, 8]) {
      const image = await deux.embedJpg((await photo(o)).octets);
      deux.addPage([image.width, image.height]).drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
    }
    assert.equal(await photoCoucheeDuPdf(await deux.save()), null, "un PDF de deux pages serait pris pour une photo");
  });

  await cas("la photo de l'attestation d'assurance se pose debout, entière, sur sa page", async () => {
    for (const o of ORIENTATIONS) {
      const { pdf, trace } = await composerDevisPdf(DEVIS, { attestation: await photo(o) });
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), verbosity: pdfjs.VerbosityLevel.ERRORS }).promise;
      const derniere = doc.numPages;
      const [, , L, H] = (await doc.getPage(derniere)).view;
      await doc.destroy();
      assert.equal(derniere, trace.pages + 1, "l'attestation n'a pas sa page à la suite du devis");
      const { largeur, hauteur } = tailleVue(o);
      const [m] = await imagesPeintes(pdf, derniere);
      verifierLeSens(m, o, { x: (L - largeur) / 2, y: (H - hauteur) / 2, l: largeur, h: hauteur }, "l'attestation");
    }
  });

  await cas("le ticket d'une ligne de banque, dans le dossier du comptable, est peint debout", async () => {
    for (const o of ORIENTATIONS) {
      const { octets } = await photo(o);
      const { pdf } = await composerDossierComptable({
        entreprise: { nom: "Jardins Démo", siret: null, adresse: null },
        banque: null,
        du: "2026-10-01",
        au: "2026-10-31",
        rangeLe: "2026-11-02",
        gardeJusquAu: "2036-10-31",
        lignes: [
          {
            ref: "A 001", ttc: 8115, ht: 6762, tva: 1353, tvaNonLue: false, cle: "carburant", compte: "6061", compteTva: "44566",
            tiers: null, pieceDate: null, achat: false, facture: null, justificatif: "ticket", pieceEnMots: "",
            jour: "2026-10-14", libelle: "CB TOTALENERGIES", sens: "sortie",
            piece: { genre: "ticket", fournisseur: "TotalEnergies", facture: false, date: "2026-10-13", totalTtc: "81.15", tva: "13.53", photo: { octets, nature: "image" }, photoNette: null, lignes: null },
            ticketPerdu: false, motif: null, ecart: { genre: "juste" },
          },
        ],
        ventes: { periode: [], avant: [] },
        facturesDAcompte: [],
        piecesDesAcomptes: new Map(),
        annulations: [],
        corrections: [],
        comptes: { ventes: "706", clients: "411", acomptesRecus: "4191", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaImmobilisations: "44562", tvaAutoliquidee: "4452", apport: "108" },
        exigibilite: "encaissements",
        regime: "encaissements",
        phraseDesTaux: null,
        franchise: false,
        enAttente: 0,
        encaisse: 0,
      });
      const peintes = await imagesPeintes(pdf);
      assert.ok(peintes.length > 0, "le ticket n'est peint nulle part");
      for (const m of peintes) verifierDebout(m, o, "le ticket");
    }
  });

  await cas("la photo jointe et le fond du croquis, dans la fiche de sécurité, sont peints debout", async () => {
    for (const o of ORIENTATIONS) {
      const { octets, mime } = await photo(o);
      for (const [quoi, croquis] of [
        ["la photo jointe", { fond: null, fondPhotoId: null, marques: [] }],
        ["le fond du croquis", { fond: "photo", fondPhotoId: "p1", marques: [] }],
      ] as const) {
        const pdf = await composerFicheSecuritePdf({
          chantierNom: "Pagnol", numeroDevis: null, adresse: null, jour: null, entrepriseNom: "Jardins Démo", clientNom: null,
          contenu: { ...contenuVide(), croquis: { ...croquis, marques: [] } },
          signataire: null, signeeLe: null, signaturePng: null,
          photos: [{ id: "p1", octets, mime }],
        });
        const peintes = await imagesPeintes(pdf);
        assert.equal(peintes.length, 1, `${quoi} : ${peintes.length} images peintes, une attendue`);
        verifierDebout(peintes[0], o, quoi);
      }
    }
  });

  await cas("le logo des services à la personne, sur l'attestation fiscale, est peint debout", async () => {
    const calcul = calculerLAttestation({
      annee: 2026,
      factures: [{ id: "1", numero: "F2026-000041", chantierId: "ch-1", dateEmission: "2026-03-12", totalHt: "840.00", totalTva: "168.00", totalTtc: "1008.00", avoirs: [], reglements: [{ date: "2026-03-20", montant: "1008.00", moyen: "virement" }] }],
      heures: [{ chantierId: "ch-1", jour: "2026-03-12", minutes: 150, numero: 1, nom: "Martin Julien" }],
      nomsActuels: new Map(),
    });
    const contenu = contenuDeLAttestationFiscale(
      { nom: "Jardins Démo", adresse: "4 rue des Tilleuls, 49000 Angers", numero: "SAP123456789", declareeLe: "2024-03-12", signataire: { nom: "Thomas Leroy", civilite: "mr" } },
      { nom: "Vasseur", civilite: "mme", adresse: "8 allée des Chênes, 49100 Angers" },
      calcul,
      "2027-01-12"
    );
    for (const o of ORIENTATIONS) {
      const { octets } = await composerAttestationFiscale(contenu, await photo(o));
      const peintes = await imagesPeintes(octets);
      assert.equal(peintes.length, 1, `${peintes.length} images peintes, le logo seul attendu`);
      verifierDebout(peintes[0], o, "le logo des services à la personne");
    }
  });

  console.log(echecs ? `\n${echecs} échec(s).` : "\n✅ Une photo debout se pose debout sur le papier.");
  if (echecs) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
