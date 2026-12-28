// « 1 ligne lue », jamais « 1 lignes lues » : une seule règle d'accord.
//
// Le pluriel français commence à deux : « 0 facture », « 1,5 jour »,
// « 2 factures ». La règle était écrite dans `enJours`, recopiée en cinq
// `pluriel` privés et dans `compteDuContrat`, et oubliée ailleurs : « Paiement
// à 1 jours » sur un devis, « 1 photos au plus à la fois », « 1,50 € notés »,
// « La nourrice 1 voies ». Relevé à la revue du lot des petits défauts
// (19 décembre 2026), en cherchant le même défaut que « Ces 1 pièces ».
//
// Chaque cas passe par la porte que l'écran appelle.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { deLibelle, deOuD, motAccorde, nombreAccorde, uniteAccordee } from "../src/lib/accord";
import { enJours } from "../src/lib/jours-travailles";
import { facturesDuContrat } from "../src/lib/contrats-entretien";
import { lignesConditionsDevis, lireConditions } from "../src/lib/conditions-documents";
import { resumeConditions } from "../src/lib/resume-devis-et-factures";
import { limiterLaSelection } from "../src/lib/photos-plafonds";
import { ELECTROVANNE_MM, montageDuDevis } from "../src/lib/arrosage/devis-du-plan";
import { resteDuDeLaLigne } from "../src/lib/ligne-du-client";
import { situationDeLaRangee } from "../src/lib/acces-comptable";
import { resumeDeLaSociete } from "../src/lib/prix-achat";
import { phraseDuPaiementNote, phraseDuTropPercu } from "../src/lib/rapprochement-bancaire";
import { prevenirQuantiteNonMultipliee } from "../src/lib/quantite-commerciale";
import { enEuros } from "../src/lib/euros";

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

console.log("=== 1. La règle : le pluriel commence à deux ===\n");

cas("0, 1 et 1,5 au singulier ; 2 au pluriel ; un nombre négatif se lit comme le positif", () => {
  assert.equal(motAccorde(0, "jour", "jours"), "jour");
  assert.equal(motAccorde(1, "jour", "jours"), "jour");
  assert.equal(motAccorde(1.5, "jour", "jours"), "jour");
  assert.equal(motAccorde(2, "jour", "jours"), "jours");
  assert.equal(motAccorde(-1, "jour", "jours"), "jour");
  assert.equal(motAccorde(-3, "jour", "jours"), "jours");
});

cas("le nombre et son nom ; l'écriture du nombre se donne", () => {
  assert.equal(nombreAccorde(1, "pièce", "pièces"), "1 pièce");
  assert.equal(nombreAccorde(3, "pièce", "pièces"), "3 pièces");
  assert.equal(nombreAccorde(1.5, "jour", "jours", (n) => String(n).replace(".", ",")), "1,5 jour");
});

console.log("\n=== 2. Ce qui suivait déjà la règle la suit encore ===\n");

cas("les jours, les factures du contrat, la rangée du comptable, la société d'achat", () => {
  assert.equal(enJours(1), "1 jour");
  assert.equal(enJours(1.5), "1,5 jour");
  assert.equal(enJours(2), "2 jours");
  assert.equal(enJours(0), "0 jour");
  assert.equal(facturesDuContrat.apresChaquePassage(["45.00"]), `1 facture de ${enEuros("45.00")} HT, le jour du compte rendu.`);
  assert.equal(
    situationDeLaRangee("ventes", [{ cle: "facture-F1" }, { cle: "avoir-A1" }] as never),
    "1 facture, 1 avoir."
  );
  assert.equal(resumeDeLaSociete({ prix: 1, devis: 1, demandes: 0 }), "1 prix, 1 devis reçu, 0 demande");
});

console.log("\n=== 3. Ce qui l'oubliait ===\n");

cas("le devis : « Paiement à 1 jour », et son résumé", () => {
  const c = { ...lireConditions(null), delaiPaiementJours: 1 };
  assert.ok(lignesConditionsDevis(c, "100.00").includes("Paiement à 1 jour à compter de la facture."), JSON.stringify(lignesConditionsDevis(c, "100.00")));
  assert.match(resumeConditions(c, 0).texte, /paiement à 1 jour\b(?!s)/);
});

cas("les photos : « 1 photo au plus à la fois »", () => {
  const r = limiterLaSelection(["a", "b"], { parSelection: 1, restantesSurLeChantier: 10 });
  assert.equal(r.raison, "1 photo au plus à la fois.");
});

cas("l'arrosage : une seule électrovanne, « La nourrice 1 voie », « 1 réseau »", () => {
  const m = montageDuDevis([{ cle: ELECTROVANNE_MM, q: 1 }] as never, false);
  assert.equal(m.titre, "La nourrice 1 voie");
  assert.equal(m.phrase, "1 électrovanne sur le devis, donc 1 réseau.");
});

cas("un reste dû ou un paiement de moins de deux euros s'accorde au singulier", () => {
  assert.equal(resteDuDeLaLigne("1.50"), `${enEuros("1.50")} dû`);
  assert.equal(resteDuDeLaLigne("312"), `${enEuros("312")} dus`);
  assert.equal(phraseDuPaiementNote(150, 1000, "F-2026-001"), `${enEuros(1.5)} noté sur la facture F-2026-001. Il reste ${enEuros(8.5)} à recevoir.`);
  assert.equal(phraseDuPaiementNote(1000, 1000, "F-2026-001"), `${enEuros(10)} notés sur la facture F-2026-001, elle est payée.`);
});

cas("un virement d'un euro cinquante de trop : « Le 1,50 € en trop reste à régler »", () => {
  // L'action de l'accueil l'écrivait elle-même, « Les 1,50 € en trop restent »
  // (`git show eb2d1159a:src/app/reponses-virements.ts`) ; la phrase vit
  // désormais à côté de celle du paiement noté.
  assert.equal(
    phraseDuTropPercu(150, "F-2026-001", "Mme Martin"),
    `La facture F-2026-001 est payée. Le ${enEuros(1.5)} en trop reste à régler avec Mme Martin.`
  );
  assert.equal(phraseDuTropPercu(2000, "F-2026-001", null), `La facture F-2026-001 est payée. Les ${enEuros(20)} en trop restent à régler.`);
});

cas("une quantité entre un et deux : « porte 1,5 sac », la virgule française", () => {
  const phrase = prevenirQuantiteNonMultipliee([{ quantite: "1.5", unite: "sac", libelle: "Terreau" }]);
  assert.ok(phrase?.startsWith("« Terreau » porte 1,5 sac : "), phrase ?? "aucune phrase");
});

// Deux règles accordaient une unité : l'une écrivait « 3 us », l'autre
// « 3 sacss » (la revue de la réouverture, 19 décembre 2026).
cas("une unité s'accorde une fois : un mot prend son pluriel, un symbole jamais", () => {
  assert.equal(uniteAccordee(3, "sac"), "sacs");
  assert.equal(uniteAccordee(1, "sac"), "sac");
  assert.equal(uniteAccordee(3, "rouleau"), "rouleaux");
  for (const symbole of ["u", "kg", "m²", "m2", "ml", "sacs", "m³"]) assert.equal(uniteAccordee(3, symbole), symbole);
  for (const unite of ["u", "sacs"]) {
    const phrase = prevenirQuantiteNonMultipliee([{ quantite: "3", unite, libelle: "Ciment" }]);
    assert.ok(phrase?.startsWith(`« Ciment » porte 3 ${unite} : `), phrase ?? "aucune phrase");
  }
});

console.log("\n=== 4. Aucune copie de la règle ne revient ===\n");

cas("aucune copie de la règle dans src/ : elle vit dans accord.ts", () => {
  // La forme des cinq copies supprimées : une fonction (n, un, plusieurs).
  const RACINE = path.join(__dirname, "..");
  const fichiers = execFileSync("git", ["ls-files", "src/*.ts", "src/*.tsx"], { cwd: RACINE, encoding: "utf8" })
    .split("\n")
    .filter((f) => f && f !== "src/lib/accord.ts" && !f.startsWith("src/app/design/"));
  const trouves = fichiers.filter((f) =>
    // Et sa forme en ligne, « ${n} ${n > 1 ? "lignes" : "ligne"} » : six copies
    // retirées le 28 décembre 2026 (la revue du lot de la facture en cases).
    /\(\s*\w+:\s*number,\s*un:\s*string,\s*plusieurs:\s*string\s*\)|\bcompteDuContrat\b|\$\{\w+\} \$\{\w+ > 1 \?/.test(readFileSync(path.join(RACINE, f), "utf8"))
  );
  assert.deepEqual(trouves, []);
});

// La revue du 26 décembre 2026 : « Annuler le retrait de le devis ». Chaque
// libellé qu'un écran passe au tiroir des retraits, contracté une seule fois.
cas("« de » se contracte devant l'article du libellé : du, des, de la, d'", () => {
  assert.equal(deLibelle("le devis « Capture »"), "du devis « Capture »");
  assert.equal(deLibelle("le chantier Martin"), "du chantier Martin");
  assert.equal(deLibelle("les 3 prix"), "des 3 prix");
  assert.equal(deLibelle("la remise"), "de la remise");
  assert.equal(deLibelle("l'acceptation du devis"), "de l'acceptation du devis");
  assert.equal(deLibelle("cette photo"), "de cette photo");
  assert.equal(deLibelle("« Taille de haie »"), "de « Taille de haie »");
  assert.equal(deLibelle("Élodie"), "d'Élodie");
  // Une seule élision (revue des oublis du 27 décembre 2026) : les voyelles
  // accentuées de toutes les listes, jamais le « h », l'apostrophe du texte.
  assert.equal(deOuD("Ève"), "d'Ève");
  assert.equal(deOuD("Ödön"), "d'Ödön");
  assert.equal(deOuD("haie"), "de haie");
  assert.equal(deOuD("Illimité", "’"), "d’Illimité");
  assert.equal(deOuD("mars", "’"), "de mars");
  assert.equal(deLibelle("Le planning devrait montrer la pluie"), "de Le planning devrait montrer la pluie");
});

console.log(echecs === 0 ? "\nL'accord : vert." : `\n${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
