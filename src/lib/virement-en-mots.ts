import { enEuros } from "./euros";
import { jourEtMois } from "./jour";
import {
  enCentimes,
  facturesProposees,
  proposerPourLeVirement,
  type AcompteARapprocher,
  type CiblesDuVirement,
  type FactureARapprocher,
  type PropositionDuVirement,
  type VirementRecu,
} from "./rapprochement-bancaire";

/**
 * UN VIREMENT REÇU, MIS EN MOTS — pour l'accueil ET pour Ma TVA.
 *
 * Ses choix du 23 octobre 2026 : la carte « Virement reçu » sur l'accueil, et
 * la même question sur la ligne de la facture dans Ma TVA (variante A,
 * `appli/banque-numero-et-termines.html`). **Une seule mise en mots pour les
 * deux** : deux phrases écrites à deux endroits finiraient par dire deux
 * choses différentes du même virement (`CLAUDE.md` §3).
 *
 * Ni point médian ni tiret dans ce qui s'affiche : des phrases (sa règle du
 * 22 septembre 2026).
 */

export type VirementAQuestionner = VirementRecu & { id: string; etat: "nouveau" | "confirme" | "ecarte" };

/** Une facture, ou l'acompte attendu d'un devis (`cible` de la question). */
export type ChoixDuVirement = {
  id: string;
  /** Le numéro de la facture, ou celui du devis de l'acompte. */
  numero: string;
  client: string | null;
  /** « 120,00 € » : ce qui reste dû sur la facture, ou ce que l'acompte demande. */
  reste: string;
};

export type QuestionDeVirement = {
  virementId: string;
  /** Pour RANGER parmi les cartes de l'accueil, jamais pour écrire. */
  quand: number;
  /** Le payeur, ou « Sans nom » quand la banque ne le donne pas. */
  qui: string;
  montant: string;
  /** « 2026-10-21 » et « 120.00 » : ce que la banque a inscrit, pour remplir sans réécrire. */
  jour: string;
  montantRecu: string;
  /** « Le 21 octobre, VIR M LALA F2026-000028. » */
  quandEtLibelle: string;
  /** Pourquoi cette facture : le numéro lu, le nom, ou le seul montant. */
  raison: string;
  question: string;
  /** « Oui », ou « Oui, une partie » pour un acompte. */
  oui: string;
  /** Ce que le oui paie : une facture partie, ou l'acompte attendu d'un devis. */
  cible: PropositionDuVirement["cible"];
  /** Une facture ou un acompte, ou plusieurs quand il doit choisir. */
  choix: ChoixDuVirement[];
  genre: Exclude<PropositionDuVirement["proposition"]["genre"], "aucune">;
};

function versChoix(f: FactureARapprocher): ChoixDuVirement {
  return { id: f.id, numero: f.numero, client: f.clientNom, reste: enEuros(Number(f.reste)) };
}

/** Une proposition qui désigne quelque chose. */
type PropositionUtile =
  | { cible: "facture"; proposition: Exclude<PropositionDuVirement["proposition"], { genre: "aucune" }> }
  | { cible: "acompte"; proposition: Exclude<PropositionDuVirement["proposition"], { genre: "aucune" }> };

function raisonDe({ cible, proposition: p }: PropositionUtile): string {
  if (p.genre === "plusieurs") return `Pas de numéro ${cible === "facture" ? "de facture" : "de devis"} sur le virement.`;
  if (p.indice === "numero") return `Le numéro ${cible === "facture" ? "de la facture" : "du devis"} est écrit sur le virement.`;
  if (p.indice === "nom") return "Pas de numéro sur le virement, mais le montant et le nom correspondent.";
  return "Pas de numéro ni de nom sur le virement, seulement le montant.";
}

/**
 * « la facture F2026-000028 », « l'acompte 30 % du devis n° 2026-000014 » :
 * ce que le oui désigne, dans la question ET dans la réponse (`reponses-virements.ts`).
 */
export function pieceDuVirement(cible: PropositionDuVirement["cible"], f: FactureARapprocher | AcompteARapprocher): string {
  if (cible === "facture" || !("nom" in f)) return `la facture ${f.numero}`;
  return `l'${f.nom.charAt(0).toLowerCase()}${f.nom.slice(1)} du devis n° ${f.numero}`;
}

function questionDe({ cible, proposition: p }: PropositionUtile, montantCentimes: number): string {
  const recu = enEuros(montantCentimes / 100);
  if (p.genre === "plusieurs") {
    return cible === "facture" ? `${p.factures.length} factures font ${recu}. Laquelle ?` : `${p.factures.length} acomptes font ${recu}. Lequel ?`;
  }
  const piece = pieceDuVirement(cible, p.facture);
  const attend = enEuros(Number(p.facture.reste));
  if (p.genre === "partie") return `Une partie de ${piece}, qui attend ${attend} ?`;
  if (p.genre === "trop") return `C'est ${piece} ? ${cible === "facture" ? "Elle" : "Il"} attend ${attend}, le virement fait ${recu}.`;
  return `C'est ${piece} ?`;
}

/**
 * Les virements qui attendent sa réponse, chacun avec sa question.
 *
 * **Seulement ceux qui ont une proposition** : un salaire, une allocation, un
 * remboursement de la MSA arrivent aussi sur le compte, et une carte pour
 * chacun noierait les vrais paiements. Ils restent lisibles dans Ma banque.
 */
/**
 * Pourquoi une ligne reçue ne se justifie plus à la main : le « oui » de
 * l'accueil a déjà dit ce que ce virement paie. Une facture de Cause, ou
 * l'acompte d'un devis dont la facture n'existe pas encore (migration 0237),
 * qu'elle justifiera en naissant (`porterLesAcomptesRecus`).
 */
export function refusDuVirementConfirme(v: { factureId: string | null }): string {
  return v.factureId ? "Ce virement paie déjà une facture de Cause." : "Ce virement est l'acompte d'un devis : sa facture le justifiera.";
}

export function questionsDesVirements(
  virements: readonly VirementAQuestionner[],
  cibles: CiblesDuVirement
): QuestionDeVirement[] {
  const questions: QuestionDeVirement[] = [];
  for (const v of virements) {
    if (v.etat !== "nouveau") continue;
    const pv = proposerPourLeVirement(v, cibles);
    const p = pv.proposition;
    const montant = enCentimes(v.montant);
    if (p.genre === "aucune" || montant === null) continue;
    const utile = { cible: pv.cible, proposition: p } as PropositionUtile;
    questions.push({
      virementId: v.id,
      quand: new Date(`${v.date}T12:00:00Z`).getTime(),
      qui: v.payeur ?? "Sans nom",
      montant: enEuros(montant / 100),
      jour: v.date,
      montantRecu: v.montant,
      quandEtLibelle: v.libelle ? `Le ${jourEtMois(v.date)}, ${v.libelle}.` : `Le ${jourEtMois(v.date)}.`,
      raison: raisonDe(utile),
      question: questionDe(utile, montant),
      oui: p.genre === "partie" ? "Oui, une partie" : "Oui",
      cible: pv.cible,
      choix: facturesProposees<FactureARapprocher>(p).map(versChoix),
      genre: p.genre,
    });
  }
  return questions;
}

/** Ce qui s'écrit sur la ligne de la facture, dans Ma TVA : ce que la banque a vu. */
export function vuSurLaBanque(q: QuestionDeVirement): string {
  const jour = q.quandEtLibelle.replace(/^Le /, "").replace(/\.$/, "");
  return `Vu sur votre banque le ${jour}, ${q.montant}.`;
}

/**
 * Ce que la banque a vu pour UNE facture, sur sa ligne de Ma TVA.
 *
 * **Sa B du 28 octobre 2026** (`appli/banque-numero-et-termines.html`, « A ou
 * B, dans Terminés ») : pas de question à cet endroit. La ligne garde ses deux
 * boutons, et ils partent remplis de ce que la banque a inscrit.
 */
export type VirementSurLaFacture = {
  virementId: string;
  /** « Vu sur votre banque le 21 octobre, VIR M LALA, 120,00 €. » */
  vu: string;
  raison: string;
  jour: string;
  montantRecu: string;
  /**
   * Le virement solde la facture (ou la dépasse) : « J'ai reçu le paiement »
   * le range d'un appui. Une partie ne se range que par « J'ai reçu une
   * partie », sans quoi l'appui solderait plus que ce qui est arrivé.
   */
  enUneFois: boolean;
};

/**
 * Les virements, rangés par facture : pour Ma TVA.
 *
 * Quand deux virements désignent la même facture, le plus récent l'emporte :
 * l'autre reste une question sur l'accueil. Quand deux factures font le même
 * montant, le virement s'écrit sur les deux lignes, et c'est le bouton touché
 * qui dit laquelle il paie.
 */
export function virementsParFacture(questions: readonly QuestionDeVirement[]): Record<string, VirementSurLaFacture> {
  const parFacture: Record<string, VirementSurLaFacture> = {};
  // Un acompte n'a pas encore de facture : sa question vit sur l'accueil seul.
  const recentes = questions.filter((q) => q.cible === "facture").sort((a, b) => b.quand - a.quand);
  for (const q of recentes) {
    for (const c of q.choix) {
      if (parFacture[c.id]) continue;
      parFacture[c.id] = {
        virementId: q.virementId,
        vu: vuSurLaBanque(q),
        raison: q.raison,
        jour: q.jour,
        montantRecu: q.montantRecu,
        enUneFois: q.genre !== "partie",
      };
    }
  }
  return parFacture;
}
