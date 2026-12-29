import assert from "node:assert/strict";
import {
  etatDeLAttente,
  etatDeLaPorte,
  fichiersPourLeComptable,
  ligneDeLaFactureEmise,
  ligneDeLAttente,
  moisDesFactures,
  type FactureCauseEmise,
} from "../src/lib/factures-cause";

// L'ÉCRAN DES FACTURES CAUSE, À L'ÉDITEUR SEUL (sa réponse du 28 décembre
// 2026 : « Je choisis à et à », la A de `appli/soignee/factures-cause.html`) :
// ses mots, sans l'écran.

/** L'écran écrit l'euro après une espace insécable (`enEuros`) : on la lit en espace. */
const lu = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");

let echecs = 0;
function cas(nom: string, f: () => void) {
  try {
    f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : String(e)}`);
  }
}

console.log("=== Les factures Cause, à l'éditeur ===");

cas("ce qu'elle attend, dans les mots de la planche", () => {
  assert.equal(etatDeLAttente(["siret"], null), "Attend son SIRET");
  assert.equal(etatDeLAttente(["siret-registre"], null), "Attend le registre");
  assert.equal(etatDeLAttente(["adresse"], null), "Attend son adresse");
  assert.equal(etatDeLAttente(["siret", "adresse"], null), "Attend son SIRET et son adresse");
  assert.equal(etatDeLAttente(["identite-de-cause"], null), "Attend l'identité de Cause");
  assert.equal(etatDeLAttente(["siret", "identite-de-cause"], null), "Attend son SIRET et l'identité de Cause");
});

// Revue du neuvième temps, trouvaille 6 : un SIRET que le registre a refusé
// n'attend plus le registre, il attend l'artisan. Le dire « Attend le
// registre » confondait un registre qui tarde et un numéro qui ne partira pas.
cas("un SIRET que le registre a refusé : elle attend un autre numéro, plus le registre", () => {
  assert.equal(etatDeLAttente(["siret-registre"], "inconnu"), "Attend un SIRET connu du registre");
  assert.equal(etatDeLAttente(["siret-registre"], "ferme"), "Attend le SIRET d'un établissement ouvert");
  assert.equal(etatDeLAttente(["adresse", "siret-registre"], "inconnu"), "Attend son adresse et un SIRET connu du registre");
  // Ce que le registre a dit d'un numéro ne vaut que tant qu'elle attend le registre.
  assert.equal(etatDeLAttente(["adresse"], "inconnu"), "Attend son adresse");
});

cas("rien ne manque plus : elle part au réveil de l'heure ; un refus qui n'est pas une attente se dit", () => {
  assert.equal(etatDeLAttente("part", null), "Part dans l'heure");
  assert.equal(etatDeLAttente("refusee", null), "Refusée, voir le journal");
  assert.equal(lu(ligneDeLAttente({ ttcCentimes: 4680, payeeLe: "2026-12-06", retenue: "part", relancesLe: [] })), "46,80 € payés le 6 décembre.");
});

cas("la ligne : le payé, puis les relances, ou le registre redemandé", () => {
  assert.equal(
    lu(ligneDeLAttente({ ttcCentimes: 4680, payeeLe: "2026-12-06", retenue: ["siret"], relancesLe: ["2026-12-16", "2026-12-09"] })),
    "46,80 € payés le 6 décembre. Relancé le 9, puis le 16 décembre."
  );
  assert.equal(
    lu(ligneDeLAttente({ ttcCentimes: 4680, payeeLe: "2026-12-11", retenue: ["siret-registre"], relancesLe: [] })),
    "46,80 € payés le 11 décembre. Le registre est redemandé chaque heure."
  );
  assert.equal(lu(ligneDeLAttente({ ttcCentimes: 4680, payeeLe: "2026-12-27", retenue: ["siret"], relancesLe: [] })), "46,80 € payés le 27 décembre.");
});

cas("des relances sur deux mois gardent chacune son mois ; au-delà de deux, leur nombre et la dernière", () => {
  assert.equal(
    lu(ligneDeLAttente({ ttcCentimes: 4680, payeeLe: "2026-11-25", retenue: ["adresse"], relancesLe: ["2026-11-28", "2026-12-05"] })),
    "46,80 € payés le 25 novembre. Relancé le 28 novembre, puis le 5 décembre."
  );
  assert.equal(
    lu(ligneDeLAttente({ ttcCentimes: 4680, payeeLe: "2026-12-06", retenue: ["siret"], relancesLe: ["2026-12-09", "2026-12-16", "2027-01-06"] })),
    "46,80 € payés le 6 décembre. Relancé 3 fois, la dernière le 6 janvier."
  );
});

cas("une relance d'avant ce paiement (une attente déjà partie) ne se compte pas", () => {
  assert.equal(
    lu(ligneDeLAttente({ ttcCentimes: 4680, payeeLe: "2026-12-06", retenue: ["siret"], relancesLe: ["2026-10-09"] })),
    "46,80 € payés le 6 décembre."
  );
});

const emise = (numero: string, emiseLe: string, totalTtc = "46.80"): FactureCauseEmise => ({
  id: numero,
  numero,
  emiseLe,
  totalHt: "39.00",
  totalTva: "7.80",
  totalTtc,
  abonne: "Jardins Lefort",
  siret: "123 456 782 00010",
  periodeDebut: emiseLe,
  periodeFin: emiseLe,
  pdf: `factures-atlas/${numero}.pdf`,
});

cas("le mois en cours d'abord, même vide ; les autres du plus récent au plus ancien", () => {
  const mois = moisDesFactures(
    [emise("AT2026-000012", "2026-12-06"), emise("AT2026-000014", "2026-12-27"), emise("AT2026-000013", "2026-12-21"), emise("AT2026-000002", "2026-11-03")],
    "2026-12-28"
  );
  assert.deepEqual(
    mois.map((m) => [m.cle, lu(m.phrase), lu(m.bouton)]),
    [
      ["2026-12", "Décembre 2026 : 3 factures, 140,40 €.", "Décembre 2026 : 3 factures, 140,40 €"],
      ["2026-11", "Novembre 2026 : 1 facture, 46,80 €.", "Novembre 2026 : 1 facture, 46,80 €"],
    ]
  );
  assert.deepEqual(mois[0].factures.map((f) => f.numero), ["AT2026-000014", "AT2026-000013", "AT2026-000012"]);
  const vide = moisDesFactures([emise("AT2026-000002", "2026-11-03")], "2026-12-28");
  assert.equal(lu(vide[0].phrase), "Décembre 2026 : aucune facture.");
  assert.equal(vide[0].factures.length, 0);
});

cas("la ligne d'une facture émise", () => {
  assert.equal(lu(ligneDeLaFactureEmise(emise("AT2026-000014", "2026-12-27"))), "AT2026-000014, 46,80 €, le 27 décembre.");
});

cas("la porte : ce qui attend, à l'or ; rien quand rien n'attend", () => {
  assert.equal(etatDeLaPorte(0), null);
  assert.equal(etatDeLaPorte(1), "1 en attente");
  assert.equal(etatDeLaPorte(2), "2 en attente");
});

cas("pour sa comptable : l'année en cours et la précédente, chacune dans son dossier, sa liste et ses PDF", () => {
  const f = fichiersPourLeComptable(
    [emise("AT2026-000014", "2026-12-27"), emise("AT2025-000003", "2025-06-02"), emise("AT2024-000001", "2024-05-01")],
    "2026-01-04"
  );
  assert.equal(f.nom, "Factures Cause 2025 et 2026.zip");
  assert.deepEqual(
    f.annees.map((a) => [a.annee, a.liste.nom, a.pdfs.map((p) => p.chemin)]),
    [
      [2026, "2026/Factures Cause 2026.xlsx", ["2026/AT2026-000014.pdf"]],
      [2025, "2025/Factures Cause 2025.xlsx", ["2025/AT2025-000003.pdf"]],
    ]
  );
  const [titres, premiere] = f.annees[0].liste.feuille.lignes;
  assert.deepEqual(
    titres.map((c) => (c.t === "texte" ? c.v : c.t)),
    ["Numéro", "Date", "Abonné", "SIRET", "Du", "Au", "HT", "TVA", "TTC"]
  );
  assert.deepEqual(premiere.slice(0, 4), [
    { t: "texte", v: "AT2026-000014" },
    { t: "date", v: "2026-12-27" },
    { t: "texte", v: "Jardins Lefort" },
    { t: "texte", v: "123 456 782 00010" },
  ]);
  assert.deepEqual(premiere.slice(6), [
    { t: "nombre", v: 39 },
    { t: "nombre", v: 7.8 },
    { t: "nombre", v: 46.8 },
  ]);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Les factures Cause, à l'éditeur : ${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
