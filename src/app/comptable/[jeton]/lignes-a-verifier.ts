import { enEuros } from "@/lib/euros";
import { ligneDuTotal } from "@/lib/ticket-imprime";
import { jourDeLettre, jourEtMois, jourEtMoisEnChiffres, jourIso } from "@/lib/jour";
import { libelleMotif, categorieDeLaLigne, ecartSignale, fournisseurDeLaPiece, motDeLaPiece, nomChezLeComptable, suiteDeLaPiece, venteDeLaLigne } from "@/lib/pour-mon-comptable";
import type { AttestationDuDossier } from "@/server/repositories/verification-comptable";
import type { LignePourLeComptable } from "@/server/repositories/lignes-verifiees";
import { pieceDeLaLigne } from "@/server/repositories/pour-mon-comptable";
import type { AnnulationDuDossier } from "@/lib/annulations-au-registre";
import type { AnnulationALire, LigneAVerifier, PieceAffichee } from "./Verification";

/**
 * LES LIGNES ET L'ATTESTATION TELLES QUE L'ÉCRAN DE VÉRIFICATION LES MONTRE,
 * qu'elle arrive par le lien (`page.tsx`) ou par son espace
 * (`clients/[acces]/[dossier]/verifier`). Une seule mise en forme pour les deux
 * portes : deux copies diraient un jour deux pièces différentes pour la même
 * ligne.
 *
 * **La pièce montrée est celle de la JUSTIFICATION d'abord**, la facture
 * d'Atlas confirmée seulement quand rien d'autre ne justifie la ligne : c'est
 * l'ordre dans lequel la lecture des lignes (`completer`) compare les montants. Montrer la facture
 * d'Atlas au-dessus de l'écart d'une autre pièce dirait au comptable que
 * l'écart porte sur elle.
 */
function piece(l: LignePourLeComptable): PieceAffichee {
  if (l.justification === "ticket" && l.ticket) {
    const recopie = l.ticket.lignesImprimees;
    const total = recopie ? ligneDuTotal(recopie, l.ticket.totalTtc ? Number(l.ticket.totalTtc) : null) : -1;
    return {
      genre: "ticket",
      nom: l.ticket.fournisseur,
      date: jourDeLettre(l.ticket.dateAchat),
      total: l.ticket.totalTtc ? enEuros(l.ticket.totalTtc) : null,
      tva: enEuros(l.ticket.tvaDeductible),
      // Une photo, ou une facture reçue en PDF : la règle de la route qui la sert.
      original: pieceDeLaLigne(l)?.nature ?? null,
      lignes: recopie ? recopie.map((x, k) => ({ g: x.gauche, d: x.droite, surligne: k === total })) : null,
      totalSurUneLigne: total >= 0,
    };
  }
  if (l.justification === "facture" && l.factureRecue) {
    return {
      genre: "facture",
      nom: l.factureRecue.societe,
      detail: l.factureRecue.nom,
      total: l.factureRecue.totalTtc ? enEuros(l.factureRecue.totalTtc) : null,
      original: l.factureRecue.nature === "tableur" ? null : l.factureRecue.nature,
    };
  }
  if (l.justification === "facture_hors_atlas" && l.pieceJointe) {
    // Un total illisible reste vide (`joindreFactureHorsAtlas`) : il s'écrit
    // « non lu », jamais deviné.
    return { genre: "hors_atlas", sortie: l.sens === "sortie", total: l.pieceJointe.total ? enEuros(l.pieceJointe.total) : null, original: l.pieceJointe.nature };
  }
  if (l.justification === "ticket_perdu") return { genre: "perdu" };
  if (l.justification === "motif" && l.motif) return { genre: "motif", libelle: libelleMotif(l.motif, l.sens) };
  if (l.factureEmise) return { genre: "emise", numero: l.factureEmise.numero, total: enEuros(l.factureEmise.totalTtc) };
  if (l.acompteRecu) return { genre: "acompte", devis: l.acompteRecu.devis, facture: l.acompteRecu.facture, total: enEuros(l.acompteRecu.montant) };
  return { genre: "aucune" };
}

/**
 * L'écart en deux longueurs. Sous la pièce ouverte, la phrase entière
 * (« Facture Motoculture Ouest de 1 386,40 €, pas le montant ») ; sous le
 * bouton de la liste, ce qui suit son mot (« Motoculture Ouest de… »,
 * « payée en partie ») : « Facture F-2026-012 » redit dessous était du bruit.
 * Le mot et le fournisseur sortent de la règle du dossier (`motDeLaPiece`).
 */
function ecartAffiche(mot: string, fournisseur: string, suite: string, signale: boolean): LigneAVerifier["ecart"] {
  if (!suite) return null;
  return {
    phrase: `${mot}${fournisseur ? ` ${fournisseur}` : ""}${suite}`,
    suite: `${fournisseur}${suite}`.replace(/^[\s,]+/, ""),
    signale,
  };
}

/** Chaque ligne du dossier, prête pour `Verification`. */
export function lignesAVerifier(lignes: LignePourLeComptable[]): LigneAVerifier[] {
  return lignes.map((l) => {
    const p = piece(l);
    // La phrase et son signal sortent des règles du relevé et du dossier
    // (`suiteDeLaPiece`, `ecartSignale`) : le comptable lit l'écart dans les
    // mots où le patron l'a accepté, avant de valider.
    const mot = motDeLaPiece(l);
    const ecart = ecartAffiche(mot, fournisseurDeLaPiece(l), suiteDeLaPiece(l.ecart, l.sens), ecartSignale(l.ecart, l.sens));
    return {
      id: l.id,
      jour: l.jour,
      jourCourt: jourEtMoisEnChiffres(l.jour),
      jourLong: jourDeLettre(l.jour),
      libelle: nomChezLeComptable(l),
      parSaPiece: l.origine === "ticket",
      montant: `${l.sens === "entree" ? "+" : "−"}${enEuros(l.montant)}`,
      montantBrut: l.montant,
      sens: l.sens,
      categorie: categorieDeLaLigne({ sens: l.sens, libelle: l.libelle, natureDuTicket: l.ticket?.nature ?? null, justification: l.justification }),
      piece: p,
      ouvre: venteDeLaLigne(l),
      etiquette: mot,
      ecart,
      verification: l.verification,
    };
  });
}

/** Les règlements annulés, sous les lignes : rien à y vérifier. */
export function annulationsALire(annulations: readonly AnnulationDuDossier[]): AnnulationALire[] {
  return annulations.map((a) => ({
    cle: a.cle,
    jourCourt: jourEtMoisEnChiffres(a.jour),
    client: a.client,
    detail: `${a.nom}, ${a.origine}.${a.reste === null ? "" : ` Reste dû ${enEuros(a.reste / 100)}.`}`,
    montant: `−${enEuros(a.montant / 100)}`,
    // Un acompte annulé sous son devis n'a aucune facture à ouvrir.
    ouvre: a.reste === null ? null : `facture-${a.facture}`,
  }));
}

/** L'attestation signée, telle que la barre du bas la dit, ou rien. */
export function attestationDeLaVerification(a: AttestationDuDossier | null) {
  return a ? { conclusion: a.conclusion, signee: `Signée le ${jourEtMois(jourIso(a.signeLe))}`, aJour: a.aJour } : null;
}
