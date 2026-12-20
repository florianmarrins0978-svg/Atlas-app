// « 1ᵉʳ août », jamais « 1 août » : une seule écriture du jour. « 1ᵉʳ » plutôt
// que « 1er » : sa décision du 20 décembre 2026 (« le 2eme »).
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
import { dateAbregee, duJourAuJour, duJourAuJourEnEntier, heureDite, jourCourt, jourDeLettre, jourEtMois, jourEtMoisEnChiffres, jourIso, jourNumerique, jourDeLaSemaine, jourEnCarre, jourSansAnnee, moisDuJour, moisEnTitre, numeroDuJour, rangEcrit } from "../src/lib/jour";
import { periodeDuDossier } from "../src/lib/acces-comptable";
import { pieceDuBilan } from "../src/lib/pieces-de-l-assistant";
import { periodeEnLettres } from "../src/lib/contrats-entretien";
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
import { normaliserCaractere, normaliserEnMots, normaliserPourRecherche } from "../src/lib/recherche-client";
import { piecesQuiRepondent } from "../src/lib/recherche-piece";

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

console.log("=== 1. Chaque porte écrit « 1ᵉʳ » au premier du mois ===\n");

cas("la règle elle-même : le jour seul, le jour et le mois, la date entière, le jour de semaine", () => {
  assert.equal(numeroDuJour("2026-03-01"), "1ᵉʳ");
  assert.equal(numeroDuJour("2026-03-05"), "5");
  assert.equal(jourEtMois("2026-08-01"), "1ᵉʳ août");
  assert.equal(jourDeLettre("2026-08-01"), "1ᵉʳ août 2026");
  assert.equal(jourSansAnnee("2026-08-01"), "samedi 1ᵉʳ août");
  assert.equal(jourSansAnnee("2026-08-20"), "jeudi 20 août");
});

cas("un instant se lit à l'heure de Paris : 23 h 30 en temps universel le 31 juillet, c'est le 1ᵉʳ août", () => {
  assert.equal(jourIso(new Date("2026-07-31T23:30:00Z")), "2026-08-01");
  assert.equal(jourDeLettre(jourIso(new Date("2026-07-31T23:30:00Z"))), "1ᵉʳ août 2026");
  // Le fuseau d'un autre se donne : l'accusé de réception se lit dans celui du client.
  assert.equal(jourIso(new Date("2026-08-01T02:00:00Z"), "America/Martinique"), "2026-07-31");
});

cas("une absence, une semaine du planning : « du 1ᵉʳ au 5 mars », « le 1ᵉʳ août », « du 26 octobre au 1ᵉʳ novembre »", () => {
  // La même phrase pour les deux depuis le 19 décembre 2026 : le titre de la
  // semaine du planning avait son propre quantième et ses propres mois.
  assert.equal(duJourAuJour("2026-03-01", "2026-03-05"), "du 1ᵉʳ au 5 mars");
  assert.equal(duJourAuJour("2026-08-01", "2026-08-01"), "le 1ᵉʳ août");
  assert.equal(duJourAuJour("2026-02-27", "2026-03-01"), "du 27 février au 1ᵉʳ mars");
  assert.equal(duJourAuJour("2026-09-08", "2026-09-12"), "du 8 au 12 septembre");
  assert.equal(duJourAuJour("2026-10-26", "2026-11-01"), "du 26 octobre au 1ᵉʳ novembre");
});

cas("la période d'un document : « Du 1ᵉʳ novembre 2026 au 30 novembre 2026 », un seul jour écrit une fois", () => {
  // Quatorze écritures la recomposaient le 20 décembre 2026 ; un
  // dossier arrêté le lendemain du précédent s'y lisait « du 1er décembre 2026
  // au 1er décembre 2026 ».
  assert.equal(duJourAuJourEnEntier("2026-11-01", "2026-11-30"), "du 1ᵉʳ novembre 2026 au 30 novembre 2026");
  assert.equal(duJourAuJourEnEntier("2026-12-01", "2026-12-01"), "du 1ᵉʳ décembre 2026");
  assert.equal(periodeDuDossier({ du: "2026-11-01", au: "2026-11-30" }), "Du 1ᵉʳ novembre 2026 au 30 novembre 2026");
  assert.equal(periodeDuDossier({ du: "2026-12-01", au: "2026-12-01" }), "Du 1ᵉʳ décembre 2026");
  assert.equal(periodeEnLettres({ debut: "2027-03-01", dureeMois: 12 }), "Du 1ᵉʳ mars 2027 au 29 février 2028");
});

cas("la date en abrégé et en chiffres : « 1ᵉʳ déc. 2026 », « 05/10 », « 20/12/2026 »", () => {
  // La fiche d'un client écrivait « 1 déc. 2026 » avec sa propre écriture du
  // jour, et huit fichiers recomposaient « 20/12/2026 », le 20 décembre 2026.
  assert.equal(dateAbregee("2026-12-01"), "1ᵉʳ déc. 2026");
  assert.equal(dateAbregee("2025-10-02"), "2 oct. 2025");
  assert.equal(dateAbregee("2026-13-01"), "2026-13-01");
  assert.equal(jourEtMoisEnChiffres("2026-10-05"), "05/10");
  assert.equal(jourNumerique("2026-12-20"), "20/12/2026");
  assert.equal(jourCourt("2026-09-11", "2026-12-20"), "11/09");
  assert.equal(jourCourt("2025-09-11", "2026-12-20"), "11/09/2025");
  assert.equal(jourCourt("2026-09", "2026-12-20"), "2026-09");
});

cas("le titre d'une période : « Aucune fiche signée le 1ᵉʳ septembre 2026 »", () => {
  // Il écrivait « 1 septembre 2026 » : sa propre table des mois, son propre jour.
  assert.equal(titreDeLaPeriode("2026-09-01"), "1ᵉʳ septembre 2026");
  assert.equal(titreDeLaPeriode("2026-09-22"), "22 septembre 2026");
  assert.equal(titreDeLaPeriode("2026-09"), "Septembre 2026");
  assert.equal(titreDeLaPeriode("2026"), "2026");
  // Le titre d'un mois, écrit une fois (`moisEnTitre`), quelle que soit sa forme.
  assert.equal(moisEnTitre("2026-08"), "Août 2026");
  assert.equal(moisEnTitre("2026-08-01"), "Août 2026");
  assert.equal(moisEnTitre({ annee: 2026, mois: 7 }), "Août 2026");
  assert.equal(moisEnTitre("2026-13"), "");
});

cas("la période de TVA : « Août 2026 », « 1ᵉʳ trimestre 2026 », comme le trimestre du relevé", () => {
  assert.equal(libellePeriodeTva({ periodicite: "mensuelle", annee: 2026, numero: 8, debut: "2026-08-01", fin: "2026-08-31" }), "Août 2026");
  assert.equal(libellePeriodeTva({ periodicite: "trimestrielle", annee: 2026, numero: 1, debut: "2026-01-01", fin: "2026-03-31" }), libelleTrimestre(trimestre(2026, 1)));
  assert.equal(libelleTrimestre(trimestre(2026, 1)), "1ᵉʳ trimestre 2026");
  assert.equal(libelleTrimestre(trimestre(2026, 3)), "3ᵉ trimestre 2026");
  assert.equal(libelleCourt("mensuelle", 8), "Août");
  assert.equal(libelleCourt("trimestrielle", 1), "1ᵉʳ trimestre");
});

cas("le planning : « Samedi 1ᵉʳ août », la ligne d'un jour sans zone aussi", () => {
  assert.equal(jourLisibleCourt("2026-08-01"), "Samedi 1ᵉʳ août");
  assert.equal(jourLisibleCourt("2026-08-20"), "Jeudi 20 août");
  assert.equal(
    phraseDuJourSansZone({ jour: "2026-08-01", case: null, chantier: null, km: null, depot: false, raison: "adresse non située" }),
    "Samedi 1ᵉʳ août, adresse non située"
  );
});

cas("l'abonnement, lu au jour du patron : « 2 janvier 2026 » à minuit et demie, « 1ᵉʳ décembre »", () => {
  assert.equal(jourEnLettres(new Date("2026-01-01T23:30:00Z")), "2 janvier 2026");
  assert.equal(jourEnLettres(new Date("2026-01-01T10:00:00Z")), "1ᵉʳ janvier 2026");
  assert.equal(jourEtMoisEnLettres(new Date("2026-12-01T00:00:00Z")), "1ᵉʳ décembre");
});

cas("le préavis des conditions, la mise en demeure, la fermeture du compte", () => {
  const preavis = courrielDePreavis({ titre: "Conditions générales", enVigueurLe: new Date("2026-08-01T10:00:00Z") });
  assert.match(preavis.texte, /entre en vigueur le 1ᵉʳ août 2026\./);
  const miseEnDemeureLe = new Date("2026-07-17T10:00:00Z");
  assert.equal(jourIso(dateDeCoupure(miseEnDemeureLe)), "2026-08-01", "la coupure tombe bien le premier");
  assert.match(courrielDeMiseEnDemeure({ montantTtc: 30, miseEnDemeureLe }).texte, /d'ici le 1ᵉʳ août 2026,/);
  const effacementLe = new Date("2026-08-01T10:00:00Z");
  assert.equal(ligneDuChoix("effacer", effacementLe), "Effacées le 1ᵉʳ août 2026. Téléchargez-les avant.");
  assert.match(courrielAvantEffacement(effacementLe, null).objet, /le 1ᵉʳ août 2026$/);
});

cas("l'attestation décennale expirée, le rappel de prix", () => {
  const r = remarquesSurLAttestation({ estAttestationDecennale: true, assureur: "AXA", finValidite: "2026-08-01" }, "AXA", "2026-09-10");
  assert.ok(r.some((x) => x.libelle === "Votre attestation décennale a expiré le 1ᵉʳ août 2026"), JSON.stringify(r));
  const rappel = rappelDePrix([{ prix: "120", constateLe: new Date("2026-08-01T10:00:00Z"), libelle: "Taille de haie" }]);
  assert.ok(rappel);
  assert.match(rappel.phrase, /le 1ᵉʳ août,/);
});

cas("les dossiers d'arrosage : « 1 plan, le 1ᵉʳ août 2026 »", () => {
  const le = new Date("2026-08-01T07:41:00Z");
  const plusTard = new Date("2026-09-10T10:00:00Z");
  assert.equal(resumeDuDossier(1, le, plusTard), "1 plan, le 1ᵉʳ août 2026");
  assert.equal(quandEnregistre(le, plusTard), "1ᵉʳ août 2026, 9 h 41");
  assert.equal(enregistreLe(le, plusTard), "Enregistré le 1ᵉʳ août 2026 à 9 h 41");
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

cas("aucune date ni heure ne s'écrit par le navigateur : jour.ts, dans le fuseau du patron", () => {
  // La revue du 20 décembre 2026 : « le 20/12/2026 » écrit par l'appareil ou
  // par le serveur (cinq endroits, dont deux côté serveur à l'heure
  // universelle), deux tables des jours de la semaine, le carré de l'accueil lu
  // à l'heure du serveur, cinq écritures de l'heure et une sixième à l'heure
  // universelle (« Dernier essai : 09:05 »).
  assert.equal(jourDeLaSemaine("2026-08-01"), "samedi");
  assert.deepEqual(jourEnCarre("2026-12-01"), { jour: 1, mois: "déc." });
  assert.equal(jourEnCarre("2026-13-01"), null);
  assert.deepEqual(jourEnCarre(new Date("2026-11-30T23:30:00Z")), { jour: 1, mois: "déc." }, "le carré d'un instant est celui du jour du patron");
  assert.equal(heureDite(new Date("2026-12-20T08:05:00Z")), "9 h 05");
  assert.equal(heureDite(new Date("2026-07-20T22:41:00Z")), "0 h 41", "l'heure d'été de Paris");
  const motifs = [
    /\.(?:toLocaleDateString|toLocaleTimeString)\(/g,
    /\bweekday:\s*"/g,
    /DateTimeFormat\(\s*"fr(?:-FR)?"[^)]*\{[^}]*\bminute:/g,
    // Le carré d'une rangée ; la case d'un calendrier (`mois.ts`) compte ses
    // jours, elle n'écrit pas une date.
    /\{\s*(?:\w+\s*\?\s*)?Number\(\w+(?:\.\w+)?\.slice\(8,\s*10\)\)|String\(\s*\w+\.get(?:UTC)?Date\(\)\s*\)/g,
  ];
  const trouves: string[] = [];
  for (const f of fichiers) {
    if (f === "src/lib/jour.ts") continue;
    const s = readFileSync(path.join(RACINE, f), "utf8");
    for (const motif of motifs) {
      for (const m of s.matchAll(motif)) trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
    }
  }
  assert.deepEqual(trouves, [], "écrire par jour.ts (jourNumerique, jourDeLaSemaine, jourEnCarre, heureDite)");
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

cas("aucune copie du rang : « 1ᵉʳ », « 2ᵉ » s'écrivent par rangEcrit (jour.ts)", () => {
  // Cinq copies le 20 décembre 2026 : le quantième des jours travaillés et du
  // comptable, le trimestre du serveur, le rang d'un jour envoyé au client
  // (`i === 0 ? "er" : "e"`), et jour.ts lui-même.
  const motif = /===\s*[01]\s*\?\s*"(?:1er|1ᵉʳ|er|ᵉʳ)"/g;
  const trouves: string[] = [];
  for (const f of fichiers) {
    if (f === "src/lib/jour.ts") continue;
    const s = readFileSync(path.join(RACINE, f), "utf8");
    for (const m of s.matchAll(motif)) trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
  }
  assert.deepEqual(trouves, [], "écrire le rang par rangEcrit (jour.ts)");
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
    if (f === "src/lib/jour.ts") continue;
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
    if (f === "src/lib/jour.ts") continue;
    const s = readFileSync(path.join(RACINE, f), "utf8");
    for (const motif of motifs) {
      for (const m of s.matchAll(motif)) trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
    }
  }
  assert.deepEqual(trouves, [], "écrire le jour par jour.ts");
});

cas("aucun rang écrit à la main dans un texte du code : « 1ᵉʳ », « 1ʳᵉ », « 2ᵉ », sa décision du 20 décembre 2026", () => {
  // Le papier écrit « 1er » de lui-même (`EXPOSANTS`, `texte-pdf.ts`) : le code
  // n'a qu'une écriture. Les commentaires datent ses décisions et restent. La
  // revue du 20 décembre 2026 a trouvé « 1re proposition » et « 2e
  // proposition » sur la carte même où les jours écrivaient « 1ᵉʳ jour ».
  assert.equal(rangEcrit(1), "1ᵉʳ");
  assert.equal(rangEcrit(1, "feminin"), "1ʳᵉ");
  assert.equal(rangEcrit(2, "feminin"), "2ᵉ");
  const sansCommentaires = (s: string) =>
    s.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")).replace(/(^|\s)\/\/[^\n]*/g, "$1");
  const trouves: string[] = [];
  for (const f of fichiers) {
    const s = sansCommentaires(readFileSync(path.join(RACINE, f), "utf8"));
    for (const m of s.matchAll(/\b(?:1er|1re|1ère|1ere|\d+(?:e|ème|eme|ième|ieme))\b(?=\s+[a-zà-ÿ])|\b1er\b/g))
      trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
  }
  assert.deepEqual(trouves, [], "écrire le rang par rangEcrit (jour.ts)");
});

cas("il tape « 1er », l'appli écrit « 1ᵉʳ » : la loupe et le mode d'emploi les confondent", () => {
  // Le 20 décembre 2026, en regardant la fiche d'un client : « 1er octobre » ne
  // trouvait plus la fiche d'entretien du 1ᵉʳ octobre. La normalisation séparait
  // les accents (NFD) sans replier les lettres en exposant, qu'un clavier de
  // téléphone ne tape pas.
  assert.equal(normaliserPourRecherche("1ᵉʳ oct. 2026"), "1er oct 2026");
  assert.equal([..."1ᵉʳ"].map(normaliserCaractere).join(""), "1er", "le surlignage suit la recherche");
  const fiche = { id: "f", titre: dateAbregee("2026-10-01"), jour: "2026-10-01", precision: "2 prestations", href: "/entretien/a", format: "page" as const, objet: "Tonte" };
  assert.deepEqual(piecesQuiRepondent([fiche], "1er octobre", "Costa").map((p) => p.id), ["f"], "« 1er octobre » ne trouve pas la fiche du 1ᵉʳ octobre");
  assert.equal(normaliserEnMots("du 1ᵉʳ janvier au 31 mars"), "du 1er janvier au 31 mars");
});

cas("aucune date ne se recompose hors de jour.ts : ni sa période, ni ses chiffres, ni son quantième", () => {
  // Le 20 décembre 2026 : quatorze « du ${jourDeLettre(a)} au ${jourDeLettre(b)} »,
  // neuf « 20/12/2026 » dans huit fichiers (`slice`, `reverse().join("/")`),
  // trois « 05/10 », et
  // « ${Number(jour)} ${nom} » qui écrivait « 1 déc. 2026 » sur la fiche d'un
  // client. La revue du même jour : « Bilan du ${dateAbregee(du)} au
  // ${dateAbregee(au)} », la ligne d'abonnement en chiffres, et deux
  // « ${jourEtMois(iso)} ${iso.slice(0, 4)} », copies de jourDeLettre.
  assert.equal(pieceDuBilan({ bilanId: "b", nom: "Bilan", nature: "pdf", du: "2026-12-01", au: "2026-12-01" }).detail, "Bilan du 1ᵉʳ déc. 2026");
  assert.equal(pieceDuBilan({ bilanId: "b", nom: "Bilan", nature: "pdf", du: "2026-01-01", au: "2026-12-31" }).detail, "Bilan du 1ᵉʳ janv. 2026 au 31 déc. 2026");
  const motifs = [
    /\$?\{(\w+)\([^{}]*\)\}\s+au\s+\$?\{\1\(/g,
    /\$\{jourEtMois\([^{}]*\)\}\s+\$\{[^{}]*slice\(0,\s*4\)/g,
    /slice\(8,\s*10\)\}\/\$\{/g,
    /split\("-"\)\.reverse\(\)\.join\("\/"\)/g,
    /\$\{Number\([^{}]*\)\}\s+\$\{/g,
  ];
  const trouves: string[] = [];
  for (const f of fichiers) {
    if (f === "src/lib/jour.ts") continue;
    const s = readFileSync(path.join(RACINE, f), "utf8");
    for (const motif of motifs) {
      for (const m of s.matchAll(motif)) trouves.push(`${f}:${s.slice(0, m.index).split("\n").length}`);
    }
  }
  assert.deepEqual(trouves, [], "écrire la date par jour.ts (duJourAuJourEnEntier, jourNumerique, jourEtMoisEnChiffres, dateAbregee)");
});

console.log(echecs === 0 ? "\nLe premier du mois : vert." : `\n${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
