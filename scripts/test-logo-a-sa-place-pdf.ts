import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } from "pdf-lib";
import { composerDevisPdf, type DevisPdfData } from "../src/server/pdf/devis-pdf";
import { composerFactureDAcomptePdf, composerFacturePdf, type FacturePdfData } from "../src/server/pdf/facture-pdf";
import { composerContratPdf, type DonneesContratPdf } from "../src/server/pdf/contrat-pdf";
import type { TraceDocument } from "../src/server/pdf/document-commun";
import {
  boite,
  fondDuJour,
  HAUTEUR_PAGE,
  LARGEUR_PAGE,
  MARGE_PAGE,
  placeDuJour,
  STYLE_DU_TEXTE_DU_JOUR,
  type PlaceDuLogo,
  type PlaceDuTexte,
  type PlacesDuPapier,
} from "../src/lib/places-du-papier";
import { SURLIGNEUR } from "../src/lib/mise-en-forme";
import { mentionServicesALaPersonne } from "../src/lib/services-a-la-personne";

/**
 * LE LOGO À SA PLACE, DESSINÉ POUR DE VRAI — sa planche du 8 décembre 2026.
 *
 * `test-places-du-papier.ts` tient la règle ; celle-ci tient le CHEMIN jusqu'au
 * papier : le logo glissé, tourné et pâli arrive dans le PDF, l'en-tête
 * s'écarte de lui comme l'écran le montre, et un patron qui n'a rien placé
 * reçoit exactement son devis d'avant. C'est la leçon de la décennale : une
 * règle verte ne dit rien du papier.
 *
 * Sans base ni réseau : la composition seule. L'opacité et l'angle se lisent
 * DANS le PDF relu, pas seulement dans la trace que le composeur tient : une
 * trace peut dire « tourné » d'un logo que `pdf-lib` a posé droit.
 */

/** Un PNG rouge de `largeur × hauteur` pixels : la taille rendue se mesure. */
function pngRouge(largeur: number, hauteur: number): Uint8Array {
  const morceau = (nom: string, corps: Buffer) => {
    const entete = Buffer.alloc(8);
    entete.writeUInt32BE(corps.length, 0);
    entete.write(nom, 4, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(nom, "ascii"), corps])), 0);
    return Buffer.concat([entete, corps, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largeur, 0);
  ihdr.writeUInt32BE(hauteur, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const brut = Buffer.concat(
    Array.from({ length: hauteur }, () =>
      Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: largeur * 3 }, (_, i) => (i % 3 === 0 ? 200 : 30)))])
    )
  );
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    morceau("IHDR", ihdr),
    morceau("IDAT", deflateSync(brut)),
    morceau("IEND", Buffer.alloc(0)),
  ]);
}

function crc32(donnees: Buffer): number {
  let c = 0xffffffff;
  for (const octet of donnees) {
    c ^= octet;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

// 400 × 100 pixels : la place du jour le pose à 136 × 34 points.
const LOGO = { octets: pngRouge(400, 100), mime: "image/png" };
const RAPPORT = 4;
const SAP = { logo: { octets: pngRouge(100, 100), mime: "image/png" }, mention: mentionServicesALaPersonne("SAP123456789", "2024-03-12") };

const DEVIS: DevisPdfData = {
  numeroCommercial: "2026-0041",
  numeroVersion: 1,
  statut: "envoye",
  dateEmission: "2026-11-05",
  entrepriseNom: "Jardins Démo",
  entrepriseAdresse: "4 rue des Tilleuls, Angers",
  entrepriseSiret: "123 456 789 00012",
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
  totalHt: "420.00",
  totalTva: "84.00",
  totalTtc: "504.00",
  lignes: [{ libelle: "Taille des haies", quantite: "40", prixUnitaire: "6.00", montant: "240.00" }],
};

/** Un contrat d'entretien d'essai : il porte ses places comme le devis. */
const CONTRAT: DonneesContratPdf = {
  entrepriseNom: "Jardins Démo",
  entrepriseAdresse: "4 rue des Tilleuls, Angers",
  entrepriseSiret: "123 456 789 00012",
  entrepriseTelephone: null,
  entrepriseEmail: null,
  entrepriseIban: null,
  clientNom: "Lambert",
  clientCivilite: "mme",
  clientAdresse: "8 allée des Charmes, Angers",
  clientTelephone: null,
  adresseChantier: "8 allée des Charmes, Angers",
  conditionsPaiement: null,
  prestations: [{ libelle: "Tonte", famille: "Pelouse", mois: [4, 5, 6], foisParMois: 2, prixPassageHt: "45.00" }],
  periode: { debut: "2027-04-01", dureeMois: 12 },
  reconduit: true,
  facturation: "passage",
  tauxTva: "20.00",
  dateDuDocument: "2026-11-18",
};

const placee = (tete: Partial<PlaceDuLogo>): PlacesDuPapier => ({ tete: { ...placeDuJour(400, 100), ...tete } });
/** Le texte encadré, écrit et allumé, en haut à gauche, sur les marges. */
const ecrit = (r: Partial<PlaceDuTexte>): PlaceDuTexte => ({
  ...STYLE_DU_TEXTE_DU_JOUR,
  valeur: "Paysagiste depuis 1998",
  taille: 14,
  x: MARGE_PAGE,
  t: MARGE_PAGE,
  a: 0,
  visible: true,
  ...r,
});
const nomDe = (trace: TraceDocument) => trace.textes.find((t) => t.contenu === "Jardins Démo");
const referenceDe = (trace: TraceDocument) => trace.textes.find((t) => t.contenu === "Date");
const traitDeLEnTete = (trace: TraceDocument) => trace.traits.find((t) => t.page === 1 && t.epaisseur === 1.6);

/** Les opacités que la première page déclare, relues dans le PDF. */
async function opacitesDuPdf(pdf: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(pdf, { ignoreEncryption: true });
  const ressources = doc.getPage(0).node.Resources();
  const etats = ressources?.lookupMaybe(PDFName.of("ExtGState"), PDFDict);
  if (!etats) return [];
  return etats.entries().flatMap(([, ref]) => {
    const etat = doc.context.lookup(ref, PDFDict);
    const ca = etat.lookupMaybe(PDFName.of("ca"), PDFNumber);
    return ca ? [ca.asNumber()] : [];
  });
}

/**
 * Les matrices `cm` posées juste avant chaque image de la première page,
 * composées : où son coin (0, 0) et son coin (1, 1) tombent sur la page.
 */
async function imagesDuPdf(pdf: Uint8Array): Promise<{ centre: { x: number; y: number }; angle: number }[]> {
  const texte = await fluxDeLaPage(pdf, 0);
  const images: { centre: { x: number; y: number }; angle: number }[] = [];
  // Chaque image se pose dans son propre q … Q.
  for (const bloc of texte.split(/\nQ\n|^Q$/m)) {
    if (!/\/Image-?\w* Do/.test(bloc) && !/ Do\b/.test(bloc)) continue;
    let m = [1, 0, 0, 1, 0, 0];
    for (const l of bloc.matchAll(/(-?[\d.e+-]+) (-?[\d.e+-]+) (-?[\d.e+-]+) (-?[\d.e+-]+) (-?[\d.e+-]+) (-?[\d.e+-]+) cm/g)) {
      const [a, b, c, d, e, f] = l.slice(1).map(Number);
      m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]];
    }
    const centre = { x: m[0] * 0.5 + m[2] * 0.5 + m[4], y: m[1] * 0.5 + m[3] * 0.5 + m[5] };
    images.push({ centre, angle: (Math.atan2(m[1], m[0]) * 180) / Math.PI });
  }
  return images;
}

/** Le flux de dessin d'une page, décodé : sur une pièce `archivable`, il se relit en clair. */
async function fluxDeLaPage(pdf: Uint8Array, rang: number): Promise<string> {
  const doc = await PDFDocument.load(pdf, { ignoreEncryption: true });
  const contenus = doc.getPage(rang).node.Contents();
  const flux = contenus instanceof PDFArray ? contenus.asArray().map((r) => doc.context.lookup(r)) : [contenus];
  return flux
    .map((f) => (f instanceof PDFRawStream ? Buffer.from(decodePDFRawStream(f).decode()).toString("latin1") : ""))
    .join("\n");
}

/**
 * L'angle de chaque lettre posée dans son propre repère (`q … cm q BT`), en
 * degrés dans le repère du PDF : c'est ce que `poserLeTexte` écrit, et
 * l'en-tête du document n'en pose aucune ainsi.
 */
async function anglesDesLettres(pdf: Uint8Array): Promise<number[]> {
  const n = "(-?[\\d.]+(?:e[+-]?\\d+)?)";
  const motif = new RegExp(`${n} ${n} ${n} ${n} ${n} ${n} cm\\s+q\\s+BT`, "g");
  return [...(await fluxDeLaPage(pdf, 0)).matchAll(motif)].map((m) => (Math.atan2(Number(m[2]), Number(m[1])) * 180) / Math.PI);
}

/** Le nom des polices que la première page emploie. */
async function policesDuPdf(pdf: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(pdf, { ignoreEncryption: true });
  const polices = doc.getPage(0).node.Resources()?.lookupMaybe(PDFName.of("Font"), PDFDict);
  if (!polices) return [];
  return polices.entries().map(([, ref]) => doc.context.lookup(ref, PDFDict).lookup(PDFName.of("BaseFont"))?.toString() ?? "");
}

/** Combien d'objets le PDF porte : une image ou une police embarquée de trop s'y compte. */
async function objetsDuPdf(pdf: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(pdf, { ignoreEncryption: true });
  return doc.context.enumerateIndirectObjects().length;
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
  console.log("Le logo à sa place, sur le papier");

  await cas("la place du jour, réglée en clair, rend le devis d'avant", async () => {
    const avant = await composerDevisPdf(DEVIS, { logo: LOGO });
    const jour = await composerDevisPdf(DEVIS, { logo: LOGO, places: placee({}) });
    assert.equal(jour.trace.textes.length, avant.trace.textes.length);
    jour.trace.textes.forEach((t, i) => {
      assert.ok(Math.abs(t.y - avant.trace.textes[i].y) < 1e-6 && Math.abs(t.x - avant.trace.textes[i].x) < 1e-6, `« ${t.contenu} » a bougé`);
    });
    assert.deepEqual(jour.trace.logos, avant.trace.logos);
    assert.deepEqual(await opacitesDuPdf(jour.pdf), await opacitesDuPdf(avant.pdf));
  });

  await cas("posé en haut à droite : les références passent dessous, le nom reste en haut", async () => {
    const sansLogo = await composerDevisPdf(DEVIS);
    const { trace } = await composerDevisPdf(DEVIS, {
      logo: LOGO,
      places: placee({ x: LARGEUR_PAGE - MARGE_PAGE - 136, t: MARGE_PAGE }),
    });
    const l = trace.logos[0];
    assert.ok(Math.abs(nomDe(trace)!.y - nomDe(sansLogo.trace)!.y) < 1e-6, "le nom est descendu alors que le logo ne le touche pas");
    const ref = referenceDe(trace)!;
    assert.ok(ref.y + 9 <= l.y + 0.01, `la référence (y=${ref.y}) passe sur le logo (bas y=${l.y})`);
    assert.ok(traitDeLEnTete(trace)!.y < ref.y, "le trait n'est pas descendu sous les références");
  });

  // Le 9 décembre, un logo debout grandi au plus envoyait le nom à y = −1 602.
  // Le cas d'un logo CHANGÉ aussi : sa place, réglée pour l'ancien logo en
  // largeur, se relit avec le rapport du nouveau.
  await cas("un logo debout, grandi au plus : le nom et la première ligne restent sur la première page", async () => {
    const debout = { octets: pngRouge(100, 400), mime: "image/png" };
    const { trace } = await composerDevisPdf(DEVIS, { logo: debout, places: placee({ w: 9999, t: 240 }) });
    const l = trace.logos[0];
    assert.ok(l.y >= HAUTEUR_PAGE / 2 - 0.01, `le bas du logo (y=${l.y}) passe le milieu de la page`);
    assert.ok(nomDe(trace)!.y > 0 && nomDe(trace)!.page === 1, `le nom est hors du papier (y=${nomDe(trace)!.y})`);
    assert.equal(trace.textes.find((t) => t.contenu === "Tonte et ramassage")?.page, 1, "la première ligne est partie en page 2");
  });

  // Sa demande du 9 décembre : *« couper mon logo en deux parce que je veux le
  // mettre trop en haut »*. Le papier coupe ce qui sort ; ce qui reste pousse
  // l'en-tête comme un logo entier.
  await cas("collé au-delà du haut et de la gauche : posé coupé par le papier, le nom passe sous ce qui en reste", async () => {
    // `archivable` : la pièce sans son verrou, dont le flux se relit en clair.
    const { pdf, trace } = await composerFacturePdf(FACTURE, { logo: LOGO, places: placee({ x: -40, t: -20, w: 300 }), archivable: true });
    const l = trace.logos[0];
    assert.ok(Math.abs(l.x + 40) < 0.01, `le logo est revenu dans le papier (x=${l.x})`);
    assert.ok(Math.abs(l.y + l.hauteur - (HAUTEUR_PAGE + 20)) < 0.01, `le haut du logo est revenu sur la page (y=${l.y + l.hauteur})`);
    const [image] = await imagesDuPdf(pdf);
    assert.ok(image, "aucune image dans le PDF");
    assert.ok(Math.abs(image.centre.x - (-40 + 150)) < 0.01, `centre x ${image.centre.x}`);
    assert.ok(nomDe(trace)!.y + 9 <= l.y + 0.01, `le nom (y=${nomDe(trace)!.y}) passe sur le logo (bas y=${l.y})`);
  });

  await cas("coupé par le haut, le logo des services reste entier sur le papier", async () => {
    const { trace } = await composerDevisPdf(DEVIS, { logo: LOGO, servicesALaPersonne: SAP, places: placee({ x: 100, t: -20, w: 300 }) });
    const [sien, sap] = trace.logos;
    assert.ok(sien.y + sien.hauteur > HAUTEUR_PAGE, "le sien n'est pas coupé");
    assert.ok(sap.y + sap.hauteur <= HAUTEUR_PAGE + 0.01 && sap.y >= 0, `le logo des services sort du papier (haut y=${sap.y + sap.hauteur})`);
    assert.ok(sap.x >= sien.x + sien.largeur + 12 - 0.01, "le logo des services touche le sien");
  });

  await cas("tourné de 30 degrés : l'image est tournée DANS le PDF, autour du centre qu'il a choisi", async () => {
    const places = placee({ x: 200, t: 60, w: 160, a: 30 });
    // `archivable` : la pièce sans son verrou, dont le flux se relit en clair.
    const { pdf, trace } = await composerFacturePdf(FACTURE, { logo: LOGO, places, archivable: true });
    assert.equal(trace.logos[0].angle, 30);
    const [image] = await imagesDuPdf(pdf);
    assert.ok(image, "aucune image dans le PDF");
    const h = 160 / RAPPORT;
    assert.ok(Math.abs(image.centre.x - (200 + 80)) < 0.01, `centre x ${image.centre.x}`);
    assert.ok(Math.abs(image.centre.y - (HAUTEUR_PAGE - (60 + h / 2))) < 0.01, `centre y ${image.centre.y}`);
    // Dans le sens des aiguilles à l'écran, donc -30 degrés dans le repère du PDF.
    assert.ok(Math.abs(image.angle + 30) < 0.01, `angle ${image.angle}`);
  });

  await cas("tourné, c'est sa boîte qui pousse le nom", async () => {
    const places = placee({ x: MARGE_PAGE, t: MARGE_PAGE, w: 136, a: 90 });
    const { trace } = await composerDevisPdf(DEVIS, { logo: LOGO, places });
    const b = boite({ x: MARGE_PAGE, t: MARGE_PAGE, w: 136, h: 34, a: 90 });
    const basDeLaBoite = HAUTEUR_PAGE - (b.t + b.h);
    assert.ok(nomDe(trace)!.y + 22 <= basDeLaBoite - 10 + 0.01, "le nom passe sur le logo tourné");
  });

  await cas("pâli à 40 % : l'opacité est dans le PDF, et seulement là", async () => {
    const { pdf, trace } = await composerDevisPdf(DEVIS, { logo: LOGO, places: placee({ intensite: 0.4 }) });
    assert.equal(trace.logos[0].opacite, 0.4);
    assert.ok((await opacitesDuPdf(pdf)).some((o) => Math.abs(o - 0.4) < 1e-6), "aucune opacité de 0,4 dans le PDF");
    const plein = await composerDevisPdf(DEVIS, { logo: LOGO });
    assert.ok(!(await opacitesDuPdf(plein.pdf)).some((o) => Math.abs(o - 0.4) < 1e-6));
  });

  await cas("« En tête de page » décoché : ni logo, ni place gardée pour lui", async () => {
    const sansLogo = await composerDevisPdf(DEVIS);
    const { trace } = await composerDevisPdf(DEVIS, { logo: LOGO, places: placee({ x: 300, visible: false }) });
    assert.equal(trace.logos.length, 0);
    assert.equal(nomDe(trace)!.y, nomDe(sansLogo.trace)!.y);
    assert.equal(traitDeLEnTete(trace)!.y, traitDeLEnTete(sansLogo.trace)!.y);
  });

  await cas("posé entre les deux blocs et plus bas qu'eux : rien ne bouge, mais le trait passe dessous", async () => {
    const { trace } = await composerDevisPdf(DEVIS, { logo: LOGO, places: placee({ x: 280, t: 40, w: 60 }) });
    const sansLogo = await composerDevisPdf(DEVIS);
    const l = trace.logos[0];
    assert.equal(nomDe(trace)!.y, nomDe(sansLogo.trace)!.y);
    // 60 × 15 points : il ne descend pas plus bas que les blocs. On l'agrandit.
    const grand = await composerDevisPdf(DEVIS, { logo: LOGO, places: placee({ x: 250, t: 40, w: 100, a: 90 }) });
    const lg = grand.trace.logos[0];
    const boiteG = boite({ x: lg.x, t: HAUTEUR_PAGE - lg.y - lg.hauteur, w: lg.largeur, h: lg.hauteur, a: 90 });
    assert.ok(traitDeLEnTete(grand.trace)!.y <= HAUTEUR_PAGE - (boiteG.t + boiteG.h) - 10 - 8 + 0.01, "le trait coupe le logo");
    assert.ok(l, "le logo n'est pas posé");
  });

  await cas("le logo des services à la personne suit le sien : au bord droit, il passe à sa gauche", async () => {
    const x = LARGEUR_PAGE - MARGE_PAGE - 136;
    const { trace } = await composerDevisPdf(DEVIS, { logo: LOGO, servicesALaPersonne: SAP, places: placee({ x }) });
    const [sien, sap] = trace.logos;
    assert.ok(sap.x + sap.largeur <= sien.x - 12 + 0.01, `le logo des services (x=${sap.x}) touche le sien (x=${sien.x})`);
    assert.equal(sap.y + sap.hauteur, sien.y + sien.hauteur, "les deux logos ne partent pas du même haut");
  });

  await cas("son logo caché, celui des services prend la première place du jour", async () => {
    const { trace } = await composerDevisPdf(DEVIS, { logo: LOGO, servicesALaPersonne: SAP, places: placee({ visible: false }) });
    assert.equal(trace.logos.length, 1);
    assert.equal(trace.logos[0].x, MARGE_PAGE);
  });

  await cas("la facture suit la même place", async () => {
    const { trace } = await composerFacturePdf(FACTURE, { logo: LOGO, places: placee({ x: 300, a: 12, intensite: 0.5 }) });
    assert.equal(trace.logos[0].x, 300);
    assert.equal(trace.logos[0].angle, 12);
    assert.equal(trace.logos[0].opacite, 0.5);
  });

  await cas("la feuille de chantier ne porte ni logo ni place", async () => {
    const { trace } = await composerDevisPdf(DEVIS, { sansChiffrage: true, logo: LOGO, places: placee({ x: 300 }) });
    assert.equal(trace.logos.length, 0);
  });

  await cas("la trace donne à l'écran les deux blocs et le trait, comptés depuis le haut", async () => {
    const { trace } = await composerDevisPdf(DEVIS);
    assert.ok(trace.enTete, "l'en-tête n'est pas tracé");
    const { gauche, droite, trait } = trace.enTete;
    assert.equal(gauche.x0, MARGE_PAGE);
    assert.ok(gauche.x1 > gauche.x0 + 50, "le bloc de gauche n'a pas de largeur");
    assert.equal(droite.x1, LARGEUR_PAGE - MARGE_PAGE);
    assert.ok(Math.abs(trait - (HAUTEUR_PAGE - traitDeLEnTete(trace)!.y)) < 1e-9);
    assert.ok(Math.abs(Math.max(gauche.t1, droite.t1) + 8 - trait) < 1e-6, "le trait ne tombe pas sous le plus bas des blocs");
  });

  await cas("sans papier : la page n'a pas de fond peint (l'écran peint le sien)", async () => {
    const { trace } = await composerDevisPdf(DEVIS, { sansPapier: true });
    assert.equal(trace.fonds.length, 0);
    const avec = await composerDevisPdf(DEVIS);
    assert.equal(avec.trace.fonds.length, avec.trace.pages, "une page sans son fond");
  });

  // ── Plusieurs logos, sa demande du 9 décembre 2026 ──────────────────────
  const DEUX = "2b7c3e1a-5d4f-4c8b-9a6e-0f1d2c3b4a59";
  const LOGO_DEUX = { octets: pngRouge(200, 100), mime: "image/png" };
  const avecDeux = (deux: Partial<PlaceDuLogo>): PlacesDuPapier => ({
    tete: placeDuJour(400, 100),
    autres: { [DEUX]: { ...placeDuJour(200, 100), x: MARGE_PAGE + 148, ...deux } },
  });

  await cas("un logo en plus, allumé : il est sur le papier à sa place, et le nom passe sous le plus bas", async () => {
    const { trace } = await composerDevisPdf(DEVIS, {
      logo: LOGO,
      autresLogos: [{ id: DEUX, logo: LOGO_DEUX }],
      // Sous le sien, au-dessus du nom : c'est lui qui doit pousser le nom.
      places: avecDeux({ x: MARGE_PAGE + 20, t: 70, w: 120, a: 0, intensite: 0.6 }),
    });
    assert.equal(trace.logos.length, 2, "le logo en plus n'est pas sur le papier");
    const deux = trace.logos[1];
    assert.ok(Math.abs(deux.x - (MARGE_PAGE + 20)) < 0.01, `x ${deux.x}`);
    assert.ok(Math.abs(deux.largeur - 120) < 0.01 && Math.abs(deux.hauteur - 60) < 0.01, "sa taille n'est pas la sienne");
    assert.equal(deux.opacite, 0.6);
    const basDuDeux = HAUTEUR_PAGE - (70 + 60);
    assert.ok(nomDe(trace)!.y + 22 <= basDuDeux - 10 + 0.01, "le nom passe sur le logo en plus");
  });

  await cas("un logo en plus sans place, ou éteint, ne se pose pas : la facture émise garde ses logos", async () => {
    const sansPlace = await composerDevisPdf(DEVIS, { logo: LOGO, autresLogos: [{ id: DEUX, logo: LOGO_DEUX }], places: placee({}) });
    assert.equal(sansPlace.trace.logos.length, 1, "un logo ajouté après coup est entré sur la pièce");
    const eteint = await composerDevisPdf(DEVIS, { logo: LOGO, autresLogos: [{ id: DEUX, logo: LOGO_DEUX }], places: avecDeux({ visible: false }) });
    assert.equal(eteint.trace.logos.length, 1, "le logo éteint est sur le papier");
    const seul = await composerDevisPdf(DEVIS, { logo: LOGO });
    assert.equal(nomDe(eteint.trace)!.y, nomDe(seul.trace)!.y, "le logo éteint garde une place");
  });

  await cas("illisible, le logo en plus est passé : le devis sort quand même", async () => {
    const { trace } = await composerDevisPdf(DEVIS, {
      logo: LOGO,
      autresLogos: [{ id: DEUX, logo: { octets: new Uint8Array([1, 2, 3]), mime: "image/png" } }],
      places: avecDeux({}),
    });
    assert.equal(trace.logos.length, 1);
  });

  await cas("le logo des services se pose après la boîte de tous ses logos", async () => {
    const { trace } = await composerDevisPdf(DEVIS, {
      logo: LOGO,
      servicesALaPersonne: SAP,
      autresLogos: [{ id: DEUX, logo: LOGO_DEUX }],
      places: avecDeux({}),
    });
    const [, deux, sap] = trace.logos;
    assert.ok(sap, "le logo des services n'est pas posé");
    assert.ok(sap.x >= deux.x + deux.largeur + 12 - 0.01, `le logo des services (x=${sap.x}) touche le logo en plus`);
  });

  await cas("la feuille de chantier ne porte pas les logos en plus", async () => {
    const { trace } = await composerDevisPdf(DEVIS, {
      sansChiffrage: true,
      logo: LOGO,
      autresLogos: [{ id: DEUX, logo: LOGO_DEUX }],
      places: avecDeux({}),
    });
    assert.equal(trace.logos.length, 0);
  });

  await cas("la facture pose les siens aussi", async () => {
    const { trace } = await composerFacturePdf(FACTURE, {
      logo: LOGO,
      autresLogos: [{ id: DEUX, logo: LOGO_DEUX }],
      places: avecDeux({ x: 400 }),
    });
    assert.equal(trace.logos.length, 2);
    assert.ok(Math.abs(trace.logos[1].x - 400) < 0.01);
  });

  // ── Le fond de page (lot 2) ──────────────────────────────────────────────
  const LONGUE: FacturePdfData = {
    ...FACTURE,
    lignes: Array.from({ length: 70 }, (_, i) => ({ libelle: `Taille ${i + 1}`, quantite: "1", prixUnitaire: "6.00", montant: "6.00" })),
  };
  const avecFond = (fond: PlacesDuPapier["fond"]): PlacesDuPapier => ({ ...placee({}), fond });

  await cas("le fond de page est sur chaque page, derrière tout ce qui s'écrit", async () => {
    const { pdf, trace } = await composerFacturePdf(LONGUE, { logo: LOGO, places: avecFond(fondDuJour(RAPPORT)), archivable: true });
    assert.ok(trace.pages >= 2, "la facture longue tient sur une page : le cas ne prouve rien");
    assert.deepEqual(
      trace.imagesDeFond.map((f) => f.page),
      Array.from({ length: trace.pages }, (_, i) => i + 1),
      "une page n'a pas son fond"
    );
    for (const f of trace.imagesDeFond) {
      assert.ok(Math.abs(f.largeur - 360) < 0.01 && Math.abs(f.hauteur - 360 / RAPPORT) < 0.01, "le fond n'a pas sa taille");
      assert.equal(f.opacite, 0.12);
    }
    assert.ok((await opacitesDuPdf(pdf)).some((o) => Math.abs(o - 0.12) < 1e-6), "le fond n'est pas pâli dans le PDF");
    for (const rang of [0, 1]) {
      const flux = await fluxDeLaPage(pdf, rang);
      assert.ok(flux.indexOf(" Do") >= 0 && flux.indexOf(" Do") < flux.indexOf("BT"), `page ${rang + 1} : le fond passe sur le texte`);
    }
  });

  await cas("le fond éteint, sans logo, ou sur une image qu'il n'a pas : rien sur le papier", async () => {
    const eteint = await composerFacturePdf(FACTURE, { logo: LOGO, places: avecFond({ ...fondDuJour(RAPPORT), visible: false }) });
    assert.equal(eteint.trace.imagesDeFond.length, 0, "le fond éteint est sur le papier");
    const sansLogo = await composerFacturePdf(FACTURE, { places: { fond: fondDuJour(RAPPORT) } });
    assert.equal(sansLogo.trace.imagesDeFond.length, 0, "un fond sans image est sur le papier");
    const sansSonImage = await composerFacturePdf(FACTURE, { logo: LOGO, places: avecFond(fondDuJour(2, true)) });
    assert.equal(sansSonImage.trace.imagesDeFond.length, 0, "le fond a pris son logo à la place de son image");
    assert.equal(sansSonImage.trace.logos.length, 1, "le logo est tombé avec le fond");
  });

  await cas("le fond sur son autre image prend le rapport de celle-ci, et le logo reste le sien", async () => {
    const autre = { octets: pngRouge(200, 100), mime: "image/png" };
    const { trace } = await composerFacturePdf(FACTURE, { logo: LOGO, imageDuFond: autre, places: avecFond(fondDuJour(2, true)) });
    const [f] = trace.imagesDeFond;
    assert.ok(f, "le fond sur son image n'est pas posé");
    assert.ok(Math.abs(f.hauteur - 180) < 0.01, `hauteur ${f.hauteur}`);
    assert.ok(Math.abs(trace.logos[0].hauteur - 136 / RAPPORT) < 0.01, "le logo a pris l'image du fond");
  });

  await cas("fond éteint et texte vide : la pièce est celle d'avant, au flux et à l'objet près", async () => {
    const avant = await composerFacturePdf(FACTURE, { logo: LOGO, places: placee({}), archivable: true });
    const apres = await composerFacturePdf(FACTURE, {
      logo: LOGO,
      imageDuFond: LOGO,
      // Éteint sur son autre image : une image embarquée pour rien se compterait.
      places: { ...avecFond({ ...fondDuJour(RAPPORT, true), visible: false }), textes: [{ ...ecrit({}), valeur: "  \n " }] },
      archivable: true,
    });
    assert.equal(await fluxDeLaPage(apres.pdf, 0), await fluxDeLaPage(avant.pdf, 0), "le dessin de la page a changé");
    assert.equal(await objetsDuPdf(apres.pdf), await objetsDuPdf(avant.pdf), "une image ou une police de plus est embarquée");
    assert.deepEqual(apres.trace, avant.trace);
  });

  await cas("la feuille de chantier ne porte pas le fond", async () => {
    const { trace } = await composerDevisPdf(DEVIS, { sansChiffrage: true, logo: LOGO, places: avecFond(fondDuJour(RAPPORT)) });
    assert.equal(trace.imagesDeFond.length, 0);
  });

  // ── Le texte encadré (lot 3) ─────────────────────────────────────────────
  const ECRIT = "Paysagiste depuis 1998";
  const LETTRES = Array.from(ECRIT).filter((c) => c.trim()).length;
  const ligneDe = (trace: TraceDocument) => trace.textes.filter((t) => t.contenu === ECRIT);

  await cas("le texte est sur la première page, et le nom passe dessous", async () => {
    const sans = await composerDevisPdf(DEVIS);
    const long = await composerFacturePdf(LONGUE, { places: { textes: [ecrit({ gras: true })] } });
    const [ligne, ...deTrop] = ligneDe(long.trace);
    assert.ok(ligne, "le texte n'est pas sur le papier");
    assert.equal(deTrop.length, 0, "le texte s'écrit sur plusieurs pages");
    assert.equal(ligne.page, 1);
    assert.equal(ligne.gras, true);
    const { trace } = await composerDevisPdf(DEVIS, { places: { textes: [ecrit({})] } });
    const [enTete] = ligneDe(trace);
    assert.ok(nomDe(trace)!.y + 22 <= enTete.y - 10 + 0.01, `le nom (y=${nomDe(trace)!.y}) passe sur le texte (y=${enTete.y})`);
    assert.ok(nomDe(trace)!.y < nomDe(sans.trace)!.y, "le nom n'a pas bougé");
    assert.ok(traitDeLEnTete(trace)!.y < traitDeLEnTete(sans.trace)!.y, "le trait n'est pas descendu");
  });

  await cas("le texte éteint, ou allumé sans rien d'écrit : l'en-tête ne bouge pas", async () => {
    const sans = await composerDevisPdf(DEVIS, { logo: LOGO, places: placee({}) });
    for (const texte of [ecrit({ visible: false }), ecrit({ valeur: "   " }), ecrit({ valeur: "\n\n" })]) {
      const { trace } = await composerDevisPdf(DEVIS, { logo: LOGO, places: { ...placee({}), textes: [texte] } });
      assert.equal(trace.textes.length, sans.trace.textes.length, `« ${texte.valeur} » a laissé une ligne`);
      assert.equal(nomDe(trace)!.y, nomDe(sans.trace)!.y, `« ${texte.valeur} » a poussé le nom`);
      assert.deepEqual(trace.enTete, sans.trace.enTete);
    }
  });

  await cas("droit, chaque lettre suit l'angle de sa boîte ; arqué, elles tournent le long de l'arc", async () => {
    const droit = await anglesDesLettres((await composerFacturePdf(FACTURE, { places: { textes: [ecrit({})] }, archivable: true })).pdf);
    assert.equal(droit.length, LETTRES, `${droit.length} lettres posées sur ${LETTRES}`);
    assert.ok(droit.every((a) => Math.abs(a) < 1e-6), "une lettre d'un texte droit est tournée");
    const penche = await anglesDesLettres((await composerFacturePdf(FACTURE, { places: { textes: [ecrit({ a: 20 })] }, archivable: true })).pdf);
    // Dans le sens des aiguilles à l'écran, donc -20 degrés dans le repère du PDF.
    assert.ok(penche.every((a) => Math.abs(a + 20) < 1e-6), `angles ${penche.slice(0, 3).join(", ")}`);
    for (const arc of [60, -60]) {
      const angles = await anglesDesLettres((await composerFacturePdf(FACTURE, { places: { textes: [ecrit({ arc })] }, archivable: true })).pdf);
      assert.equal(angles.length, LETTRES);
      const [premiere, derniere] = [angles[0], angles[angles.length - 1]];
      assert.ok(Math.abs(premiere) > 1 && premiere * derniere < 0, `arc ${arc} : les deux bouts ne penchent pas chacun de son côté (${premiere}, ${derniere})`);
      assert.ok(Math.sign(premiere) === Math.sign(arc), `arc ${arc} : la première lettre penche du mauvais côté (${premiere})`);
    }
  });

  await cas("la police de la mise en forme est embarquée ; inconnue, le texte s'écrit dans celle du document", async () => {
    const lora = await composerFacturePdf(FACTURE, { places: { textes: [ecrit({ famille: "lora" })] } });
    assert.ok((await policesDuPdf(lora.pdf)).some((n) => /lora/i.test(n)), "Lora n'est pas dans le PDF");
    assert.equal(ligneDe(lora.trace).length, 1);
    const sans = await composerFacturePdf(FACTURE, { places: { textes: [ecrit({})] } });
    assert.ok(!(await policesDuPdf(sans.pdf)).some((n) => /lora/i.test(n)), "Lora est embarquée sans avoir été choisie");
    const inconnue = await composerFacturePdf(FACTURE, { places: { textes: [ecrit({ famille: "pas-une-famille" })] } });
    assert.deepEqual(await policesDuPdf(inconnue.pdf), await policesDuPdf(sans.pdf));
    assert.equal(ligneDe(inconnue.trace).length, 1);
  });

  await cas("souligné et surligné sont sur le papier, et seulement quand ils sont choisis", async () => {
    const taille = 25;
    const orne = await composerFacturePdf(FACTURE, { places: { textes: [ecrit({ taille, souligne: true, surligne: true })] }, archivable: true });
    assert.ok((await opacitesDuPdf(orne.pdf)).some((o) => Math.abs(o - SURLIGNEUR.opacite) < 1e-6), "le surligné n'est pas dans le PDF");
    const epaisseurs = [...(await fluxDeLaPage(orne.pdf, 0)).matchAll(/([\d.]+) w\b/g)].map((m) => Number(m[1]));
    assert.ok(epaisseurs.some((e) => Math.abs(e - 0.06 * taille) < 1e-6), `aucun trait du souligné (${epaisseurs.join(", ")})`);
    const nu = await composerFacturePdf(FACTURE, { places: { textes: [ecrit({ taille })] }, archivable: true });
    assert.ok(!(await opacitesDuPdf(nu.pdf)).some((o) => Math.abs(o - SURLIGNEUR.opacite) < 1e-6), "un surligné non choisi");
    const nus = [...(await fluxDeLaPage(nu.pdf, 0)).matchAll(/([\d.]+) w\b/g)].map((m) => Number(m[1]));
    assert.ok(!nus.some((e) => Math.abs(e - 0.06 * taille) < 1e-6), "un souligné non choisi");
  });

  // ── Plusieurs textes, en haut et sous les lignes (27 décembre 2026) ──────
  // Sa demande du 26 décembre : *« une phrase en vert sous les lignes du devis
  // […] il faut la reprendre aussi »*.
  const SLOGAN = "Votre jardin, notre métier";
  const PHRASE = "Pensez à couper l'arrosage avant l'hiver";

  await cas("deux textes en haut : chacun sur la première page, et le nom passe sous le plus bas", async () => {
    const { trace } = await composerDevisPdf(DEVIS, {
      places: { textes: [ecrit({}), ecrit({ valeur: SLOGAN, t: MARGE_PAGE + 40 })] },
    });
    const premier = trace.textes.find((t) => t.contenu === ECRIT);
    const second = trace.textes.find((t) => t.contenu === SLOGAN);
    assert.ok(premier && second, "un des deux textes n'est pas sur le papier");
    assert.equal(premier.page, 1);
    assert.equal(second.page, 1);
    assert.ok(nomDe(trace)!.y + 22 <= second.y - 10 + 0.01, `le nom (y=${nomDe(trace)!.y}) passe sur le second texte (y=${second.y})`);
  });

  /** Le haut d'un texte posé à `t` points du haut, dans le repère du PDF (depuis le bas). */
  const hautSurLePdf = (t: number) => HAUTEUR_PAGE - t;
  const T_DU_BAS = 640;

  // Sa réponse du 27 décembre 2026 : « La phrase sous le total mais de toute
  // façon l'utilisateur peux la déplacer et la mettre où il voudra ».
  await cas("un long document : le texte d'en bas est sur la page du total, sous lui, et la première page garde ses lignes", async () => {
    const sans = await composerFacturePdf(LONGUE, {});
    const { trace } = await composerFacturePdf(LONGUE, { places: { textes: [ecrit({ valeur: PHRASE, t: T_DU_BAS })] } });
    const lignes = trace.textes.filter((t) => t.contenu === PHRASE);
    assert.equal(lignes.length, 1, `la phrase s'écrit ${lignes.length} fois`);
    assert.ok(trace.pied, "pas de pied");
    assert.equal(lignes[0].page, trace.pied.page, "la phrase n'est pas sur la page du total");
    assert.ok(trace.pied.page > 1);
    assert.ok(lignes[0].y < trace.pied.bas, `la phrase (y=${lignes[0].y}) passe au-dessus du bas du total (${trace.pied.bas})`);
    const page1 = (tr: TraceDocument) => tr.textes.filter((t) => t.page === 1).map((t) => `${t.contenu}@${t.y}`);
    assert.deepEqual(page1(trace), page1(sans.trace), "la première page a changé");
  });

  await cas("un devis court : plus bas que le total, le texte garde sa place, et ni le pied ni l'en-tête ne bougent", async () => {
    const seul = await composerDevisPdf(DEVIS, { places: { textes: [ecrit({})] } });
    const deux = await composerDevisPdf(DEVIS, { places: { textes: [ecrit({}), ecrit({ valeur: PHRASE, t: T_DU_BAS })] } });
    assert.deepEqual(deux.trace.pied, seul.trace.pied, "le pied a été attiré vers la phrase du bas");
    assert.equal(nomDe(deux.trace)!.y, nomDe(seul.trace)!.y, "le texte du bas a poussé l'en-tête");
    assert.equal(deux.trace.pages, seul.trace.pages);
    assert.ok(deux.trace.pied && deux.trace.pied.bas > hautSurLePdf(T_DU_BAS), "le pied passe sur la phrase");
    const phrase = deux.trace.textes.find((t) => t.contenu === PHRASE)!;
    const voulu = await composerDevisPdf(DEVIS, { places: { textes: [ecrit({ valeur: PHRASE, t: T_DU_BAS + 30 })] } });
    assert.ok(Math.abs(phrase.y - 30 - voulu.trace.textes.find((t) => t.contenu === PHRASE)!.y) < 0.01, "plus bas que le total, elle ne suit pas sa place");
  });

  await cas("posé plus haut que le total, le texte d'en bas descend sous lui", async () => {
    const { trace } = await composerDevisPdf(DEVIS, { places: { textes: [ecrit({ valeur: PHRASE, t: HAUTEUR_PAGE / 2 + 5 })] } });
    const phrase = trace.textes.find((t) => t.contenu === PHRASE);
    assert.ok(phrase && trace.pied);
    assert.equal(phrase.page, trace.pied.page);
    assert.ok(phrase.y < trace.pied.bas, `la phrase (y=${phrase.y}) passe sur le total (bas ${trace.pied.bas})`);
  });

  await cas("quelle que soit la longueur, le texte d'en bas suit le total sans passer sur le numéro de page", async () => {
    for (let n = 1; n <= 40; n++) {
      const donnees: FacturePdfData = { ...FACTURE, lignes: LONGUE.lignes.slice(0, n) };
      const { trace } = await composerFacturePdf(donnees, { places: { textes: [ecrit({ valeur: PHRASE, t: T_DU_BAS, taille: 20 })] } });
      const phrase = trace.textes.find((t) => t.contenu === PHRASE);
      assert.ok(phrase && trace.pied, `${n} lignes : la phrase ou le pied manque`);
      assert.equal(phrase.page, trace.pied.page, `${n} lignes : la phrase n'est pas sur la page du total`);
      assert.ok(phrase.y < trace.pied.bas, `${n} lignes : la phrase passe sur le total`);
      const numero = trace.textes.find((t) => t.page === phrase.page && t.contenu.startsWith("Page "));
      assert.ok(!numero || phrase.y - 20 * 0.3 > numero.y + 7, `${n} lignes : la phrase (y=${phrase.y}) touche le numéro de page (y=${numero?.y})`);
    }
  });

  // Les autres papiers qui portent ses places passent par le même pied.
  await cas("la facture d'acompte et le contrat d'entretien posent aussi le texte d'en bas sous leur total", async () => {
    const places = { textes: [ecrit({ valeur: PHRASE, t: HAUTEUR_PAGE / 2 + 5 })] };
    const acompte = (await composerFactureDAcomptePdf({ ...FACTURE, noteDeLAcompte: "Acompte de 30 % à la commande" }, { places })).trace;
    const contrat = (await composerContratPdf(CONTRAT, { places })).trace;
    for (const [nom, trace] of [["la facture d'acompte", acompte], ["le contrat", contrat]] as const) {
      const phrase = trace.textes.find((t) => t.contenu === PHRASE);
      assert.ok(phrase && trace.pied, `${nom} : la phrase ou le pied manque`);
      assert.equal(phrase.page, trace.pied.page, `${nom} : la phrase n'est pas sur la page du total`);
      assert.ok(phrase.y < trace.pied.bas, `${nom} : la phrase (y=${phrase.y}) passe sur le pied (bas ${trace.pied.bas})`);
    }
  });

  await cas("la feuille de chantier ne porte pas le texte", async () => {
    const { trace } = await composerDevisPdf(DEVIS, { sansChiffrage: true, places: { textes: [ecrit({}), ecrit({ valeur: PHRASE, t: T_DU_BAS })] } });
    assert.equal(ligneDe(trace).length, 0);
    assert.equal(trace.textes.filter((t) => t.contenu === PHRASE).length, 0, "la phrase du bas est sur la feuille de chantier");
  });

  console.log(echecs ? `\n${echecs} échec(s).` : "\nLe logo arrive à sa place sur le papier.");
  if (echecs) process.exit(1);
}

void main();
