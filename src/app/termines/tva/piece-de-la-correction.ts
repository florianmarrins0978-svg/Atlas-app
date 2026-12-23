import { centimesEnTexte } from "@/lib/dossier-du-comptable";
import { jourCourt } from "@/lib/jour";
import type { AchatCompte, CorrectionDeTva } from "@/lib/tva-des-achats";
import type { PieceCalculette } from "./TableauCalculette";

/** « corrigé le 23/12 » : sous un achat d'un mois arrêté, changé depuis. */
export const corrigeDepuis = (e: AchatCompte<unknown>["ensuite"], aujourdHui: string): string[] => (e ? [`${e.retire ? "retiré" : "corrigé"} le ${jourCourt(e.jour, aujourdHui)}`] : []);

/** Une correction à la calculette : ce qu'elle ajoute ou retire, sous chaque taux. Autoliquidée, son montant porte la TVA due, comme celui de l'achat. */
export function pieceDeLaCorrection(c: CorrectionDeTva, aujourdHui: string, laquelle: "deductible" | "autoliquidee"): PieceCalculette {
  return {
    cle: `correction|${c.achatId}`,
    nom: c.fournisseur,
    sous: [`achat du ${jourCourt(c.dateAchat, aujourdHui)}`, ...corrigeDepuis(c, aujourdHui)],
    parts: c.parts
      .filter((p) => p[laquelle] !== 0)
      .map((p) => ({ taux: p.taux, montant: p.montant === null ? null : centimesEnTexte(p.montant + (laquelle === "autoliquidee" ? p.autoliquidee : 0)), tva: centimesEnTexte(p[laquelle]) })),
  };
}
