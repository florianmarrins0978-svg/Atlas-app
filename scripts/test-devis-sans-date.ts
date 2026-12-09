/**
 * UN DEVIS PART SANS DATE — sa demande du 8 décembre 2026, éprouvée sans base
 * ni navigateur.
 *
 * *« Problème pour le choix des dates à proposer au client, il faut pouvoir
 * envoyer un devis sans proposer de dates »*, puis son « très bien, tu peux
 * coder ça » devant la planche `appli/soignee/devis-sans-date.html`.
 *
 * Ce que la planche montre, une règle par cas :
 *
 *   - aucun jour touché, le devis part (zéro, une ou deux dates ; jamais trois) ;
 *   - l'interrupteur « Votre client peut proposer une date » décide : allumé,
 *     il choisit la sienne ; éteint, il n'a rien à choisir ;
 *   - le SMS ne promet ni « les dates proposées » qui n'existent pas, ni un
 *     choix de date quand il n'y en a aucun à faire ;
 *   - l'écran du devis parti et le planning disent « Envoyé sans date » ;
 *   - signé sans date, rien n'est « retenu » : la date reste à poser.
 *
 *   npx tsx scripts/test-devis-sans-date.ts
 */
import assert from "node:assert/strict";
import { nombreDeDatesRecevable, partiSansDate, sansDateAChoisir } from "../src/lib/dates-envoi";
import { aucunJourPropose, toucherUnJour } from "../src/lib/propositions-de-jours";
import { composerMessageClient } from "../src/lib/message-client";
import { etatEnvoiExplication, explicationDeLEnvoi, ceQueFaitLeClient } from "../src/lib/etat-envoi";
import { libelleAutreDate } from "../src/lib/libelle-dates";

let reussis = 0;
let echoues = 0;
function test(nom: string, verifier: () => void) {
  try {
    verifier();
    reussis++;
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echoues++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

console.log("=== Un devis qui part sans date ===\n");

// ── Combien de dates ─────────────────────────────────────────────────────
test("zéro, une ou deux dates passent ; trois jamais", () => {
  assert.equal(nombreDeDatesRecevable(0), true, "un envoi sans date doit partir");
  assert.equal(nombreDeDatesRecevable(1), true);
  assert.equal(nombreDeDatesRecevable(2), true);
  assert.equal(nombreDeDatesRecevable(3), false, "trois dates ont toujours été refusées");
  assert.equal(nombreDeDatesRecevable(-1), false);
});

test("un envoi est parti sans date quand il n'en propose aucune", () => {
  assert.equal(partiSansDate([]), true);
  assert.equal(partiSansDate(["2026-12-10"]), false);
});

test("sans date ET sans autre date permise, le client n'a rien à choisir", () => {
  assert.equal(sansDateAChoisir({ nombreDeDates: 0, autreDateAutorisee: false }), true);
  // Allumé, il peut encore proposer la sienne : il a quelque chose à choisir.
  assert.equal(sansDateAChoisir({ nombreDeDates: 0, autreDateAutorisee: true }), false);
  assert.equal(sansDateAChoisir({ nombreDeDates: 1, autreDateAutorisee: false }), false);
});

// ── La feuille d'envoi : quand le devis part-il sans date ? ──────────────
test("aucun jour touché : le devis part sans date", () => {
  assert.equal(aucunJourPropose({ propositions: [], secondeVoulue: false, active: 0 }), true, "agenda plein, rien de présélectionné");
  assert.equal(aucunJourPropose({ propositions: [[]], secondeVoulue: false, active: 0 }), true, "sa seule date décochée");
  assert.equal(aucunJourPropose({ propositions: [["2026-12-10"]], secondeVoulue: false, active: 0 }), false);
});

test("son seul jour décoché, la feuille dit « sans date »", () => {
  const apres = toucherUnJour({ propositions: [["2026-12-10"]], secondeVoulue: false, active: 0 }, "2026-12-10", 2);
  assert.equal(aucunJourPropose(apres), true, JSON.stringify(apres));
});

test("une proposition à moitié faite ne part pas sans date", () => {
  // Trois jours sur un chantier qui en prend quatre : il manque un jour, rien
  // ne part sans date pour autant.
  assert.equal(aucunJourPropose({ propositions: [["2026-12-10", "2026-12-11"]], secondeVoulue: false, active: 0 }), false);
});

test("« Vous proposez deux dates » allumé : ce n'est pas un envoi sans date", () => {
  assert.equal(aucunJourPropose({ propositions: [[]], secondeVoulue: true, active: 0 }), false);
});

// ── Le message qu'il reçoit ──────────────────────────────────────────────
const BASE = { clientNom: "Aubry", entrepriseNom: "Eden Nature", lien: "https://cause.fr/devis/x" };
const corps = (envoi: { autreDateAutorisee: boolean; sansDate: boolean }, modele?: string) =>
  composerMessageClient({ ...BASE, modele, envoi: { expireLe: "2027-01-22", ...envoi } }).corps;

test("sans date, interrupteur allumé : il choisit sa date, sans « les dates proposées »", () => {
  const m = corps({ autreDateAutorisee: true, sansDate: true });
  assert.ok(m.includes("Vous pouvez le consulter et choisir votre date d'intervention. Tout se fait"), m);
  assert.ok(!/dates proposées/.test(m), `aucune date n'est proposée : « ${m} »`);
});

test("sans date, interrupteur éteint : il consulte et accepte, rien d'autre", () => {
  const m = corps({ autreDateAutorisee: false, sansDate: true });
  assert.ok(m.includes("Vous pouvez le consulter et l'accepter. Tout se fait"), m);
  assert.ok(!/choisir votre date/.test(m), `il n'a aucune date à choisir : « ${m} »`);
});

test("avec des dates, le message ne change pas d'un mot", () => {
  const m = corps({ autreDateAutorisee: true, sansDate: false });
  assert.ok(m.includes("choisir votre date d'intervention. Et si aucune des dates proposées"), m);
  assert.ok(corps({ autreDateAutorisee: false, sansDate: false }).includes("choisir votre date d'intervention. Tout se fait"));
});

test("une phrase qu'il a réécrite reste la sienne", () => {
  const sien = "Bonjour [client], voici votre [document], on en parle demain. [lien]\n\n[validite]";
  assert.ok(corps({ autreDateAutorisee: false, sansDate: true }, sien).includes("on en parle demain."));
});

// ── Ce que l'appli lui dit ensuite ───────────────────────────────────────
const sansDateEteint = { datesProposees: [], autreDateAutorisee: false, dateRetenue: null };

test("devis parti sans date, interrupteur éteint : « Envoyé sans date »", () => {
  assert.equal(explicationDeLEnvoi("en_attente", sansDateEteint), "Envoyé sans date. Le chantier attend sa réponse.");
  assert.equal(ceQueFaitLeClient({ envoiNombreDeDates: 0, envoiAutreDateAutorisee: false }), "Envoyé sans date");
});

test("devis parti sans date, interrupteur allumé : il choisit sa date, comme avant", () => {
  const allume = { ...sansDateEteint, autreDateAutorisee: true };
  assert.equal(explicationDeLEnvoi("en_attente", allume), etatEnvoiExplication.en_attente);
  assert.equal(ceQueFaitLeClient({ envoiNombreDeDates: 0, envoiAutreDateAutorisee: true }), "Il choisit sa date");
});

test("signé sans date, la date n'est pas « retenue » : elle reste à poser", () => {
  const m = explicationDeLEnvoi("accepte", sansDateEteint);
  assert.notEqual(m, etatEnvoiExplication.accepte, "« La date est retenue » serait faux");
  assert.equal(m, "Le client a accepté. La date reste à poser au planning.");
});

// Vu sur l'accueil figé le 8 décembre 2026 : la carte et l'écran du devis
// disaient encore « La date reste à poser » une fois le chantier posé.
test("signé sans date puis posé au planning, la date n'est plus « à poser »", () => {
  const m = explicationDeLEnvoi("accepte", sansDateEteint, "2026-12-10");
  assert.equal(m, "Le client a accepté. La date est posée au planning.");
});

test("avec des dates, rien ne change", () => {
  const avec = { datesProposees: ["2026-12-10"], autreDateAutorisee: false, dateRetenue: "2026-12-10" };
  assert.equal(explicationDeLEnvoi("en_attente", avec), etatEnvoiExplication.en_attente);
  assert.equal(explicationDeLEnvoi("accepte", avec), etatEnvoiExplication.accepte);
  assert.equal(explicationDeLEnvoi("en_attente", null), etatEnvoiExplication.en_attente);
  assert.equal(ceQueFaitLeClient({ envoiNombreDeDates: 1, envoiAutreDateAutorisee: false }), "Il choisit sa date");
  // Un chantier lu sans ces deux champs : ce que le planning disait toujours.
  assert.equal(ceQueFaitLeClient({}), "Il choisit sa date");
});

// ── La page du client ────────────────────────────────────────────────────
test("sans date proposée, le client lit « Je propose une date »", () => {
  assert.equal(libelleAutreDate(0), "Je propose une date");
});

console.log(`\n${echoues === 0 ? "✅" : "❌"} ${reussis} réussi(s), ${echoues} échoué(s)`);
process.exit(echoues === 0 ? 0 : 1);
