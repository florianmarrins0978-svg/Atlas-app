import { enMinuscule } from "./capitale";
import { motDuTicket, type NatureAchat } from "./achat-tva";
import { enCentimes } from "./rapprochement-bancaire";
import { centimesEnEuros, enEuros } from "./euros";
import { jourDeLettre, jourEtMois, jourIso, joursEntre, moisEnTitre } from "./jour";
import { rangDuTrimestre } from "./periode";
import { COURRIEL_DE_CAUSE } from "./contact-cause";
import { finDeLExercice } from "./exercice";
import { nombreAccorde } from "./accord";
import { estUnIdentifiant } from "./identifiant";

/**
 * POUR MON COMPTABLE — les règles pures du dossier : quelle pièce justifie
 * quelle ligne du relevé, de quelle couleur elle est, et ce qu'il manque.
 *
 * Sa demande du 23 octobre 2026, ses choix du 23 et du 24 sur
 * `appli/pour-mon-comptable.html` (`TODO.md`, « Pour mon comptable »).
 * Aucune base ici : les dépôts lisent, ces fonctions décident, les écrans
 * montrent (`CLAUDE.md` §3).
 */

// ─── Ce qui justifie une ligne ───────────────────────────────────────────────

/**
 * Comment une ligne du relevé est justifiée.
 *
 *   · `ticket` : un ticket photographié lui est relié ;
 *   · `facture` : une facture de fournisseur lui est reliée ;
 *   · `ticket_perdu` : le patron a validé la ligne sans pièce. Sa TVA ne se
 *     déduit pas, et l'écran l'a dit avant qu'il valide ;
 *   · `motif` : un virement qui n'appelle pas de facture (un salaire, un
 *     loyer, des cotisations, un remboursement reçu…), dont il a dit la nature ;
 *   · `facture_hors_atlas` : un virement reçu qui paie une facture faite hors
 *     d'Atlas, ou un virement envoyé que justifie la facture d'un fournisseur,
 *     photographiée ou jointe en PDF (migration 0150).
 *
 * Une entrée se justifie aussi par la facture d'Atlas qu'il a confirmée
 * (`virements_recus`), sur l'accueil ou dans sa carte du dossier : celle-là
 * ne s'écrit pas ici, elle se lit dans le virement confirmé.
 */
export type Justification = "ticket" | "facture" | "ticket_perdu" | "motif" | "facture_hors_atlas";

export type Sens = "entree" | "sortie";

/** Les natures d'un virement ENVOYÉ qui n'appelle pas de facture — ses mots, sur la planche. */
export const MOTIFS_VIREMENT = ["fournisseur", "salaire", "loyer", "impots", "pret", "perso"] as const;
export type MotifVirement = (typeof MOTIFS_VIREMENT)[number];

/**
 * Les natures d'un virement REÇU qu'aucune facture d'Atlas n'explique. Ses
 * choix du 25 octobre 2026 sur `appli/soignee/termines-comptable.html` : sans
 * elles, l'accueil ne posait aucune question (`questionsDesVirements` ne garde
 * que les virements qu'une facture explique) et le dossier ne s'arrêtait plus.
 *
 * `especes` : les espèces de ses clients déposées à la banque. Elles quittent
 * la caisse du dossier (sa planche « Le FEC, deux cas », validée le
 * 29 novembre 2026, migration 0201).
 */
export const MOTIFS_RECUS = ["remboursement", "perso", "pret", "aide", "entre_comptes", "especes"] as const;
export type MotifRecu = (typeof MOTIFS_RECUS)[number];

export type Motif = MotifVirement | MotifRecu;

const LIBELLE_ENVOYE: Record<MotifVirement, string> = {
  fournisseur: "Un fournisseur",
  salaire: "Un salaire",
  loyer: "Un loyer",
  impots: "Impôts, cotisations",
  pret: "Un prêt",
  perso: "Pour moi",
};

const LIBELLE_RECU: Record<MotifRecu, string> = {
  remboursement: "Un remboursement",
  perso: "Mon argent perso",
  pret: "Un prêt",
  aide: "Une aide, une subvention",
  entre_comptes: "Entre mes comptes",
  especes: "Espèces déposées",
};

/** Les réponses qu'une ligne propose, selon qu'elle entre ou qu'elle sort. */
export function motifsDuSens(sens: Sens): readonly Motif[] {
  return sens === "entree" ? MOTIFS_RECUS : MOTIFS_VIREMENT;
}

/**
 * Le mot d'une réponse. `perso` se dit « Pour moi » sur ce qui sort et « Mon
 * argent perso » sur ce qui entre : la même valeur en base, deux gestes.
 */
export function libelleMotif(m: Motif, sens: Sens): string {
  if (sens === "entree") return (LIBELLE_RECU as Record<string, string>)[m] ?? m;
  return (LIBELLE_ENVOYE as Record<string, string>)[m] ?? m;
}

/** Ce que le mot de la pièce d'une ligne lit : la justification qui tient, et ce qui la porte. */
export type PieceDeLaLigne = {
  sens: Sens;
  justification: Justification | null;
  motif: Motif | null;
  ticket: { fournisseur: string; facture: boolean } | null;
  factureRecue: { societe: string } | null;
  pieceJointe: object | null;
  factureEmise: { numero: string } | null;
  acompteRecu: AcompteNomme | null;
};

/**
 * Un acompte reçu avant sa facture : son devis, et sa facture d'acompte quand
 * le patron l'a faite. `piece` : le numéro sous lequel il se déclare, son
 * devis, ou sans devis (`devis` nul) sa facture d'acompte (`pieceDeLAcompte`).
 */
export type AcompteNomme = { devis: string | null; piece: string; facture: string | null };

/**
 * Le mot de la pièce d'une ligne : « Ticket », « Facture F-2026-041 », le
 * motif, « Aucune pièce ». **La justification d'abord**, la facture de Cause
 * confirmée seulement quand rien d'autre ne justifie la ligne : l'ordre où
 * la lecture des lignes (`completer`) compare les montants. Une seule règle pour le lien privé du
 * comptable et le dossier en cours de son accès : la même ligne ne porte pas
 * deux noms selon la porte par où elle la lit.
 */
export function motDeLaPiece(l: PieceDeLaLigne): string {
  if (l.justification === "ticket" && l.ticket) return motDuTicket(l.ticket);
  if (l.justification === "facture" && l.factureRecue) return "Facture";
  if (l.justification === "facture_hors_atlas" && l.pieceJointe) return l.sens === "sortie" ? "Facture du fournisseur" : "Facture faite hors de Cause";
  if (l.justification === "ticket_perdu") return "Ticket perdu";
  if (l.justification === "motif" && l.motif) return libelleMotif(l.motif, l.sens);
  if (l.factureEmise) return `Facture ${l.factureEmise.numero}`;
  if (l.acompteRecu) return motDeLAcompte(l.acompteRecu);
  return "Aucune pièce";
}

/**
 * Ce qui justifie une ligne qui apporte un acompte avant sa facture : sa
 * facture d'acompte, « Facture d'acompte F2026-000001 », quand elle existe
 * (sa réponse du 23 décembre 2026), sinon son devis, « Acompte du devis n°
 * D-2026-018 ». La même ligne ne porte pas deux noms selon l'écran.
 */
export function motDeLAcompte(a: AcompteNomme): string {
  const facture = factureQuiLeNomme(a);
  return facture ? `Facture d'acompte ${facture}` : `Acompte du devis n° ${a.devis}`;
}

/**
 * La facture d'acompte qui nomme l'acompte, ou rien : celle que la ligne voit
 * (`factureQuiNommeLAcompte`) ; sans devis, sa pièce, née avec lui (0274).
 */
export function factureQuiLeNomme(a: AcompteNomme): string | null {
  if (a.facture) return a.facture;
  return a.devis === null ? a.piece : null;
}

/**
 * La facture d'acompte qui nomme la ligne de son acompte, ou rien. **Rangée
 * par un dossier arrêté, la ligne se relit comme elle a été rangée**
 * (`ARCHITECTURE.md` §761) : une facture d'acompte faite après l'arrêt ne la
 * renomme pas, son comptable a déjà le PDF qui dit le devis.
 */
export function factureQuiNommeLAcompte(facture: { numero: string; creeeLe: Date } | null, arreteLe: Date | null): string | null {
  if (!facture) return null;
  return arreteLe === null || facture.creeeLe.getTime() <= arreteLe.getTime() ? facture.numero : null;
}

/** Ce qui suit son nom au dossier : sa facture d'acompte est « émise par Cause », un acompte sans elle « reçu avant la facture ». */
export function origineDeLAcompte(a: AcompteNomme): string {
  return factureQuiLeNomme(a) ? "émise par Cause" : "reçu avant la facture";
}

/**
 * La vente qu'une ligne de banque paie, à ouvrir d'un appui :
 * `facture-<numéro>` ou `acompte-<numéro>` (la facture d'acompte), ou rien
 * (sa réponse du 23 décembre 2026 : « pareil pour les factures, que ça les
 * ouvre »). Le relevé du patron, le lien de sa comptable et son espace
 * ouvrent par cette seule règle.
 */
export function venteDeLaLigne(l: { justification: Justification | null; factureEmise: { numero: string } | null; acompteRecu: AcompteNomme | null }): string | null {
  // La justification d'abord, comme son mot (`motDeLaPiece`) : la vente ne
  // s'ouvre que si c'est elle qui justifie la ligne.
  if (l.justification !== null) return null;
  if (l.factureEmise) return `facture-${l.factureEmise.numero}`;
  const facture = l.acompteRecu && factureQuiLeNomme(l.acompteRecu);
  return facture ? `acompte-${facture}` : null;
}

/** Ce que le mot ne dit pas : le fournisseur d'un ticket ou d'une facture reçue. */
export function fournisseurDeLaPiece(l: PieceDeLaLigne): string {
  if (l.justification === "ticket" && l.ticket) return l.ticket.fournisseur;
  if (l.justification === "facture" && l.factureRecue) return l.factureRecue.societe;
  return "";
}

/** « Ticket Leroy Merlin » : le mot de la pièce, et son fournisseur quand elle en a un. */
export function titreDeLaPiece(l: PieceDeLaLigne): string {
  const fournisseur = fournisseurDeLaPiece(l);
  return fournisseur ? `${motDeLaPiece(l)} ${fournisseur}` : motDeLaPiece(l);
}

/**
 * Ce que le PDF et le FEC écrivent pour une entrée : le texte de sa banque, ou
 * à défaut à qui l'argent est allé ; pour un ticket entré seul, comment il a
 * été payé (« Paiement non dit »).
 */
export function texteDeLaLigne(l: { libelle: string; contrepartie: string | null }): string {
  return l.libelle || (l.contrepartie ?? "");
}

/**
 * Le titre d'une entrée du dossier, partout où elle se montre : le texte de sa
 * banque, ou, pour un ticket entré seul, sa pièce. Son texte ne dit que comment
 * il a été payé, et trois tickets non dits s'appelaient pareil chez sa comptable.
 */
export function titreDeLEntree(l: PieceDeLaLigne & { origine: "banque" | "ticket"; libelle: string; contrepartie: string | null }): string {
  return l.origine === "ticket" ? titreDeLaPiece(l) : texteDeLaLigne(l);
}

/**
 * Le nom d'une entrée chez son comptable, sous « Paiement » : pour un ticket
 * entré seul, sa pièce ET comment il a été payé (« Ticket Point P, payé par
 * carte »), son choix B du 22 décembre 2026
 * (`appli/soignee/sans-banque-quatre-choix.html`) ; une ligne de banque garde
 * son texte. Le relevé du patron garde `titreDeLEntree` : sa preuve y dit déjà
 * le paiement, et le redire ferait un mot en trop.
 */
export function nomChezLeComptable(l: PieceDeLaLigne & { origine: "banque" | "ticket"; libelle: string; contrepartie: string | null }): string {
  if (l.origine === "banque") return texteDeLaLigne(l);
  if (!l.libelle) return titreDeLaPiece(l);
  // « Payé » s'accorde avec la pièce qui le précède : une facture est payée.
  const paiement = motDeLaPiece(l).startsWith("Ticket") ? l.libelle : l.libelle.replace(/^(Payé|Pas encore payé)/, "$1e");
  return `${titreDeLaPiece(l)}, ${enMinuscule(paiement)}`;
}

/** Une réponse permise pour ce sens. Un salaire ne s'écrit pas sur ce qui entre. */
export function estMotif(v: unknown, sens: Sens): v is Motif {
  return typeof v === "string" && (motifsDuSens(sens) as readonly string[]).includes(v);
}

// ─── Le montant de la pièce contre celui de la ligne ─────────────────────────

/**
 * Ce qu'une pièce dit du montant de sa ligne. **Au centime**, comme le Check
 * up : 62,04 € ne justifie pas 62,40 €.
 *
 * `inconnu` quand l'un des deux ne se lit pas (un ticket dont la lecture n'a
 * pas rendu de total) : ne pas savoir n'est pas un écart, et ne se signale pas
 * comme tel.
 */
export type Ecart = { genre: "juste" } | { genre: "inconnu" } | { genre: "ecart"; ligne: number; piece: number };

export function ecartDeMontant(ligne: string, piece: string | null): Ecart {
  const l = enCentimes(ligne);
  const p = piece === null ? null : enCentimes(piece);
  if (l === null || p === null) return { genre: "inconnu" };
  return l === p ? { genre: "juste" } : { genre: "ecart", ligne: l, piece: p };
}


/**
 * L'écart en une phrase, sur la carte, avant qu'il joigne quand même. Sur ce
 * qui entre, une facture plus grande que le virement est presque toujours un
 * paiement en partie : la phrase le dit tel quel.
 */
export function ecartEnMots(e: { ligne: number; piece: number }, sens: Sens): string {
  const diff = Math.abs(e.piece - e.ligne);
  if (sens === "entree") {
    return e.piece > e.ligne ? `Ce virement en paie une partie, il restera ${centimesEnEuros(diff)}.` : `Le virement dépasse la facture de ${centimesEnEuros(diff)}.`;
  }
  return e.piece < e.ligne ? `Il manque une pièce de ${centimesEnEuros(diff)}.` : `La pièce dépasse la ligne de ${centimesEnEuros(diff)}.`;
}

/**
 * Ce qui suit le nom de la pièce, partout où elle s'écrit : le relevé, le
 * dossier et la page du comptable. Une pièce jointe malgré l'écart le porte
 * pour toujours, et c'est ce qui permet de la joindre quand même.
 */
export function suiteDeLaPiece(e: Ecart, sens: Sens): string {
  if (e.genre !== "ecart") return "";
  if (!ecartSignale(e, sens)) return ", payée en partie";
  return ` de ${centimesEnEuros(e.piece)}, pas le montant`;
}

/**
 * L'écart qui se signale comme tel. Une facture plus grande que le virement
 * reçu qui la paie est un paiement en partie : il se dit, sans alerte.
 */
export function ecartSignale(e: Ecart, sens: Sens): boolean {
  return e.genre === "ecart" && !(sens === "entree" && e.piece > e.ligne);
}

/** Les pièces du montant de la ligne d'abord : c'est presque toujours l'une d'elles. */
export function justesDAbord<T>(pieces: readonly T[], ligne: string, montantDe: (p: T) => string | null): T[] {
  const juste = (p: T) => ecartDeMontant(ligne, montantDe(p)).genre === "juste";
  return [...pieces.filter(juste), ...pieces.filter((p) => !juste(p))];
}

// ─── La couleur d'une ligne ──────────────────────────────────────────────────

/**
 * La catégorie qui donne sa couleur à une ligne. Les six natures d'un achat,
 * plus `virement` (un virement envoyé) et `recu` (un virement reçu).
 * Ses couleurs, gardées le 23 octobre, vivent avec les autres jetons de couleur.
 */
export type Categorie = NatureAchat | "virement" | "recu";

/**
 * Un virement ou un prélèvement, lu sur le libellé de la banque.
 *
 * **Ce n'est qu'une couleur et une phrase**, jamais une décision : une ligne
 * prise à tort pour un virement demande quand même sa pièce.
 */
export function ressembleAUnVirement(libelle: string): boolean {
  return /^\s*(VIR|VIREMENT|PRLV|PRELEVEMENT|PRÉLÈVEMENT)\b/i.test(libelle);
}

export type LignePourCategorie = {
  sens: Sens;
  libelle: string;
  /** La nature du ticket relié, s'il y en a un et qu'elle est connue. */
  natureDuTicket: NatureAchat | null;
  justification: Justification | null;
};

/**
 * La couleur vient de la PIÈCE, pas du libellé : un ticket de carburant fait
 * une ligne bleue, quoi que la banque écrive. Sans pièce, un virement se voit
 * comme tel, et le reste est « autre » jusqu'à ce qu'un ticket arrive :
 * aucune catégorie ne se devine (`docs/AGENT.md` §3).
 */
export function categorieDeLaLigne(l: LignePourCategorie): Categorie {
  if (l.sens === "entree") return "recu";
  if (l.justification === "ticket" && l.natureDuTicket) return l.natureDuTicket;
  if (l.justification === "facture" || l.justification === "facture_hors_atlas" || l.justification === "motif") return "virement";
  if (ressembleAUnVirement(l.libelle)) return "virement";
  return "autre";
}

// ─── Le Check up ─────────────────────────────────────────────────────────────

/** Une sortie qui attend sa pièce. */
export type SortieAJustifier = { id: string; jour: string; montant: string };

/**
 * Un ticket photographié qui n'est encore relié à aucune ligne. `aPayer` : une
 * facture dont il a dit « Pas encore payé ». `payeLe` : le jour où il l'a dite
 * payée ensuite.
 */
export type TicketLibre = { id: string; dateAchat: string; totalTtc: string | null; aPayer?: boolean; payeLe?: string | null };

/**
 * Ce que le Check up rend pour une ligne :
 *   · `relie` : un seul ticket tombe juste, Atlas le relie seul (défaisable) ;
 *   · `choix` : plusieurs tickets possibles, le patron choisit ;
 *   · `aucun` : rien ne correspond, le patron répond (photo, facture, perdu).
 */
export type Verdict = { genre: "relie"; ticketId: string } | { genre: "choix"; ticketIds: string[] } | { genre: "aucun" };

/**
 * Combien de jours un ticket peut précéder la ligne de la banque. Une carte
 * bancaire passe souvent deux ou trois jours après l'achat ; cinq laissent la
 * marge d'un week-end. Un ticket daté APRÈS la ligne ne la justifie jamais.
 */
export const JOURS_AVANT_LA_BANQUE = 5;

/**
 * Pour chaque sortie, le ticket qui la justifie.
 *
 * **Le montant au centime, et rien d'approchant** : 62,40 € ne justifie pas
 * 62,04 €. Un ticket sans total lu ne se relie jamais seul.
 *
 * **Un ticket que DEUX lignes pourraient prendre n'est relié à aucune seule** :
 * deux pleins du même montant la même semaine, et Atlas relierait au hasard.
 * Les deux lignes passent alors en `choix`, et c'est le patron qui tranche.
 * C'est sa réponse du 23 octobre : « un seul tombe juste, il relie ; deux, il
 * demande ; aucun, il prévient ».
 *
 * **Une facture à payer n'a pas de délai** : elle se paie à trente ou soixante
 * jours. Au-delà de cinq, le montant seul ne prouve plus rien, un loyer peut
 * tomber sur le même : elle se propose, et c'est lui qui dit (`choix`). Dite
 * payée, sa ligne se cherche autour de ce jour-là, **avant comme après** : il
 * le dit souvent le lendemain du débit.
 */
export function checkUp(sorties: readonly SortieAJustifier[], tickets: readonly TicketLibre[]): Map<string, Verdict> {
  const candidats = new Map<string, string[]>();
  const pretendants = new Map<string, number>();
  const aPayerDepuis = new Map(tickets.filter((t) => t.aPayer).map((t) => [t.id, t.dateAchat]));
  /** Trop loin de sa date pour que le montant suffise : il choisit. */
  const loin = (id: string, jour: string) => aPayerDepuis.has(id) && joursEntre(aPayerDepuis.get(id)!, jour) > JOURS_AVANT_LA_BANQUE;
  for (const s of sorties) {
    const c = enCentimes(s.montant);
    const ids = tickets
      .filter((t) => {
        if (c === null || t.totalTtc === null) return false;
        if (enCentimes(t.totalTtc) !== c) return false;
        const depuisLAchat = joursEntre(t.dateAchat, s.jour);
        if (depuisLAchat < 0) return false;
        if (t.payeLe) return Math.abs(joursEntre(t.payeLe, s.jour)) <= JOURS_AVANT_LA_BANQUE;
        return t.aPayer || depuisLAchat <= JOURS_AVANT_LA_BANQUE;
      })
      .map((t) => t.id);
    candidats.set(s.id, ids);
    for (const id of ids) pretendants.set(id, (pretendants.get(id) ?? 0) + 1);
  }
  const verdicts = new Map<string, Verdict>();
  for (const s of sorties) {
    const ids = candidats.get(s.id) ?? [];
    if (ids.length === 1 && pretendants.get(ids[0]) === 1 && !loin(ids[0], s.jour)) verdicts.set(s.id, { genre: "relie", ticketId: ids[0] });
    else if (ids.length > 0) verdicts.set(s.id, { genre: "choix", ticketIds: ids });
    else verdicts.set(s.id, { genre: "aucun" });
  }
  return verdicts;
}

// ─── La remise d'un règlement déjà noté ─────────────────────────────────────

/** Une entrée de la banque qu'aucune facture n'explique encore. */
export type EntreeAJustifier = { id: string; jour: string; montant: string };

/** Un règlement noté sur une facture, qu'aucune ligne de la banque n'apporte encore. */
export type ReglementARemettre = { id: string; date: string; montant: string };

/**
 * Combien de jours un règlement noté peut précéder la ligne qui le remet : un
 * chèque gardé le temps de finir un chantier, une carte versée deux jours
 * après. Au-delà, deux montants égaux se ressemblent par hasard, et c'est le
 * patron qui dit.
 */
export const JOURS_AVANT_LA_REMISE = 60;

/**
 * LA REMISE D'UN CHÈQUE OU D'UNE CARTE DÉJÀ NOTÉS (sa planche « Un paiement
 * noté va partout », 15 décembre 2026) : la ligne de la banque n'est pas un
 * nouveau paiement, c'est l'argent du règlement noté qui arrive. Pour chaque
 * entrée, le règlement qu'elle remet.
 *
 * **La même règle que les tickets** (`checkUp`) : le montant au centime, noté
 * le jour même ou avant, et un seul de chaque côté. Deux règlements de 600 €,
 * ou deux remises de 600 €, et rien ne se relie seul.
 *
 * **Une entrée qu'une facture en attente explique aussi n'est reliée à rien
 * seule** : un client peut payer par virement le reste exact d'une autre
 * facture le jour où un chèque du même montant attend sa remise.
 */
export function remisesDesReglements(
  entrees: readonly EntreeAJustifier[],
  reglements: readonly ReglementARemettre[],
  restesEnAttente: readonly string[]
): Map<string, string> {
  const restes = new Set(restesEnAttente.map((r) => enCentimes(r)));
  const candidats = new Map<string, string[]>();
  const pretendants = new Map<string, number>();
  for (const e of entrees) {
    const c = enCentimes(e.montant);
    const ids = reglements
      .filter((r) => {
        if (c === null || enCentimes(r.montant) !== c) return false;
        const ecart = joursEntre(r.date, e.jour);
        return ecart >= 0 && ecart <= JOURS_AVANT_LA_REMISE;
      })
      .map((r) => r.id);
    candidats.set(e.id, ids);
    for (const id of ids) pretendants.set(id, (pretendants.get(id) ?? 0) + 1);
  }
  const remises = new Map<string, string>();
  for (const e of entrees) {
    const ids = candidats.get(e.id) ?? [];
    if (ids.length === 1 && pretendants.get(ids[0]!) === 1 && !restes.has(enCentimes(e.montant))) remises.set(e.id, ids[0]!);
  }
  return remises;
}

// ─── Les périodes ────────────────────────────────────────────────────────────

/**
 * Ce qu'un achat entré seul dit de son paiement quand il ne tombe pas dans la
 * même fenêtre que lui (`entreeSeuleDuTicket`, `etaitAPayer`) : `a-payer`, la
 * facture reste due et rien n'est sorti ; `paye`, l'entrée n'est que le
 * paiement d'une facture écrite dans un dossier d'avant, ou, dans le relevé
 * d'un mois, sa ligne de banque aussi (`payeHorsDeSonDossier`). `null` : tout le reste.
 */
export type PaiementAPart = "a-payer" | "paye" | null;

export type LigneDuDossier = {
  jour: string;
  montant: string;
  sens: "entree" | "sortie";
  categorie: Categorie;
  /** Vrai quand la ligne attend encore sa pièce. */
  aJustifier: boolean;
  ticketPerdu: boolean;
  paiementAPart?: PaiementAPart;
};

export type ResumePeriode = {
  /** « 2026-10 », « 2026-T4 » ou « 2026 ». */
  cle: string;
  sorties: number;
  entrees: number;
  aJustifier: number;
  ticketsPerdus: number;
  /** Les sorties par catégorie, en centimes, pour la barre de couleurs. */
  parCategorie: Partial<Record<Categorie, number>>;
};

export type Decoupage = "mois" | "trimestre" | "annee";

/** La clé de la période d'un jour : « 2026-10 », « 2026-T4 », « 2026 ». */
export function clePeriode(jour: string, d: Decoupage): string {
  const annee = jour.slice(0, 4);
  if (d === "annee") return annee;
  if (d === "mois") return jour.slice(0, 7);
  return `${annee}-T${Math.floor((Number(jour.slice(5, 7)) - 1) / 3) + 1}`;
}

/**
 * Les totaux par période, la plus récente d'abord. **En centimes** : une
 * somme de « 62.40 » en nombres à virgule finit par écrire 4 862,3000001.
 *
 * `horsCompte` : les tickets qui attendent sans être dans les sommes, avec une
 * banque (`ReleveCompte`). Leur mois les dit « à justifier », comme le point.
 */
export function resumerPeriodes(lignes: readonly LigneDuDossier[], d: Decoupage, horsCompte: readonly { jour: string }[] = []): ResumePeriode[] {
  const parCle = new Map<string, ResumePeriode>();
  const laPeriode = (jour: string) => {
    const cle = clePeriode(jour, d);
    const r = parCle.get(cle) ?? { cle, sorties: 0, entrees: 0, aJustifier: 0, ticketsPerdus: 0, parCategorie: {} };
    parCle.set(cle, r);
    return r;
  };
  for (const { jour } of horsCompte) laPeriode(jour).aJustifier += 1;
  for (const l of lignes) {
    const r = laPeriode(l.jour);
    const c = l.paiementAPart === "a-payer" ? 0 : (enCentimes(l.montant) ?? 0);
    if (l.sens === "entree") r.entrees += c;
    else {
      r.sorties += c;
      r.parCategorie[l.categorie] = (r.parCategorie[l.categorie] ?? 0) + c;
    }
    if (l.aJustifier) r.aJustifier += 1;
    if (l.ticketPerdu) r.ticketsPerdus += 1;
  }
  return [...parCle.values()].sort((a, b) => b.cle.localeCompare(a.cle));
}

/**
 * Un total avec son signe : « −1 450,00 € », « +864,00 € ». Rien ne sort ni
 * n'entre, il s'écrit sans signe : « −0,00 € » ne veut rien dire. Le PDF passe
 * son trait d'union, que ses polices savent écrire (`moins`).
 */
export function totalSigne(centimes: number, sens: Sens, moins = "−"): string {
  if (centimes === 0) return enEuros(0);
  return `${sens === "entree" ? "+" : moins}${centimesEnEuros(centimes)}`;
}

/**
 * La phrase d'état d'une période, celle de la planche. Les tickets perdus se
 * disent à part, sous la barre (`ticketsPerdusEnMots`) : collés à l'état, ils
 * allongeaient la ligne au point de la faire passer sous le nom du mois.
 * « À justifier », comme le filtre du relevé et sa case du haut : le compte
 * prend aussi le virement qui attend sa facture, que le relevé dit « Sans
 * facture » depuis le 22 décembre 2026 ; « 3 sans ticket » le disait ticket.
 */
export function etatDeLaPeriode(r: Pick<ResumePeriode, "aJustifier" | "ticketsPerdus">): string {
  return r.aJustifier > 0 ? `${r.aJustifier} à justifier` : "Tout est justifié";
}

/**
 * Le point d'un dossier sans banque : « 3 achats, 2 règlements ». **Sans
 * banque, rien ne peut savoir qu'une dépense manque** : le point compte ce
 * qu'il a noté au lieu de dire « Tout est justifié » (sa réponse du
 * 21 décembre 2026 sur `appli/soignee/dossier-sans-banque.html`). Ce qui est à
 * zéro ne se dit pas. Une facture d'un dossier d'avant, payée dans celui-ci,
 * n'est pas un achat de plus : « 1 facture payée ».
 */
export function piecesDuDossier(lignes: readonly Pick<LigneDuDossier, "sens" | "paiementAPart">[]): string {
  const payees = lignes.filter((l) => l.paiementAPart === "paye").length;
  const achats = lignes.filter((l) => l.sens === "sortie").length - payees;
  const reglements = lignes.length - achats - payees;
  return [
    achats ? nombreAccorde(achats, "achat", "achats") : null,
    payees ? nombreAccorde(payees, "facture payée", "factures payées") : null,
    reglements ? nombreAccorde(reglements, "règlement", "règlements") : null,
  ]
    .filter(Boolean)
    .join(", ");
}

export type PointDuDossier = { banqueReliee: boolean; aJustifier: number; pieces: readonly Pick<LigneDuDossier, "sens" | "paiementAPart">[] };

/**
 * Le point sans banque (`piecesDuDossier`), ou `null` quand l'état se dit comme
 * avec une banque : une banque reliée, ou une ligne qui attend sa pièce, qui se
 * dit toujours.
 */
export function pointSansBanque(p: PointDuDossier): string | null {
  return !p.banqueReliee && p.aJustifier === 0 && p.pieces.length > 0 ? piecesDuDossier(p.pieces) : null;
}

/**
 * Le même point en une ligne, sur la case « Pour mon comptable » de Terminés :
 * sans banque, elle disait « Tout est justifié » d'un dossier que rien ne peut
 * vérifier. Rien de noté, sans banque : ce que son écran dit à la même place.
 */
export function etatDeLaCaseDuDossier(p: PointDuDossier): { texte: string; ton: "rouge" | "vert" | "neutre" } {
  const compte = pointSansBanque(p);
  if (compte) return { texte: compte, ton: "neutre" };
  if (p.aJustifier > 0 || p.banqueReliee) return { texte: etatDeLaPeriode({ aJustifier: p.aJustifier, ticketsPerdus: 0 }), ton: p.aJustifier > 0 ? "rouge" : "vert" };
  return { texte: "Aucune banque reliée", ton: "neutre" };
}

/**
 * Ce que le Check up vient de faire. `restent` : tout ce qui est encore à
 * justifier au dossier, compté comme son point (`pointDuReleve`). Compter les
 * seules lignes de banque disait « Tout est justifié » devant un ticket qui
 * attend son paiement (relu le 22 décembre 2026).
 */
export function bilanDuCheckUp(b: { vues: number; relies: number; restent: number }): string {
  const attendent = `${b.restent > 1 ? "attendent" : "attend"} votre réponse.`;
  if (b.vues === 0) return b.restent > 0 ? `${b.restent} ${b.restent > 1 ? "lignes" : "ligne"} ${attendent}` : "Rien à vérifier.";
  return `${b.vues} ${b.vues > 1 ? "lignes vues" : "ligne vue"}, ${b.relies} ${b.relies > 1 ? "reliées" : "reliée"}. ${b.restent > 0 ? `${b.restent} ${attendent}` : "Tout est justifié."}`;
}

/** « 1 ticket perdu », « 3 tickets perdus », rien quand il n'y en a pas. */
export function ticketsPerdusEnMots(n: number): string | null {
  if (n <= 0) return null;
  return n === 1 ? "1 ticket perdu" : `${n} tickets perdus`;
}

const DERNIER_JOUR = (annee: number, mois: number) => new Date(Date.UTC(annee, mois, 0)).getUTCDate();
const deux = (n: number) => String(n).padStart(2, "0");

/**
 * Les deux jours compris d'une période, à partir de sa clé (« 2026-10 »,
 * « 2026-T4 », « 2026 »). `null` pour une clé qui ne se lit pas : une adresse
 * tapée à la main ne doit pas ouvrir un relevé au hasard.
 */
export function bornesDePeriode(cle: string): { du: string; au: string } | null {
  let m = /^(\d{4})-(\d{2})$/.exec(cle);
  if (m) {
    const a = Number(m[1]);
    const mo = Number(m[2]);
    if (mo < 1 || mo > 12) return null;
    return { du: `${a}-${deux(mo)}-01`, au: `${a}-${deux(mo)}-${deux(DERNIER_JOUR(a, mo))}` };
  }
  m = /^(\d{4})-T([1-4])$/.exec(cle);
  if (m) {
    const a = Number(m[1]);
    const debut = (Number(m[2]) - 1) * 3 + 1;
    return { du: `${a}-${deux(debut)}-01`, au: `${a}-${deux(debut + 2)}-${deux(DERNIER_JOUR(a, debut + 2))}` };
  }
  m = /^(\d{4})$/.exec(cle);
  if (m) return { du: `${m[1]}-01-01`, au: `${m[1]}-12-31` };
  return null;
}

/** « Octobre 2026 », « 4ᵉ trimestre 2026 », « 2026 ». */
export function libellePeriode(cle: string): string {
  let m = /^(\d{4})-(\d{2})$/.exec(cle);
  if (m) return moisEnTitre(cle);
  m = /^(\d{4})-T([1-4])$/.exec(cle);
  if (m) return `${rangDuTrimestre(Number(m[2]))} ${m[1]}`;
  return cle;
}

/**
 * Le nom d'une période DANS le dossier en cours : « 2026, depuis le 28 octobre ».
 *
 * **Sa remarque du 8 novembre 2026** : *« si c'est dossier en cours depuis le
 * 28 octobre, il ne faut pas que ça nous induise en erreur »*. L'écran disait
 * « 2026 » pour une dizaine de jours. Une période que le dossier n'entame qu'en
 * cours de route dit donc où elle commence ; une période entière garde son nom.
 */
export function libelleDansLeDossier(cle: string, debutDuDossier: string): string {
  const bornes = bornesDePeriode(cle);
  const nom = libellePeriode(cle);
  return bornes && bornes.du < debutDuDossier ? `${nom}, depuis le ${jourEtMois(debutDuDossier)}` : nom;
}

/**
 * Le premier jour qu'une période peut compter : le sien, ou le premier que la
 * banque a donné s'il est plus tard. Avant lui, rien n'est connu, et rien ne
 * s'invente (`docs/AGENT.md` §3).
 */
export function debutCouvert(du: string, premierJourDonne: string | null): string {
  return premierJourDonne && premierJourDonne > du ? premierJourDonne : du;
}

/**
 * Ce qui est entré et sorti sur des lignes du relevé, en centimes. Une facture
 * pas encore payée n'est pas sortie : elle n'y compte pas (`etaitAPayer`).
 */
export function totauxDuReleve(lignes: readonly { montant: string; sens: Sens; paiementAPart?: PaiementAPart }[]): { entrees: number; sorties: number } {
  let entrees = 0;
  let sorties = 0;
  for (const l of lignes) {
    if (l.paiementAPart === "a-payer") continue;
    const c = enCentimes(l.montant) ?? 0;
    if (l.sens === "entree") entrees += c;
    else sorties += c;
  }
  return { entrees, sorties };
}

// ─── Le dossier en cours, son arrêt, sa garde ────────────────────────────────

/** Le jour d'après, au format `AAAA-MM-JJ`. */
export function lendemain(jour: string): string {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * La période du dossier en cours : du lendemain du dernier dossier arrêté
 * jusqu'à aujourd'hui. Sans dossier arrêté, du 1ᵉʳ janvier de l'année : c'est
 * la date que propose le premier arrêt, et il la change s'il veut.
 *
 * Sa règle du 24 octobre 2026 : *« l'utilisateur décide quand il veut
 * l'arrêter, avec une touche »*. Son exercice peut tomber à n'importe quelle
 * date ; le suivant commence le lendemain, tout seul.
 */
export function periodeDuDossierEnCours(maintenant: Date, dernierAu: string | null): { du: string; au: string } {
  // Le jour du PATRON, pas celui de Greenwich : à minuit et demi le 1er janvier,
  // le dossier en cours est déjà celui de la nouvelle année.
  const au = jourIso(maintenant);
  return { du: dernierAu ? lendemain(dernierAu) : `${au.slice(0, 4)}-01-01`, au };
}

/**
 * CE QU'UN DOSSIER CONTIENT : ses jours, et ce qui a été saisi après l'arrêt
 * d'avant en portant un jour déjà arrêté.
 *
 * Trouvé le 15 décembre 2026, en vérifiant l'aspect comptable à sa demande :
 * la date seule décidait. Une facture faite le soir d'un arrêt au jour même,
 * un avoir, un paiement noté après coup, une ligne de banque qui arrive trois
 * jours plus tard (ce que fait toute banque) n'entraient dans AUCUN dossier, et
 * le comptable ne les recevait jamais. Désormais chaque chose entre dans le
 * premier dossier arrêté après sa saisie, et dans un seul.
 *
 * `debut` : le premier jour du tout premier dossier ; rien d'avant n'entre
 * jamais (l'historique que donne une banque reliée tard). `apres` : l'arrêt
 * d'avant. `jusqua` : son propre arrêt, ou rien pour le dossier en cours ; ce
 * qui est saisi après lui appartient au suivant.
 */
export type FenetreDuDossier = { du: string; au: string; debut: string | null; apres: Date | null; jusqua: Date | null };

/**
 * Une chose (facture, avoir, paiement, ligne de banque) est-elle dans ce
 * dossier ? `saisiLe` inconnu (une saisie d'avant les horodatages) : sa date
 * seule décide, comme avant.
 */
export function dansLeDossier(f: FenetreDuDossier, jour: string, saisiLe: Date | null): boolean {
  if (!connuALaFin(f, jour, saisiLe)) return false;
  if (jour >= f.du) return true;
  return f.apres !== null && saisiLe !== null && saisiLe > f.apres && (f.debut === null || jour >= f.debut);
}

/**
 * Ce que le dossier sait à sa fin : daté au plus tard de son dernier jour, et
 * saisi au plus tard à son arrêt. C'est sur cela que se compte ce qu'une
 * facture doit encore au dernier jour du dossier.
 */
export function connuALaFin(f: FenetreDuDossier, jour: string, saisiLe: Date | null): boolean {
  return jour <= f.au && !(f.jusqua !== null && saisiLe !== null && saisiLe > f.jusqua);
}

/**
 * Ce qui précède le dossier : rangé dans un dossier d'avant, ou daté d'avant le
 * tout premier. La caisse d'un dossier en part, et la suite de ses numéros de
 * pièce aussi.
 */
export function avantLeDossier(f: FenetreDuDossier, jour: string, saisiLe: Date | null): boolean {
  return jour < f.du && connuALaFin(f, jour, saisiLe) && !dansLeDossier(f, jour, saisiLe);
}

/** Un dossier arrêté, tel que la base le garde : ses jours et l'instant de son arrêt. */
export type Arret = { du: string; au: string; arreteLe: Date };

/**
 * Le jour où Ma TVA compte un achat : celui de sa pièce, sauf si le dossier de
 * ce jour-là était déjà arrêté quand l'achat est entré (`entreLe`). Le dossier
 * suivant l'écrit, et sa TVA se déclare avec lui.
 */
export const jourDeSaTva = (a: { dateAchat: string; entreLe: Date }, arrets: readonly Arret[]): string =>
  arrets.some((x) => x.du <= a.dateAchat && a.dateAchat <= x.au && x.arreteLe < a.entreLe) ? jourIso(a.entreLe) : a.dateAchat;

/** Le jour où commence le tout premier dossier, ou rien. */
const premierDebut = (arrets: readonly Arret[]) => arrets.map((a) => a.du).sort()[0] ?? null;

/** L'arrêt le plus récent parmi ceux-là, ou rien. */
const dernierArret = (arrets: readonly Arret[]) => [...arrets].sort((a, b) => b.au.localeCompare(a.au))[0] ?? null;

/**
 * La fenêtre du dossier en cours : du lendemain du dernier arrêt à aujourd'hui,
 * plus ce qui a été saisi depuis cet arrêt en portant un jour déjà arrêté.
 */
export function fenetreDuDossierEnCours(maintenant: Date, arrets: readonly Arret[]): FenetreDuDossier & { premier: boolean } {
  const dernier = dernierArret(arrets);
  return {
    ...periodeDuDossierEnCours(maintenant, dernier?.au ?? null),
    debut: premierDebut(arrets),
    apres: dernier?.arreteLe ?? null,
    jusqua: null,
    premier: dernier === null,
  };
}

/**
 * Deux jours compris, hors de tout dossier : une année, un mois de son relevé.
 * Aucun arrêt ne la découpe, rien de saisi plus tard ne s'y ajoute.
 */
export function fenetreDesJours(du: string, au: string): FenetreDuDossier {
  return { du, au, debut: null, apres: null, jusqua: null };
}

/**
 * La fenêtre d'un dossier rangé : ce qu'il a reçu à son arrêt, et rien de ce
 * qui est arrivé après lui. Relu par son comptable, il garde ses lignes.
 */
export function fenetreDuDossierRange(d: Arret, arrets: readonly Arret[]): FenetreDuDossier {
  return { du: d.du, au: d.au, debut: premierDebut(arrets), apres: dernierArret(arrets.filter((a) => a.au < d.du))?.arreteLe ?? null, jusqua: d.arreteLe };
}

/**
 * Quand un règlement entre en comptabilité : à sa saisie, ou à l'émission de
 * sa facture s'il a été noté sur le brouillon (un acompte reçu avant elle).
 * Avant son émission, la facture n'est dans aucun dossier : à l'heure de sa
 * seule saisie, l'acompte tombait dans un dossier arrêté qui ne la lisait pas,
 * et manquait aux deux FEC (le 15 décembre 2026).
 */
export function reglementSaisiLe(saisiLe: Date, factureEmiseLe: Date | null, tvaFigee: boolean): Date {
  // **Un acompte dont la TVA est figée entre en comptabilité à sa saisie**
  // (migration 0255) : il est au relevé le jour reçu, au 4191 sans sa facture,
  // et le dossier de ce jour l'écrit (`lireAcomptesAvantLaFacture`).
  if (tvaFigee) return saisiLe;
  return factureEmiseLe !== null && factureEmiseLe > saisiLe ? factureEmiseLe : saisiLe;
}

/**
 * Le dossier arrêté qui a reçu cette ligne à son arrêt, ou rien. Ce qui est
 * arrivé après, même daté d'un jour arrêté, appartient au suivant.
 */
export function arretQuiRange<A extends Arret>(arrets: readonly A[], jour: string, saisiLe: Date | null): A | null {
  return arrets.find((d) => dansLeDossier(fenetreDuDossierRange(d, arrets), jour, saisiLe)) ?? null;
}

/**
 * Une ligne d'un dossier arrêté ne se retouche plus (le 15 décembre 2026) : son
 * comptable a le PDF, et la relecture du dossier doit rester ce PDF. Sauf celle
 * qu'il a rejetée : c'est lui qui demande la correction, et elle lui revient
 * « corrigée » (`etatDeVerification`) tant qu'il ne l'a pas revue.
 */
export function ligneFigee(rangee: boolean, verdict: VerdictDuComptable | null): boolean {
  return rangee && verdict !== "rejete";
}

/**
 * D'où se cherchent les tickets d'un dossier : cinq jours avant sa ligne la
 * plus ancienne. Un achat du 30 septembre peut passer à la banque le
 * 2 octobre ; une ligne arrivée en retard porte un jour d'avant le dossier.
 */
export function debutDesTickets(du: string, lignes: readonly { jour: string }[]): string {
  const d = new Date(`${[du, ...lignes.map((l) => l.jour)].sort()[0]}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 5);
  return d.toISOString().slice(0, 10);
}

/**
 * Pourquoi un arrêt est refusé, ou `null`. Les lignes qui attendent encore
 * leur pièce se comptent à part, sur la base : celle-ci ne regarde que les
 * dates.
 */
export function refusDArret(a: { du: string; au: string; aujourdhui: string }): string | null {
  const jour = /^\d{4}-\d{2}-\d{2}$/;
  if (!jour.test(a.du) || !jour.test(a.au)) return "La date n'est pas lisible.";
  if (a.au < a.du) return "La date d'arrêt est avant le début du dossier.";
  if (a.au > a.aujourdhui) return "Un dossier ne s'arrête pas à une date qui n'est pas encore passée.";
  return null;
}

/**
 * Un dossier ne passe pas la fin de l'exercice (le 15 décembre 2026). Rien ne
 * l'empêchait : arrêté le 15 janvier depuis le 1er décembre, son FEC mêlait
 * deux exercices, que le comptable clôt séparément, et aucun rangement par
 * exercice ne pouvait plus le tenir. Écrit à part de `refusDArret`, que
 * `rienAArreter` lit au jour même : passer la fin d'exercice ne grise pas le
 * bouton, la date proposée s'y arrête (`finProposee`).
 */
export function refusDExercice(a: { du: string; au: string; moisFin: number }): string | null {
  const fin = finDeLExercice(a.du, a.moisFin);
  return a.au > fin ? `Un dossier ne passe pas la fin de votre exercice. Arrêtez celui-ci au ${jourDeLettre(fin)}.` : null;
}

/** La date d'arrêt que l'écran propose : aujourd'hui, ou la fin de l'exercice s'il est passé. Le serveur l'accepte toujours. */
export function finProposee(a: { du: string; aujourdhui: string; moisFin: number }): string {
  const fin = finDeLExercice(a.du, a.moisFin);
  return a.aujourdhui > fin ? fin : a.aujourdhui;
}

/**
 * Pourquoi un dossier composé ne se range pas, ou `null`. Une ligne qui
 * attend sa pièce, son paiement ou sa réponse se règle sur sa carte, sous
 * « À justifier ». Un FEC qui ne tombe pas juste
 * (`ecrituresEquilibrees`) ne se range jamais (le 15 décembre 2026) : le
 * dossier arrêté ne change plus, et son comptable l'importerait tel quel.
 * C'est une erreur de Cause, pas la sienne, et la phrase le dit.
 */
export function refusDuDossierCompose(d: { enAttente: number; desequilibrees: readonly string[] }): string | null {
  if (d.enAttente > 0) {
    return `${d.enAttente} ${d.enAttente > 1 ? "lignes" : "ligne"} à justifier avant cette date. Réglez-${d.enAttente > 1 ? "les" : "la"} d'abord sous « À justifier ».`;
  }
  if (d.desequilibrees.length > 0) {
    return `Le FEC de ce dossier ne tombe pas juste (écriture ${d.desequilibrees[0]}). C'est une erreur de Cause : le dossier n'est pas arrêté. Écrivez-nous à ${COURRIEL_DE_CAUSE}.`;
  }
  return null;
}

/**
 * Plus aucun jour ne peut fermer le dossier en cours : arrêté au jour même, le
 * suivant commence demain. Sa capture du 15 décembre 2026 : l'écran proposait
 * encore « du 16 décembre 2026 au 15 décembre 2026 », et l'aperçu refusait.
 * L'écran lit la règle du serveur, au plus tard possible (aujourd'hui) : une
 * comparaison de dates écrite à côté finirait par en dire une autre.
 */
export function rienAArreter(a: { du: string; aujourdhui: string }): boolean {
  return refusDArret({ du: a.du, au: a.aujourdhui, aujourdhui: a.aujourdhui }) !== null;
}

/**
 * Ce qui précède le premier jour du dossier en cours, sur chaque écran qui le
 * dit : le jour d'un arrêt, ce jour est demain, et « en cours depuis demain »
 * ne se lit pas (sa capture du 15 décembre 2026).
 */
export function debutDuDossierEnMots(a: { du: string; aujourdhui: string }): { titre: string; depuis: string } {
  return rienAArreter(a) ? { titre: "Prochain dossier", depuis: "à partir du" } : { titre: "Dossier en cours", depuis: "depuis le" };
}

/**
 * Jusqu'à quand le dossier est gardé : dix ans après la fin de l'exercice
 * (Code de commerce, art. L123-22). Un 29 février devient le 28.
 */
export function gardeJusquAu(au: string): string {
  const annee = Number(au.slice(0, 4)) + 10;
  const mmjj = au.slice(5) === "02-29" ? "02-28" : au.slice(5);
  return `${annee}-${mmjj}`;
}

/** Combien de jours avant son effacement un dossier est annoncé : trois mois. */
export const PREVENIR_JOURS_AVANT = 92;

/** Le dossier arrive-t-il au bout de ses dix ans ? Sa demande du 24 octobre : prévenir avant. */
export function echeanceProche(garde: string, aujourdhui: string): boolean {
  const ecart = joursEntre(aujourdhui, garde);
  return ecart >= 0 && ecart <= PREVENIR_JOURS_AVANT;
}

/**
 * La taille d'un fichier, lisible : « 0 Mo » pour un dossier de quarante
 * kilo-octets laisserait croire qu'il est vide.
 */
export function tailleLisible(octets: number): string {
  if (octets < 1_000_000) return `${Math.max(1, Math.round(octets / 1000))} Ko`;
  return `${(octets / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}

/**
 * « 774 Ko, 60 lignes » : la ligne du fichier d'un dossier rangé (planche A du
 * 27 octobre 2026, `appli/comptable-voir-le-dossier-pdf.html`). Les lignes
 * sont celles du relevé, les mêmes que son comptable vérifie.
 */
export function tailleEtLignes(octets: number, lignes: number): string {
  const compte = lignes === 0 ? "aucune ligne" : `${lignes} ${lignes > 1 ? "lignes" : "ligne"}`;
  return `${tailleLisible(octets)}, ${compte}`;
}

// ─── Lot 4 : le comptable vérifie, par un lien privé ─────────────────────────

/** Combien de temps vit le lien donné au comptable : le temps d'un bilan, large. */
export const VALIDITE_LIEN_COMPTABLE_JOURS = 365;

export type VerdictDuComptable = "valide" | "rejete";

/** Ce que la ligne montre au comptable, et au patron. */
export type EtatDeVerification =
  | { etat: "a_verifier" }
  | { etat: "valide" }
  | { etat: "rejete"; note: string | null; avaitValide: boolean }
  /** Rejetée, puis justifiée à nouveau par le patron : à revoir. */
  | { etat: "corrigee"; note: string | null };

/**
 * Le verdict qui TIENT. Il se rapporte à la justification de la ligne au
 * moment où il a été posé : si le patron l'a changée depuis (il a relié un
 * autre ticket après un rejet), la ligne revient au comptable. Un verdict
 * resté sur une pièce qui n'est plus la même dirait « validée » d'une pièce
 * que personne n'a regardée.
 */
export function etatDeVerification(
  verdict: { verdict: VerdictDuComptable; note: string | null; avaitValide: boolean; ligneJustifieeLe: Date | null } | null,
  ligneJustifieeLe: Date | null
): EtatDeVerification {
  if (!verdict) return { etat: "a_verifier" };
  const meme = (verdict.ligneJustifieeLe?.getTime() ?? null) === (ligneJustifieeLe?.getTime() ?? null);
  if (!meme) return verdict.verdict === "rejete" ? { etat: "corrigee", note: verdict.note } : { etat: "a_verifier" };
  return verdict.verdict === "valide" ? { etat: "valide" } : { etat: "rejete", note: verdict.note, avaitValide: verdict.avaitValide };
}

/**
 * Un verdict venu du navigateur, relu avant d'ouvrir aucune porte : le choix
 * doit en être un, la ligne doit avoir la forme d'un identifiant. Le reste
 * (la ligne est-elle DANS le dossier) se décide derrière la porte.
 */
export function refusDuVerdict(verdict: unknown, ligneId: unknown): string | null {
  if (verdict !== null && verdict !== "valide" && verdict !== "rejete") return "Ce choix n'est pas lisible.";
  if (typeof ligneId !== "string" || !estUnIdentifiant(ligneId)) return "Cette ligne n'est pas dans le dossier.";
  return null;
}

export const TROP_D_APPUIS = "Trop d'appuis d'un coup. Réessayez dans une minute.";

/** La raison d'un rejet, propre : rien d'écrit reste rien, jamais une chaîne vide. */
export function noteDuRejet(texte: string | null | undefined): string | null {
  const propre = (texte ?? "").replace(/\s+/g, " ").trim().slice(0, 1000);
  return propre === "" ? null : propre;
}

/** Combien de lignes sont vérifiées, et combien rejetées. */
export function avancementDeLaVerification(etats: EtatDeVerification[]): { verifiees: number; rejetees: number; total: number } {
  return {
    verifiees: etats.filter((e) => e.etat === "valide" || e.etat === "rejete").length,
    rejetees: etats.filter((e) => e.etat === "rejete").length,
    total: etats.length,
  };
}
