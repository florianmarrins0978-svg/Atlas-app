import { chiffreLisible } from "./chiffre-saisi";
import { prixAEcrire } from "./preparation-devis";

/**
 * LES CASES D'UNE LIGNE, TELLES QUE L'ÉCRAN LES ÉCRIT — devis et facture.
 *
 * Une quantité lue en base s'écrit « 2,5 », jamais « 2.50 » ; un prix jamais
 * posé n'arrive PAS dans sa case (`prixAEcrire`).
 *
 * **Elle était écrite deux fois** : `commeALEcran` sur le devis, `enCases` sur
 * la facture, plus quatre copies du seul prix. Le refus d'un prix négatif
 * (sa demande du 17 décembre 2026, *« Un prix négatif doit être refusé et pas
 * affiché »*) remet la case sur la base par cette écriture-là, sur les deux
 * écrans : une troisième copie aurait suivi.
 */

type Cases = { quantite: string; prixUnitaire: string };

/** Un prix lu en base, écrit comme sa case l'écrit. */
export function prixEnCase(prixUnitaire: string): string {
  return prixAEcrire(chiffreLisible(prixUnitaire));
}

/**
 * Une ligne lue en base, ses cases écrites comme l'écran les écrit. Comparées
 * entre elles (`recalerLesLignes`), deux écritures différentes du même
 * chiffre se liraient comme un changement.
 */
export function ligneEnCases<L extends Cases>(l: L): L {
  return { ...l, quantite: chiffreLisible(l.quantite), prixUnitaire: prixEnCase(l.prixUnitaire) };
}

/**
 * Après un refus, les cases ENVOYÉES reprennent ce que la base garde, et
 * elles seules : une autre case de la ligne peut être en train de s'écrire,
 * et la remettre effacerait ce qu'il tape.
 *
 * L'écran compte ce qu'il tape : sans ce retour, le « -50 » refusé restait
 * dans la case et le total le comptait jusqu'au rechargement.
 */
export function casesRemisesSurLaBase<L extends Cases>(
  ligne: L,
  envoye: { quantite?: unknown; prixUnitaire?: unknown },
  enBase: Cases
): L {
  const lues = ligneEnCases(enBase);
  return {
    ...ligne,
    ...(envoye.quantite !== undefined ? { quantite: lues.quantite } : {}),
    ...(envoye.prixUnitaire !== undefined ? { prixUnitaire: lues.prixUnitaire } : {}),
  };
}
