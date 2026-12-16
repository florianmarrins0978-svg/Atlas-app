import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, releveTvaCollectee, terminerChantier } from "../src/server/repositories/factures";
import { noterPaiement, reglementsRecus } from "../src/server/repositories/paiements-facture";
import { faireUnAvoir } from "../src/server/repositories/avoirs";
import { ajouterMouvements, confirmerLaLigneRecue, type MouvementEnBase } from "../src/server/repositories/banque";
import { creerAchatTva } from "../src/server/repositories/achats-tva";
import { ajouterDevisRecu, creerSociete, poserTotauxDuDevisRecu } from "../src/server/repositories/fournisseurs-partenaires";
import {
  appliquerCheckUp,
  joindreFactureHorsAtlas,
  joindreFactureRecue,
  lignesDuReleve,
  marquerTicketPerdu,
  poserCategorie,
  poserMotif,
  relierTicket,
} from "../src/server/repositories/pour-mon-comptable";
import { composerLeDossier, type DossierCompose } from "../src/server/dossier-comptable";
import { lireClasseur } from "../src/server/import/lire-classeur";
import type { Feuille } from "../src/lib/xlsx";
import { fermerLimiteur } from "../src/server/rate-limit";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";

// ═══════════════════════════════════════════════════════════════════════════
// LE DOSSIER DU COMPTABLE, SIMULÉ SUR UN MOIS ENTIER
// ═══════════════════════════════════════════════════════════════════════════
//
// **Sa demande du 16 décembre 2026 :** *« que tu simules des achats, des
// ventes, avec des justificatifs, différents justificatifs, et qu'ensuite tu
// ailles regarder si dans le PDF, l'Excel, le FEC, tout s'inscrit bien
// correctement »*, après sa règle de la veille : *« on ne peut pas avoir des
// documents qui ne se remplissent pas si on en remplit certains à la main, ils
// doivent tous se suivre »*.
//
// **Une suite BASE, sous `atlas_app`** (`CLAUDE.md` §5) : chaque geste passe
// par la porte qu'il emprunte (`CLAUDE.md` §5 quater), jamais par une donnée
// posée à la main. Un mois de novembre d'un artisan :
//   · neuf ventes : virement lu par la banque, chèque noté puis remis, carte
//     notée puis remise, espèces notées puis déposées, acompte par virement
//     noté avant que la banque le voie, avoir puis solde, facture à deux taux
//     restée impayée, facture d'octobre payée en novembre, avance immédiate ;
//   · six achats : ticket de carburant, facture reçue d'un fournisseur,
//     facture faite hors de Cause, ticket perdu, impôts, sous-traitance
//     autoliquidée ; et un apport personnel.
// Puis les trois fichiers sont relus, chacun contre ce qui a été saisi, et les
// trois entre eux, et le FEC contre l'écran Ma TVA.
//
// Les attendus sont écrits ici, calculés à la main, jamais repris des
// fonctions qu'ils contrôlent : une règle fausse recopiée dans son contrôle le
// rendrait vert.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message.split("\n").join("\n   ") : err}`);
    failed++;
  }
}

type Ctx = { utilisateurId: string; entrepriseId: string };
const MAINTENANT = new Date("2026-12-02T10:00:00Z");
const DU = "2026-11-01";
const AU = "2026-11-30";
const NOVEMBRE = { du: DU, au: AU, debut: null, apres: null, jusqua: null };
const le = (jour: string) => new Date(`${jour}T10:00:00Z`);
const arrondi = (n: number) => Math.round(n * 100) / 100;

/** Une facture émise pour de bon, ses lignes à leurs taux. */
async function vendre(ctx: Ctx, client: string, lignes: { ht: string; taux: string }[], jour: string) {
  const c = await clientsRepo.creerClient(ctx, { nom: client, telephone: "0612345678" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: `Chez ${client}`, adresseChantier: "5 rue des Lilas", clientId: c.id });
  for (const [i, l] of lignes.entries()) await prixRepo.ajouterLignePrix(ctx, chantier.id, `Travaux ${i + 1}`, l.ht, { tauxTva: l.taux });
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  const f = await emettreFacture(ctx, (await terminerChantier(ctx, chantier.id, le(jour))).id, le(jour));
  assert.ok(f?.id && f.numeroCommercial, `la facture de ${client} n'est pas émise : la simulation ne mesure rien`);
  return { id: f.id as string, numero: f.numeroCommercial as string, client };
}

async function noter(ctx: Ctx, factureId: string, demande: Parameters<typeof noterPaiement>[2]) {
  const r = await noterPaiement(ctx, factureId, demande);
  assert.ok(r.ok, `paiement refusé : ${!r.ok ? r.raison : ""}`);
}

const ligneBanque = (cle: string, jour: string, montant: string, sens: "entree" | "sortie", libelle: string): MouvementEnBase => ({
  cle,
  date: jour,
  montant,
  sens,
  contrepartie: null,
  libelle,
});

async function ligneDe(ctx: Ctx, libelle: string) {
  const l = (await lignesDuReleve(ctx, DU, AU)).find((x) => x.libelle === libelle);
  assert.ok(l, `la ligne « ${libelle} » est introuvable : la simulation ne mesure rien`);
  return l;
}

// ─── Le FEC relu, colonne par colonne ────────────────────────────────────────

type LigneFec = { [colonne: string]: string | number; debit: number; credit: number } & Partial<Record<"CompteNum" | "CompteLib" | "CompAuxLib" | "EcritureLib" | "EcritureLet", string>>;
function lireFec(texte: string): LigneFec[] {
  const [entete, ...lignes] = texte.split(/\r?\n/).filter((l) => l.length > 0);
  const noms = entete!.split("\t");
  return lignes.map((l) => {
    const cases = l.split("\t");
    const o = Object.fromEntries(noms.map((n, i) => [n, cases[i] ?? ""])) as Record<string, string>;
    const nombre = (v: string) => Number(v.replace(",", "."));
    return { ...o, debit: nombre(o.Debit!), credit: nombre(o.Credit!) };
  });
}
/** Ce qu'un compte a bougé au débit, moins au crédit. */
const solde = (fec: LigneFec[], compte: string, filtre: (l: LigneFec) => boolean = () => true) =>
  arrondi(fec.filter((l) => l.CompteNum === compte && filtre(l)).reduce((s, l) => s + l.debit - l.credit, 0));
const totalAu = (fec: LigneFec[], compte: string, cote: "debit" | "credit") =>
  arrondi(fec.filter((l) => l.CompteNum === compte).reduce((s, l) => s + l[cote], 0));

// ─── Le PDF relu ─────────────────────────────────────────────────────────────

async function texteDuPdf(octets: Uint8Array): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const standardFontDataUrl = `${pathToFileURL(path.resolve("node_modules/pdfjs-dist/standard_fonts")).href}/`;
  const doc = await pdfjs.getDocument({ data: octets.slice(), standardFontDataUrl }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const items = (await (await doc.getPage(i)).getTextContent()).items.flatMap((x) => ("str" in x ? [x.str] : []));
    pages.push(items.join(" "));
  }
  return pages.join("\n");
}
/** Le texte sans aucune espace : « 6 040,00 € » se lit « 6040,00€ », quelle que soit l'espace posée. */
const serre = (t: string) => t.replace(/\s+/g, "");

// ─── L'Excel relu ────────────────────────────────────────────────────────────

const valeur = (c: Feuille["lignes"][number][number]) => (c.t === "nombre" || c.t === "formule" ? c.v : c.t === "vide" ? "" : c.v);
function onglet(d: DossierCompose, nom: string): (string | number)[][] {
  const f = d.feuilles.find((x) => x.nom === nom);
  assert.ok(f, `l'onglet ${nom} manque`);
  return f.lignes.map((r) => r.map(valeur));
}
const colonne = (rangees: (string | number)[][], titre: string) => {
  const i = rangees[0]!.indexOf(titre);
  assert.ok(i >= 0, `la colonne « ${titre} » manque : ${JSON.stringify(rangees[0])}`);
  return i;
};

async function main() {
  await nettoyerBase();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Simulé" }, { email: `simule-${Date.now()}@t.test` });
  const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };

  // ─── Les ventes ────────────────────────────────────────────────────────────
  const garnier = await vendre(ctx, "M. Garnier", [{ ht: "400", taux: "20.00" }], "2026-10-20");
  const martin = await vendre(ctx, "Mme Martin", [{ ht: "1200", taux: "20.00" }], "2026-11-03");
  const durand = await vendre(ctx, "M. Durand", [{ ht: "1000", taux: "10.00" }], "2026-11-05");
  const petit = await vendre(ctx, "M. Petit", [{ ht: "500", taux: "20.00" }], "2026-11-12");
  const roux = await vendre(ctx, "Mme Roux", [{ ht: "300", taux: "20.00" }], "2026-11-13");
  const tilleuls = await vendre(ctx, "SCI Les Tilleuls", [{ ht: "2000", taux: "20.00" }], "2026-11-17");
  const blanc = await vendre(ctx, "M. Blanc", [{ ht: "1000", taux: "20.00" }], "2026-11-19");
  const mairie = await vendre(ctx, "Mairie de Rosny", [{ ht: "1000", taux: "10.00" }, { ht: "500", taux: "20.00" }], "2026-11-20");
  const lambert = await vendre(ctx, "M. Lambert", [{ ht: "250", taux: "20.00" }], "2026-11-24");
  const avoir = await faireUnAvoir(ctx, blanc.id, { portee: null, montantTtc: "240", motif: "Geste commercial" }, le("2026-11-21"));
  assert.ok(avoir.ok, "l'avoir de M. Blanc est refusé : la simulation ne mesure rien");

  // Ce qu'il note de sa main, dans Terminés.
  await noter(ctx, durand.id, { date: "2026-11-10", montant: "1100", moyen: "cheque", numero: "1234567" });
  await noter(ctx, petit.id, { date: "2026-11-12", montant: "600", moyen: "carte" });
  await noter(ctx, roux.id, { date: "2026-11-13", montant: "360", moyen: "especes" });
  await noter(ctx, tilleuls.id, { date: "2026-11-18", montant: "800", moyen: "virement" });
  await noter(ctx, lambert.id, { date: "2026-11-25", montant: "300", moyen: "avance_immediate" });

  // ─── La banque ─────────────────────────────────────────────────────────────
  await ajouterMouvements(ctx, [
    ligneBanque("s-carbu", "2026-11-03", "60.00", "sortie", "CB TOTALENERGIES"),
    ligneBanque("s-perso", "2026-11-04", "500.00", "entree", "VIR COMPTE PERSO"),
    ligneBanque("s-garnier", "2026-11-06", "480.00", "entree", "VIR M GARNIER"),
    ligneBanque("s-martin", "2026-11-07", "1440.00", "entree", "VIR MME MARTIN"),
    ligneBanque("s-pointp", "2026-11-09", "1200.00", "sortie", "VIR POINT P"),
    ligneBanque("s-cheque", "2026-11-14", "1100.00", "entree", "REMISE CHEQUE 1234567"),
    ligneBanque("s-pelle", "2026-11-15", "240.00", "sortie", "CB LOCAMAT"),
    ligneBanque("s-carte", "2026-11-16", "600.00", "entree", "REMISE CB"),
    ligneBanque("s-brico", "2026-11-18", "35.00", "sortie", "CB BRICO"),
    ligneBanque("s-especes", "2026-11-20", "360.00", "entree", "VERSEMENT ESPECES"),
    ligneBanque("s-impots", "2026-11-22", "150.00", "sortie", "PRLV DGFIP"),
    ligneBanque("s-blanc", "2026-11-24", "960.00", "entree", "VIR M BLANC"),
    ligneBanque("s-sous", "2026-11-26", "1000.00", "sortie", "VIR ELAGAGE SOUS TRAITANT"),
  ]);

  // Les virements, confirmés depuis leur ligne.
  for (const [libelle, f, montant] of [["VIR M GARNIER", garnier, "480"], ["VIR MME MARTIN", martin, "1440"], ["VIR M BLANC", blanc, "960"]] as const) {
    const r = await confirmerLaLigneRecue(ctx, (await ligneDe(ctx, libelle)).id, f.id, montant);
    assert.ok(r.ok, `le virement « ${libelle} » est refusé : ${!r.ok ? r.raison : ""}`);
  }
  assert.ok((await poserMotif(ctx, (await ligneDe(ctx, "VIR COMPTE PERSO")).id, "perso")).ok);
  assert.ok((await poserMotif(ctx, (await ligneDe(ctx, "VERSEMENT ESPECES")).id, "especes")).ok);
  assert.ok((await poserMotif(ctx, (await ligneDe(ctx, "PRLV DGFIP")).id, "impots")).ok);

  // Les pièces des achats.
  const carbu = await creerAchatTva(ctx, { dateAchat: "2026-11-02", fournisseur: "TOTALENERGIES", totalTtc: 60, tauxTva: 20, tvaTicket: 10, nature: "carburant", vehicule: "utilitaire", saisie: "main" });
  const sous = await creerAchatTva(ctx, { dateAchat: "2026-11-25", fournisseur: "Élagage Sous-Traitance", totalTtc: 1000, tvaTicket: 0, nature: "autre", saisie: "main", autoliquidation: 20 });
  const pointP = await creerSociete(ctx, "fournisseur", "Point P");
  const facturePointP = await ajouterDevisRecu(ctx, pointP.id, { nom: "Facture 2026-77", fichierCle: `entreprises/${ctx.entrepriseId}/devis/pointp.pdf`, fichierNom: "pointp.pdf", nature: "pdf", genre: "facture" });
  await poserTotauxDuDevisRecu(ctx, facturePointP.id, { totalHt: "1000.00", totalTtc: "1200.00" });
  assert.ok((await relierTicket(ctx, (await ligneDe(ctx, "CB TOTALENERGIES")).id, carbu.id, "patron")).ok, "le ticket de carburant ne se relie pas");
  assert.ok((await relierTicket(ctx, (await ligneDe(ctx, "VIR ELAGAGE SOUS TRAITANT")).id, sous.id, "patron")).ok, "la facture autoliquidée ne se relie pas");
  assert.ok((await joindreFactureRecue(ctx, (await ligneDe(ctx, "VIR POINT P")).id, facturePointP.id)).ok, "la facture de Point P ne se joint pas");
  assert.ok(
    (await joindreFactureHorsAtlas(ctx, (await ligneDe(ctx, "CB LOCAMAT")).id, { cle: `entreprises/${ctx.entrepriseId}/pieces/locamat.pdf`, nature: "pdf", total: "240.00" })).ok,
    "la facture de location ne se joint pas"
  );
  assert.ok((await marquerTicketPerdu(ctx, (await ligneDe(ctx, "CB BRICO")).id)).ok, "le ticket perdu ne se marque pas");
  // Ce que la nature du ticket ne dit pas, il le range lui-même : sans son
  // choix, la ligne reste « À classer » au 471 (sa décision du 30 novembre 2026).
  for (const [libelle, cle] of [["VIR POINT P", "materiaux"], ["CB LOCAMAT", "location"], ["CB BRICO", "outillage"], ["VIR ELAGAGE SOUS TRAITANT", "soustraitance"]] as const) {
    assert.ok((await poserCategorie(ctx, (await ligneDe(ctx, libelle)).id, cle)).ok, `la catégorie de « ${libelle} » ne se pose pas`);
  }

  // ─── Les remises : le chèque et la carte déjà notés arrivent à la banque ──
  await test("au Check up, la remise du chèque se rattache au chèque déjà noté, sans payer deux fois", async () => {
    await appliquerCheckUp(ctx, NOVEMBRE);
    const l = await ligneDe(ctx, "REMISE CHEQUE 1234567");
    const notes = await reglementsRecus(ctx, durand.id);
    assert.equal(notes.length, 1, "un second paiement a été noté pour la même facture");
    assert.equal(l.factureEmise?.numero, durand.numero, "la remise n'est rattachée à aucune facture : elle attend encore sa pièce");
    assert.equal(l.factureEmise?.paiementId, notes[0]!.id, "la remise n'est pas rattachée au chèque noté");
  });

  await test("la remise de carte se rattache depuis sa ligne au paiement déjà noté", async () => {
    const l = await ligneDe(ctx, "REMISE CB");
    const r = l.factureEmise ? { ok: true as const } : await confirmerLaLigneRecue(ctx, l.id, petit.id, "600");
    assert.ok(r.ok, `refusé : ${!r.ok ? r.raison : ""}`);
    const notes = await reglementsRecus(ctx, petit.id);
    assert.equal(notes.length, 1, "un second paiement a été noté pour la même facture");
    assert.equal((await ligneDe(ctx, "REMISE CB")).factureEmise?.paiementId, notes[0]!.id, "la remise n'est pas rattachée au paiement noté");
  });

  // ─── Le dossier de novembre ───────────────────────────────────────────────
  const r = await composerLeDossier(ctx, { du: DU, au: AU, maintenant: MAINTENANT });
  assert.ok(r.ok, `le dossier ne se compose pas : ${!r.ok ? r.raison : ""}`);
  const d = r.dossier;
  const fec = lireFec(d.fec);
  const pdf = serre(await texteDuPdf(d.pdf));

  await test("aucune ligne n'attend sa pièce : toutes sont dans les trois fichiers", () => {
    assert.equal(d.enAttente, 0);
  });

  await test("chaque écriture du FEC tombe juste", () => {
    assert.deepEqual(d.desequilibrees, []);
    assert.equal(arrondi(fec.reduce((s, l) => s + l.debit - l.credit, 0)), 0);
  });

  await test("le 411 de chaque client bouge de ce qu'il a facturé moins ce qu'il a payé", () => {
    const attendu: Record<string, number> = {
      "M. Garnier": -480,
      "Mme Martin": 0,
      "M. Durand": 0,
      "M. Petit": 0,
      "Mme Roux": 0,
      "SCI Les Tilleuls": 1600,
      "M. Blanc": 0,
      "Mairie de Rosny": 1700,
      "M. Lambert": 0,
    };
    const vu = Object.fromEntries(Object.keys(attendu).map((c) => [c, solde(fec, "411", (l) => l.CompAuxLib === c)]));
    assert.deepEqual(vu, attendu);
  });

  await test("chaque paiement noté entre au FEC, chacun par son compte", () => {
    const paiements = fec.filter((l) => l.CompteNum === "411" && l.credit > 0 && !/^Avoir/.test(l.EcritureLib ?? ""));
    assert.deepEqual(paiements.map((l) => [l.CompAuxLib, l.credit]).sort(), [
      ["M. Blanc", 960],
      ["M. Durand", 1100],
      ["M. Garnier", 480],
      ["M. Lambert", 300],
      ["M. Petit", 600],
      ["Mme Martin", 1440],
      ["Mme Roux", 360],
      ["SCI Les Tilleuls", 800],
    ]);
    assert.equal(totalAu(fec, "5112", "debit"), 1100, "le chèque n'entre pas au 5112, chèques à encaisser");
    assert.equal(solde(fec, "5112"), 0, "le chèque remis ne sort pas du 5112");
    assert.equal(totalAu(fec, "5115", "debit"), 600, "la carte n'entre pas au 5115, cartes à encaisser");
    assert.equal(solde(fec, "5115"), 0, "la remise de carte ne sort pas du 5115");
    assert.equal(totalAu(fec, "530", "debit"), 360, "les espèces n'entrent pas en caisse");
    assert.equal(solde(fec, "530"), 0, "les espèces déposées ne sortent pas de la caisse");
    assert.match(fec.find((l) => l.CompteNum === "5112")?.EcritureLib ?? "", /chèque n° 1234567/, "le numéro du chèque manque au libellé");
  });

  await test("la banque du FEC est celle du relevé, plus les virements notés qu'elle n'a pas encore lus", () => {
    // Entrées lues : 500 + 480 + 1 440 + 1 100 + 600 + 360 + 960 = 5 440.
    // Sorties lues : 60 + 1 200 + 240 + 35 + 150 + 1 000 = 2 685.
    // Notés, pas encore lus : l'acompte des Tilleuls (800) et l'avance immédiate (300).
    assert.equal(solde(fec, "512"), arrondi(5440 - 2685 + 800 + 300));
  });

  await test("la TVA collectée du FEC est celle de Ma TVA, au centime", async () => {
    const ecran = Number((await releveTvaCollectee(ctx, DU, AU)).totalTva);
    // 240 + 100 + 100 + 60 + 133,33 (acompte de 800 sur 2 400) + 160 (Blanc, après avoir) + 80 (Garnier) + 50.
    assert.equal(ecran, 923.33, "Ma TVA ne compte pas ce que la simulation attend");
    assert.equal(-solde(fec, "44571"), ecran);
  });

  await test("la TVA en attente garde celle de ce qui n'est pas encore payé", () => {
    // Facturée en novembre, avoir retiré : 1 310. Devenue due : 923,33.
    assert.equal(-solde(fec, "44574"), arrondi(1310 - 923.33));
  });

  await test("chaque achat porte sa charge hors taxe et sa TVA déductible", () => {
    assert.equal(totalAu(fec, "6061", "debit"), 50, "le carburant : 60 TTC dont 10 de TVA");
    assert.equal(totalAu(fec, "601", "debit"), 1000, "Point P : 1 000 HT sur sa facture");
    assert.equal(totalAu(fec, "6135", "debit"), 240, "la location : sa TVA n'est pas lue, tout part en charge");
    assert.equal(totalAu(fec, "6063", "debit"), 35, "le ticket perdu : tout en charge, rien de déductible");
    assert.equal(totalAu(fec, "604", "debit"), 1000, "la sous-traitance autoliquidée : 1 000 HT");
    assert.equal(fec.filter((l) => l.CompteNum === "471").length, 0, "un achat rangé par lui reste au compte d'attente");
    assert.equal(totalAu(fec, "44566", "debit"), 10 + 200 + 200, "TVA déductible : carburant, Point P, autoliquidation");
    assert.equal(totalAu(fec, "4452", "credit"), 200, "la TVA autoliquidée se doit");
  });

  await test("un compte garde un seul libellé dans tout le FEC", () => {
    const libelles = new Map<string, Set<string>>();
    for (const l of fec) libelles.set(l.CompteNum!, (libelles.get(l.CompteNum!) ?? new Set()).add(l.CompteLib!));
    const doubles = [...libelles].filter(([, s]) => s.size > 1).map(([c, s]) => `${c} : ${[...s].join(" / ")}`);
    assert.deepEqual(doubles, []);
  });

  await test("une facture soldée est lettrée, une facture qui reste due ne l'est pas", () => {
    const lettres = (client: string) => new Set(fec.filter((l) => l.CompteNum === "411" && l.CompAuxLib === client).map((l) => l.EcritureLet));
    for (const c of ["Mme Martin", "M. Durand", "M. Petit", "Mme Roux", "M. Blanc", "M. Lambert"]) {
      const s = lettres(c);
      assert.ok(s.size === 1 && [...s][0] !== "", `${c} : lettres ${JSON.stringify([...s])}`);
    }
    for (const c of ["SCI Les Tilleuls", "Mairie de Rosny"]) assert.deepEqual([...lettres(c)], [""], `${c} est lettrée alors qu'elle doit encore`);
  });

  await test("l'Excel : les ventes, leur reste dû et leurs totaux", () => {
    const v = onglet(d, "Ventes");
    const num = colonne(v, "N° de facture");
    const reste = colonne(v, "Reste dû");
    const ttc = colonne(v, "TTC");
    const rangees = v.slice(1).filter((r) => r[num] !== "Total");
    assert.equal(rangees.length, 9, "huit factures de novembre et un avoir");
    const resteDe = (n: string) => rangees.find((r) => r[num] === n)?.[reste];
    assert.equal(Number(resteDe(tilleuls.numero)), 1600);
    assert.equal(Number(resteDe(mairie.numero)), 1700);
    for (const f of [martin, durand, petit, roux, blanc, lambert]) assert.equal(Number(resteDe(f.numero) || 0), 0, `${f.client} doit encore selon l'Excel`);
    assert.equal(Number(v.find((r) => r[num] === "Total")?.[ttc]), 1440 + 1100 + 600 + 360 + 2400 + 1200 - 240 + 1700 + 300);
  });

  await test("l'Excel : la balance des comptes est celle du FEC", () => {
    const c = onglet(d, "Comptes");
    const compte = colonne(c, "Compte");
    const s = c[0]!.findIndex((t) => /^Solde/.test(String(t)));
    assert.ok(s >= 0, `pas de colonne de solde : ${JSON.stringify(c[0])}`);
    const ecarts = c
      .slice(1)
      .filter((r) => /^\d+$/.test(String(r[compte])))
      .flatMap((r) => (arrondi(Number(r[s])) === solde(fec, String(r[compte])) ? [] : [`${r[compte]} : Excel ${r[s]}, FEC ${solde(fec, String(r[compte]))}`]));
    assert.deepEqual(ecarts, []);
    for (const n of ["5112", "5115", "530", "44571", "44574", "44566", "512"]) assert.ok(c.some((r) => String(r[compte]) === n), `le compte ${n} manque à la balance`);
  });

  await test("l'Excel : chaque ligne de la banque, et chaque achat avec sa TVA", () => {
    const b = onglet(d, "Banque");
    assert.equal(b.slice(1).filter((r) => /^\d{4}-\d{2}-\d{2}$|^\d{2}\/\d{2}\/\d{4}$/.test(String(r[colonne(b, "Date")]))).length, 13, "treize lignes au relevé");
    const a = onglet(d, "Achats");
    const tva = a[0]!.findIndex((t) => /^TVA/.test(String(t)));
    assert.ok(tva >= 0, `pas de colonne de TVA aux achats : ${JSON.stringify(a[0])}`);
    const total = a.find((r) => r.includes("Total"));
    assert.equal(arrondi(Number(total?.[tva])), totalAu(fec, "44566", "debit") - 200, "la TVA des achats de l'Excel n'est pas celle du FEC (hors autoliquidation)");
  });

  await test("l'Excel s'ouvre, et sa première feuille est celle des ventes", () => {
    const premiere = lireClasseur(d.excel);
    assert.equal(premiere[0]?.[0], "N° de facture");
    assert.equal(premiere.length, onglet(d, "Ventes").length);
  });

  await test("le PDF : ce qui est encaissé, c'est tout ce qui a été payé en novembre", () => {
    // Les quatre chiffres de la première page, dans leur ordre, sous leurs titres.
    const quatre = pdf.match(/FACTURÉHORSTAXE([^€]+€)ENCAISSÉ([^€]+€)RESTEDÛ([^€]+€)DÉPENSES([^€]+€)/)?.slice(1);
    // Encaissé : 1 440 + 1 100 + 600 + 360 + 800 + 960 + 480 + 300.
    assert.deepEqual(quatre, ["7550,00€", "+6040,00€", "3300,00€", "-2685,00€"]);
  });

  await test("le PDF : chaque facture de novembre et chaque pièce y sont", () => {
    for (const f of [martin, durand, petit, roux, tilleuls, blanc, mairie, lambert]) assert.ok(pdf.includes(f.numero), `${f.numero} (${f.client}) manque au PDF`);
    for (const mot of ["TOTALENERGIES", "PointP", "Ticketperdu", "Élagage"]) assert.ok(pdf.includes(mot), `« ${mot} » manque au PDF`);
    assert.ok(!/attend(ent)?(sa|leur)(pièce|justificatif)/i.test(pdf), "le PDF dit qu'une ligne attend sa pièce");
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  await fermerLimiteur();
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await fermerLimiteur();
  await pool.end();
  process.exit(1);
});
