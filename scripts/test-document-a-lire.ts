// Un document que l'IA va LIRE : une photo OU un PDF — sa demande du
// 8 décembre 2026.
//
// *« au moment d'apporter un devis, ce qu'il faudrait, c'est pouvoir importer
// en PDF et pouvoir aller dans Fichiers »*. Son devis d'un autre logiciel est
// un PDF reçu par courriel, pas une photo : jusqu'ici il devait l'imprimer,
// puis le photographier, pour qu'Atlas en reprenne l'allure.
//
// **Ce que cette suite tient :**
//   1. un vrai PDF passe, tel quel, annoncé « application/pdf » ;
//   2. un PDF se reconnaît à ses OCTETS, pas au type que le téléphone annonce
//      (un fichier tiré de « Fichiers » arrive parfois sans type) ;
//   3. un faux PDF, un PDF qui ne s'ouvre pas, un PDF trop long sont refusés en
//      le disant ;
//   4. une photo passe TOUJOURS par la porte des images : sa métadonnée a
//      disparu, comme avant (`test-photo-entrante.ts`) ;
//   5. les écrans qui ouvrent ce choix proposent le PDF, donc « Fichiers » ;
//   6. un document se RANGE aussi (le ticket de Ma TVA, sa demande du même
//      jour : *« si la facture nous a été envoyée en PDF, il faut pouvoir le
//      joindre »*) : il rend ses octets, son extension et sa nature, et un PDF
//      rangé porte « .pdf », la seule chose qui le dira ensuite.
//
// Ni base, ni réseau, ni navigateur.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { GPS_TEMOIN, contient, jpegAvecExif } from "./_images-temoins";
import { pdfBlanc } from "./_pdf-blanc";
import { PAGES_MAX_A_LIRE, preparerDocumentALire } from "../src/server/document-a-lire";
import { ACCEPT_PHOTOS_OU_PDF } from "../src/lib/exif";

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

function fichierDe(octets: Uint8Array, type: string, nom: string): File {
  return new File([new Uint8Array(octets)], nom, { type });
}

const RACINE = path.join(__dirname, "..");
const code = (chemin: string) => readFileSync(path.join(RACINE, chemin), "utf-8");

async function main() {
  console.log("=== Un document à lire : photo ou PDF ===\n");

  await essai("un PDF de devis passe, tel quel, et part comme un PDF", async () => {
    const octets = await pdfBlanc(2);
    const r = await preparerDocumentALire(fichierDe(octets, "application/pdf", "devis.pdf"), "essai");
    assert.ok(r.ok, `refusé : ${r.ok ? "" : r.raison}`);
    if (!r.ok) return;
    assert.equal(r.document.mimeType, "application/pdf");
    assert.deepEqual(new Uint8Array(r.document.octets), octets);
  });

  await essai("un PDF se range en « .pdf », une photo dans son format : la clé dira ensuite ce qu'il est", async () => {
    const pdf = await preparerDocumentALire(fichierDe(await pdfBlanc(1), "application/pdf", "facture.pdf"), "essai");
    assert.ok(pdf.ok && pdf.document.extension === ".pdf" && pdf.document.nature === "pdf", "le PDF ne se range pas en .pdf");
    const photo = await preparerDocumentALire(fichierDe(jpegAvecExif(), "image/jpeg", "ticket.jpg"), "essai");
    assert.ok(photo.ok && photo.document.extension === ".jpg" && photo.document.nature === "photo", "la photo ne se range pas en .jpg");
  });

  await essai("un PDF SANS type annoncé se reconnaît à ses octets", async () => {
    // Un fichier tiré de « Fichiers » ou d'un nuage arrive parfois en
    // « application/octet-stream », ou sans type du tout.
    for (const type of ["", "application/octet-stream"]) {
      const r = await preparerDocumentALire(fichierDe(await pdfBlanc(1), type, "devis.pdf"), "essai");
      assert.ok(r.ok, `refusé avec le type « ${type} » : ${r.ok ? "" : r.raison}`);
      if (r.ok) assert.equal(r.document.mimeType, "application/pdf");
    }
  });

  await essai("un faux PDF est refusé en le disant", async () => {
    const r = await preparerDocumentALire(
      fichierDe(new TextEncoder().encode("bonjour"), "application/pdf", "devis.pdf"),
      "essai"
    );
    assert.equal(r.ok, false, "un texte annoncé PDF a été accepté");
    if (!r.ok) assert.match(r.raison, /pas un PDF/);
  });

  await essai("un PDF abîmé est refusé en le disant", async () => {
    const r = await preparerDocumentALire(
      fichierDe(new TextEncoder().encode("%PDF-1.7 abîmé"), "application/pdf", "devis.pdf"),
      "essai"
    );
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.raison, /ne s'ouvre pas/);
  });

  await essai(`un PDF de plus de ${PAGES_MAX_A_LIRE} pages est refusé, et le refus compte ses pages`, async () => {
    // Chaque page se paie à la lecture : un catalogue de quarante pages n'est
    // pas un devis, et le fournisseur en refuserait d'ailleurs au-delà de cent.
    const r = await preparerDocumentALire(
      fichierDe(await pdfBlanc(PAGES_MAX_A_LIRE + 2), "application/pdf", "catalogue.pdf"),
      "essai"
    );
    assert.equal(r.ok, false, "un PDF trop long est passé");
    if (!r.ok) assert.match(r.raison, new RegExp(String(PAGES_MAX_A_LIRE + 2)));
    const juste = await preparerDocumentALire(
      fichierDe(await pdfBlanc(PAGES_MAX_A_LIRE), "application/pdf", "devis.pdf"),
      "essai"
    );
    assert.ok(juste.ok, "un PDF à la limite exacte a été refusé");
  });

  await essai("une PHOTO passe toujours par la porte des images : sa métadonnée a disparu", async () => {
    const r = await preparerDocumentALire(fichierDe(jpegAvecExif(), "image/jpeg", "devis.jpg"), "essai");
    assert.ok(r.ok, `refusé : ${r.ok ? "" : r.raison}`);
    if (!r.ok) return;
    assert.equal(r.document.mimeType, "image/jpeg");
    assert.ok(!contient(r.document.octets, GPS_TEMOIN), "le témoin GPS est parti chez l'IA");
  });

  await essai("la borne plus serrée vaut pour le PDF comme pour la photo", async () => {
    const borne = { octets: 100, message: "Trop lourd pour l'essai." };
    const pdf = await preparerDocumentALire(fichierDe(await pdfBlanc(3), "application/pdf", "d.pdf"), "essai", borne);
    assert.equal(pdf.ok, false);
    if (!pdf.ok) assert.equal(pdf.raison, borne.message);
  });

  await essai("rien reçu : refus, sans lever", async () => {
    const r = await preparerDocumentALire(null, "essai");
    assert.equal(r.ok, false);
  });

  await essai("le choix propose le PDF, donc « Fichiers » sur un téléphone", () => {
    assert.ok(ACCEPT_PHOTOS_OU_PDF.split(",").includes("application/pdf"));
    assert.ok(!/heic/i.test(ACCEPT_PHOTOS_OU_PDF), "le HEIC ferait sauter la conversion en JPEG de l'iPhone");
  });

  await essai("chaque écran qui LIT un document l'ouvre au PDF, et passe par cette porte", () => {
    // L'allure de ses devis, l'assistant à qui il montre un document, et le
    // ticket de Ma TVA, pris dans Ma TVA ou sous une ligne du relevé : depuis
    // le 21 décembre 2026, les deux passent par la même prise du ticket.
    const ecrans = [
      { quoi: "l'allure de ses devis", ecran: "src/app/reglages/documents/allure/AllureClient.tsx", action: "src/app/reglages/documents/actions.ts" },
      { quoi: "l'assistant", ecran: "src/components/atlas/AssistantSidebar.tsx", action: "src/app/assistant/actions.ts" },
      { quoi: "le ticket de Ma TVA et du relevé", ecran: "src/components/atlas/PriseDuTicket.tsx", action: "src/app/termines/tva/actions.ts" },
    ];
    for (const { quoi, ecran, action } of ecrans) {
      assert.match(code(ecran), /accept=\{ACCEPT_PHOTOS_OU_PDF\}/, `${quoi} : le choix ne propose pas le PDF`);
      assert.match(code(action), /preparerDocumentALire\(/, `${quoi} : l'action ne passe pas par la porte des documents`);
    }
    // La prise ne vaut que si les deux écrans du ticket la montent, et
    // envoient ce qu'elle rend à l'action qui lit.
    for (const ecran of ["src/app/termines/tva/AchatsTva.tsx", "src/app/termines/comptable/CarteARegarder.tsx"]) {
      assert.match(code(ecran), /usePriseDuTicket\(/, `${ecran} : le ticket ne passe pas par la prise du ticket`);
      assert.match(code(ecran), /rangerTicketAction\(/, `${ecran} : le ticket n'est pas envoyé à l'action qui lit`);
    }
  });

  console.log("");
  console.log(`Document à lire — ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main();
