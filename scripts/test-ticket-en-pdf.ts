// LE TICKET DE MA TVA EN PDF — sa demande du 8 décembre 2026 :
// *« pour le ticket Ma TVA, c'est pareil. Il faut qu'on puisse y mettre un PDF
// si besoin. Car si la facture nous a été envoyée en PDF, il faut pouvoir le
// joindre. »*
//
// Un ticket est rangé une fois, puis MONTRÉ à cinq endroits : le relevé, la
// page du comptable, le dossier PDF, l'assistant, l'export. Tous supposaient
// une photo. Ce que cette suite tient, sans base ni navigateur :
//   1. ce qu'est un fichier rangé se lit dans sa clé, à UN seul endroit
//      (`natureDeLaCle`) : la clé est fabriquée par le serveur, son extension
//      sort d'une liste écrite dans le code ;
//   2. la pièce d'une ligne justifiée par un ticket PDF est un PDF
//      (`pieceDeLaLigne`) : le relevé, la page du comptable et le dossier la
//      lisent là ;
//   3. l'assistant joint un ticket PDF dans la visionneuse, par une adresse
//      qu'elle accepte, servie par une route qui existe ;
//   4. la feuille de l'achat ne demande pas de « garder le papier » d'une
//      facture qui n'en a jamais eu.
//
// La prise elle-même (le fichier choisi, rangé tel quel) se joue au
// navigateur : `test-coins-du-ticket-e2e.ts`.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { estUnPdf, natureDeLaCle } from "../src/lib/type-de-fichier";
import { pieceDuTicket } from "../src/lib/pieces-de-l-assistant";
import { fichierDemandeALaVisionneuse } from "../src/lib/visionneuse-pdf";
import { pieceDeLaLigne, type LigneDuReleve } from "../src/server/repositories/pour-mon-comptable";

let echecs = 0;
function essai(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

const RACINE = path.join(__dirname, "..");
const code = (chemin: string) => readFileSync(path.join(RACINE, chemin), "utf-8");
const ENT = "00000000-0000-4000-8000-000000000001";
const ACHAT = "00000000-0000-4000-8000-0000000000a1";

/** Une ligne du relevé justifiée par un ticket rangé sous cette clé. */
function ligneAvecTicket(photoCle: string): LigneDuReleve {
  return {
    justification: "ticket",
    ticket: { photoCle },
    factureRecue: null,
    pieceJointe: null,
  } as unknown as LigneDuReleve;
}

console.log("=== Le ticket de Ma TVA en PDF ===\n");

essai("une clé en « .pdf » est un PDF, toute autre une photo", () => {
  assert.equal(natureDeLaCle(`entreprises/${ENT}/tickets/abc.pdf`), "pdf");
  assert.equal(natureDeLaCle(`entreprises/${ENT}/tickets/abc.PDF`), "pdf");
  for (const ext of [".jpg", ".png", ".webp", ".heic"]) assert.equal(natureDeLaCle(`entreprises/${ENT}/tickets/abc${ext}`), "photo");
  // Un « pdf » dans le chemin n'en fait pas un PDF : seule l'extension compte.
  assert.equal(natureDeLaCle(`entreprises/${ENT}/tickets/pdf/abc.jpg`), "photo");
});

essai("un PDF se reconnaît à son type, ou à son nom quand le type manque", () => {
  assert.ok(estUnPdf("application/pdf", "x"));
  assert.ok(estUnPdf("", "Facture Point P.PDF"));
  assert.ok(estUnPdf("application/octet-stream", "facture.pdf"));
  assert.ok(!estUnPdf("image/jpeg", "facture.pdf"), "une photo mal nommée reste une photo");
});

essai("la pièce d'une ligne justifiée par un ticket PDF est un PDF, celle d'une photo une photo", () => {
  const pdf = `entreprises/${ENT}/tickets/abc.pdf`;
  assert.deepEqual(pieceDeLaLigne(ligneAvecTicket(pdf)), { cle: pdf, nature: "pdf" });
  const photo = `entreprises/${ENT}/tickets/abc.jpg`;
  assert.deepEqual(pieceDeLaLigne(ligneAvecTicket(photo)), { cle: photo, nature: "photo" });
});

essai("l'assistant joint un ticket PDF dans la visionneuse, par une route qui existe", () => {
  const ticket = { achatId: ACHAT, fournisseur: "Point P", date: "2026-12-08", montant: "86.40", nature: "Matériel", facture: false };
  const pdf = pieceDuTicket({ ...ticket, fichier: "pdf" });
  assert.equal(pdf.format, "pdf");
  assert.equal(fichierDemandeALaVisionneuse(pdf.adresse), `/termines/tva/ticket/${ACHAT}/pdf`, "la visionneuse refuserait cette adresse");
  assert.ok(existsSync(path.join(RACINE, "src/app/termines/tva/ticket/[id]/pdf/route.ts")), "aucune route ne sert le ticket à l'adresse en /pdf");
  assert.match(code("src/app/termines/tva/ticket/[id]/pdf/route.ts"), /export \{ GET \} from "\.\.\/route"/, "la route en /pdf ne reprend pas les contrôles de celle du ticket");
  const photo = pieceDuTicket({ ...ticket, fichier: "photo" });
  assert.equal(photo.format, "photo");
  assert.equal(photo.adresse, `/termines/tva/ticket/${ACHAT}`);
});

essai("l'assistant et la page du comptable lisent la nature du ticket au même endroit", () => {
  assert.match(code("src/server/ai/tools/rechercher-tickets.ts"), /natureDeLaCle\(a\.photoCle\)/, "l'assistant ne dit pas si le ticket est un PDF");
  assert.match(code("src/app/comptable/[jeton]/lignes-a-verifier.ts"), /original: pieceDeLaLigne\(l\)\?\.nature \?\? null/, "la page du comptable croit toujours à une photo");
  // La ligne et le ticket entré seul lisent la même règle (`fichierDuTicket`).
  const releve = code("src/server/repositories/pour-mon-comptable.ts");
  assert.match(releve, /function fichierDuTicket[^]{0,200}nature: natureDeLaCle\(t\.photoCle\)/, "le relevé croit toujours à une photo");
  assert.match(releve, /l\.justification === "ticket" && l\.ticket\) return fichierDuTicket\(l\.ticket\)/, "la ligne d'un ticket ne lit pas la nature de sa pièce");
});

essai("une facture en PDF ne demande pas de « garder le papier » : elle n'en a pas", () => {
  const feuille = code("src/app/termines/tva/FeuilleAchat.tsx");
  assert.match(feuille, /natureDeLaCle\(photoCle\)/, "la feuille ne sait pas que le ticket est un PDF");
  assert.match(feuille, /Facture en PDF/, "la feuille annonce encore un ticket photographié");
});

console.log("");
console.log(`Ticket en PDF — ${echecs} échec(s).`);
process.exit(echecs > 0 ? 1 : 0);
