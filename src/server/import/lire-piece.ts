import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } from "pdf-lib";
import { getFournisseurLLM, getFournisseurVision } from "../ai/providers/llm/fabrique";
import { logger } from "../logger";
import { dessinerImage, embarquerImage } from "../pdf/image-du-pdf";
import {
  fusionnerLectures,
  lireChampsDuTexte,
  relireReponseIA,
  RIEN_LU,
  texteSuffit,
  type ChampsLus,
} from "../../lib/import-pieces";
import { orientationDuJpeg } from "../../lib/exif";
import { peinteSansSonTour, type MatricePdf } from "../../lib/orientation-image";

/**
 * LIRE UNE PIÈCE IMPORTÉE : le texte d'abord, l'IA ensuite.
 *
 * **Le texte, sans IA.** Un PDF sorti d'un logiciel porte son texte : on le lit
 * en 77 ms, gratuitement (`docs/importer-devis-factures.md`). Quand ce texte
 * dit déjà le genre, le numéro, le client et son adresse (`texteSuffit`),
 * aucun appel ne part.
 *
 * **L'IA sur le TEXTE quand il manque un champ** (la mise en page d'un autre
 * logiciel cache le nom du client sans civilité), et **sur l'IMAGE seulement
 * pour un scan** sans texte. C'est la clé de l'artisan qui paie : on n'envoie
 * l'image que quand rien d'autre ne marche.
 *
 * **L'appel au fournisseur n'est pas éprouvé ici** : ce poste n'a aucune clé.
 * La relecture de sa réponse l'est (`scripts/test-import-pieces.ts`).
 */

const SYSTEME = `Tu lis un devis ou une facture qu'un artisan a envoyé à son client.
Tu réponds UNIQUEMENT par un objet JSON, sans phrase avant ni après, sans balises de code :
{"genre": "devis"|"facture"|null, "numero": string|null, "date": "AAAA-MM-JJ"|null, "montant_ttc": string|null, "montant_ht": string|null, "client": string|null, "adresse": string|null, "telephone": string|null, "chantier": string|null, "objet": string|null}
Règles :
- client : le nom du client destinataire tel qu'il est écrit (« Mme Aubry », « SARL Les Jardins »), jamais celui de l'artisan qui émet le document.
- adresse : l'adresse du client destinataire, rue, code postal et ville (« 8 rue du Port, 44120 Vertou »), jamais celle de l'artisan, ni le lieu des travaux quand il est écrit à part.
- telephone : le téléphone du client, jamais celui de l'artisan.
- chantier : le lieu des travaux (ou d'intervention) quand il est écrit à part et diffère de l'adresse du client, sinon null.
- objet : le titre du document, ce qui suit « Objet : » (« Elagage », « Taille de haie »), en quelques mots, jamais la liste des lignes.
- montant_ttc : le total TTC à payer, avec la virgule ou le point tel quel.
- montant_ht : le total hors taxes, tel qu'il est imprimé. Si le document dit que la TVA ne s'applique pas (franchise, article 293 B du CGI ou L. 233-3 du CIBS), c'est le total à payer. Jamais calculé depuis le TTC.
- date : la date du document, pas l'échéance.
- Tu ne DEVINES jamais : une valeur illisible ou absente vaut null.`;

const CONSIGNE = "Lis ce document et rends l'objet JSON demandé.";

/** Au-delà, le texte n'apprend plus rien : l'en-tête et le total sont en haut et en bas. */
const TEXTE_MAX = 6000;

/**
 * **pdfjs, un document à la fois.** Quatre pièces lues ensemble dans le même
 * serveur se marchent dessus : « Invalid page request », deux pièces sur sept
 * au premier essai du 22 octobre 2026, lues sans rien trouver. Le texte prend
 * 80 ms ; c'est l'IA, plus lente, qui reste en parallèle.
 */
let filePdfjs: Promise<unknown> = Promise.resolve();
function unAUn<T>(travail: () => Promise<T>): Promise<T> {
  const suite = filePdfjs.then(travail, travail);
  filePdfjs = suite.catch(() => undefined);
  return suite;
}

export function extraireTexte(octets: Uint8Array): Promise<string> {
  return unAUn(() => extraireTexteSeul(octets));
}

async function extraireTexteSeul(octets: Uint8Array): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: octets.slice(), disableFontFace: true, isEvalSupported: false }).promise;
  try {
    let texte = "";
    // Trois pages suffisent : le client est en tête, le total en fin de première ou deuxième.
    for (let i = 1; i <= Math.min(doc.numPages, 3); i++) {
      const contenu = await (await doc.getPage(i)).getTextContent();
      texte += contenu.items.map((x) => ("str" in x ? x.str : "")).join(" ") + "\n";
    }
    return texte;
  } finally {
    await doc.destroy();
  }
}

/**
 * La réponse brute de l'IA, sur le texte ou sur l'image d'un scan. `null` :
 * elle n'a PAS répondu (panne, pas de vision). Distinct d'une réponse qui ne
 * dit rien : la lecture d'une pièce s'en passe, la recherche du HT, non
 * (`lireLeHt`).
 */
async function reponseDeLIA(texte: string, octets: Uint8Array): Promise<string | null> {
  if (texte.trim().length > 50) {
    const r = await getFournisseurLLM().genererTexte(SYSTEME, `${CONSIGNE}\n\n${texte.slice(0, TEXTE_MAX)}`);
    return r.succes ? r.texte : null;
  }
  const vision = getFournisseurVision();
  if (!vision.lireImages) return null;
  const r = await vision.lireImages(SYSTEME, CONSIGNE, [{ base64: Buffer.from(octets).toString("base64"), mimeType: "application/pdf" }], {
    maxTokens: 400,
  });
  return r.succes ? r.texte : null;
}

/**
 * Ce qu'on sait d'une pièce. Une panne de l'IA ne fait pas tomber la lecture :
 * elle se journalise, et la pièce passe en « à vérifier » avec ce que le texte
 * a dit.
 *
 * `artisan` : le nom de son entreprise dans Atlas. L'en-tête de ses pièces
 * l'imprime, souvent avec sa forme juridique, et ce n'est jamais le client.
 */
export async function lirePiece(octets: Uint8Array, artisan: string | null = null): Promise<ChampsLus> {
  let texte = "";
  try {
    texte = await extraireTexte(octets);
  } catch (err) {
    logger.warn("Texte d'une pièce importée illisible", { erreur: err instanceof Error ? err.message : String(err) });
  }
  const parLeTexte = texte.trim().length > 50 ? lireChampsDuTexte(texte, artisan) : RIEN_LU;
  if (texteSuffit(parLeTexte)) return parLeTexte;

  try {
    const brut = await reponseDeLIA(texte, octets);
    return fusionnerLectures(brut === null ? null : relireReponseIA(brut), parLeTexte);
  } catch (err) {
    logger.error("Lecture d'une pièce importée par l'IA impossible", { erreur: err instanceof Error ? err.message : String(err) });
    return parLeTexte;
  }
}

/**
 * Le HT seul d'une facture déjà importée (migration 0181). Le texte d'abord,
 * gratuit ; l'IA seulement s'il ne le dit pas, sur le texte, ou sur l'image
 * d'un scan. Sa réponse du 8 novembre 2026 : *« tu peux les lire avec l'IA
 * aussi »*. `null` : le document ne le dit pas, et rien ne se déduit du TTC.
 *
 * **Une panne de l'IA LÈVE** : la pièce n'est alors pas marquée « cherchée »,
 * et se relira à la visite suivante au lieu de rester sans HT pour toujours.
 */
export async function lireLeHt(octets: Uint8Array): Promise<string | null> {
  let texte = "";
  try {
    texte = await extraireTexte(octets);
  } catch (err) {
    logger.warn("Texte d'une facture importée illisible", { erreur: err instanceof Error ? err.message : String(err) });
  }
  const parLeTexte = texte.trim().length > 50 ? lireChampsDuTexte(texte).montantHt : null;
  if (parLeTexte) return parLeTexte;
  const brut = await reponseDeLIA(texte, octets);
  if (brut === null) throw new Error("L'IA n'a pas répondu pour le HT d'une facture importée.");
  return relireReponseIA(brut)?.montantHt ?? null;
}

/**
 * Une photo devient un PDF d'une page à sa taille : une pièce reste un PDF,
 * sur la fiche comme dans « Tout télécharger ». La photo arrive ici DÉJÀ
 * nettoyée de ses métadonnées (`preparerPhotoEntrante`), son étiquette de
 * sens gardée : la page prend la forme de la photo vue, debout.
 */
export async function photoEnPdf(octets: Uint8Array, mimeType: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const image = await embarquerImage(doc, octets, mimeType);
  const page = doc.addPage([image.largeur, image.hauteur]);
  dessinerImage(page, image, { x: 0, y: 0, largeur: image.largeur, hauteur: image.hauteur });
  return doc.save();
}

/**
 * LA PHOTO D'UNE PIÈCE RANGÉE COUCHÉE, ou rien. Sa demande du 21 décembre
 * 2026 : *« Code le redressement »*.
 *
 * Du 7 au 21 décembre, `photoEnPdf` peignait la photo telle que rangée
 * (`peinteSansSonTour`). Le JPEG, lui, est entré entier dans le PDF, étiquette
 * comprise (`pdf-lib` le recopie, `JpegEmbedder`) : c'est lui que cette
 * fonction rend, octet pour octet, pour que `photoEnPdf` le range debout.
 *
 * **Seul le PDF que l'ancien `photoEnPdf` écrivait est reconnu** : une page,
 * une image JPEG, et pour tout dessin `q`, des `cm`, `Do`, `Q`. Tout autre
 * PDF rend `null`, sans qu'on le recompose : il n'est pas de nous, ou il est
 * déjà debout.
 */
export async function photoCoucheeDuPdf(pdf: Uint8Array): Promise<Uint8Array | null> {
  const doc = await PDFDocument.load(pdf);
  if (doc.getPageCount() !== 1) return null;
  const page = doc.getPage(0);
  const xobjets = page.node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  if (!xobjets || xobjets.keys().length !== 1) return null;
  const [nom] = xobjets.keys();
  const image = xobjets.lookup(nom);
  if (!(image instanceof PDFRawStream)) return null;
  if (image.dict.get(PDFName.of("Subtype")) !== PDFName.of("Image") || image.dict.get(PDFName.of("Filter")) !== PDFName.of("DCTDecode")) return null;
  const largeur = image.dict.lookup(PDFName.of("Width"));
  const hauteur = image.dict.lookup(PDFName.of("Height"));
  if (!(largeur instanceof PDFNumber) || !(hauteur instanceof PDFNumber)) return null;

  const contenus = page.node.Contents();
  const flux = contenus instanceof PDFArray ? contenus.asArray().map((r) => doc.context.lookup(r)) : [contenus];
  if (!flux.every((f) => f instanceof PDFRawStream)) return null;
  const dessin = dessinDUneImage(flux.map((f) => new TextDecoder().decode(decodePDFRawStream(f as PDFRawStream).decode())).join("\n"));
  if (!dessin || dessin.image !== nom.toString()) return null;

  const { width, height } = page.getSize();
  const couchee = peinteSansSonTour(
    orientationDuJpeg(image.contents),
    dessin.matrices,
    { largeur: largeur.asNumber(), hauteur: hauteur.asNumber() },
    { largeur: width, hauteur: height }
  );
  return couchee ? image.contents.slice() : null;
}

/** Un nombre tel que `pdf-lib` l'écrit dans un dessin : jamais d'exposant. */
const NOMBRE = /^[-+]?(\d+\.?\d*|\.\d+)$/;

/**
 * Les `cm` et l'image d'un dessin fait EXACTEMENT de `q`, de `cm`, d'un `Do`
 * et de `Q`, dans cet ordre : celui de `drawImage`. Tout autre dessin (un
 * texte, un trait, deux images) rend `null`.
 */
function dessinDUneImage(texte: string): { matrices: MatricePdf[]; image: string } | null {
  const operandes: string[] = [];
  const operateurs: string[] = [];
  const matrices: MatricePdf[] = [];
  let image: string | null = null;
  for (const mot of texte.split(/\s+/).filter(Boolean)) {
    if (NOMBRE.test(mot) || mot.startsWith("/")) {
      operandes.push(mot);
      continue;
    }
    if (mot === "cm" && operandes.length === 6 && operandes.every((o) => NOMBRE.test(o))) {
      const [a, b, c, d, e, f] = operandes.map(Number);
      matrices.push([a, b, c, d, e, f]);
    } else if (mot === "Do" && operandes.length === 1 && operandes[0].startsWith("/")) image = operandes[0];
    else if (!((mot === "q" || mot === "Q") && operandes.length === 0)) return null;
    operateurs.push(mot);
    operandes.length = 0;
  }
  const milieu = operateurs.slice(1, -2);
  const forme = operateurs[0] === "q" && operateurs.at(-2) === "Do" && operateurs.at(-1) === "Q" && milieu.every((o) => o === "cm");
  return forme && operandes.length === 0 && image ? { matrices, image } : null;
}

/**
 * Un PDF se garde s'il s'ouvre. Pas de plafond de pages ici, à l'inverse de
 * l'attestation (`attestation-deposee.ts`) : une facture d'un autre logiciel
 * peut en compter plusieurs.
 *
 * **pdfjs et non pdf-lib, et c'est ce qui sépare les deux « protections ».**
 * Atlas, comme beaucoup de logiciels de facturation, protège ses PDF contre la
 * MODIFICATION, sans mot de passe pour les ouvrir (`proteger-pdf.ts`). pdf-lib
 * les prend pour des PDF verrouillés et les refusait tous : six factures d'Atlas
 * sur six, au premier essai du 22 octobre 2026. pdfjs les ouvre, et ne lève
 * `PasswordException` que pour un vrai mot de passe d'ouverture.
 */
export async function refusDuPdfImporte(octets: Uint8Array, pagesMax?: number): Promise<string | null> {
  if (new TextDecoder().decode(octets.slice(0, 5)) !== "%PDF-") return "Ce fichier n'est pas un PDF lisible.";
  return unAUn(() => refusDuPdfSeul(octets, pagesMax));
}

/**
 * `pagesMax` borne un PDF que l'IA lit EN ENTIER (`document-a-lire.ts`) :
 * chaque page s'y paie. L'import des pièces n'en a pas, il ne lit que le texte
 * des trois premières.
 */
async function refusDuPdfSeul(octets: Uint8Array, pagesMax?: number): Promise<string | null> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  try {
    const doc = await pdfjs.getDocument({ data: octets.slice(), disableFontFace: true, isEvalSupported: false }).promise;
    const pages = doc.numPages;
    await doc.destroy();
    if (pages === 0) return "Ce PDF n'a aucune page.";
    if (pagesMax !== undefined && pages > pagesMax) {
      return `Ce PDF compte ${pages} pages. Choisissez-en un de ${pagesMax} pages au plus.`;
    }
  } catch (err) {
    return err instanceof Error && err.name === "PasswordException"
      ? "Ce PDF est protégé par un mot de passe."
      : "Ce PDF ne s'ouvre pas.";
  }
  return null;
}
