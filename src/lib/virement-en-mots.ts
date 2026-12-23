import { LIBELLES_MOYEN, type MoyenDePaiement, type MoyenPropose, type ReglementDejaNote } from "./acomptes-facture";
import { avecCivilite } from "./civilite";
import { enMinuscule } from "./capitale";
import { deOuD } from "./contrats-entretien";
import { enEuros } from "./euros";
import { jourEtMois } from "./jour";
import {
  enCentimes,
  enTropARegler,
  facturesProposees,
  moyenDuLibelle,
  proposerPourLeVirement,
  sommeNotee,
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
  /** Le « oui » relie la ligne à un règlement déjà noté : il ne demande pas le moyen. */
  relie: boolean;
};

export type QuestionDeVirement = {
  virementId: string;
  /** « Chèque déposé » quand la banque le dit, « Virement reçu » sinon. */
  titre: string;
  /**
   * Le moyen que la banque écrit dans son libellé (`moyenDuLibelle`) ; `null`,
   * le « oui » le demande par ses quatre tuiles, rien n'est supposé.
   */
  moyenLu: MoyenPropose | null;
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

function versChoix(f: FactureARapprocher | AcompteARapprocher): ChoixDuVirement {
  return { id: f.id, numero: f.numero, client: f.clientNom, reste: enEuros(Number(f.reste)), relie: "dejaNote" in f && f.dejaNote !== null };
}

/** Une proposition qui désigne quelque chose. */
type PropositionUtile =
  | { cible: "facture"; proposition: Exclude<PropositionDuVirement["proposition"], { genre: "aucune" }> }
  | { cible: "acompte"; proposition: Exclude<PropositionDuVirement["proposition"], { genre: "aucune" }> };

/**
 * La ligne de la banque, nommée comme la banque la nomme : une remise de
 * chèque n'est pas un virement (sa planche du 19 décembre 2026). Le titre de
 * la carte et la raison lisent la même table : ils ne se contrediront pas.
 */
function laLigneDeLaBanque(moyenLu: MoyenPropose | null): { titre: string; sur: string } {
  return moyenLu === "cheque" ? { titre: "Chèque déposé", sur: "sur la remise" } : { titre: "Virement reçu", sur: "sur le virement" };
}

function raisonDe({ cible, proposition: p }: PropositionUtile, sur: string): string {
  if (p.genre === "plusieurs") return `Pas de numéro ${cible === "facture" ? "de facture" : "de devis"} ${sur}.`;
  if (p.indice === "numero") return `Le numéro ${cible === "facture" ? "de la facture" : "du devis"} est écrit ${sur}.`;
  if (p.indice === "nom") return `Pas de numéro ${sur}, mais le montant et le nom correspondent.`;
  return `Pas de numéro ni de nom ${sur}, seulement le montant.`;
}

/**
 * « la facture F2026-000028 », « l'acompte 30 % du devis de Mr. Aubert » :
 * ce que le oui désigne. L'acompte dit son client, comme sa planche du
 * 19 décembre 2026 : un numéro de devis ne se reconnaît pas d'un coup d'œil.
 * Sans client, le numéro.
 */
function pieceDuVirement(cible: PropositionDuVirement["cible"], f: FactureARapprocher | AcompteARapprocher): string {
  if (cible === "facture" || !("nom" in f)) return `la facture ${f.numero}`;
  const client = clientDuDevis(f);
  return `l'${enMinuscule(f.nom)} du devis ${client ? deOuD(client) : `n° ${f.numero}`}`;
}

/** Le client nommé comme ses papiers le nomment (`avecCivilite`) ; vide sans nom. */
function clientDuDevis(a: Pick<AcompteARapprocher, "clientNom" | "clientCivilite">): string {
  return avecCivilite(a.clientNom, a.clientCivilite);
}

/** Le règlement déjà noté, nommé par son moyen : « le chèque », « au chèque ». */
const LE_REGLEMENT: Partial<Record<MoyenDePaiement, { le: string; au: string }>> = {
  cheque: { le: "le chèque", au: "au chèque" },
  virement: { le: "le virement", au: "au virement" },
  carte: { le: "le paiement par carte", au: "au paiement par carte" },
};

function leReglement(moyen: MoyenDePaiement | null): { le: string; au: string } {
  return LE_REGLEMENT[moyen ?? "autre"] ?? { le: "l'acompte", au: "à l'acompte" };
}

/** « C'est le chèque noté le 19 décembre sur son chantier ? » : sa planche du 19 décembre 2026. */
function questionDuDejaNote(d: ReglementDejaNote): string {
  return `C'est ${leReglement(d.moyen).le} noté le ${jourEtMois(d.jour)} sur ${d.surLeChantier ? "son chantier" : "sa facture"} ?`;
}

function questionDe({ cible, proposition: p }: PropositionUtile, montantCentimes: number): string {
  const recu = enEuros(montantCentimes / 100);
  if (p.genre === "plusieurs") {
    return cible === "facture" ? `${p.factures.length} factures font ${recu}. Laquelle ?` : `${p.factures.length} acomptes font ${recu}. Lequel ?`;
  }
  // Déjà noté, il n'est proposé qu'à son montant (`unAcompteParDevis`) : la question le nomme.
  if ("dejaNote" in p.facture && p.facture.dejaNote) return questionDuDejaNote(p.facture.dejaNote);
  const piece = pieceDuVirement(cible, p.facture);
  const attend = enEuros(Number(p.facture.reste));
  if (p.genre === "partie") return `Une partie de ${piece}, qui attend ${attend} ?`;
  if (p.genre === "trop") return `C'est ${piece} ? ${cible === "facture" ? "Elle" : "Il"} attend ${attend}, le virement fait ${recu}.`;
  return `C'est ${piece} ?`;
}

/**
 * Pourquoi une ligne reçue ne se justifie plus à la main : le « oui » de
 * l'accueil a déjà dit ce que ce virement paie. Une facture de Cause, ou
 * l'acompte noté sur un chantier dont la facture n'existe pas encore
 * (migration 0238). Elle le prend en naissant (`porterLesAcomptesNotes`), et
 * le justifie une fois émise. Un acompte à TVA figée (migration 0255) se
 * justifie lui-même, pour toujours : sa ligne dit son devis, ou sa facture
 * d'acompte quand elle existe (`motDeLAcompte`).
 */
export function refusDuVirementConfirme(v: { factureId: string | null; acompteFige: boolean }): string {
  if (v.acompteFige) return "Ce virement est l'acompte d'un devis, qui le justifie.";
  return v.factureId ? "Ce virement paie déjà une facture de Cause." : "Ce virement est l'acompte d'un devis : sa facture le justifiera.";
}

/**
 * Les virements qui attendent sa réponse, chacun avec sa question.
 *
 * **Seulement ceux qui ont une proposition** : un salaire, une allocation, un
 * remboursement de la MSA arrivent aussi sur le compte, et une carte pour
 * chacun noierait les vrais paiements. Ils restent lisibles dans Ma banque.
 */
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
    const moyenLu = moyenDuLibelle(v.libelle);
    const ligne = laLigneDeLaBanque(moyenLu);
    questions.push({
      virementId: v.id,
      titre: ligne.titre,
      moyenLu,
      quand: new Date(`${v.date}T12:00:00Z`).getTime(),
      qui: v.payeur ?? "Sans nom",
      montant: enEuros(montant / 100),
      jour: v.date,
      montantRecu: v.montant,
      quandEtLibelle: v.libelle ? `Le ${jourEtMois(v.date)}, ${v.libelle}.` : `Le ${jourEtMois(v.date)}.`,
      raison: raisonDe(utile, ligne.sur),
      question: questionDe(utile, montant),
      oui: p.genre === "partie" ? "Oui, une partie" : "Oui",
      cible: pv.cible,
      choix: facturesProposees<FactureARapprocher | AcompteARapprocher>(p).map(versChoix),
      genre: p.genre,
    });
  }
  return questions;
}

/** Ce que le « oui » d'un acompte a fait (`confirmerAcompte`). */
export type AcompteRecuParLaBanque = { sur: "chantier" | "facture"; rattache: boolean; moyen: MoyenDePaiement | null };

/**
 * Ce que la carte dit après le « oui » d'un acompte, en une phrase : sa
 * planche du 19 décembre 2026, « Noté en chèque le 16 juillet, sur le
 * chantier de M. Aubert. », et « Relié au chèque noté. Il ne compte pas deux
 * fois. ». Une partie dit sa somme ; un virement trop grand dit ce qui reste
 * à régler avec le client (`montantANoter` n'en note que l'acompte).
 */
export function faitPourLAcompte(
  r: AcompteRecuParLaBanque,
  acompte: Pick<AcompteARapprocher, "reste" | "clientNom" | "clientCivilite">,
  virement: Pick<VirementRecu, "date" | "montant">
): string {
  if (r.rattache) return `Relié ${leReglement(r.moyen).au} noté. Il ne compte pas deux fois.`;
  const client = clientDuDevis(acompte);
  const ou = r.sur === "chantier" ? (client ? `le chantier ${deOuD(client)}` : "son chantier") : client ? `la facture ${deOuD(client)}` : "sa facture";
  const attendu = enCentimes(acompte.reste);
  const recu = enCentimes(virement.montant);
  const quoi = attendu !== null && recu !== null && recu < attendu ? sommeNotee(recu) : "Noté";
  const phrase = `${quoi}${r.moyen ? ` en ${LIBELLES_MOYEN[r.moyen]}` : ""} le ${jourEtMois(virement.date)}, sur ${ou}.`;
  if (attendu === null || recu === null || recu <= attendu) return phrase;
  return `${phrase} ${enTropARegler(recu - attendu, client)}`;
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
  /** Le moyen que la banque écrit dans son libellé : « Payé par » part de lui. */
  moyenLu: MoyenPropose | null;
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
        moyenLu: q.moyenLu,
        enUneFois: q.genre !== "partie",
      };
    }
  }
  return parFacture;
}
