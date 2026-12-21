import { avantLeDossier, fenetreDuDossierRange, gardeJusquAu, libelleMotif, refusDArret, refusDExercice, refusDuDossierCompose, type FenetreDuDossier } from "@/lib/pour-mon-comptable";
import { MOIS_FIN_PAR_DEFAUT } from "@/lib/exercice";
import { categorieDeLaLigneComptable, numeroDuCompte, situationDe, lireNumerosChoisis, type CleCompta } from "@/lib/categories-comptables";
import {
  cleDeLaTva,
  enCentimes,
  encaisseDuDossier,
  jourOuLaCaisseManque,
  refusDeLaCaisse,
  montantsDeLaLigne,
  numerosDesPieces,
  prendUnNumeroA,
  registreDesVentes,
  reglementDe,
  reglementsDuDossier,
  type ChiffresDeLaPiece,
  type FactureDuDossier,
  type Justificatif,
} from "@/lib/dossier-du-comptable";
import { ecrituresDuDossier, ecrituresEquilibrees, enIso885915, nomDuFec, texteDuFec } from "@/lib/fec-import";
import { feuillesDuDossier } from "@/lib/excel-du-dossier";
import { ecrireClasseur, type Feuille } from "@/lib/xlsx";
import { logger } from "./logger";
import { enregistrerObjet, lireObjet, supprimerObjet } from "./storage";
import { getEntreprise } from "./repositories/entreprises";
import { liaisonDeLEntreprise } from "./repositories/banque";
import { aPlacer, ligneAJustifier, lignesDuDossier, lignesDuReleve, pieceDeLaLigne, ticketsJusquAu, type LigneDuReleve, type TicketDeLaLigne } from "./repositories/pour-mon-comptable";
import { arretsDesAchats, dossierEnCours, instantDeLaBase, rangerDossier } from "./repositories/dossiers-comptables";
import {
  ecritureDeLaLigne,
  ecritureDuTicket,
  paiementEnMots,
  ticketDuDossier,
  type ArretDesAchats,
  type CompteDuPaiement,
  type EcritureDeLaLigne,
  type TicketAPlacer,
} from "@/lib/achats-par-la-piece";
import { especesRecuesAvant, facturesDuDossier } from "./repositories/ventes-du-dossier";
import { composerDossierComptable, type Fichier, type LignePourLeDossier, type PieceDeLaLigne } from "./pdf/dossier-comptable-pdf";
import type { Ctx } from "./repositories/context";
import { jourIso } from "@/lib/jour";

/**
 * ARRÊTER LE DOSSIER : lot 3 de « Pour mon comptable », et ses trois fichiers
 * depuis le 24 novembre 2026.
 *
 * Sa règle du 24 octobre 2026 : *« l'utilisateur décide quand il veut
 * l'arrêter, avec une touche »*. Le dossier va du lendemain du précédent
 * arrêt (ou, pour le premier, du jour qu'il choisit) jusqu'au jour choisi ;
 * il est refusé tant qu'une ligne de cette période attend sa pièce ; il sort
 * en PDF, en Excel et en FEC d'import, rangés ensemble, et ne s'efface plus.
 *
 * **Les trois sortent du même modèle, au même instant** : la catégorie et le
 * numéro de compte de chaque ligne, le numéro de sa pièce, son hors taxe et sa
 * TVA se calculent ici une fois (`src/lib/dossier-du-comptable.ts`), puis
 * chaque fichier les écrit. Deux calculs finiraient par donner au comptable
 * deux chiffres pour la même ligne.
 */

export type ResultatArret = { ok: true; id: string } | { ok: false; raison: string };

/**
 * Le dossier composé, pas encore rangé : ce que l'aperçu montre, et ce que
 * l'arrêt range tel quel. Le FEC reste ici en texte : l'aperçu le lit en
 * colonnes, le rangement l'écrit en ISO 8859-15.
 */
export type DossierCompose = {
  du: string;
  au: string;
  /** L'instant pris avant de lire (`instantDeLaBase`) : ce qui est saisi après va au dossier suivant. */
  arreteLe: Date;
  gardeJusquAu: string;
  pdf: Uint8Array;
  excel: Uint8Array;
  feuilles: Feuille[];
  fec: string;
  /**
   * Les lignes du relevé qui attendent encore leur pièce : elles ne sont PAS
   * dans les trois fichiers. L'aperçu le dit (sa demande du 4 décembre 2026) ;
   * l'arrêt refuse tant qu'il en reste une.
   */
  enAttente: number;
  /** Les écritures du FEC qui ne tombent pas juste : l'arrêt refuse s'il y en a une. */
  desequilibrees: string[];
};
export type ResultatComposition = { ok: true; dossier: DossierCompose } | { ok: false; raison: string };

/**
 * Un fichier rangé, lu dans le stockage. Une pièce disparue n'empêche pas le
 * dossier : sa place le dit sur le PDF, et le journal dit pourquoi.
 */
async function lire(cle: string, nature: Fichier["nature"]): Promise<Fichier | null> {
  try {
    return { octets: new Uint8Array(await lireObjet(cle)), nature };
  } catch (err) {
    logger.warn("Une pièce du dossier du comptable est introuvable dans le stockage", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

/**
 * Le fichier qui justifie la ligne. Lequel, c'est `pieceDeLaLigne` qui le dit,
 * pour le dossier comme pour la page du comptable : deux choix finiraient par
 * poser deux pièces différentes. Un tableur n'en a pas (il ne se pose pas dans
 * un PDF : la ligne garde sa pièce réécrite).
 */
async function original(l: LigneDuReleve): Promise<Fichier | null> {
  const o = pieceDeLaLigne(l);
  return o ? lire(o.cle, o.nature === "pdf" ? "pdf" : "image") : null;
}

const veille = (jour: string) => {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

type Contexte = {
  situation: ReturnType<typeof situationDe>;
  choisis: ReturnType<typeof lireNumerosChoisis>;
  franchise: boolean;
  /** Les factures du dossier, par numéro : ce qu'une ligne payée par l'une d'elles en lit. */
  factures: Map<string, FactureDuDossier>;
};

function justificatifDe(l: LigneDuReleve): { genre: Justificatif; mots: string } {
  if (l.justification === "ticket" && l.ticket) return { genre: "ticket", mots: `Ticket ${l.ticket.fournisseur}` };
  if (l.justification === "facture" && l.factureRecue) return { genre: "facture", mots: `Facture ${l.factureRecue.societe}, ${l.factureRecue.nom}` };
  if (l.justification === "facture_hors_atlas") return { genre: "facture-hors-cause", mots: l.sens === "sortie" ? "Facture du fournisseur" : "Facture faite hors de Cause" };
  if (l.factureEmise) return { genre: "facture-emise", mots: `Facture ${l.factureEmise.numero}, émise par Cause` };
  if (l.justification === "ticket_perdu") return { genre: "perdu", mots: "Ticket perdu, mention validée" };
  return { genre: "motif", mots: l.motif ? `Par sa nature : ${libelleMotif(l.motif, l.sens).toLocaleLowerCase("fr-FR")}` : "Par sa nature" };
}

function chiffresDe(l: LigneDuReleve): ChiffresDeLaPiece {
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

/** La catégorie d'une ligne du relevé : la même pour le dossier et pour la caisse d'avant lui. */
function categorieDe(l: LigneDuReleve): CleCompta {
  return categorieDeLaLigneComptable({
    sens: l.sens,
    justification: l.justification,
    motif: l.motif,
    natureDuTicket: l.ticket?.nature ?? null,
    factureEmise: l.factureEmise !== null,
    choisie: l.categorieChoisie,
  });
}

/**
 * Ce qu'il y a en caisse avant le dossier : les espèces reçues depuis
 * toujours, moins celles déjà déposées à la banque. C'est d'où part la caisse
 * du dossier, pour savoir si un dépôt la ferait passer sous zéro. Ce qui est
 * arrivé après l'arrêt d'avant est du dossier, pas d'avant lui.
 */
async function caisseAvant(ctx: Ctx, f: FenetreDuDossier, tickets: readonly { ticket: TicketDeLaLigne; placer: TicketAPlacer }[], arrets: readonly ArretDesAchats[]): Promise<number> {
  const [recues, lignes] = await Promise.all([especesRecuesAvant(ctx, f), lignesDuReleve(ctx, "0001-01-01", veille(f.du))]);
  const deposees = lignes
    .filter((l) => avantLeDossier(f, l.jour, l.saisiLe) && categorieDe(l) === "especesDeposees")
    .reduce((s, l) => s + enCentimes(l.montant), 0);
  // Les achats payés en espèces avant lui, comme les espèces reçues avant lui :
  // ceux des dossiers d'avant, et ceux d'avant le tout premier, qu'aucun
  // dossier n'écrit mais qui ont vidé la caisse quand même.
  const payees = tickets
    .filter((t) => t.placer.moyen === "especes" && t.placer.aUnTotal && avantLeDossier(f, t.ticket.dateAchat, t.placer.saisiLe) && !ticketDuDossier(t.placer, f, arrets))
    .reduce((s, t) => s + enCentimes(t.ticket.totalTtc), 0);
  return recues - deposees - payees;
}

/** Un ticket qui entre au dossier par sa seule pièce, et d'où sort son paiement (`ecritureDuTicket`). */
type TicketSeul = { ticket: TicketDeLaLigne; placer: TicketAPlacer; paiement: CompteDuPaiement | null };

/** Les tickets que ce dossier écrit seuls, sans leur ligne de banque : la règle de `achats-par-la-piece.ts`, et elle seule. */
function ticketsSeuls(tickets: readonly { ticket: TicketDeLaLigne; placer: TicketAPlacer }[], f: FenetreDuDossier, arrets: readonly ArretDesAchats[]): TicketSeul[] {
  return tickets.flatMap((t) => {
    if (!ticketDuDossier(t.placer, f, arrets)) return [];
    const e = ecritureDuTicket(t.placer, f);
    return e.avecSaLigne ? [] : [{ ...t, paiement: e.paiement }];
  });
}

/** Ceux qu'ont écrits les dossiers rangés avant celui-ci : leurs numéros de pièce sont pris. */
function ticketsSeulsDesDossiersRanges(tickets: readonly { ticket: TicketDeLaLigne; placer: TicketAPlacer }[], f: FenetreDuDossier, arrets: readonly ArretDesAchats[]): TicketSeul[] {
  return arrets.filter((a) => a.parLaPiece && a.au < f.du).flatMap((a) => ticketsSeuls(tickets, fenetreDuDossierRange(a, arrets), arrets));
}

/**
 * La ligne d'un ticket que ce dossier écrit seul, sans ligne de banque : sa
 * date, son montant, sa pièce. Tout le reste se lit comme pour une ligne
 * (`pourLeDossier`) : deux lectures du même ticket finiraient par différer.
 */
function ligneDuTicketSeul(t: TicketSeul, f: FenetreDuDossier): LigneDuReleve {
  return {
    id: t.ticket.id,
    jour: t.ticket.dateAchat,
    montant: t.ticket.totalTtc!,
    sens: "sortie",
    contrepartie: null,
    libelle: paiementEnMots(t.placer, f),
    justification: "ticket",
    reliePar: null,
    motif: null,
    ticket: t.ticket,
    factureRecue: null,
    factureEmise: null,
    pieceJointe: null,
    ecart: { genre: "inconnu" },
    justifieLe: null,
    categorieChoisie: null,
    saisiLe: t.ticket.saisiLe,
  };
}

/**
 * Comment l'entrée du dossier écrit son achat : une ligne de banque d'après
 * `ecritureDeLaLigne`, un ticket seul d'après « Payé par ». `null` : tout ce
 * qui n'est pas un ticket, écrit comme avant.
 */
type EcritureDeLEntree = { ligne: EcritureDeLaLigne } | { seul: CompteDuPaiement | null } | null;

async function pourLeDossier(l: LigneDuReleve, ref: string, x: Contexte, ecriture: EcritureDeLEntree): Promise<LignePourLeDossier> {
  // Une ligne qui paie un ticket écrit dans un autre dossier n'est pas une
  // charge : elle solde le fournisseur (`fournisseurs`), sans TVA.
  const paye = ecriture !== null && "ligne" in ecriture && (ecriture.ligne === "paiement" || ecriture.ligne === "deja-paye");
  const cle = paye ? "fournisseurs" : categorieDe(l);
  const ttc = enCentimes(l.montant);
  const montants = paye
    ? { ht: ttc, tva: 0, tvaNonLue: false }
    : montantsDeLaLigne({ cle, sens: l.sens, ttc, franchise: x.franchise, perdu: l.justification === "ticket_perdu", piece: chiffresDe(l) });
  const cleTva = cleDeLaTva(cle);
  const facture = l.factureEmise ? x.factures.get(l.factureEmise.numero) : undefined;
  const justificatif = justificatifDe(l);

  const piece: PieceDeLaLigne | null =
    l.justification === "ticket" && l.ticket
      ? {
          genre: "ticket",
          fournisseur: l.ticket.fournisseur,
          date: l.ticket.dateAchat,
          totalTtc: l.ticket.totalTtc,
          // Autoliquidée, la facture ne porte aucune TVA payée : sa déductible
          // est l'autoliquidation, qui se dit à part sur le ticket réécrit.
          tva: l.ticket.tvaAutoliquidee !== null ? null : l.ticket.tvaDeductible,
          autoliquidee: l.ticket.tvaAutoliquidee,
          photo: await original(l),
          photoNette: l.ticket.photoNetteCle ? await lire(l.ticket.photoNetteCle, "image") : null,
          lignes: l.ticket.lignesImprimees,
        }
      : l.justification === "facture" && l.factureRecue
        ? { genre: "facture", societe: l.factureRecue.societe, nom: l.factureRecue.nom, totalTtc: l.factureRecue.totalTtc, fichier: await original(l) }
        : l.justification === "facture_hors_atlas" && l.pieceJointe
          ? { genre: "facture-hors-atlas", sortie: l.sens === "sortie", totalTtc: l.pieceJointe.total, fichier: await original(l) }
          : l.factureEmise
            ? { genre: "facture-emise", numero: l.factureEmise.numero }
            : null;

  return {
    ref,
    jour: l.jour,
    libelle: l.libelle || (l.contrepartie ?? ""),
    sens: l.sens,
    ttc,
    ...montants,
    cle,
    compte: numeroDuCompte(cle, x.situation, x.choisis),
    compteTva: cleTva && montants.tva > 0 ? numeroDuCompte(cleTva, x.situation, x.choisis) : null,
    tiers: l.ticket?.fournisseur ?? l.factureRecue?.societe ?? facture?.client ?? l.contrepartie ?? null,
    pieceDate: l.justification === "ticket" && l.ticket ? l.ticket.dateAchat : null,
    // Un ticket écrit par sa pièce passe au journal des achats, comme une
    // facture reçue : à sa date, puis payé (`achats-par-la-piece.ts`).
    achat:
      l.sens === "sortie" &&
      (l.justification === "facture" || l.justification === "facture_hors_atlas" || (ecriture !== null && ("seul" in ecriture || ecriture.ligne === "avec-sa-piece"))),
    ...(ecriture !== null && "seul" in ecriture ? { sansLigne: { paiement: ecriture.seul } } : {}),
    ...(paye ? { piecePayee: { dejaEcrit: ecriture.ligne === "deja-paye" } } : {}),
    facture: facture && l.factureEmise ? reglementDe(facture, l.factureEmise.paiementId) : null,
    justificatif: justificatif.genre,
    pieceEnMots: justificatif.mots,
    piece,
    ticketPerdu: l.justification === "ticket_perdu",
    motif: l.justification === "motif" ? l.motif : null,
    ecart: l.ecart,
  };
}

/**
 * Combien de pièces « A » chaque année a déjà rangées dans les dossiers
 * d'avant, pour les années que ce dossier touche. Une ligne de décembre
 * arrivée en janvier, après l'arrêt de décembre, prend la suite de décembre :
 * compter la seule année du dossier lui redonnerait un A 001 déjà donné.
 *
 * Seulement depuis le tout premier dossier : une ligne d'avant lui n'a jamais
 * reçu de numéro, la compter ferait commencer le premier dossier à A 061 sans
 * qu'A 001 existe nulle part.
 */
async function piecesDejaRangees(ctx: Ctx, f: FenetreDuDossier, jours: readonly string[], achatsRanges: readonly TicketSeul[]): Promise<Record<string, number>> {
  if (f.debut === null) return {};
  const premiereAnnee = [f.du, ...jours].sort()[0]!.slice(0, 4);
  const depuis = [`${premiereAnnee}-01-01`, f.debut].sort().at(-1)!;
  if (depuis >= f.du) return {};
  const deja: Record<string, number> = {};
  const compter = (jour: string) => {
    const annee = jour.slice(0, 4);
    deja[annee] = (deja[annee] ?? 0) + 1;
  };
  for (const l of await lignesDuReleve(ctx, depuis, veille(f.du))) {
    if (!avantLeDossier(f, l.jour, l.saisiLe) || !prendUnNumeroA({ factureEmise: l.factureEmise?.numero ?? null })) continue;
    compter(l.jour);
  }
  // Un ticket écrit seul par un dossier d'avant a pris son numéro comme une ligne.
  for (const t of achatsRanges) if (t.ticket.dateAchat >= depuis) compter(t.ticket.dateAchat);
  return deja;
}

/**
 * VOIR LE DOSSIER AVANT DE L'ARRÊTER — sa demande du 30 novembre 2026 : *« ça
 * serait bien de pouvoir voir le document comptable avant de l'arrêter et de
 * l'envoyer au comptable, car s'il y a une erreur, comment on la corrige ? »*
 * (planche `appli/soignee/apercu-du-dossier.html`, validée le 1er décembre).
 *
 * **Une seule composition pour l'aperçu et pour l'arrêt** : les mêmes refus,
 * les mêmes trois fichiers. Une seule différence, sa demande du 4 décembre
 * 2026 : des lignes qui attendent leur pièce n'empêchent pas l'aperçu (elles
 * restent hors des fichiers, et `enAttente` les compte), mais l'arrêt. Rien n'est écrit, ni dans la base ni dans le
 * stockage ; un dossier rangé, lui, ne change plus (0144).
 */
export async function composerLeDossier(ctx: Ctx, demande: { du: string | null; au: string; maintenant: Date }): Promise<ResultatComposition> {
  // L'instant de l'arrêt se prend AVANT toute lecture : ce qui est saisi
  // pendant que le dossier se compose va au suivant (`dansLeDossier`).
  const [enCours, arreteLe, entreprise] = await Promise.all([dossierEnCours(ctx, demande.maintenant), instantDeLaBase(ctx), getEntreprise(ctx)]);
  // Le début ne se choisit qu'au PREMIER dossier ; ensuite, c'est le lendemain
  // du précédent, et rien d'autre : deux dossiers ne couvrent jamais un même jour.
  const du = enCours.premier && demande.du ? demande.du : enCours.du;
  const aujourdhui = jourIso(demande.maintenant);
  const refus = refusDArret({ du, au: demande.au, aujourdhui }) ?? refusDExercice({ du, au: demande.au, moisFin: entreprise?.moisFinExercice ?? MOIS_FIN_PAR_DEFAUT });
  if (refus) return { ok: false, raison: refus };
  const fenetre: FenetreDuDossier = { du, au: demande.au, debut: enCours.debut, apres: enCours.apres, jusqua: arreteLe };

  // Une ligne qui attend sa pièce n'entre dans aucun des trois fichiers :
  // l'aperçu montre le dossier tel qu'il est, et dit combien attendent (sa
  // planche du 4 décembre 2026). C'est l'arrêt qui refuse, pas la composition.
  const duReleve = await lignesDuDossier(ctx, fenetre);
  const lignes = duReleve.filter((l) => !ligneAJustifier(l));
  const enAttente = duReleve.length - lignes.length;

  // **Chaque achat entre par sa pièce, la banque ne fait que le payer** (sa
  // règle du 20 décembre 2026) : un ticket sans sa ligne dans ce dossier y
  // entre seul, et la ligne d'un ticket dit ce qu'elle en écrit.
  const [arrets, tickets] = await Promise.all([arretsDesAchats(ctx), ticketsJusquAu(ctx, demande.au)]);
  const seuls = ticketsSeuls(tickets, fenetre, arrets);
  const achatsRanges = ticketsSeulsDesDossiersRanges(tickets, fenetre, arrets);
  const entrees: { l: LigneDuReleve; ecriture: EcritureDeLEntree }[] = [
    ...lignes.map((l) => ({
      l,
      ecriture: l.sens === "sortie" && l.justification === "ticket" && l.ticket ? { ligne: ecritureDeLaLigne(aPlacer(l.ticket, { jour: l.jour, saisiLe: l.saisiLe }), fenetre, arrets) } : null,
    })),
    ...seuls.map((t) => ({ l: ligneDuTicketSeul(t, fenetre), ecriture: { seul: t.paiement } })),
  ]
    // Dans l'ordre des jours : c'est celui des numéros de pièce. À jour égal,
    // la ligne de banque avant le ticket seul, comme elles arrivaient.
    .map((e, i) => ({ ...e, i }))
    .sort((a, b) => a.l.jour.localeCompare(b.l.jour) || a.i - b.i);

  const [liaison, deja] = await Promise.all([liaisonDeLEntreprise(ctx), piecesDejaRangees(ctx, fenetre, entrees.map((e) => e.l.jour), achatsRanges)]);
  const numerosPayes = lignes.flatMap((l) => (l.factureEmise ? [l.factureEmise.numero] : []));
  const factures = await facturesDuDossier(ctx, fenetre, numerosPayes);
  const x: Contexte = {
    situation: situationDe({ formeJuridique: entreprise?.formeJuridique ?? null }),
    choisis: lireNumerosChoisis(entreprise?.numerosComptes ?? {}),
    franchise: entreprise?.regimeTva === "franchise",
    factures: new Map(factures.map((f) => [f.numero, f])),
  };
  const exigibilite = entreprise?.tvaExigibilite ?? "encaissements";
  const compte = (cle: CleCompta) => numeroDuCompte(cle, x.situation, x.choisis);
  const refs = numerosDesPieces(
    entrees.map(({ l }) => ({ jour: l.jour, factureEmise: l.factureEmise?.numero ?? null })),
    deja
  );
  const pourLePdf: LignePourLeDossier[] = [];
  for (const [i, e] of entrees.entries()) pourLePdf.push(await pourLeDossier(e.l, refs[i]!, x, e.ecriture));
  const ventes = registreDesVentes(factures, fenetre);

  // Chaque règlement noté du dossier, quel que soit son moyen : c'est lui qui
  // dit qu'un client a payé, dans les trois fichiers (`reglementsDuDossier`).
  const reglements = reglementsDuDossier(factures, fenetre);

  // La caisse ne passe jamais sous zéro (sa planche « Le FEC, deux cas ») :
  // un dépôt d'espèces qu'aucun paiement noté n'explique se dit AVANT de
  // ranger quoi que ce soit.
  const refusCaisse = refusDeLaCaisse(
    jourOuLaCaisseManque(await caisseAvant(ctx, fenetre, tickets, arrets), [
      ...reglements.filter((r) => r.moyen === "especes").map((r) => ({ jour: r.jour, montant: r.montant })),
      ...pourLePdf.filter((l) => l.cle === "especesDeposees").map((l) => ({ jour: l.jour, montant: -l.ttc })),
      ...pourLePdf.filter((l) => l.sansLigne?.paiement === "caisse").map((l) => ({ jour: l.jour, montant: -l.ttc })),
    ])
  );
  if (refusCaisse) return { ok: false, raison: refusCaisse };

  const comptes = {
    clients: compte("clients"),
    fournisseurs: compte("fournisseurs"),
    banque: compte("banque"),
    caisse: compte("caisse"),
    chequesAEncaisser: compte("chequesAEncaisser"),
    cartesAEncaisser: compte("cartesAEncaisser"),
    aClasser: compte("aClasser"),
    ventes: compte("ventes"),
    tvaCollectee: compte("tvaCollectee"),
    tvaEnAttente: compte("tvaEnAttente"),
    tvaDeductible: compte("tvaDeductible"),
    tvaImmobilisations: compte("tvaImmobilisations"),
    tvaAutoliquidee: compte("tvaAutoliquidee"),
  };

  const garde = gardeJusquAu(demande.au);
  const { pdf, pageDe } = await composerDossierComptable({
    entreprise: { nom: entreprise?.nom ?? "", siret: entreprise?.siret ?? null, adresse: entreprise?.adresse ?? null },
    banque: liaison ? liaison.banque || "Banque reliée" : null,
    du,
    au: demande.au,
    rangeLe: aujourdhui,
    gardeJusquAu: garde,
    lignes: pourLePdf,
    ventes,
    encaisse: encaisseDuDossier(reglements, pourLePdf),
    comptes,
    exigibilite,
    franchise: x.franchise,
    enAttente,
  });
  const ecritures = ecrituresDuDossier({ du, au: demande.au, exigibilite, franchise: x.franchise, comptes, ventes: ventes.periode, lignes: pourLePdf, reglements });
  const fec = texteDuFec(ecritures);
  const feuilles = feuillesDuDossier({ ventes: ventes.periode, lignes: pourLePdf, ecritures, comptes, compteDesVentes: comptes.ventes, pageDe, compteDe: compte });
  const excel = await ecrireClasseur(feuilles, demande.maintenant);

  const { desequilibrees } = ecrituresEquilibrees(ecritures);
  return { ok: true, dossier: { du, au: demande.au, arreteLe, gardeJusquAu: garde, pdf, excel, feuilles, fec, enAttente, desequilibrees } };
}

/** « Arrêter et ranger » : le dossier composé comme l'aperçu l'a montré, puis rangé, et il ne change plus. */
export async function arreterLeDossier(ctx: Ctx, demande: { du: string | null; au: string; maintenant: Date }): Promise<ResultatArret> {
  const c = await composerLeDossier(ctx, demande);
  if (!c.ok) return c;
  const refus = refusDuDossierCompose(c.dossier);
  if (refus) {
    if (c.dossier.desequilibrees.length > 0) {
      logger.error("Un FEC qui ne tombe pas juste : le dossier n'est pas arrêté", { du: c.dossier.du, au: c.dossier.au, ecritures: c.dossier.desequilibrees });
    }
    return { ok: false, raison: refus };
  }
  const { du, au, arreteLe, gardeJusquAu: garde, pdf, excel, fec } = c.dossier;
  const dossier = `entreprises/${ctx.entrepriseId}/dossiers`;
  const [objetPdf, objetExcel, objetFec] = await Promise.all([
    enregistrerObjet(dossier, Buffer.from(pdf), ".pdf", "application/pdf"),
    enregistrerObjet(dossier, Buffer.from(excel), ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    enregistrerObjet(dossier, Buffer.from(enIso885915(fec)), ".txt", "text/plain; charset=iso-8859-15"),
  ]);
  const r = await rangerDossier(ctx, {
    du,
    au,
    arreteLe,
    fichierCle: objetPdf.storageKey,
    tailleOctets: objetPdf.tailleOctets,
    empreinte: objetPdf.checksum,
    gardeJusquAu: garde,
    excelCle: objetExcel.storageKey,
    fecCle: objetFec.storageKey,
  });
  // Rangé deux fois (deux appuis rapprochés) : les fichiers du second ne servent à rien.
  if (!r.ok) await Promise.all([objetPdf, objetExcel, objetFec].map((o) => supprimerObjet(o.storageKey)));
  return r;
}

/** Le nom sous lequel le FEC d'un dossier rangé se télécharge. */
export async function nomDuFecDuDossier(ctx: Ctx, d: { du: string; au: string }): Promise<string> {
  const entreprise = await getEntreprise(ctx);
  return nomDuFec(entreprise?.siret ?? null, d.du, d.au);
}
