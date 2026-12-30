import { enEuros } from "./euros";
import {
  pourcentValide,
  tauxLisible,
  tauxTvaValide,
  totauxAvecReduction,
  type LigneRemisable,
} from "./reduction-devis";
import { HAUSSE_REFUSEE, lireTauxDeHausse, prixAugmente } from "./hausse-du-devis";
import { prixBarre, prixDonneTtc, sourceDeLaHausse, tauxDAchat, TVA_A_CHOISIR } from "./prix-achat";
import { lireUnMontantTape } from "./import-tarifs";

/**
 * ─── CE QUE LES FEUILLES DE LA TVA ET DE LA REMISE ACCEPTENT, ET MONTRENT ───
 *
 * Nées sur le devis le 1er novembre 2026 (sa réponse *« TVA, acompte, remise,
 * je dois pouvoir écrire ce que je veux »*), reprises par la facture le
 * 4 novembre : *« le bouton ma TVA, main d'œuvre, est le même qu'à
 * l'ancienne »*. Deux écrans montent la même feuille ; ce qu'elle lit et ce
 * qu'elle annonce vit ici, une seule fois, sans quoi le premier ajustement
 * n'irait que sur l'un des deux (`CLAUDE.md` §3).
 *
 * **Les jugements sont ceux que le serveur oppose ensuite** (`tauxTvaValide`,
 * `pourcentValide`) et l'aperçu passe par `totauxAvecReduction`, la règle des
 * totaux : le chiffre montré avant d'appliquer est celui qui sera posé.
 */

/**
 * Ce qu'une feuille lit dans sa grande case : un chiffre propre (un taux, ou
 * un prix depuis la feuille d'un prix), ou ce qui ne va pas, en mots.
 */
export type LectureDeLaCase = { valeur: string } | { refus: string };

/** Ce que l'ajout produira, montré avant d'ajouter. */
export type ApercuDuTaux = {
  calcul: string;
  montant: string;
  dessous?: string;
};

/** La pièce où la TVA s'ajoute, telle que la phrase du refus la nomme. */
export type PieceDeLaTva = "ce devis" | "cette facture";

/**
 * Le taux d'une TVA à ajouter. **Un taux déjà ouvert se refuse** : deux
 * catégories au même taux couperaient une seule TVA en deux tableaux.
 * `dejaOuverts` porte les taux des catégories (`tauxDeLaLigne`, deux décimales).
 */
export function lireUneTva(saisie: string, dejaOuverts: readonly string[], piece: PieceDeLaTva): LectureDeLaCase {
  const taux = tauxTvaValide(saisie);
  if (taux === null) return { refus: "Écrivez un taux, par exemple 10." };
  if (dejaOuverts.includes(taux)) return { refus: `Une TVA à ${tauxLisible(taux)} % est déjà sur ${piece}.` };
  return { valeur: taux };
}

/** Le pourcentage d'une remise. Zéro n'en est pas une (`pourcentValide`). */
export function lireUneRemise(saisie: string): LectureDeLaCase {
  const taux = pourcentValide(saisie);
  return taux === null ? { refus: "Écrivez un pourcentage au-dessus de zéro, par exemple 5." } : { valeur: taux };
}

/**
 * Ce que la remise retire, avant d'être posée : les lignes de la pièce, la
 * remise en plus, par la règle de ses totaux. Ce qui ne la reçoit pas (un
 * travail en plus d'une facture) n'y entre pas, puisque la règle l'écarte.
 */
export function apercuDeLaRemise(
  lignes: readonly LigneRemisable[],
  tauxDuDocument: string,
  taux: string
): ApercuDuTaux {
  const avec = totauxAvecReduction(lignes, tauxDuDocument, taux);
  const retire = Number(avec.brutHt) - Number(avec.totalHt);
  return {
    calcul: `${tauxLisible(taux)} % de ${enEuros(avec.brutHt)} HT`,
    montant: `− ${enEuros(retire)}`,
    dessous: `Total HT après remise : ${enEuros(avec.totalHt)}`,
  };
}

/** Ses trois hausses, dans ses mots (« on rajoute 5, 10, 15 % ») : les raccourcis de la feuille, la première posée d'office. */
export const HAUSSES_PROPOSEES = ["5", "10", "15"] as const;

/**
 * La hausse de tous ses prix chez un fournisseur, sa demande du 26 décembre
 * 2026 : *« si tous les ans, au lieu de changer à chaque fois les prix 1 à 1,
 * on rajoute 5, 10, 15 % en plus sur l'ensemble des prix »*. Le taux se lit
 * comme celui d'un devis repris (`lireTauxDeHausse`), refusé par sa phrase, et une case vide n'est
 * pas une hausse : le bouton se tait jusqu'à un chiffre.
 */
export function lireUneHausse(saisie: string): LectureDeLaCase {
  const taux = lireTauxDeHausse(saisie);
  return taux === null || taux === 0 ? { refus: HAUSSE_REFUSEE } : { valeur: String(taux) };
}

/**
 * Ce que la hausse fera, montré avant : le premier de ses prix, augmenté par
 * la règle que le serveur appliquera (`prixAugmente`, au centime le plus
 * proche), et combien en tout. `null` sans aucun prix à augmenter.
 */
export function apercuDeLaHausse(prix: readonly { nom: string; prixHt: string }[], taux: string): ApercuDuTaux | null {
  const exemple = prix[0];
  if (!exemple) return null;
  return {
    calcul: `${exemple.nom}, ${enEuros(exemple.prixHt)} devient`,
    montant: enEuros(prixAugmente(exemple.prixHt, Number(taux))),
    dessous: prix.length > 1 ? `Et ainsi de ses ${prix.length} prix, au centime le plus proche.` : "Au centime le plus proche.",
  };
}

/**
 * Un prix tel que la hausse le laissera, montré pendant que « Annuler » est là
 * (rien n'est écrit avant, `useRetraits`) : les règles que le serveur écrira
 * ensuite (`augmenterLesPrix`), le montant au centime, l'ancien barré, la
 * source. Ce qu'il voit pendant six secondes est ce qui restera.
 */
export function apresLaHausse<T extends { prixHt: string; prixAvant: string | null; prixTtc: string | null; source: string }>(p: T, taux: string, jour: string): T {
  const prixHt = prixAugmente(p.prixHt, Number(taux));
  // Le TTC d'une étiquette ne tient plus : le prix augmenté est un hors taxes.
  return { ...p, prixHt, prixAvant: prixBarre(p.prixHt, prixHt), prixTtc: null, source: sourceDeLaHausse(taux, jour) };
}

/**
 * Un prix tapé dans la grande case (changer un prix, le prix d'une étiquette) :
 * la règle de tous les prix tapés (`lireUnMontantTape`), que l'action rejoue.
 * Une case vide n'est pas un prix : le bouton se tait jusqu'à un chiffre.
 */
export function lireUnPrix(saisie: string): LectureDeLaCase {
  const lu = lireUnMontantTape(saisie, "un prix");
  if (!lu.ok) return { refus: lu.raison };
  return lu.montant === null ? { refus: "Tapez son prix hors taxes." } : { valeur: lu.montant };
}

/**
 * Ce qu'une feuille de prix envoie : le hors taxes tapé dans la case, ou le
 * TTC qu'elle tient (le prix d'une étiquette touché, le TTC gardé d'un prix),
 * que la case montre ramené à sa TVA.
 */
export type PrixDeLaFeuille = { ht: string } | { ttc: string };

/** Ce que la feuille envoie : le TTC qu'elle tient s'il en tient un, sinon le hors taxes de la case. */
export function prixEnvoye(caseLue: string, ttcTenu: string | null): PrixDeLaFeuille {
  return ttcTenu === null ? { ht: caseLue } : { ttc: ttcTenu };
}

/** Le refus d'un TTC sans TVA : il ne se ramène à aucun hors taxes. */
export const TTC_SANS_TVA = "Sa TVA d’abord : le prix de l’étiquette est TTC.";

/**
 * Le prix et sa TVA tels qu'ils s'écrivent en base, ou le refus à lui dire :
 * la feuille construit l'envoi, l'action le relit avec la même règle. Un TTC
 * donne son hors taxes et se garde (`prixDonneTtc`) ; un hors taxes, aucun TTC.
 */
export function lirePrixEtTva(
  prix: PrixDeLaFeuille,
  taux: string | null
): { prixHt: string; prixTtc: string | null; tauxTva: string | null } | { refus: string } {
  const tauxTva = taux === null ? null : tauxDAchat(taux);
  if (taux !== null && tauxTva === null) return { refus: TVA_A_CHOISIR };
  const lu = lireUnPrix("ttc" in prix ? prix.ttc : prix.ht);
  if ("refus" in lu) return { refus: lu.refus };
  if (!("ttc" in prix)) return { prixHt: lu.valeur, prixTtc: null, tauxTva };
  if (tauxTva === null) return { refus: TTC_SANS_TVA };
  return { ...prixDonneTtc(lu.valeur, tauxTva), tauxTva };
}
