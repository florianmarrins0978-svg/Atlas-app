import assert from "node:assert/strict";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { composerDevisPdf } from "../src/server/pdf/devis-pdf";

// Les colonnes chiffrées du tableau ne se chevauchent JAMAIS.
//
// **Sa capture du 30 novembre 2026** : « jour/homme » mordait sur « 400,00 € ».
// Les colonnes avaient des places fixes, calées sur « u » et des prix à trois
// chiffres : une unité longue, ou un prix à cinq chiffres, s'imprimait par
// dessus sa voisine. On mesure donc ce qui est PEINT : chaque texte d'une
// rangée, sa largeur réelle dans la police du document (Helvetica par défaut),
// et l'écart qui le sépare du suivant.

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

const COMMUN = {
  entrepriseNom: "Atelier Démo",
  entrepriseAdresse: "10 rue des Artisans, Nantes",
  clientNom: "Mme Bracquemont",
  devise: "EUR",
  tauxTva: "20.00",
  numeroCommercial: "2026-0011",
  numeroVersion: 1,
  statut: "envoye" as const,
  dateEmission: "2026-11-30",
  validiteJours: 30,
  totalHt: "0.00",
  totalTva: "0.00",
  totalTtc: "0.00",
};

async function rangees(extra: Record<string, unknown>) {
  const doc = await PDFDocument.create();
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const gras = await doc.embedFont(StandardFonts.HelveticaBold);
  const { trace } = await composerDevisPdf({ ...COMMUN, ...extra } as Parameters<typeof composerDevisPdf>[0]);
  return { trace, sans, gras };
}

/** Les écarts entre textes voisins d'une rangée de chiffres, de gauche à droite. */
function ecartsDeLaRangee(
  r: Awaited<ReturnType<typeof rangees>>,
  repere: string
): { gauche: string; droite: string; ecart: number }[] {
  const ancre = r.trace.textes.find((t) => t.contenu === repere);
  assert.ok(ancre, `« ${repere} » ne s'imprime nulle part : la mesure serait vide`);
  const rangee = r.trace.textes
    .filter((t) => t.page === ancre.page && Math.abs(t.y - ancre.y) < 0.01 && t.x > 200)
    .sort((a, b) => a.x - b.x);
  assert.ok(rangee.length >= 5, `rangée de « ${repere} » trop courte (${rangee.length}) : rien à mesurer`);
  const ecarts = [];
  for (let i = 0; i + 1 < rangee.length; i++) {
    const a = rangee[i];
    const police = a.gras ? r.gras : r.sans;
    const largeur = police.widthOfTextAtSize(a.contenu, a.taille);
    assert.ok(largeur > 0, `largeur nulle pour « ${a.contenu} » : mesure impossible`);
    ecarts.push({ gauche: a.contenu, droite: rangee[i + 1].contenu, ecart: rangee[i + 1].x - (a.x + largeur) });
  }
  return ecarts;
}

function aucunChevauchement(ecarts: ReturnType<typeof ecartsDeLaRangee>) {
  for (const e of ecarts) {
    assert.ok(e.ecart >= 4, `« ${e.gauche} » et « ${e.droite} » se touchent (écart ${e.ecart.toFixed(1)} pt)`);
  }
}

async function main() {
  console.log("=== Les colonnes du tableau ne se chevauchent pas ===\n");

  await essai("sa capture : « jour/homme » à 400,00 € avec une remise de 10 %", async () => {
    const r = await rangees({
      reductionPourcent: "10.00",
      reductionMontant: "160.00",
      lignes: [
        { libelle: "Abattage d'un chêne", quantite: "4", unite: "jour/homme", prixUnitaire: "400.00", montant: "1600.00" },
      ],
    });
    aucunChevauchement(ecartsDeLaRangee(r, "jour/homme"));
  });

  await essai("un prix à cinq chiffres sous une unité longue, sans remise", async () => {
    const r = await rangees({
      lignes: [
        { libelle: "Terrassement", quantite: "120", unite: "jour/homme", prixUnitaire: "12500.00", montant: "1500000.00" },
      ],
    });
    aucunChevauchement(ecartsDeLaRangee(r, "jour/homme"));
  });

  await essai("un devis ordinaire garde ses places d'avant", async () => {
    // Les colonnes ne bougent que pour faire de la place : un devis en « u » à
    // trois chiffres s'imprime au point près comme hier.
    const r = await rangees({
      lignes: [{ libelle: "Taille de haie", quantite: "1", unite: "u", prixUnitaire: "250.00", montant: "250.00" }],
    });
    const unite = r.trace.textes.find((t) => t.contenu === "u");
    assert.ok(unite, "« u » ne s'imprime pas");
    const centre = unite.x + r.sans.widthOfTextAtSize("u", unite.taille) / 2;
    // DROITE − 226 + 24 (pas de remise), DROITE = 595,28 − 31,2.
    assert.ok(Math.abs(centre - (595.28 - 31.2 - 202)) < 0.5, `l'unité a bougé : centre ${centre.toFixed(1)}`);
  });

  console.log(echecs === 0 ? "\nTout est vert." : `\n${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main();
