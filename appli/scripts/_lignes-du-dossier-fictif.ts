// Les lignes d'un dossier comptable fictif, pour les planches de PDF
// (`apport-sur-le-pdf/exemple.ts`, `annulations-sur-le-pdf/exemple.ts`) : une
// seule façon d'en écrire une, pour qu'un champ ajouté au PDF se pose ici.
import type { LignePourLeDossier } from "../../src/server/pdf/dossier-comptable-pdf";

const base = { tvaNonLue: false, tiers: null, pieceDate: null, achat: true, facture: null, justificatif: "ticket" as const, pieceEnMots: "Ticket", ticketPerdu: false, motif: null, ecart: { genre: "inconnu" as const } };
export const ticket = (fournisseur: string, date: string, totalTtc: string, tva: string) => ({ genre: "ticket" as const, fournisseur, facture: false, date, totalTtc, tva, photo: null, photoNette: null, lignes: null });
export const l = (x: Partial<LignePourLeDossier> & { ref: string; jour: string; libelle: string; ttc: number }): LignePourLeDossier =>
  ({ sens: "sortie", ht: x.ttc, tva: 0, cle: "aClasser", compte: "471", compteTva: null, piece: null, ...base, ...x }) as LignePourLeDossier;
