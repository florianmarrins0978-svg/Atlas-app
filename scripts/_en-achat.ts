import { coutDAchat, type PrixAchatCandidat } from "../src/lib/prix-achat";

/**
 * Un prix d'achat tel que le chiffrage le reçoit (`prixAchatCandidats`) : son
 * coût se calcule par la règle (`coutDAchat`), selon son réglage de TVA ;
 * jamais écrit à la main, sans quoi un prix changé dans un cas garderait le
 * coût d'un autre.
 */
export function enAchat(c: Omit<PrixAchatCandidat, "cout">, regime: "assujettie" | "franchise" = "assujettie"): PrixAchatCandidat {
  return { ...c, cout: coutDAchat(c, regime) };
}
