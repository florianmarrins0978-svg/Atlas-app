import type { MoyenPropose, ReglementDejaNote } from "./acomptes-facture";
import { motAccorde } from "./accord";
import type { CiviliteChoisie } from "./civilite";
import { enEuros } from "./euros";
import { normaliserPourRecherche } from "./recherche-client";

/**
 * QUELLE FACTURE UN VIREMENT REÇU PAIE-T-IL ? — une PROPOSITION, jamais un fait.
 *
 * Sa demande du 21 octobre 2026 (`appli/banque-qui-previent.html`), son choix
 * de la banque du 14 août (`docs/QUESTIONS.md` §20), et sa demande du
 * 23 octobre : *« quand on envoie la facture au client, on lui demande qu'il
 * nous mette dans le libellé le numéro de la facture […] il peut aussi, s'il y
 * a le libellé de la facture, faire le rapprochement »*
 * (`appli/banque-numero-et-termines.html`).
 *
 * **Rien ici n'écrit nulle part** : un virement collé à la mauvaise facture
 * met la TVA dans le mauvais mois. Atlas propose, le patron dit oui.
 *
 * **LE NUMÉRO PASSE AVANT TOUT.** La facture le demande déjà au client
 * (`consigneDuLibelle`, `src/lib/modalites-paiement.ts`, 8 septembre 2026) :
 * c'est le seul indice qui désigne une facture au lieu de la deviner. Le
 * montant dit ensuite si c'est tout, une partie, ou plus que dû.
 *
 * | ce que la banque montre | ce qui est rendu |
 * |---|---|
 * | le numéro d'UNE facture | `juste`, `partie` ou `trop`, par le numéro |
 * | pas de numéro, une seule facture a ce reste dû | `juste` |
 * | pas de numéro, plusieurs, le nom n'en désigne qu'une | `juste` |
 * | pas de numéro, plusieurs, le nom ne tranche pas | `plusieurs` : il choisira |
 * | pas de numéro, une seule plus grande au nom du payeur | `partie` : un acompte probable |
 * | les numéros de PLUSIEURS factures | `aucune` : un virement pour deux factures se note à la main |
 * | rien de tout ça | `aucune` |
 *
 * Les montants se comparent en CENTIMES entiers : `0.1 + 0.2` ne vaut pas
 * `0.3`, et un virement de 120,00 € doit rencontrer un reste de « 120.00 ».
 */

export type VirementRecu = {
  /** « 2026-10-21 » : le jour où la banque l'a inscrit. */
  date: string;
  /** « 120.00 », positif : seuls les crédits arrivent ici. */
  montant: string;
  /** Le nom du payeur quand la banque le donne, sinon rien. */
  payeur: string | null;
  /** Le libellé tel que la banque l'écrit. */
  libelle: string;
};

export type FactureARapprocher = {
  id: string;
  numero: string;
  clientNom: string | null;
  /** Ce qui reste à recevoir, « 120.00 ». */
  reste: string;
  /** « 2026-10-20 ». */
  dateEmission: string;
};

/**
 * L'ACOMPTE ATTENDU D'UN DEVIS PARTI — sa demande du 17 décembre 2026 : *« si
 * un virement a été reçu que l'appli capte que c'est sur ce devis, une fois
 * que l'utilisateur l'a accepté il se remet automatiquement »*.
 *
 * Il se rapproche comme une facture, par la même règle : son numéro est celui
 * du devis (que le client recopie), son reste ce que le devis demande à ce
 * rang, sa date celle de l'envoi du devis. `id` est celui de l'acompte du
 * devis (`acomptes_devis`) ; `nom` le dit comme la facture le dira
 * (« Acompte 30 % »).
 *
 * **Déjà noté** (`dejaNote`, sa planche du 19 décembre 2026) : la ligne
 * apporte un règlement que le patron a noté lui-même. `id` est alors celui
 * de ce règlement, son reste ce qu'il a noté, sa date le jour où il l'a
 * reçu : une remise ne précède jamais le chèque.
 */
export type AcompteARapprocher = FactureARapprocher & {
  devisId: string;
  /** La civilité du devis : la question nomme le client comme ses papiers (« Mr. Aubert »). */
  clientCivilite: CiviliteChoisie;
  nom: string;
  /** L'acompte du devis qu'il est ; `null` pour un acompte noté d'un autre montant. */
  rang: number | null;
  dejaNote: ReglementDejaNote | null;
};

/** Ce qui a fait proposer la facture — l'écran le dit, pour qu'il sache pourquoi. */
export type Indice = "numero" | "nom" | "montant";

export type Proposition<F extends FactureARapprocher = FactureARapprocher> =
  | { genre: "juste"; facture: F; indice: Indice }
  | { genre: "partie"; facture: F; indice: Indice }
  | { genre: "trop"; facture: F; indice: "numero" }
  | { genre: "plusieurs"; factures: F[] }
  | { genre: "aucune" };

/** « 120.00 », « 120,5 », « 120 » en centimes ; `null` pour ce qui n'est pas un montant. */
export function enCentimes(montant: string): number | null {
  const net = montant.trim().replace(",", ".");
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(net);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

/** Majuscules sans accents, tout ce qui n'est pas une lettre devient un blanc. */
function aplatir(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]+/g, " ")
    .trim();
}

/**
 * Le nom du client se lit-il dans ce que la banque écrit ?
 *
 * Mot par mot, et seulement les mots de trois lettres ou plus : « M », « DE »
 * ou « LA » se trouvent dans n'importe quel libellé, et feraient concorder
 * tout le monde avec tout le monde.
 */
export function nomConcorde(clientNom: string | null, virement: VirementRecu): boolean {
  if (!clientNom) return false;
  const mots = aplatir(clientNom)
    .split(" ")
    .filter((m) => m.length >= 3);
  if (mots.length === 0) return false;
  const lu = ` ${aplatir(`${virement.payeur ?? ""} ${virement.libelle}`)} `;
  return mots.some((m) => lu.includes(` ${m} `));
}

/**
 * LE MOYEN QUE LA BANQUE ÉCRIT DANS SON LIBELLÉ — sa planche du 19 décembre
 * 2026, devant un chèque remis à la banque et noté « virement » : *« il faut
 * qu'il soit noté en tant que chèque »*.
 *
 * Un mot entier, jamais des lettres dans un mot : « VIRGINIE » n'est pas un
 * virement. **Rien n'est supposé quand le libellé ne le dit pas** (`null`) :
 * le « Oui » demande alors le moyen par ses quatre tuiles, comme partout où
 * un règlement se note (« Le moyen se touche, il ne se suppose pas »).
 */
export function moyenDuLibelle(libelle: string): MoyenPropose | null {
  const mots = ` ${normaliserPourRecherche(libelle)} `;
  if (/ (cheques?|chq|chqs) /.test(mots)) return "cheque";
  if (/ (especes|vers esp) /.test(mots)) return "especes";
  if (/ remise (cb|cartes?) | tpe /.test(mots)) return "carte";
  if (/ (vir|virement) /.test(mots)) return "virement";
  return null;
}

/**
 * Le numéro de cette facture est-il écrit dans le libellé ?
 *
 * Le client le tape à la main dans son appli : « F2026-000028 »,
 * « F2026000028 », « f 2026 000028 », « 2026-000028 ». On compare donc des
 * formes COMPACTES — majuscules, sans blanc ni tiret ni point —, avec ou sans
 * la lettre de tête.
 *
 * **Jamais un nombre court seul** : « 28 » se trouve dans n'importe quel
 * libellé (une date, une référence de banque) et ferait proposer la mauvaise
 * facture. L'année et le numéro complet sont exigés, et un chiffre collé avant
 * ou après refuse : « 120260000289 » n'est pas la facture 2026-000028.
 */
export function numeroLu(numeroFacture: string, virement: VirementRecu): boolean {
  const compact = (s: string) => s.toUpperCase().replace(/[\s\-._/]+/g, "");
  const sansLettre = compact(numeroFacture).replace(/^[A-Z]+/, "");
  // Moins de huit chiffres, ce n'est plus un numéro qu'on peut reconnaître sans
  // risque : on préfère ne rien lire.
  if (sansLettre.replace(/\D/g, "").length < 8) return false;
  const lu = compact(`${virement.libelle} ${virement.payeur ?? ""}`);
  const echapper = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<!\\d)${echapper(sansLettre)}(?!\\d)`).test(lu);
}

export function proposerFacture<F extends FactureARapprocher>(virement: VirementRecu, factures: readonly F[]): Proposition<F> {
  const montant = enCentimes(virement.montant);
  if (montant === null || montant <= 0) return { genre: "aucune" };

  // Une facture émise APRÈS le virement ne peut pas être celle qu'il paie.
  const possibles = factures.filter((f) => f.dateEmission <= virement.date);

  // ── 1. Le numéro, s'il est écrit ──────────────────────────────────────────
  const parNumero = possibles.filter((f) => numeroLu(f.numero, virement));
  if (parNumero.length > 1) return { genre: "aucune" };
  if (parNumero.length === 1) {
    const [facture] = parNumero;
    const reste = enCentimes(facture.reste);
    if (reste === null) return { genre: "aucune" };
    if (montant === reste) return { genre: "juste", facture, indice: "numero" };
    if (montant < reste) return { genre: "partie", facture, indice: "numero" };
    return { genre: "trop", facture, indice: "numero" };
  }

  // ── 2. Sans numéro : le montant, puis le nom ──────────────────────────────
  const auMontant = possibles.filter((f) => enCentimes(f.reste) === montant);
  if (auMontant.length === 1) {
    const [facture] = auMontant;
    return { genre: "juste", facture, indice: nomConcorde(facture.clientNom, virement) ? "nom" : "montant" };
  }
  if (auMontant.length > 1) {
    const auNom = auMontant.filter((f) => nomConcorde(f.clientNom, virement));
    if (auNom.length === 1) return { genre: "juste", facture: auNom[0], indice: "nom" };
    return { genre: "plusieurs", factures: auMontant };
  }

  // Aucune au montant exact : un acompte, peut-être. Seulement si le NOM
  // désigne une seule facture plus grande — sans le nom, un montant plus petit
  // irait à toutes, et ce ne serait plus une proposition.
  const enPartie = possibles.filter((f) => {
    const reste = enCentimes(f.reste);
    return reste !== null && reste > montant && nomConcorde(f.clientNom, virement);
  });
  if (enPartie.length === 1) return { genre: "partie", facture: enPartie[0], indice: "nom" };

  return { genre: "aucune" };
}

/** Les factures qu'une proposition désigne — celles auxquelles un « oui » peut s'appliquer. */
export function facturesProposees<F extends FactureARapprocher>(p: Proposition<F>): F[] {
  if (p.genre === "aucune") return [];
  if (p.genre === "plusieurs") return p.factures;
  return [p.facture];
}

/**
 * Combien noter sur la facture choisie, en centimes.
 *
 * **Jamais plus que ce qui reste dû** : au delà, le relevé de TVA compterait
 * une TVA que la facture ne porte pas. Le surplus d'un virement « trop »
 * reste à régler avec le client, et l'écran le dit.
 */
export function montantANoter(virement: Pick<VirementRecu, "montant">, facture: Pick<FactureARapprocher, "reste">): number | null {
  const montant = enCentimes(virement.montant);
  const reste = enCentimes(facture.reste);
  if (montant === null || reste === null) return null;
  return Math.min(montant, reste);
}

/**
 * Ce que l'écran dit d'un paiement noté : « 150,00 € notés sur la facture
 * F-2026-012. Il reste 50,00 € à recevoir. », ou « …, elle est payée. ».
 *
 * **Une phrase pour les deux écrans qui notent un virement** (l'accueil et le
 * dossier du comptable) : chacun l'écrivait, et tous deux disaient « 1,50 €
 * notés ».
 */
export function phraseDuPaiementNote(centimes: number, resteCentimes: number, numero: string): string {
  const note = `${sommeNotee(centimes)} sur la facture ${numero}`;
  return centimes < resteCentimes
    ? `${note}. Il reste ${enEuros((resteCentimes - centimes) / 100)} à recevoir.`
    : `${note}, elle est payée.`;
}

/**
 * Ce que l'écran dit d'un virement plus grand que le reste de la facture :
 * « La facture F-2026-012 est payée. Les 20,00 € en trop restent à régler
 * avec Mme Martin. », et « Le 1,50 € en trop reste à régler » sous deux euros.
 */
export function phraseDuTropPercu(enTropCentimes: number, numero: string, clientNom: string | null): string {
  return `La facture ${numero} est payée. ${enTropARegler(enTropCentimes, clientNom)}`;
}

/**
 * « 150,00 € notés », « 1,50 € noté » : la somme qu'un « oui » de la banque
 * vient de noter, sur une facture comme sur un acompte (`faitPourLAcompte`),
 * qui l'écrivait à part, au pluriel.
 */
export function sommeNotee(centimes: number): string {
  return `${enEuros(centimes / 100)} ${motAccorde(centimes / 100, "noté", "notés")}`;
}

/**
 * « Les 20,00 € en trop restent à régler avec Mme Martin. », « Le 1,50 € en
 * trop reste à régler. » : ce qu'un virement trop grand laisse avec le client,
 * après une facture comme après un acompte.
 */
export function enTropARegler(enTropCentimes: number, clientNom: string | null): string {
  const euros = enTropCentimes / 100;
  const client = clientNom ? ` avec ${clientNom}` : "";
  return `${motAccorde(euros, "Le", "Les")} ${enEuros(euros)} en trop ${motAccorde(euros, "reste", "restent")} à régler${client}.`;
}

/** Ce qu'un virement reçu peut payer : les factures parties, et les acomptes attendus des devis partis. */
export type CiblesDuVirement = {
  factures: readonly FactureARapprocher[];
  acomptes: readonly AcompteARapprocher[];
};

export type PropositionDuVirement =
  | { cible: "facture"; proposition: Proposition<FactureARapprocher> }
  | { cible: "acompte"; proposition: Proposition<AcompteARapprocher> };

/**
 * **La facture d'abord, l'acompte ensuite.** Une facture partie attend son
 * argent et le client a son numéro sous les yeux : ce que la règle trouvait
 * avant l'acompte, elle le trouve toujours. Un virement qu'aucune facture
 * n'explique se lit ensuite contre les acomptes attendus, par la même règle.
 */
export function proposerPourLeVirement(virement: VirementRecu, cibles: CiblesDuVirement): PropositionDuVirement {
  const facture = proposerFacture(virement, cibles.factures);
  if (facture.genre !== "aucune") return { cible: "facture", proposition: facture };
  return { cible: "acompte", proposition: proposerFacture(virement, unAcompteParDevis(virement, cibles.acomptes)) };
}

/**
 * **Un acompte par devis, choisi devant CE virement** : celui dont il a le
 * montant, sinon le premier dans l'ordre du devis. Les acomptes d'un devis
 * portent tous son numéro, que `proposerFacture` ne départage pas (il se tait
 * devant deux numéros lus) ; le client, lui, paie le deuxième par virement
 * quand il a payé le premier par chèque.
 *
 * **Un acompte déjà noté n'est proposé qu'à son montant** : la ligne s'y
 * relie, elle ne le complète pas (`confirmerAcompte` refuse un autre
 * montant). Le proposer en partie ferait poser une question au « oui »
 * impossible.
 *
 * L'ordre du devis : ses acomptes par rang, puis les autres notés dans
 * l'ordre où ils viennent (celui où l'argent est entré ; le tri est stable).
 * Un chèque noté au rang 1 passe ainsi avant le rang 2 du même montant.
 */
function unAcompteParDevis(virement: VirementRecu, acomptes: readonly AcompteARapprocher[]): AcompteARapprocher[] {
  const montant = enCentimes(virement.montant);
  const parDevis = new Map<string, AcompteARapprocher[]>();
  for (const a of acomptes) parDevis.set(a.devisId, [...(parDevis.get(a.devisId) ?? []), a]);
  return [...parDevis.values()].flatMap((lesSiens) => {
    const place = (a: AcompteARapprocher) => a.rang ?? Number.MAX_SAFE_INTEGER;
    const dansLOrdre = [...lesSiens].sort((x, y) => place(x) - place(y));
    const choisi = dansLOrdre.find((a) => enCentimes(a.reste) === montant) ?? dansLOrdre.find((a) => a.dejaNote === null);
    return choisi ? [choisi] : [];
  });
}
