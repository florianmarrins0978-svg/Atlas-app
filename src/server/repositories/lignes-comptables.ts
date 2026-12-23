import { eq, inArray } from "drizzle-orm";
import type { DbOrTx } from "../db/client";
import { achatsTva, dossiersComptables, entreprises } from "../db/schema";
import { arretQuiRange, avantLeDossier, fenetreDuDossierRange, libelleMotif, motDeLAcompte, texteDeLaLigne, titreDeLaPiece, type FenetreDuDossier } from "@/lib/pour-mon-comptable";
import { categorieDeLaLigneComptable, compteDeLaLigneSeule, lireIntitules, lireNumerosChoisis, numeroDuCompte, situationDe, type CleCompta, type CompteChange, type IntitulesDesComptes } from "@/lib/categories-comptables";
import {
  cleDeLaTva,
  enCentimes,
  marcheDeLaCaisse,
  montantsDeLaLigne,
  numeroDePiece,
  numerosDesPieces,
  prendUnNumeroA,
  reglementDe,
  reglementDeLAcompte,
  type ChiffresDeLaPiece,
  type FactureDuDossier,
  type Justificatif,
  type LigneComptable,
} from "@/lib/dossier-du-comptable";
import { caisseDesAnnulations, type Correction } from "@/lib/ecritures-correctives";
import type { ComptesDuDossier } from "@/lib/fec-import";
import { paiementDit } from "@/lib/achats-par-la-piece";
import {
  cleDeLEntree,
  etatDeLaLigne,
  etatsALArret,
  marcheAvecLesRectifications,
  rectificationsDuDossier,
  type EtatEcrit,
  type PiecesDuDossier,
  type Rectification,
  type ReglagesDuDossier,
  type SaisiDeLEntree,
} from "@/lib/rectifications";
import type { ArretEnBase } from "./dossiers-comptables";
import {
  achatDAilleurs,
  ecritureDUneLigne,
  ligneAJustifier,
  ligneDuTicketSeul,
  lireCesLignes,
  lireLeDossier,
  lireLesLignes,
  lireLesTickets,
  ticketsSeuls,
  type EcritureDeLEntree,
  type LigneDuReleve,
  type TicketEtSaPlace,
} from "./pour-mon-comptable";
import { lireEspecesRecuesAvant, lireFacturesDuDossier } from "./ventes-du-dossier";

/**
 * CHAQUE ENTRÉE D'UN DOSSIER, TELLE QU'IL L'ÉCRIT : sa catégorie, son compte,
 * son hors taxe, sa TVA, son numéro de pièce, et la caisse qu'elle trouve.
 *
 * Sorti de `dossier-comptable.ts` le 23 décembre 2026 : la composition n'est
 * plus seule à le demander. Une ligne corrigée après l'arrêt garde ce que
 * l'arrêté en avait écrit (`rectifications.ts`), et cet avant se lit par la
 * règle qui l'a écrit, dans la transaction du geste. Rien ici n'ouvre un
 * fichier : la composition y ajoute les pièces.
 */

/** Ses comptes et son régime : ceux du jour pour le dossier en cours, ceux de l'arrêt pour un dossier rangé. */
export type Reglages = { compte: (cle: CleCompta) => string; intitules: IntitulesDesComptes; franchise: boolean };

export function reglagesLus(r: ReglagesDuDossier): Reglages {
  const situation = situationDe({ formeJuridique: r.formeJuridique });
  const choisis = lireNumerosChoisis(r.numeros);
  return { compte: (cle) => numeroDuCompte(cle, situation, choisis), intitules: lireIntitules(r.intitules), franchise: r.franchise };
}

/** Les réglages d'aujourd'hui, tels que l'arrêt les garde (`dossiers_comptables.reglages`). */
export function reglagesDeLEntreprise(e: { numerosComptes: unknown; intitulesComptes: unknown; formeJuridique: string | null; regimeTva: string | null } | null | undefined): ReglagesDuDossier {
  return { numeros: lireNumerosChoisis(e?.numerosComptes ?? {}), intitules: lireIntitules(e?.intitulesComptes), formeJuridique: e?.formeJuridique ?? null, franchise: e?.regimeTva === "franchise" };
}

/** Les comptes que le dossier emploie hors des catégories de dépenses, numérotés par ces réglages. */
export function comptesDuDossier(compte: Reglages["compte"]): ComptesDuDossier & { tvaImmobilisations: string } {
  return {
    clients: compte("clients"),
    acomptesRecus: compte("acomptesRecus"),
    fournisseurs: compte("fournisseurs"),
    banque: compte("banque"),
    caisse: compte("caisse"),
    chequesAEncaisser: compte("chequesAEncaisser"),
    cartesAEncaisser: compte("cartesAEncaisser"),
    aClasser: compte("aClasser"),
    apport: compte("apport"),
    ventes: compte("ventes"),
    tvaCollectee: compte("tvaCollectee"),
    tvaEnAttente: compte("tvaEnAttente"),
    tvaDeductible: compte("tvaDeductible"),
    tvaImmobilisations: compte("tvaImmobilisations"),
    tvaAutoliquidee: compte("tvaAutoliquidee"),
  };
}

/** Ce que la lecture d'une entrée demande : ses réglages, et les factures du dossier, par numéro. */
export type Contexte = Reglages & { factures: ReadonlyMap<string, FactureDuDossier> };

function justificatifDe(l: LigneDuReleve): { genre: Justificatif; mots: string } {
  if (l.justification === "ticket" && l.ticket) return { genre: "ticket", mots: titreDeLaPiece(l) };
  if (l.justification === "facture" && l.factureRecue) return { genre: "facture", mots: `Facture ${l.factureRecue.societe}, ${l.factureRecue.nom}` };
  if (l.justification === "facture_hors_atlas") return { genre: "facture-hors-cause", mots: l.sens === "sortie" ? "Facture du fournisseur" : "Facture faite hors de Cause" };
  if (l.factureEmise) return { genre: "facture-emise", mots: `Facture ${l.factureEmise.numero}, émise par Cause` };
  if (l.acompteRecu) return { genre: "acompte", mots: `${motDeLAcompte(l.acompteRecu)}, reçu avant la facture` };
  if (l.justification === "ticket_perdu") return { genre: "perdu", mots: "Ticket perdu, mention validée" };
  return { genre: "motif", mots: l.motif ? `Par sa nature : ${libelleMotif(l.motif, l.sens).toLocaleLowerCase("fr-FR")}` : "Par sa nature" };
}

function chiffresDe(l: LigneDuReleve): ChiffresDeLaPiece {
  // Lue par sa comptable sur la pièce, elle est celle de cette ligne : rien à ramener au payé.
  if (l.tvaLue !== null) return { genre: "ticket", tva: enCentimes(l.tvaLue), ttc: null };
  if (l.justification === "ticket" && l.ticket) {
    const ttc = l.ticket.totalTtc === null ? null : enCentimes(l.ticket.totalTtc);
    // Autoliquidée, la facture ne porte aucune TVA payée : sa déductible est
    // celle de l'autoliquidation, qui s'écrit à part (`fecDImport`, journal OD).
    if (l.ticket.tvaAutoliquidee !== null) return { genre: "ticket", tva: 0, ttc, autoliquidee: enCentimes(l.ticket.tvaAutoliquidee) };
    return { genre: "ticket", tva: enCentimes(l.ticket.tvaDeductible), ttc };
  }
  if (l.justification === "facture" && l.factureRecue) {
    return { genre: "facture", ht: l.factureRecue.totalHt === null ? null : enCentimes(l.factureRecue.totalHt), ttc: l.factureRecue.totalTtc === null ? null : enCentimes(l.factureRecue.totalTtc) };
  }
  if (l.justification === "facture_hors_atlas") return { genre: "non-lue" };
  return { genre: "aucune" };
}

/** La catégorie d'une ligne du relevé : la même pour le dossier, la caisse d'avant lui, son écran et celui de sa comptable. */
export function categorieEcrite(l: LigneDuReleve): CleCompta {
  return categorieDeLaLigneComptable({
    sens: l.sens,
    justification: l.justification,
    motif: l.motif,
    natureDuTicket: l.ticket?.nature ?? null,
    factureEmise: l.factureEmise !== null,
    acompteRecu: l.acompteRecu !== null,
    choisie: l.categorieChoisie,
  });
}

/**
 * L'entrée telle que les trois fichiers la lisent. `aClasser` : une ligne d'un
 * dossier arrêté qui a perdu sa justification ; son argent est bien passé, et
 * attend au compte d'attente ce qu'elle est.
 */
export function ligneComptable(l: LigneDuReleve, ref: string, x: Contexte, ecriture: EcritureDeLEntree, aClasser = false): LigneComptable {
  // Le paiement d'un ticket écrit dans un autre dossier, par sa ligne ou par
  // « Je l'ai payée », n'est pas une charge : il solde le fournisseur, sans TVA.
  const dAilleurs = achatDAilleurs(ecriture);
  const cle = dAilleurs ? "fournisseurs" : aClasser ? "aClasser" : categorieEcrite(l);
  const ttc = enCentimes(l.montant);
  const montants = dAilleurs
    ? { ht: ttc, tva: 0, tvaNonLue: false }
    : montantsDeLaLigne({ cle, sens: l.sens, ttc, franchise: x.franchise, perdu: l.justification === "ticket_perdu", piece: chiffresDe(l) });
  const cleTva = cleDeLaTva(cle);
  const facture = l.factureEmise ? x.factures.get(l.factureEmise.numero) : undefined;
  const justificatif = justificatifDe(l);
  return {
    ref,
    jour: l.jour,
    libelle: texteDeLaLigne(l),
    sens: l.sens,
    ttc,
    ...montants,
    cle,
    compte: x.compte(cle),
    compteTva: cleTva && montants.tva > 0 ? x.compte(cleTva) : null,
    tiers: l.ticket?.fournisseur ?? l.factureRecue?.societe ?? facture?.client ?? l.acompteRecu?.client ?? l.contrepartie ?? null,
    pieceDate: l.justification === "ticket" && l.ticket ? l.ticket.dateAchat : null,
    // Un ticket écrit par sa pièce passe au journal des achats, comme une
    // facture reçue : à sa date, puis payé (`achats-par-la-piece.ts`).
    achat:
      l.sens === "sortie" &&
      (l.justification === "facture" || l.justification === "facture_hors_atlas" || (ecriture !== null && ("seul" in ecriture ? ecriture.seul.ecrit === "achat" : ecriture.ligne === "avec-sa-piece"))),
    // Sa part d'apport se sait quand la caisse du dossier a été parcourue.
    ...(ecriture !== null && "seul" in ecriture ? { sansLigne: { paiement: ecriture.seul.paiement, apport: 0 } } : {}),
    ...(dAilleurs ? { piecePayee: { dejaEcrit: dAilleurs === "deja-paye" } } : {}),
    facture: facture && l.factureEmise ? reglementDe(facture, l.factureEmise.paiementId, l.factureEmise.retire) : l.acompteRecu ? reglementDeLAcompte({ ...l.acompteRecu, montant: enCentimes(l.acompteRecu.montant) }, 0) : null,
    justificatif: justificatif.genre,
    pieceEnMots: justificatif.mots,
  };
}

// ─── Les numéros de pièce ────────────────────────────────────────────────────

/** Un dossier arrêté, avec ce que lui seul garde de ses fichiers (migration 0258). */
type FicheDuDossier = { reglages: ReglagesDuDossier | null; pieces: PiecesDuDossier | null };

async function lireLesFiches(tx: DbOrTx, arrets: readonly ArretEnBase[]): Promise<Map<string, FicheDuDossier>> {
  if (arrets.length === 0) return new Map();
  const lues = await tx
    .select({ id: dossiersComptables.id, reglages: dossiersComptables.reglages, pieces: dossiersComptables.pieces })
    .from(dossiersComptables)
    .where(inArray(dossiersComptables.id, arrets.map((a) => a.id)));
  return new Map(lues.map((f) => [f.id, { reglages: f.reglages, pieces: f.pieces }]));
}

/** « A 012 » : un numéro de la suite de l'année, par opposition à celui d'une facture de Cause. */
const estDeLaSuite = (ref: string) => /^A \d{3,}$/.test(ref);

/**
 * LES NUMÉROS DES DOSSIERS RANGÉS AVANT CE JOUR, et où en est la suite de
 * chaque année (`numerosDesPieces`). Un dossier garde les siens à son arrêt :
 * un ticket retiré depuis ne libère pas son numéro, et une ligne de décembre
 * arrivée en janvier prend la suite de décembre.
 *
 * Un dossier arrêté avant la migration 0258 ne les a pas gardés : ils se
 * relisent dans l'ordre de ses entrées, celles corrigées depuis gardant le
 * leur (`etatsALArret`).
 */
export async function piecesDesDossiersRanges(
  tx: DbOrTx,
  jusquAu: string,
  arrets: readonly ArretEnBase[],
  rectifications: readonly Rectification[]
): Promise<{ parDossier: Map<string, PiecesDuDossier>; dejaRangees: Record<string, number> }> {
  const ranges = arrets.filter((a) => a.au < jusquAu).sort((a, b) => a.au.localeCompare(b.au));
  const fiches = await lireLesFiches(tx, ranges);
  const aLArret = etatsALArret(rectifications);
  const dejaRangees: Record<string, number> = {};
  const parDossier = new Map<string, PiecesDuDossier>();
  for (const a of ranges) {
    const pieces = fiches.get(a.id)?.pieces ?? (await relireLesPieces(tx, a, arrets, aLArret, dejaRangees));
    parDossier.set(a.id, pieces);
    for (const p of Object.values(pieces)) {
      if (!estDeLaSuite(p.ref)) continue;
      const annee = p.jour.slice(0, 4);
      dejaRangees[annee] = (dejaRangees[annee] ?? 0) + 1;
    }
  }
  return { parDossier, dejaRangees };
}

async function relireLesPieces(tx: DbOrTx, a: ArretEnBase, arrets: readonly ArretEnBase[], aLArret: ReadonlyMap<string, EtatEcrit | null>, deja: Readonly<Record<string, number>>): Promise<PiecesDuDossier> {
  const pieces: PiecesDuDossier = {};
  const corrigees = new Set<string>();
  for (const [cle, etat] of aLArret) {
    if (!cle.startsWith(`${a.id}:`)) continue;
    const id = cle.slice(a.id.length + 1);
    corrigees.add(id);
    if (etat) pieces[id] = { ref: etat.ref, jour: etat.jour };
  }
  const pris = new Set(Object.values(pieces).map((p) => `${p.jour.slice(0, 4)} ${p.ref}`));
  const rang: Record<string, number> = { ...deja };
  for (const { l } of (await lireLeDossier(tx, fenetreDuDossierRange(a, arrets))).entrees) {
    if (corrigees.has(l.id)) continue;
    if (!prendUnNumeroA({ factureEmise: l.factureEmise?.numero ?? null })) {
      pieces[l.id] = { ref: l.factureEmise!.numero, jour: l.jour };
      continue;
    }
    const annee = l.jour.slice(0, 4);
    do rang[annee] = (rang[annee] ?? 0) + 1;
    while (pris.has(`${annee} ${numeroDePiece(rang[annee]!)}`));
    pieces[l.id] = { ref: numeroDePiece(rang[annee]!), jour: l.jour };
  }
  return pieces;
}

/** Les numéros des entrées du dossier qui se compose, à la suite de ceux des dossiers rangés. */
export function numerosDesEntrees(entrees: readonly { l: LigneDuReleve }[], dejaRangees: Readonly<Record<string, number>>): string[] {
  return numerosDesPieces(entrees.map(({ l }) => ({ jour: l.jour, factureEmise: l.factureEmise?.numero ?? null })), dejaRangees);
}

// ─── La caisse des dossiers rangés ───────────────────────────────────────────

/**
 * Ce qu'il y a en caisse avant le dossier : ce qu'y ont laissé les dossiers
 * rangés, chacun parcourant sa caisse à son tour (`marcheAvecLesRectifications`)
 * avec ce qu'il a lui-même écrit, en partant de celle d'avant lui. Ce qui
 * précède le tout premier, qu'aucun n'écrit mais qui a rempli la caisse ou y a
 * pris, passe en premier. Une seule marche sur tout l'historique, dans l'ordre
 * des jours, mettrait un ticket saisi après un arrêt avant les espèces que son
 * dossier avait déjà comptées : un achat payé par la caisse dans le FEC
 * deviendrait un apport ici, et la caisse de départ ne serait plus celle que
 * les FEC d'avant ont laissée. Ce qui est arrivé après l'arrêt d'avant est du
 * dossier, pas d'avant lui.
 *
 * **Chacun y passe tel qu'il a été écrit** (`etatsALArret`), et chaque
 * correction dans le dossier de sa saisie. `apportsEcrits` : ce que le patron a
 * mis de sa poche dans chaque achat déjà rangé, par entrée ; le corriger à la
 * baisse le lui rend d'abord.
 */
export async function caisseAvant(
  tx: DbOrTx,
  f: FenetreDuDossier,
  tickets: readonly TicketEtSaPlace[],
  arrets: readonly ArretEnBase[],
  corrections: readonly Correction[],
  rectifications: readonly Rectification[]
): Promise<{ solde: number; apportsEcrits: Map<string, number> }> {
  const notees = await lireEspecesRecuesAvant(tx, f);
  const lignes = (await lireLesLignes(tx, "0001-01-01", f.du)).filter((l) => avantLeDossier(f, l.jour, l.saisiLe));
  const aLArret = etatsALArret(rectifications);
  // Des espèces retirées après l'arrêt qui les a rangées ont quitté les
  // règlements, mais ce dossier-là les avait en caisse ; leur annulation les
  // y reprend, dans le dossier de sa saisie (`caisseDesAnnulations`).
  const annulees = caisseDesAnnulations(corrections, f);
  const recues = [...notees, ...annulees.recues];
  const deposees = lignes.flatMap((l) => {
    const arret = arretQuiRange(arrets, l.jour, l.saisiLe);
    const cle = arret && cleDeLEntree({ dossierId: arret.id, mouvementId: l.id, achatId: null });
    const montant = cle !== null && aLArret.has(cle) ? (aLArret.get(cle)?.caisse.depot ?? 0) : categorieEcrite(l) === "especesDeposees" ? enCentimes(l.montant) : 0;
    return montant > 0 ? [{ jour: l.jour, montant, saisiLe: l.saisiLe }] : [];
  });
  const duDossier = <M extends { jour: string; saisiLe: Date | null }>(m: readonly M[], a: ArretEnBase | null) =>
    m.filter((x) => arretQuiRange(arrets, x.jour, x.saisiLe) === a);
  // Les achats payés en espèces avant le tout premier dossier : aucun ne les a
  // écrits, mais ils ont pris dans la caisse quand même.
  const avantTout = tickets.flatMap((t) => {
    const p = paiementDit(t.placer);
    if (p?.compte !== "caisse" || !t.placer.aUnTotal || !avantLeDossier(f, p.jour, p.saisiLe) || arretQuiRange(arrets, p.jour, p.saisiLe) !== null) return [];
    return [{ jour: p.jour, montant: enCentimes(t.ticket.totalTtc) }];
  });
  let solde = marcheDeLaCaisse(0, { recues: duDossier(recues, null), deposees: duDossier(deposees, null), achats: [...avantTout, ...duDossier(annulees.reprises, null)] }).solde;
  const apportsEcrits = new Map<string, number>();
  for (const a of arrets.filter((x) => x.au < f.du).sort((x, y) => x.au.localeCompare(y.au))) {
    const achats = [
      ...ticketsSeuls(tickets, fenetreDuDossierRange(a, arrets), arrets)
        .filter((t) => t.entree.paiement === "caisse")
        .map((t) => ({ cle: cleDeLEntree({ dossierId: a.id, mouvementId: null, achatId: t.ticket.id }), jour: t.entree.jour, montant: enCentimes(t.ticket.totalTtc) }))
        .filter((t) => !aLArret.has(t.cle)),
      ...[...aLArret].flatMap(([cle, etat]) => (cle.startsWith(`${a.id}:`) && etat && etat.caisse.achat > 0 ? [{ cle, jour: etat.jour, montant: etat.caisse.achat }] : [])),
    ];
    const marche = marcheAvecLesRectifications(
      solde,
      { recues: duDossier(recues, a), deposees: duDossier(deposees, a), achats: [...achats, ...duDossier(annulees.reprises, a)] },
      rectificationsDuDossier(rectifications, fenetreDuDossierRange(a, arrets)),
      apportsEcrits
    );
    achats.forEach((x, i) => apportsEcrits.set(x.cle, (apportsEcrits.get(x.cle) ?? 0) + marche.apports[i]!));
    solde = marche.solde;
  }
  return { solde, apportsEcrits };
}

// ─── L'état d'une entrée dans les dossiers rangés ────────────────────────────

/** Ce qu'un geste touche : des lignes de banque, des tickets. */
export type EntreesTouchees = { mouvements: readonly string[]; achats: readonly string[] };

/**
 * CE QUE LES DOSSIERS RANGÉS ÉCRIVENT DE CES ENTRÉES, lu à cet instant, par
 * entrée (`cleDeLEntree`) : la ligne dans le dossier qui la range, le ticket
 * dans celui de son achat et dans celui de son paiement. Sans leur numéro de
 * pièce (`ref` vide) : c'est la trace qui le garde (`enRectifiant`).
 *
 * Chacune se lit sous les réglages de SON dossier. `deja` : ce qu'elle a dit
 * jusqu'ici, du plus ancien au plus récent (`null` : elle se lit telle que
 * l'arrêté l'a écrite) ; une catégorie qu'elle a déjà eue garde son compte, une
 * nouvelle prend celui d'aujourd'hui, que le dossier suivant emploie.
 * `change` : le compte dont le geste change le numéro ou l'intitulé.
 */
export async function etatsDansLesDossiersRanges(
  tx: DbOrTx,
  entrepriseId: string,
  touchees: EntreesTouchees,
  arrets: readonly ArretEnBase[],
  deja: ReadonlyMap<string, readonly EtatEcrit[]> | null,
  change: CompteChange | null
): Promise<Map<string, EtatEcrit>> {
  const lignes = await lireCesLignes(tx, touchees.mouvements, deja === null ? "a-l-arret" : "aujourdhui");
  const tickets = touchees.achats.length ? await lireLesTickets(tx, inArray(achatsTva.id, [...touchees.achats])) : [];
  type Entree = { arret: ArretEnBase; f: FenetreDuDossier; l: LigneDuReleve; ecriture: EcritureDeLEntree };
  const entrees: Entree[] = [
    ...lignes.flatMap((l): Entree[] => {
      const arret = arretQuiRange(arrets, l.jour, l.saisiLe);
      if (!arret) return [];
      const f = fenetreDuDossierRange(arret, arrets);
      return [{ arret, f, l, ecriture: ecritureDUneLigne(l, f, arrets) }];
    }),
    ...arrets.flatMap((arret) => {
      const f = fenetreDuDossierRange(arret, arrets);
      return ticketsSeuls(tickets, f, arrets).map((t): Entree => ({ arret, f, l: ligneDuTicketSeul(t, f, new Map()), ecriture: { seul: t.entree } }));
    }),
  ];
  const etats = new Map<string, EtatEcrit>();
  if (entrees.length === 0) return etats;
  const fiches = await lireLesFiches(tx, [...new Set(entrees.map((e) => e.arret))]);
  const aujourdhui = await lireLesReglages(tx, entrepriseId);
  const factures = await lireLesFacturesPayees(tx, entrees);
  for (const { arret, l, ecriture } of entrees) {
    const cle = cleDeLEntree({ dossierId: arret.id, mouvementId: l.origine === "banque" ? l.id : null, achatId: l.origine === "ticket" ? l.id : null });
    const dits = deja?.get(cle) ?? [];
    const sien = reglagesLus(fiches.get(arret.id)?.reglages ?? aujourdhui);
    const duJour = reglagesLus(aujourdhui);
    const corrigee = deja?.has(cle) ?? false;
    const compte = (c: CleCompta) => {
      if (corrigee && change?.cle === c && compteDeLaLigneSeule(c)) return change.numero;
      const deCetteCategorie = dits.findLast((e) => e.cle === c);
      if (deCetteCategorie) return deCetteCategorie.compte;
      return corrigee && compteDeLaLigneSeule(c) ? duJour.compte(c) : sien.compte(c);
    };
    const intitules = corrigee ? { ...duJour.intitules, ...Object.fromEntries(dits.map((e) => [e.compte, e.intitule])), ...(change ? { [change.numero]: change.intitule } : {}) } : sien.intitules;
    const x: Contexte = { compte, intitules, franchise: sien.franchise, factures: factures.get(arret.id) ?? new Map() };
    const c = ligneComptable(l, "", x, ecriture, ligneAJustifier(l));
    etats.set(cle, etatDeLaLigne(c, { comptes: comptesDuDossier(sien.compte), intitules, franchise: sien.franchise }, { achat: achatEcrit(l, ecriture), saisi: saisiDe(l) }));
  }
  return etats;
}

/** Les factures de Cause que ces entrées paient, par dossier : chacun lit les siennes une fois, quel que soit leur nombre. */
async function lireLesFacturesPayees(tx: DbOrTx, entrees: readonly { arret: ArretEnBase; f: FenetreDuDossier; l: LigneDuReleve }[]): Promise<Map<string, ReadonlyMap<string, FactureDuDossier>>> {
  const demandees = new Map<string, { f: FenetreDuDossier; numeros: string[] }>();
  for (const { arret, f, l } of entrees) {
    if (!l.factureEmise) continue;
    const d = demandees.get(arret.id) ?? { f, numeros: [] };
    demandees.set(arret.id, { f, numeros: [...d.numeros, l.factureEmise.numero] });
  }
  const lues = new Map<string, ReadonlyMap<string, FactureDuDossier>>();
  for (const [id, { f, numeros }] of demandees) lues.set(id, new Map((await lireFacturesDuDossier(tx, f, numeros)).map((g) => [g.numero, g])));
  return lues;
}

function saisiDe(l: LigneDuReleve): SaisiDeLEntree {
  const t = l.justification === "ticket" ? l.ticket : null;
  return {
    categorie: l.categorieChoisie,
    tvaLue: l.tvaLue,
    ticket: t && { fournisseur: t.fournisseur, totalTtc: t.totalTtc, tauxTva: t.tauxTva, tvaTicket: t.tvaTicket, tvaDeductible: t.tvaDeductible, tvaAutoliquidee: t.tvaAutoliquidee },
  };
}

/** L'achat qu'une entrée écrit, tel que Ma TVA le compte : rien, quand elle ne fait que le payer. */
function achatEcrit(l: LigneDuReleve, ecriture: EcritureDeLEntree): EtatEcrit["achat"] {
  if (!l.ticket || l.justification !== "ticket" || achatDAilleurs(ecriture) !== null) return null;
  const { id, dateAchat, tvaDeductible, tvaAutoliquidee, totalTtc } = l.ticket;
  return { id, jour: dateAchat, deductible: enCentimes(tvaDeductible), autoliquidee: enCentimes(tvaAutoliquidee), base: tvaAutoliquidee === null ? 0 : enCentimes(totalTtc) };
}

/** Ceux sous lesquels un dossier arrêté s'est écrit ; arrêté avant la migration 0258, il ne les a pas gardés, et prend ceux du jour. */
export const reglagesDuDossier = async (tx: DbOrTx, d: { entrepriseId: string; reglages: ReglagesDuDossier | null }): Promise<ReglagesDuDossier> => d.reglages ?? lireLesReglages(tx, d.entrepriseId);

async function lireLesReglages(tx: DbOrTx, entrepriseId: string): Promise<ReglagesDuDossier> {
  const [e] = await tx
    .select({ numerosComptes: entreprises.numerosComptes, intitulesComptes: entreprises.intitulesComptes, formeJuridique: entreprises.formeJuridique, regimeTva: entreprises.regimeTva })
    .from(entreprises)
    .where(eq(entreprises.id, entrepriseId));
  return reglagesDeLEntreprise(e);
}
