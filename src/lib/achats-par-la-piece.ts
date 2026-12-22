import { LIBELLES_MOYEN, type MoyenPropose } from "./acomptes-facture";
import { jourNumerique } from "./jour";
import { arretQuiRange, avantLeDossier, dansLeDossier, type Arret, type FenetreDuDossier } from "./pour-mon-comptable";

/**
 * UN ACHAT ENTRE AU DOSSIER PAR SA PIÈCE, ET LA BANQUE NE FAIT QUE LE PAYER —
 * sa règle du 20 décembre 2026 : *« Même si j'ai pas de banque reliée, le
 * dossier comptable doit pouvoir se remplir manuellement »*, et son choix B du
 * 21 décembre (« Payé par » sur chaque ticket). Le pendant, côté achats, de
 * §705 pour les ventes (`docs/dossier-sans-banque.md`).
 *
 * Un ticket s'écrit UNE fois, au journal des achats, à sa date, dans le
 * dossier qui le reçoit ; son paiement s'écrit une fois aussi, par le premier
 * qui le dit : sa ligne de banque si elle est déjà là, sinon « Payé par ».
 * Ces fonctions sont les seules à le décider : la lecture du dossier (son
 * arrêt, ce que sa comptable vérifie, son relevé), la caisse et les numéros de
 * pièce d'avant, et le refus d'effacer un ticket rangé les lisent
 * (`grep -rln 'achats-par-la-piece"' src | grep -v achats-par-la-piece.ts` :
 * 5 fichiers), et deux lectures
 * finiraient par écrire un achat deux fois, ou jamais.
 *
 * **Les dossiers rangés avant la règle** (`parLaPiece` faux) n'ont écrit un
 * ticket que par sa ligne de banque. Un ticket qu'ils n'ont pas écrit entre au
 * premier dossier rangé sous la règle, à sa date : rien ne se perd au passage,
 * et celui que sa ligne y a porté n'est jamais écrit une seconde fois.
 */

/** Un dossier arrêté, et la règle sous laquelle il l'a été (migration 0245). */
export type ArretDesAchats = Arret & { parLaPiece: boolean };

export type TicketAPlacer = {
  dateAchat: string;
  saisiLe: Date;
  /** Un ticket d'avant 0129 peut n'avoir aucun total : il ne s'écrit pas seul, sa ligne le porte. */
  aUnTotal: boolean;
  moyen: MoyenPropose | null;
  /** La ligne de banque qu'il justifie, s'il en a une. */
  ligne: { jour: string; saisiLe: Date } | null;
};

/** Le compte où sort l'argent d'un achat payé : la caisse pour les espèces, la banque pour le reste. */
export type CompteDuPaiement = "banque" | "caisse";

/**
 * Le compte d'un achat d'après « Payé par ». Un chèque émis ou une carte
 * sortent de la banque au jour de l'achat (le rapprochement avec le relevé
 * est le travail du comptable) ; les espèces, de la caisse. Rien de dit,
 * rien d'écrit : la dette au fournisseur reste ouverte.
 */
export function compteDuPaiement(moyen: MoyenPropose | null): CompteDuPaiement | null {
  if (moyen === null) return null;
  return moyen === "especes" ? "caisse" : "banque";
}

/**
 * Ce dossier est-il le premier rangé sous la règle ? Le dossier en cours l'est
 * tant qu'aucun arrêt ne l'a été ; un dossier arrêté l'est s'il est le plus
 * ancien de ceux-là.
 */
function premierParLaPiece(f: FenetreDuDossier, arrets: readonly ArretDesAchats[]): boolean {
  const premier = arrets.filter((a) => a.parLaPiece).sort((a, b) => a.du.localeCompare(b.du))[0];
  return premier ? premier.du === f.du : true;
}

/** Le ticket s'écrit-il par sa pièce quelque part ? Sinon, c'est sa ligne qui le porte, comme avant la règle. */
function sEcritParSaPiece(t: TicketAPlacer, f: FenetreDuDossier, arrets: readonly ArretDesAchats[]): boolean {
  // D'avant le tout premier dossier, il n'appartient à aucun : comme une ligne.
  if (!t.aUnTotal || t.dateAchat < (f.debut ?? f.du)) return false;
  // Sa ligne, rangée sous la règle d'avant, l'a déjà écrit avec elle.
  const rangeeAvecSaLigne = t.ligne ? arretQuiRange(arrets, t.ligne.jour, t.ligne.saisiLe) : null;
  return !(rangeeAvecSaLigne && !rangeeAvecSaLigne.parLaPiece);
}

/**
 * Le ticket s'écrit-il dans CE dossier ? Celui de sa date (`dansLeDossier`),
 * ou, s'il tombe dans un dossier rangé avant la règle qui ne l'a pas écrit, le
 * premier rangé sous elle.
 */
export function ticketDuDossier(t: TicketAPlacer, f: FenetreDuDossier, arrets: readonly ArretDesAchats[]): boolean {
  if (!sEcritParSaPiece(t, f, arrets)) return false;
  if (dansLeDossier(f, t.dateAchat, t.saisiLe)) return true;
  const a = arretQuiRange(arrets, t.dateAchat, t.saisiLe);
  return a !== null && !a.parLaPiece && premierParLaPiece(f, arrets);
}

/**
 * Comment un ticket du dossier s'y écrit.
 *
 * - `avecSaLigne` : sa ligne de banque est du même dossier ; l'achat se date
 *   du ticket et se paie au jour de la ligne, comme une facture reçue.
 * - sinon, seul : l'achat à sa date, et son paiement d'après « Payé par »
 *   (`paiement`), sauf si sa ligne, d'un dossier d'avant, l'a déjà payé.
 */
export type EcritureDuTicket = { avecSaLigne: true } | { avecSaLigne: false; paiement: CompteDuPaiement | null };

export function ecritureDuTicket(t: TicketAPlacer, f: FenetreDuDossier): EcritureDuTicket {
  if (t.ligne && dansLeDossier(f, t.ligne.jour, t.ligne.saisiLe)) return { avecSaLigne: true };
  if (t.ligne && avantLeDossier(f, t.ligne.jour, t.ligne.saisiLe)) return { avecSaLigne: false, paiement: null };
  return { avecSaLigne: false, paiement: compteDuPaiement(t.moyen) };
}

/**
 * Ce qu'écrit une ligne de banque de ce dossier qui paie un ticket.
 *
 * - `charge` : le ticket ne s'écrit pas par sa pièce (sans total, ou d'avant
 *   le premier dossier) ; la ligne porte l'achat, comme avant la règle.
 * - `avec-sa-piece` : le ticket est de ce dossier (`ecritureDuTicket`).
 * - `paiement` : le ticket est écrit dans un autre dossier, et rien ne l'a
 *   encore payé ; la ligne solde le fournisseur.
 * - `deja-paye` : le ticket, rangé avant elle, a déjà écrit son paiement
 *   d'après « Payé par » ; la ligne n'écrit rien, le comptable la rapproche.
 */
export type EcritureDeLaLigne = "charge" | "avec-sa-piece" | "paiement" | "deja-paye";

export function ecritureDeLaLigne(t: TicketAPlacer, f: FenetreDuDossier, arrets: readonly ArretDesAchats[]): EcritureDeLaLigne {
  if (!sEcritParSaPiece(t, f, arrets)) return "charge";
  if (ticketDuDossier(t, f, arrets)) return "avec-sa-piece";
  // Aucun dossier arrêté ne le tient : il viendra après, et la ligne paie.
  if (arretQuiRange(arrets, t.dateAchat, t.saisiLe) === null) return "paiement";
  // Rangé avant elle, il a écrit « Payé par » : sa ligne n'était pas encore
  // là, elle est de ce dossier-ci.
  return compteDuPaiement(t.moyen) === "banque" ? "deja-paye" : "paiement";
}

/**
 * Le dossier rangé qui a écrit l'achat de ce ticket, et l'entrée que son
 * comptable y vérifie : le ticket, entré seul, ou sa ligne de banque, qui l'a
 * porté (`charge`, `avec-sa-piece`). `null` : aucun dossier rangé ne l'a
 * encore écrit. Une ligne rangée qui n'a fait que le payer ne l'a pas écrit.
 */
export type AchatEcrit<A, L> = { arret: A; vise: "ticket" } | { arret: A; vise: "ligne"; ligne: L };

export function ouLAchatEstEcrit<A extends ArretDesAchats, T extends TicketAPlacer>(
  t: T,
  arrets: readonly A[],
  fenetreDe: (a: A) => FenetreDuDossier
): AchatEcrit<A, NonNullable<T["ligne"]>> | null {
  const parSaLigne = t.ligne ? arretQuiRange(arrets, t.ligne.jour, t.ligne.saisiLe) : null;
  if (t.ligne && parSaLigne) {
    const e = ecritureDeLaLigne(t, fenetreDe(parSaLigne), arrets);
    if (e === "charge" || e === "avec-sa-piece") return { arret: parSaLigne, vise: "ligne", ligne: t.ligne };
  }
  const seul = arrets.find((a) => a.parLaPiece && ticketDuDossier(t, fenetreDe(a), arrets));
  return seul ? { arret: seul, vise: "ticket" } : null;
}

/**
 * Le ticket est-il déjà dans un dossier rangé, qui l'a écrit ou dont une
 * ligne l'a payé ? Il ne s'efface plus alors (le 15 décembre 2026, une ligne
 * d'un dossier arrêté ne se retouche plus) : le FEC du comptable le porte.
 * Même rejeté : effacé, il quitterait le dossier que son comptable vérifie.
 */
export function ticketRange<A extends ArretDesAchats>(t: TicketAPlacer, arrets: readonly A[], fenetreDe: (a: A) => FenetreDuDossier): boolean {
  if (t.ligne && arretQuiRange(arrets, t.ligne.jour, t.ligne.saisiLe) !== null) return true;
  return ouLAchatEstEcrit(t, arrets, fenetreDe) !== null;
}

/**
 * Un achat TENU ne se retire pas : un dossier rangé le porte, ou une ligne de
 * banque le paie (retiré, il laisserait la ligne sans sa pièce).
 */
export function achatTenu<A extends ArretDesAchats>(t: TicketAPlacer, arrets: readonly A[], fenetreDe: (a: A) => FenetreDuDossier): boolean {
  return t.ligne !== null || ticketRange(t, arrets, fenetreDe);
}

/**
 * « Payé par » se demande-t-il encore sous un ticket déjà saisi ? Son choix A
 * du 21 décembre 2026 (planche `appli/soignee/sans-banque-suite.html`) : sous
 * le ticket qui ne le dit pas, tant qu'aucune ligne de banque ne le paie (elle
 * le dit pour lui, comme sur la feuille prise depuis une ligne) et qu'aucun
 * dossier arrêté ne l'a écrit tel quel (`fige`, sauf rejeté par son
 * comptable). Le serveur refuse par la même règle ce que l'écran ne montre pas.
 */
export function payeParADemander(t: TicketAPlacer, fige: boolean): boolean {
  return t.moyen === null && t.ligne === null && !fige;
}

/**
 * Un ticket sans son paiement n'entre pas au dossier (sa règle du 22 décembre
 * 2026 : *« il ne faut pas pouvoir le valider et qu'il s'ajoute au document
 * comptable »*). Celui qu'un dossier arrêté a écrit avant la règle y est déjà :
 * il ne le demande plus ici, même rejeté, car ce dossier relu doit rester son
 * PDF ; sa carte de « Mes dossiers » le corrige.
 */
export function paiementADire<A extends ArretDesAchats>(t: TicketAPlacer, arrets: readonly A[], fenetreDe: (a: A) => FenetreDuDossier): boolean {
  return payeParADemander(t, ouLAchatEstEcrit(t, arrets, fenetreDe) !== null);
}

/**
 * Ce que le comptable lit à la place d'un libellé de banque, pour un achat
 * entré par sa seule pièce : comment il a été payé, ou que rien ne le dit.
 */
export function paiementEnMots(t: TicketAPlacer, f: FenetreDuDossier): string {
  if (t.ligne && avantLeDossier(f, t.ligne.jour, t.ligne.saisiLe)) return `Payé à la banque le ${jourNumerique(t.ligne.jour)}`;
  if (t.moyen === null) return "Paiement non dit";
  return t.moyen === "especes" ? "Payé en espèces" : `Payé par ${LIBELLES_MOYEN[t.moyen]}`;
}
