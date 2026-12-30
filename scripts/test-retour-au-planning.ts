import assert from "node:assert/strict";
import {
  LIBELLE_RETOUR_PLANNING,
  PARAM_PROVENANCE,
  depuisLePlanning,
  provenanceDuPlanning,
  retourDepuisLePlanning,
} from "../src/lib/retour-au-planning";
import { lienVersLeChantierAuPlanning } from "../src/lib/lien-planning";
import {
  lienDeRelecture,
  jourDeRelecture,
  lienRetourDeRelecture,
  relanceDemandee,
  travauxDeRelecture,
} from "../src/lib/retour-au-planning";
import { portesDuPlanning } from "../src/lib/portes-du-planning";
import {
  libelleRetourDesCoordonnees,
  provenanceDesCoordonnees,
  retourDesCoordonnees,
  coordonneesDepuisLeDevis,
  retourDuDevis,
} from "../src/lib/retour-du-devis";

// **Revenir au planning quand on en vient** — son signalement du 7 septembre
// 2026 : *« quand je clique sur un client dans le planning et que je vais sur un
// des modules, lorsque je fais retour j'arrive sur la page d'accueil, or je
// devrais arriver d'où je suis parti. »*
//
// Ce que cette suite défend : les ADRESSES, jamais un libellé d'écran
// (`CLAUDE.md` §5 bis). Et elle part des portes réelles du planning plutôt que
// d'une adresse écrite à la main — sans quoi elle éprouverait la moitié qu'on
// vient d'écrire, et pas le chemin qu'il emprunte (§5 quater).

const AUJ = "2026-09-07";
const ID = "c1";
const PLANNING = lienVersLeChantierAuPlanning(ID);

let echecs = 0;
function cas(nom: string, verifier: () => void) {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Ce que l'écran lit dans l'adresse d'une porte — comme Next.js le lui donne. */
function parametreDe(href: string): string | undefined {
  const q = href.indexOf("?");
  if (q === -1) return undefined;
  return new URLSearchParams(href.slice(q + 1)).get(PARAM_PROVENANCE) ?? undefined;
}

console.log("=== Revenir au planning quand on en vient ===");

// ── Les portes marquent bien d'où l'on part ─────────────────────────────────

cas("le devis parti, la facture et la fiche client savent d'où l'on vient", () => {
  const portes = portesDuPlanning(
    {
      id: ID,
      creneauDebut: null,
      dureeDemiJournees: null,
      creneaux: null,
      datePlanifiee: "2026-09-03",
      termineAt: "2026-09-03",
      factureEnvoyeeAt: null,
      envoiEnvoyeAt: "2026-09-01",
    },
    AUJ
  );
  assert.deepEqual(
    portes.map((p) => p.cle),
    ["facture", "devis", "client"]
  );
  for (const porte of portes) {
    assert.equal(
      provenanceDuPlanning(ID, parametreDe(porte.href)),
      PLANNING,
      `la porte « ${porte.libelle} » ne dit pas d'où l'on vient : ${porte.href}`
    );
  }
});

// **CE CAS DISAIT L'INVERSE JUSQU'AU 8 SEPTEMBRE 2026**, et c'est lui qui l'a
// retourné. Il exigeait que le devis pas encore parti n'emporte AUCUNE
// provenance : sa flèche menait alors sans condition à la fiche client, et un
// paramètre que personne ne relit aurait fait croire le cas traité.
//
// Capture à l'appui, il a vu ce que cela coûtait — deux retours pour retrouver
// sa journée — et tranché : *« oui fais la 1 »*. L'écran relit désormais ce
// paramètre (`retour-du-devis.ts`), donc la porte le porte. Garder l'ancienne
// exigence aurait empêché la correction, exactement comme la ligne du 31 août
// avait empêché celle du 7 septembre.
cas("le devis PAS ENCORE parti sait d'où l'on vient, lui aussi", () => {
  const devis = portesDuPlanning(
    { id: ID, datePlanifiee: "2026-09-11", creneauDebut: null, dureeDemiJournees: null, creneaux: null, termineAt: null, factureEnvoyeeAt: null },
    AUJ
  ).find((p) => p.cle === "devis")!;
  assert.equal(devis.href.split("?")[0], `/chantiers/${ID}/devis-complet`);
  assert.equal(
    provenanceDuPlanning(ID, parametreDe(devis.href)),
    PLANNING,
    "il lui faudrait deux retours pour retrouver sa journée"
  );
});

// **La promesse doit être TENUE, et c'est l'autre moitié du cas ci-dessus.**
// Une porte qui écrit une provenance devant un écran qui ne la relit pas est
// pire qu'une porte muette : la session suivante croirait le cas traité. On
// déroule donc le chemin en entier — l'adresse que la porte donne, puis la
// flèche que l'écran en tire.
cas("et l'écran du devis la RELIT — la porte ne promet pas dans le vide", () => {
  const devis = portesDuPlanning(
    { id: ID, datePlanifiee: "2026-09-11", creneauDebut: null, dureeDemiJournees: null, creneaux: null, termineAt: null, factureEnvoyeeAt: null },
    AUJ
  ).find((p) => p.cle === "devis")!;
  assert.equal(
    retourDuDevis({ chantierId: ID, clientId: "un-client", de: parametreDe(devis.href) }).href,
    PLANNING
  );
});

cas("le chemin d'une porte reste celui d'avant : seule la question change", () => {
  const porte = portesDuPlanning(
    { id: ID, datePlanifiee: "2026-09-11", creneauDebut: null, dureeDemiJournees: null, creneaux: null, termineAt: null, factureEnvoyeeAt: null },
    AUJ
  ).find((p) => p.cle === "client")!;
  assert.equal(porte.href.split("?")[0], `/chantiers/${ID}/coordonnees`);
});

// ── La flèche revient au planning, et le repli ne bouge pas ─────────────────

const REPLI = { href: "/", libelle: "Retour à la liste des chantiers" };

cas("venu du planning, la flèche y ramène — sur la journée du chantier", () => {
  assert.deepEqual(retourDepuisLePlanning(ID, PLANNING, REPLI), {
    href: PLANNING,
    libelle: LIBELLE_RETOUR_PLANNING,
  });
});

cas("venu d'ailleurs, RIEN ne change — le repli de l'écran tient", () => {
  for (const de of [undefined, null, "", "/", "/termines"]) {
    assert.deepEqual(retourDepuisLePlanning(ID, de, REPLI), REPLI, `pour ${JSON.stringify(de)}`);
  }
});

cas("le planning d'UN AUTRE chantier ne vaut pas provenance", () => {
  assert.deepEqual(
    retourDepuisLePlanning(ID, lienVersLeChantierAuPlanning("un-autre"), REPLI),
    REPLI
  );
});

cas("une adresse étrangère ne fait pas de la flèche une porte de sortie", () => {
  // Cette valeur vient de l'adresse, donc de n'importe qui.
  for (const hostile of [
    "https://ailleurs.example",
    "//ailleurs.example",
    "javascript:alert(1)",
    `${PLANNING}&puis=https://ailleurs.example`,
    "/planning?chantier=c1&x=1",
  ]) {
    assert.deepEqual(retourDepuisLePlanning(ID, hostile, REPLI), REPLI, `pour ${hostile}`);
  }
});

cas("le premier des deux quand l'adresse en porte deux", () => {
  assert.equal(provenanceDuPlanning(ID, [PLANNING, "/ailleurs"]), PLANNING);
  assert.equal(provenanceDuPlanning(ID, ["/ailleurs", PLANNING]), null);
});

// ── La fiche client accepte les DEUX provenances ────────────────────────────

cas("la fiche client reconnaît le planning sans oublier le devis", () => {
  const devis = new URL(coordonneesDepuisLeDevis(ID), "https://x").searchParams.get(
    PARAM_PROVENANCE
  )!;
  assert.equal(provenanceDesCoordonnees(ID, devis), `/chantiers/${ID}/devis-complet`);
  assert.equal(provenanceDesCoordonnees(ID, PLANNING), PLANNING);
  assert.equal(provenanceDesCoordonnees(ID, "/ailleurs"), null);
});

cas("sa flèche ANNONCE la bonne destination, et non « le devis » pour tout", () => {
  assert.equal(libelleRetourDesCoordonnees(ID, PLANNING), LIBELLE_RETOUR_PLANNING);
  // **Venu du DEVIS, la flèche sort vers la liste — sa correction du
  // 7 septembre 2026 :** *« je refais retour arrière et je retourne sur le
  // devis et non sur la page chantier »*. Les deux flèches se pointaient l'une
  // l'autre. Le PLANNING, lui, ne ramène pas ici : il garde son retour.
  assert.equal(
    libelleRetourDesCoordonnees(ID, `/chantiers/${ID}/devis-complet`),
    "Retour à la liste des chantiers"
  );
  assert.equal(libelleRetourDesCoordonnees(ID, null), "Retour à la liste des chantiers");
});

cas("venue du planning, la flèche de la fiche client y repart", () => {
  // Il est venu du planning pour remplir ce qui manquait : la flèche l'y
  // ramène, et c'est la même règle que pour le devis depuis le 31 août.
  // (L'ENREGISTREMENT, lui, mène au devis depuis le 17 septembre 2026 —
  // « Je rédige à la main », quelle que soit la provenance.)
  assert.equal(retourDesCoordonnees(ID, PLANNING), PLANNING);
  // Et la borne qui va avec : le devis, lui, ne se reçoit plus en retour.
  assert.equal(retourDesCoordonnees(ID, `/chantiers/${ID}/devis-complet`), "/");
});

// ── La relecture d'un devis expiré, aller et retour (7 octobre 2026) ───────

cas("relire un devis expiré ramène au MÊME jour, à la question de la signature", () => {
  const aller = lienDeRelecture(ID, "2026-10-14", []);
  const jour = jourDeRelecture(new URL(aller, "http://x").searchParams.get("relance"));
  assert.equal(jour, "2026-10-14");
  const retour = new URL(lienRetourDeRelecture(ID, jour!, []), "http://x");
  assert.equal(retour.pathname, "/planning");
  assert.deepEqual(
    relanceDemandee(retour.searchParams.get("relance"), retour.searchParams.get("jour"), retour.searchParams.getAll("travail")),
    { chantierId: ID, jour: "2026-10-14", travaux: [] }
  );
});

// Sa règle du 26 décembre 2026 : un travail ajouté finit sur sa fiche. Écrit
// sur la feuille puis « Relire le devis », il revient dans la saisie, à l'identique.
cas("les travaux écrits avant de relire font l'aller et le retour, dans l'ordre et à la lettre", () => {
  const ecrits = ["Élagage & broyage", "Taille 1/2 haie", "  Ramassage ?=# "];
  const aller = new URL(lienDeRelecture(ID, "2026-10-14", ecrits), "http://x");
  const lusALAller = travauxDeRelecture(aller.searchParams.getAll("travail"));
  assert.deepEqual(lusALAller, ecrits);
  const retour = new URL(lienRetourDeRelecture(ID, "2026-10-14", lusALAller), "http://x");
  assert.deepEqual(
    relanceDemandee(retour.searchParams.get("relance"), retour.searchParams.get("jour"), retour.searchParams.getAll("travail")),
    { chantierId: ID, jour: "2026-10-14", travaux: ecrits }
  );
  // Une page lit `string | string[]` : un seul travail arrive en chaîne.
  assert.deepEqual(travauxDeRelecture("Tonte"), ["Tonte"]);
  assert.deepEqual(travauxDeRelecture(undefined), []);
  assert.deepEqual(travauxDeRelecture(["", "Tonte"]), ["Tonte"]);
});

cas("une adresse de relance incomplète ou fausse ne rouvre rien", () => {
  assert.equal(relanceDemandee(ID, null, null), null);
  assert.equal(relanceDemandee(null, "2026-10-14", null), null);
  assert.equal(relanceDemandee(ID, "demain", ["Tonte"]), null);
  assert.equal(jourDeRelecture(undefined), null);
});

// ── Le contrôle sait-il rougir ? ────────────────────────────────────────────

cas("il rougirait contre la version d'avant", () => {
  // La version d'avant : une adresse sans provenance, et une flèche en dur.
  // Si ce contrôle passait quand même, il ne prouverait rien.
  assert.equal(provenanceDuPlanning(ID, parametreDe(`/chantiers/${ID}/export`)), null);
  assert.deepEqual(retourDepuisLePlanning(ID, undefined, REPLI), REPLI);
  assert.notEqual(depuisLePlanning(`/chantiers/${ID}/export`, ID), `/chantiers/${ID}/export`);
});

console.log(echecs === 0 ? "\n✅ Revenir au planning" : `\n❌ ${echecs} cas`);
process.exit(echecs === 0 ? 0 : 1);
