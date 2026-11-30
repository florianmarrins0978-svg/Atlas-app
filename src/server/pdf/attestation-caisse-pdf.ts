import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ContenuAttestationCaisse } from "@/lib/attestation-caisse";
import { protegerContreModification } from "./proteger-pdf";

/**
 * L'ATTESTATION DE CAISSE EN PDF, au modèle BOI-LETTRE-000242 : le volet de
 * l'éditeur, puis celui de l'artisan (sa planche `attestation-de-caisse.html`,
 * validée le 30 novembre 2026).
 *
 * **Tout le texte vient de `contenuDeLAttestationDeCaisse`**, que l'écran lit
 * aussi : ce qu'il relit est ce qui part. Du noir sur blanc, sans charte : un
 * papier qu'il montre au contrôleur. Protégé contre la modification.
 */
const LARGEUR = 595.28;
const HAUTEUR = 841.89;
const MARGE = 60;
const UTILE = LARGEUR - 2 * MARGE;
const ENCRE = rgb(0.11, 0.11, 0.1);
const DOUX = rgb(0.29, 0.29, 0.27);

function enLignes(texte: string, police: PDFFont, taille: number, largeur: number): string[] {
  const lignes: string[] = [];
  let courante = "";
  for (const mot of texte.split(/\s+/).filter(Boolean)) {
    const essai = courante ? `${courante} ${mot}` : mot;
    if (police.widthOfTextAtSize(essai, taille) <= largeur || !courante) courante = essai;
    else {
      lignes.push(courante);
      courante = mot;
    }
  }
  if (courante) lignes.push(courante);
  return lignes;
}

export async function composerAttestationDeCaisse(c: ContenuAttestationCaisse): Promise<{ octets: Uint8Array; textes: string[] }> {
  const doc = await PDFDocument.create();
  doc.setTitle(c.titre);
  doc.setCreator("Cause");
  doc.registerFontkit(fontkit);
  const dossier = path.join(process.cwd(), "src/server/pdf/polices");
  const [sans, gras, serif] = await Promise.all(
    ["inter-400.ttf", "inter-700.ttf", "eb-garamond-400.ttf"].map(async (f) => doc.embedFont(await readFile(path.join(dossier, f)), { subset: true }))
  );
  const page: PDFPage = doc.addPage([LARGEUR, HAUTEUR]);
  const textes: string[] = [];
  let y = HAUTEUR - 70;
  const paragraphe = (t: string, police: PDFFont, taille: number, teinte = ENCRE, interligne = 1.45) => {
    for (const l of enLignes(t, police, taille, UTILE)) {
      y -= taille * interligne;
      page.drawText(l, { x: MARGE, y, size: taille, font: police, color: teinte });
      textes.push(l);
    }
  };
  paragraphe(c.titre, serif, 17, ENCRE, 1.2);
  const volet = (titre: string, phrase: string, conditions: readonly { titre: string; phrase: string }[], signature: string | null) => {
    y -= 22;
    paragraphe(titre.toLocaleUpperCase("fr-FR"), gras, 9, DOUX);
    y -= 4;
    paragraphe(phrase, sans, 10.5);
    for (const k of conditions) {
      y -= 4;
      paragraphe(`${k.titre} : ${k.phrase}`, sans, 10, DOUX);
    }
    y -= 8;
    paragraphe(signature ?? "Non signé.", gras, 10.5);
  };
  volet(c.volet1.titre, c.volet1.phrase, c.volet1.conditions, c.volet1.signature);
  volet(c.volet2.titre, c.volet2.phrase, [], c.volet2.signature);
  return { octets: await protegerContreModification(await doc.save()), textes };
}
