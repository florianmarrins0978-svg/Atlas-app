import { centimesEnEuros, enEuros } from "@/lib/euros";
import { ligneDuTotal } from "@/lib/ticket-imprime";
import { jourDeLettre, jourEtMois, jourEtMoisEnChiffres, jourIso } from "@/lib/jour";
import { libelleMotif, ecartSignale, fournisseurDeLaPiece, motDeLaPiece, nomChezLeComptable, suiteDeLaPiece, venteDeLaLigne } from "@/lib/pour-mon-comptable";
import type { AttestationDuDossier, LigneAVerifierDuDossier } from "@/server/repositories/verification-comptable";
import type { LignePourLeComptable } from "@/server/repositories/lignes-verifiees";
import { pieceDeLaLigne } from "@/server/repositories/pour-mon-comptable";
import type { AnnulationDuDossier } from "@/lib/annulations-au-registre";
import { couleurDe, nomCategorie } from "@/lib/categories-comptables";
import { correctionEnMots, rangementEnMots } from "@/lib/corriger-une-ligne";
import { enMinuscule } from "@/lib/capitale";
import type { CorrectionALire, LigneRetiree } from "@/server/repositories/lignes-a-corriger";
import type { AnnulationALire, CorrectionAffichee, LigneAVerifier, LigneRetireeALire, PieceAffichee } from "./Verification";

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
  if (l.acompteRecu) return { genre: "acompte", devis: l.acompteRecu.devis, piece: l.acompteRecu.piece, facture: l.acompteRecu.facture, total: enEuros(l.acompteRecu.montant) };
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

/** « Corrigée par Atelier Roux : 10,00 € au lieu de 100,00 €. » : par elle, son nom ne se redit pas. */
function correctionAffichee(c: CorrectionALire, entreprise: string, retenuPour: string | null): CorrectionAffichee {
  const par = c.par === "patron" ? ` par ${entreprise}` : "";
  return { phrase: `${correctionEnMots(c.mots, par)}${retenuPour ? ` Retenu pour ${retenuPour}.` : ""}`, parElle: c.par === "comptable", ou: c.ou, auChoix: c.auChoix };
}

/** Chaque ligne du dossier, prête pour `Verification`. */
export function lignesAVerifier(lignes: readonly LigneAVerifierDuDossier[], entreprise: string): LigneAVerifier[] {
  return lignes.map((l) => {
    const p = piece(l);
    const { etat, seCorrige, correction, retenuPour } = l.ecrite;
    const moins = l.justification === "ticket" ? l.ticket?.moinsQueLeTicket : null;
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
      compte: { cle: etat.cle, nom: nomCategorie(etat.cle), couleur: couleurDe(etat.cle), numero: etat.compte, intitule: etat.intitule, rangement: rangementEnMots({ nom: nomCategorie(etat.cle), compte: etat.compte }) },
      // Une TVA nulle ne se dit que là où elle se corrige.
      tva: etat.tva > 0 || (seCorrige.montant?.tva ?? null) !== null ? centimesEnEuros(etat.tva) : null,
      pourquoiMoinsDeTva: moins ? `${moins.mot}, sur ${moins.tvaTicket}` : null,
      seCorrige,
      correction: correction && correctionAffichee(correction, entreprise, retenuPour),
      piece: p,
      ouvre: venteDeLaLigne(l),
      etiquette: mot,
      ecart,
      verification: l.verification,
    };
  });
}

/** Ce que le dossier a écrit et qui n'y est plus : elle le lit, et dit si son logiciel l'a déjà. */
export function retireesALire(retirees: readonly LigneRetiree[], entreprise: string): LigneRetireeALire[] {
  return retirees.map(({ id, etat: e, correction }) => ({
    id,
    jourCourt: jourEtMoisEnChiffres(e.jour),
    // Un ticket entré seul n'a de libellé que son paiement : son fournisseur le nomme.
    libelle: e.sansLigne ? [e.tiers, enMinuscule(e.libelle)].filter(Boolean).join(", ") : e.libelle,
    couleur: couleurDe(e.cle),
    rangement: rangementEnMots({ nom: nomCategorie(e.cle), compte: e.compte }),
    montant: centimesEnEuros(e.ttc),
    correction: { phrase: `Retirée par ${entreprise}.`, parElle: false, ou: correction.ou, auChoix: correction.auChoix },
  }));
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
