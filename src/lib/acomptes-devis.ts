import Decimal from "decimal.js";
import { enEuros } from "./euros";
import { tauxLisible } from "./reduction-devis";

/**
 * ─── LES ACOMPTES D'UN DEVIS — sa demande du 12 septembre 2026 ─────────────
 *
 * *« Rajouter la possibilité de rajouter un acompte automatisé sur le devis,
 * un peu comme on fait pour rajouter une TVA. »* Puis, planche
 * `appli/l-acompte-sur-le-devis.html` essayée, la B choisie et quatre
 * précisions de sa main dans la soirée :
 *
 *   · *« il doit être marqué d'office »* — le taux des Réglages est déjà sur la
 *     ligne des totaux de chaque nouveau devis ;
 *   · *« si on clique sur le moins il disparaît mais reste visible dans les
 *     notes et conditions quoi qu'il arrive »* ;
 *   · *« sur les gros devis, un deuxième acompte à mi-parcours »* — et *« le
 *     3ᵉ n'est pas en fin de chantier, c'est le solde »* ;
 *   · *« oui je veux des taux cumulés ; d'office 50 % pour le 2ᵉ et 75 pour
 *     le 3ᵉ »*.
 *
 * ─── CUMULÉS, ET C'EST TOUT LE CALCUL ────────────────────────────────────────
 *
 * « 50 % » à mi-parcours ne veut pas dire « la moitié ce jour-là » : cela veut
 * dire qu'À CE MOMENT-LÀ, la moitié du devis est réglée. Ce qui tombe ce
 * jour-là est la différence avec l'acompte d'avant. Sur 2 844 € TTC, 30 → 50
 * → 75 font 853,20 €, puis 568,80 €, puis 711,00 € — et il reste 711,00 €.
 *
 * Son premier essai (30, 50, 75 lus comme des parts) rendait un reste à régler
 * de −1 564,20 € sur un devis qui partait chez un client. D'où la borne : un
 * taux cumulé ne descend JAMAIS sous celui d'avant, ni au-dessus de 100, et
 * le reste n'est jamais négatif.
 *
 * ─── UNE SEULE RÈGLE, TROIS LECTEURS ─────────────────────────────────────────
 *
 * L'écran du devis, le dépôt qui revalide ce que l'écran renvoie, et le PDF que
 * le client garde lisent tous ce fichier. Recalculer sur le papier aurait fait
 * une seconde implémentation, donc un jour deux résultats (`CLAUDE.md` §3).
 */

/**
 * Ce que porte un acompte en base : son rang, son taux CUMULÉ, et le moment
 * qu'il a écrit lui-même quand il en a écrit un (`momentAcompte`).
 */
export type AcompteDevis = { rang: number; tauxCumule: string; moment?: string | null };

/**
 * Le moment de chaque acompte, dans l'ordre où ils tombent.
 *
 * **La fin du chantier n'y est pas, et c'est sa correction :** *« le 3ᵉ acompte
 * n'est pas en fin de chantier, c'est le solde »*. Ce qui reste après le
 * dernier acompte est le reste à régler, jamais un acompte de plus.
 */
export const MOMENTS_ACOMPTE = ["à la signature", "à mi-parcours", "à l'avancement"] as const;

/**
 * **Au-delà du troisième, le mot est le sien** : sa réponse du 20 décembre
 * 2026 sur la planche « Terminés et le quatrième » (`appli/soignee/
 * acomptes-termines-et-quatrieme.html`), *« La B »*, après *« aucune limite
 * d'acompte »* (19 décembre). Les trois moments ne nomment pas un quatrième,
 * et on n'invente pas de mot : il écrit le sien (« à la pose des fenêtres »).
 */
export function acompteDemandeSonMot(rang: number): boolean {
  return rang > MOMENTS_ACOMPTE.length;
}

/** Son mot, tel qu'il le tape : la colonne en garde 60 signes au plus (migration 0239). */
export const MOMENT_ECRIT_MAX = 60;

/** Ce que l'écran et le dépôt disent quand son mot manque : il n'y en a pas d'office. */
export const REFUS_DU_MOMENT = "Écrivez quand il est versé, par exemple « à la pose des fenêtres ».";

/** Son mot lu : les espaces resserrés ; vide ou trop long, ce n'est pas un mot. */
export function momentEcritLu(saisie: string | null | undefined): string | null {
  const propre = String(saisie ?? "").replace(/\s+/g, " ").trim();
  return propre.length > 0 && propre.length <= MOMENT_ECRIT_MAX ? propre : null;
}

/**
 * Ses valeurs d'office, cumulées. Le premier vient des Réglages (`null` ici) ;
 * *« d'office 50 % pour le 2ᵉ et 75 pour le 3ᵉ »*.
 */
export const TAUX_CUMULES_D_OFFICE: readonly (string | null)[] = [null, "50", "75"];

/**
 * Le moment d'un acompte : le mot qu'il a écrit, sinon celui de son rang.
 * **Son mot suit son acompte** : retirer un acompte d'avant fait remonter les
 * suivants d'un rang (`ecrireAcomptes`), et le sien garde ce qu'il a écrit.
 * Un rang au-delà du troisième sans mot, la base le refuse (migration 0239) ;
 * l'aperçu des Réglages n'en a pas. Le rang borné rend la fonction totale.
 */
export function momentAcompte(rang: number, moment?: string | null): string {
  return moment ?? MOMENTS_ACOMPTE[Math.min(Math.max(rang, 1), MOMENTS_ACOMPTE.length) - 1];
}

/**
 * Un taux tel qu'il est tapé : nombre entre 0 et 100, deux décimales — la
 * colonne est `numeric(5,2)`. `null` : ce n'est pas un taux.
 */
export function tauxCumuleValide(valeur: unknown): string | null {
  if (valeur === null || valeur === undefined || valeur === "") return null;
  const brut = typeof valeur === "number" ? String(valeur) : String(valeur).replace(",", ".").trim();
  if (!/^\d+(\.\d+)?$/.test(brut)) return null;
  const n = new Decimal(brut);
  if (n.greaterThan(100)) return "100";
  return n.toDecimalPlaces(2).toString();
}

/**
 * Les taux cumulés BORNÉS, dans l'ordre des rangs : chacun au moins celui
 * d'avant, au plus 100. C'est ce que l'écran affiche, ce que le dépôt écrit et
 * ce que le PDF imprime — le taux brut d'un champ n'atteint jamais le papier.
 */
export function tauxCumulesBornes(acomptes: readonly AcompteDevis[]): string[] {
  const tries = [...acomptes].sort((a, b) => a.rang - b.rang);
  let plancher = new Decimal(0);
  return tries.map((a) => {
    const brut = new Decimal(tauxCumuleValide(a.tauxCumule) ?? "0");
    const borne = Decimal.min(100, Decimal.max(plancher, brut));
    plancher = borne;
    return borne.toDecimalPlaces(2).toString();
  });
}

export type LigneAcompte = {
  rang: number;
  moment: string;
  /** Le taux cumulé, borné, tel qu'il s'écrit (« 50 »). */
  tauxCumule: string;
  /** Ce qui tombe CE jour-là : la différence avec l'acompte d'avant. */
  montant: string;
};

export type EcheancierDevis = {
  lignes: LigneAcompte[];
  /** Ce qui manque pour arriver à 100 % — jamais négatif. */
  reste: string;
  /** « Reste à régler après acompte », au pluriel dès le deuxième. */
  libelleReste: string;
  /**
   * Un solde tombe à la réception de la facture : le dernier taux cumulé
   * n'atteint pas 100 %. Il se lit sur le TAUX, jamais sur le reste : l'aperçu
   * des Réglages n'a pas de total, et un reste de 0,00 € y effaçait le solde.
   */
  soldeAReception: boolean;
};

/**
 * L'échéancier d'un devis : une ligne par acompte avec ce qui tombe ce jour-là,
 * et le reste à régler. Sans acompte, aucune ligne et tout le TTC en reste.
 */
export function echeancierDevis(
  acomptes: readonly AcompteDevis[],
  totalTtc: string | number
): EcheancierDevis {
  const ttc = new Decimal(totalTtc || 0);
  const cumules = tauxCumulesBornes(acomptes);
  const tries = [...acomptes].sort((a, b) => a.rang - b.rang);
  let dejaVerse = new Decimal(0);
  const lignes = cumules.map((taux, i) => {
    // Le montant se calcule sur le cumul, puis on retire ce qui a déjà été
    // versé : les centimes résiduels tombent ainsi sur le dernier acompte, et
    // la somme des acomptes plus le reste vaut EXACTEMENT le TTC.
    const cumuleEnEuros = ttc.times(taux).dividedBy(100).toDecimalPlaces(2);
    const montant = cumuleEnEuros.minus(dejaVerse);
    dejaVerse = cumuleEnEuros;
    return {
      rang: tries[i].rang,
      moment: momentAcompte(tries[i].rang, tries[i].moment),
      tauxCumule: tauxLisible(taux),
      montant: montant.toFixed(2),
    };
  });
  const reste = Decimal.max(0, ttc.minus(dejaVerse)).toFixed(2);
  const dernierTaux = cumules.length ? cumules[cumules.length - 1] : "0";
  return {
    lignes,
    reste,
    libelleReste: `Reste à régler après acompte${lignes.length > 1 ? "s" : ""}`,
    soldeAReception: new Decimal(dernierTaux).lessThan(100),
  };
}

/**
 * Le libellé d'une ligne d'acompte dans les TOTAUX — écran et papier.
 *
 * Le premier dit son taux tout court : « Acompte 30 % à la signature » ; les
 * suivants « Acompte à mi-parcours 50 % ». Sa correction du 13 septembre 2026 :
 * *« enlève les parenthèses »* — le « (50 % réglés) » qui expliquait le cumul
 * est parti ; le chiffre est cumulé, et c'est tout.
 */
export function libelleLigneAcompte(ligne: LigneAcompte): string {
  return ligne.rang === 1
    ? `Acompte ${ligne.tauxCumule} % ${ligne.moment}`
    : `Acompte ${ligne.moment} ${ligne.tauxCumule} %`;
}

/**
 * Les phrases des notes et conditions — **la B de sa planche « Remise, main
 * d'œuvre, conditions », choisie le 14 septembre 2026** : le mode de règlement
 * en une phrase, un montant à régler par acompte, le solde restant.
 *
 *     Mode de règlement : 30 % à la signature, 50 % à mi-parcours, solde à réception de la facture.
 *     Montant à régler à la signature : 853,20 €
 *     Montant à régler à mi-parcours : 568,80 €
 *     Solde restant à régler : 1 422,00 €
 *
 * Elles écrivaient « Acompte de 30 % à la signature, soit 853,20 €. » — la
 * rédaction de sa planche des acomptes (12 septembre au soir), retenue au §348
 * sans le lui dire ; devant les deux, il a tranché : *« les conditions sous le
 * devis ne sont pas les bonnes »*, puis « B ». Les taux restent CUMULÉS, comme
 * sur la ligne des totaux ; ce qui s'écrit en euros est ce qui tombe ce
 * jour-là. Réglé à 100 %, ni « solde à réception » ni ligne de solde : il n'y
 * en a pas. Sans acompte posé, rien — la phrase du réglage vit dans
 * `lignesConditionsDevis`, avec la même rédaction.
 */
export function modeDeReglement(echeancier: EcheancierDevis): string | null {
  if (echeancier.lignes.length === 0) return null;
  const etapes = echeancier.lignes.map((l) => `${l.tauxCumule} % ${l.moment}`);
  return `Mode de règlement : ${etapes.join(", ")}${echeancier.soldeAReception ? ", solde à réception de la facture" : ""}.`;
}

export function phrasesAcomptes(echeancier: EcheancierDevis): string[] {
  if (echeancier.lignes.length === 0) return [];
  return [
    modeDeReglement(echeancier) as string,
    ...echeancier.lignes.map((l) => `Montant à régler ${l.moment} : ${enEuros(l.montant)}`),
    ...(echeancier.soldeAReception ? [`Solde restant à régler : ${enEuros(echeancier.reste)}`] : []),
  ];
}

/**
 * Les phrases du RÉGLAGE seul, quand le devis n'a pas d'échéancier à lui :
 * l'aperçu des Réglages, un devis parti avant les acomptes posés, une facture
 * née sans devis. **Ce sont celles de l'échéancier**, d'un acompte au taux du
 * réglage : la phrase du réglage avait sa propre rédaction, et elle disait « à
 * la commande » quand l'échéancier disait « à la signature », « 33.33 % » pour
 * « 33,33 % », un acompte arrondi autrement (16 décembre 2026, sa décision :
 * *« on garde à la signature »*).
 *
 * Sans total, le mode seul : un montant inventé à cet endroit finirait imprimé.
 */
export function phrasesDuReglage(
  tauxReglage: string | number | null | undefined,
  totalTtc?: string
): string[] {
  const acompte = acompteDOffice(tauxReglage);
  if (!acompte) return [];
  const echeancier = echeancierDevis([acompte], totalTtc ?? "0");
  if (totalTtc !== undefined) return phrasesAcomptes(echeancier);
  const mode = modeDeReglement(echeancier);
  return mode ? [mode] : [];
}

/**
 * Ce que l'échéancier d'UN devis dit sous ses notes.
 *
 * **Retirer l'acompte le retire aussi des notes — sa décision du 7 octobre
 * 2026**, qui remplace celle du 12 septembre (*« reste visible dans les notes
 * et conditions quoi qu'il arrive »*). Devant un devis dont il avait retiré la
 * ligne, le papier demandait encore 30 % à la commande : le client aurait signé
 * l'acompte que l'écran disait parti. Il a demandé d'abord si la loi l'impose ;
 * elle ne l'impose pas (les modalités de paiement, oui, et le délai et les
 * moyens les portent), donc *« si je décide de pas en mettre ça doit
 * disparaître »*.
 *
 * **Un devis PARTI lit sa propre condition** (`undefined` laisse
 * `lignesConditionsDevis` lire `acomptePourcent`) : c'est ce que le client a
 * reçu, et un devis envoyé ne change plus. L'envoi efface cette condition
 * quand aucun acompte n'est posé (`envoyerDevis`) ; les devis partis avant la
 * migration 0088, sans ligne d'acompte et la phrase imprimée, la gardent.
 */
export function phrasesAcomptesDuDevis(
  statut: "brouillon" | "envoye",
  acomptes: readonly AcompteDevis[],
  totalTtc: string | number
): string[] | undefined {
  if (statut === "envoye" && acomptes.length === 0) return undefined;
  return phrasesAcomptes(echeancierDevis(acomptes, totalTtc));
}

/**
 * Le rang et le taux que « + Ajouter un acompte » pose.
 *
 * Le rang suivant, et sa valeur d'office — jamais sous le cumul d'avant : un
 * premier acompte monté à 60 fait proposer 60, pas 50. `null` quand le devis
 * est déjà réglé à 100 % : aucune autre limite (19 décembre 2026).
 *
 * **Au-delà du troisième, la moitié du chemin vers 100, au 5 du dessus** :
 * 75 fait proposer 90, la valeur de la planche qu'il a choisie le 20 décembre
 * 2026 ; 90 fait proposer 95. Ses valeurs d'office s'arrêtent au troisième, et
 * reprendre le cumul d'avant proposerait un acompte de 0 €. Il se tape autre.
 */
export function acompteSuivantPropose(
  acomptes: readonly AcompteDevis[],
  tauxReglage: string | number | null | undefined
): AcompteDevis | null {
  const cumules = tauxCumulesBornes(acomptes);
  const precedent = cumules.length ? cumules[cumules.length - 1] : "0";
  if (new Decimal(precedent).greaterThanOrEqualTo(100)) return null;
  const rang = acomptes.length + 1;
  const dOffice = acompteDemandeSonMot(rang)
    ? new Decimal(precedent).plus(100).dividedBy(2).dividedBy(5).ceil().times(5).toString()
    : (TAUX_CUMULES_D_OFFICE[rang - 1] ?? tauxCumuleValide(tauxReglage) ?? "30");
  const taux = Decimal.min(100, Decimal.max(precedent, dOffice)).toDecimalPlaces(2).toString();
  return { rang, tauxCumule: taux };
}

/**
 * Ce que porte un devis neuf : le taux des Réglages, d'office — ou rien quand
 * l'artisan n'a pas réglé d'acompte. C'est le « marqué d'office » de sa
 * décision, et le seul endroit qui décide de ce qui naît avec le devis.
 */
export function acompteDOffice(tauxReglage: string | number | null | undefined): AcompteDevis | null {
  const taux = tauxCumuleValide(tauxReglage);
  return taux === null || new Decimal(taux).isZero() ? null : { rang: 1, tauxCumule: taux };
}
