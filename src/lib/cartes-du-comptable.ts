import { motAccorde } from "./accord";
import { motDesPieces } from "./achat-tva";
import { enCapitale } from "./capitale";
import { nomCategorie } from "./categories-comptables";
import { centimesEnEuros } from "./euros";
import { jourEtMois } from "./jour";
import { changementsEnMots, dernieresMains, type DerniereMain, type EtatEcrit, type Rectification } from "./rectifications";

/**
 * « CLAIRE MARTIN A CORRIGÉ 1 TICKET », en tête de Mes dossiers (son choix A du
 * 23 décembre 2026) : ce que sa comptable a changé dans un dossier arrêté, dit
 * au patron, et ce qu'il peut remettre comme avant.
 *
 * La carte reste jusqu'au prochain arrêt : elle parle de ce que le dossier
 * suivant va écrire, ou de fichiers que personne n'a encore emportés.
 */

/** La pièce derrière une correction, à montrer d'un appui ; `fichier` : elle n'en a pas gardé. */
export type PieceCorrigee = { achatId: string; facture: boolean; fichier: "photo" | "pdf" | null };

export type CorrectionDuComptable = {
  /** L'entrée du dossier : c'est elle que « Remettre comme avant » reprend. */
  ligneId: string;
  titre: string;
  mots: string[];
  piece: PieceCorrigee | null;
  /** « Remis à 148,00 €. », ce qui se dit une fois remise. */
  remise: string;
};

export type CarteDuComptable = { dossierId: string; titre: string; par: string; corrections: CorrectionDuComptable[] };

type Corrigee = DerniereMain & { avant: EtatEcrit; apres: EtatEcrit; comptable: string };

/** Seul le compte de la catégorie a changé, numéro ou intitulé : une fois pour toutes ses lignes, et non ligne par ligne. */
const parSonCompteSeul = ({ avant, apres }: Corrigee) =>
  avant.cle === apres.cle && changementsEnMots({ ...avant, compte: apres.compte, intitule: apres.intitule }, apres).length === 0;

export function cartesDuComptable(toutes: readonly Rectification[], dernierArret: Date, pieces: ReadonlyMap<string, Omit<PieceCorrigee, "achatId">>): CarteDuComptable[] {
  const corrigees = dernieresMains(toutes)
    // Un achat payé dans un autre dossier laisse sa trace dans les deux : c'est l'achat qui se dit, son paiement le suit.
    .filter((m): m is Corrigee => m.comptable !== null && m.avant !== null && m.apres !== null && m.apres.cle !== "fournisseurs" && m.faiteLe > dernierArret)
    .sort((a, b) => b.faiteLe.getTime() - a.faiteLe.getTime());
  const cartes = new Map<string, { dossierId: string; par: string; corrigees: Corrigee[] }>();
  for (const m of corrigees) {
    const cle = `${m.dossierId}:${m.comptable}`;
    const carte = cartes.get(cle) ?? { dossierId: m.dossierId, par: m.comptable, corrigees: [] };
    cartes.set(cle, { ...carte, corrigees: [...carte.corrigees, m] });
  }
  return [...cartes.values()].map(({ dossierId, par, corrigees }) => {
    const comptes = new Map(corrigees.filter(parSonCompteSeul).map((m) => [m.apres.cle, m]));
    const lignes = corrigees.filter((m) => !parSonCompteSeul(m));
    const deLaPiece = (m: Corrigee): PieceCorrigee | null => {
      const achatId = m.apres.achat?.id;
      const piece = achatId === undefined ? undefined : pieces.get(achatId);
      return achatId !== undefined && piece ? { achatId, ...piece } : null;
    };
    const corrections = [
      ...lignes.map((m) => ({
        ligneId: idDeLaLigne(m),
        titre: `${m.apres.tiers ?? m.apres.libelle}, ${jourEtMois(m.apres.pieceDate ?? m.apres.jour)}`,
        mots: changementsEnMots(m.avant, m.apres).map(enCapitale),
        piece: deLaPiece(m),
        remise: m.avant.ttc === m.apres.ttc ? "Remis comme avant." : `Remis à ${centimesEnEuros(m.avant.ttc)}.`,
      })),
      ...[...comptes.values()].map((m) => ({
        ligneId: idDeLaLigne(m),
        titre: nomCategorie(m.apres.cle),
        mots: changementsEnMots(m.avant, m.apres).map(enCapitale),
        piece: null,
        remise: "Remis comme avant.",
      })),
    ];
    return { dossierId, par, corrections, titre: `${enCapitale(par)} a corrigé ${combien(corrections, lignes.length, comptes.size)}` };
  });
}

/** « 1 ticket », « 2 pièces » ; « lignes » dès qu'une correction n'a pas de pièce, « comptes » s'il n'y a qu'eux. */
function combien(corrections: readonly CorrectionDuComptable[], lignes: number, comptes: number): string {
  const n = lignes + comptes;
  const pieces = corrections.flatMap((c) => c.piece ?? []);
  const mot = lignes === 0 ? "compte" : pieces.length === n ? motDesPieces(pieces).mot : "ligne";
  return `${n} ${motAccorde(n, mot, `${mot}s`)}`;
}

const idDeLaLigne = (m: DerniereMain) => (m.mouvementId ?? m.achatId)!;
