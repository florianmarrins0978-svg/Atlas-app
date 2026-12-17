import Decimal from "decimal.js";
import { montantLu } from "./import-tarifs";

/**
 * LA MAIN D'ŒUVRE SUR LE DEVIS — la A, sa réponse du 13 octobre 2026.
 *
 * *« Dire main d'œuvre 500 € et que ça s'additionne comme une tâche normale,
 * pour les lignes TVA à 10 et TVA à 20. »* Planche
 * `appli/devis-main-d-oeuvre-par-tva.html`. La main d'œuvre est une LIGNE du
 * devis, posée par « + Main d'œuvre » dans sa catégorie de TVA : elle compte au
 * sous-total, à la TVA de son taux et au TTC, comme toute ligne.
 *
 * **« dont main d'œuvre HT », sous le total, n'est plus tapé : il se CALCULE**
 * (`mainDoeuvreDesLignes`), la somme de ces lignes. C'est ce qu'un client
 * demande pour son crédit d'impôt. La lecture B du 12 septembre (un montant
 * tapé à part, déjà compris dans les lignes) reste sur la FACTURE, dont la page
 * « Remplir la facture » le saisit encore (`montantMainDoeuvreValide`).
 */
export const LIBELLE_MAIN_DOEUVRE = "dont main d’œuvre HT";

/**
 * Le libellé d'une ligne de main d'œuvre à sa naissance. Il le change au doigt
 * (« Main d'œuvre plantation ») : c'est le drapeau de la ligne qui la
 * reconnaît, jamais ce texte.
 */
export const LIBELLE_LIGNE_MAIN_DOEUVRE = "Main d’œuvre";

/**
 * « dont main d'œuvre HT » : la somme des lignes de main d'œuvre, ou `null`
 * quand il n'y en a pas (ou qu'elles ne valent rien encore). Une ligne
 * « dont main d'œuvre 0,00 € » n'apprendrait rien au client.
 *
 * **La même fonction sert à l'écran et au dépôt** (`CLAUDE.md` §3) : l'écran
 * l'appelle sur les lignes qu'il affiche, le dépôt sur celles qu'il fige.
 */
export function mainDoeuvreDesLignes(
  lignes: readonly { mainDoeuvre?: boolean | null; montant: string | number; partMainDoeuvre?: string | number | null }[]
): string | null {
  const somme = lignes.reduce((s, l) => s.plus(mainDoeuvreDeLaLigne(l)), new Decimal(0));
  return somme.greaterThan(0) ? somme.toDecimalPlaces(2).toFixed(2) : null;
}

/**
 * Ce qu'une ligne porte de main d'œuvre : toute la ligne quand elle EST la main
 * d'œuvre (migration 0130), sinon la part répartie sur ce travail (migration
 * 0155, la feuille du 1er novembre 2026).
 *
 * **Jamais plus que la ligne** : il peut baisser son prix après coup, et
 * « dont » ne doit pas annoncer plus de main d'œuvre que le travail ne coûte.
 * Une part négative ou illisible ne vaut rien.
 */
export function mainDoeuvreDeLaLigne(l: {
  mainDoeuvre?: boolean | null;
  montant: string | number;
  partMainDoeuvre?: string | number | null;
}): Decimal {
  const montant = lisible(l.montant);
  if (l.mainDoeuvre === true) return montant;
  const part = Decimal.max(0, lisible(l.partMainDoeuvre));
  return Decimal.min(part, Decimal.max(0, montant));
}

function lisible(v: string | number | null | undefined): Decimal {
  try {
    return new Decimal(String(v ?? "0") || "0");
  } catch {
    return new Decimal(0);
  }
}

/**
 * Le montant tel qu'il a été tapé, ramené à une valeur sûre — ou `null`, qui
 * veut dire « pas de ligne ».
 *
 * **Borné au total HT des lignes** : « dont » ne peut pas dépasser le tout. Un
 * doigt qui tape 4 500 pour 450 se voit ramené au brut plutôt que refusé sans
 * un mot — le même choix que la remise (`pourcentValide`). Zéro ou négatif
 * vaut « aucune » : une ligne « dont main d'œuvre 0,00 € » n'apprend rien.
 *
 * **SANS LIGNE CHIFFRÉE, LE MONTANT SE GARDE TEL QUEL — 14 septembre 2026.**
 * La première version rendait `null` dès que le brut était nul : *« je mets le
 * prix, elle s'efface toute seule »* — il avait ouvert la ligne sur un devis
 * encore vide, et son chiffre partait sans un mot. Un total de zéro n'est pas
 * un plafond, c'est l'absence de plafond : rien à borner encore. La borne se
 * pose dès que des lignes existent, ici comme à la régénération du brouillon.
 */
export function montantMainDoeuvreValide(valeur: unknown, brutHt: string | number): string | null {
  // **Lu par LA lecture d'un montant** (`montantLu`, 17 décembre 2026) : ce
  // montant avait son expression à lui, qui ne lisait pas « 450 € ». Ce qui
  // ne se lit pas vaut « aucune » ici ; la facture dit pourquoi elle le refuse
  // avant d'arriver là (`majMainDoeuvreDeFacture`).
  const lu = montantLu(String(valeur ?? ""));
  if (lu === null) return null;
  const n = new Decimal(lu);
  const plafond = new Decimal(String(brutHt));
  if (plafond.lessThanOrEqualTo(0)) return n.toDecimalPlaces(2).toFixed(2);
  return (n.greaterThan(plafond) ? plafond : n).toDecimalPlaces(2).toFixed(2);
}

/**
 * « dont main d'œuvre HT » d'une FACTURE après qu'une main d'œuvre s'y est
 * ajoutée par sa feuille (planche `appli/soignee/facture.html`, 4 novembre
 * 2026) : l'ancien montant, plus la ligne posée, bornés comme une saisie.
 *
 * **Pourquoi une addition, et non la somme des lignes comme sur le devis.**
 * `lignes_facture` ne porte pas le drapeau de la main d'œuvre (§459) : la
 * facture ne sait pas reconnaître ses lignes de main d'œuvre, et son « dont »
 * reste le montant gardé de la lecture B, repris du devis puis retouchable.
 * La feuille y ajoute ce qu'elle vient de poser, au moment où elle le pose.
 *
 * **Une ligne à chiffrer n'y change rien** (`ajoutee` nul) : son prix n'existe
 * pas encore, et un chiffre d'office s'imprimerait chez le client.
 */
export function mainDoeuvreApresUnAjout(
  ancienne: string | null,
  ajoutee: string | null,
  brutHt: string | number
): string | null {
  if (ajoutee === null) return ancienne;
  return montantMainDoeuvreValide(lisible(ancienne).plus(lisible(ajoutee)).toFixed(2), brutHt);
}
