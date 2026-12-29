import Decimal from "decimal.js";
import { nombreAccorde } from "./accord";
import { filtrerClientsParNom, normaliserPourRecherche } from "./recherche-client";
import { rangerParNom } from "./bandes-clients";
import { tarifsCorrespondants, tarifsLesPlusPrecis } from "./tarifs-correspondants";
import { tarifAvecSonHomme } from "./main-oeuvre-dictee";
import { enEuros, memeValeur } from "./euros";
import { nombreDicte } from "./prestation-structuree";
import { jourNumerique } from "./jour";
import { htAuTaux, tauxLisible, tauxTvaValide, ttcAuTaux, TAUX_USUELS } from "./reduction-devis";
import { TAUX_SANS_TVA } from "./autoliquidation";
import { champDuModele } from "./json-du-modele";
import { enCapitale } from "./capitale";

/**
 * CE QU'IL PAIE, ET LA MARGE QU'IL Y MET — sa planche du 18 et du 19 octobre
 * 2026 (`appli/reglages-fournisseurs-partenaires.html`, validée).
 *
 * Ses règles, tranchées par lui et à ne pas rouvrir :
 *
 * | | |
 * |---|---|
 * | l'ordre des prix d'une ligne dictée | **son prix de vente** (Réglages, Tarifs), puis **prix d'achat × marge**, puis **« à chiffrer »**, jamais zéro (« le A », 19 octobre) |
 * | les marges | deux générales, le matériel (fournisseurs) et la main d'œuvre (partenaires) ; une marge propre possible par société |
 * | la marge se tape en POUR CENT | sa planche B du 20 novembre 2026 (`appli/sans-marge-sur-les-pieces.html`) : « 30 » fait 30 %, « 0 » fait sans marge. La base garde le coefficient (1,30) : aucune migration, et le calcul ne bouge pas |
 * | vide n'est pas « sans marge » | une case oubliée laisse la ligne « à chiffrer » ; la lire comme 0 % vendrait au prix d'achat sans rien dire |
 * | au-dessus de 200 % | une faute de frappe : refusée |
 *
 * Fonctions pures : l'écran, le serveur et le devis dicté lisent les mêmes.
 */

export type RubriqueAchat = "fournisseur" | "partenaire";

/** « m » et « ml » : un prix au mètre linéaire, quelle que soit l'écriture choisie. */
export function auMetreLineaire(unite: string | null | undefined): boolean {
  return unite === "m" || unite === "ml";
}

/** Le coefficient le plus haut, 200 % de marge. */
export const MARGE_MAX = 3;

/** Les unités d'une ligne, celles de la planche. */
export const UNITES_ACHAT: Record<RubriqueAchat, readonly string[]> = {
  // « ml » à côté de « m » : sa demande du 20 novembre 2026. Les deux disent un
  // mètre linéaire (`auMetreLineaire`), et le plan d'arrosage les lit pareil.
  fournisseur: ["pièce", "sac", "m", "ml", "m²", "m³", "kg", "palette"],
  partenaire: ["heure", "journée", "m", "m²", "forfait"],
};

const virgule = (n: number | string) => String(n).replace(".", ",");


/**
 * Une marge tapée, EN POUR CENT, rendue en coefficient pour la base : « 30 »
 * donne 1.30, « 0 » donne 1.00 (sans marge). Vide : pas de marge (la générale
 * reprend, ou la ligne reste à chiffrer).
 *
 * **Un nombre entier seulement.** La base garde deux décimales au coefficient :
 * 12,5 % y deviendrait 13 % sans le dire. Et « 1,30 », l'ancienne façon de
 * taper, ne se lit pas comme 1,3 % : elle est refusée, avec ce qu'il faut taper.
 */
export function lireMarge(brut: string): { ok: true; marge: string | null } | { ok: false; raison: string } {
  const t = brut.replace(/\s/g, "").replace(/%$/, "");
  if (t === "") return { ok: true, marge: null };
  if (!/^\d+$/.test(t)) return { ok: false, raison: "Tapez la marge en pour cent : 30 pour 30 %." };
  const coefficient = new Decimal(t).dividedBy(100).plus(1);
  if (coefficient.greaterThan(MARGE_MAX)) return { ok: false, raison: "Au-delà de 200 %, vérifiez le chiffre." };
  return { ok: true, marge: coefficient.toFixed(2) };
}

/** Le coefficient de la base, écrit en pour cent dans la case : « 30 », « 0 », ou rien. */
export function margeEnPourcent(marge: string | null): string {
  return marge === null ? "" : new Decimal(marge).minus(1).times(100).toDecimalPlaces(0).toString();
}

/** Une marge en mots : « 30 % », ou « sans marge » pour 0 %. */
export function margeEnMots(marge: string | number): string {
  const pourcent = margeEnPourcent(String(marge));
  return pourcent === "0" ? "sans marge" : `${pourcent} %`;
}

/**
 * L'adresse mail d'un fournisseur, tapée sur sa fiche. Vide : pas d'adresse, et
 * le mail s'ouvrira sans destinataire. La base refuse la même chose (0133).
 */
export function lireAdresseMail(brut: string): { ok: true; email: string | null } | { ok: false; raison: string } {
  const email = brut.trim();
  if (email === "") return { ok: true, email: null };
  if (email.length > 200 || /\s/.test(email) || !/^[^@]+@[^@]+$/.test(email)) return { ok: false, raison: "Tapez une adresse comme commande@fournisseur.fr." };
  return { ok: true, email };
}

/**
 * Le téléphone d'un fournisseur, tapé ou lu sur son devis (migration 0189).
 * Vide : pas de téléphone. Des chiffres, des espaces, « + », « . », « - » et
 * des parenthèses, au moins six chiffres : « appelez-nous » ne s'enregistre pas.
 */
export function lireTelephone(brut: string): { ok: true; telephone: string | null } | { ok: false; raison: string } {
  const t = brut.replace(/\s+/g, " ").trim();
  if (t === "") return { ok: true, telephone: null };
  const chiffres = t.replace(/\D/g, "").length;
  if (t.length > 30 || !/^\+?[\d\s.()-]+$/.test(t) || chiffres < 6) return { ok: false, raison: "Tapez un numéro comme 04 75 12 34 56." };
  return { ok: true, telephone: t };
}

/**
 * Le nom d'une fourniture tel qu'il s'enregistre : la règle de tout champ lu
 * (`champDuModele`, les espaces resserrés), 160 signes au plus. `null` : pas
 * de nom, et le prix se refuse. Tapé, lu sur un devis ou sur une étiquette, il
 * passe par cette seule règle.
 */
export function nomDuPrix(brut: unknown): string | null {
  return champDuModele(brut, 160);
}

/** La plus longue référence d'article : la case « Réf. » de l'écran, et la base (migrations 0277, 0278). */
export const REFERENCE_AU_PLUS = 60;

/**
 * Le nom d'une société (fournisseur, partenaire) ou d'un document reçu, tel
 * qu'il se range : une ligne, 120 signes au plus, par la même règle. `null` :
 * rien d'écrit. Tapé sur la fiche, relu d'une étiquette ou d'un ticket.
 */
export function nomDeLaSociete(brut: unknown): string | null {
  return champDuModele(brut, 120);
}

/**
 * Sa référence (le code de l'article, ou le code-barres), par la même règle :
 * 60 signes au plus, `null` si rien n'est écrit. Lue sur un devis, sur une
 * étiquette, renvoyée par l'écran, ou tapée dans la case « Réf. » d'une ligne
 * de devis ou de facture (sa A du 28 décembre 2026), elle ne se borne qu'ici.
 */
export function referenceDuPrix(brut: unknown): string | null {
  return champDuModele(brut, REFERENCE_AU_PLUS);
}

/** Le plus long début ou fin de message gardé (0133). */
export const MORCEAU_DE_MESSAGE_MAX = 2000;

/** Le début ou la fin de SON message à un fournisseur. Vide : celui d'office reprend. */
export function lireMorceauDeMessage(brut: string): string | null {
  const t = brut.replace(/\r\n?/g, "\n").trim().slice(0, MORCEAU_DE_MESSAGE_MAX);
  return t === "" ? null : t;
}

const ARTICLE_DE_L_UNITE: Record<string, string> = {
  pièce: "la pièce",
  palette: "la palette",
  journée: "la journée",
  heure: "l’heure",
  forfait: "le forfait",
};

/** « 8,90 € HT le sac » : un prix d'achat, tel qu'il le paie. */
export function prixDAchatEnMots(p: { prixHt: string; unite: string }): string {
  return `${enEuros(p.prixHt)} HT ${ARTICLE_DE_L_UNITE[p.unite] ?? `le ${p.unite}`}`;
}

/**
 * « Matériaux Garnier, 8,90 € HT le sac » : ce qui reste écrit sous une ligne
 * chiffrée depuis un prix d'achat, pour lui seul (sa planche du 20 novembre
 * 2026, `appli/le-prix-d-une-piece.html`). L'écran l'écrit au toucher, le
 * serveur le recopie en base : la même phrase des deux côtés. **Elle dit ce
 * qui a chiffré la ligne** (`coutDAchat`) : « 18,99 € TTC » en franchise.
 */
export function achatRetenuEnMots(c: { societeNom: string; cout: CoutDAchat; unite: string }): string {
  return `${c.societeNom}, ${coutEnMots(c.cout)} ${ARTICLE_DE_L_UNITE[c.unite] ?? `le ${c.unite}`}`;
}

// ── La TVA d'un prix d'achat : sa question du 28 décembre 2026 ──────────────
//
// *« je me demande si on peux pas noter aussi la tva que je vais payer qlq
// part ? »*, puis *« il faut noter prendre le prix ttc lappli prend le prix
// ht »*. Sa planche (`appli/soignee/tva-du-prix-d-achat.html`), qu'il a fait
// coder : le hors taxes, puis ce qu'il paie TVA comprise ; la TVA de chaque
// ligne se lit sur le devis, et se donne d'un toucher quand rien ne l'imprime.

/**
 * Les taux d'un prix d'achat, dans l'ordre de ses pastilles : 5,5, 10 et 20 %,
 * puis « Sans TVA » (un fournisseur en franchise, une sous-traitance
 * autoliquidée). Les taux français usuels du devis (`TAUX_USUELS`), du plus bas
 * au plus haut : une seule liste.
 */
export const TAUX_D_ACHAT: readonly string[] = [
  ...TAUX_USUELS.filter((t) => t !== TAUX_SANS_TVA).sort((a, b) => new Decimal(a).comparedTo(b)),
  TAUX_SANS_TVA,
];

/**
 * Le taux d'un prix d'achat, lu sur un devis ou touché sur une pastille, ou
 * `null`. **Un taux hors de la liste ne se garde pas** : un « 55 » lu pour
 * « 5,5 » ferait payer dix fois sa TVA, et la ligne dit alors « TVA à
 * donner ». Le signe « % » et les espaces d'un taux imprimé ne comptent pas.
 */
export function tauxDAchat(brut: unknown): string | null {
  const t = brut === null || brut === undefined ? null : tauxTvaValide(String(brut).replace(/[\s%]/g, ""));
  return t !== null && TAUX_D_ACHAT.includes(t) ? t : null;
}

/** Ce qu'une pastille de TVA dit : « 5,5 % », « Sans TVA ». */
export function pastilleDeTva(taux: string): string {
  return new Decimal(taux).isZero() ? "Sans TVA" : `${tauxLisible(taux)} %`;
}

/** Le refus d'un taux qui n'est pas l'une de ses pastilles (une requête forgée). */
export const TVA_A_CHOISIR = "Choisissez sa TVA : 5,5, 10 ou 20 %, ou sans TVA.";

/** Ce que l'achat coûte, et ce que ce montant comprend. */
export type CoutDAchat = { montant: string; taxe: "HT" | "TTC" | "sans TVA" };

/**
 * Un prix tel que la base le garde : son hors taxes, son taux, et le TTC
 * qu'il a donné quand il l'a donné TTC (migration 0281), `null` sinon.
 */
export type PrixEtSaTva = { prixHt: string; tauxTva: string | null; prixTtc: string | null };

/**
 * LE PRIX D'UN TTC QU'IL DONNE : le prix public d'une étiquette touché (sa
 * réponse « Il faut la A » du 29 décembre 2026, planche
 * `appli/soignee/prix-de-l-etiquette.html`). La case reste hors taxes, et le
 * TTC s'y ramène à sa TVA ; **le TTC se garde**, parce que son hors taxes au
 * centime ne le redonne pas toujours (`htAuTaux`). Sans TVA, le hors taxes est
 * le TTC.
 */
export function prixDonneTtc(ttc: string, tauxTva: string): { prixHt: string; prixTtc: string } {
  return { prixHt: htAuTaux(ttc, tauxTva).toFixed(2), prixTtc: new Decimal(ttc).toFixed(2) };
}

/**
 * Ce qu'il paie TVA comprise, à un taux connu : le TTC qu'il a donné, sinon
 * celui que son hors taxes donne à ce taux. Donné TTC, c'est lui qu'il paie :
 * son hors taxes ne le redonne pas toujours.
 */
function ttcAuTauxConnu(prixHt: string, tauxTva: string, prixTtc: string | null): string {
  return prixTtc !== null ? new Decimal(prixTtc).toFixed(2) : ttcAuTaux(prixHt, tauxTva).toFixed(2);
}

/**
 * CE QUE L'ACHAT LUI COÛTE, À L'UNITÉ : ce qui se multiplie par sa marge.
 *
 * **Selon son réglage « Votre TVA »** (Mon entreprise), jamais selon son cas
 * (`CLAUDE.md` §3). Une entreprise soumise à la TVA récupère celle qu'elle
 * paie : son coût est le hors taxes. En franchise, elle ne la récupère pas :
 * c'est le TTC qu'elle paie et qui lui coûte.
 *
 * **En franchise, un prix dont la TVA n'est pas connue ne coûte rien de
 * connu** (`null`) : sa réponse « La À » du 28 décembre 2026, la ligne de son
 * devis reste à chiffrer jusqu'à ce qu'il la donne. Le hors taxes la
 * chiffrerait trop bas, sans le dire.
 */
export function coutDAchat(p: PrixEtSaTva, regimeTva: "assujettie" | "franchise"): CoutDAchat | null {
  if (regimeTva !== "franchise") return { montant: new Decimal(p.prixHt).toFixed(2), taxe: "HT" };
  if (p.tauxTva === null) return null;
  if (new Decimal(p.tauxTva).isZero()) return { montant: new Decimal(p.prixHt).toFixed(2), taxe: "sans TVA" };
  return { montant: ttcAuTauxConnu(p.prixHt, p.tauxTva, p.prixTtc), taxe: "TTC" };
}

/**
 * LE MONTANT QU'UN PRIX D'ACHAT DIT : ce qu'il lui coûte (`coutDAchat`) ; en
 * franchise, sa TVA à donner, le hors taxes pour ce qu'il est, qui ne chiffre
 * rien. La seule règle de ce qu'un prix d'achat montre, en mots sous la ligne
 * comme dans une phrase de chiffrage (la revue de la batterie commune du
 * 29 décembre 2026 : l'écran du devis l'écrivait aussi, à côté).
 */
export function montantQuIlDit(c: { prixHt: string; cout: CoutDAchat | null }): CoutDAchat {
  return c.cout === null ? { montant: c.prixHt, taxe: "HT" } : c.cout;
}

/** « 18,99 € TTC », « 8,00 € HT », « 24,00 € sans TVA ». */
export function coutEnMots(cout: CoutDAchat): string {
  return `${enEuros(cout.montant)} ${cout.taxe}`;
}

/**
 * Le montant d'un achat dans une phrase de chiffrage, et le mot qui le suit :
 * rien après le hors taxes de qui récupère la TVA (la phrase d'avant, telle
 * quelle), « TTC » ou « sans TVA » en franchise, et « HT » quand la TVA est à
 * donner.
 */
export function montantDAchat(c: { prixHt: string; cout: CoutDAchat | null }): { montant: string; apres: string } {
  const { montant, taxe } = montantQuIlDit(c);
  return { montant, apres: c.cout !== null && c.cout.taxe === "HT" ? "" : ` ${taxe}` };
}

/** Ce qu'un prix sans taux connu dit, partout où il se montre. */
export const TVA_A_DONNER = "TVA à donner";

/**
 * Sous le prix d'une fiche, à côté de son hors taxes : ce qu'il paie, quel que
 * soit son réglage (sa planche : *« le prix ht puis le prix avec la tva que je
 * vais payer »*).
 */
export function tvaDuPrixEnMots(p: PrixEtSaTva): string {
  if (p.tauxTva === null) return TVA_A_DONNER;
  if (new Decimal(p.tauxTva).isZero()) return "sans TVA";
  return `${enEuros(ttcAuTauxConnu(p.prixHt, p.tauxTva, p.prixTtc))} TTC`;
}

/**
 * **Un geste qui ne dit pas la TVA ne la défait pas** : un devis qui ne
 * l'imprime pas, une étiquette ou un prix touché sans pastille. Elle est celle
 * de la pièce chez ce fournisseur, donnée une fois (sa planche du 28 décembre
 * 2026). Le serveur l'écrit (`quiRemplace`), la feuille du devis lu la montre
 * avant son appui.
 */
export function tvaQuiDemeure(dite: string | null, celleDuPrix: string | null): string | null {
  return dite ?? celleDuPrix;
}

/** « , TVA 5,5 % » : ce que la source d'un prix ajoute quand il en a une. */
export function tvaDeLaSource(tauxTva: string | null): string {
  return tauxTva === null || new Decimal(tauxTva).isZero() ? "" : `, TVA ${tauxLisible(tauxTva)} %`;
}

/**
 * Sous la case d'une feuille de prix, ce qu'il paiera : *« Vous payez
 * 25,32 € TTC, TVA 5,5 % comprise. »* ; sans taux choisi, ce qu'il reste à
 * faire. `prixHt` : ce que la case lit, `null` quand elle ne lit rien.
 * `prixTtc` : le TTC que la feuille tient (le prix d'une étiquette touché, le
 * TTC gardé d'un prix), qui se dit tel quel.
 */
export function ceQuIlPaieraEnMots(prixHt: string | null, tauxTva: string | null, prixTtc: string | null): string {
  if (tauxTva === null) return prixTtc === null ? "Sa TVA, imprimée sur la facture : un toucher." : "Sa TVA, et le prix de l’étiquette se pose hors taxes : un toucher.";
  if (prixHt === null) return "";
  if (new Decimal(tauxTva).isZero()) return `Sans TVA : vous payez ${enEuros(prixHt)}.`;
  return `Vous payez ${enEuros(ttcAuTauxConnu(prixHt, tauxTva, prixTtc))} TTC, TVA ${tauxLisible(tauxTva)} % comprise.`;
}

/** Ce qui empêche un prix d'achat de chiffrer une ligne : sa marge, ou en franchise sa TVA. */
export type CeQuiManque = "marge" | "tva";

/**
 * Le refus d'un prix d'achat choisi sous une ligne qu'il ne peut pas chiffrer.
 * Écrit une fois pour l'écran qui le pose tout de suite et le serveur qui le
 * relit : les deux le recopiaient chacun.
 */
export function ceQuiManqueEnMots(manque: CeQuiManque, rubrique: RubriqueAchat): string {
  if (manque === "tva") return "La TVA de ce prix est à donner, dans Ce que je paie.";
  return rubrique === "partenaire"
    ? "Votre marge sur la main d’œuvre est à donner, dans Ce que je paie."
    : "Votre marge sur le matériel est à donner, dans Ce que je paie.";
}

/**
 * CE QU'UN PRIX D'ACHAT LAISSE SUR LA LIGNE QU'IL CHIFFRE : le fournisseur en
 * mots, pour lui seul (migration 0188), et la référence de l'article, que le
 * devis en cases imprime (migration 0277). Les deux viennent du même choix ;
 * un prix retapé ôte la mention du fournisseur et garde la référence, qui nomme
 * l'article et non d'où vient son prix (`lignes-prix.ts`, depuis le
 * 28 décembre 2026). Une référence vide ne se recopie pas : la case reste
 * vide. Les mots disent ce qu'il paie (`coutDAchat`) : un prix dont la TVA
 * est à donner, en franchise, ne chiffre rien et ne laisse rien
 * (`prixDepuisAchat`, seul à l'appeler pour une ligne).
 */
export function ceQueLAchatLaisse(c: { societeNom: string; cout: CoutDAchat; unite: string; reference: string | null }): {
  achatRetenu: string;
  reference: string | null;
} {
  return { achatRetenu: achatRetenuEnMots(c), reference: referenceDuPrix(c.reference) };
}

/** La marge qui vaut chez une société : la sienne, sinon la générale de sa rubrique. */
export function margeQuiVaut(propre: string | null, generale: string | null): string | null {
  return propre ?? generale;
}

/** Ce que la carte d'une société dit de sa marge. */
export function ligneDeMarge(propre: string | null, generale: string | null): string {
  const vaut = margeQuiVaut(propre, generale);
  if (vaut === null) return "Marge à donner";
  const mots = margeEnMots(vaut);
  return `${mots === "sans marge" ? "Sans marge" : `Marge ${mots}`}${propre !== null ? ", la sienne" : ""}`;
}

/** Ce que la fiche dit sous la case de sa marge. */
export function phraseDeLaMargePropre(propre: string | null, generale: string | null): string {
  if (propre !== null) {
    return `La sienne. Videz la case pour reprendre la marge générale${generale !== null ? ` (${margeEnMots(generale)})` : ""}.`;
  }
  if (generale !== null) return `Votre marge générale, ${margeEnMots(generale)}. Tapez-en une autre pour lui seul.`;
  return "Pas encore donnée.";
}

/**
 * Les deux lettres du rond d'une société, comme celui d'un client (sa planche
 * soignée du 26 octobre 2026, `appli/soignee/reglages-fournisseurs.html`).
 *
 * **Les mots qui portent une majuscule d'abord** : « Jardinerie du Centre »
 * donne JC, et non JD. Un nom tout en minuscules reprend ses deux premiers
 * mots, et un nom vide ne laisse pas un rond vide.
 */
export function initialesDeLaSociete(nom: string): string {
  const mots = nom.trim().split(/\s+/).filter(Boolean);
  const marquants = mots.filter((m) => /^\p{Lu}/u.test(m));
  const retenus = (marquants.length > 0 ? marquants : mots).slice(0, 2);
  return retenus.map((m) => Array.from(m)[0]).join("").toUpperCase() || "?";
}

/** « 2 prix, 1 devis reçu, 0 demande ». */
export function resumeDeLaSociete(n: { prix: number; devis: number; demandes: number }): string {
  return [
    nombreAccorde(n.prix, "prix", "prix"),
    nombreAccorde(n.devis, "devis reçu", "devis reçus"),
    nombreAccorde(n.demandes, "demande", "demandes"),
  ].join(", ");
}

/** Le rangement de A à Z de la liste des clients (`rangerParNom`), pour toute ligne nommée. */
function deAaZ<T extends { nom: string }>(lignes: readonly T[]): T[] {
  return rangerParNom(lignes.map((l) => ({ nom: l.nom, dernierJour: null, l }))).map((x) => x.l);
}

// ── La liste des sociétés : la recherche et le rangement des clients ─────────

export type SocieteCherchable = {
  nom: string;
  /** Ce qu'elle porte : ses fournitures, ses devis, ses demandes. */
  contenu: readonly string[];
};

/**
 * Les sociétés à montrer, de A à Z. **La recherche est celle des clients**
 * (`filtrerClientsParNom`) : chaque mot tapé se trouve, dans n'importe quel
 * ordre, sans accents. Une société se trouve aussi par ce qu'elle porte (sa
 * demande du 19 octobre : *« si on a besoin de rechercher les devis ou les
 * listes qu'on envoie »*).
 */
export function societesAMontrer<T extends SocieteCherchable>(societes: readonly T[], saisie: string): T[] {
  const trouvees = filtrerClientsParNom(
    societes.map((s) => ({ nom: [s.nom, ...s.contenu].join(" "), societe: s })),
    saisie
  ).map((x) => x.societe);
  return deAaZ(trouvees);
}

/** Ce qui a fait trouver une société quand ce n'est pas son nom. */
export function ceQuiLaTrouve(s: SocieteCherchable, saisie: string): string[] {
  if (!normaliserPourRecherche(saisie) || filtrerClientsParNom([{ nom: s.nom }], saisie).length > 0) return [];
  return s.contenu.filter((c) => filtrerClientsParNom([{ nom: c }], saisie).length > 0);
}

/** Des lignes nommées, filtrées par la recherche et rangées de A à Z. */
export function lignesAMontrer<T extends { nom: string }>(lignes: readonly T[], saisie: string): T[] {
  return deAaZ(filtrerClientsParNom(lignes, saisie));
}

/**
 * Les devis reçus ou les demandes à montrer : pendant une recherche, tous ceux
 * qui la portent ; sinon, ceux de la période choisie (le filtre de date de
 * l'application, `FiltreDeDate`).
 */
export function dateesAMontrer<T extends { nom: string; jour: string }>(
  lignes: readonly T[],
  choix: { saisie: string; periode: string }
): T[] {
  if (normaliserPourRecherche(choix.saisie)) return lignesAMontrer(lignes, choix.saisie);
  return lignesAMontrer(
    lignes.filter((l) => l.jour.startsWith(choix.periode)),
    ""
  );
}

// ── Le devis dicté : un prix d'achat × la marge ─────────────────────────────

const MOTS_VIDES = new Set([
  "il", "me", "faut", "de", "des", "du", "la", "le", "les", "un", "une", "et", "pour", "avec",
  "ai", "besoin", "en", "au", "aux", "sur",
  // **L'emballage ne dit pas ce qu'on achète** (trouvé le 20 novembre 2026, en
  // codant sa planche du prix d'une pièce) : « sac » rapprochait « Sac de
  // terreau » de « Sac de ciment » autant que du terreau, et à égalité le moins
  // cher gagnait. Le devis dicté chiffrait ainsi ses sacs de terreau au prix
  // du ciment.
  "sac", "sacs", "big", "bag", "bags", "palette", "palettes", "seau", "seaux",
  "bidon", "bidons", "carton", "cartons", "paquet", "paquets",
]);
// Le pluriel en x compte autant que celui en s (sa question du 28 décembre
// 2026, un article neuf) : « copeau » dicté doit trouver « Copeaux de bois »,
// « tuyau » ses « Tuyaux ». Depuis la règle A, le mot de l'article est exigé :
// un pluriel manqué n'y affaiblit plus un rang, il retire le prix.
const racine = (mot: string) => mot.replace(/(au|eu)x$/, "$1").replace(/s$/, "");
const motsDe = (texte: string) =>
  normaliserPourRecherche(texte)
    .split(" ")
    .filter((m) => m.length > 2 && !/^\d/.test(m) && !MOTS_VIDES.has(m))
    .map(racine);

/** « 3 sacs de ciment », « quatre sacs » : le nombre dit (`nombreDicte`), sinon 1. */
export function quantiteDictee(texte: string): number {
  return nombreDicte(texte) ?? 1;
}

export type PrixAchatCandidat = {
  id: string;
  nom: string;
  /** La référence de l'article chez son fournisseur, ou `null`. */
  reference: string | null;
  unite: string;
  prixHt: string;
  /** Sa TVA (« 5.50 », « 0.00 » sans TVA) ; `null`, elle est à donner (migration 0276). */
  tauxTva: string | null;
  /**
   * Ce qu'il lui coûte, selon son réglage de TVA (`coutDAchat`), posé par qui
   * lit ses prix en base : le chiffrage ne lit que lui. `null` : en franchise,
   * sa TVA est à donner.
   */
  cout: CoutDAchat | null;
  /** « 12/10/2026 ». */
  releveLe: string;
  societeNom: string;
  rubrique: RubriqueAchat;
  /** La marge propre de la société, `null` si elle suit la générale. */
  margePropre: string | null;
};

/**
 * Les lignes qui partagent le plus de mots avec ce qui est dicté. Aucun mot en
 * commun : aucune. **La même mesure pour ses tarifs de vente et ses prix
 * d'achat** : si l'achat se trouvait par les mots et la vente seulement à la
 * lettre, « 3 sacs de ciment » prendrait le prix d'achat devant son tarif
 * « Sac de ciment », à l'envers de son ordre (trouvé le 19 octobre 2026 par
 * `test-devis-prix-achat-db.ts`). L'achat passe d'abord une porte de plus :
 * la ligne doit dire l'article (`prixAchatsProposes`).
 */
function lesMieuxNommees<T>(texte: string, candidats: readonly T[], nom: (c: T) => string): T[] {
  const dictes = motsDe(texte);
  let score = 0;
  let mieux: T[] = [];
  for (const c of candidats) {
    const siens = new Set(motsDe(nom(c)));
    const n = dictes.filter((m) => siens.has(m)).length;
    if (n === 0 || n < score) continue;
    if (n > score) {
      score = n;
      mieux = [c];
    } else mieux.push(c);
  }
  return mieux;
}

/**
 * Le prix d'achat qui répond à une ligne dictée : le premier de
 * `prixAchatsProposes` (la ligne dit l'article ; le plus de mots en commun, et
 * à égalité le moins cher, la planche validée). Sinon aucun prix : la ligne
 * reste à chiffrer.
 */
export function prixAchatCorrespondant(texte: string, candidats: readonly PrixAchatCandidat[]): PrixAchatCandidat | null {
  return prixAchatsProposes(texte, candidats)[0] ?? null;
}

/**
 * **Ce qu'on achète, dans le nom d'un prix** : son premier mot qui compte, tel
 * qu'il s'écrit (« Nordman » pour « NORDMAN COUPE 150/175 », « terreau » pour
 * « Sac de terreau »), `null` s'il n'en a aucun. La ligne qui le dit reçoit ce
 * prix (`prixAchatsProposes`), et la dictée l'écoute (`indicePourDictee`).
 */
export function articleDuPrix(nom: string): string | null {
  for (const brut of nom.split(/\s+/)) {
    const mot = brut.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    if (motsDe(mot).length === 0) continue;
    return enCapitale(mot.toLocaleLowerCase("fr"));
  }
  return null;
}

/**
 * Tous les prix d'achat qui répondent à une ligne, **le moins cher d'abord** :
 * ce que le devis tapé à la main lui propose sous la ligne (sa planche du
 * 20 novembre 2026, `appli/le-prix-d-une-piece.html`), et dont le devis dicté
 * garde le premier. Une seule règle pour les deux (`CLAUDE.md` §3).
 *
 * **La ligne doit dire ce qu'on achète : le premier mot qui compte du nom de
 * l'article** (son choix A du 28 décembre 2026). Un mot commun ne suffisait
 * plus : « bois coupé en 50 cm », sous l'élagage d'un chêne, recevait ses
 * sapins « NORDMAN COUPE », par le seul « coupé ». Le reste du nom (et celui
 * du fournisseur) ne fait plus que départager les articles qui le portent.
 */
export function prixAchatsProposes<T extends PrixAchatCandidat>(texte: string, candidats: readonly T[]): T[] {
  const dictes = new Set(motsDe(texte));
  const nommes = candidats.filter((c) => {
    const article = articleDuPrix(c.nom);
    return article !== null && dictes.has(motsDe(article)[0]);
  });
  // Le moins cher selon ce qu'il paie (`coutDAchat`) : en franchise, 9,80 € à
  // 5,5 % coûte moins que 8,90 € à 20 %. Un prix dont la TVA est à donner ne
  // se compare pas : il passe après, toujours proposé, jamais choisi d'office.
  const cout = (c: T) => (c.cout === null ? null : new Decimal(c.cout.montant));
  return lesMieuxNommees(texte, nommes, (c) => `${c.nom} ${c.societeNom}`)
    .map((c, rang) => ({ c, rang, cout: cout(c) }))
    .sort((a, b) => {
      if (a.cout === null || b.cout === null) return (a.cout === null ? 1 : 0) - (b.cout === null ? 1 : 0) || a.rang - b.rang;
      return a.cout.comparedTo(b.cout) || a.rang - b.rang;
    })
    .map((x) => x.c);
}

export type PrixDepuisAchat = { quantite: number; source: string } & (
  | {
      venteHt: string;
      manque: null;
      /** Ce qui reste écrit sous la ligne qu'il chiffre, et la référence de l'article (`ceQueLAchatLaisse`). */
      achatRetenu: string;
      reference: string | null;
    }
  /** La marge ou, en franchise, la TVA du prix est à donner : la ligne reste à chiffrer, jamais à zéro. */
  | { venteHt: null; manque: CeQuiManque; achatRetenu: null; reference: null }
);

/**
 * Prix d'achat × quantité × marge, et la phrase qui dit d'où il vient. Sans
 * marge, aucun prix : rien n'est ajouté d'office.
 */
/**
 * Un prix d'achat multiplié par sa marge (un coefficient, 1.20 pour 20 %), au
 * centime. La ligne dictée et la feuille « Main d'œuvre », quand il y tape sa
 * marge, lisent ce calcul-ci : deux arrondis écrits à part finiraient par
 * différer d'un centime sur le devis.
 */
export function venteAvecMarge(achat: Decimal.Value, marge: string): string {
  return new Decimal(achat).times(marge).toDecimalPlaces(2).toFixed(2);
}

export function prixDepuisAchat(
  c: PrixAchatCandidat,
  quantite: number,
  marges: { materiel: string | null; mainOeuvre: string | null }
): PrixDepuisAchat {
  const generale = c.rubrique === "partenaire" ? marges.mainOeuvre : marges.materiel;
  const marge = margeQuiVaut(c.margePropre, generale);
  // Ce qu'il paie (`coutDAchat`) ; sans TVA connue en franchise, le hors
  // taxes se dit pour ce qu'il est, et ne chiffre rien (`montantDAchat`).
  const cout = c.cout;
  const { montant, apres } = montantDAchat(c);
  const achat = new Decimal(montant).times(quantite);
  const euros = (d: Decimal) => `${virgule(d.toFixed(2))} €${apres}`;
  const debut =
    c.rubrique === "partenaire"
      ? `Main d’œuvre de ${c.societeNom} : ${euros(achat)} le ${c.releveLe}`
      : `Acheté ${euros(achat)} chez ${c.societeNom} le ${c.releveLe}`;
  const fin =
    marge === null
      ? c.rubrique === "partenaire"
        ? ". Donnez votre marge sur la main d’œuvre."
        : ". Donnez votre marge sur le matériel."
      : cout === null
        ? ". Donnez la TVA de ce prix, dans Ce que je paie."
        : margeEnMots(marge) === "sans marge"
          ? ", sans marge."
          : `, plus ${margeEnMots(marge)}${
              c.margePropre !== null ? ", sa marge à part." : c.rubrique === "partenaire" ? ", votre marge sur la main d’œuvre." : ", votre marge sur le matériel."
            }`;
  const source = debut + fin;
  if (marge === null) return { venteHt: null, quantite, source, manque: "marge", achatRetenu: null, reference: null };
  if (cout === null) return { venteHt: null, quantite, source, manque: "tva", achatRetenu: null, reference: null };
  return { venteHt: venteAvecMarge(achat, marge), quantite, source, manque: null, ...ceQueLAchatLaisse({ ...c, cout }) };
}

// ── L'ordre des prix d'une ligne dictée : « le A », 19 octobre 2026 ──────────

export type TarifDeVente = { tarifId: string; intitule: string; prix: string; unite: string | null };

export type PrixDUneLigne = {
  origine: "vente" | "achat" | "a_chiffrer";
  /** `null` : à chiffrer, jamais zéro. */
  montant: string | null;
  quantite: string;
  unite: string | null;
  prixUnitaire: string;
  /** Ce que l'explication du devis écrit sous la ligne. */
  detail: string;
  /** Le tarif de vente retenu, quand c'en est un : il dit si l'engin part avec son homme. */
  tarif?: TarifDeVente;
  /**
   * Le prix d'achat qui a chiffré la ligne, en mots (« Point P, 8,00 € HT le
   * sac »), quand c'en est un : il reste écrit sous la ligne, pour lui seul
   * (migration 0188, sa planche du 19 novembre 2026,
   * `appli/devis-fournisseur-pour-vous-seul.html`).
   */
  achatRetenu?: string;
  /** La référence de l'article, du même prix d'achat (`ceQueLAchatLaisse`). */
  reference?: string | null;
};

/**
 * Le prix d'une ligne dictée, dans SON ordre : **son prix de vente d'abord**
 * (un seul de ses tarifs y répond, parmi tous ceux qu'on lui passe), puis **prix d'achat × marge**, puis **à
 * chiffrer**. Plusieurs de ses tarifs qui répondent ne se départagent pas à sa
 * place, et ne laissent pas non plus passer un prix d'achat devant eux : la
 * ligne reste à chiffrer et le dit.
 */
export function prixDUneLigneDictee(
  texte: string,
  quantite: number,
  sources: {
    tarifs: readonly TarifDeVente[];
    achats: readonly PrixAchatCandidat[];
    marges: { materiel: string | null; mainOeuvre: string | null };
  },
  /**
   * L'unité qu'il a PRONONCÉE avec la quantité, quand il en a dit une.
   *
   * **Son tarif ne se multiplie que par SA propre unité** (21 octobre 2026) :
   * « 15 tonnes » d'évacuation sur un tarif « Évacuation » au forfait donnait
   * 15 × 150 €. Des tonnes ne comptent pas des forfaits. Une unité qui diffère
   * de celle du tarif rend le tarif tel quel, une fois. Sans unité dite (« 3
   * sacs de ciment », compté), rien ne change.
   */
  uniteDite: string | null = null,
  /**
   * A-t-il dicté des hommes sur ce chantier ? `null` : on ne sait pas.
   *
   * **Ce qui départage « Mini pelle » et « Mains d'œuvre plus mini pelle »**
   * (sa règle du 21 octobre 2026) : *« une mini pelle seule, c'est 400 € si on
   * la loue ; la mini pelle plus un bonhomme, c'est 500 € »*. Avec des hommes
   * dictés, l'engin part avec son conducteur ; sans, il part seul. C'est SA
   * règle qui choisit, pas une préférence : sans elle, les deux tarifs se
   * valent et la ligne reste à chiffrer, comme avant.
   */
  hommesDictes: boolean | null = null
): PrixDUneLigne {
  const q = new Decimal(quantite);
  // À la lettre d'abord (`tarifsCorrespondants`), par les mots ensuite : jamais
  // moins tolérant pour sa vente que pour son achat.
  const litteraux = tarifsCorrespondants(sources.tarifs.map((t) => ({ ...t, id: t.tarifId })), [texte]);
  const repondent = litteraux.length > 0 ? litteraux : lesMieuxNommees(texte, sources.tarifs, (t) => t.intitule);
  const selonLesHommes =
    repondent.length > 1 && hommesDictes !== null
      ? repondent.filter((t) => tarifAvecSonHomme(t.intitule) === hommesDictes)
      : [];
  // Sa règle des hommes d'abord, puis le plus précis (`tarifsLesPlusPrecis`) :
  // « Pose de pavé granit », né d'un prix changé, ne rend pas « à chiffrer »
  // la ligne de granit.
  const tarifs = tarifsLesPlusPrecis(texte, selonLesHommes.length === 1 ? selonLesHommes : repondent);
  if (tarifs.length === 1) {
    const t = tarifs[0];
    const parSonUnite =
      !!t.unite && (uniteDite === null || normaliserPourRecherche(uniteDite) === normaliserPourRecherche(t.unite));
    const montant = parSonUnite ? new Decimal(t.prix).times(q) : new Decimal(t.prix);
    return {
      origine: "vente",
      montant: montant.toFixed(2),
      quantite: parSonUnite ? q.toString() : "1",
      unite: t.unite,
      prixUnitaire: t.unite ? new Decimal(t.prix).toFixed(2) : montant.toFixed(2),
      detail: `Votre prix de vente « ${t.intitule} » : ${virgule(new Decimal(t.prix).toFixed(2))} €${t.unite ? ` / ${t.unite}` : ""}.`,
      tarif: t,
    };
  }
  if (tarifs.length > 1) {
    return {
      origine: "a_chiffrer",
      montant: null,
      quantite: q.toString(),
      unite: null,
      prixUnitaire: "0",
      detail: `Plusieurs de vos tarifs répondent à « ${texte} » : ${tarifs.map((t) => `« ${t.intitule} »`).join(", ")}. Choisissez le prix.`,
    };
  }
  const achat = prixAchatCorrespondant(texte, sources.achats);
  if (!achat) {
    return {
      origine: "a_chiffrer",
      montant: null,
      quantite: q.toString(),
      unite: null,
      prixUnitaire: "0",
      detail: `« ${texte} » : aucun prix chez vos fournisseurs ni vos partenaires.`,
    };
  }
  const p = prixDepuisAchat(achat, quantite, sources.marges);
  return {
    origine: p.venteHt === null ? "a_chiffrer" : "achat",
    montant: p.venteHt,
    quantite: q.toString(),
    unite: achat.unite,
    prixUnitaire: p.venteHt === null ? "0" : new Decimal(p.venteHt).div(q).toDecimalPlaces(2).toFixed(2),
    detail: `${achat.nom} : ${p.source}`,
    ...(p.venteHt === null ? {} : { achatRetenu: p.achatRetenu, reference: p.reference }),
  };
}

/**
 * Le prix barré d'une ligne qui en remplace une autre : l'ancien montant, sauf
 * s'il n'a pas changé (`memeValeur` : « 18.9 » et « 18.90 » sont le même prix). Posé au remplacement (`remplacerPrixAchat`), recalculé
 * quand l'ancien part avec son devis (`prixAvantApresRetrait`).
 */
export function prixBarre(avant: string, maintenant: string): string | null {
  return memeValeur(avant, maintenant) ? null : avant;
}

/**
 * « Tapé le 27/12/2026 » : un prix qu'il a écrit lui-même, ajouté à la main ou
 * changé en touchant sa ligne (sa planche du 27 décembre 2026). Les deux
 * gestes disent la même chose : ce prix-là vient de lui.
 */
export function sourceDuPrixTape(jour: string): string {
  return `Tapé le ${jourNumerique(jour)}`;
}

/** « Augmenté de 5 % le 27/12/2026 » : la hausse de tous ses prix chez un fournisseur. */
export function sourceDeLaHausse(taux: string, jour: string): string {
  return `Augmenté de ${tauxLisible(taux)} % le ${jourNumerique(jour)}`;
}

/** Un prix d'achat vu dans la chaîne des remplacements : retiré ou non, ce qu'il a remplacé, et si son devis est retiré. */
export type MaillonDePrix = { id: string; prixHt: string; retire: boolean; remplaceId: string | null; devisRetire: boolean };

/**
 * Le premier prix gardé en remontant ce qu'un prix a remplacé, sa remarque du
 * 27 décembre 2026 (*« les devis supprimés n'enlèvent pas les lignes de prix
 * ajoutées »*) : les prix dont le devis est retiré se passent, le même devis
 * compris (deux lignes d'un document pour la même pièce : la seconde remplace
 * la première). Sans trace du remplacement (fait avant la migration 0273), il
 * n'y en a pas : deviner l'ancien par son nom ou sa date pourrait rendre le
 * mauvais.
 */
function premierPrixGarde(remplaceId: string | null, maillons: ReadonlyMap<string, MaillonDePrix>): MaillonDePrix | null {
  const vus = new Set<string>();
  for (let cible = remplaceId; cible && !vus.has(cible); ) {
    vus.add(cible);
    const m = maillons.get(cible);
    if (!m) return null;
    if (!m.devisRetire) return m;
    cible = m.remplaceId;
  }
  return null;
}

/** Le prix qui revient quand un devis part avec ses prix : le premier gardé qu'ils remplaçaient, s'il est retiré. */
export function prixQuiRevient(remplaceId: string | null, maillons: ReadonlyMap<string, MaillonDePrix>): string | null {
  const m = premierPrixGarde(remplaceId, maillons);
  return m && m.retire ? m.id : null;
}

/**
 * Le prix qui tient aujourd'hui la place d'un autre : lui-même s'il est encore
 * là, sinon le prix encore là de sa famille, celle des remplacements où il
 * entre (ce qu'il a remplacé, ce qui l'a remplacé, de proche en proche).
 * `null` : plus aucun, il a été retiré à la main.
 *
 * Trouvé le 28 décembre 2026 : un devis pris pendant une hausse lisait le prix
 * d'avant la hausse, le trouvait remplacé, et s'ajoutait à côté du prix
 * augmenté ; deux prix pour la pièce. La famille entière, pas seulement ses
 * descendants : un devis retiré entre-temps rend un prix plus ancien
 * (`prixQuiRevient`), et c'est lui qui tient la place.
 */
export function prixQuiTientSaPlace(id: string, maillons: ReadonlyMap<string, MaillonDePrix>): string | null {
  const proches = new Map<string, string[]>();
  for (const m of maillons.values()) {
    if (!m.remplaceId || !maillons.has(m.remplaceId)) continue;
    proches.set(m.id, [...(proches.get(m.id) ?? []), m.remplaceId]);
    proches.set(m.remplaceId, [...(proches.get(m.remplaceId) ?? []), m.id]);
  }
  const vus = new Set<string>([id]);
  for (const cible of vus) {
    if (maillons.get(cible)?.retire === false) return cible;
    for (const voisin of proches.get(cible) ?? []) vus.add(voisin);
  }
  return null;
}

/**
 * Le prix barré d'une ligne plus récente quand celle qu'elle remplaçait part
 * avec son devis : le montant de ce devis ne s'y lit plus, celui d'avant lui
 * le prend, ou rien.
 */
export function prixAvantApresRetrait(
  p: { prixHt: string; remplaceId: string | null },
  maillons: ReadonlyMap<string, MaillonDePrix>
): string | null {
  const m = premierPrixGarde(p.remplaceId, maillons);
  return m ? prixBarre(m.prixHt, p.prixHt) : null;
}

/**
 * Un prix encore à l'écran : ni retiré lui-même, ni lu sur un devis qu'on
 * retire. Le devis emporte ses prix (`retirerDevisRecu`) : tant que « Annuler »
 * est là, ils ne se voient plus, comme lui.
 */
export function prixEncoreLa(
  p: { id: string; devisRecuId: string | null },
  estRetire: (id: string) => boolean,
  devisEstRetire: (id: string) => boolean
): boolean {
  return !estRetire(p.id) && !(p.devisRecuId !== null && devisEstRetire(p.devisRecuId));
}
