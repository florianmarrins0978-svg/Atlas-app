import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp, { type JpegOptions, type PngOptions, type Sharp } from "sharp";
import { PDFDocument } from "pdf-lib";
import { composerDevisPdf, type DevisPdfData } from "../src/server/pdf/devis-pdf";
import { composerFacturePdf, type FacturePdfData } from "../src/server/pdf/facture-pdf";
import { tailleDuLogo, type LogoDocument, type TraceDocument } from "../src/server/pdf/document-commun";
import {
  fondDuJour,
  GENRES_DE_PAGE,
  placeDuJour,
  type GenreDePage,
  type PagesDuFond,
  type PlaceDuFond,
  type PlacesDuPapier,
} from "../src/lib/places-du-papier";
import { TEXTE_ORIGINE_CONDITIONS_GENERALES, TITRE_CONDITIONS_GENERALES } from "../src/lib/conditions-generales";
import { TITRE_FORMULAIRE } from "../src/lib/retractation";
import { retirerMetadonnees } from "../src/lib/exif";
import { logoCouche } from "../src/lib/allure-documents";

/**
 * LE FOND, SUR QUELLES PAGES — sa planche du 16 décembre 2026
 * (`appli/soignee/fond-sur-quelles-pages.html`), et sa demande du même jour :
 * *« fais une batterie de tests avec plusieurs types de logo, corrige chaque
 * étape »*.
 *
 * Trois interrupteurs : le devis et la facture, les conditions générales, le
 * formulaire de rétractation. `test-places-du-papier.ts` tient la règle ;
 * celle-ci tient le PAPIER, lu dans le PDF lui-même (une trace peut dire
 * « posé » d'une image que la page ne dessine pas) :
 *
 *  - chaque genre de page porte le fond si et seulement si son interrupteur
 *    est allumé, y compris la seconde page d'une annexe longue, que `place`
 *    ouvre sans rien savoir de l'annexe ;
 *  - un fond retiré de toutes les pages d'UN document le laisse tel que sans
 *    fond, octet pour octet ;
 *  - et cela vaut pour les images qu'un artisan choisit vraiment : PNG
 *    transparent, gris, à palette, 16 bits, entrelacé ; JPEG photo,
 *    progressif, gris, CMJN ; très large, debout, minuscule. Chacune passe
 *    d'abord par le nettoyage du serveur (`retirerMetadonnees`), comme celle
 *    qui est rangée.
 */

// ── Le devis à trois genres de page ──────────────────────────────────────

/** Ses conditions trois fois : l'annexe tient sur plusieurs pages, et la seconde s'ouvre par `place`. */
const CONDITIONS_LONGUES = [TEXTE_ORIGINE_CONDITIONS_GENERALES, TEXTE_ORIGINE_CONDITIONS_GENERALES, TEXTE_ORIGINE_CONDITIONS_GENERALES].join("\n\n");

const DEVIS: DevisPdfData = {
  numeroCommercial: "2026-0041",
  numeroVersion: 1,
  statut: "envoye",
  dateEmission: "2026-11-05",
  entrepriseNom: "Jardins Démo",
  entrepriseAdresse: "4 rue des Tilleuls, Angers",
  entrepriseSiret: "123 456 789 00012",
  entrepriseEmail: "contact@jardins-demo.fr",
  clientNom: "Lambert",
  clientCivilite: "mr",
  devise: "EUR",
  tauxTva: "20.00",
  totalHt: "420.00",
  totalTva: "84.00",
  totalTtc: "504.00",
  lignes: [
    { libelle: "Tonte et ramassage", quantite: "1", prixUnitaire: "180.00", montant: "180.00" },
    { libelle: "Taille des haies", quantite: "40", prixUnitaire: "6.00", montant: "240.00" },
  ],
  conditionsReglees: { conditionsGenerales: CONDITIONS_LONGUES },
};

const FACTURE: FacturePdfData = {
  numeroCommercial: "F2026-000041",
  dateEmission: "2026-11-05",
  entrepriseNom: "Jardins Démo",
  entrepriseSiret: "123 456 789 00012",
  clientNom: "Lambert",
  clientCivilite: "mr",
  devise: "EUR",
  tauxTva: "20.00",
  totalHt: "240.00",
  totalTva: "48.00",
  totalTtc: "288.00",
  lignes: Array.from({ length: 70 }, (_, i) => ({ libelle: `Taille ${i + 1}`, quantite: "1", prixUnitaire: "6.00", montant: "6.00" })),
};

// ── Les images qu'un artisan choisit ─────────────────────────────────────

/** Un dessin à deux couleurs : une image unie se compresserait en rien, et cacherait un défaut de lecture. */
async function dessin(largeur: number, hauteur: number, canaux: 3 | 4 = 3): Promise<Sharp> {
  const pixels = Buffer.alloc(largeur * hauteur * canaux);
  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      const i = (y * largeur + x) * canaux;
      const rouge = x < largeur / 2;
      pixels[i] = rouge ? 200 : 30;
      pixels[i + 1] = 30;
      pixels[i + 2] = rouge ? 30 : 160;
      if (canaux === 4) pixels[i + 3] = (x + y) % 3 === 0 ? 0 : 255;
    }
  }
  return sharp(pixels, { raw: { width: largeur, height: hauteur, channels: canaux } });
}

type Image = { nom: string; logo: LogoDocument };

/** L'image telle que le serveur la range : nettoyée de ses métadonnées. */
function rangee(nom: string, octets: Buffer, mime: "image/png" | "image/jpeg"): Image {
  const nettoyage = retirerMetadonnees(new Uint8Array(octets), mime);
  assert.ok(nettoyage.nettoye, `${nom} : le serveur refuserait cette image`);
  return { nom, logo: { octets: nettoyage.octets, mime } };
}

async function lesImages(): Promise<Image[]> {
  const png = async (nom: string, s: Promise<Sharp> | Sharp, options: PngOptions = {}) =>
    rangee(nom, await (await s).png(options).toBuffer(), "image/png");
  const jpeg = async (nom: string, s: Promise<Sharp> | Sharp, options: JpegOptions = {}) =>
    rangee(nom, await (await s).jpeg(options).toBuffer(), "image/jpeg");
  return [
    await png("PNG en couleurs", dessin(400, 100)),
    await png("PNG transparent", dessin(400, 100, 4)),
    await png("PNG gris", (await dessin(400, 100)).toColourspace("b-w")),
    await png("PNG gris transparent", (await dessin(400, 100, 4)).toColourspace("b-w")),
    await png("PNG à palette", dessin(400, 100), { palette: true }),
    await png("PNG 16 bits", (await dessin(400, 100)).toColourspace("rgb16")),
    await png("PNG entrelacé", dessin(400, 100), { progressive: true }),
    rangee("JPEG photo", readFileSync(`${process.cwd()}/scripts/fixtures/test-photo.jpg`), "image/jpeg"),
    await jpeg("JPEG progressif", dessin(400, 100), { progressive: true }),
    await jpeg("JPEG gris", (await dessin(400, 100)).toColourspace("b-w")),
    await jpeg("JPEG CMJN", (await dessin(400, 100)).toColourspace("cmyk")),
    await png("très large", dessin(2000, 100)),
    await png("debout", dessin(100, 1500)),
    await png("minuscule", dessin(8, 8)),
  ];
}

// ── Lire le papier ───────────────────────────────────────────────────────

/** Les pages de chaque genre, d'après les titres que la trace a écrits. */
function pagesParGenre(trace: TraceDocument): Record<GenreDePage, number[]> {
  const debut = (titre: string) => trace.textes.find((t) => t.contenu === titre)?.page ?? null;
  const conditions = debut(TITRE_CONDITIONS_GENERALES);
  const formulaire = debut(TITRE_FORMULAIRE);
  const toutes = Array.from({ length: trace.pages }, (_, i) => i + 1);
  const finDocument = conditions ?? formulaire ?? trace.pages + 1;
  return {
    document: toutes.filter((p) => p < finDocument),
    conditions: conditions === null ? [] : toutes.filter((p) => p >= conditions && (formulaire === null || p < formulaire)),
    retractation: formulaire === null ? [] : toutes.filter((p) => p >= formulaire),
  };
}

/**
 * Les images que chaque page dessine VRAIMENT, lues par pdf.js : le devis sort
 * chiffré contre la retouche (`proteger-pdf.ts`), et c'est ce lecteur-là, qui
 * le déchiffre comme un visionneur, qui dit ce que le client verra. Une image
 * que pdf.js ne sait pas décoder ne se compte pas.
 */
async function imagesParPage(pdf: Uint8Array): Promise<number[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // Seules les erreurs : on compte des images, et les polices standard du
  // devis (Helvetica, Times) n'ont pas leurs fichiers dans Node, ce que pdf.js
  // signalerait à chaque page sans que cela touche une image.
  const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), useSystemFonts: false, verbosity: pdfjs.VerbosityLevel.ERRORS }).promise;
  const dessins = [pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintImageMaskXObject];
  const comptes: number[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const ops = await (await doc.getPage(n)).getOperatorList();
    comptes.push(ops.fnArray.filter((f) => dessins.includes(f)).length);
  }
  await doc.destroy();
  return comptes;
}

async function objetsDuPdf(pdf: Uint8Array): Promise<number> {
  return (await PDFDocument.load(pdf, { ignoreEncryption: true })).context.enumerateIndirectObjects().length;
}

const sur = (pages: Partial<PagesDuFond>): PagesDuFond => ({ document: true, conditions: true, retractation: true, ...pages });
const avecFond = (rapport: number, pages?: PagesDuFond): PlacesDuPapier => ({
  tete: placeDuJour(rapport * 100, 100),
  fond: { ...fondDuJour(rapport), ...(pages ? { pages } : {}) },
});

/** Les pages où le fond doit être, d'après ses interrupteurs ; absent, partout. */
function attendues(genres: Record<GenreDePage, number[]>, pages?: PagesDuFond): number[] {
  return GENRES_DE_PAGE.flatMap((g) => (pages?.[g] ?? true ? genres[g] : [])).sort((a, b) => a - b);
}

/**
 * Le fond est-il exactement là où il doit être, dans la trace ET dans le flux
 * de chaque page ? La première page porte en plus le logo d'en-tête.
 */
async function verifierLePapier(pdf: Uint8Array, trace: TraceDocument, pages: PagesDuFond | undefined, quoi: string) {
  const genres = pagesParGenre(trace);
  const voulues = attendues(genres, pages);
  assert.deepEqual(trace.imagesDeFond.map((f) => f.page), voulues, `${quoi} : le fond n'est pas sur les bonnes pages`);
  const dessinees = await imagesParPage(pdf);
  dessinees.forEach((n, i) => {
    const page = i + 1;
    const attendu = (voulues.includes(page) ? 1 : 0) + (page === 1 ? trace.logos.length : 0);
    assert.equal(n, attendu, `${quoi} : la page ${page} dessine ${n} image(s), ${attendu} attendue(s)`);
  });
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
  const images = await lesImages();
  const [couleurs] = images;
  const rapportDe = async (image: Image) => {
    const taille = await tailleDuLogo(image.logo);
    assert.ok(taille, `${image.nom} : la taille ne se lit pas`);
    return taille.largeur / taille.hauteur;
  };

  await cas("le devis d'essai a ses trois genres de page, et ses conditions en font plusieurs", async () => {
    const { trace } = await composerDevisPdf(DEVIS, { logo: couleurs.logo, places: avecFond(await rapportDe(couleurs)) });
    const genres = pagesParGenre(trace);
    assert.ok(genres.document.length >= 1, "pas de page de devis");
    assert.ok(genres.conditions.length >= 2, `les conditions tiennent sur ${genres.conditions.length} page : la seconde, ouverte par \`place\`, n'est pas éprouvée`);
    assert.ok(genres.retractation.length >= 1, "pas de formulaire de rétractation");
  });

  await cas("chacune des huit combinaisons de ses interrupteurs met le fond sur ses pages, et seulement là", async () => {
    for (const document of [true, false]) {
      for (const conditions of [true, false]) {
        for (const retractation of [true, false]) {
          const pages = { document, conditions, retractation };
          const { pdf, trace } = await composerDevisPdf(DEVIS, { logo: couleurs.logo, places: avecFond(await rapportDe(couleurs), pages) });
          await verifierLePapier(pdf, trace, pages, JSON.stringify(pages));
        }
      }
    }
  });

  await cas("sans choix de pages, le fond est sur toutes, comme avant le 16 décembre", async () => {
    const { pdf, trace } = await composerDevisPdf(DEVIS, { logo: couleurs.logo, places: avecFond(await rapportDe(couleurs)) });
    await verifierLePapier(pdf, trace, undefined, "sans choix");
    assert.equal(trace.imagesDeFond.length, trace.pages);
  });

  await cas("une facture dont il a retiré le fond sort comme sans fond, octet pour octet", async () => {
    const sansFond = await composerFacturePdf(FACTURE, { logo: couleurs.logo, places: { tete: placeDuJour(400, 100) }, archivable: true });
    const retire = await composerFacturePdf(FACTURE, {
      logo: couleurs.logo,
      imageDuFond: images[1].logo,
      places: { tete: placeDuJour(400, 100), fond: { ...fondDuJour(4, true), pages: sur({ document: false }) } },
      archivable: true,
    });
    assert.ok(retire.trace.pages >= 2, "la facture tient sur une page : le cas ne prouve rien");
    assert.equal(retire.trace.imagesDeFond.length, 0, "le fond est sur la facture");
    assert.equal(await objetsDuPdf(retire.pdf), await objetsDuPdf(sansFond.pdf), "une image est embarquée pour rien");
    assert.deepEqual(retire.trace, sansFond.trace);
  });

  await cas("sur la facture, l'interrupteur du devis et de la facture met le fond sur chacune de ses pages", async () => {
    const pages = sur({ conditions: false, retractation: false });
    const { pdf, trace } = await composerFacturePdf(FACTURE, { logo: couleurs.logo, places: avecFond(4, pages), archivable: true });
    await verifierLePapier(pdf, trace, pages, "facture");
    assert.equal(trace.imagesDeFond.length, trace.pages);
  });

  await cas("un devis sans conditions, le fond seulement sur les conditions : rien n'est embarqué", async () => {
    const sansConditions: DevisPdfData = { ...DEVIS, conditionsReglees: undefined, autoliquidation: true };
    const sansFond = await composerDevisPdf(sansConditions, { logo: couleurs.logo, places: { tete: placeDuJour(400, 100) } });
    const seulConditions = await composerDevisPdf(sansConditions, {
      logo: couleurs.logo,
      places: avecFond(4, { document: false, conditions: true, retractation: false }),
    });
    assert.equal(seulConditions.trace.imagesDeFond.length, 0);
    assert.equal(await objetsDuPdf(seulConditions.pdf), await objetsDuPdf(sansFond.pdf), "une image est embarquée pour rien");
  });

  await cas("la feuille de chantier ne porte le fond sur aucune page, quels que soient ses choix", async () => {
    const { trace } = await composerDevisPdf(DEVIS, { sansChiffrage: true, logo: couleurs.logo, places: avecFond(4, sur({})) });
    assert.equal(trace.imagesDeFond.length, 0);
  });

  /**
   * LA PHOTO COUCHÉE (16 décembre 2026, trouvée par cette batterie). Un
   * téléphone range les pixels de côté et écrit dans l'EXIF de la redresser ;
   * le navigateur le fait, le lecteur du PDF non : son logo était debout à
   * l'écran et couché sur le devis, en tête comme en fond. Le téléphone la
   * repeint donc debout avant de l'envoyer (`logoPret`), et le serveur refuse
   * d'en ranger une couchée (`logoCouche`).
   */
  await cas("une photo de téléphone couchée se reconnaît, et repeinte debout le papier la lit debout", async () => {
    const couchee = rangee("JPEG couché", await (await dessin(300, 400)).rotate(-90).jpeg().withMetadata({ orientation: 6 }).toBuffer(), "image/jpeg");
    assert.deepEqual(await tailleDuLogo(couchee.logo), { largeur: 400, hauteur: 300 }, "le lecteur du PDF la lit debout : ce cas ne prouve plus rien");
    assert.equal(logoCouche(couchee.logo.octets, "image/jpeg"), true, "une photo couchée passe pour droite");
    const repeinte = rangee("JPEG repeint", await sharp(Buffer.from(couchee.logo.octets)).rotate().jpeg().toBuffer(), "image/jpeg");
    assert.equal(logoCouche(repeinte.logo.octets, "image/jpeg"), false, "repeinte, elle passe encore pour couchée");
    assert.deepEqual(await tailleDuLogo(repeinte.logo), { largeur: 300, hauteur: 400 });
    for (const image of images) assert.equal(logoCouche(image.logo.octets, image.logo.mime), false, `${image.nom} passe pour couchée`);
  });

  for (const image of images) {
    await cas(`${image.nom} : en tête et en fond, sur les seules pages choisies, à son rapport`, async () => {
      const rapport = await rapportDe(image);
      const pages = { document: true, conditions: false, retractation: true };
      const { pdf, trace } = await composerDevisPdf(DEVIS, { logo: image.logo, places: avecFond(rapport, pages) });
      assert.equal(trace.logos.length, 1, "le logo d'en-tête n'est pas sur le papier");
      await verifierLePapier(pdf, trace, pages, image.nom);
      for (const f of trace.imagesDeFond) {
        assert.ok(Math.abs(f.largeur / f.hauteur - rapport) < 0.01, `le fond est déformé (${f.largeur} × ${f.hauteur}, rapport ${rapport})`);
      }
    });

    await cas(`${image.nom} : en image du fond, à côté de son logo`, async () => {
      const place: PlaceDuFond = { ...fondDuJour(await rapportDe(image), true), pages: sur({ conditions: false }) };
      const { pdf, trace } = await composerDevisPdf(DEVIS, {
        logo: couleurs.logo,
        imageDuFond: image.logo,
        places: { tete: placeDuJour(400, 100), fond: place },
      });
      await verifierLePapier(pdf, trace, place.pages, image.nom);
      assert.ok(trace.imagesDeFond.length > 0, "le fond n'est pas posé");
    });
  }

  console.log(echecs ? `\n${echecs} échec(s).` : "\nLe fond va sur les pages qu'il a choisies, quelle que soit l'image.");
  if (echecs) process.exit(1);
}

void main();
