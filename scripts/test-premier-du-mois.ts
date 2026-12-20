// « 1er août », jamais « 1 août » : une seule écriture du jour.
//
// `src/lib/jour.ts` le disait depuis août : *« le premier du mois est le seul
// ordinal en français ; sur un devis, cette faute se remarque »*. Mais dix-neuf
// endroits écrivaient la date par `toLocaleDateString`, qui ne connaît pas
// l'ordinal (« samedi 1 août 2026 »), et cinq la recomposaient à la main avec
// leur propre table des mois, sans l'ordinal non plus. Le défaut relevé était
// « du 1 au 5 mars » sur les absences (`TODO.md`, trouvaille 15 de la revue
// du lot des petits défauts) : il était partout.
//
// Ce fichier tient deux choses : chaque porte qui écrit une date pour lui le
// fait au premier du mois avec l'ordinal ; et aucune écriture de date à côté
// de `jour.ts` ne revient dans `src/` (la lecture du code, partie 2).

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { duJourAuJour, jourDeLettre, jourEtMois, jourIso, jourSansAnnee, moisDuJour, moisEnTitre, numeroDuJour } from "../src/lib/jour";
import { titreDeLaPeriode } from "../src/lib/periode";
import { libellePeriode as libellePeriodeTva, libelleCourt } from "../src/server/periode-tva";
import { libelleTrimestre, trimestre } from "../src/server/trimestre";
import { courrielDePreavis } from "../src/lib/acceptation-documents";
import { enregistreLe, quandEnregistre, resumeDuDossier } from "../src/lib/arrosage/mots-des-dossiers";
import { remarquesSurLAttestation } from "../src/lib/attestation-lue";
import { courrielAvantEffacement, ligneDuChoix } from "../src/lib/fermeture-compte";
import { courrielDeMiseEnDemeure, dateDeCoupure } from "../src/lib/impaye";
import { rappelDePrix } from "../src/lib/lecons-prix";
import { jourLisibleCourt } from "../src/lib/mois";
import { phraseDuJourSansZone } from "../src/lib/zones-deplacement";
import { jourEnLettres, jourEtMoisEnLettres } from "../src/lib/abonnements";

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

console.log("=== 1. Chaque porte écrit « 1er » au premier du mois ===\n");

cas("la règle elle-même : le jour seul, le jour et le mois, la date entière, le jour de semaine", () => {
  assert.equal(numeroDuJour("2026-03-01"), "1er");
  assert.equal(numeroDuJour("2026-03-05"), "5");
  assert.equal(jourEtMois("2026-08-01"), "1er août");
  assert.equal(jourDeLettre("2026-08-01"), "1er août 2026");
  assert.equal(jourSansAnnee("2026-08-01"), "samedi 1er août");
  assert.equal(jourSansAnnee("2026-08-20"), "jeudi 20 août");
});

cas("un instant se lit à l'heure de Paris : 23 h 30 en temps universel le 31 juillet, c'est le 1er août", () => {
  assert.equal(jourIso(new Date("2026-07-31T23:30:00Z")), "2026-08-01");
  assert.equal(jourDeLettre(jourIso(new Date("2026-07-31T23:30:00Z"))), "1er août 2026");
  // Le fuseau d'un autre se donne : l'accusé de réception se lit dans celui du client.
  assert.equal(jourIso(new Date("2026-08-01T02:00:00Z"), "America/Martinique"), "2026-07-31");
});

cas("une absence, une semaine du planning : « du 1er au 5 mars », « le 1er août », « du 26 octobre au 1er novembre »", () => {
  // La même phrase pour les deux depuis le 19 décembre 2026 : le titre de la
  // semaine du planning avait son propre quantième et ses propres mois.
  assert.equal(duJourAuJour("2026-03-01", "2026-03-05"), "du 1er au 5 mars");
  assert.equal(duJourAuJour("2026-08-01", "2026-08-01"), "le 1er août");
  assert.equal(duJourAuJour("2026-02-27", "2026-03-01"), "du 27 février au 1er mars");
  assert.equal(duJourAuJour("2026-09-08", "2026-09-12"), "du 8 au 12 septembre");
  assert.equal(duJourAuJour("2026-10-26", "2026-11-01"), "du 26 octobre au 1er novembre");
});

cas("le titre d'une période : « Aucune fiche signée le 1er septembre 2026 »", () => {
  // Il écrivait « 1 septembre 2026 » : sa propre table des mois, son propre jour.
  assert.equal(titreDeLaPeriode("2026-09-01"), "1er septembre 2026");
  assert.equal(titreDeLaPeriode("2026-09-22"), "22 septembre 2026");
  assert.equal(titreDeLaPeriode("2026-09"), "Septembre 2026");
  assert.equal(titreDeLaPeriode("2026"), "2026");
  // Le titre d'un mois, écrit une fois (`moisEnTitre`), quelle que soit sa forme.
  assert.equal(moisEnTitre("2026-08"), "Août 2026");
  assert.equal(moisEnTitre("2026-08-01"), "Août 2026");
  assert.equal(moisEnTitre({ annee: 2026, mois: 7 }), "Août 2026");
  assert.equal(moisEnTitre("2026-13"), "");
});

cas("la période de TVA : « Août 2026 », « 1er trimestre 2026 », comme le trimestre du relevé", () => {
  assert.equal(libellePeriodeTva({ periodicite: "mensuelle", annee: 2026, numero: 8, debut: "2026-08-01", fin: "2026-08-31" }), "Août 2026");
  assert.equal(libellePeriodeTva({ periodicite: "trimestrielle", annee: 2026, numero: 1, debut: "2026-01-01", fin: "2026-03-31" }), libelleTrimestre(trimestre(2026, 1)));
  assert.equal(libelleTrimestre(trimestre(2026, 1)), "1er trimestre 2026");
  assert.equal(libelleTrimestre(trimestre(2026, 3)), "3e trimestre 2026");
  assert.equal(libelleCourt("mensuelle", 8), "Août");
  assert.equal(libelleCourt("trimestrielle", 1), "1er trimestre");
});

cas("le planning : « Samedi 1er août », la ligne d'un jour sans zone aussi", () => {
  assert.equal(jourLisibleCourt("2026-08-01"), "Samedi 1er août");
  assert.equal(jourLisibleCourt("2026-08-20"), "Jeudi 20 août");
  assert.equal(
    phraseDuJourSansZone({ jour: "2026-08-01", case: null, chantier: null, km: null, depot: false, raison: "adresse non située" }),
    "Samedi 1er août, adresse non située"
  );
});

cas("l'abonnement, lu au jour du patron : « 2 janvier 2026 » à minuit et demie, « 1er décembre »", () => {
  assert.equal(jourEnLettres(new Date("2026-01-01T23:30:00Z")), "2 janvier 2026");
  assert.equal(jourEnLettres(new Date("2026-01-01T10:00:00Z")), "1er janvier 2026");
  assert.equal(jourEtMoisEnLettres(new Date("2026-12-01T00:00:00Z")), "1er décembre");
});

cas("le préavis des conditions, la mise en demeure, la fermeture du compte", () => {
  const preavis = courrielDePreavis({ titre: "Conditions générales", enVigueurLe: new Date("2026-08-01T10:00:00Z") });
  assert.match(preavis.texte, /entre en vigueur le 1er août 2026\./);
  const miseEnDemeureLe = new Date("2026-07-17T10:00:00Z");
  assert.equal(jourIso(dateDeCoupure(miseEnDemeureLe)), "2026-08-01", "la coupure tombe bien le premier");
  assert.match(courrielDeMiseEnDemeure({ montantTtc: 30, miseEnDemeureLe }).texte, /d'ici le 1er août 2026,/);
  const effacementLe = new Date("2026-08-01T10:00:00Z");
  assert.equal(ligneDuChoix("effacer", effacementLe), "Effacées le 1er août 2026. Téléchargez-les avant.");
  assert.match(courrielAvantEffacement(effacementLe, null).objet, /le 1er août 2026$/);
});

cas("l'attestation décennale expirée, le rappel de prix", () => {
  const r = remarquesSurLAttestation({ estAttestationDecennale: true, assureur: "AXA", finValidite: "2026-08-01" }, "AXA", "2026-09-10");
  assert.ok(r.some((x) => x.libelle === "Votre attestation décennale a expiré le 1er août 2026"), JSON.stringify(r));
  const rappel = rappelDePrix([{ prix: "120", constateLe: new Date("2026-08-01T10:00:00Z"), libelle: "Taille de haie" }]);
  assert.ok(rappel);
  assert.match(rappel.phrase, /le 1er août,/);
});

cas("les dossiers d'arrosage : « 1 plan, le 1er août 2026 »", () => {
  const le = new Date("2026-08-01T07:41:00Z");
  const plusTard = new Date("2026-09-10T10:00:00Z");
  assert.equal(resumeDuDossier(1, le, plusTard), "1 plan, le 1er août 2026");
  assert.equal(quandEnregistre(le, plusTard), "1er août 2026, 9 h 41");
  assert.equal(enregistreLe(le, plusTard), "Enregistré le 1er août 2026 à 9 h 41");
});

console.log("\n=== 2. Aucune date ne s'écrit à côté de jour.ts ===\n");

const RACINE = path.join(__dirname, "..");
const fichiers = execFileSync("git", ["ls-files", "src/*.ts", "src/*.tsx"], { cwd: RACINE, encoding: "utf8" })
  .split("\n")
  .filter((f) => f && !f.startsWith("src/app/design/"));

cas("aucun toLocale… ne compose un jour et son mois (« 1 août »)", () => {
  // Le jour en chiffre (`day: "numeric"`) ou une date longue (`dateStyle`) :
  // c'est ce qui écrit « 1 août ». Le mois seul (« août 2026 ») ou la date en
  // chiffres (« 01/08 ») n'ont pas d'ordinal et restent permis.
  const motif = /(toLocaleDateString|toLocaleString|DateTimeFormat)\(\s*"fr(-FR)?"\s*,\s*\{([^}]*)\}/g;
  const trouves: string[] = [];
  for (const f of fichiers) {
    const s = readFileSync(path.join(RACINE, f), "utf8");
    for (const m of s.matchAll(motif)) {
      if (/day:\s*"numeric"|dateStyle:\s*"(long|full|medium)"/.test(m[3])) {
        trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
      }
    }
  }
  assert.deepEqual(trouves, [], "écrire la date par jour.ts (jourEtMois, jourDeLettre, jourSansAnnee)");
});

cas("aucune date ne se recompose à la main depuis getDate() et une table des mois", () => {
  const motif = /\$\{\s*\w+\.get(UTC)?Date\(\)\s*\}\s+\$\{\s*\w+\[/g;
  const trouves: string[] = [];
  for (const f of fichiers) {
    const s = readFileSync(path.join(RACINE, f), "utf8");
    for (const m of s.matchAll(motif)) trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
  }
  assert.deepEqual(trouves, [], "écrire la date par jour.ts");
});

cas("une seule table des mois : celle de jour.ts", () => {
  // Sept tables écrites à la main le 19 décembre 2026 ; l'une, celle du titre
  // d'une période, composait « 1 septembre 2026 » sans l'ordinal.
  const trouves = fichiers.filter(
    (f) => f !== "src/lib/jour.ts" && /"janvier",\s*"février"/.test(readFileSync(path.join(RACINE, f), "utf8"))
  );
  assert.deepEqual(trouves, [], "prendre MOIS_LONGS de jour.ts");
});

cas("une seule table des mois abrégés : celle de jour.ts", () => {
  // Trois copies de « janv., févr. » restaient le 20 décembre 2026, dont celle
  // de l'abonnement, qui lisait son carré d'échéance en temps universel.
  const trouves = fichiers.filter(
    (f) => f !== "src/lib/jour.ts" && /"janv\.",\s*"févr\."/.test(readFileSync(path.join(RACINE, f), "utf8"))
  );
  assert.deepEqual(trouves, [], "prendre MOIS_ABREGES de jour.ts");
});

cas("aucune copie du quantième : « 1er » s'écrit par jour.ts, « 1er trimestre » par trimestre.ts", () => {
  const motif = /===\s*1\s*\?\s*"1er"/g;
  const trouves: string[] = [];
  for (const f of fichiers) {
    if (f === "src/lib/jour.ts" || f === "src/server/trimestre.ts") continue;
    const s = readFileSync(path.join(RACINE, f), "utf8");
    for (const m of s.matchAll(motif)) trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
  }
  assert.deepEqual(trouves, [], "écrire le jour par jour.ts (jourEtMois, numeroDuJour, duJourAuJour)");
});

cas("un mois s'écrit par jour.ts : ni par le navigateur, ni avec une capitale posée à côté", () => {
  // Neuf titres de mois se composaient à part le 19 décembre 2026, dont deux par
  // `toLocaleDateString` (le calendrier, les crédits IA) : `moisEtAnnee`,
  // `moisEnTitre`.
  const motifs = [/month:\s*"long"/g, /MOIS_LONGS\[[^\]]+\][^;\n]*\.(?:toUpperCase|toLocaleUpperCase)\(/g];
  const trouves: string[] = [];
  for (const f of fichiers) {
    if (f === "src/lib/jour.ts") continue;
    const s = readFileSync(path.join(RACINE, f), "utf8");
    for (const motif of motifs) {
      for (const m of s.matchAll(motif)) trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
    }
  }
  assert.deepEqual(trouves, [], "écrire le mois par jour.ts (moisEtAnnee, moisEnTitre)");
});

// « 1ᵉʳ » ou « 1er » : sa décision (`TODO.md`, « à lui, 1 »). Ces deux fichiers
// gardent leur quantième jusque-là ; le jour où ils écrivent comme jour.ts, ils
// sortent de cette liste, et le cas le rappelle.
const A_SA_DECISION = ["src/lib/jours-travailles.ts", "src/lib/pour-mon-comptable.ts"];

cas("le nom d'un mois se lit par moisDuJour : aucune autre lecture de la table par une date", () => {
  // `moisSeul` (les terminés), `duMois` (l'envoi des dates) et l'écran des
  // dates du mois relisaient chacun la table par le mois d'une date, le
  // 19 décembre 2026 ; `moisSeul` composait « Facturé le 1 août ».
  assert.equal(moisDuJour("2026-08-01"), "août");
  assert.equal(moisDuJour("2026-08"), "août");
  assert.equal(moisDuJour("2026-13"), "");
  assert.equal(moisDuJour(""), "");
  const trouves: string[] = [];
  for (const f of fichiers) {
    if (f === "src/lib/jour.ts" || A_SA_DECISION.includes(f)) continue;
    const s = readFileSync(path.join(RACINE, f), "utf8");
    for (const m of s.matchAll(/MOIS_LONGS\[\s*Number\(/g)) trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
  }
  assert.deepEqual(trouves, [], "lire le nom du mois par moisDuJour");
});

cas("aucun jour ne se compose avec le nom d'un mois hors de jour.ts (« 1 août » lu à voix haute)", () => {
  const motifs = [
    /\$\{(?![^{}]*MOIS)[^{}]*\}\s+\$\{[^{}]*\b(?:MOIS\w*|NOMS_DES_MOIS)\[/g,
    /(?<![$\w])\{(?!\/\*)(?![^{}]*MOIS)[^{}]*\}\s+\{[^{}]*\b(?:MOIS\w*|NOMS_DES_MOIS)\[/g,
  ];
  const trouves: string[] = [];
  for (const f of fichiers) {
    if (f === "src/lib/jour.ts" || A_SA_DECISION.includes(f)) continue;
    const s = readFileSync(path.join(RACINE, f), "utf8");
    for (const motif of motifs) {
      for (const m of s.matchAll(motif)) trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
    }
  }
  assert.deepEqual(trouves, [], "écrire le jour par jour.ts");
  for (const f of A_SA_DECISION) {
    assert.ok(readFileSync(path.join(RACINE, f), "utf8").includes("1ᵉʳ"), `${f} écrit comme jour.ts : le retirer de A_SA_DECISION`);
  }
});

console.log(echecs === 0 ? "\nLe premier du mois : vert." : `\n${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
