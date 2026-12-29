// Un achat, sa TVA, et ce qu'il reste à payer.
//
// **Sa demande du 12 août 2026 :** *« je veux également qu'on puisse intégrer
// la TVA due, donc les essences, les tronçonneuses »*. Jusque-là l'application
// ne connaissait que la TVA collectée — ce que ses clients lui versent — et
// l'écran ne pouvait donc pas répondre à la seule question qui l'intéresse :
// combien reste-t-il à payer.
//
// Retenu sur maquette (`docs/maquettes/37`), après quatre corrections de sa
// main.
//
// **Révisé le 13 octobre 2026 : il décide désormais de la PART récupérée, sur
// une nature que le patron confirme.** Le fichier disait jusque-là qu'il ne
// jugerait jamais, faute de source. Les sources ont été lues (BOFiP, voir
// `recuperation`), et ne pas juger avait un coût réel : tout achat comptait en
// entier, si bien qu'un hôtel ou un repas perso faisait baisser la TVA à
// payer. Sa demande : *« chaque entrée et chaque sortie doit être notée, mais si
// c'est une catégorie où il ne récupère pas la TVA, elle ne doit pas être
// comptabilisée »*. Planche : `appli/tva-ticket-carburant.html`.
//
// Ce qui reste hors d'atteinte, faute de texte officiel lu, et qu'Atlas ne
// tranche donc pas : l'alcool d'un repas, le repas pris seul, le gazole non
// routier des machines. Son comptable (`TODO.md`).

import Decimal from "decimal.js";
import { MONTANT_MAXIMAL, lireUnMontantAuCentime } from "./montant-ecrivable";
import { TAUX_TVA_MAXIMAL } from "./reduction-devis";
import { estUnMoyenPropose, type MoyenPropose } from "./acomptes-facture";
import { enCentimes } from "./rapprochement-bancaire";
import type { RubriqueAchat } from "./prix-achat";
import { estUnJourValide, jourEtMois } from "./jour";

/** Deux façons pour un achat d'entrer : l'objectif, ou le clavier. */
export type SaisieAchat = "scan" | "main";

/**
 * « Pas encore payé », sous les quatre moyens (sa demande du 23 décembre 2026) :
 * la facture d'un fournisseur se paie souvent des semaines après.
 */
export const PAS_ENCORE_PAYE = "pas_encore" as const;

/** Ce que « Payé par » peut répondre : un moyen, ou « Pas encore payé ». */
export type ReponseDuPaiement = MoyenPropose | typeof PAS_ENCORE_PAYE;

/**
 * « Payé par » sur la feuille d'un achat (son choix du 21 décembre 2026) : l'un
 * des quatre moyens d'une facture, « Pas encore payé », ou rien. Rien n'est
 * vrai que d'un achat payé par sa ligne de banque : tout autre se refuse
 * (`PAIEMENT_A_DIRE`). Un moyen inconnu se refuse aussi, la base lèverait
 * (`AGENTS.md`).
 */
export function lireLeMoyenDeLAchat(m: unknown): { ok: true; moyen: ReponseDuPaiement | null } | { ok: false; raison: string } {
  if (m === null || m === undefined || m === "") return { ok: true, moyen: null };
  if (m === PAS_ENCORE_PAYE) return { ok: true, moyen: PAS_ENCORE_PAYE };
  return estUnMoyenPropose(m) ? { ok: true, moyen: m } : { ok: false, raison: "Ce moyen de paiement n'est pas connu." };
}

/**
 * Un achat ne s'enregistre pas sans son paiement (sa règle du 22 décembre
 * 2026 : *« Si le mode de paiement n'est pas précisé, il ne faut pas pouvoir le
 * valider »*). La feuille le dit au-dessus de son bouton éteint, et le serveur
 * refuse avec la même phrase, à l'ajout comme à la correction.
 */
export const PAIEMENT_A_DIRE = "Dites comment il a été payé.";

/**
 * Pourquoi « Pas encore payé » ne se dit pas de cet achat, ou `null`. Une
 * facture autoliquidée se note le jour où il la paie, sa date EST ce jour (sa
 * TVA est due ce jour-là) ; et ce qui reste à payer a besoin d'un montant.
 * L'écran cache le bouton, le serveur refuse par la même règle.
 */
export function refusDePasEncorePaye(a: { autoliquidee: boolean; aUnTotal: boolean }): string | null {
  if (a.autoliquidee) return "Une facture autoliquidée se note le jour où vous la payez.";
  return a.aUnTotal ? null : "Écrivez son total, c'est ce qu'il reste à payer.";
}

/**
 * « Je l'ai payée », dit d'une facture qui ne l'était pas encore : son jour se refuse
 * s'il ne se lit pas, s'il précède la facture, ou s'il n'est pas encore passé.
 */
export function refusDuJourDePaiement(jour: string, a: { dateAchat: string; aujourdhui: string }): string | null {
  if (!estUnJourValide(jour)) return "La date du paiement n'est pas lisible.";
  if (jour < a.dateAchat) return `Le paiement ne peut pas précéder l'achat, du ${jourEtMois(a.dateAchat)}.`;
  return jour > a.aujourdhui ? "Ce jour n'est pas encore passé." : null;
}

/**
 * La TVA d'une facture de fournisseur, en centimes : son TTC moins son HT,
 * tous deux lus dessus, jamais devinés. La même pour la ligne de banque
 * qu'elle justifie (`montantsDeLaLigne`) et pour l'achat qu'elle fait naître
 * (`achatDeLaFacture`).
 *
 * `null`, « à lire sur la pièce », quand l'un manque, ou que les deux ne
 * laissent pas une TVA entre zéro et le TTC. **Sans TVA (HT égal au TTC)**, la
 * facture est autoliquidée (la sous-traitance du bâtiment) ou d'un fournisseur
 * en franchise : ses totaux ne disent pas lequel, et une TVA de zéro dite
 * sûre passerait la première pour la seconde. Un HT nul ou au-dessus du TTC
 * est une lecture qui se contredit.
 */
export function tvaDeLaFacture(f: { ht: number | null; ttc: number | null }): number | null {
  if (f.ht === null || f.ttc === null || f.ht <= 0 || f.ht >= f.ttc) return null;
  return f.ttc - f.ht;
}

/**
 * L'achat qu'une facture déposée sur la fiche d'un fournisseur fait naître
 * (son choix du 21 décembre 2026, migration 0248) : son TTC et sa TVA, en
 * euros. `null` quand sa TVA n'est pas sûre (`tvaDeLaFacture`) : ses deux
 * totaux manquent, se contredisent, ou n'en portent pas (autoliquidée ou en
 * franchise, rien ne dit lequel). Elle reste alors sur la fiche, une ligne de
 * banque la paie comme avant, et il la note dans Ma TVA, où l'autoliquidation
 * se choisit.
 *
 * **Sa nature vient de la fiche** : un fournisseur vend du matériel, ses
 * matériaux et plants (601), et sa TVA compte au dossier comme dans Ma TVA ;
 * « Autre » l'enverrait au 471 d'attente, sans sa TVA. Un partenaire vend sa
 * main d'œuvre : « Autre », que sa comptable range. Dans les deux cas la
 * catégorie se change d'un appui.
 */
export function achatDeLaFacture(
  totaux: { totalHt: string | null; totalTtc: string | null },
  rubrique: RubriqueAchat
): { totalTtc: number; tvaTicket: number; nature: NatureAchat } | null {
  const ht = totaux.totalHt === null ? null : enCentimes(totaux.totalHt);
  const ttc = totaux.totalTtc === null ? null : enCentimes(totaux.totalTtc);
  const tva = tvaDeLaFacture({ ht, ttc });
  if (tva === null || ttc === null) return null;
  return { totalTtc: ttc / 100, tvaTicket: tva / 100, nature: natureDeLaRubrique(rubrique) };
}

/** La nature d'une facture reçue, d'après la fiche où elle est déposée (`achatDeLaFacture`). */
export function natureDeLaRubrique(rubrique: RubriqueAchat): NatureAchat {
  return rubrique === "fournisseur" ? "materiel" : "autre";
}

/**
 * Une facture reçue dont la lecture n'a pas rendu les deux totaux : elle n'est
 * pas entrée aux achats, et ses totaux se tapent (« Totaux non lus », son choix
 * du 22 décembre 2026, `appli/soignee/sans-banque-quatre-choix.html`). Une
 * facture LUE sans TVA (un sous-traitant autoliquidé, 800 € HT = TTC) a ses
 * totaux : elle n'entre pas d'office (`achatDeLaFacture`), et rien n'est à
 * taper. Un tableur n'est pas une pièce qui se montre : il n'a rien à taper.
 */
export function totauxATaper(facture: { genre: "devis" | "facture"; nature: "photo" | "pdf" | "tableur"; totalHt: string | null; totalTtc: string | null }): boolean {
  return facture.genre === "facture" && facture.nature !== "tableur" && (facture.totalHt === null || facture.totalTtc === null);
}

/**
 * UN DEVIS REÇU SE RETIRE, UNE FACTURE REÇUE NON : ses totaux ont pu entrer
 * dans Ma TVA et au dossier du comptable (`poserTotauxDuDevisRecu`), qu'un
 * retrait laisserait sans pièce. La même règle montre « Retirer » et borne
 * l'écriture en base (`retirerDevisRecu`).
 */
export const GENRE_QUI_SE_RETIRE = "devis" as const;
export function seRetire(piece: { genre: "devis" | "facture" }): boolean {
  return piece.genre === GENRE_QUI_SE_RETIRE;
}

/**
 * La TVA contenue dans un total qui la comprend déjà.
 *
 * **Le piège, et il coûte cher :** la TVA d'un ticket de 120 € à 20 % n'est pas
 * 120 × 0,20 = 24 €, mais 20 €. Le total est TTC : la taxe est dedans, pas
 * dessus. Se tromper d'un cinquième sur chaque ticket fausse le relevé d'un
 * bout à l'autre de l'année, et rien à l'écran ne le dirait.
 *
 * Rend `null` sur tout ce qui n'est pas calculable — un total absent, un taux
 * nul ou négatif. On n'invente pas un montant à partir de rien.
 *
 * **Un ticket se ventile par sa TVA d'abord**, comme la caisse l'imprime, et
 * son hors taxes en est le reste (`factureRepasExigee`). Une pièce qui part
 * d'un hors taxes, l'avoir ou le prix d'une étiquette, se ventile par lui
 * (`htAuTaux`).
 */
export function tvaDepuisTtc(totalTtc: number | null, tauxPourCent: number | null): number | null {
  if (totalTtc === null || tauxPourCent === null) return null;
  if (!Number.isFinite(totalTtc) || !Number.isFinite(tauxPourCent)) return null;
  if (tauxPourCent <= 0 || totalTtc < 0) return null;
  // Au centime le plus proche, la moitié vers le haut, comme la caisse qui
  // imprime le ticket : TVA = total × taux / (100 + taux). En décimal exact,
  // pas en flottant : une TVA qui tombe sur un demi centime s'arrondissait au
  // hasard de son écriture binaire. 0,09 € à 20 % (0,015 €) donnait bien
  // 0,02 €, mais 0,15 € (0,025 €) donnait 0,02 € au lieu de 0,03 € : un
  // centime perdu sur près d'un total sur dix à 20 % (sa réponse du
  // 29 décembre 2026 : « Faut faire ce qu'il y a de mieux »).
  return new Decimal(totalTtc).times(tauxPourCent).dividedBy(new Decimal(tauxPourCent).plus(100)).toDecimalPlaces(2).toNumber();
}

/**
 * Un montant écrit à la main, tel qu'il arrive du clavier.
 *
 * Accepte la virgule autant que le point, l'euro collé au chiffre, et les
 * espaces des milliers : le patron tape « 1 234,50 € » sans y penser, et un
 * champ qui refuse sa façon d'écrire est un champ qu'il abandonne.
 *
 * Rend `null` sur ce qui n'est pas un nombre — jamais zéro, qui serait un
 * montant, donc un mensonge — et sur un nombre négatif (`lireUnChampDuTicket`).
 *
 * **Lu par LA lecture d'un nombre tapé** (`chiffreCanonique`, vague 2 des
 * doublons, 17 décembre 2026), puis arrondi au centime en décimal. Ce champ
 * avait la sienne : tout ce qui n'était pas chiffre était retiré, puis les
 * chiffres collés, si bien que « 12/03 » valait 1 203 € et « 1e3 » 13 €, et
 * l'arrondi en nombre à virgule rendait « 1,005 » à 1 €.
 *
 * Le taux du ticket ne passe plus par ici (`tauxSaisi`) : lu comme un
 * montant, « 1000 » s'y lisait et faisait tomber l'écriture (le défaut relevé
 * le 19 décembre 2026).
 */
export function montantSaisi(texte: string | null | undefined): number | null {
  const lu = lireUnChampDuTicket(texte, "un montant", MONTANT_MAXIMAL);
  return lu.ok ? lu.montant : null;
}

/**
 * Le taux d'un ticket, lu comme la case le lit (`lireLeChampDuTicket`) :
 * `null` pour ce qui ne se lit pas, et pour ce qui dépasse 100 %. La TVA
 * calculée, le repas et le serveur lisent celui-ci, jamais un montant.
 */
export function tauxSaisi(texte: string | null | undefined): number | null {
  const lu = lireLeChampDuTicket("taux", String(texte ?? ""));
  return lu.ok ? lu.montant : null;
}

/**
 * Le même champ, qui dit POURQUOI il refuse : `null` pour un champ vide, la
 * phrase du refus pour ce qui ne s'écrit pas sur un ticket.
 *
 * **Sa demande du 17 décembre 2026 :** *« Le pire : un achat de TVA
 * s'enregistre à -50 € »*. Ce champ gardait le signe : un total de -50 €
 * entrait au relevé, et une TVA négative fausse la TVA à payer de tout le
 * mois. Un avoir de fournisseur n'est pas un ticket : il n'a pas d'écran ici.
 * Le refus se lit par la règle de toute case (`lireUnMontantAuCentime`), avec
 * la borne du champ : un montant pour le total et la TVA, 100 % pour le taux.
 */
function lireUnChampDuTicket(
  texte: string | null | undefined,
  quoi: string,
  maximum: number
): { ok: true; montant: number | null } | { ok: false; raison: string } {
  // pansement assumé : le champ du taux lit « 20 % » par cette lecture d'un montant ; refusé, la TVA calculée s'effacerait et le ticket se noterait sans TVA. Le prix en est que le total payé prend « 45 % » pour 45 €. La lecture d'un taux existe (`tauxTvaValide`, `reduction-devis.ts`) mais refuse « 20 % » : à retirer quand la règle des taux (cas 5 de l'inventaire) lira le « % ».
  const lu = lireUnMontantAuCentime(String(texte ?? "").replace(/\s*%\s*$/, ""), quoi, maximum);
  if (!lu.ok) return lu;
  return { ok: true, montant: lu.montant === null ? null : Number(lu.montant) };
}

/** Le nom de chaque nombre d'un ticket, dans la phrase qui le refuse. */
const QUOI_DU_TICKET = { ttc: "un total", taux: "un taux", tva: "une TVA" } as const;
type ChampDuTicket = keyof typeof QUOI_DU_TICKET;
/** Ce que chaque nombre d'un ticket peut porter : `taux_tva` est un numeric(5, 2), et un taux ne dépasse pas 100 %. */
const BORNE_DU_TICKET: Record<ChampDuTicket, number> = { ttc: MONTANT_MAXIMAL, taux: TAUX_TVA_MAXIMAL, tva: MONTANT_MAXIMAL };

/**
 * Un des trois nombres d'un ticket, lu avec SA phrase de refus.
 *
 * **Lu case par case par la feuille** : la case quittée sur un refus reprend
 * ce qu'elle portait (`useCaseQuiRefuse`), et la phrase est celle que
 * `refusDuTicket` rend au serveur, parce que c'est la même lecture.
 */
export function lireLeChampDuTicket(champ: ChampDuTicket, texte: string) {
  return lireUnChampDuTicket(texte, QUOI_DU_TICKET[champ], BORNE_DU_TICKET[champ]);
}

/**
 * La première phrase de refus des trois nombres d'un ticket, ou `null` s'ils
 * se lisent tous (vides compris : un ticket sans taux reste un ticket).
 *
 * **La même phrase sous la case et au retour du serveur** : la feuille éteint
 * son bouton et le dit, l'action refuse avec les mêmes mots ce qu'une requête
 * forgée enverrait (`CLAUDE.md`, la première règle : pas de doublon).
 */
export function refusDuTicket(champs: Record<ChampDuTicket, string>): string | null {
  for (const champ of Object.keys(QUOI_DU_TICKET) as ChampDuTicket[]) {
    const lu = lireLeChampDuTicket(champ, champs[champ]);
    if (!lu.ok) return lu.raison;
  }
  return null;
}

/** Un montant tel qu'il s'écrit dans un champ : « 18,90 », jamais « 18,9 ». */
export function enSaisie(montant: number): string {
  return montant.toFixed(2).replace(".", ",");
}

/**
 * Les champs de la feuille d'achat à son ouverture, depuis ce que la lecture
 * du ticket a rendu.
 *
 * **Rien ne s'invente** (sa décision du 27 octobre 2026, devant un ticket
 * Uber Eats de 18,90 € qui n'écrit aucune TVA) : un ticket lu sans taux
 * s'ouvre sans taux et sans TVA, et se note sans TVA (`tvaDuTicket`). Le taux
 * de 20 n'est proposé qu'à la saisie à la main, où il le voit et le change.
 * Un taux lu fait calculer la TVA (`tvaEcrite` faux : changer le taux la
 * refait) ; une TVA lue fait foi et ne s'écrase pas.
 */
export function saisieDepuisLaLecture(
  lu: { totalTtc: number | null; tauxTva: number | null; tvaDeductible: number | null } | null
): { ttc: string; taux: string; tva: string; tvaEcrite: boolean } {
  if (!lu) return { ttc: "", taux: "20", tva: "", tvaEcrite: false };
  const ttc = lu.totalTtc === null ? "" : enSaisie(lu.totalTtc);
  const taux = lu.tauxTva === null ? "" : String(lu.tauxTva).replace(".", ",");
  if (lu.tvaDeductible !== null) return { ttc, taux, tva: enSaisie(lu.tvaDeductible), tvaEcrite: true };
  const calcul = tvaDepuisTtc(lu.totalTtc, lu.tauxTva);
  return { ttc, taux, tva: calcul === null ? "" : enSaisie(calcul), tvaEcrite: false };
}

/**
 * La TVA écrite sur le ticket, depuis le champ de la feuille.
 *
 * **Un champ VIDE sous un total est un ticket sans TVA** : zéro, et rien ne se
 * récupère. Sa décision du 27 octobre 2026 ; avant, le bouton restait éteint
 * et le ticket ne pouvait pas se noter. Un champ illisible n'est pas une
 * absence (`null`), et sans total il n'y a pas d'achat à noter. L'écran et le
 * serveur lisent le champ par cette seule règle.
 */
export function tvaDuTicket(champ: string, totalTtc: number | null): number | null {
  if (totalTtc === null) return null;
  return champ.trim() === "" ? 0 : montantSaisi(champ);
}

/**
 * Ce qu'il faut au minimum pour enregistrer un achat.
 *
 * **Le fournisseur et la TVA, rien d'autre.** Le total et le taux sont utiles
 * mais pas indispensables : un ticket qui n'affiche que « TVA 3,20 € » se
 * saisit tel quel. Exiger davantage reviendrait à refuser l'achat plutôt qu'à
 * l'enregistrer incomplet — et un achat refusé est un achat perdu.
 */
export function achatComplet(fournisseur: string, tvaDeductible: number | null): boolean {
  return fournisseur.trim() !== "" && tvaDeductible !== null && tvaDeductible >= 0;
}

// ─── Ce qui se récupère ──────────────────────────────────────────────────────

/** Ce qu'est un achat. Une ligne sans nature est un achat d'avant le
 *  13 octobre 2026 : elle compte comme elle comptait, rien n'est réécrit. */
export const NATURES_ACHAT = ["carburant", "materiel", "repas", "hotel", "transport", "autre"] as const;
export type NatureAchat = (typeof NATURES_ACHAT)[number];

/** Le mot de la puce, celui qu'il touche. */
export const LIBELLE_NATURE: Record<NatureAchat, string> = {
  carburant: "Carburant",
  materiel: "Matériel",
  repas: "Repas",
  hotel: "Hôtel",
  transport: "Train, taxi",
  autre: "Autre",
};

export type VehiculeAchat = "utilitaire" | "voiture";
export type RepasAchat = "affaires" | "perso";

export function estNatureAchat(v: unknown): v is NatureAchat {
  return typeof v === "string" && (NATURES_ACHAT as readonly string[]).includes(v);
}

/**
 * Le mot d'un achat entré par sa pièce. La facture déposée sur la fiche d'un
 * fournisseur (migration 0248) se dit « Facture » partout où un ticket se dit
 * « Ticket » : le même achat ne porte pas deux noms selon l'écran.
 */
export function motDuTicket(t: { facture: boolean }): "Facture" | "Ticket" {
  return t.facture ? "Facture" : "Ticket";
}

/**
 * Le nom commun de plusieurs achats proposés ensemble, et son genre : des
 * tickets, des factures, ou des pièces quand les deux se mêlent. Même règle
 * que `motDuTicket` : une facture parmi eux ne se dit pas « ticket ».
 */
export function motDesPieces(ts: readonly { facture: boolean }[]): { mot: "ticket" | "facture" | "pièce"; feminin: boolean } {
  const factures = ts.filter((t) => t.facture).length;
  if (factures === 0) return { mot: "ticket", feminin: false };
  return { mot: factures === ts.length ? "facture" : "pièce", feminin: true };
}

/**
 * Ce qu'est l'achat, dit en mots pour la liste : « Carburant d'une voiture »,
 * « Repas d'affaires avec M. Durand ». `null` pour un achat d'avant le
 * 13 octobre 2026, qui n'a pas de nature : on ne lui en invente pas. La
 * facture déposée sur la fiche d'un fournisseur (migration 0248) se dit
 * « Facture » : sa nature, « Autre », ne dit rien d'elle.
 *
 * Des phrases, ni point médian ni tiret (`CLAUDE.md` §3).
 */
export function natureEnMots(a: {
  nature: NatureAchat | null;
  vehicule: VehiculeAchat | null;
  repas: RepasAchat | null;
  avecQui: string | null;
  facture: boolean;
}): string | null {
  if (a.facture) return motDuTicket(a);
  if (a.nature === null) return null;
  if (a.nature === "carburant") {
    if (a.vehicule === "utilitaire") return "Carburant d’un utilitaire";
    if (a.vehicule === "voiture") return "Carburant d’une voiture";
    return "Carburant";
  }
  if (a.nature === "repas") {
    if (a.repas === "perso") return "Repas perso";
    if (a.repas === "affaires") {
      const qui = a.avecQui?.trim();
      return qui ? `Repas d’affaires avec ${qui}` : "Repas d’affaires";
    }
    return "Repas";
  }
  return LIBELLE_NATURE[a.nature];
}

/** Jusqu'où la note du restaurant suffit (BOI-TVA-DECLA-30-20-20 § 140). */
export const SEUIL_NOTE_REPAS_HT = 150;

/**
 * Faut-il une vraie facture plutôt que la note ?
 *
 * **Le seuil se lit sur le HT, jamais sur le total payé** : 150 € HT à 10 %
 * font 165 € TTC. Un HT qu'on ne peut pas calculer ne se suppose pas sous le
 * seuil : c'est la pièce la plus exigeante qu'on demande alors.
 */
export function factureRepasExigee(totalTtc: number | null, tauxPourCent: number | null): boolean {
  if (totalTtc === null || tauxPourCent === null || !(tauxPourCent > 0)) return true;
  // Son hors taxes est ce que le ticket ne doit pas à la TVA qu'il imprime
  // (`tvaDepuisTtc`) : un ticket se ventile une seule fois. Au centime : 165,00 €
  // à 10 % font 150,00 € HT, qui est AU seuil, pas au delà.
  const tva = tvaDepuisTtc(totalTtc, tauxPourCent);
  if (tva === null) return true;
  return new Decimal(totalTtc).minus(tva).greaterThan(SEUIL_NOTE_REPAS_HT);
}

export type AchatARecuperer = {
  nature: NatureAchat;
  vehicule: VehiculeAchat | null;
  repas: RepasAchat | null;
  avecQui: string | null;
  pourquoi: string | null;
  /** La mention de l'entreprise sur la note, ou la facture à son nom au delà
   *  du seuil : il la coche, Atlas ne la voit pas. */
  justificatif: boolean;
  totalTtc: number | null;
  tauxTva: number | null;
  /** La TVA écrite sur le ticket, celle qu'il a payée. */
  tvaTicket: number;
};

/**
 * La TVA qui compte, et ce qui manque pour qu'elle compte.
 *
 * | | |
 * |---|---|
 * | carburant d'un utilitaire | 100 % |
 * | carburant d'une voiture | 80 % (essence et gazole alignés depuis 2022) |
 * | matériel, autre | 100 %, comme avant |
 * | hôtel, train, taxi, repas perso | 0 % : noté, jamais compté |
 * | repas d'affaires | 100 % **seulement** avec ses trois preuves |
 *
 * **Le repas d'affaires** — sa consigne du 13 octobre 2026, *« qu'on ne puisse
 * pas nous reprocher quoi que ce soit »*. BOI-TVA-DECLA-30-20-20 § 150 : la
 * déduction est subordonnée à l'identification du client sur la note (§ 140 :
 * une facture complète au delà de 150 € HT). Et pour un contrôle, avec qui et
 * pourquoi. Il en manque une : le repas est noté, sa TVA ne compte pas, et
 * `manques` le dit pour qu'il complète.
 *
 * **Un choix absent n'est jamais supposé** : un carburant sans véhicule, un
 * repas sans « affaires » ni « perso », rendent zéro et nomment ce qui manque.
 * L'écran coche Utilitaire et Perso d'avance ; ce n'est pas à la règle de le
 * faire à sa place.
 */
export function recuperation(a: AchatARecuperer): { tvaRecuperee: number; manques: string[] } {
  const manques: string[] = [];
  let part = 0;

  switch (a.nature) {
    case "carburant":
      if (a.vehicule === "utilitaire") part = 1;
      else if (a.vehicule === "voiture") part = 0.8;
      else manques.push("le véhicule");
      break;
    case "materiel":
    case "autre":
      part = 1;
      break;
    case "hotel":
    case "transport":
      part = 0;
      break;
    case "repas":
      if (a.repas === "perso") break;
      if (a.repas !== "affaires") {
        manques.push("affaires ou perso");
        break;
      }
      if (!a.avecQui?.trim()) manques.push("avec qui");
      if (!a.pourquoi?.trim()) manques.push("pourquoi");
      if (!a.justificatif) {
        manques.push(
          factureRepasExigee(a.totalTtc, a.tauxTva)
            ? "la facture au nom de l’entreprise"
            : "le nom de l’entreprise sur la note"
        );
      }
      if (manques.length === 0) part = 1;
      break;
  }

  return { tvaRecuperee: Math.round(a.tvaTicket * part * 100) / 100, manques };
}

/**
 * COMMENT LA TVA D'UN TICKET SUIT SON TOTAL : son taux, et la part qui se
 * récupère (`recuperation`). Sa comptable corrige un total mal lu, et la TVA
 * se propose aussitôt ; elle la tape si la photo en dit une autre.
 *
 * Un ticket dont le taux n'a pas été lu prend 20 %, celui de presque tous ses
 * achats ; un ticket sans TVA n'en propose aucune. Un achat d'avant les natures
 * (13 octobre 2026) compte toute la sienne, comme il comptait.
 */
export type RegleDeLaTva = { taux: number | null; part: number };

export function regleDeLaTva(a: Omit<AchatARecuperer, "nature"> & { nature: NatureAchat | null }): RegleDeLaTva {
  return {
    taux: a.tvaTicket > 0 ? (a.tauxTva ?? 20) : null,
    part: a.nature === null ? 1 : recuperation({ ...a, nature: a.nature, tvaTicket: 1 }).tvaRecuperee,
  };
}

/** Le refus d'une TVA plus grande que ce qu'elle a servi à payer. */
export const TVA_SOUS_LE_TOTAL = "La TVA ne dépasse pas le total.";

/** La TVA de ce total sous cette règle : celle qu'imprime le ticket, et celle qui compte. */
export function tvaDuTotal(totalTtc: number, r: RegleDeLaTva): { ticket: number; comptee: number } {
  const ticket = tvaDepuisTtc(totalTtc, r.taux) ?? 0;
  return { ticket, comptee: Math.round(ticket * r.part * 100) / 100 };
}

/**
 * Pourquoi une ligne compte MOINS que la TVA de son ticket, et sur combien.
 *
 * *Sa remarque du 23 octobre 2026 : « le comptable va lire le ticket TVA 8,33
 * et voir TVA enregistrée 6 et quelque, et ne va pas comprendre pourquoi ».*
 * Il a retenu la planche B (`appli/tva-voiture-80.html`) : la raison sous le
 * nom, « sur 8,33 € » sous la TVA. Ce qui compte toute sa TVA se tait, et un
 * achat d'avant les natures n'a pas de raison qu'on lui inventerait.
 *
 * La raison se lit dans ce que `recuperation` a décidé, jamais recalculée à
 * côté : la TVA comptée vient de la base.
 */
export function pourquoiMoinsQueLeTicket(a: {
  nature: NatureAchat | null;
  vehicule: VehiculeAchat | null;
  repas: RepasAchat | null;
  tvaTicket: string | null;
  tvaDeductible: string;
}): { mot: string; tvaTicket: string } | null {
  if (a.nature === null || a.tvaTicket === null) return null;
  if (Math.round(Number(a.tvaDeductible) * 100) >= Math.round(Number(a.tvaTicket) * 100)) return null;
  const mot = (() => {
    switch (a.nature) {
      case "carburant":
        return a.vehicule === "voiture" ? "Voiture, 80 %" : "Véhicule à choisir";
      case "repas":
        if (a.repas === "affaires") return "Repas d’affaires, preuves à compléter";
        if (a.repas === "perso") return "Repas perso, non récupérable";
        return "Repas, affaires ou perso à choisir";
      default:
        return `${LIBELLE_NATURE[a.nature]}, non récupérable`;
    }
  })();
  return { mot, tvaTicket: a.tvaTicket };
}

/**
 * L'AUTOLIQUIDATION : la facture d'un sous-traitant du bâtiment arrive sans
 * TVA, avec la mention « Autoliquidation ». C'est l'artisan qui la doit, sur le
 * hors taxe, au taux des travaux (sa planche `appli/soignee/autoliquidation.html`,
 * validée le 30 novembre 2026).
 *
 * | | |
 * |---|---|
 * | 20 % | le taux d'une sous-traitance (BOFiP du 9 septembre 2026 : le 10 % n'y vaut plus) |
 * | 5,5 % | seulement une rénovation énergétique certifiée sur le devis ou la facture |
 *
 * **À la TVA**, elle est due et déduite du même montant : elle se déclare,
 * elle ne coûte rien. **En franchise**, elle est due et ne se déduit pas
 * (BOI-TVA-DECLA-10-10-20 § 140 et § 537 ; confiance moyenne, question posée
 * au comptable) : elle coûte ce qu'elle vaut.
 */
export const TAUX_AUTOLIQUIDATION = [20, 5.5] as const;
export type TauxAutoliquidation = (typeof TAUX_AUTOLIQUIDATION)[number];

export function estTauxAutoliquidation(v: unknown): v is TauxAutoliquidation {
  return typeof v === "number" && (TAUX_AUTOLIQUIDATION as readonly number[]).includes(v);
}

/** La TVA due sur le hors taxe, au centime ; `null` tant que le montant n'est pas lisible. */
export function tvaAutoliquidee(baseHt: number | null, taux: TauxAutoliquidation): number | null {
  if (baseHt === null || !(baseHt > 0)) return null;
  return Math.round(baseHt * taux) / 100;
}

/** Ce qu'un achat autoliquidé fait entrer : la TVA due, et la part qui se déduit. */
export function achatAutoliquide(a: { baseHt: number | null; taux: TauxAutoliquidation; franchise: boolean }): { tvaAutoliquidee: number; tvaRecuperee: number } | null {
  const due = tvaAutoliquidee(a.baseHt, a.taux);
  if (due === null) return null;
  return { tvaAutoliquidee: due, tvaRecuperee: a.franchise ? 0 : due };
}

/**
 * La facture suivante d'un fournisseur autoliquidé allume l'interrupteur
 * d'avance : le nom se compare sans casse ni espaces, comme il l'écrit.
 */
export function nomDeFournisseur(nom: string): string {
  return nom.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLocaleUpperCase("fr-FR");
}

/**
 * Où chaque montant de l'autoliquidation s'écrit sur la déclaration (sa
 * planche `appli/soignee/cases-de-la-declaration.html`, validée le
 * 30 novembre 2026 ; notice 3310-CA3 2026, `docs/coins-du-ticket-et-fec.md`) :
 * la base en ligne A2, la taxe sur la ligne de son taux (08 à 20 %, 09 à
 * 5,5 %), la même taxe déduite en ligne 20.
 *
 * **En franchise, rien** : l'artisan n'y dépose pas de CA3, et dire « déduite
 * en ligne 20 » serait faux. Ce qu'il dépose alors n'est pas vérifié ici :
 * l'écran se tait plutôt que de deviner (`docs/AGENT.md` §3).
 */
export type CasesDeLaDeclaration = { base: "A2"; taxe: ("08" | "09")[]; deduction: "20" };

const LIGNE_DU_TAUX: Record<TauxAutoliquidation, "08" | "09"> = { 20: "08", 5.5: "09" };

export function casesDeLaDeclaration(taux: readonly number[], franchise: boolean): CasesDeLaDeclaration | null {
  if (franchise) return null;
  const lignes = [...new Set(taux.filter(estTauxAutoliquidation).map((t) => LIGNE_DU_TAUX[t]))].sort();
  return lignes.length === 0 ? null : { base: "A2", taxe: lignes, deduction: "20" };
}
