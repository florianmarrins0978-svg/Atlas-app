import assert from "node:assert/strict";
import {
  accordADemander,
  accordAuPlanning,
  interventionPourLeClient,
  accordAttendu,
  attendreJusquAu,
  finDuDelai,
  jourDuTitre,
  type EnvoiPourLAccord,
} from "../src/lib/accord-avant-le-delai";

// ═══════════════════════════════════════════════════════════════════════════
// COMMENCER AVANT LA FIN DU DÉLAI — sa planche du 8 décembre 2026
// ═══════════════════════════════════════════════════════════════════════════
//
// Mme Aubry signe le 8 décembre, sans date. Son délai court jusqu'au 22 au
// soir (L221-19). Le patron la pose le jeudi 10 : la feuille s'ouvre. Il
// demande son accord : la ligne rouge paraît, et la question sur sa page.

let ok = 0;
function cas(nom: string, fn: () => void) {
  fn();
  ok++;
  console.log(`  ✓ ${nom}`);
}

// Midi à Paris : le jour de l'accord ne dépend pas du fuseau du serveur.
const SIGNEE: EnvoiPourLAccord = {
  reponse: "acceptee",
  responduAt: new Date("2026-12-08T11:00:00Z"),
  demarrageAnticipe: false,
  sousTraitance: false,
  poseSansAccordLe: null,
  accordDemandeLe: null,
  accordDemandePour: null,
  accordReponse: null,
};
const DEMANDEE: EnvoiPourLAccord = {
  ...SIGNEE,
  accordDemandeLe: new Date("2026-12-09T09:00:00Z"),
  accordDemandePour: "2026-12-10",
};

console.log("— finDuDelai : le jour que la feuille écrit —");

cas("signé le 8 décembre, le délai s'achève le 22", () => {
  assert.equal(finDuDelai(SIGNEE.responduAt as Date), "2026-12-22");
});

cas("signé à 0 h 30 à Paris, c'est encore le jour de Paris qui compte", () => {
  // 23 h 30 en temps universel le 7 : le 8 à Paris.
  assert.equal(finDuDelai(new Date("2026-12-07T23:30:00Z")), "2026-12-22");
});

console.log("— accordADemander : la feuille s'ouvre-t-elle ? —");

cas("posé le jeudi 10, dans son délai : oui", () => {
  assert.equal(accordADemander(SIGNEE, "2026-12-10"), true);
});

cas("posé le 22, dernier jour du délai : oui", () => {
  assert.equal(accordADemander(SIGNEE, "2026-12-22"), true);
});

cas("posé le 23, le délai est fini : non", () => {
  assert.equal(accordADemander(SIGNEE, "2026-12-23"), false);
});

cas("sans jour (retiré du planning) : non", () => {
  assert.equal(accordADemander(SIGNEE, null), false);
});

cas("un client en sous-traitance n'a pas de délai : non", () => {
  assert.equal(accordADemander({ ...SIGNEE, sousTraitance: true }, "2026-12-10"), false);
});

cas("un devis qui attend encore sa réponse ne passe pas par là : non", () => {
  assert.equal(accordADemander({ ...SIGNEE, reponse: null, responduAt: null }, "2026-12-10"), false);
});

cas("elle a déjà coché la case sur son lien : non, et pour tout jour", () => {
  const cochee = { ...SIGNEE, demarrageAnticipe: true };
  assert.equal(accordADemander(cochee, "2026-12-10"), false);
  assert.equal(accordADemander(cochee, "2026-12-15"), false);
});

cas("il a posé sans son accord : non, même déplacé ensuite", () => {
  const sans = { ...SIGNEE, poseSansAccordLe: new Date("2026-12-09T09:00:00Z") };
  assert.equal(accordADemander(sans, "2026-12-10"), false);
  assert.equal(accordADemander(sans, "2026-12-14"), false);
});

cas("sa demande est partie pour ce jour : non", () => {
  assert.equal(accordADemander(DEMANDEE, "2026-12-10"), false);
});

cas("déplacé à un AUTRE jour du délai pendant l'attente : oui, le message parlait du 10", () => {
  assert.equal(accordADemander(DEMANDEE, "2026-12-14"), true);
});

cas("déplacé après le délai pendant l'attente : non", () => {
  assert.equal(accordADemander(DEMANDEE, "2026-12-28"), false);
});

cas("elle a préféré attendre, il le repose dans le délai : oui, la question revient", () => {
  assert.equal(accordADemander({ ...DEMANDEE, accordReponse: "attendre" }, "2026-12-10"), true);
});

console.log("— accordAttendu : la ligne rouge, et la question sur sa page —");

cas("demande partie, sans réponse, le 9 : la ligne paraît", () => {
  assert.equal(accordAttendu(DEMANDEE, "2026-12-10", "2026-12-09"), true);
});

cas("le jour du chantier lui-même : encore", () => {
  assert.equal(accordAttendu(DEMANDEE, "2026-12-10", "2026-12-10"), true);
});

cas("le chantier commencé : elle se tait", () => {
  assert.equal(accordAttendu(DEMANDEE, "2026-12-10", "2026-12-11"), false);
});

cas("rien demandé : rien d'attendu", () => {
  assert.equal(accordAttendu(SIGNEE, "2026-12-10", "2026-12-09"), false);
});

cas("elle a confirmé : la ligne part", () => {
  const oui = { ...DEMANDEE, accordReponse: "oui" as const, demarrageAnticipe: true };
  assert.equal(accordAttendu(oui, "2026-12-10", "2026-12-09"), false);
});

cas("il continue sans son accord : la ligne part, et la question avec", () => {
  const sans = { ...DEMANDEE, poseSansAccordLe: new Date("2026-12-09T15:00:00Z") };
  assert.equal(accordAttendu(sans, "2026-12-10", "2026-12-09"), false);
});

cas("retiré du planning : sa page ne pose plus la question", () => {
  assert.equal(accordAttendu(DEMANDEE, null, "2026-12-09"), false);
});

cas("déplacé à un autre jour : plus rien n'est attendu pour celui-là", () => {
  assert.equal(accordAttendu(DEMANDEE, "2026-12-14", "2026-12-09"), false);
});

console.log("— attendreJusquAu : « après le 22 décembre » dans Sans date —");

cas("elle préfère attendre : jusqu'au 22", () => {
  assert.equal(attendreJusquAu({ ...DEMANDEE, accordReponse: "attendre" }, "2026-12-09"), "2026-12-22");
});

cas("le 23, la ligne reprend ses mots d'avant", () => {
  assert.equal(attendreJusquAu({ ...DEMANDEE, accordReponse: "attendre" }, "2026-12-23"), null);
});

cas("rien répondu : rien à dire", () => {
  assert.equal(attendreJusquAu(DEMANDEE, "2026-12-09"), null);
});

console.log("— accordAuPlanning : ce que le planning en écrit —");

const NOMMEE = { ...DEMANDEE, qui: "Mme Aubry" };

cas("posé le 10 et attendu : la ligne rouge, avec son nom et la fin du délai", () => {
  assert.deepEqual(accordAuPlanning(NOMMEE, "2026-12-10", "2026-12-09"), {
    etat: "attendu",
    fin: "2026-12-22",
    qui: "Mme Aubry",
  });
});

cas("elle préfère attendre, il est dans Sans date : « après le 22 »", () => {
  assert.deepEqual(accordAuPlanning({ ...NOMMEE, accordReponse: "attendre" }, null, "2026-12-09"), {
    etat: "attendre",
    fin: "2026-12-22",
    qui: "Mme Aubry",
  });
});

cas("elle préfère attendre, il l'a reposé après le 22 : rien", () => {
  assert.equal(accordAuPlanning({ ...NOMMEE, accordReponse: "attendre" }, "2026-12-28", "2026-12-09"), null);
});

cas("rien demandé : rien", () => {
  assert.equal(accordAuPlanning({ ...SIGNEE, qui: "Mme Aubry" }, "2026-12-10", "2026-12-09"), null);
});

console.log("— interventionPourLeClient : ce que dit sa page —");

cas("la demande court : la question, pour le jeudi 10, jusqu'au 22", () => {
  assert.deepEqual(interventionPourLeClient(DEMANDEE, "2026-12-10", "2026-12-09"), {
    etat: "question",
    jour: "2026-12-10",
    fin: "2026-12-22",
  });
});

cas("elle a confirmé : le jour du planning, pas celui du message", () => {
  const oui = { ...DEMANDEE, accordReponse: "oui" as const, demarrageAnticipe: true };
  assert.deepEqual(interventionPourLeClient(oui, "2026-12-10", "2026-12-09"), { etat: "confirme", jour: "2026-12-10" });
});

cas("elle préfère attendre, et le chantier est sans date : « après le 22 »", () => {
  const attendre = { ...DEMANDEE, accordReponse: "attendre" as const };
  assert.deepEqual(interventionPourLeClient(attendre, null, "2026-12-09"), { etat: "attendre", fin: "2026-12-22" });
});

cas("il continue sans son accord : sa page ne pose plus la question", () => {
  const sans = { ...DEMANDEE, poseSansAccordLe: new Date("2026-12-09T15:00:00Z") };
  assert.equal(interventionPourLeClient(sans, "2026-12-10", "2026-12-09"), null);
});

cas("rien demandé : sa page reste celle d'aujourd'hui", () => {
  assert.equal(interventionPourLeClient(SIGNEE, "2026-12-10", "2026-12-09"), null);
});

console.log("— jourDuTitre : le titre de la feuille —");

cas("« Commencer le jeudi 10 ? » : le jour et son numéro, sans le mois", () => {
  assert.equal(jourDuTitre("2026-12-10"), "jeudi 10");
});

cas("le premier du mois s'écrit « 1er »", () => {
  assert.equal(jourDuTitre("2026-12-01"), "mardi 1er");
});

console.log(`\n${ok} cas vérifiés.`);
