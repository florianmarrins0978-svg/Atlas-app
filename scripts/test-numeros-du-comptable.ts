import assert from "node:assert/strict";
import { decoderTexte } from "../src/lib/decoder-texte";
import { combienDeComptes, lireLesComptesDuFec, rapprocher } from "../src/lib/numeros-du-comptable";
import { numerosApres } from "../src/lib/categories-comptables";

/**
 * LES NUMÉROS DE SON COMPTABLE, REPRIS DE SON FEC (sa planche
 * `appli/soignee/numeros-du-comptable.html`, validée le 30 novembre 2026).
 * La règle seule, sans base ni écran.
 */

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const ENTETE = "JournalCode\tJournalLib\tEcritureNum\tEcritureDate\tCompteNum\tCompteLib\tCompAuxNum\tCompAuxLib\tPieceRef\tPieceDate\tEcritureLib\tDebit\tCredit\tEcritureLet\tDateLet\tValidDate\tMontantdevise\tIdevise";
const ligne = (compte: string, lib: string) => `HA\tAchats\t1\t20260105\t${compte}\t${lib}\t\t\tF1\t20260105\tAchat\t10,00\t0,00\t\t\t20260105\t\t`;
const FEC = [
  ENTETE,
  ligne("60100000", "Achats de matières et fournitures"),
  ligne("60610000", "Carburants"),
  ligne("60611000", "Eau, électricité"),
  ligne("60100000", "Achats de matières et fournitures"),
  ligne("51210000", "Crédit Agricole"),
  ligne("44566000", "TVA déductible"),
  ligne("401", "Fournisseurs"),
].join("\r\n");
const ENTREPRISE_INDIVIDUELLE = { societe: false };

console.log("=== Les numéros de son comptable ===");

cas("un FEC à tabulations rend chaque compte une fois, avec son intitulé", () => {
  const lu = lireLesComptesDuFec(FEC);
  assert.ok(lu.ok);
  assert.deepEqual(lu.comptes.map((c) => c.numero), ["401", "44566000", "51210000", "60100000", "60610000", "60611000"]);
  assert.equal(lu.comptes.find((c) => c.numero === "60611000")?.intitule, "Eau, électricité");
});

cas("un FEC à barres verticales, en Latin-1 avec ses accents, se lit aussi", () => {
  const texte = FEC.replaceAll("\t", "|");
  const octets = Uint8Array.from([...texte].map((c) => c.charCodeAt(0)).filter((n) => n < 256));
  const lu = lireLesComptesDuFec(decoderTexte(octets));
  assert.ok(lu.ok);
  assert.equal(lu.comptes.find((c) => c.numero === "60611000")?.intitule, "Eau, électricité");
});

cas("un fichier qui n'est pas un FEC se refuse, avec ce qu'il faut demander", () => {
  const lu = lireLesComptesDuFec("Nom;Prix\nTonte;30");
  assert.equal(lu.ok, false);
  assert.match(lu.ok ? "" : lu.raison, /n'est pas un FEC/);
  assert.equal(lireLesComptesDuFec("").ok, false);
});

cas("un seul compte sous la racine : repris ; deux : à choisir ; aucun : rien", () => {
  const lu = lireLesComptesDuFec(FEC);
  assert.ok(lu.ok);
  const r = rapprocher(lu.comptes, ENTREPRISE_INDIVIDUELLE, {});
  const repris = Object.fromEntries(r.repris.map((x) => [x.cle, x.numero]));
  assert.equal(repris.materiaux, "60100000");
  assert.equal(repris.banque, "51210000");
  assert.equal(repris.tvaDeductible, "44566000");
  assert.deepEqual(r.aChoisir.map((a) => [a.cle, a.racine, a.choix.length]), [["carburant", "6061", 2], ["energie", "6061", 2]]);
  assert.equal(repris.loyer, undefined, "le loyer n'est pas dans son fichier : il garde le numéro de Cause");
});

cas("un compte déjà le sien (401 pour les fournisseurs) ne se reprend pas", () => {
  const lu = lireLesComptesDuFec(FEC);
  assert.ok(lu.ok);
  const r = rapprocher(lu.comptes, ENTREPRISE_INDIVIDUELLE, { banque: "51210000" });
  assert.ok(!r.repris.some((x) => x.cle === "fournisseurs"));
  assert.ok(!r.repris.some((x) => x.cle === "banque"), "la banque porte déjà ce numéro");
});

cas("un numéro illisible refuse toute la reprise ; le proposé rend celui de Cause", () => {
  const refus = numerosApres({}, ENTREPRISE_INDIVIDUELLE, { materiaux: "60100000", carburant: "60x" });
  assert.equal(refus.ok, false);
  const r = numerosApres({ loyer: "6132000" }, ENTREPRISE_INDIVIDUELLE, { materiaux: "60100000", loyer: "6132", banque: "512" });
  assert.ok(r.ok);
  assert.deepEqual(r.choisis, { materiaux: "60100000" });
  assert.deepEqual(r.numeros, { materiaux: "60100000", loyer: "6132", banque: "512" });
});

cas("le nombre de comptes se dit en mots", () => {
  assert.equal(combienDeComptes(2), "Deux comptes");
  assert.equal(combienDeComptes(12), "12 comptes");
});

if (echecs > 0) {
  console.error(`\n${echecs} cas en échec.`);
  process.exit(1);
}
console.log("\nTous les cas passent.");
