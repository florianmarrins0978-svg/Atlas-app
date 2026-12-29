import assert from "node:assert/strict";
import {
  ceQueDitLeRegistre,
  cleDuRegistre,
  courrielDeLaRelance,
  courrielDuRegistre,
  joursDesRelances,
  relanceDuJour,
} from "../src/lib/relances-facture-cause";
import { plusDesMois, plusUnePeriode } from "../src/lib/changement-de-formule";
import { versJourIso } from "../src/lib/disponibilites";

// LES RELANCES DE LA FACTURE CAUSE QUI ATTEND (sa réponse du 28 décembre 2026 :
// « Je choisis à et à », la A de `appli/soignee/factures-cause.html`) : un
// e-mail trois jours après le paiement, puis une semaine plus tard, puis le
// même jour de chaque mois, tant qu'elle attend.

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

console.log("=== Les relances de la facture Cause ===");

cas("ce que le registre a dit du SIRET qu'il porte : l'e-mail qui le lui a dit, pour ce numéro seul", () => {
  const cles = [cleDuRegistre("inconnu", "73282932000074"), "manque:2026-12-09"];
  assert.equal(ceQueDitLeRegistre(cles, "732 829 320 00074"), "inconnu");
  assert.equal(ceQueDitLeRegistre([cleDuRegistre("ferme", "73282932000074")], "73282932000074"), "ferme");
  // Corrigé, le numéro neuf est redemandé au registre : rien n'est encore dit de lui.
  assert.equal(ceQueDitLeRegistre(cles, "73282932000082"), null);
  assert.equal(ceQueDitLeRegistre(cles, null), null);
  // Inconnu un jour, fermé ensuite : sa dernière réponse.
  assert.equal(ceQueDitLeRegistre([...cles, cleDuRegistre("ferme", "73282932000074")], "73282932000074"), "ferme");
});

cas("payée le 6 décembre : le 9, le 16, puis le 6 de chaque mois", () => {
  assert.deepEqual(joursDesRelances("2026-12-06", "2027-02-10"), ["2026-12-09", "2026-12-16", "2027-01-06", "2027-02-06"]);
  assert.deepEqual(joursDesRelances("2026-12-06", "2026-12-08"), []);
});

cas("payée le 31 janvier : le dernier jour de février, puis le 31 mars, jamais le 28", () => {
  assert.deepEqual(joursDesRelances("2027-01-31", "2027-04-01"), ["2027-02-03", "2027-02-10", "2027-02-28", "2027-03-31"]);
});

cas("un mois plus tard se compte comme l'abonnement, d'un seul calcul", () => {
  const jour = new Date("2027-01-31T12:00:00Z");
  assert.equal(plusDesMois(jour, 1).toISOString(), plusUnePeriode(jour, "mensuelle").toISOString());
  assert.equal(plusDesMois(jour, 12).toISOString(), plusUnePeriode(jour, "annuelle").toISOString());
  assert.equal(versJourIso(plusDesMois(jour, 2)), "2027-03-31");
});

const SIRET = { payeeLe: "2026-12-06", attend: ["siret"] as const };

cas("rien avant le troisième jour ; le 9, la relance du 9", () => {
  assert.equal(relanceDuJour({ ...SIRET, parties: [], aujourdHui: "2026-12-08" }), null);
  assert.deepEqual(relanceDuJour({ ...SIRET, parties: [], aujourdHui: "2026-12-09" }), { cle: "manque:2026-12-09", manque: ["siret"] });
});

cas("partie, elle ne repart pas ; la suivante attend son jour", () => {
  assert.equal(relanceDuJour({ ...SIRET, parties: ["manque:2026-12-09"], aujourdHui: "2026-12-09" }), null);
  assert.equal(relanceDuJour({ ...SIRET, parties: ["manque:2026-12-09"], aujourdHui: "2026-12-15" }), null);
  assert.equal(relanceDuJour({ ...SIRET, parties: ["manque:2026-12-09"], aujourdHui: "2026-12-16" })?.cle, "manque:2026-12-16");
});

cas("un réveil manqué n'envoie pas deux e-mails d'un coup : seulement celui du dernier jour passé", () => {
  assert.equal(relanceDuJour({ ...SIRET, parties: [], aujourdHui: "2026-12-20" })?.cle, "manque:2026-12-16");
});

cas("le registre, ou l'identité de Cause, se redemandent sans e-mail", () => {
  assert.equal(relanceDuJour({ payeeLe: "2026-12-06", attend: ["siret-registre"], parties: [], aujourdHui: "2026-12-09" }), null);
  assert.equal(relanceDuJour({ payeeLe: "2026-12-06", attend: ["identite-de-cause"], parties: [], aujourdHui: "2026-12-09" }), null);
  assert.deepEqual(relanceDuJour({ payeeLe: "2026-12-06", attend: ["siret-registre", "adresse"], parties: [], aujourdHui: "2026-12-09" })?.manque, ["adresse"]);
});

cas("l'e-mail de la planche : son objet, son prénom, le jour payé, le lien, la signature", () => {
  const c = courrielDeLaRelance({ prenom: "Lucien", payeeLe: "2026-12-06", manque: ["siret"], lien: "https://cause.fr/reglages/identite" });
  assert.equal(c.objet, "Votre facture Cause attend votre SIRET");
  assert.equal(
    c.texte,
    "Bonjour Lucien,\n\nVotre abonnement Cause du 6 décembre est payé. Sa facture attend votre SIRET pour partir.\n\nOuvrir Mon entreprise : https://cause.fr/reglages/identite\n\nFlorian, pour Cause"
  );
});

cas("sans prénom, « Bonjour, » ; le SIRET et l'adresse, les deux", () => {
  const c = courrielDeLaRelance({ prenom: null, payeeLe: "2026-12-01", manque: ["siret", "adresse"], lien: "https://cause.fr/reglages/identite" });
  assert.equal(c.objet, "Votre facture Cause attend votre SIRET et votre adresse");
  assert.match(c.texte, /^Bonjour,\n\nVotre abonnement Cause du 1ᵉʳ décembre est payé\. Sa facture attend votre SIRET et votre adresse pour partir\./);
  assert.equal(courrielDeLaRelance({ prenom: "  ", payeeLe: "2026-12-01", manque: ["adresse"], lien: "x" }).texte.split("\n")[0], "Bonjour,");
});

cas("le registre ne connaît pas son SIRET : un seul e-mail par numéro", () => {
  const c = courrielDuRegistre({ prenom: "Paul", etat: "inconnu", siret: "732 829 320 00074", lien: "https://cause.fr/reglages/identite" });
  assert.equal(c.objet, "Le registre ne connaît pas votre SIRET");
  assert.equal(
    c.texte,
    "Bonjour Paul,\n\nLe registre des entreprises ne connaît pas le SIRET 732 829 320 00074. Votre facture Cause l'attend.\n\nVérifier dans Mon entreprise : https://cause.fr/reglages/identite\n\nFlorian, pour Cause"
  );
  // La base le garde d'un bloc (`entreprises.siret`) : l'e-mail l'écrit comme
  // la planche choisie, par groupes, comme il s'imprime partout (`siretLu`).
  assert.equal(
    courrielDuRegistre({ prenom: "Paul", etat: "inconnu", siret: "73282932000074", lien: "x" }).texte.split("\n\n")[1],
    "Le registre des entreprises ne connaît pas le SIRET 732 829 320 00074. Votre facture Cause l'attend."
  );
  assert.equal(cleDuRegistre("inconnu", "732 829 320 00074"), "registre-inconnu:73282932000074");
  assert.equal(cleDuRegistre("inconnu", "73282932000074"), cleDuRegistre("inconnu", "732 829 320 00074"));
});

cas("le registre le dit fermé : un autre e-mail, qui le dit, et sa propre clé", () => {
  const c = courrielDuRegistre({ prenom: null, etat: "ferme", siret: "732 829 320 00074", lien: "https://cause.fr/reglages/identite" });
  assert.equal(c.objet, "Le registre dit votre SIRET fermé");
  assert.match(c.texte, /^Bonjour,\n\nLe registre des entreprises dit fermé l'établissement du SIRET 732 829 320 00074\. Votre facture Cause attend celui de votre établissement ouvert\.\n\nVérifier dans Mon entreprise : /);
  assert.notEqual(cleDuRegistre("ferme", "73282932000074"), cleDuRegistre("inconnu", "73282932000074"));
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Les relances de la facture Cause : ${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
