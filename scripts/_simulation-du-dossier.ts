import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import { noterPaiement, noterPaiementDans } from "../src/server/repositories/paiements-facture";
import { withEntreprise } from "../src/server/db/with-entreprise";
import type { MouvementEnBase } from "../src/server/repositories/banque";
import { lireLesLignes } from "../src/server/repositories/pour-mon-comptable";
import { lireLeDossierArrete } from "../src/server/repositories/dossiers-comptables";
import { lireObjet } from "../src/server/storage";
import { composerLeDossier, type DossierCompose } from "../src/server/dossier-comptable";
import { ajouterAchatAction } from "../src/app/termines/tva/actions";
import type { NatureAchat } from "../src/lib/achat-tva";
import type { Feuille } from "../src/lib/xlsx";

// ═══════════════════════════════════════════════════════════════════════════
// CE QUE LES SIMULATIONS DU DOSSIER PARTAGENT : les gestes du patron, et la
// relecture des trois fichiers (`test-dossier-simule-db.ts`,
// `test-dossier-deux-mois-db.ts`, `test-dossier-sans-banque-db.ts`).
//
// Les gestes passent par les portes qu'il emprunte (`CLAUDE.md` §5 quater),
// jamais par une donnée posée à la main. La relecture ne reprend aucune règle
// du produit : un FEC relu par la fonction qui l'écrit serait juste par
// construction.
// ═══════════════════════════════════════════════════════════════════════════

/** Les lignes du relevé entre deux jours, lues sous son entreprise. */
export const lignesDuReleve = (ctx: Ctx, du: string, au: string) => withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireLesLignes(tx, du, au));

export type Ctx = { utilisateurId: string; entrepriseId: string };
/** Le FEC d'un dossier arrêté tel qu'il attend au stockage, sans que ses fichiers sortent. */
export async function fecArrete(ctx: Ctx, id: string): Promise<string> {
  const d = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireLeDossierArrete(tx, id));
  return (await lireObjet(d!.fecCle!)).toString("latin1");
}
export const le = (jour: string) => new Date(`${jour}T10:00:00Z`);
export const arrondi = (n: number) => Math.round(n * 100) / 100;

export type Achat = { fournisseur: string; date: string; ttc?: string; tva?: string; moyen?: string; nature?: NatureAchat; photoCle?: string; autoliquidation?: boolean; payeLe?: string };

/** Le formulaire de la feuille d'achat, tel que l'écran l'envoie. */
export function feuille(t: Achat): FormData {
  const fd = new FormData();
  const nature = t.nature ?? "materiel";
  const champs = {
    fournisseur: t.fournisseur,
    dateAchat: t.date,
    totalTtc: t.ttc,
    tauxTva: "20",
    tvaTicket: t.tva,
    nature,
    vehicule: nature === "carburant" ? "utilitaire" : undefined,
    saisie: t.photoCle ? "scan" : "main",
    photoCle: t.photoCle,
    moyen: t.moyen,
    payeLe: t.payeLe,
    autoliquidation: t.autoliquidation ? "20" : undefined,
  };
  for (const [k, v] of Object.entries(champs)) if (v !== undefined) fd.set(k, v);
  return fd;
}

/** Un achat saisi par la porte qu'il emprunte : l'action de la feuille. */
export async function acheter(t: Achat): Promise<string> {
  const r = await ajouterAchatAction(feuille(t));
  assert.ok(r.ok, `l'achat chez ${t.fournisseur} est refusé : ${!r.ok ? r.raison : ""}`);
  return r.id;
}

/** Le dossier de ces jours, composé tel que « Voir le dossier » le montre. */
export async function composer(ctx: Ctx, du: string | null, au: string, maintenant: string): Promise<DossierCompose> {
  const r = await composerLeDossier(ctx, { du, au, maintenant: le(maintenant) });
  assert.ok(r.ok, `le dossier ne se compose pas : ${!r.ok ? r.raison : ""}`);
  return r.dossier;
}

/** Une facture émise pour de bon, ses lignes à leurs taux. */
export async function vendre(ctx: Ctx, client: string, lignes: { ht: string; taux: string }[], jour: string) {
  const c = await clientsRepo.creerClient(ctx, { nom: client, telephone: "0612345678" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: `Chez ${client}`, adresseChantier: "5 rue des Lilas", clientId: c.id });
  for (const [i, l] of lignes.entries()) await prixRepo.ajouterLignePrix(ctx, chantier.id, `Travaux ${i + 1}`, l.ht, { tauxTva: l.taux });
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  const f = await emettreFacture(ctx, (await terminerChantier(ctx, chantier.id, le(jour))).id, le(jour));
  assert.ok(f?.id && f.numeroCommercial, `la facture de ${client} n'est pas émise : la simulation ne mesure rien`);
  return { id: f.id as string, numero: f.numeroCommercial as string, client, totalTva: String(f.totalTva), totalTtc: String(f.totalTtc) };
}

/** « Il m'a payé », depuis Terminés. */
export async function noter(ctx: Ctx, factureId: string, demande: Parameters<typeof noterPaiement>[2]) {
  const r = await noterPaiement(ctx, factureId, demande);
  assert.ok(r.ok, `paiement refusé : ${!r.ok ? r.raison : ""}`);
}

/** Ce qu'aucune tuile ne note : l'avance immédiate, que l'Urssaf verse, et un règlement d'avant qui ne dit pas son moyen. */
export async function noterSansTuile(ctx: Ctx, factureId: string, demande: Parameters<typeof noterPaiementDans>[3]) {
  const r = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => noterPaiementDans(tx, ctx, factureId, demande));
  assert.ok(r.ok, `paiement refusé : ${!r.ok ? r.raison : ""}`);
}

export const ligneBanque = (cle: string, jour: string, montant: string, sens: "entree" | "sortie", libelle: string): MouvementEnBase => ({
  cle,
  date: jour,
  montant,
  sens,
  contrepartie: null,
  libelle,
});

export async function ligneDe(ctx: Ctx, libelle: string, du: string, au: string) {
  const l = (await lignesDuReleve(ctx, du, au)).find((x) => x.libelle === libelle);
  assert.ok(l, `la ligne « ${libelle} » est introuvable : la simulation ne mesure rien`);
  return l;
}

// ─── Le FEC relu, colonne par colonne ────────────────────────────────────────

export type LigneFec = { [colonne: string]: string | number; debit: number; credit: number } & Partial<
  Record<"JournalCode" | "EcritureNum" | "EcritureDate" | "CompteNum" | "CompteLib" | "CompAuxNum" | "CompAuxLib" | "EcritureLib" | "EcritureLet" | "DateLet", string>
>;
export function lireFec(texte: string): LigneFec[] {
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
export const solde = (fec: LigneFec[], compte: string, filtre: (l: LigneFec) => boolean = () => true) =>
  arrondi(fec.filter((l) => l.CompteNum === compte && filtre(l)).reduce((s, l) => s + l.debit - l.credit, 0));
export const totalAu = (fec: LigneFec[], compte: string, cote: "debit" | "credit") =>
  arrondi(fec.filter((l) => l.CompteNum === compte).reduce((s, l) => s + l[cote], 0));
/** Les lignes du FEC d'un journal, pour un fournisseur : les écritures qui le touchent, toutes leurs lignes. */
export function ecrituresDe(fec: LigneFec[], nom: string, journal: string): LigneFec[] {
  const nums = new Set(fec.filter((l) => l.CompAuxLib === nom && l.JournalCode === journal).map((l) => l.EcritureNum));
  return fec.filter((l) => l.JournalCode === journal && nums.has(l.EcritureNum));
}

/**
 * LE FORMAT DU FEC, relu sans le code qui l'écrit : l'en-tête de l'arrêté du
 * 29 juillet 2013 (article A47 A-1 du livre des procédures fiscales), écrit
 * ici en toutes lettres, puis ce que chaque ligne et chaque écriture doivent
 * tenir. Rend la liste des fautes, vide quand tout tient.
 *
 * `ValidDate` n'est pas exigée : ce fichier remplit le logiciel du comptable,
 * qui valide lui-même ; le FEC de l'exercice reste le sien.
 */
export function fautesDeFormat(texte: string, du: string, au: string): string[] {
  const fautes: string[] = [];
  const ENTETE = "JournalCode\tJournalLib\tEcritureNum\tEcritureDate\tCompteNum\tCompteLib\tCompAuxNum\tCompAuxLib\tPieceRef\tPieceDate\tEcritureLib\tDebit\tCredit\tEcritureLet\tDateLet\tValidDate\tMontantdevise\tIdevise";
  if (!texte.endsWith("\r\n")) fautes.push("le fichier ne finit pas par CR LF");
  const brutes = texte.split("\r\n").filter((l) => l.length > 0);
  if (brutes.some((l) => l.includes("\n"))) fautes.push("une ligne finit par LF seul");
  if (brutes[0] !== ENTETE) fautes.push(`en-tête : « ${brutes[0]} »`);
  const jourValide = (j: string) => /^\d{8}$/.test(j) && !Number.isNaN(Date.parse(`${j.slice(0, 4)}-${j.slice(4, 6)}-${j.slice(6, 8)}T00:00:00Z`)) && new Date(`${j.slice(0, 4)}-${j.slice(4, 6)}-${j.slice(6, 8)}T00:00:00Z`).toISOString().slice(0, 10).replace(/-/g, "") === j;
  const debut = du.replace(/-/g, "");
  const fin = au.replace(/-/g, "");
  const intitule = new Map<string, string>();
  const tiers = new Map<string, string>();
  const ecritures = new Map<string, { journal: string; date: string; debit: number; credit: number; lignes: number }>();
  const vues: string[] = [];
  const lettres = new Map<string, number>();
  for (const [i, brute] of brutes.slice(1).entries()) {
    const c = brute.split("\t");
    const ou = `ligne ${i + 2}`;
    if (c.length !== 18) {
      fautes.push(`${ou} : ${c.length} colonnes`);
      continue;
    }
    const [journal, journalLib, num, date, compte, compteLib, aux, auxLib, , pieceDate, lib, debit, credit, lettre, dateLet] = c as [string, ...string[]];
    if (!["VT", "HA", "BQ", "CA", "OD"].includes(journal) || !journalLib) fautes.push(`${ou} : journal « ${journal} »`);
    if (!num) fautes.push(`${ou} : sans numéro d'écriture`);
    if (!jourValide(date!) || date! < debut || date! > fin) fautes.push(`${ou} : date d'écriture ${date} hors du dossier`);
    if (!jourValide(pieceDate!)) fautes.push(`${ou} : date de pièce ${pieceDate}`);
    if (!/^\d{3,}$/.test(compte!) || !compteLib) fautes.push(`${ou} : compte « ${compte} » « ${compteLib} »`);
    if (intitule.has(compte!) && intitule.get(compte!) !== compteLib) fautes.push(`${ou} : le ${compte} s'appelle « ${intitule.get(compte!)} » puis « ${compteLib} »`);
    intitule.set(compte!, compteLib!);
    if (Boolean(aux) !== Boolean(auxLib)) fautes.push(`${ou} : compte auxiliaire « ${aux} » sans son nom, ou l'inverse`);
    if (aux && tiers.has(aux) && tiers.get(aux) !== auxLib) fautes.push(`${ou} : le tiers ${aux} s'appelle « ${tiers.get(aux)} » puis « ${auxLib} »`);
    if (aux) tiers.set(aux, auxLib!);
    if (!lib) fautes.push(`${ou} : sans libellé`);
    if (!/^\d+,\d{2}$/.test(debit!) || !/^\d+,\d{2}$/.test(credit!)) fautes.push(`${ou} : montants « ${debit} » « ${credit} »`);
    const d = Number(debit!.replace(",", "."));
    const k = Number(credit!.replace(",", "."));
    if ((d > 0) === (k > 0)) fautes.push(`${ou} : ${debit} au débit et ${credit} au crédit`);
    if (lettre && !jourValide(dateLet!)) fautes.push(`${ou} : lettre ${lettre} sans sa date`);
    if (!lettre && dateLet) fautes.push(`${ou} : date de lettrage sans lettre`);
    if (lettre) lettres.set(`${compte}|${aux}|${lettre}`, arrondi((lettres.get(`${compte}|${aux}|${lettre}`) ?? 0) + d - k));
    const cle = `${journal}|${num}`;
    const e = ecritures.get(cle);
    if (e) {
      if (vues.at(-1) !== cle) fautes.push(`${ou} : l'écriture ${cle} est coupée en deux endroits`);
      if (e.date !== date) fautes.push(`${ou} : l'écriture ${cle} porte deux dates`);
      e.debit = arrondi(e.debit + d);
      e.credit = arrondi(e.credit + k);
      e.lignes++;
    } else ecritures.set(cle, { journal, date: date!, debit: d, credit: k, lignes: 1 });
    vues.push(cle);
  }
  for (const [cle, e] of ecritures) {
    if (e.debit !== e.credit) fautes.push(`l'écriture ${cle} ne tombe pas juste : ${e.debit} au débit, ${e.credit} au crédit`);
    if (e.lignes < 2) fautes.push(`l'écriture ${cle} n'a qu'une ligne`);
  }
  for (const [cle, s] of lettres) if (s !== 0) fautes.push(`la lettre ${cle} laisse ${s}`);
  return fautes;
}

// ─── Le PDF relu ─────────────────────────────────────────────────────────────

export async function texteDuPdf(octets: Uint8Array): Promise<string> {
  return (await pagesDuPdf(octets)).map((textes) => textes.map((t) => t.texte).join(" ")).join("\n");
}

/** Un texte du PDF tel que pdf.js le lit : sa page (de 1), sa ligne de base et son bord gauche en points depuis le bas et la gauche, son corps. */
export type TexteLuDuPdf = { page: number; x: number; y: number; taille: number; texte: string };

/** Les textes du PDF, page par page, avec leur place : ce que la mise en page promet se mesure sur le papier même. */
export async function pagesDuPdf(octets: Uint8Array): Promise<TexteLuDuPdf[][]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const standardFontDataUrl = `${pathToFileURL(path.resolve("node_modules/pdfjs-dist/standard_fonts")).href}/`;
  const doc = await pdfjs.getDocument({ data: octets.slice(), standardFontDataUrl }).promise;
  const pages: TexteLuDuPdf[][] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const items = (await (await doc.getPage(i)).getTextContent()).items;
    pages.push(items.flatMap((x) => ("str" in x ? [{ page: i, x: x.transform[4] as number, y: x.transform[5] as number, taille: Math.abs(x.transform[3] as number), texte: x.str }] : [])));
  }
  return pages;
}
/** Le texte sans aucune espace : « 6 040,00 € » se lit « 6040,00€ », quelle que soit l'espace posée. */
export const serre = (t: string) => t.replace(/\s+/g, "");
/** Les quatre chiffres de la première page, dans leur ordre, sous leurs titres. */
export const quatreChiffres = (pdfSerre: string) => pdfSerre.match(/FACTURÉHORSTAXE([^€]+€)ENCAISSÉ([^€]+€)RESTEDÛ([^€]+€)DÉPENSES([^€]+€)/)?.slice(1);

// ─── L'Excel relu ────────────────────────────────────────────────────────────

const valeur = (c: Feuille["lignes"][number][number]) => (c.t === "nombre" || c.t === "formule" ? c.v : c.t === "vide" ? "" : c.v);
export function onglet(d: DossierCompose, nom: string): (string | number)[][] {
  const f = d.feuilles.find((x) => x.nom === nom);
  assert.ok(f, `l'onglet ${nom} manque`);
  return f.lignes.map((r) => r.map(valeur));
}
export const colonne = (rangees: (string | number)[][], titre: string) => {
  const i = rangees[0]!.indexOf(titre);
  assert.ok(i >= 0, `la colonne « ${titre} » manque : ${JSON.stringify(rangees[0])}`);
  return i;
};
/** Les écarts entre la balance de l'onglet Comptes et le FEC, compte par compte. */
export function ecartsDeLaBalance(d: DossierCompose, fec: LigneFec[]): string[] {
  const c = onglet(d, "Comptes");
  const compte = colonne(c, "Compte");
  const s = c[0]!.findIndex((t) => /^Solde/.test(String(t)));
  assert.ok(s >= 0, `pas de colonne de solde : ${JSON.stringify(c[0])}`);
  const rangees = c.slice(1).filter((r) => /^\d+$/.test(String(r[compte])));
  assert.ok(rangees.length > 0, "aucun compte relu dans l'onglet Comptes : le contrôle ne mesure rien");
  return rangees.flatMap((r) => (arrondi(Number(r[s])) === solde(fec, String(r[compte])) ? [] : [`${r[compte]} : Excel ${r[s]}, FEC ${solde(fec, String(r[compte]))}`]));
}
