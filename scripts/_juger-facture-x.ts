// JUGER UNE FACTUR-X : les contrôleurs officiels, pour toute suite qui en tient une.
//
// `test-facture-x.ts` juge les factures que la règle écrit ;
// `test-facture-x-de-l-ecran-e2e.ts` juge celle que le patron fait partir de
// l'écran, telle que Cause l'archive. **Les mêmes juges pour les deux** : un
// second contrôleur écrit à la main finirait par juger autre chose.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { inflateSync } from "node:zlib";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, type PDFRef } from "pdf-lib";
import { outilsFactureX } from "./_outils-facture-x";

/**
 * Ce que les règles françaises refusent encore, et pourquoi : le cadre de
 * facturation (BT-23) attend ses choix sur la planche
 * (`appli/soignee/ce-que-vous-facturez.html`).
 * **Une liste qui doit se vider** : le jour où il est codé, les suites qui la
 * lisent rougissent jusqu'à ce qu'on l'en retire.
 */
export const ENCORE_REFUSE = ["BR-FR-08_BT-23"];

/**
 * Ce qu'une pièce partie SANS plateforme ne porte pas, et c'est juste :
 * l'adresse électronique du client (BT-49) se lit dans l'annuaire de la
 * plateforme reliée, à l'émission (`adresseDuClientPourLaPlateforme`). Sans
 * plateforme, pas d'annuaire, et la pièce ne passe par aucune plateforme, la
 * seule qui applique BR-FR-12.
 */
export const SANS_PLATEFORME = ["BR-FR-12_BT-49"];

let outils: ReturnType<typeof outilsFactureX> | null = null;
/**
 * Les contrôleurs, récupérés au premier besoin. **Java se déclare dans la
 * suite** (`exigerLesOutils("java")`), là où `test-outil-requis.ts` le lit.
 */
export function outilsDuJuge(): ReturnType<typeof outilsFactureX> {
  return (outils ??= outilsFactureX());
}

/** La règle d'une faute rendue par `controler` (« BR-FR-08_BT-23 texte… »). */
export const regleDe = (faute: string) => faute.split(" ")[0];

/**
 * Le schéma CII, puis un jeu de règles (l'EN 16931 par défaut, les françaises
 * avec `outilsDuJuge().xsltFrancais`) : les fautes fatales, par fichier.
 */
export function controler(fichiers: Record<string, string>, xslt: string = outilsDuJuge().xslt): Map<string, string[]> {
  const o = outilsDuJuge();
  const dossier = mkdtempSync(path.join(os.tmpdir(), "facture-x-"));
  try {
    for (const [nom, xml] of Object.entries(fichiers)) writeFileSync(path.join(dossier, nom), xml);
    const r = spawnSync(
      "java",
      ["-cp", o.classpath, path.join(__dirname, "facture-x", "Controle.java"), o.xsd, xslt, ...Object.keys(fichiers).map((n) => path.join(dossier, n))],
      { encoding: "utf8", timeout: 5 * 60 * 1000 }
    );
    assert.equal(r.status, 0, `le contrôleur Java est tombé :\n${r.stderr}`);
    const fautes = new Map<string, string[]>();
    const lus = new Set<string>();
    for (const ligne of r.stdout.split("\n").filter(Boolean)) {
      const [nom, regle, texte] = ligne.split("\t");
      if (regle === "LU") lus.add(nom);
      else fautes.set(nom, [...(fautes.get(nom) ?? []), `${regle} ${texte}`]);
    }
    // Un fichier que le contrôleur n'a pas lu jusqu'au bout n'est pas jugé.
    for (const nom of Object.keys(fichiers)) assert.ok(lus.has(nom), `${nom} n'a pas été lu par le contrôleur`);
    return fautes;
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}

/** veraPDF, profil 3b : « PASS » ou « FAIL » par fichier, et sa sortie d'erreur. */
export function verifierPdfA(pieces: Record<string, Uint8Array>): { verdicts: Map<string, string>; erreurs: string } {
  const o = outilsDuJuge();
  const dossier = mkdtempSync(path.join(os.tmpdir(), "facture-x-pdf-"));
  try {
    for (const [nom, octets] of Object.entries(pieces)) writeFileSync(path.join(dossier, nom), octets);
    const vera = spawnSync(
      "java",
      ["-cp", o.classpath, "org.verapdf.apps.GreenfieldCliWrapper", "--flavour", "3b", "--format", "text", ...Object.keys(pieces).map((n) => path.join(dossier, n))],
      { encoding: "utf8", timeout: 5 * 60 * 1000 }
    );
    const verdicts = new Map<string, string>();
    for (const ligne of vera.stdout.split("\n")) {
      const m = ligne.match(/^(PASS|FAIL) (.+) 3b$/);
      if (m) verdicts.set(path.basename(m[2]), m[1]);
    }
    return { verdicts, erreurs: vera.stderr };
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}

function fluxBrut(doc: PDFDocument, ref: unknown): PDFRawStream {
  const flux = doc.context.lookup(ref as PDFRef);
  assert.ok(flux instanceof PDFRawStream, "le fichier joint n'est pas un flux");
  return flux;
}

/** Les fichiers joints d'un PDF, décompressés, par leur nom. */
export async function joints(octets: Uint8Array): Promise<Map<string, { texte: string; relation: string }>> {
  const doc = await PDFDocument.load(octets, { updateMetadata: false });
  assert.equal(doc.context.trailerInfo.Encrypt, undefined, "le PDF est chiffré : ce n'est plus un PDF/A");
  const noms = doc.catalog.lookup(PDFName.of("Names"), PDFDict).lookup(PDFName.of("EmbeddedFiles"), PDFDict).lookup(PDFName.of("Names"), PDFArray);
  const af = doc.catalog.lookup(PDFName.of("AF"), PDFArray);
  const rendu = new Map<string, { texte: string; relation: string }>();
  for (let i = 0; i < noms.size(); i += 2) {
    const fiche = noms.lookup(i + 1, PDFDict);
    const flux = fiche.lookup(PDFName.of("EF"), PDFDict).get(PDFName.of("F"));
    const nom = String(noms.lookup(i)).replace(/^\(|\)$/g, "");
    rendu.set(nom, {
      texte: inflateSync(fluxBrut(doc, flux).getContents()).toString("utf8"),
      relation: String(fiche.lookup(PDFName.of("AFRelationship"))),
    });
  }
  assert.equal(af.size(), rendu.size, "chaque fichier joint doit être relié au catalogue (/AF)");
  return rendu;
}
