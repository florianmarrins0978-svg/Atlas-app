import type { CompteDuPaiement } from "./achats-par-la-piece";
import { nomDuDossierArrete } from "./annulations-au-registre";
import { enMinuscule } from "./capitale";
import { centimesEnEuros } from "./euros";
import { estPaiementDeClient, libelleDuCompte, nomCategorie, type CleCompta, type IntitulesDesComptes, type NumerosChoisis } from "./categories-comptables";
import { marcheDeLaCaisse, type LigneComptable, type MouvementDeCaisse } from "./dossier-du-comptable";
import { ecrituresDuDossier, type ComptesDuDossier } from "./fec-import";
import { jourNumerique } from "./jour";
import { dansLeDossier, type FenetreDuDossier } from "./pour-mon-comptable";

/**
 * UNE LIGNE D'UN DOSSIER ARRÊTÉ, CORRIGÉE DEPUIS (migration 0258).
 *
 * Une ligne rejetée, puis corrigée, se corrigeait à l'écran et dans aucun FEC :
 * un ticket de 10 € lu 100 € restait 100 € chez son comptable pour toujours
 * (trouvé le 23 décembre 2026, après son ticket scanné deux fois).
 *
 * **Tant que personne n'a emporté ses fichiers, la correction entre dans
 * l'arrêté** (migration 0259, sa planche du 23 décembre 2026) : ils se refont
 * avec elle à leur sortie (`sortirLeDossier`).
 *
 * **Sortis, ils ne bougent plus, et le dossier suivant écrit la différence**,
 * comme il annule un règlement retiré (`ecritures-correctives.ts`) : une
 * écriture au jour du geste, qui reprend ce que l'arrêté avait mis sur chaque
 * compte et y met ce que la ligne dit maintenant. L'arrêté et sa correction,
 * additionnés, donnent les comptes justes.
 *
 * L'avant et l'après se gardent AU GESTE (`enRectifiant`) : l'arrêté se relit
 * dans les données d'aujourd'hui, et rien d'autre ne dit ce qu'il avait écrit.
 */

/** Ce que l'arrêt garde de ses réglages : les numéros de compte et leurs intitulés, la forme juridique qui en décide certains, et la franchise. */
export type ReglagesDuDossier = { numeros: NumerosChoisis; intitules: IntitulesDesComptes; formeJuridique: string | null; franchise: boolean };

/** Le numéro donné à chaque entrée d'un dossier (« A 012 »), et son jour : la suite de l'année repart de ce compte-là. */
export type PiecesDuDossier = Record<string, { ref: string; jour: string }>;

/** Ce qu'une entrée met sur un compte, débit moins crédit, en centimes. */
export type NetDuCompte = { compte: string; lib: string; aux: string; auxLib: string; montant: number };

/**
 * Ce que la base gardait derrière l'entrée, tel quel : de quoi « Remettre comme
 * avant » sans rien recalculer. Rien n'en est écrit dans un fichier.
 */
export type SaisiDeLEntree = {
  categorie: CleCompta | null;
  tvaLue: string | null;
  ticket: { fournisseur: string; totalTtc: string | null; tauxTva: string | null; tvaTicket: string | null; tvaDeductible: string; tvaAutoliquidee: string | null } | null;
};

/** Une entrée telle qu'un FEC l'écrit : ce que son comptable en lit, et ce qu'elle met sur chaque compte. */
export type EtatEcrit = {
  ref: string;
  jour: string;
  /** Le jour de sa pièce, quand elle en a une. */
  pieceDate: string | null;
  libelle: string;
  sens: "entree" | "sortie";
  tiers: string | null;
  cle: CleCompta;
  compte: string;
  /** L'intitulé de ce compte, tel que le FEC le donne. */
  intitule: string;
  /** En centimes, comme tout ce qui suit. */
  ttc: number;
  ht: number;
  tva: number;
  autoliquidee: number;
  /** Un achat entré par sa seule pièce : d'où sort son paiement. Absent d'une ligne de banque. */
  sansLigne: { paiement: CompteDuPaiement | null } | null;
  comptes: NetDuCompte[];
  /**
   * Ce qu'elle prend à la caisse, et sous quel numéro : un achat en espèces, un
   * dépôt à la banque. La part d'un achat que la caisse n'avait pas (l'apport)
   * n'est pas dans `comptes` : elle se sait quand la caisse du dossier est
   * parcourue (`marcheAvecLesRectifications`).
   */
  caisse: { compte: string; achat: number; depot: number };
  /** L'achat que l'entrée écrit, et le jour où Ma TVA le compte (`src/lib/tva-des-achats.ts`) ; `null` : elle n'en écrit aucun. */
  achat: { id: string; jour: string } | null;
  saisi: SaisiDeLEntree;
};

const cleDuNet = (n: Pick<NetDuCompte, "compte" | "aux">) => `${n.compte} ${n.aux}`;

/** Additionne des nets, compte par compte ; un compte qui retombe à zéro n'y est plus. */
export function additionner(nets: readonly NetDuCompte[]): NetDuCompte[] {
  const par = new Map<string, NetDuCompte>();
  for (const n of nets) {
    const deja = par.get(cleDuNet(n));
    par.set(cleDuNet(n), { ...n, montant: (deja?.montant ?? 0) + n.montant });
  }
  return [...par.values()].filter((n) => n.montant !== 0).sort((a, b) => cleDuNet(a).localeCompare(cleDuNet(b)));
}

const opposes = (nets: readonly NetDuCompte[]) => nets.map((n) => ({ ...n, montant: -n.montant }));

/** Les réglages sous lesquels une ligne s'écrit. */
export type ReglagesDUneLigne = { comptes: ComptesDuDossier; franchise: boolean; intitules: IntitulesDesComptes };

/**
 * Ce que la ligne met sur chaque compte, lu dans les écritures que le FEC en
 * fait (`ecrituresDuDossier`) : une seconde règle finirait par corriger autre
 * chose que ce qui a été écrit.
 *
 * **Une ligne payée par une facture ou un acompte de Cause ne se lit pas
 * ainsi** : le règlement s'écrit et s'annule de son côté (0252), et une ligne
 * rangée le rejoint par le compte d'attente (`entreeDuReglement`). Ce qui
 * reste à la ligne, c'est l'argent arrivé, en attente de ce qu'il paie, et ce
 * qu'elle apporte au-delà du règlement.
 */
export function netsDeLaLigne(l: LigneComptable, x: ReglagesDUneLigne): NetDuCompte[] {
  const lue = l.facture ? { ...l, facture: { ...l.facture, paiement: l.facture.paiement && { ...l.facture.paiement, cle: "aClasser" as const } } } : l;
  const ecritures = ecrituresDuDossier(
    {
      du: l.jour,
      au: l.jour,
      exigibilite: "encaissements",
      franchise: x.franchise,
      comptes: x.comptes,
      ventes: [],
      lignes: [lue],
      reglements: [],
      corrections: [],
      rectifications: [],
      facturesDAcompte: new Map(),
    },
    x.intitules
  );
  return additionner(ecritures.map((e) => ({ compte: e.compte, lib: e.compteLib, aux: e.aux, auxLib: e.auxLib, montant: e.debit - e.credit })));
}

/** L'état d'une ligne, tel que son dossier l'écrit. L'apport d'un achat en espèces se compte à part. */
export function etatDeLaLigne(l: LigneComptable, x: ReglagesDUneLigne, { achat, saisi }: Pick<EtatEcrit, "achat" | "saisi">): EtatEcrit {
  return {
    ref: l.ref,
    jour: l.jour,
    pieceDate: l.pieceDate,
    libelle: l.libelle,
    sens: l.sens,
    tiers: l.tiers,
    cle: l.cle,
    compte: l.compte,
    intitule: libelleDuCompte(l.compte, l.cle, x.intitules),
    ttc: l.ttc,
    ht: l.ht,
    tva: l.tva,
    autoliquidee: l.autoliquidee ?? 0,
    sansLigne: l.sansLigne ? { paiement: l.sansLigne.paiement } : null,
    comptes: netsDeLaLigne(l.sansLigne ? { ...l, sansLigne: { ...l.sansLigne, apport: 0 } } : l, x),
    caisse: { compte: x.comptes.caisse, achat: l.sansLigne?.paiement === "caisse" ? l.ttc : 0, depot: l.cle === "especesDeposees" ? l.ttc : 0 },
    achat,
    saisi,
  };
}

/** L'argent d'un client, ou celui qui attend encore ce qu'il paie : le règlement se dit de son côté (0252), jamais par sa ligne. */
const paieUnClient = (e: EtatEcrit) => estPaiementDeClient(e.cle) || (e.cle === "aClasser" && e.sens === "entree");

/** Deux états qui disent la même chose, à l'écran comme sur chaque compte. */
export function memeEtat(a: EtatEcrit | null, b: EtatEcrit | null): boolean {
  if (a === null || b === null) return a === b;
  const memes = (paieUnClient(a) && paieUnClient(b)) || (["jour", "pieceDate", "tiers", "cle", "compte", "intitule", "ttc", "ht", "tva", "autoliquidee", "libelle"] as const).every((c) => a[c] === b[c]);
  return memes && additionner([...a.comptes, ...opposes(b.comptes)]).length === 0;
}

/** L'entrée d'un dossier que vise une correction : une ligne de banque, ou un ticket entré seul. */
export type Rectification = {
  id: string;
  dossierId: string;
  mouvementId: string | null;
  achatId: string | null;
  avant: EtatEcrit | null;
  apres: EtatEcrit | null;
  /** Le comptable qui a corrigé lui-même ; `null` : le patron. */
  comptable: string | null;
  /** « Déjà fait dans mon logiciel » : aucun dossier ne l'écrit. */
  ailleursLe: Date | null;
  /** Elle est, ou entrera à leur sortie, dans les fichiers de son dossier (`estDansLArrete`) : aucun autre ne l'écrit. */
  dansLArrete: boolean;
  jour: string;
  saisieLe: Date;
};

/**
 * Une correction est dans l'arrêté tant que personne n'en a emporté un fichier
 * (`sortiLe`), et le reste si la version refaite à leur sortie l'a lue
 * (`composeLe`). Sinon elle s'écrit au dossier suivant.
 */
export const estDansLArrete = (d: { sortiLe: Date | null; composeLe: Date | null }, saisieLe: Date): boolean =>
  d.sortiLe === null || (d.composeLe !== null && saisieLe.getTime() <= d.composeLe.getTime());

/** L'entrée corrigée, d'un dossier à l'autre : un achat et son paiement à part en sont deux, dans deux dossiers. */
export const cleDeLEntree = (r: Pick<Rectification, "dossierId" | "mouvementId" | "achatId">) => `${r.dossierId}:${r.mouvementId ?? r.achatId}`;

/** Les corrections d'une même entrée, réunies : ce qu'elle disait, ce qu'elle dit, et ce qui a bougé entre les deux. */
export type LigneRectifiee = {
  cle: string;
  dossierId: string;
  ref: string;
  /** Le jour du dernier geste : l'écriture en porte la date. */
  jour: string;
  avant: EtatEcrit | null;
  apres: EtatEcrit | null;
  comptes: NetDuCompte[];
  /** Ce que la caisse rend (négatif) ou donne de plus, par un achat en espèces et par un dépôt. */
  caisse: { compte: string; achat: number; depot: number };
};

/** Les corrections de chaque entrée, dans l'ordre où elles ont été faites. */
function parEntree(rangees: readonly Rectification[]): Map<string, Rectification[]> {
  const par = new Map<string, Rectification[]>();
  for (const r of [...rangees].sort((a, b) => a.saisieLe.getTime() - b.saisieLe.getTime())) par.set(cleDeLEntree(r), [...(par.get(cleDeLEntree(r)) ?? []), r]);
  return par;
}

/** Tout ce qu'une entrée corrigée a dit, de son arrêt à aujourd'hui. */
export function etatsParEntree(toutes: readonly Rectification[]): Map<string, EtatEcrit[]> {
  return new Map([...parEntree(toutes)].map(([cle, suite]) => [cle, [suite[0]!.avant, ...suite.map((r) => r.apres)].filter((e) => e !== null)]));
}

/** Qui a eu le dernier mot sur une entrée corrigée, et ce qu'il y a changé, de son premier geste au dernier. */
export type DerniereMain = Pick<Rectification, "dossierId" | "mouvementId" | "achatId" | "comptable" | "dansLArrete" | "jour" | "avant" | "apres"> & { cle: string; faiteLe: Date };

/**
 * QUI A CORRIGÉ EN DERNIER, le patron ou sa comptable, entrée par entrée : ce
 * que l'un lit de l'autre, et ce que « Remettre comme avant » défait (`avant`).
 * Remise comme avant, la correction n'en est plus une.
 */
export function dernieresMains(toutes: readonly Rectification[]): DerniereMain[] {
  return [...parEntree(toutes)].flatMap(([cle, suite]) => {
    const { dossierId, mouvementId, achatId, comptable, dansLArrete, jour, apres, saisieLe } = suite.at(-1)!;
    const { avant } = suite[suite.findLastIndex((r) => (r.comptable === null) !== (comptable === null)) + 1]!;
    return memeEtat(avant, apres) ? [] : [{ cle, dossierId, mouvementId, achatId, comptable, dansLArrete, jour, avant, apres, faiteLe: saisieLe }];
  });
}

/**
 * Où une correction qui n'est pas dans les fichiers de l'arrêté s'écrira, tant
 * que le dossier suivant n'est pas arrêté : dans celui-ci, ou nulle part si sa
 * comptable l'a déjà faite dans son logiciel. Écrite, elle ne se choisit plus.
 *
 * `ids` : les gestes qui ont reçu la même réponse que le dernier. Une première
 * correction déjà faite chez elle ne revient pas avec la seconde.
 */
export function corrigeesAuChoix(toutes: readonly Rectification[], dernierArret: Date): Map<string, { ids: string[]; ailleurs: boolean }> {
  const quand = (r: Rectification) => r.ailleursLe?.getTime() ?? null;
  return new Map(
    [...parEntree(toutes.filter((r) => !r.dansLArrete && r.saisieLe > dernierArret))].flatMap(([cle, suite]) => {
      const memes = suite.filter((r) => quand(r) === quand(suite.at(-1)!));
      return ceQuiABouge(memes).length > 0 ? [[cle, { ids: memes.map((r) => r.id), ailleurs: quand(memes[0]!) !== null }] as const] : [];
    })
  );
}

/** Ce que ces corrections d'une même entrée changent sur chaque compte. */
const ceQuiABouge = (suite: readonly Rectification[]): NetDuCompte[] => additionner(suite.flatMap((r) => [...opposes(r.avant?.comptes ?? []), ...(r.apres?.comptes ?? [])]));

function reunir(rangees: readonly Rectification[]): LigneRectifiee[] {
  return [...parEntree(rangees)].map(([cle, suite]) => {
    const avant = suite[0]!.avant;
    const derniere = suite.at(-1)!;
    // Geste par geste, et non du premier au dernier : celui que son comptable
    // a déjà fait chez lui manque à la suite, et ne doit pas y revenir.
    const somme = (f: (e: EtatEcrit) => number) => suite.reduce((s, r) => s + (r.apres ? f(r.apres) : 0) - (r.avant ? f(r.avant) : 0), 0);
    const nomme = (avant ?? suite.find((r) => r.apres !== null)!.apres)!;
    return {
      cle,
      dossierId: derniere.dossierId,
      ref: nomme.ref,
      jour: derniere.jour,
      avant,
      apres: derniere.apres,
      comptes: ceQuiABouge(suite),
      caisse: { compte: nomme.caisse.compte, achat: somme((e) => e.caisse.achat), depot: somme((e) => e.caisse.depot) },
    };
  });
}

/**
 * Celles que ce dossier écrit : corrigées pendant lui, comme toute saisie, une
 * fois sortis les fichiers du leur, et que son comptable n'a pas déjà faites
 * chez lui.
 */
export function rectificationsDuDossier(toutes: readonly Rectification[], fenetre: FenetreDuDossier): LigneRectifiee[] {
  return reunir(toutes.filter((r) => !r.dansLArrete && r.ailleursLe === null && dansLeDossier(fenetre, r.jour, r.saisieLe))).filter((l) => l.comptes.length > 0);
}

/** Ce que les fichiers de son dossier disent de chaque entrée corrigée : la dernière correction qui y est entrée, sinon ce qu'elle disait à l'arrêt. */
export function etatsALArret(toutes: readonly Rectification[]): Map<string, EtatEcrit | null> {
  const entrees = dernieresRectifications(toutes.filter((r) => r.dansLArrete));
  return new Map([...dernieresRectifications(toutes)].map(([cle, l]) => [cle, (entrees.get(cle) ?? { apres: l.avant }).apres]));
}

/** Ce que les fichiers d'un dossier arrêté disent de ses entrées corrigées, à leur sortie. */
export const corrigeesDans = (dossierId: string, toutes: readonly Rectification[]): LigneRectifiee[] => [
  ...dernieresRectifications(toutes.filter((r) => r.dossierId === dossierId && r.dansLArrete)).values(),
];

/** Celles qui changent ses fichiers : pas encore sorti, il se refera avec elles. */
export const corrigeesQuiLeRefont = (dossierId: string, toutes: readonly Rectification[]): LigneRectifiee[] =>
  corrigeesDans(dossierId, toutes).filter((l) => !memeEtat(l.avant, l.apres));

/** Ce que chaque entrée corrigée dit aujourd'hui, toutes corrections faites. */
export function dernieresRectifications(toutes: readonly Rectification[]): Map<string, LigneRectifiee> {
  return new Map(reunir(toutes).map((l) => [l.cle, l]));
}

/** Une correction prête pour ses fichiers : l'apport qu'elle ajoute (ou rend, en négatif), en centimes. */
export type RectificationEcrite = LigneRectifiee & { apport: number };

/**
 * LA CAISSE D'UN DOSSIER, CORRECTIONS COMPRISES. Un achat en espèces corrigé
 * à la baisse rend d'abord ce que le patron avait mis de sa poche, puis la
 * caisse ; à la hausse, il prend la caisse du jour, et le reste est un apport,
 * comme tout achat (`marcheDeLaCaisse`).
 *
 * `apportsEcrits` : la part de sa poche de chaque achat des dossiers d'avant,
 * par entrée ; elle est mise à jour ici, pour le dossier qui vient ensuite.
 */
export function marcheAvecLesRectifications(
  avant: number,
  m: { recues: readonly MouvementDeCaisse[]; deposees: readonly MouvementDeCaisse[]; achats: readonly MouvementDeCaisse[] },
  rectifiees: readonly LigneRectifiee[],
  apportsEcrits: Map<string, number>
): { solde: number; manque: { jour: string; manque: number } | null; apports: number[]; rectifiees: RectificationEcrite[] } {
  const rendus = rectifiees.map((r) => Math.min(Math.max(-r.caisse.achat, 0), apportsEcrits.get(r.cle) ?? 0));
  // Ce qui revient à la caisse, une fois rendue la part de sa poche.
  const revient = (r: LigneRectifiee, i: number) => Math.max(-r.caisse.achat, 0) - rendus[i]! + Math.max(-r.caisse.depot, 0);
  const enPlus = rectifiees.filter((r) => r.caisse.achat > 0);
  const marche = marcheDeLaCaisse(avant, {
    recues: [...m.recues, ...rectifiees.map((r, i) => ({ jour: r.jour, montant: revient(r, i) })).filter((x) => x.montant > 0)],
    deposees: [...m.deposees, ...rectifiees.filter((r) => r.caisse.depot > 0).map((r) => ({ jour: r.jour, montant: r.caisse.depot }))],
    achats: [...m.achats, ...enPlus.map((r) => ({ jour: r.jour, montant: r.caisse.achat }))],
  });
  const ecrites = rectifiees.map((r, i): RectificationEcrite => {
    const j = enPlus.indexOf(r);
    const apport = j < 0 ? -rendus[i]! : marche.apports[m.achats.length + j]!;
    apportsEcrits.set(r.cle, (apportsEcrits.get(r.cle) ?? 0) + apport);
    return { ...r, apport };
  });
  return { ...marche, apports: marche.apports.slice(0, m.achats.length), rectifiees: ecrites };
}

/** Les mouvements de l'écriture : la différence de chaque compte, la part de sa poche passée de la caisse à l'apport. */
function comptesDeLaRectification(r: RectificationEcrite, apport: { compte: string; lib: string }): NetDuCompte[] {
  if (r.apport === 0) return r.comptes;
  const caisse = r.comptes.find((c) => c.compte === r.caisse.compte && c.aux === "");
  return additionner([
    ...r.comptes,
    { compte: r.caisse.compte, lib: caisse?.lib ?? nomCategorie("caisse"), aux: "", auxLib: "", montant: r.apport },
    { compte: apport.compte, lib: apport.lib, aux: "", auxLib: "", montant: -r.apport },
  ]);
}

/** Une correction telle que les trois fichiers du dossier l'impriment. */
export type RectificationImprimee = {
  ref: string;
  jour: string;
  /** Le jour de la pièce que l'arrêté a écrite. */
  pieceDate: string;
  lib: string;
  /** « dossier d'octobre », où son comptable retrouve la ligne. */
  origine: string;
  tiers: string | null;
  /** « 10,00 € au lieu de 100,00 € ». */
  changements: string[];
  comptes: NetDuCompte[];
};

/** Les corrections du dossier, prêtes pour son PDF, son Excel et son FEC : une seule fois, pour les trois. */
export function rectificationsEcrites(rectifiees: readonly RectificationEcrite[], arrets: readonly { id: string; du: string; au: string }[], apport: { compte: string; lib: string }): RectificationImprimee[] {
  return rectifiees.flatMap((r) => {
    const arret = arrets.find((a) => a.id === r.dossierId);
    if (!arret) throw new Error(`Le dossier ${r.dossierId} d'une correction est introuvable.`);
    const comptes = comptesDeLaRectification(r, apport);
    const nomme = (r.avant ?? r.apres)!;
    if (comptes.length === 0) return [];
    return [
      {
        ref: r.ref,
        jour: r.jour,
        pieceDate: nomme.pieceDate ?? nomme.jour,
        lib: libelleDeLaRectification(r, arret),
        origine: nomDuDossierArrete(arret, r.jour),
        tiers: (r.apres ?? nomme).tiers,
        changements: changementsEnMots(r.avant, r.apres),
        comptes,
      },
    ];
  });
}

/**
 * « Correction de A 012, dossier d'octobre, Jardiland » : la pièce que son
 * comptable a déjà, et où il la retrouve.
 */
function libelleDeLaRectification(r: Pick<LigneRectifiee, "ref" | "jour" | "avant" | "apres">, dossier: { du: string; au: string }): string {
  const tiers = r.apres?.tiers ?? r.avant?.tiers ?? null;
  return [`${r.apres === null ? "Retrait" : "Correction"} de ${r.ref}`, nomDuDossierArrete(dossier, r.jour), ...(tiers ? [tiers] : [])].join(", ");
}

/**
 * Ce qui a changé, dans les mots que lisent le patron et son comptable :
 * « 10,00 € au lieu de 100,00 € ». Rien (`[]`) quand rien de lisible n'a bougé.
 */
export function changementsEnMots(avant: EtatEcrit | null, apres: EtatEcrit | null): string[] {
  if (avant === null) return [];
  if (apres === null) return [`Retiré, ${centimesEnEuros(avant.ttc)}`];
  const mots: string[] = [];
  const auLieu = (neuf: string, vieux: string) => mots.push(`${neuf} au lieu de ${vieux}`);
  if (apres.ttc !== avant.ttc) auLieu(centimesEnEuros(apres.ttc), centimesEnEuros(avant.ttc));
  if (apres.tva !== avant.tva) auLieu(`TVA ${centimesEnEuros(apres.tva)}`, centimesEnEuros(avant.tva));
  if (apres.autoliquidee !== avant.autoliquidee) auLieu(`TVA autoliquidée ${centimesEnEuros(apres.autoliquidee)}`, centimesEnEuros(avant.autoliquidee));
  if (apres.cle !== avant.cle) auLieu(nomCategorie(apres.cle), nomCategorie(avant.cle));
  else {
    if (apres.compte !== avant.compte) auLieu(`compte ${apres.compte}`, avant.compte);
    if (apres.intitule !== avant.intitule) auLieu(apres.intitule, avant.intitule);
  }
  if ((apres.tiers ?? "") !== (avant.tiers ?? "")) auLieu(apres.tiers ?? "sans nom", avant.tiers ?? "sans nom");
  // Le libellé d'une ligne est celui de sa banque ; celui d'un ticket seul dit son paiement.
  if (avant.sansLigne && apres.sansLigne && apres.libelle !== avant.libelle) auLieu(enMinuscule(apres.libelle), enMinuscule(avant.libelle));
  if (apres.jour !== avant.jour) auLieu(`le ${jourNumerique(apres.jour)}`, `le ${jourNumerique(avant.jour)}`);
  else if (apres.pieceDate !== avant.pieceDate && apres.pieceDate && avant.pieceDate) auLieu(`pièce du ${jourNumerique(apres.pieceDate)}`, `du ${jourNumerique(avant.pieceDate)}`);
  return mots;
}
