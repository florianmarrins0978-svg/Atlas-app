import { and, asc, eq, gt, gte, inArray, isNotNull, isNull, lte, min, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn, PgUpdateSetSource } from "drizzle-orm/pg-core";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { achatsDistincts, achatsTva, devisRecus, factures, facturesDAcompte, mouvementsBancaires, paiementsFacture, reglementsRetires, societesAchat, virementsRecus } from "../db/schema";
import { pourquoiMoinsQueLeTicket, refusDePasEncorePaye, regleDeLaTva, TVA_SOUS_LE_TOTAL, type NatureAchat, type RegleDeLaTva } from "@/lib/achat-tva";
import type { MoyenDePaiement, MoyenPropose } from "@/lib/acomptes-facture";
import { achatTenu, ecritureDeLaLigne, entreeSeuleDuTicket, etaitAPayer, paiementADire, paiementEnMots, payeHorsDeSonDossier, resteAPayer, type AchatDAilleurs, type ArretDesAchats, type EcritureDeLaLigne, type EntreeSeule, type TicketAPlacer } from "@/lib/achats-par-la-piece";
import { achatsEnDouble, questionDeDouble, type AchatEnDouble, type QuestionDeDouble } from "@/lib/achat-en-double";
import type { LigneImprimee } from "@/lib/ticket-imprime";
import {
  checkUp,
  dansLeDossier,
  debutDesTickets,
  ecartDeMontant,
  estMotif,
  etatDeLaCaseDuDossier,
  fenetreDesJours,
  fenetreDuDossierRange,
  remisesDesReglements,
  arretQuiRange,
  factureQuiNommeLAcompte,
  venteDeLaLigne,
  type AcompteNomme,
  type Ecart,
  type FenetreDuDossier,
  type Justification,
  type PointDuDossier,
  type Motif,
  type PaiementAPart,
  type TicketLibre,
  type Verdict,
} from "@/lib/pour-mon-comptable";
import { categoriesDuSens, estCleCompta, type CleCompta } from "@/lib/categories-comptables";
import { natureDeLaCle } from "@/lib/type-de-fichier";
import { lePatron, type AuteurDeLaCorrection, type Ctx } from "./context";
import { enRectifiant, lePatronRectifie } from "./rectifications";
import { LIGNE_ARRETEE, dossierQuiRange, estFigee, lireLesArrets, type ArretEnBase } from "./dossiers-comptables";
import { lireLaLiaison, reglementsARemettre, reglementsRemis, refusDuVirementRange, relierLaRemise } from "./banque";
import { lireLesCorrections } from "./ecritures-correctives";
import type { Correction } from "@/lib/ecritures-correctives";
import { facturesEnAttente } from "./paiements-facture";
import { pieceDeLAcompte } from "@/lib/exigibilite-tva";
import { venteDemandee } from "@/lib/acces-comptable";
import { clesDesVentes, lireFacturesDuDossier, lireReglementsDuDossier } from "./ventes-du-dossier";
import { reglementEnLigne, type ReglementDuDossier } from "@/lib/dossier-du-comptable";

/**
 * POUR MON COMPTABLE — les lignes du relevé et ce qui les justifie
 * (migrations 0142 et 0143). Ses choix des 23 et 24 octobre 2026 sur
 * `appli/pour-mon-comptable.html`.
 *
 * Tout passe par `withEntreprise` : une ligne, un ticket ou une facture d'une
 * autre entreprise est invisible, la RLS l'a déjà décidé ; la clé double de
 * 0143 empêche en plus d'y relier une pièce étrangère.
 */

export type TicketDeLaLigne = {
  id: string;
  dateAchat: string;
  fournisseur: string;
  totalTtc: string | null;
  nature: NatureAchat | null;
  photoCle: string | null;
  tvaDeductible: string;
  /** Le ticket recopié ligne par ligne (migration 0146), `null` pour un ticket d'avant. */
  lignesImprimees: LigneImprimee[] | null;
  /** La photo recadrée et nettoyée au téléphone (migration 0200), `null` pour un ticket d'avant. */
  photoNetteCle: string | null;
  /** La TVA due d'une facture autoliquidée (migration 0203), `null` sinon. */
  tvaAutoliquidee: string | null;
  /** La TVA et le taux qu'il imprime ; `null` : non dits. */
  tvaTicket: string | null;
  tauxTva: string | null;
  /** Comment sa TVA suit son total (`regleDeLaTva`), et pourquoi il en compte moins qu'il n'en imprime. */
  regleTva: RegleDeLaTva;
  moinsQueLeTicket: ReturnType<typeof pourquoiMoinsQueLeTicket>;
  /** « Pas encore payé » peut-il se dire de lui (`refusDePasEncorePaye`) ? */
  peutAttendre: boolean;
  /** Quand il a été saisi : c'est lui que « En double ? » compare. */
  saisiLe: Date;
  /**
   * Quand il entre en comptabilité, et c'est avec sa date qu'il se range dans
   * un dossier (`dansLeDossier`) : sa saisie, ou l'instant où une correction
   * l'a détaché de la ligne d'un dossier arrêté (migration 0258).
   */
  entreLe: Date;
  /** « Payé par » (migration 0250), `null` : non dit. */
  moyen: MoyenPropose | null;
  /** « Pas encore payé » (migration 0257), tant qu'il n'a pas touché « Je l'ai payée ». */
  aPayer: boolean;
  /** « Je l'ai payée », dit après coup : quel jour, quand il l'a dit, et sa correction si son comptable l'a rejeté. */
  regle: { jour: string; saisiLe: Date; corrigeLe: Date | null } | null;
  /** Sa dernière retouche : un ticket seul rejeté puis repris se lit « corrigé » (`etatDeVerification`). */
  modifieLe: Date;
  /** La catégorie du comptable qu'il a choisie pour le ticket entré seul (migration 0247), `null` s'il n'a rien choisi. */
  categorieChoisie: CleCompta | null;
  /** Posée par « Toujours pour ce fournisseur », et par personne : elle suit ce que Cause retient (migration 0259). */
  categorieRetenue: boolean;
  /** L'achat est la facture déposée sur la fiche d'un fournisseur (migration 0248) : il se dit « Facture » (`motDuTicket`). */
  facture: boolean;
};

/** L'acompte qu'une ligne apporte avant sa facture : le devis qui le justifie, son client, le règlement noté. */
export type AcompteDeLaLigne = AcompteNomme & { client: string | null; paiementId: string; montant: string; moyen: MoyenDePaiement | null };
/** L'acompte tel que ses deux lectures le trouvent, avant que sa facture d'acompte ne soit cherchée. */
type AcompteSansSaFacture = Omit<AcompteDeLaLigne, "facture">;
/** Ce qu'une ligne d'un dossier arrêté payait à son arrêt (`reponsesALArret`). */
type ReponseALArret = { factureEmise: LigneDuReleve["factureEmise"]; acompteRecu: AcompteSansSaFacture | null };

export type LigneDuReleve = {
  id: string;
  jour: string;
  montant: string;
  sens: "entree" | "sortie";
  contrepartie: string | null;
  libelle: string;
  /**
   * La justification QUI TIENT : une ligne « ticket » dont le ticket a été
   * effacé se lit vide, donc « à justifier ».
   */
  justification: Justification | null;
  reliePar: "atlas" | "patron" | null;
  motif: Motif | null;
  ticket: TicketDeLaLigne | null;
  factureRecue: { id: string; nom: string; societe: string; totalHt: string | null; totalTtc: string | null; fichierCle: string; nature: "photo" | "pdf" | "tableur" } | null;
  /**
   * Pour une entrée : la facture d'Atlas qu'il a confirmée, sur l'accueil ou
   * dans sa carte, et le règlement que ce « oui » y a noté (`null` s'il en a
   * été retiré depuis) : c'est sa TVA que le FEC rend due (`reglementDe`).
   */
  /** `retire` : le règlement que la ligne apportait à l'arrêt, retiré de la facture depuis (`reponsesALArret`). */
  factureEmise: { numero: string; totalTtc: string; paiementId: string | null; retire: Pick<Correction, "montant" | "moyen"> | null } | null;
  /**
   * Pour une entrée : l'acompte qu'elle apporte avant sa facture, sa TVA
   * figée sur le devis (migration 0255). Sa décision du 20 décembre 2026 :
   * *« son justificatif c'est l'acompte »*. La facture émise, elle le cède à
   * `factureEmise`.
   */
  acompteRecu: AcompteDeLaLigne | null;
  /** Pour une entrée : la facture faite hors d'Atlas qu'il a jointe (migration 0150). */
  pieceJointe: { cle: string; nature: "photo" | "pdf"; total: string | null } | null;
  /** La TVA que sa comptable a lue sur la pièce, quand aucun achat ne la porte (migration 0259). */
  tvaLue: string | null;
  /**
   * Le montant de la pièce contre celui de la ligne. Une pièce jointe malgré
   * l'écart le porte pour toujours : le relevé, le dossier et le comptable le
   * lisent ICI, d'une seule règle (`ecartDeMontant`).
   */
  ecart: Ecart;
  /** Quand sa justification a été posée : le verdict du comptable s'y rapporte. */
  justifieLe: Date | null;
  /** La catégorie du comptable que le patron a choisie (migration 0200), `null` s'il n'a rien choisi. */
  categorieChoisie: CleCompta | null;
  /** Posée par « Toujours pour ce fournisseur », et par personne : elle suit ce que Cause retient (migration 0259). */
  categorieRetenue: boolean;
  /** Quand la banque l'a donnée : arrivée après un arrêt, elle va au dossier suivant (`dansLeDossier`). */
  saisiLe: Date;
  /**
   * D'où vient l'entrée : une ligne de la banque, ou un ticket que le dossier
   * écrit seul, sans ligne (sa règle du 20 décembre 2026). Le verdict de son
   * comptable se range sous l'une ou sous l'autre.
   */
  origine: "banque" | "ticket";
  /** Ce qu'un ticket entré seul attend avant d'entrer au dossier (`attentesDesTickets`), `null` : rien. */
  attente: AttenteDuTicket | null;
  /** Une facture qui reste à payer, ou l'entrée qui la paie dans un dossier d'après (`PaiementAPart`). */
  paiementAPart: PaiementAPart;
};

/**
 * CE QU'UN TICKET ATTEND POUR ENTRER AU DOSSIER — sa règle du 22 décembre
 * 2026 : *« Si le mode de paiement n'est pas précisé, il ne faut pas pouvoir
 * le valider et qu'il s'ajoute au document comptable. »* Et la question « En
 * double ? », sous celui des deux achats que « La même » retirerait : rangée
 * sans réponse, la dépense compterait deux fois chez son comptable, et la
 * question disparaîtrait avec l'arrêt (`achatTenu`).
 */
export type AttenteDuTicket = { paiement: boolean; double: QuestionDeDouble | null };

/** Un ticket tel que le dossier le lit, d'une seule façon pour la ligne qu'il justifie et pour le ticket seul. */
export function ticketDeLaLigne(t: typeof achatsTva.$inferSelect): TicketDeLaLigne {
  return {
    id: t.id,
    dateAchat: t.dateAchat,
    fournisseur: t.fournisseur,
    totalTtc: t.totalTtc,
    nature: t.nature,
    photoCle: t.photoCle,
    tvaDeductible: t.tvaDeductible,
    lignesImprimees: t.lignesImprimees ?? null,
    photoNetteCle: t.photoNetteCle,
    tvaAutoliquidee: t.tvaAutoliquidee,
    tvaTicket: t.tvaTicket,
    tauxTva: t.tauxTva,
    regleTva: regleDeLaTva({
      nature: t.nature,
      vehicule: t.vehicule,
      repas: t.repas,
      avecQui: t.avecQui,
      pourquoi: t.pourquoi,
      justificatif: Boolean(t.justificatif),
      totalTtc: t.totalTtc === null ? null : Number(t.totalTtc),
      tauxTva: t.tauxTva === null ? null : Number(t.tauxTva),
      tvaTicket: Number(t.tvaTicket ?? t.tvaDeductible),
    }),
    moinsQueLeTicket: pourquoiMoinsQueLeTicket(t),
    saisiLe: t.createdAt,
    entreLe: t.libereLe ?? t.createdAt,
    peutAttendre: refusDePasEncorePaye({ autoliquidee: t.autoliquidation, aUnTotal: t.totalTtc !== null }) === null,
    moyen: t.moyenPaiement,
    aPayer: t.aPayer,
    regle: t.payeLe && t.payeNoteLe ? { jour: t.payeLe, saisiLe: t.payeNoteLe, corrigeLe: t.payeCorrigeLe } : null,
    modifieLe: t.updatedAt,
    categorieChoisie: estCleCompta(t.categorieComptable) ? t.categorieComptable : null,
    categorieRetenue: t.categorieRetenue,
    facture: t.factureRecueId !== null,
  };
}

/**
 * Une ligne attend sa pièce tant que rien ne la justifie. Une entrée l'est
 * aussi par la facture d'Atlas confirmée, qui vit dans `virements_recus`, ou
 * par l'acompte à TVA figée qu'elle apporte avant cette facture. Un ticket
 * entré seul est sa propre pièce : il attend ce qu'il ne dit pas encore
 * (`AttenteDuTicket`).
 */
export function ligneAJustifier(l: Pick<LigneDuReleve, "sens" | "justification" | "factureEmise" | "acompteRecu" | "attente">): boolean {
  return l.attente !== null || (l.justification === null && (l.sens === "sortie" || (l.factureEmise === null && l.acompteRecu === null)));
}

/** Le fichier gardé d'un ticket, photo ou facture reçue en PDF (8 décembre 2026) : sa clé le dit. */
export function fichierDuTicket(t: Pick<TicketDeLaLigne, "photoCle">): { cle: string; nature: "photo" | "pdf" } | null {
  return t.photoCle ? { cle: t.photoCle, nature: natureDeLaCle(t.photoCle) } : null;
}

/**
 * Le fichier qui justifie une ligne : la photo du ticket, la facture reçue, ou
 * la facture faite hors d'Atlas. Le même pour le patron et pour son comptable :
 * deux lectures finiraient par montrer deux pièces différentes.
 */
export function pieceDeLaLigne(l: LigneDuReleve): { cle: string; nature: "photo" | "pdf" } | null {
  if (l.justification === "ticket" && l.ticket) return fichierDuTicket(l.ticket);
  if (l.justification === "facture" && l.factureRecue && l.factureRecue.nature !== "tableur") {
    return { cle: l.factureRecue.fichierCle, nature: l.factureRecue.nature };
  }
  if (l.justification === "facture_hors_atlas" && l.pieceJointe) return { cle: l.pieceJointe.cle, nature: l.pieceJointe.nature };
  return null;
}

/**
 * Le premier jour que la banque a donné, ou `null` sans aucune ligne.
 *
 * **« Depuis le 1er janvier » ne se dit que s'il est vrai** (sa demande du
 * 8 novembre 2026) : une banque qui n'accepte que 90 jours d'historique ne
 * donne pas l'année entière, et l'écran comme l'assistant disent alors depuis
 * quand ils comptent, au lieu d'appeler « l'année » une partie d'elle.
 */
export async function premierJourDuReleve(ctx: Ctx): Promise<string | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [r] = await tx.select({ jour: min(mouvementsBancaires.jour) }).from(mouvementsBancaires);
    return r?.jour ?? null;
  });
}

/** Les lignes d'un dossier, avec leurs pièces : celles de ses jours, et celles arrivées en retard (`dansLeDossier`). */
export async function lignesDuDossier(ctx: Ctx, fenetre: FenetreDuDossier): Promise<LigneDuReleve[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireLesLignesDuDossier(tx, fenetre));
}

/** Les lignes entre deux jours compris, dans l'ordre du relevé, avec leurs pièces, dans une transaction dont l'entreprise est DÉJÀ posée. Un dossier se lit par `lireLesLignesDuDossier`. */
export async function lireLesLignes(tx: DbOrTx, du: string, au: string): Promise<LigneDuReleve[]> {
  return completer(tx, await tx.select().from(mouvementsBancaires).where(and(gte(mouvementsBancaires.jour, du), lte(mouvementsBancaires.jour, au))).orderBy(...ORDRE_DU_RELEVE));
}

/** Ces lignes-là, lues comme les autres, ou telles qu'elles sont `aujourdhui` (`reponsesALArret`) : ce qu'un geste change d'un dossier arrêté (`enRectifiant`). */
export async function lireCesLignes(tx: DbOrTx, ids: readonly string[], telles: "a-l-arret" | "aujourdhui"): Promise<LigneDuReleve[]> {
  if (ids.length === 0) return [];
  return completer(tx, await tx.select().from(mouvementsBancaires).where(inArray(mouvementsBancaires.id, [...ids])).orderBy(...ORDRE_DU_RELEVE), telles);
}

/**
 * Les lignes d'un dossier, dans une transaction dont l'entreprise est DÉJÀ
 * posée : par `withEntreprise` pour le patron, par le jeton pour la page du
 * comptable (`verification-comptable.ts`). **Une seule règle,
 * `dansLeDossier`**, lue par l'arrêt, par la page du comptable et par le
 * « 60 lignes » de « Mes dossiers » : ces trois-là ne doivent jamais diverger,
 * et le comptable voit exactement ce que le patron a justifié. La requête ne fait qu'écrémer ce qui ne peut pas en
 * être (daté après lui, ou d'avant lui et saisi avant l'arrêt d'avant).
 */
export async function lireLesLignesDuDossier(tx: DbOrTx, fenetre: FenetreDuDossier): Promise<LigneDuReleve[]> {
  const peutEnEtre = fenetre.apres ? or(gte(mouvementsBancaires.jour, fenetre.du), gt(mouvementsBancaires.createdAt, fenetre.apres)) : gte(mouvementsBancaires.jour, fenetre.du);
  const brutes = await tx.select().from(mouvementsBancaires).where(and(lte(mouvementsBancaires.jour, fenetre.au), peutEnEtre)).orderBy(...ORDRE_DU_RELEVE);
  return completer(tx, brutes.filter((l) => dansLeDossier(fenetre, l.jour, l.createdAt)));
}

const ORDRE_DU_RELEVE = [asc(mouvementsBancaires.jour), asc(mouvementsBancaires.createdAt)] as const;

/** Chaque ligne avec ce qui la justifie : son ticket, sa facture reçue, la facture de Cause qu'elle paie. */
async function completer(tx: DbOrTx, lignes: (typeof mouvementsBancaires.$inferSelect)[], telles: "a-l-arret" | "aujourdhui" = "a-l-arret"): Promise<LigneDuReleve[]> {
  if (lignes.length === 0) return [];

  const idsAchats = lignes.flatMap((l) => (l.achatId ? [l.achatId] : []));
  const tickets = idsAchats.length
    ? await tx.select().from(achatsTva).where(and(inArray(achatsTva.id, idsAchats), isNull(achatsTva.deletedAt)))
    : [];
  const parTicket = new Map(tickets.map((t) => [t.id, t]));

  const idsFactures = lignes.flatMap((l) => (l.factureRecueId ? [l.factureRecueId] : []));
  const recues = idsFactures.length
    ? await tx
        .select({ id: devisRecus.id, nom: devisRecus.nom, totalHt: devisRecus.totalHt, totalTtc: devisRecus.totalTtc, societe: societesAchat.nom, fichierCle: devisRecus.fichierCle, nature: devisRecus.nature })
        .from(devisRecus)
        .innerJoin(societesAchat, eq(societesAchat.id, devisRecus.societeId))
        .where(and(inArray(devisRecus.id, idsFactures), isNull(devisRecus.deletedAt)))
    : [];
  const parFacture = new Map(recues.map((f) => [f.id, f]));

  const cles = lignes.filter((l) => l.sens === "entree").map((l) => l.cle);
  const confirmes = cles.length
    ? await tx
        .select({ cle: virementsRecus.cle, numero: factures.numeroCommercial, totalTtc: factures.totalTtc, paiementId: virementsRecus.paiementId })
        .from(virementsRecus)
        // **Émise seulement** : un acompte apporté avant sa facture la suit dès
        // qu'elle naît brouillon (`porterLesAcomptesNotes`, migration 0238), et
        // les ventes du dossier ne lisent que les émises. Le brouillon laisse
        // la ligne attendre ; « émise par Cause » ne se dit que vrai.
        .innerJoin(factures, and(eq(factures.id, virementsRecus.factureId), eq(factures.statut, "emise")))
        .where(and(inArray(virementsRecus.cle, cles), eq(virementsRecus.etat, "confirme")))
    : [];
  const parCle = new Map(confirmes.map((c) => [c.cle, { numero: c.numero, totalTtc: c.totalTtc, paiementId: c.paiementId, retire: null }]));
  // **L'acompte reçu avant sa facture** : sa TVA, figée le jour reçu, est
  // déjà au relevé ; la ligne qui l'apporte est justifiée par lui, sans
  // attendre l'émission (lot 2 de la vague 2 des acomptes). Et pour
  // toujours, facture émise ou non (migration 0255) : un dossier arrêté qui
  // l'a rangée sous son devis, relu, doit la relire ainsi, et son numéro
  // « A » rester compté (`piecesDesDossiersRanges`).
  const acomptes = cles.length
    ? await tx
        .select({ cle: virementsRecus.cle, paiementId: paiementsFacture.id, montant: paiementsFacture.montant, moyen: paiementsFacture.moyen, tva: paiementsFacture.tvaDeLAcompte })
        .from(virementsRecus)
        .innerJoin(paiementsFacture, eq(paiementsFacture.id, virementsRecus.paiementId))
        .where(and(inArray(virementsRecus.cle, cles), eq(virementsRecus.etat, "confirme"), isNotNull(paiementsFacture.tvaDeLAcompte)))
    : [];
  const parAcompte = new Map(
    acomptes.flatMap((a) => (a.tva ? [[a.cle, { devis: a.tva.devis, piece: pieceDeLAcompte(a.tva), client: a.tva.client, paiementId: a.paiementId, montant: a.montant, moyen: a.moyen }] as const] : []))
  );
  const aLArret = telles === "a-l-arret" ? await reponsesALArret(tx, lignes) : new Map<string, ReponseALArret>();
  // **Sa facture d'acompte la nomme** (sa réponse du 23 décembre 2026) : la
  // ligne se dit « Facture d'acompte F… » et l'ouvre. Lue par le règlement,
  // que l'acompte vienne de la banque ou d'un dossier arrêté.
  const idsDesAcomptes = [...parAcompte.values(), ...[...aLArret.values()].flatMap((r) => (r.acompteRecu ? [r.acompteRecu] : []))].map((a) => a.paiementId);
  const facturesDesAcomptes = new Map(
    idsDesAcomptes.length
      ? (
          await tx
            .select({ paiementId: facturesDAcompte.paiementId, numero: facturesDAcompte.numero, creeeLe: facturesDAcompte.createdAt })
            .from(facturesDAcompte)
            .where(inArray(facturesDAcompte.paiementId, idsDesAcomptes))
        ).map((f) => [f.paiementId, f] as const)
      : []
  );
  const arrets = idsDesAcomptes.length ? await lireLesArrets(tx) : [];
  const nomme = (a: AcompteSansSaFacture | null, l: { jour: string; createdAt: Date }): AcompteDeLaLigne | null =>
    a ? { ...a, facture: factureQuiNommeLAcompte(facturesDesAcomptes.get(a.paiementId) ?? null, arretQuiRange(arrets, l.jour, l.createdAt)?.arreteLe ?? null) } : null;

  return lignes.map((l) => {
    const t = l.achatId ? parTicket.get(l.achatId) : undefined;
    const f = l.factureRecueId ? parFacture.get(l.factureRecueId) : undefined;
    const jointe = l.pieceCle && l.pieceNature ? { cle: l.pieceCle, nature: l.pieceNature, total: l.pieceTotal } : null;
    const tient =
      l.justification === "ticket"
        ? Boolean(t)
        : l.justification === "facture"
          ? Boolean(f)
          : l.justification === "facture_hors_atlas"
            ? Boolean(jointe)
            : l.justification !== null;
    const justification = tient ? l.justification : null;
    const figee = aLArret.get(l.cle);
    const acompte = nomme(figee ? figee.acompteRecu : (parAcompte.get(l.cle) ?? null), l);
    const emise = figee ? figee.factureEmise : acompte ? null : (parCle.get(l.cle) ?? null);
    const totalDeLaPiece =
      justification === "ticket"
        ? (t?.totalTtc ?? null)
        : justification === "facture"
          ? (f?.totalTtc ?? null)
          : justification === "facture_hors_atlas"
            ? (jointe?.total ?? null)
            : justification === null && l.sens === "entree"
              ? (emise?.totalTtc ?? acompte?.montant ?? null)
              : null;
    return {
      id: l.id,
      jour: l.jour,
      montant: l.montant,
      sens: l.sens,
      contrepartie: l.contrepartie,
      libelle: l.libelle,
      justification,
      reliePar: tient ? l.reliePar : null,
      motif: tient ? l.motif : null,
      ticket: t
        ? ticketDeLaLigne(t)
        : null,
      factureRecue: f ? { id: f.id, nom: f.nom, societe: f.societe, totalHt: f.totalHt, totalTtc: f.totalTtc, fichierCle: f.fichierCle, nature: f.nature } : null,
      factureEmise: emise,
      acompteRecu: acompte,
      pieceJointe: tient ? jointe : null,
      tvaLue: tient ? l.tvaLue : null,
      // Ticket perdu, motif : pas de pièce, donc rien à comparer. Ne pas savoir
      // n'est pas un écart.
      ecart: totalDeLaPiece === null ? { genre: "inconnu" as const } : ecartDeMontant(l.montant, totalDeLaPiece),
      justifieLe: tient ? l.justifieLe : null,
      // Le choix fait sur son ticket seul, la ligne l'a pris en le reliant
      // (`relierTicket`) : un seul choix par entrée, et « Reprendre celle que
      // dit la pièce » ne retombe sur rien.
      categorieChoisie: estCleCompta(l.categorieComptable) ? l.categorieComptable : null,
      categorieRetenue: l.categorieRetenue,
      saisiLe: l.createdAt,
      origine: "banque" as const,
      // Sa pièce la justifie ou non ; son paiement, c'est elle.
      attente: null,
      paiementAPart: null,
    };
  });
}

/**
 * LA FACTURE QU'UNE LIGNE FIGÉE PAYAIT À L'ARRÊT, quand le règlement qu'elle
 * apportait a été retiré depuis. Le retrait rend son virement à sa question
 * (migration 0252) et la ligne peut en recevoir une autre ; la relecture du
 * dossier arrêté, elle, doit rester ce PDF (`ligneFigee`). L'annulation,
 * notée au geste, garde la facture que la ligne payait : la première de son
 * virement, puisqu'un « oui » sur une ligne figée n'est possible qu'après
 * elle (`refusDuOuiApresLArret`). Une ligne rejetée se relit telle qu'elle
 * est maintenant : c'est sa correction que son comptable attend. Un acompte
 * à TVA figée se relit acompte, sous son devis, comme avant son retrait : son
 * annulation le dit (`surSonDevis`), ou le règlement retiré qui l'a gardé
 * (`reglements_retires.tva_de_l_acompte`) quand sa facture l'avait repris.
 */
async function reponsesALArret(
  tx: DbOrTx,
  lignes: readonly Pick<typeof mouvementsBancaires.$inferSelect, "id" | "cle" | "jour" | "createdAt" | "sens">[]
): Promise<Map<string, ReponseALArret>> {
  const entrees = lignes.filter((l) => l.sens === "entree");
  if (entrees.length === 0) return new Map();
  const virements = await tx.select({ id: virementsRecus.id, cle: virementsRecus.cle }).from(virementsRecus).where(inArray(virementsRecus.cle, entrees.map((l) => l.cle)));
  const corrections = virements.length ? await lireLesCorrections(tx) : [];
  const premiere = new Map<string, Correction>();
  for (const c of corrections) if (c.virementId !== null && !premiere.has(c.virementId)) premiere.set(c.virementId, c);
  const parCle = new Map(virements.flatMap((v) => (premiere.has(v.id) ? [[v.cle, premiere.get(v.id)!] as const] : [])));
  if (parCle.size === 0) return new Map();

  const retires = await tx
    .select({ id: reglementsRetires.id, tva: reglementsRetires.tvaDeLAcompte })
    .from(reglementsRetires)
    .where(inArray(reglementsRetires.id, [...parCle.values()].map((c) => c.reglementId)));
  const figeAuRetrait = new Map(retires.flatMap((r) => (r.tva ? [[r.id, r.tva] as const] : [])));
  const acompteDe = (c: Correction): AcompteSansSaFacture | null => {
    const tva = figeAuRetrait.get(c.reglementId);
    if (!c.surSonDevis && !tva) return null;
    // Sans sa TVA figée, l'annulation l'a rangé sous son devis (`surSonDevis`).
    return { devis: tva ? tva.devis : c.facture, piece: tva ? pieceDeLAcompte(tva) : c.facture, client: tva?.client ?? c.client, paiementId: c.reglementId, montant: (c.montant / 100).toFixed(2), moyen: c.moyen };
  };
  const numeros = [...new Set([...parCle.values()].filter((c) => acompteDe(c) === null).map((c) => c.facture))];
  const totaux = new Map(
    numeros.length === 0
      ? []
      : (await tx.select({ numero: factures.numeroCommercial, totalTtc: factures.totalTtc }).from(factures).where(inArray(factures.numeroCommercial, numeros))).map((f) => [f.numero, f.totalTtc])
  );
  const reponses = new Map<string, ReponseALArret>();
  for (const l of entrees) {
    const c = parCle.get(l.cle);
    if (!c || !(await estFigee(tx, l))) continue;
    const acompte = acompteDe(c);
    if (acompte) {
      reponses.set(l.cle, { factureEmise: null, acompteRecu: acompte });
      continue;
    }
    const totalTtc = totaux.get(c.facture);
    // Hors son devis, l'annulation lie sa facture (0252), sous ce numéro.
    if (totalTtc === undefined) throw new Error(`L'annulation du règlement ${c.reglementId} vise la facture ${c.facture}, introuvable.`);
    reponses.set(l.cle, { factureEmise: { numero: c.facture, totalTtc, paiementId: c.reglementId, retire: { montant: c.montant, moyen: c.moyen } }, acompteRecu: null });
  }
  return reponses;
}

/** Un ticket, et ce que la règle des achats lit de lui et de sa ligne. */
export type TicketEtSaPlace = { ticket: TicketDeLaLigne; placer: TicketAPlacer };

const lireLesTicketsJusquAu = (tx: DbOrTx, au: string) => lireLesTickets(tx, lte(achatsTva.dateAchat, au));

/** Les tickets d'une condition, chacun avec sa ligne de banque : la même lecture pour le dossier et pour Ma TVA. */
export async function lireLesTickets(tx: DbOrTx, condition: SQL): Promise<TicketEtSaPlace[]> {
  const tickets = await tx
    .select()
    .from(achatsTva)
    .where(and(condition, isNull(achatsTva.deletedAt)))
    .orderBy(asc(achatsTva.dateAchat), asc(achatsTva.createdAt));
  const ligneDe = await lignesDesTickets(tx);
  return tickets.map((t) => ({ ticket: ticketDeLaLigne(t), placer: aPlacer(ticketDeLaLigne(t), ligneDe.get(t.id) ?? null) }));
}

/** Un ticket qui entre au dossier par sa seule pièce : son jour, ce qu'il y écrit, d'où sort son paiement (`entreeSeuleDuTicket`). */
export type TicketSeul = TicketEtSaPlace & { entree: EntreeSeule };

/** Les tickets que ce dossier écrit seuls, sans leur ligne de banque : la règle de `achats-par-la-piece.ts`, et elle seule. */
export function ticketsSeuls(tickets: readonly TicketEtSaPlace[], f: FenetreDuDossier, arrets: readonly ArretDesAchats[]): TicketSeul[] {
  return tickets.flatMap((t) => {
    const entree = entreeSeuleDuTicket(t.placer, f, arrets);
    return entree ? [{ ...t, entree }] : [];
  });
}

/**
 * Les questions « En double ? » ouvertes parmi ces tickets, et ceux dont le
 * paiement reste à dire : la seule lecture des deux, pour Ma TVA comme pour le
 * dossier. Un achat qu'un dossier arrêté a écrit n'attend rien : relu, ce
 * dossier doit rester son PDF.
 */
export async function questionsDesTickets(tx: DbOrTx, tickets: readonly TicketEtSaPlace[], arrets: readonly ArretDesAchats[]): Promise<{ doubles: AchatEnDouble[]; aDire: Set<string> }> {
  const fenetreDe = (a: ArretDesAchats) => fenetreDuDossierRange(a, arrets);
  const distincts = await tx.select({ factureId: achatsDistincts.factureId, autreId: achatsDistincts.autreId }).from(achatsDistincts);
  return {
    doubles: achatsEnDouble(tickets.map((t) => t.ticket), distincts, new Map(tickets.map((t) => [t.ticket.id, achatTenu(t.placer, arrets, fenetreDe)]))),
    aDire: new Set(tickets.filter((t) => paiementADire(t.placer, arrets, fenetreDe)).map((t) => t.ticket.id)),
  };
}

/** Ce que chaque ticket attend pour entrer au dossier (`AttenteDuTicket`) ; absent, il n'attend rien. */
async function attentesDesTickets(tx: DbOrTx, tickets: readonly TicketEtSaPlace[], arrets: readonly ArretDesAchats[]): Promise<Map<string, AttenteDuTicket>> {
  const { doubles, aDire } = await questionsDesTickets(tx, tickets, arrets);
  const attentes = new Map<string, AttenteDuTicket>([...aDire].map((id) => [id, { paiement: true, double: null }]));
  for (const d of doubles) attentes.set(d.aRetirer.id, { paiement: aDire.has(d.aRetirer.id), double: questionDeDouble(d, d.aRetirer.id, aDire) });
  return attentes;
}

/**
 * L'entrée d'un ticket que ce dossier écrit seul, sans ligne de banque : son
 * jour, son montant, sa pièce. Tout le reste se lit comme pour une ligne
 * (`pourLeDossier`) : deux lectures du même ticket finiraient par différer.
 *
 * **Une facture payée après coup vient avec sa pièce** (sa demande du
 * 23 décembre 2026 : *« il faut remettre le justificatif et la facture à côté
 * pour qu'on sache ce que c'est »*) : son paiement est une entrée de plus, sous
 * le même ticket, dans le dossier du jour où il l'a payée.
 */
export function ligneDuTicketSeul(t: TicketSeul, f: FenetreDuDossier, attentes: ReadonlyMap<string, AttenteDuTicket>): LigneDuReleve {
  const paye = t.entree.ecrit === "paiement";
  const regle = t.ticket.regle;
  return {
    id: t.ticket.id,
    jour: t.entree.jour,
    montant: t.ticket.totalTtc!,
    sens: "sortie",
    // Ce que la banque nomme pour une ligne : à qui l'argent est allé.
    contrepartie: t.ticket.fournisseur,
    libelle: paiementEnMots(t.placer, f),
    justification: "ticket",
    reliePar: null,
    motif: null,
    ticket: t.ticket,
    factureRecue: null,
    factureEmise: null,
    acompteRecu: null,
    pieceJointe: null,
    tvaLue: null,
    ecart: { genre: "inconnu" },
    // Le verdict de son comptable se rapporte à la pièce telle qu'elle était,
    // ou au paiement tel qu'il l'a dit : l'un ne remet pas l'autre à vérifier.
    justifieLe: paye && regle ? (regle.corrigeLe ?? regle.saisiLe) : t.ticket.modifieLe,
    categorieChoisie: t.ticket.categorieChoisie,
    categorieRetenue: t.ticket.categorieRetenue,
    saisiLe: t.entree.ecrit !== "achat" && t.placer.regle ? t.placer.regle.saisiLe : t.ticket.entreLe,
    origine: "ticket",
    attente: attentes.get(t.ticket.id) ?? null,
    paiementAPart: paye ? "paye" : etaitAPayer(t.placer, f) ? "a-payer" : null,
  };
}

/**
 * Comment l'entrée du dossier écrit son achat : une ligne de banque d'après
 * `ecritureDeLaLigne`, un ticket seul d'après `entreeSeuleDuTicket`. `null` :
 * tout ce qui n'est pas un ticket, écrit comme avant.
 */
export type EcritureDeLEntree = { ligne: EcritureDeLaLigne } | { seul: EntreeSeule } | null;
export type EntreeDuDossier = { l: LigneDuReleve; ecriture: EcritureDeLEntree };

/** Comment une ligne de banque de ce dossier écrit le ticket qui la justifie. */
export function ecritureDUneLigne(l: LigneDuReleve, fenetre: FenetreDuDossier, arrets: readonly ArretDesAchats[]): EcritureDeLEntree {
  if (l.sens !== "sortie" || l.justification !== "ticket" || !l.ticket) return null;
  return { ligne: ecritureDeLaLigne(aPlacer(l.ticket, { jour: l.jour, saisiLe: l.saisiLe }), fenetre, arrets) };
}

/**
 * L'entrée ne fait-elle que payer un achat qu'un autre dossier a écrit ? Elle
 * solde alors son fournisseur, et n'est pas une dépense de ce dossier-ci : le
 * dossier qu'il arrête et celui que sa comptable regarde en cours le lisent ici.
 */
export function achatDAilleurs(e: EcritureDeLEntree): AchatDAilleurs {
  if (e === null) return null;
  if ("seul" in e) return e.seul.ecrit === "paiement" ? "paye" : null;
  return e.ligne === "paiement" ? "paye" : e.ligne === "deja-paye" ? "deja-paye" : null;
}

/**
 * LE DOSSIER TEL QU'IL SE LIT : ses lignes de banque (`lireLesLignesDuDossier`,
 * celles qui attendent leur pièce comprises) et les tickets qu'il écrit seuls,
 * dans l'ordre des jours, celui des numéros de pièce. À jour égal, la ligne de
 * banque avant le ticket seul, comme elles arrivaient.
 *
 * **La seule lecture d'un dossier** : l'arrêt, son écran, celui de sa
 * comptable, sa vérification et « Mes dossiers » la lisent ici. Sans banque,
 * un dossier n'est fait que de tickets ; une lecture qui les oublierait le
 * dirait vide.
 */
export async function lireLeDossier(tx: DbOrTx, fenetre: FenetreDuDossier): Promise<{ entrees: EntreeDuDossier[]; tickets: TicketEtSaPlace[]; arrets: ArretEnBase[] }> {
  const lignes = await lireLesLignesDuDossier(tx, fenetre);
  const arrets = await lireLesArrets(tx);
  const tickets = await lireLesTicketsJusquAu(tx, fenetre.au);
  const attentes = await attentesDesTickets(tx, tickets, arrets);
  const entrees = parJour([
    ...lignes.map((l) => ({ l, ecriture: ecritureDUneLigne(l, fenetre, arrets) })),
    ...ticketsSeuls(tickets, fenetre, arrets).map((t) => ({ l: ligneDuTicketSeul(t, fenetre, attentes), ecriture: { seul: t.entree } })),
  ]);
  return { entrees, tickets, arrets };
}

/** Dans l'ordre des jours ; à jour égal, dans l'ordre reçu (le tri est stable). */
function parJour<E extends { l: { jour: string } }>(entrees: E[]): E[] {
  return entrees.sort((a, b) => a.l.jour.localeCompare(b.l.jour));
}

/** Les entrées d'un dossier, pour qui n'a besoin que d'elles. */
export async function lireLesEntreesDuDossier(tx: DbOrTx, fenetre: FenetreDuDossier): Promise<LigneDuReleve[]> {
  return (await lireLeDossier(tx, fenetre)).entrees.map((e) => e.l);
}

/**
 * CE QUI EST SORTI ET ENTRÉ, D'UNE SEULE SOURCE. **Une banque reliée : ses
 * lignes**, rien d'autre. Un ticket payé en espèces ou un règlement en liquide
 * y passe par le retrait ou le dépôt : les compter aussi doublerait l'argent
 * qui va de la caisse à la banque. **Sans banque : ce qu'il note** (sa règle du
 * 20 décembre 2026), ses tickets qu'aucune ligne ne paie et ses règlements
 * qu'aucune ne remet, avec les lignes d'une banque reliée autrefois.
 *
 * `horsCompte` : avec une banque, les tickets sans ligne qui attendent quelque
 * chose (`AttenteDuTicket`). Ils n'entrent pas dans les sommes, mais l'arrêt
 * les compte : tus ici, il refuserait sans que l'écran montre pourquoi. Sans
 * banque, ils sont dans `lignes`.
 */
export type ReleveCompte = { lignes: LigneDuReleve[]; reglements: ReglementDuDossier[]; horsCompte: LigneDuReleve[] };

/** Le relevé d'un dossier : sans banque, ses entrées telles que l'arrêt les lit (`lireLeDossier`), et ses règlements. */
export async function releveDuDossier(ctx: Ctx, fenetre: FenetreDuDossier): Promise<ReleveCompte> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => lireLeReleveDuDossier(tx, fenetre, (await lireLaLiaison(tx)) !== null));
}

async function lireLeReleveDuDossier(tx: DbOrTx, fenetre: FenetreDuDossier, banqueReliee: boolean): Promise<ReleveCompte> {
  const entrees = await lireLesEntreesDuDossier(tx, fenetre);
  if (banqueReliee) return { lignes: entrees.filter((l) => l.origine === "banque"), reglements: [], horsCompte: entrees.filter((l) => l.attente !== null) };
  return { lignes: entrees, reglements: await reglementsQuiEntrentSeuls(tx, fenetre), horsCompte: [] };
}

/**
 * L'état d'un dossier en une ligne, celui de la case « Pour mon comptable » de
 * Terminés (`etatDeLaCaseDuDossier`), lu dans le relevé que son écran montre.
 */
export async function etatDuDossier(ctx: Ctx, fenetre: FenetreDuDossier): Promise<ReturnType<typeof etatDeLaCaseDuDossier>> {
  return etatDeLaCaseDuDossier(await pointDuDossier(ctx, fenetre));
}

/** Le point d'un dossier, sans son relevé : la case de Terminés, et ce qui reste après un Check up. */
export async function pointDuDossier(ctx: Ctx, fenetre: FenetreDuDossier): Promise<PointDuDossier> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const banqueReliee = (await lireLaLiaison(tx)) !== null;
    return pointDuReleve(await lireLeReleveDuDossier(tx, fenetre, banqueReliee), banqueReliee);
  });
}

/** Ce que le point d'un dossier compte, lu dans son relevé : son écran et la case de Terminés le lisent ici. */
export function pointDuReleve(r: ReleveCompte, banqueReliee: boolean): PointDuDossier {
  return { banqueReliee, aJustifier: r.lignes.filter(ligneAJustifier).length + r.horsCompte.length, pieces: [...r.lignes, ...r.reglements.map(reglementEnLigne)] };
}

/**
 * Le relevé de deux jours compris, hors de tout dossier : une année, un mois,
 * la question posée à l'assistant. Sans banque, un ticket y entre à sa date
 * quand aucune ligne ne le paie (`ticketsSeuls`, rien d'arrêté pour découper) :
 * un mois compte ce que l'année compte pour lui, quelle que soit la fenêtre.
 */
export async function releveDesJours(ctx: Ctx, du: string, au: string): Promise<ReleveCompte> {
  const f = fenetreDesJours(du, au);
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const banque = await lireLesLignes(tx, du, au);
    const tickets = await lireLesTicketsJusquAu(tx, au);
    // Ses arrêts disent ce qui n'attend plus, et quel achat est déjà rangé ; ils ne découpent rien ici.
    const arrets = await lireLesArrets(tx);
    const attentes = await attentesDesTickets(tx, tickets, arrets);
    const ranges = new Set(tickets.filter((t) => payeHorsDeSonDossier(t.placer, arrets, (a) => fenetreDuDossierRange(a, arrets))).map((t) => t.ticket.id));
    const situer = (l: LigneDuReleve): LigneDuReleve => (l.paiementAPart === null && l.ticket && ranges.has(l.ticket.id) ? { ...l, paiementAPart: "paye" } : l);
    const seuls = ticketsSeuls(tickets.filter((t) => t.placer.ligne === null), f, []).map((t) => ligneDuTicketSeul(t, f, attentes));
    if (await lireLaLiaison(tx)) return { lignes: banque.map(situer), reglements: [], horsCompte: seuls.filter((l) => l.attente !== null) };
    const lignes = parJour([...banque, ...seuls].map((l) => ({ l: situer(l) }))).map((e) => e.l);
    return { lignes, reglements: await reglementsQuiEntrentSeuls(tx, f), horsCompte: [] };
  });
}

/** Les règlements notés de la fenêtre qu'aucune ligne de la banque n'apporte (`reglementsRemis`). */
async function reglementsQuiEntrentSeuls(tx: DbOrTx, f: FenetreDuDossier): Promise<ReglementDuDossier[]> {
  const remis = await reglementsRemis(tx);
  return (await lireReglementsDuDossier(tx, await lireFacturesDuDossier(tx, f, []), f)).filter((r) => !remis.has(r.id));
}

/**
 * La ligne de banque de chaque ticket relié, ou de ceux-là : la seule lecture
 * de ce lien. La composition, les gardes d'un achat, Ma TVA et le Check up le
 * lisent ici, jamais chacun à sa façon.
 */
export async function lignesDesTickets(tx: DbOrTx, achatIds?: readonly string[]): Promise<Map<string, { id: string; jour: string; saisiLe: Date }>> {
  if (achatIds?.length === 0) return new Map();
  const lignes = await tx
    .select({ id: mouvementsBancaires.id, achatId: mouvementsBancaires.achatId, jour: mouvementsBancaires.jour, saisiLe: mouvementsBancaires.createdAt })
    .from(mouvementsBancaires)
    .where(and(eq(mouvementsBancaires.justification, "ticket"), achatIds ? inArray(mouvementsBancaires.achatId, [...achatIds]) : undefined));
  return new Map(lignes.flatMap((l) => (l.achatId ? [[l.achatId, { id: l.id, jour: l.jour, saisiLe: l.saisiLe }] as const] : [])));
}

/** Ce que la règle des achats lit d'un ticket et de sa ligne, la ligne telle qu'on la lui donne. */
export function aPlacer<L extends { jour: string; saisiLe: Date }>(t: TicketDeLaLigne, ligne: L | null): TicketAPlacer & { ligne: L | null } {
  // Détaché après avoir été payé, il entre avec son paiement : l'un ne reste pas dans un dossier que l'autre a quitté.
  const regle = t.regle && t.entreLe > t.regle.saisiLe ? { ...t.regle, saisiLe: t.entreLe } : t.regle;
  return { dateAchat: t.dateAchat, saisiLe: t.entreLe, aUnTotal: t.totalTtc !== null, moyen: t.moyen, aPayer: t.aPayer, regle, ligne };
}

/**
 * Les tickets qui ne justifient encore aucune ligne, payés entre deux jours :
 * celui de l'achat, ou celui où il a touché « Je l'ai payée ». Une facture à payer y
 * est quelle que soit sa date, tant qu'elle est faite : la banque la paiera à
 * trente ou soixante jours. Un ticket effacé n'en fait pas partie.
 */
export async function ticketsLibres(ctx: Ctx, du: string, au: string): Promise<TicketDeLaLigne[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const dejaPris = await lignesDesTickets(tx);
    const payeLe = sql`coalesce(${achatsTva.payeLe}, ${achatsTva.dateAchat})`;
    const lignes = await tx
      .select()
      .from(achatsTva)
      .where(and(or(gte(payeLe, du), achatsTva.aPayer), lte(payeLe, au), isNull(achatsTva.deletedAt)))
      .orderBy(asc(achatsTva.dateAchat));
    return lignes
      .filter((t) => !dejaPris.has(t.id))
      // Payé en espèces, il n'est sorti d'aucune banque : aucune ligne ne le paie.
      .filter((t) => t.moyenPaiement !== "especes")
      .map(ticketDeLaLigne);
  });
}

/** Ce que le Check up lit d'un ticket libre (`checkUp`). */
export function pourLeCheckUp(t: TicketDeLaLigne): TicketLibre {
  return { id: t.id, dateAchat: t.dateAchat, totalTtc: t.totalTtc, aPayer: t.aPayer, payeLe: t.regle?.jour ?? null };
}

/**
 * LES FACTURES QUI RESTENT À PAYER (sa demande du 23 décembre 2026), la plus
 * ancienne d'abord, celles d'un dossier arrêté comprises : leur paiement
 * s'écrira dans le dossier du jour où il touchera « Je l'ai payée ».
 */
export async function facturesAPayer(ctx: Ctx): Promise<TicketDeLaLigne[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    (await lireLesTickets(tx, eq(achatsTva.aPayer, true))).filter((t) => resteAPayer(t.placer)).map((t) => t.ticket)
  );
}

/**
 * Les factures de fournisseurs qu'aucune ligne ne paie encore. Une facture
 * entrée aux achats reste proposée tant qu'aucune ligne ne paie son achat :
 * payée un mois plus tard ou en deux fois, aucun Check up ne la trouve, et la
 * joindre relie son achat (`joindreFactureRecue`), sans la recompter. Payée en
 * espèces, la caisse l'a déjà payée : aucune ligne de banque ne la prend.
 */
export async function facturesRecuesLibres(
  ctx: Ctx
): Promise<{ id: string; nom: string; societe: string; totalTtc: string | null; recuLe: string }[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const prises = await tx
      .select({ id: mouvementsBancaires.factureRecueId })
      .from(mouvementsBancaires)
      .where(eq(mouvementsBancaires.justification, "facture"));
    const achatsPayes = await lignesDesTickets(tx);
    const achetees = (
      await tx
        .select({ id: achatsTva.factureRecueId, achatId: achatsTva.id, moyen: achatsTva.moyenPaiement })
        .from(achatsTva)
        .where(and(isNotNull(achatsTva.factureRecueId), isNull(achatsTva.deletedAt)))
    ).filter((a) => a.moyen === "especes" || achatsPayes.has(a.achatId));
    const dejaPrises = new Set([...prises, ...achetees].flatMap((p) => (p.id ? [p.id] : [])));
    const lignes = await tx
      .select({ id: devisRecus.id, nom: devisRecus.nom, totalTtc: devisRecus.totalTtc, recuLe: devisRecus.recuLe, societe: societesAchat.nom })
      .from(devisRecus)
      .innerJoin(societesAchat, eq(societesAchat.id, devisRecus.societeId))
      .where(and(eq(devisRecus.genre, "facture"), isNull(devisRecus.deletedAt)))
      .orderBy(asc(devisRecus.recuLe));
    return lignes.filter((f) => !dejaPrises.has(f.id));
  });
}

/**
 * Un refus, avec sa phrase. `ecart` quand la pièce ne tombe pas sur le montant
 * de la ligne : l'écran montre les deux montants, et le patron joint quand même
 * s'il le veut (un acompte, deux factures pour un virement).
 */
export type Refus = { ok: false; raison: string; ecart?: { ligne: number; piece: number } };
/**
 * `pieceRetiree` : le fichier d'une facture faite hors d'Atlas que la nouvelle
 * justification remplace. Plus rien ne le montre ; l'appelant le retire du
 * stockage, une fois l'écriture faite.
 */
export type Fait = { ok: true; pieceRetiree?: string } | Refus;

/** Le code PostgreSQL d'une erreur, que Drizzle range dans `cause`. */
function codeDeLErreur(err: unknown): string | undefined {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.cause?.code ?? e?.code;
}

type LigneEnBase = typeof mouvementsBancaires.$inferSelect;

/**
 * UN GESTE SUR UNE LIGNE DE BANQUE : verrouillée d'abord, et passé par
 * `enRectifiant`, qui garde ce qu'un dossier arrêté en avait écrit. `achats` :
 * les pièces que le geste va lui relier. La ligne d'un dossier arrêté ne change
 * plus pour le patron, sauf rejetée ; sa comptable, elle, la corrige elle-même.
 */
async function surUneLigne<R>(
  tx: DbOrTx,
  auteur: AuteurDeLaCorrection,
  mouvementId: string,
  achats: readonly string[],
  geste: (ligne: LigneEnBase | undefined) => Promise<R | Refus>
): Promise<R | Refus> {
  return enRectifiant(tx, auteur, { mouvements: [mouvementId], achats }, async () => {
    const [ligne] = await tx.select().from(mouvementsBancaires).where(eq(mouvementsBancaires.id, mouvementId)).for("update");
    return geste(ligne);
  });
}

/** Le refus d'une ligne arrêtée, pour qui n'a pas le droit de la corriger. */
async function refusDeLaLigneArretee(tx: DbOrTx, auteur: AuteurDeLaCorrection, ligne: LigneEnBase): Promise<Refus | null> {
  return auteur.comptable === null && (await estFigee(tx, ligne)) ? { ok: false, raison: LIGNE_ARRETEE } : null;
}

/**
 * Pose une justification. `controle` lit la ligne, VERROUILLÉE, dans la même
 * transaction que l'écriture : entre les deux, rien ne peut changer le montant
 * contre lequel la pièce a été comparée.
 */
type JustificationAPoser = {
  valeurs: PgUpdateSetSource<typeof mouvementsBancaires> & { achatId: string | null };
  seulementSiLibre?: boolean;
  controle?: (ligne: LigneEnBase, tx: DbOrTx) => Promise<Refus | null>;
};

function poserDans(tx: DbOrTx, ctx: Ctx, mouvementId: string, { valeurs, seulementSiLibre, controle }: JustificationAPoser): Promise<Fait> {
  return surUneLigne(tx, lePatron(ctx), mouvementId, valeurs.achatId ? [valeurs.achatId] : [], async (ligne): Promise<Fait> => {
    if (!ligne || (seulementSiLibre && ligne.justification !== null)) {
      return { ok: false as const, raison: "Cette ligne n'existe plus, ou elle est déjà justifiée." };
    }
    const refus = (await refusDeLaLigneArretee(tx, lePatron(ctx), ligne)) ?? (controle ? await controle(ligne, tx) : null);
    if (refus) return refus;
    await tx.update(mouvementsBancaires).set(valeurs).where(eq(mouvementsBancaires.id, mouvementId));
    const retiree = ligne.pieceCle && ligne.pieceCle !== valeurs.pieceCle ? ligne.pieceCle : null;
    return retiree ? { ok: true as const, pieceRetiree: retiree } : { ok: true as const };
  });
}

async function poser(ctx: Ctx, mouvementId: string, justification: JustificationAPoser): Promise<Fait> {
  try {
    return await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => poserDans(tx, ctx, mouvementId, justification));
  } catch (err) {
    // Deux refus attendus, que la base tient : un ticket déjà relié ailleurs
    // (l'index unique), et une pièce d'une autre entreprise (la clé double).
    const code = codeDeLErreur(err);
    if (code === "23505") return { ok: false, raison: "Ce ticket justifie déjà une autre ligne." };
    if (code === "23503") return { ok: false, raison: "Cette pièce n'existe pas." };
    throw err;
  }
}

const VIDE = { achatId: null, factureRecueId: null, motif: null, pieceCle: null, pieceNature: null, pieceTotal: null, tvaLue: null } as const;

/** Le refus d'une pièce qui ne tombe pas juste, sauf si le patron a dit de la joindre quand même. */
function refusDEcart(ligne: LigneEnBase, totalDeLaPiece: string | null, malgreEcart: boolean): Refus | null {
  const e = ecartDeMontant(ligne.montant, totalDeLaPiece);
  if (e.genre !== "ecart" || malgreEcart) return null;
  return { ok: false, raison: "Pas le même montant.", ecart: { ligne: e.ligne, piece: e.piece } };
}

/**
 * Relie un ticket à une sortie. Par Atlas (Check up), seulement si la ligne
 * attend encore sa pièce : un choix du patron ne se réécrit jamais derrière lui.
 *
 * **Un ticket d'un autre montant ne se relie pas sans son accord** (sa
 * remarque du 25 octobre 2026). Le Check up ne relie que ce qui tombe juste ;
 * le patron, lui, peut joindre quand même, et l'écart reste écrit.
 *
 * **La catégorie choisie sur le ticket seul passe à la ligne** (migration
 * 0247), sauf si la ligne a la sienne : la ligne et son ticket ne font qu'une
 * entrée, qui n'a qu'un choix, celui que « Reprendre celle que dit la pièce »
 * efface.
 */
export function relierTicket(ctx: Ctx, mouvementId: string, achatId: string, par: "atlas" | "patron", malgreEcart = false): Promise<Fait> {
  return poser(ctx, mouvementId, parLeTicket(achatId, par, malgreEcart));
}

/**
 * La catégorie choisie sur la ligne vaut avant celle de son ticket ; celle que
 * « Toujours » y a posée, non : le nom du ticket se lit mieux qu'un libellé de
 * banque, et le patron a pu le ranger lui-même.
 */
const deLaLigneOuDuTicket = (achatId: string, deLaLigne: AnyPgColumn, duTicket: AnyPgColumn) => sql`(
  select case when ${mouvementsBancaires.categorieComptable} is null or (${mouvementsBancaires.categorieRetenue} and ${achatsTva.categorieComptable} is not null) then ${duTicket} else ${deLaLigne} end
  from ${achatsTva} where ${achatsTva.id} = ${achatId})`;

const parLeTicket = (achatId: string, par: "atlas" | "patron", malgreEcart: boolean): JustificationAPoser => ({
  valeurs: {
    ...VIDE,
    justification: "ticket",
    achatId,
    reliePar: par,
    justifieLe: new Date(),
    categorieComptable: deLaLigneOuDuTicket(achatId, mouvementsBancaires.categorieComptable, achatsTva.categorieComptable),
    categorieRetenue: deLaLigneOuDuTicket(achatId, mouvementsBancaires.categorieRetenue, achatsTva.categorieRetenue),
  },
  seulementSiLibre: par === "atlas",
  controle: async (ligne, tx) => {
    if (ligne.sens !== "sortie") return { ok: false, raison: "Un ticket justifie une sortie, pas un virement reçu." };
    const [t] = await tx.select({ totalTtc: achatsTva.totalTtc, moyen: achatsTva.moyenPaiement }).from(achatsTva).where(and(eq(achatsTva.id, achatId), isNull(achatsTva.deletedAt))).limit(1);
    if (!t) return { ok: false, raison: "Cette pièce n'existe pas." };
    // Le dossier l'a déjà payé de la caisse : une ligne de banque le paierait deux fois.
    if (t.moyen === "especes") return { ok: false, raison: "Ce ticket est payé en espèces : aucune ligne de banque ne le paie." };
    return refusDEcart(ligne, t.totalTtc, malgreEcart);
  },
});

/**
 * Les totaux d'une facture que sa ligne de banque paie déjà, tapés ensuite :
 * `poserLesTotaux` les écrit et rend l'achat qu'ils font naître, ou rien.
 * **La ligne paie alors cet achat** : restée sur la facture, elle écrirait une
 * seconde fois la dépense et sa TVA (trouvé le 23 décembre 2026).
 */
export async function completerLaFactureRecue(tx: DbOrTx, ctx: Ctx, factureRecueId: string, poserLesTotaux: () => Promise<{ id: string } | null>): Promise<{ ok: true } | Refus> {
  const [ligne] = await tx
    .select()
    .from(mouvementsBancaires)
    .where(and(eq(mouvementsBancaires.factureRecueId, factureRecueId), eq(mouvementsBancaires.justification, "facture")))
    .for("update");
  if (ligne && (await estFigee(tx, ligne))) return { ok: false, raison: LIGNE_ARRETEE };
  return lePatronRectifie(tx, ctx, { mouvements: ligne ? [ligne.id] : [], achats: [] }, async () => {
    const achat = await poserLesTotaux();
    // L'écart entre la ligne et sa pièce, il l'a déjà accepté en la joignant.
    return achat && ligne ? poserDans(tx, ctx, ligne.id, parLeTicket(achat.id, "patron", true)) : { ok: true as const };
  });
}

/** Ce que dit la ligne de banque d'un ticket qu'on s'apprête à ranger pour elle : `null` s'il tombe juste. */
export async function ecartAvecLaLigne(ctx: Ctx, mouvementId: string, totalDuTicket: string | null): Promise<Refus | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx.select().from(mouvementsBancaires).where(eq(mouvementsBancaires.id, mouvementId)).limit(1);
    if (!ligne) return { ok: false as const, raison: "Cette ligne n'existe plus." };
    return refusDEcart(ligne, totalDuTicket, false);
  });
}

/**
 * Une facture de fournisseur pour une ligne de banque. **Entrée aux achats
 * (migration 0248), c'est son achat que la ligne paie** (`relierTicket`) : la
 * ligne écrite en charge à son jour recompterait la dépense que l'achat a déjà
 * écrite à sa date.
 */
export async function joindreFactureRecue(ctx: Ctx, mouvementId: string, factureRecueId: string, malgreEcart = false): Promise<Fait> {
  const [achat] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ id: achatsTva.id })
      .from(achatsTva)
      .where(and(eq(achatsTva.factureRecueId, factureRecueId), isNull(achatsTva.deletedAt)))
      .limit(1)
  );
  if (achat) return relierTicket(ctx, mouvementId, achat.id, "patron", malgreEcart);
  return poser(ctx, mouvementId, {
    valeurs: { ...VIDE, justification: "facture", factureRecueId, reliePar: "patron", justifieLe: new Date() },
    controle: async (ligne, tx) => {
      if (ligne.sens !== "sortie") return { ok: false, raison: "Une facture de fournisseur justifie une sortie, pas un virement reçu." };
      const [f] = await tx.select({ totalTtc: devisRecus.totalTtc }).from(devisRecus).where(and(eq(devisRecus.id, factureRecueId), isNull(devisRecus.deletedAt))).limit(1);
      if (!f) return { ok: false, raison: "Cette pièce n'existe pas." };
      return refusDEcart(ligne, f.totalTtc, malgreEcart);
    },
  });
}

/**
 * Une facture photographiée ou en PDF pour une ligne de banque : faite hors
 * d'Atlas pour un virement reçu, ou facture d'un fournisseur pour un virement
 * envoyé (sa remarque du 27 octobre 2026 : la carte d'un virement envoyé ne
 * proposait que les factures déjà rangées). Son fichier est déjà rangé
 * (`deposerFactureHorsAtlasAction`), son total lu dessus ou tapé par lui.
 * Un total illisible ne se compare pas, et ne se devine pas : il reste vide.
 */
export function joindreFactureHorsAtlas(
  ctx: Ctx,
  mouvementId: string,
  piece: { cle: string; nature: "photo" | "pdf"; total: string | null },
  malgreEcart = false
): Promise<Fait> {
  return poser(ctx, mouvementId, {
    valeurs: { ...VIDE, justification: "facture_hors_atlas", pieceCle: piece.cle, pieceNature: piece.nature, pieceTotal: piece.total, reliePar: "patron", justifieLe: new Date() },
    controle: async (ligne, tx) => {
      const refus = ligne.sens === "entree" ? await refusDuOui(tx, ligne.cle) : null;
      if (refus) return { ok: false, raison: refus };
      return refusDEcart(ligne, piece.total, malgreEcart);
    },
  });
}

/** « Ticket perdu » : la ligne est validée avec la mention ; sa TVA ne se déduit pas. */
export function marquerTicketPerdu(ctx: Ctx, mouvementId: string): Promise<Fait> {
  return poser(ctx, mouvementId, {
    valeurs: { ...VIDE, justification: "ticket_perdu", reliePar: "patron", justifieLe: new Date() },
    controle: async (ligne) => (ligne.sens !== "sortie" ? { ok: false, raison: "Un virement reçu n'a pas de ticket." } : null),
  });
}

/**
 * Ce qu'est un virement qui n'appelle pas de facture. **La réponse doit être
 * celle de son sens** : un salaire ne s'écrit pas sur ce qui entre.
 *
 * Sur un virement REÇU, la question de l'accueil se ferme dans la même
 * transaction : l'accueil demanderait sinon « paie-t-il la facture F-012 ? »
 * d'un argent qu'il vient de dire être un remboursement.
 */
export function poserMotif(ctx: Ctx, mouvementId: string, motif: Motif): Promise<Fait> {
  return poser(ctx, mouvementId, {
    valeurs: { ...VIDE, justification: "motif", motif, reliePar: "patron", justifieLe: new Date() },
    controle: async (ligne, tx) => {
      if (!estMotif(motif, ligne.sens)) return { ok: false, raison: "Dites ce qu'est ce virement." };
      if (ligne.sens === "entree") {
        const refus = await refusDuOui(tx, ligne.cle);
        if (refus) return { ok: false, raison: refus };
        await tx
          .update(virementsRecus)
          .set({ etat: "ecarte", reponduAt: new Date() })
          .where(and(eq(virementsRecus.cle, ligne.cle), eq(virementsRecus.etat, "nouveau")));
      }
      return null;
    },
  });
}

/** Le refus d'un virement que le « oui » de l'accueil a déjà rangé, ou rien. */
async function refusDuOui(tx: DbOrTx, cle: string): Promise<string | null> {
  const [v] = await tx
    .select({ factureId: virementsRecus.factureId, paiementId: virementsRecus.paiementId })
    .from(virementsRecus)
    .where(and(eq(virementsRecus.cle, cle), eq(virementsRecus.etat, "confirme")))
    .limit(1);
  return v ? refusDuVirementRange(tx, v) : null;
}

/**
 * LA CATÉGORIE DU COMPTABLE qu'il choisit pour une ligne (sa demande du
 * 24 novembre 2026). `null` la rend à celle que sa pièce dit. Une catégorie
 * d'entrée ne va pas sur une sortie, ni l'inverse : le refus se dit.
 *
 * Elle ne touche pas à la justification : la pièce reste la pièce, la
 * catégorie dit seulement où le comptable la range.
 */
export async function poserCategorie(ctx: Ctx, mouvementId: string, cle: CleCompta | null): Promise<Fait> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => rangerLaLigne(tx, lePatron(ctx), mouvementId, cle));
}

/** Le même geste, pour le patron comme pour sa comptable. `retenue` : comme `rangerLAchat`. */
export function rangerLaLigne(tx: DbOrTx, auteur: AuteurDeLaCorrection, mouvementId: string, cle: CleCompta | null, retenue = false): Promise<Fait> {
  return surUneLigne(tx, auteur, mouvementId, [], async (ligne): Promise<Fait> => {
    if (!ligne) return { ok: false, raison: "Cette ligne n'existe pas." };
    const refus = await refusDeLaLigneArretee(tx, auteur, ligne);
    if (refus) return refus;
    if (cle !== null && !categoriesDuSens(ligne.sens).includes(cle)) {
      return { ok: false, raison: ligne.sens === "sortie" ? "Cette catégorie va à l'argent qui entre." : "Cette catégorie va à l'argent qui sort." };
    }
    await retoucherLaLigne(tx, ligne, { categorieComptable: cle, categorieRetenue: retenue });
    return { ok: true };
  });
}

/**
 * LA TVA QUE SA COMPTABLE LIT SUR LA PIÈCE d'une ligne dont aucun achat ne
 * porte les chiffres : une facture jointe dont Cause n'a pas lu les totaux.
 * Ticket ou facture entrés aux achats, c'est l'achat qui la porte
 * (`reprendreLAchat`). `null` : la pièce parle seule, comme avant.
 */
export function poserLaTvaLue(tx: DbOrTx, auteur: AuteurDeLaCorrection, mouvementId: string, tva: string | null): Promise<Fait> {
  return surUneLigne(tx, auteur, mouvementId, [], async (ligne): Promise<Fait> => {
    if (!ligne || ligne.sens !== "sortie" || (ligne.justification !== "facture" && ligne.justification !== "facture_hors_atlas")) {
      return { ok: false, raison: "Cette ligne n'a pas de facture où lire une TVA." };
    }
    const refus = await refusDeLaLigneArretee(tx, auteur, ligne);
    if (refus) return refus;
    if (tva !== null && Number(tva) >= Number(ligne.montant)) return { ok: false, raison: TVA_SOUS_LE_TOTAL };
    await retoucherLaLigne(tx, ligne, { tvaLue: tva });
    return { ok: true };
  });
}

/**
 * « Remettre comme avant » : la ligne reprend le classement et la TVA d'avant
 * la correction de sa comptable. Le patron le peut dans un dossier arrêté : il
 * ne fait que rendre ce qu'il y avait écrit.
 */
export function remettreLaLigne(tx: DbOrTx, auteur: AuteurDeLaCorrection, mouvementId: string, avant: Pick<LigneEnBase, "categorieComptable" | "tvaLue">): Promise<Fait> {
  return surUneLigne(tx, auteur, mouvementId, [], async (ligne): Promise<Fait> => {
    if (!ligne) return { ok: false, raison: "Cette ligne n'existe pas." };
    await retoucherLaLigne(tx, ligne, avant);
    return { ok: true };
  });
}

/**
 * Une ligne dont le classement ou la TVA change sans que sa pièce bouge. Dans
 * un dossier arrêté, elle revient à sa comptable « corrigée »
 * (`etatDeVerification`), comme un ticket (`retoucher`) ; dans celui en cours,
 * rien ne s'ajoute à ce qu'elle a déjà vu passer (`enCoursDepuis`).
 */
async function retoucherLaLigne(tx: DbOrTx, ligne: LigneEnBase, valeurs: Pick<PgUpdateSetSource<typeof mouvementsBancaires>, "categorieComptable" | "categorieRetenue" | "tvaLue">): Promise<void> {
  const rangee = (await dossierQuiRange(tx, ligne.jour, ligne.createdAt)) !== null;
  await tx
    .update(mouvementsBancaires)
    .set({ ...valeurs, ...(rangee ? { justifieLe: new Date() } : {}) })
    .where(eq(mouvementsBancaires.id, ligne.id));
}

/** Défaire : la ligne revient « à justifier », le ticket redevient libre. */
export function delier(ctx: Ctx, mouvementId: string): Promise<Fait> {
  return poser(ctx, mouvementId, { valeurs: { ...VIDE, justification: null, reliePar: null, justifieLe: null } });
}

/** La ligne d'un virement reçu, pour la confirmer d'une facture d'Atlas (`confirmerLaLigneRecue`). */
export async function ligneRecue(ctx: Ctx, mouvementId: string): Promise<{ montant: string; refus: string | null } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [l] = await tx.select().from(mouvementsBancaires).where(and(eq(mouvementsBancaires.id, mouvementId), eq(mouvementsBancaires.sens, "entree"))).limit(1);
    if (!l) return null;
    return { montant: l.montant, refus: l.justification !== null ? DEJA_JUSTIFIEE : await refusDuOui(tx, l.cle) };
  });
}

const DEJA_JUSTIFIEE = "Cette ligne est déjà justifiée.";

/** La ligne, quel que soit son sens, avant d'y ranger une facture photographiée ou en PDF. */
export async function ligneDeposable(ctx: Ctx, mouvementId: string): Promise<{ montant: string; refus: string | null } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [l] = await tx.select().from(mouvementsBancaires).where(eq(mouvementsBancaires.id, mouvementId)).limit(1);
    if (!l) return null;
    return { montant: l.montant, refus: l.justification !== null ? DEJA_JUSTIFIEE : l.sens === "entree" ? await refusDuOui(tx, l.cle) : null };
  });
}

export type BilanCheckUp = {
  /** Les lignes passées en revue : celles qui attendaient leur pièce. */
  vues: number;
  relies: string[];
  choix: Map<string, string[]>;
  aucun: string[];
};

/**
 * Le Check up : chaque sortie du dossier qui attend sa pièce, contre les
 * tickets libres achetés depuis cinq jours avant elle (`debutDesTickets`). Ce
 * qui est relié seul l'est par Cause, et se défait d'un appui.
 *
 * Et chaque entrée qu'aucune facture n'explique encore, contre les règlements
 * notés qu'aucune ligne n'apporte (`remisesDesReglements`) : la remise d'un
 * chèque noté se relie à lui, sans noter un second paiement.
 */
export async function appliquerCheckUp(ctx: Ctx, fenetre: FenetreDuDossier): Promise<BilanCheckUp> {
  const duDossier = await lignesDuDossier(ctx, fenetre);
  const lignes = duDossier.filter((l) => l.sens === "sortie" && l.justification === null);
  const tickets = await ticketsLibres(ctx, debutDesTickets(fenetre.du, lignes), fenetre.au);
  const verdicts: Map<string, Verdict> = checkUp(
    lignes.map((l) => ({ id: l.id, jour: l.jour, montant: l.montant })),
    tickets.map(pourLeCheckUp)
  );
  const bilan: BilanCheckUp = { vues: lignes.length, relies: [], choix: new Map(), aucun: [] };
  for (const [id, v] of verdicts) {
    if (v.genre === "relie") {
      const r = await relierTicket(ctx, id, v.ticketId, "atlas");
      if (r.ok) bilan.relies.push(id);
      else bilan.aucun.push(id);
    } else if (v.genre === "choix") bilan.choix.set(id, v.ticketIds);
    else bilan.aucun.push(id);
  }

  const entrees = duDossier.filter((l) => l.sens === "entree" && ligneAJustifier(l));
  if (entrees.length === 0) return bilan;
  bilan.vues += entrees.length;
  const [aRemettre, enAttente] = await Promise.all([reglementsARemettre(ctx), facturesEnAttente(ctx)]);
  const remises = remisesDesReglements(
    entrees.map((l) => ({ id: l.id, jour: l.jour, montant: l.montant })),
    aRemettre,
    enAttente.map((f) => f.reste)
  );
  for (const l of entrees) {
    const paiementId = remises.get(l.id);
    if (paiementId && (await relierLaRemise(ctx, l.id, paiementId)).ok) bilan.relies.push(l.id);
    else bilan.aucun.push(l.id);
  }
  return bilan;
}

/**
 * Le fichier qui justifie une ligne de l'entreprise (`pieceDeLaLigne`), sinon
 * le PDF de la vente qu'elle paie (`venteDeLaLigne`), ou rien.
 */
export async function pieceDuPatron(ctx: Ctx, id: string): Promise<{ cle: string; nature: "photo" | "pdf" } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [l] = await tx.select({ jour: mouvementsBancaires.jour }).from(mouvementsBancaires).where(eq(mouvementsBancaires.id, id)).limit(1);
    if (l) {
      const ligne = (await lireLesLignes(tx, l.jour, l.jour)).find((x) => x.id === id);
      if (!ligne) return null;
      const piece = pieceDeLaLigne(ligne);
      const payee = venteDeLaLigne(ligne);
      const vente = payee ? venteDemandee(payee) : null;
      if (piece || !vente) return piece;
      const [f] = await clesDesVentes(tx, [vente]);
      return f?.cle ? { cle: f.cle, nature: "pdf" } : null;
    }
    // **Un ticket entré seul s'ouvre par lui-même** (sa règle du 20 décembre
    // 2026) : sans ligne de banque, son relevé le montre sous son identifiant.
    const [t] = await tx.select({ photoCle: achatsTva.photoCle }).from(achatsTva).where(and(eq(achatsTva.id, id), isNull(achatsTva.deletedAt))).limit(1);
    return t ? fichierDuTicket(t) : null;
  });
}

/** Une facture faite hors d'Atlas déjà jointe à une ligne : elle ne s'abandonne pas. */
export async function pieceDejaJointe(ctx: Ctx, cle: string): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [l] = await tx.select({ id: mouvementsBancaires.id }).from(mouvementsBancaires).where(eq(mouvementsBancaires.pieceCle, cle)).limit(1);
    return Boolean(l);
  });
}
