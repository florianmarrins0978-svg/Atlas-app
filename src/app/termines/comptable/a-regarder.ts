import { enEuros } from "@/lib/euros";
import { categorieDeLaLigne, ressembleAUnVirement, type Categorie } from "@/lib/pour-mon-comptable";
import { motDuTicket } from "@/lib/achat-tva";
import type { FactureARapprocher } from "@/lib/rapprochement-bancaire";
import type { AttenteDuTicket, LigneDuReleve, TicketDeLaLigne } from "@/server/repositories/pour-mon-comptable";
import { jourEtMois } from "@/lib/jour";
import type { FactureAPayer } from "../tva/PayerLaFacture";

/**
 * UNE LIGNE QUI ATTEND SA RÉPONSE, prête pour sa carte. Une seule fabrique pour
 * le dossier en cours et pour les rejets du comptable (Mes dossiers) : deux
 * copies finiraient par ne plus proposer les mêmes gestes (`CLAUDE.md` §3).
 */

export type ARegarder = {
  id: string;
  /**
   * `carte` : un achat sans ticket ; `virement` : un virement envoyé sans
   * pièce ; `entree` : un virement reçu ; `ticket` : un achat entré seul, par
   * son ticket. Rejeté par son comptable (son choix du 21 décembre 2026), il
   * se reprend en photo ou se corrige, il ne se relie à aucun autre ; sinon il
   * attend ce que dit `attente`.
   */
  genre: "carte" | "virement" | "entree" | "ticket";
  /** Un ticket entré seul : son paiement, ou « En double ? ». Il n'entre au dossier qu'après (sa règle du 22 décembre 2026). */
  attente: AttenteDuTicket | null;
  /** « Pas encore payé » peut se dire du ticket qui attend son paiement (`refusDePasEncorePaye`). */
  peutAttendre: boolean;
  /**
   * L'entrée ne fait que payer une facture d'un dossier d'avant : rejetée,
   * c'est son paiement qui se corrige, pas sa pièce (`PayerLaFacture`).
   */
  paiement: FactureAPayer | null;
  /** L'achat est la facture déposée sur la fiche d'un fournisseur (migration 0248) : la carte dit « la facture ». */
  facture: boolean;
  qui: string;
  jour: string;
  montant: string;
  /** « 864.00 » : ce contre quoi chaque pièce proposée se compare, au centime. */
  montantBrut: string;
  categorie: Categorie;
  /** Les tickets du même montant, quand il y en a plusieurs (ou un seul, pour un rejet). */
  tickets: { id: string; fournisseur: string; jour: string; facture: boolean }[];
  /**
   * Pour un virement reçu : les factures d'Atlas qui attendent leur paiement et
   * qu'il peut payer, c'est-à-dire émises au plus tard le jour du virement.
   * `noterPaiementDans` refuse un règlement daté d'avant sa facture : la
   * proposer serait proposer un refus.
   */
  factures: FactureEnAttente[];
  /**
   * La raison du comptable, quand il a rejeté la ligne (lot 4) : la carte
   * vit alors dans Mes dossiers, et propose aussi un ticket unique du même
   * montant, puisque celui qu'Atlas avait relié ne lui convenait pas.
   */
  rejet?: string | null;
};

/** `qui` : le client, quand la facture le nomme ; sans lui, la carte la nomme par son numéro. */
export type FactureEnAttente = { id: string; qui: string | null; numero: string; reste: string; resteBrut: string };

/** Une facture de fournisseur qu'une sortie peut prendre. */
export type Facture = { id: string; nom: string; societe: string; montant: string | null; montantBrut: string | null };

/**
 * Ce que la ligne attend : un virement envoyé, sa facture ; un paiement par
 * carte, son ticket. Le relevé le dit avec les mêmes mots que la carte (« Sans
 * facture » sous un virement, sa demande du 22 décembre 2026,
 * `appli/soignee/sans-banque-quatre-choix.html`).
 */
export function genreDeLaLigne(l: LigneDuReleve): ARegarder["genre"] {
  if (l.origine === "ticket") return "ticket";
  if (l.sens === "entree") return "entree";
  return ressembleAUnVirement(l.libelle) || l.justification === "facture" || l.justification === "motif" ? "virement" : "carte";
}

export function carteDeLaLigne(
  l: LigneDuReleve,
  tickets: readonly TicketDeLaLigne[],
  enAttente: readonly FactureARapprocher[],
  rejet?: string | null
): ARegarder {
  const genre = genreDeLaLigne(l);
  return {
    id: l.id,
    genre,
    attente: l.attente,
    peutAttendre: l.ticket !== null && l.ticket.peutAttendre,
    paiement:
      l.paiementAPart === "paye" && l.ticket?.moyen && l.ticket.regle
        ? { id: l.id, dateAchat: l.ticket.dateAchat, facture: l.ticket.facture, depart: { moyen: l.ticket.moyen, jour: l.ticket.regle.jour } }
        : null,
    facture: l.ticket !== null && l.ticket.facture,
    qui: l.contrepartie ?? l.libelle,
    jour: jourEtMois(l.jour),
    montant: enEuros(l.montant),
    montantBrut: l.montant,
    categorie: categorieDeLaLigne({ sens: l.sens, libelle: l.libelle, natureDuTicket: l.ticket?.nature ?? null, justification: l.justification }),
    tickets: genre !== "ticket" && l.sens === "sortie" ? tickets.map((t) => ({ id: t.id, fournisseur: t.fournisseur, jour: `${motDuTicket(t)} du ${jourEtMois(t.dateAchat)}`, facture: t.facture })) : [],
    factures:
      l.sens === "entree"
        ? enAttente
            .filter((f) => f.dateEmission <= l.jour)
            .map((f) => ({ id: f.id, qui: f.clientNom, numero: f.numero, reste: enEuros(f.reste), resteBrut: f.reste }))
        : [],
    ...(rejet !== undefined ? { rejet } : {}),
  };
}

/** Une facture qu'il a dite « Pas encore payé », dans la rubrique « À payer » du dossier. */
export type CarteAPayer = FactureAPayer & { qui: string; piece: string; montant: string; categorie: Categorie };

export function cartesAPayer(tickets: readonly TicketDeLaLigne[]): CarteAPayer[] {
  return tickets.map((t) => ({
    id: t.id,
    dateAchat: t.dateAchat,
    facture: t.facture,
    qui: t.fournisseur,
    piece: `${motDuTicket(t)} du ${jourEtMois(t.dateAchat)}`,
    montant: enEuros(t.totalTtc!),
    categorie: categorieDeLaLigne({ sens: "sortie", libelle: "", natureDuTicket: t.nature, justification: "ticket" }),
  }));
}

export function facturesAffichees(f: readonly { id: string; nom: string; societe: string; totalTtc: string | null }[]): Facture[] {
  return f.map((x) => ({ id: x.id, nom: x.nom, societe: x.societe, montant: x.totalTtc ? enEuros(x.totalTtc) : null, montantBrut: x.totalTtc }));
}
