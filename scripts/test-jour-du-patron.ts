/**
 * LE JOUR SE COMPTE CHEZ LUI, PAS À GREENWICH.
 *
 * Sa question du 25 août 2026 : *« ce soir à 00 h 00 il passe dans terminé ? »*.
 * Il passait à **2 h du matin** — Atlas comptait ses journées en UTC. Entre
 * minuit et deux heures, l'été, un chantier de la journée restait au planning
 * et une facture faite en rentrant portait la date de la veille.
 *
 * Ce contrôle sait rougir : joué contre l'ancienne version (`toISOString`),
 * trois de ses sept cas tombent — vérifié avant de le livrer.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { jourIso } from "../src/lib/jour";
import { ongletDepuisJalons } from "../src/lib/onglet-chantier";

const echecs: string[] = [];
const dire = (bon: boolean, quoi: string) => {
  console.log(`${bon ? "  ✓" : "  ✗"} ${quoi}`);
  if (!bon) echecs.push(quoi);
};

console.log("=== Le jour se compte à son heure ===\n");

// Été (UTC+2) : minuit et demi à Buchelay, c'est encore 22 h 30 la veille en UTC.
dire(jourIso(new Date("2026-08-25T22:30:00Z")) === "2026-08-26", "00 h 30 l'été : on est DÉJÀ le lendemain");
dire(jourIso(new Date("2026-08-25T21:59:00Z")) === "2026-08-25", "23 h 59 l'été : on est encore la veille");

// Hiver (UTC+1) : la bascule tombe à 23 h UTC, pas à 22 h.
dire(jourIso(new Date("2026-01-15T23:30:00Z")) === "2026-01-16", "00 h 30 l'hiver : on est déjà le lendemain");
dire(jourIso(new Date("2026-01-15T22:30:00Z")) === "2026-01-15", "23 h 30 l'hiver : on est encore la veille");

// Milieu de journée : rien ne change, et c'est le cas de tous les jours.
dire(jourIso(new Date("2026-08-25T12:00:00Z")) === "2026-08-25", "midi : le jour est celui qu'on croit");

// ── Ce qu'il demandait vraiment : quand son chantier change d'onglet ─────────
const chantier = { termineAt: null, factureEnvoyeeAt: null, datePlanifiee: "2026-08-25", creneauDebut: null, dureeDemiJournees: null, creneaux: null };
dire(
  ongletDepuisJalons(chantier, jourIso(new Date("2026-08-25T21:59:00Z"))) === "planning",
  "à 23 h 59, son chantier du jour est ENCORE au planning",
);
dire(
  ongletDepuisJalons(chantier, jourIso(new Date("2026-08-25T22:30:00Z"))) === "termines",
  "à 00 h 30, il est passé dans Terminés — pas à 2 h",
);

// ── ET PLUS AUCUN ENDROIT NE COMPTE LES JOURS EN UTC ────────────────────────
//
// **La définition unique ne vaut que si tout la traverse.** Trois endroits
// écrivaient encore `new Date().toISOString().slice(0, 10)` — la date d'émission
// d'un devis, le jour qui nomme un chantier, et une suite qui datait un
// règlement. Après minuit, ils portaient la veille pendant que l'écran affichait
// le lendemain. Corriger `jourIso` ne les corrigeait pas : ils passaient à côté.
//
// **ET LES SUITES AUSSI, DEPUIS LE 15 SEPTEMBRE 2026, à minuit dix-sept.**
// Ce garde-fou ne parcourait que `src/`. `test-suivi-devis-e2e` comparait donc
// la ligne de l'écran à un jour compté en UTC : entre 22 h et minuit UTC —
// c'est-à-dire chaque nuit entre minuit et deux heures chez lui — l'écran
// affichait « mardi 15 » et la suite exigeait « lundi 14 ». Elle accusait un
// écran parfaitement juste, et la batterie rendait 154/155 pour une heure de
// la nuit. Un contrôle qui compte les jours autrement que le produit finira
// toujours par le contredire.
{
  const enUtc: string[] = [];
  const parcourir = (dossier: string) => {
    for (const e of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, e.name);
      if (e.isDirectory()) parcourir(chemin);
      else if (/\.(ts|tsx|mts|mjs)$/.test(e.name) && !e.name.startsWith("test-jour-du-patron")) {
        const t = readFileSync(chemin, "utf8");
        // **`versJourIso(new Date())` est la même faute sous un autre nom**
        // (27 septembre 2026) : `versJourIso` coupe l'instant en UTC. Il est
        // juste pour un jour déjà écrit (« 2026-10-06T12:00Z »), faux pour
        // AUJOURD'HUI, qui se compte à son heure (`jourIso`).
        if (/new Date\(\)\.toISOString\(\)\.slice\(0, 10\)|versJourIso\(new Date\(\)\)/.test(t)) enUtc.push(chemin);
        // **Et aujourd'hui décalé de N jours, sous d'autres écritures**
        // (19 décembre 2026, à minuit vingt) : `new Date(Date.now() + n × 86 400 000)`,
        // et `d = new Date()` puis `d.setUTCDate(…)`. `test-dossiers-comptables-e2e`
        // attendait ainsi le 20 décembre « demain » quand l'écran disait, juste,
        // « aujourd'hui ». Le 20 décembre, six suites et captures y échappaient
        // encore (`setUTCMonth`, `setDate`, une boucle entre les deux) : la
        // variable née de l'instant est suivie jusqu'à sa coupe, dans la même
        // fonction. Le jour du patron décalé se lit par `jourDuPatron`
        // (`scripts/_jour-e2e.ts`).
        else if (
          /new Date\(Date\.now\(\) *[+-][^)]*\)\.toISOString\(\)\.slice\(0, ?10\)/.test(t) ||
          /(?:const|let) (\w+) = new Date\((?:Date\.now\(\)[^;]*)?\);(?:(?!\n\}\n)[\s\S])*?\b\1\.toISOString\(\)\.slice\(0, ?10\)/.test(t)
        )
          enUtc.push(chemin);
      }
    }
  };
  parcourir("src");
  parcourir("scripts");
  dire(
    enUtc.length === 0,
    enUtc.length === 0
      ? "ni un écran ni une suite ne compte les jours en UTC — tout passe par `jourIso`"
      : `comptent encore les jours en UTC : ${enUtc.join(", ")}`
  );
}

// ── DANS src ET scripts, UNE COUPE EN UTC NE PORTE QUE SUR UN JOUR DÉJÀ ÉCRIT ─
//
// `toISOString().slice(0, 10)` rend le jour de Greenwich. Juste sur un jour
// posé à midi ou à minuit UTC (« 2026-10-06T12:00Z », `Date.UTC(a, m, j)`),
// faux sur un instant : un horodatage de la base, `maintenant`, un paiement
// Stripe. Le 20 décembre 2026, vingt et une lectures d'instants coupaient
// encore ainsi (le contrat accepté, l'envoi des dates, la fenêtre des
// créneaux, l'abonnement, la sauvegarde, la fiche du client…) : elles passent
// par `jourIso`, et les fenêtres partent de `midiDuPatron`. Les coupes qui
// restent sont des calculs sur des jours, relus un à un ce jour-là ; une
// coupe nouvelle fait rougir ce contrôle, et se relit avant d'entrer ici.
//
// **Les suites et les scripts aussi, depuis le même jour.** Le premier contrôle
// de ce fichier ne reconnaît que des écritures ; une suite qui coupait un jour
// né de l'instant sous une autre (une `jourIso` à elle en UTC, un instant passé
// en paramètre, un horodatage de commit) lui échappait. Leurs coupes sont
// comptées ici comme celles de `src`, et leurs fenêtres partent du jour du
// patron (`jourDuPatron`), jamais de `ajouterJours(maintenant, n)`.
{
  const COUPES_D_UN_JOUR: Record<string, number> = {
    "src/app/planning/PlanningClient.tsx": 1,
    "src/lib/accord-avant-le-delai.ts": 1,
    "src/lib/dates-du-mois.ts": 1,
    "src/lib/disponibilites.ts": 1,
    "src/lib/echeance-facture.ts": 1,
    "src/lib/exercice.ts": 1,
    "src/lib/fec-import.ts": 1,
    "src/lib/import-tableau.ts": 1,
    // `estUnJourValide` : un jour posé à minuit UTC, relu tel quel ;
    // `jourDecale` : un jour posé à midi UTC, décalé sur le calendrier. Le
    // 30 décembre 2026, dix-sept décalages écrits à la main dans `src` sont
    // venus s'y fondre (absences, école, fériés, banque, mémoire du calendrier,
    // comptable, dates du mois, planning, agenda, propositions de dates,
    // relances, envoi du devis).
    "src/lib/jour.ts": 2,
    "src/lib/jours-travailles.ts": 3,
    "src/lib/mon-annee.ts": 1,
    "src/lib/urssaf/branchement.ts": 1,
    "src/server/ai/tools/rechercher-tickets.ts": 1,
    "src/server/periode-tva.ts": 1,
    "src/server/retention.ts": 1,
    "src/server/trimestre.ts": 1,
    // Les suites et les scripts : des jours posés à midi ou à minuit UTC, ou la
    // valeur d'une date rendue par une règle, comparée à son jour attendu.
    "scripts/_jour-e2e.ts": 1,
    "scripts/_simulation-du-dossier.ts": 1,
    "scripts/capture-reste-equipes.mts": 2,
    "scripts/creer-chantiers-test-trajets.mts": 1,
    "scripts/mesurer-poids-planning.mjs": 1,
    "scripts/test-absence-equipe-e2e.ts": 2,
    "scripts/test-agenda-google-lecture.ts": 2,
    "scripts/test-attestation-fiscale-pdf.ts": 1,
    "scripts/test-avoir-et-non-payee-e2e.ts": 1,
    "scripts/test-changement-de-formule.ts": 6,
    "scripts/test-conservation.ts": 1,
    "scripts/test-dossiers-comptables-db.ts": 1,
    "scripts/test-echeance-facture.ts": 1,
    "scripts/test-equipes-par-jour-e2e.ts": 1,
    "scripts/test-fermeture-compte-db.ts": 2,
    "scripts/test-fiche-securite.ts": 1,
    "scripts/test-le-client-s-est-trompe-e2e.ts": 1,
    "scripts/test-onglet-chantier.ts": 1,
    "scripts/test-paiement-stripe.ts": 2,
    "scripts/test-pas-la-ce-jour-e2e.ts": 1,
    "scripts/test-periode-tva.ts": 1,
    "scripts/test-planning-e2e.ts": 3,
    "scripts/test-planning-memoire-e2e.ts": 1,
    "scripts/test-rappel-vehicule-vu-e2e.ts": 1,
    "scripts/test-rappels-db.ts": 1,
    "scripts/test-rappels.ts": 2,
    "scripts/test-reste-equipes-e2e.ts": 2,
    "scripts/test-retention-effacement.ts": 1,
    "scripts/test-supprimer-du-planning-e2e.ts": 1,
    "scripts/test-travaux-a-faire-e2e.ts": 1,
  };
  const ecarts: string[] = [];
  const surInstant: string[] = [];
  const moisEnUtc: string[] = [];
  // Les lectures à l'heure du serveur qui restent, et pourquoi elles le peuvent :
  // ajouter des années à un instant (le fuseau n'y change rien), et l'heure
  // d'un fichier dans une archive zip, que le format veut à l'heure locale.
  const A_L_HEURE_DU_SERVEUR: Record<string, number> = {
    "src/server/repositories/dossiers-arrosage.ts": 1,
    "src/lib/fiche-securite.ts": 1,
    "src/lib/archive-zip.ts": 2,
  };
  const lire = (dossier: string) => {
    for (const e of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, e.name);
      if (e.isDirectory()) lire(chemin);
      else if (/\.(ts|tsx|mts|mjs)$/.test(e.name) && !e.name.startsWith("test-jour-du-patron")) {
        const t = readFileSync(chemin, "utf8");
        // Une coupe écrite sur deux lignes (`.toISOString()` puis `.slice(0, 10)`)
        // échappait au motif d'une seule ligne : trois échéances de
        // conservation passaient ainsi, le 20 décembre 2026.
        const n = (t.match(/toISOString\(\)\s*\.slice\(0, ?10\)/g) ?? []).length;
        // L'année ou le mois d'un instant, lus en temps universel ou à l'heure du
        // serveur : la même coupe sous une autre forme (`moisDuPatron` lit chez
        // le patron). Un instant se reconnaît à son nom ; une lecture à l'heure
        // du serveur se compte partout, car rien ne règle son fuseau.
        if (chemin.startsWith("src/")) {
          for (const m of t.matchAll(/(?:\b(?:maintenant|aujourdHui|instant|depuis)|new Date\(\))\.getUTC(?:FullYear|Month)\(\)/g)) {
            moisEnUtc.push(`${chemin}:${t.slice(0, m.index).split("\n").length}`);
          }
          const locales = (t.match(/\.get(?:FullYear|Month)\(\)/g) ?? []).length;
          if (locales !== (A_L_HEURE_DU_SERVEUR[chemin] ?? 0)) {
            moisEnUtc.push(`${chemin} : ${locales} lecture(s) à l'heure du serveur au lieu de ${A_L_HEURE_DU_SERVEUR[chemin] ?? 0}`);
          }
        }
        if (n !== (COUPES_D_UN_JOUR[chemin] ?? 0)) ecarts.push(`${chemin} : ${n} au lieu de ${COUPES_D_UN_JOUR[chemin] ?? 0}`);
        // Une fenêtre de jours qui part de l'instant, sous les deux autres noms.
        for (const m of t.matchAll(/(?:versJourIso|ajouterJours)\((?:maintenant|aujourdHui|new Date\(\))\b/g)) {
          surInstant.push(`${chemin}:${t.slice(0, m.index).split("\n").length}`);
        }
      }
    }
  };
  lire("src");
  lire("scripts");
  dire(
    ecarts.length === 0,
    ecarts.length === 0
      ? "dans src et scripts, chaque coupe en UTC porte sur un jour déjà écrit, jamais sur un instant"
      : `coupes en UTC à relire (un instant se lit par jourIso) : ${ecarts.join(" ; ")}`
  );
  dire(
    surInstant.length === 0,
    surInstant.length === 0
      ? "aucune fenêtre de jours ne part de l'instant : elles partent de midiDuPatron"
      : `fenêtres parties de l'instant : ${surInstant.join(", ")}`
  );
  dire(
    moisEnUtc.length === 0,
    moisEnUtc.length === 0
      ? "l'année ou le mois d'un instant se lit chez le patron (moisDuPatron), jamais en temps universel ni à l'heure du serveur"
      : `années ou mois d'un instant lus hors de chez le patron : ${moisEnUtc.join(" ; ")}`
  );
}

console.log(`\n${echecs.length === 0 ? "✅" : "❌"} Le jour du patron — ${echecs.length} échec(s).`);
process.exit(echecs.length === 0 ? 0 : 1);
