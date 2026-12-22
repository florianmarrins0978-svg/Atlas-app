import Decimal from "decimal.js";
import { enCapitale } from "./capitale";
import { enEuros } from "./euros";
import { jourNumerique } from "./jour";
import { echeancierDevis, type AcompteDevis } from "./acomptes-devis";
import { lireUnMontantTape } from "./import-tarifs";

/**
 * ─── LES ACOMPTES REÇUS SUR LA FACTURE — sa planche du 14 septembre 2026 ────
 *
 * *« Chaque montant perçu avant la fin du chantier est un acompte. »* Sur la
 * facture, chaque règlement reçu prend donc son rang : « Acompte 30 % » pour
 * le premier — le taux du devis —, « Acompte 50 % » pour le deuxième si le
 * devis en prévoyait un, puis « Acompte » tout court. Sous le Total TTC,
 * chaque acompte a sa ligne ; leur somme, qui ne s'écrit pas, se déduit du
 * net à payer. Dans les notes, « Montants versés : chèque n° 1806028 du
 * 02/09/2026, 522,23 € ; virement du 14/09/2026, 25,00 €. » — le moyen, le
 * numéro, la date, le montant, et jamais le mot « acompte ».
 *
 * Tout ici est pur : l'écran de la facture et le PDF appellent ces fonctions,
 * aucun des deux ne les recopie (`CLAUDE.md` §3).
 */

/**
 * **« Avance immédiate »** (migration 0180) : le versement de l'Urssaf, noté
 * par la relève de la demande de paiement (`releverLesDemandes`), jamais
 * proposé au doigt. L'Urssaf verse toute la facture ; l'attestation fiscale ne
 * le compte pas comme payé par le client (`acquitteDansLAnnee`).
 */
export type MoyenDePaiement = "virement" | "cheque" | "especes" | "carte" | "avance_immediate" | "autre";

/** Les moyens qu'il choisit d'un doigt, dans l'ordre de la planche. */
export const MOYENS_PROPOSES = ["cheque", "virement", "especes", "carte"] as const satisfies readonly MoyenDePaiement[];
export type MoyenPropose = (typeof MOYENS_PROPOSES)[number];

/** Un moyen qui a sa tuile et son dessin (`TuilesDuMoyen`). */
export function estUnMoyenPropose(m: unknown): m is MoyenPropose {
  return (MOYENS_PROPOSES as readonly unknown[]).includes(m);
}

/**
 * Le moyen venu d'une tuile, ou son refus quand ce n'est pas l'une des quatre :
 * la base lèverait sur un moyen inconnu, et un moyen absent s'écrirait sans un
 * mot. Toute porte où il touche une tuile le passe ici.
 */
export function lireLeMoyenTouche(m: unknown): { ok: true; moyen: MoyenPropose } | { ok: false; raison: string } {
  return estUnMoyenPropose(m) ? { ok: true, moyen: m } : { ok: false, raison: "Choisissez comment le client a payé." };
}

/** Le même refus, pour une porte qui l'enchaîne à d'autres. */
export function refusDuMoyenTouche(m: unknown): string | null {
  const lu = lireLeMoyenTouche(m);
  return lu.ok ? null : lu.raison;
}

export const LIBELLES_MOYEN: Record<MoyenDePaiement, string> = {
  cheque: "chèque",
  virement: "virement",
  especes: "espèces",
  carte: "carte",
  avance_immediate: "avance immédiate",
  autre: "règlement",
};

/**
 * LE PLAFOND DES ESPÈCES, en centimes : 1 000 € pour un client domicilié en
 * France, particulier ou entreprise (code monétaire et financier, art. L112-6
 * et D112-3 ; service-public, fiche F10999).
 */
const PLAFOND_DES_ESPECES_CENTIMES = 100_000;

const centimes = (euros: number | string) => Math.round(Number(euros) * 100);

/**
 * Vrai quand, avec ce paiement, les espèces reçues pour UNE facture
 * dépasseraient 1 000 € : celles déjà notées comptent, les autres moyens non.
 * Deux moyens se combinent « en respectant le plafond des espèces » (INC).
 *
 * Sa planche du 29 novembre 2026 (`appli/soignee/especes-plafond.html`) :
 * l'écran prévient, il n'empêche rien. L'argent est reçu ; refuser de le
 * noter ferait mentir les comptes.
 */
export function especesAuDelaDuPlafond(
  moyen: MoyenDePaiement,
  montant: number | null,
  deja: readonly { moyen: MoyenDePaiement | null; montant: string }[]
): boolean {
  if (moyen !== "especes" || montant === null) return false;
  const avant = deja.filter((p) => p.moyen === "especes").reduce((s, p) => s + centimes(p.montant), 0);
  return avant + centimes(montant) > PLAFOND_DES_ESPECES_CENTIMES;
}

/**
 * « Chèque », « Virement » : le moyen en tête d'un choix ou d'une tuile. Deux
 * écrans le recopiaient chacun (la facture, Ma TVA) : il vit ici, une fois.
 */
export function moyenEnTete(m: MoyenDePaiement): string {
  return enCapitale(LIBELLES_MOYEN[m]);
}

/**
 * Un moyen venu du navigateur est-il l'un des nôtres ? La base le refuserait
 * aussi, mais en LEVANT : le refus doit revenir en valeur (`AGENTS.md`).
 */
export function estUnMoyenDePaiement(m: unknown): m is MoyenDePaiement {
  return typeof m === "string" && Object.hasOwn(LIBELLES_MOYEN, m);
}

export type ReglementRecu = {
  /** Date civile `AAAA-MM-JJ`. */
  date: string;
  /** En euros TTC, à deux décimales. */
  montant: string;
  moyen: MoyenDePaiement | null;
  /** Le numéro du chèque, quand c'en est un. */
  numero: string | null;
  /** Posé par « Facture acquittée » : le solde, compté reçu. */
  solde: boolean;
  /**
   * Ce qu'il a ÉCRIT sur ce règlement (migration 0098). `null` : le nom se
   * déduit de l'acompte qu'il est — voir `nomAcompte`.
   */
  libelle: string | null;
  /**
   * L'acompte du devis que ce règlement EST, par son rang (migration 0237) ;
   * `null` pour tout autre règlement. C'est ce lien qui le coche sur la
   * facture et qui le nomme.
   */
  acompteRang: number | null;
  /**
   * Le numéro de SA facture d'acompte, quand elle a été faite (migration
   * 0256), sinon `null`. Obligatoire comme les avoirs (`FacturePourTva`) : un
   * champ facultatif se laisserait oublier, et la facture des travaux
   * tairait la pièce qu'elle déduit.
   */
  factureDAcompte: string | null;
};

/** « chèque n° 1806028 », « virement » — le numéro n'a de sens que pour un chèque. */
export function libelleReglement(g: Pick<ReglementRecu, "moyen" | "numero">): string {
  const moyen = LIBELLES_MOYEN[g.moyen ?? "autre"];
  return g.moyen === "cheque" && g.numero?.trim() ? `${moyen} n° ${g.numero.trim()}` : moyen;
}

/**
 * CE QU'IL A ÉCRIT, sinon « Acompte 30 % », « Acompte 50 % », « Acompte »,
 * ou « Solde ».
 *
 * L'acompte du devis que le règlement EST dit son taux (`acompteRang`,
 * migration 0237). Il se lisait sur sa PLACE dans la liste jusqu'au
 * 19 décembre 2026 : décocher le premier de deux acomptes aurait donné au
 * second le nom du premier. Un règlement qui n'est pas un acompte du devis
 * s'appelle « Acompte » tout court : pas de taux inventé.
 *
 * **Le solde posé par « Facture acquittée » s'écrit « Solde »** — sa
 * correction du 9 octobre 2026 : *« corrige l'acompte alors que c'est le
 * solde »*. Le nom d'avant (« Acompte ») venait d'une supposition, « solde
 * n'est pas un mot qu'il emploie », qu'il a démentie lui-même.
 *
 * **Mais tout cela n'est qu'une PROPOSITION depuis le 21 septembre 2026**
 * (migration 0098) : *« si c'est pas ça faut que je puisse écrire ce que
 * c'est »*. Un libellé écrit passe devant, et il passe partout — c'est cette
 * fonction que l'écran ET le papier appellent.
 */
export function nomAcompte(
  g: Pick<ReglementRecu, "solde" | "libelle" | "acompteRang">,
  acomptesDuDevis: readonly AcompteDevis[]
): string {
  // **CE QU'IL A ÉCRIT PASSE AVANT TOUT — 21 septembre 2026.** « Acompte 30 % »
  // n'est qu'une proposition ; des arrhes ou un avoir ne sont pas des acomptes,
  // et c'est sa facture qui part. L'écran, le PDF et le papier appellent tous
  // cette fonction : le mot ne peut donc pas différer de l'un à l'autre.
  const ecrit = g.libelle?.trim();
  if (ecrit) return ecrit;
  if (g.solde) return "Solde";
  return g.acompteRang === null ? "Acompte" : nomDeLAcompteDuDevis(g.acompteRang, acomptesDuDevis);
}

/**
 * Le nom d'un règlement sur la facture des travaux : le sien (`nomAcompte`),
 * puis sa facture d'acompte, et seulement s'il en a une (sa réponse du
 * 22 décembre 2026) : « Acompte, facture F-2026-031 ». Le numéro ne passe pas
 * par le libellé écrit : écrire le nom ne doit pas pouvoir l'effacer.
 */
export function nomSurLaFacture(
  g: Pick<ReglementRecu, "solde" | "libelle" | "acompteRang" | "factureDAcompte">,
  acomptesDuDevis: readonly AcompteDevis[]
): string {
  const nom = nomAcompte(g, acomptesDuDevis);
  return g.factureDAcompte ? `${nom}, facture ${g.factureDAcompte}` : nom;
}

/** « Acompte 30 % » : le nom de l'acompte de ce rang, coché ou non. */
function nomDeLAcompteDuDevis(rang: number, acomptesDuDevis: readonly AcompteDevis[]): string {
  const taux = acomptesDuDevis.find((a) => a.rang === rang)?.tauxCumule;
  return taux ? `Acompte ${new Decimal(taux).toDecimalPlaces(2).toString().replace(".", ",")} %` : "Acompte";
}

/**
 * Ce que le devis a promis : ses acomptes, et le total sur lequel ils se
 * comptent. **Les deux voyagent ensemble** (check-up du 7 octobre 2026) : le
 * total de la FACTURE, travaux supplémentaires compris, faisait proposer
 * 3 300 € nommés « Acompte 30 % » pour un acompte de 3 000 € versé sur un
 * devis de 10 000 €, et le net à payer perdait 300 €.
 */
export type PromesseDuDevis = { acomptes: readonly AcompteDevis[]; totalTtc: string };

/** Une facture née sans devis : rien n'a été promis d'avance. */
export const AUCUNE_PROMESSE: PromesseDuDevis = { acomptes: [], totalTtc: "0.00" };

/** Un acompte du devis que la facture attend encore : il se coche quand il est reçu. */
export type AcompteACocher = {
  rang: number;
  /** « Acompte 30 % », le nom qu'il prendra coché (`nomAcompte`). */
  nom: string;
  /** « à la signature » : sous son nom tant qu'il n'est pas reçu. */
  moment: string;
  /** Ce qui tombe ce jour-là, sur le total DU DEVIS (§343). */
  montant: string;
};

/**
 * ─── LES ACOMPTES DU DEVIS, DÉCOCHÉS — sa demande du 17 décembre 2026 ──────
 *
 * *« il faudrait que l'acompte soit décoché par défaut ! mais facilement
 * recochable »* (planche `appli/soignee/facture-acompte-a-cocher.html`).
 * Chaque acompte du devis qu'aucun règlement n'est encore (`acompteRang`) se
 * montre sur la facture, décoché : il ne retire rien au net à payer, et ne va
 * ni sur le papier ni au relevé. Le cocher le note reçu.
 *
 * **Un acompte qui ne tient plus dans ce qui reste à payer ne se propose
 * plus** : la facture acquittée autrement, ou des règlements qui en couvrent
 * déjà l'essentiel. Le cocher serait refusé par la même règle
 * (`depasseLeReste`, celle de `refusDuReglementRecu`), et un rond qui refuse
 * se lit comme une appli cassée.
 *
 * **Sur une facture en brouillon seulement** : c'est l'appelant qui le sait.
 * Un acompte se perçoit avant la facture ; ce qui arrive après son envoi est
 * un règlement, noté depuis Terminés.
 */
export function acomptesACocher(
  promesse: PromesseDuDevis,
  totalTtc: string | number,
  reglements: readonly Pick<ReglementRecu, "montant" | "acompteRang">[]
): AcompteACocher[] {
  const coches = new Set(reglements.map((g) => g.acompteRang));
  return echeancierDevis(promesse.acomptes, promesse.totalTtc)
    .lignes.filter((l) => !coches.has(l.rang) && !depasseLeReste(totalTtc, reglements, l.montant))
    .map((l) => ({ rang: l.rang, nom: nomDeLAcompteDuDevis(l.rang, promesse.acomptes), moment: l.moment, montant: l.montant }));
}

/**
 * Ce que « Règlement reçu » propose : ce qui reste à payer, les acomptes du
 * devis encore décochés mis à part. Ils ont leur propre ligne, et le
 * proposer ici le ferait compter deux fois (sa capture du 17 décembre 2026 :
 * l'acompte posé comme reçu dès l'appui). Zéro : rien d'autre n'est attendu,
 * l'appui n'a rien à proposer.
 */
export function montantDuReglementRecu(
  totalTtc: string | number,
  reglements: readonly Pick<ReglementRecu, "montant">[],
  aCocher: readonly Pick<AcompteACocher, "montant">[]
): string {
  const attendus = aCocher.reduce((acc, a) => acc.plus(a.montant), new Decimal(0));
  return Decimal.max(0, new Decimal(netAPayer(totalTtc, reglements)).minus(attendus)).toFixed(2);
}

/**
 * Un règlement vu par la banque. `attendSaLigne` : aucune ligne du relevé ne
 * l'apporte encore, et il n'est pas en espèces. La base le dit
 * (`sansRemise`, `src/server/repositories/banque.ts`), la règle ne le refait pas.
 * `surLeChantier` : noté avant que la facture existe (migration 0238).
 */
export type ReglementPourLaBanque = Pick<ReglementRecu, "date" | "montant" | "moyen" | "acompteRang" | "solde" | "libelle"> & {
  id: string;
  attendSaLigne: boolean;
  surLeChantier: boolean;
};

/** Le règlement déjà noté qu'une ligne de la banque apporte : la question le nomme par son moyen et son jour. */
export type ReglementDejaNote = { id: string; jour: string; moyen: MoyenDePaiement | null; surLeChantier: boolean };

/** L'acompte qu'une ligne de la banque peut apporter, sur un devis parti. */
export type AcompteQueLaBanqueAttend = {
  /** L'acompte du devis qu'il est ; `null` pour un acompte noté d'un autre montant. */
  rang: number | null;
  /** « Acompte 30 % », comme la facture le dira. */
  nom: string;
  /** Ce qu'il attend : ce que le devis demande, ou ce qui a été noté à la main. */
  attendu: string;
  /** Noté ou coché sans qu'une ligne l'apporte : le règlement auquel la ligne se relie. */
  dejaNote: ReglementDejaNote | null;
};

/**
 * ─── LES ACOMPTES QUE LA BANQUE ATTEND — sa demande du 17 décembre 2026 ───
 *
 * *« si un virement a été reçu que l'appli capte que c'est sur ce devis, une
 * fois que l'utilisateur l'a accepté il se remet automatiquement »*.
 *
 * **Tous** : le deuxième se paie aussi par virement, quand le premier l'a été
 * par chèque. Lequel un virement paie se décide devant le virement, dans
 * l'ordre du devis (`unAcompteParDevis`).
 *
 * **Noté à la main, il attend encore sa ligne** : le patron reçoit le chèque
 * et le note au planning, ou voit l'argent sur l'appli de sa banque et coche ;
 * la ligne arrive ensuite. Elle s'y relie, elle n'en note pas un second (la
 * règle de `confirmerDans`, planche du 15 décembre 2026). **Chacun, qu'il
 * soit un acompte du devis ou non** (sa planche du 19 décembre 2026) : le
 * cinquième chèque d'un chantier de six mois n'a pas d'échéance au devis, et
 * sa remise ne doit pas le compter deux fois. Les espèces ne passent jamais
 * par la banque.
 */
export function acomptesQueLaBanqueAttend(
  promesse: PromesseDuDevis,
  totalTtc: string | number,
  reglements: readonly ReglementPourLaBanque[]
): AcompteQueLaBanqueAttend[] {
  const decoches: AcompteQueLaBanqueAttend[] = acomptesACocher(promesse, totalTtc, reglements).map((a) => ({
    rang: a.rang,
    nom: a.nom,
    attendu: a.montant,
    dejaNote: null,
  }));
  const notesSansLigne: AcompteQueLaBanqueAttend[] = reglements.flatMap((g) =>
    g.attendSaLigne
      ? [
          {
            rang: g.acompteRang,
            nom: nomAcompte(g, promesse.acomptes),
            attendu: g.montant,
            dejaNote: { id: g.id, jour: g.date, moyen: g.moyen, surLeChantier: g.surLeChantier },
          },
        ]
      : []
  );
  return [...decoches, ...notesSansLigne];
}

/** La somme reçue, à deux décimales. */
export function totalRecu(reglements: readonly Pick<ReglementRecu, "montant">[]): string {
  return reglements.reduce((acc, g) => acc.plus(new Decimal(g.montant || 0)), new Decimal(0)).toFixed(2);
}

/** Ce qui reste à payer — jamais négatif. */
export function netAPayer(totalTtc: string | number, reglements: readonly Pick<ReglementRecu, "montant">[]): string {
  return Decimal.max(0, new Decimal(totalTtc || 0).minus(new Decimal(totalRecu(reglements)))).toFixed(2);
}

/**
 * Des règlements reçus plus grands que la facture : elle ne part pas.
 *
 * **Le total d'un brouillon bouge après l'acompte** (17 décembre 2026) : une
 * ligne retirée ou un prix baissé le font passer sous ce qui est déjà reçu,
 * et `refusDuReglementRecu` ne compare qu'au moment où l'on note. `netAPayer`
 * rend alors 0, et la pièce partait avec un acompte plus grand qu'elle.
 * La facture électronique le refusait seule ; c'est la même règle, appelée
 * par l'envoi de toute facture et par elle (`xmlFactureX`).
 */
export function refusDesReglementsAuDelaDuTotal(
  totalTtc: string | number,
  reglements: readonly Pick<ReglementRecu, "montant">[]
): string | null {
  const recu = new Decimal(totalRecu(reglements));
  const total = new Decimal(totalTtc || 0);
  if (!recu.greaterThan(total)) return null;
  return `Les règlements reçus (${enEuros(recu.toFixed(2))}) dépassent le total de la facture (${enEuros(total.toFixed(2))}) : corrigez un règlement ou une ligne avant de l'envoyer.`;
}

/** Acquittée : plus rien à payer, et au moins un règlement reçu. */
export function estAcquittee(totalTtc: string | number, reglements: readonly Pick<ReglementRecu, "montant">[]): boolean {
  return reglements.length > 0 && new Decimal(netAPayer(totalTtc, reglements)).isZero();
}

/**
 * « Montants versés : chèque n° 1806028 du 02/09/2026, 522,23 € ; virement du
 * 14/09/2026, 25,00 €. » — sous la forme qu'il a validée. `null` sans règlement.
 */
export function phraseMontantsVerses(reglements: readonly ReglementRecu[]): string | null {
  if (!reglements.length) return null;
  const parts = reglements.map((g) => `${libelleReglement(g)} du ${jourNumerique(g.date)}, ${enEuros(g.montant)}`);
  return `Montants versés : ${parts.join(" ; ")}.`;
}

/**
 * Le tampon : « Acquittée le 21/09/2026 » — la date du dernier règlement.
 * `null` tant qu'il reste quelque chose à payer.
 */
export function tamponAcquittee(totalTtc: string | number, reglements: readonly ReglementRecu[]): string | null {
  if (!estAcquittee(totalTtc, reglements)) return null;
  return motDuTampon(reglements.map((g) => g.date).sort().at(-1)!);
}

/** « Acquittée le 21/09/2026 » : le mot du tampon, pour le papier, l'écran et la page du client. */
export function motDuTampon(date: string): string {
  return `Acquittée le ${jourNumerique(date)}`;
}

/**
 * Ce que l'exemplaire acquitté imprime des règlements, réduit à une chaîne
 * (sa demande du 23 octobre 2026, `appli/facture-acquittee.html`).
 *
 * Un lien d'exemplaire acquitté ne resert que si cette chaîne n'a pas bougé :
 * un règlement corrigé depuis ferait mentir le fichier archivé sur les
 * montants versés. Tout ce que le papier écrit d'un règlement y entre, et
 * l'ordre ne dépend pas de celui de la lecture.
 */
export function empreinteDesReglements(reglements: readonly ReglementRecu[]): string {
  return reglements
    // Le rang donne son nom à l'acompte sur le papier (`nomAcompte`, 17 décembre 2026).
    .map((g) => [g.date, new Decimal(g.montant).toFixed(2), g.moyen ?? "", g.numero ?? "", g.libelle ?? "", g.acompteRang ?? ""].join("|"))
    .sort()
    .join(";");
}

/**
 * Le montant d'un règlement reçu, à enregistrer : la lecture de toute case de
 * Cause (`lireUnMontantTape`), et vide ou à zéro, il n'est pas un règlement.
 *
 * **Sa réponse du 18 décembre 2026 :** *« Oui un nombre négatif ne doit pas
 * passer »*. Chaque porte d'un règlement lisait le montant en silence
 * (`montantLu`) : « -50 » valait une case vide, et le refus disait « Le
 * montant reçu doit être un nombre positif. », la phrase d'une case vide. Les
 * portes lisent ici, leurs cases par `lireUnMontantTape`, et « -50 » se dit
 * négatif partout. La phrase d'une case vide vivait deux fois, ici et dans
 * `refusDuPaiement`.
 */
export function montantRecuAEcrire(saisi: string): { ok: true; montant: string } | { ok: false; raison: string } {
  const lu = lireUnMontantTape(saisi);
  if (!lu.ok) return lu;
  if (lu.montant === null) return { ok: false, raison: "Le montant reçu doit être un nombre positif." };
  return { ok: true, montant: lu.montant };
}

/**
 * Ce qu'un règlement reçu doit respecter pour être posé sur une facture en
 * brouillon. Rendu en VALEUR, jamais levé : le refus doit arriver à l'écran
 * avec ses mots (`AGENTS.md`).
 *
 * **Un acompte reçu AVANT la facture est normal ici** — c'est un acompte à la
 * signature. La règle de `refusDuPaiement` (un règlement ne précède pas sa
 * facture) vaut pour une facture ÉMISE, dont la date est arrêtée ; une facture
 * en brouillon n'a pas encore de date qui fasse foi.
 */
export function refusDuReglementRecu(
  totalTtc: string | number,
  dejaRecus: readonly Pick<ReglementRecu, "montant">[],
  neuf: { date: string; montant: string },
  /** La pièce dont le total borne ce qui se reçoit : la facture, ou le devis avant elle. */
  piece: "cette facture" | "le devis" = "cette facture"
): string | null {
  const saisie = laSaisie(neuf);
  if (!saisie.ok) return saisie.raison;
  if (depasseLeReste(totalTtc, dejaRecus, saisie.montant)) {
    return `Il ne reste que ${enEuros(netAPayer(totalTtc, dejaRecus))} à recevoir sur ${piece}.`;
  }
  return null;
}

/**
 * Ce qu'un acompte noté sur son chantier, avant la facture, doit respecter.
 *
 * **Les acomptes ne dépassent pas le devis** : sa réponse du 20 décembre 2026,
 * *« les accompte ne doivent pas dépasser le devis ! »*. Notés au-delà, la
 * facture naissait « acquittée », net à payer 0 €, et seul son envoi refusait
 * (`refusDesReglementsAuDelaDuTotal`). Le total est celui du devis qui fait
 * foi, la règle celle d'un règlement sur une facture. Sans devis parti, rien
 * à quoi comparer : la saisie seule.
 */
export function refusDeLAcompteNote(
  totalDuDevis: string | null,
  dejaNotes: readonly Pick<ReglementRecu, "montant">[],
  neuf: { date: string; montant: string }
): string | null {
  if (totalDuDevis !== null) return refusDuReglementRecu(totalDuDevis, dejaNotes, neuf, "le devis");
  const saisie = laSaisie(neuf);
  return saisie.ok ? null : saisie.raison;
}

/**
 * Ce qui refuse un règlement quel qu'il soit : un montant illisible, négatif
 * ou vide, une date absente. Le montant se lit par la règle d'un montant reçu,
 * celle avec laquelle le dépôt l'écrit (`montantRecuAEcrire`) : jugé et écrit
 * au même centime.
 */
function laSaisie(neuf: { date: string; montant: string }): { ok: true; montant: string } | { ok: false; raison: string } {
  const lu = montantRecuAEcrire(String(neuf.montant ?? ""));
  if (!lu.ok) return lu;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(neuf.date)) return { ok: false, raison: "La date du règlement manque, ou n'est pas une date." };
  return lu;
}

/**
 * Plus que ce qui reste à recevoir : la règle du refus, du rond qui ne se
 * propose plus (`acomptesACocher`), et du montant que « Noter un acompte »
 * n'écrit plus d'avance (`montantDuProchainAcompte`).
 */
export function depasseLeReste(totalTtc: string | number, dejaRecus: readonly Pick<ReglementRecu, "montant">[], montant: string): boolean {
  return new Decimal(montant).greaterThan(netAPayer(totalTtc, dejaRecus));
}
