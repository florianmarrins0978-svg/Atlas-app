import assert from "node:assert";
import { composerDevisPdf, PIED_DEVIS, type DevisPdfData, type TraceDevis } from "../src/server/pdf/devis-pdf";

/**
 * UN SEUL TRAIT AU-DESSUS DU PIED — sa capture du 7 décembre 2026, sur la
 * feuille de chantier (le devis sans les prix) : *« au-dessus de la dernière
 * ligne, on voit 2 traits. Il faudrait supprimer un trait »*.
 *
 * Sans totaux, rien ne sépare la dernière ligne du tableau du pied : le filet
 * de la ligne et celui du pied tombaient à deux points l'un de l'autre.
 *
 * Ce que la suite tient, sur la TRACE du PDF :
 *   A. la feuille de chantier n'a jamais deux filets collés ;
 *   B. le pied garde sa mention SOUS ce filet, et rien ne descend dessus ;
 *   C. le devis chiffré, qui finit sur ses totaux, garde le trait de son pied ;
 *   D. une feuille sans aucune ligne, pareil que A.
 *
 * **Sait échouer** : sur le pied d'avant, qui tirait son trait sans regarder
 * celui de la dernière ligne, A et D tombent.
 */

const BASE: DevisPdfData = {
  numeroCommercial: "2026-000001",
  numeroVersion: 1,
  statut: "envoye",
  dateEmission: "2026-12-06",
  validiteJours: 30,
  entrepriseNom: "Eden Nature",
  entrepriseAdresse: "10 rue Denfert Rochereau, 78200 Mantes-la-Jolie",
  entrepriseSiret: "133 027 037 00018",
  entrepriseTelephone: "06 79 98 45 14",
  entrepriseEmail: "contact@cause.fr",
  entrepriseIban: null,
  clientNom: "Mr. Ludovic",
  clientAdresse: "10 Rue Denfert Rochereau 78200 Mantes-la-Jolie",
  clientTelephone: null,
  adresseChantier: "10 Rue Denfert Rochereau 78200 Mantes-la-Jolie",
  conditionsPaiement: null,
  devise: "EUR",
  tauxTva: "20.00",
  totalHt: "1050.00",
  totalTva: "210.00",
  totalTtc: "1260.00",
  lignes: [
    { libelle: "Élagage d'un chêne", quantite: "1", prixUnitaire: "600.00", montant: "600.00" },
    { libelle: "Échenillage d'un pin", quantite: "1", prixUnitaire: "200.00", montant: "200.00" },
    { libelle: "Broyeur", quantite: "1", prixUnitaire: "250.00", montant: "250.00" },
  ],
};

/**
 * Deux filets de toute la largeur à moins de douze points l'un de l'autre se
 * lisent comme un trait doublé : la ligne la plus courte du tableau en met
 * dix-huit entre les siens.
 */
const ECART_MINIMUM = 12;

function filetsCollés(trace: TraceDevis): string | null {
  const pleineLargeur = trace.traits.filter((t) => t.de <= PIED_DEVIS.marge + 1 && t.a >= 595.28 - PIED_DEVIS.marge - 1);
  for (const a of pleineLargeur) {
    for (const b of pleineLargeur) {
      if (a !== b && a.page === b.page && a.y > b.y && a.y - b.y < ECART_MINIMUM) {
        return `deux filets collés en page ${a.page} : y = ${a.y.toFixed(1)} et ${b.y.toFixed(1)}`;
      }
    }
  }
  return null;
}

function traitDuPied(trace: TraceDevis) {
  const pied = trace.pied;
  assert.ok(pied, "aucun pied posé");
  const mention = trace.textes.find(
    (t) => t.page === pied.page && (t.contenu.startsWith("Feuille de travail") || t.contenu.startsWith("Devis établi"))
  );
  assert.ok(mention, "la mention du pied est absente");
  const auDessus = trace.traits.filter((t) => t.page === pied.page && t.y > mention.y && t.de <= PIED_DEVIS.marge + 1);
  assert.ok(auDessus.length > 0, "aucun filet au-dessus de la mention du pied");
  return { mention, filet: auDessus.reduce((bas, t) => (t.y < bas.y ? t : bas)) };
}

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : e}`);
  }
}

async function main() {
  await essai("A. la feuille de chantier n'a jamais deux filets collés", async () => {
    const { trace } = await composerDevisPdf(BASE, { sansChiffrage: true });
    assert.equal(filetsCollés(trace), null);
  });

  await essai("B. sur la feuille, la mention reste sous son filet, et rien ne descend dessus", async () => {
    const { trace } = await composerDevisPdf(BASE, { sansChiffrage: true });
    const { mention, filet } = traitDuPied(trace);
    assert.ok(filet.y - mention.y >= 15, `la mention colle au filet : ${(filet.y - mention.y).toFixed(1)} points`);
    const derniereLigne = trace.textes.find((t) => t.contenu === "Broyeur");
    assert.ok(derniereLigne, "la dernière ligne du tableau est absente");
    assert.ok(derniereLigne.y - filet.y >= 12, `le filet touche la dernière ligne : ${(derniereLigne.y - filet.y).toFixed(1)} points`);
  });

  await essai("C. le devis chiffré garde le trait de son pied, seul", async () => {
    const { trace } = await composerDevisPdf(BASE);
    assert.equal(filetsCollés(trace), null);
    traitDuPied(trace);
  });

  await essai("D. une feuille sans aucune ligne n'a pas de filet doublé non plus", async () => {
    const { trace } = await composerDevisPdf({ ...BASE, lignes: [] }, { sansChiffrage: true });
    assert.equal(filetsCollés(trace), null);
  });

  if (echecs) {
    console.log(`\n✗ ${echecs} cas en échec.`);
    process.exit(1);
  }
  console.log("\n✅ Un seul trait au-dessus du pied.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
