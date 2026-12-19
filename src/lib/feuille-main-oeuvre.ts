import Decimal from "decimal.js";
import { LIBELLE_LIGNE_MAIN_DOEUVRE } from "@/lib/main-doeuvre-devis";
import { lireMarge, margeEnMots, margeQuiVaut, prixDepuisAchat, venteAvecMarge, type PrixAchatCandidat } from "@/lib/prix-achat";
import { montantDeLaLigne } from "@/lib/montant-de-ligne";
import { lireLeNombreTape } from "@/lib/montant-ecrivable";
import { enEuros } from "@/lib/euros";
import { DUREES } from "@/lib/durees-chantier";

/**
 * ─── LA FEUILLE « MAIN D'ŒUVRE » DU DEVIS — sa planche du 1er novembre 2026 ───
 *
 * « + Main d'œuvre » ajoutait une ligne vide où taper un montant. La planche
 * (`appli/soignee/chantier.html?ecran=devis`), choisie le soir même (*« laisse
 * comme tu as fait, ensuite code ça »*), ouvre une feuille qui montre le calcul
 * AVANT d'ajouter : son équipe (hommes × durée × son prix du jour par homme),
 * ou l'un de ses partenaires (« Mes partenaires », son idée du même jour).
 *
 * **Rien ne s'invente** (`docs/AGENT.md` §3) : sans tarif au jour/homme, ou
 * sans marge sur la main d'œuvre d'un partenaire, la ligne arrive « à
 * chiffrer », jamais avec un prix plausible.
 */

/**
 * Les durées que le compteur propose : celles de la molette du chantier
 * (`DUREES`), par demi-journée, avec ses mots. Elle en était une recopie, et la
 * recopie n'a pas suivi quand la molette est passée aux demi-journées
 * (9 décembre 2026) : 1 journée ½ se choisissait sur le chantier, pas ici.
 */
export const DUREES_MAIN_OEUVRE: readonly { libelle: string; jours: number }[] = DUREES.map((d) => ({
  libelle: d.libelle,
  jours: d.demiJournees / 2,
}));

/** Le cran du compteur le plus proche de la durée dictée ; une journée sans dictée. */
export function rangDeLaDuree(jours: number | null): number {
  if (jours === null || !Number.isFinite(jours) || jours <= 0) return 1;
  let mieux = 0;
  DUREES_MAIN_OEUVRE.forEach((d, i) => {
    if (Math.abs(d.jours - jours) < Math.abs(DUREES_MAIN_OEUVRE[mieux].jours - jours)) mieux = i;
  });
  return mieux;
}

/**
 * Un partenaire choisi, tel que l'écran le renvoie : la feuille du devis comme
 * la carte de la dictée (`ChoixMainOeuvre`). Une seule forme pour les deux,
 * relue au serveur par une seule fonction (`relirePartenaire`).
 */
export type PartenaireChoisi = {
  prixId: string;
  quantite: number;
  /** Ses gars, quand il se paie au temps (`seCompteEnHommes`) ; un seul sinon. */
  hommes?: number;
  /**
   * La marge telle qu'il l'a tapée, en pour cent (« 20 », « 0 », ou vide). Le
   * serveur la relit (`lireMarge`) comme le tarif de son équipe : c'est sa
   * décision. Absente (une page d'avant), la marge de la base vaut.
   */
  margeTapee?: string;
};

/**
 * Ce que la feuille renvoie quand il appuie : un CHOIX, jamais un prix.
 *
 * **Le prix se recalcule au serveur, jamais sur la parole de l'écran** : les
 * mêmes fonctions qui ont construit la feuille (`ligneDeSonEquipe`,
 * `ligneDeSonPartenaire`) revalident ce qu'elle renvoie, à partir des prix de
 * ses partenaires lus en base (`CLAUDE.md` §3). Le tarif de son équipe vaut
 * comme un prix tapé sur une ligne : c'est le sien.
 */
export type ChoixDeMainOeuvre =
  | { qui: "equipe"; hommes: number; jours: number; tarif: string | null }
  | ({ qui: "partenaire" } & PartenaireChoisi);

/** Ce que la feuille sait en s'ouvrant : sa dictée, son prix du jour, ses partenaires. */
export type DonneesMainOeuvre = {
  hommes: number | null;
  jours: number | null;
  tarifJour: string | null;
  partenaires: PrixDePartenaire[];
};

/** Ce que la feuille pose sur la pièce : une ligne de main d'œuvre, chiffrée ou à chiffrer. */
export type LigneDeMainOeuvre = {
  libelle: string;
  quantite: string;
  unite: string;
  /** `null` : rien ne permet de dire un prix, la ligne arrive à chiffrer. */
  prixUnitaire: string | null;
  /** Les hommes de son équipe (migration 0187) ; absent pour un partenaire. */
  hommes?: number;
};

function prixPositif(prix: string | null | undefined): string | null {
  if (prix === null || prix === undefined) return null;
  try {
    const d = new Decimal(String(prix).replace(",", "."));
    return d.greaterThan(0) ? d.toDecimalPlaces(2).toFixed(2) : null;
  } catch {
    return null;
  }
}

/**
 * Des hommes sur une durée : le temps que la ligne compte, et que le client
 * paie. 2 hommes × 2 jours font 4 jours d'homme. **La seule écriture de cette
 * règle**, pour son équipe comme pour un partenaire payé au temps : écrite
 * deux fois, elle finirait par arrondir différemment selon qui travaille
 * (`CLAUDE.md` §3).
 */
function tempsDesHommes(hommes: number, duree: number): Decimal {
  return new Decimal(Math.max(0, hommes)).times(Math.max(0, duree)).toDecimalPlaces(2);
}

/**
 * Son équipe : des jours d'homme au prix du jour par homme — comme l'écrit la
 * préparation du devis (`propositionAvecMainOeuvre`, mode « ligne »), pour que
 * la même main d'œuvre se lise pareil, dictée ou ajoutée à la main.
 */
export function ligneDeSonEquipe(hommes: number, jours: number, tarifJour: string | null): LigneDeMainOeuvre {
  const journees = tempsDesHommes(hommes, jours);
  return {
    libelle: LIBELLE_LIGNE_MAIN_DOEUVRE,
    quantite: journees.toString(),
    unite: "jour/homme",
    prixUnitaire: prixPositif(tarifJour),
    hommes,
  };
}

/**
 * La ligne de SON équipe sur le devis : de la main d'œuvre comptée en jours
 * d'homme. Un partenaire garde l'unité de son prix (`UNITES_ACHAT` n'a pas de
 * « jour/homme »), donc sa ligne n'est jamais prise pour celle de l'équipe.
 *
 * **Par l'unité et non par le libellé** : il renomme ses lignes au doigt, et
 * « Main d’œuvre élagage » reste la ligne de son équipe.
 */
export function estLaLigneDeSonEquipe(l: { mainDoeuvre?: boolean | null; unite?: string | null }): boolean {
  return l.mainDoeuvre === true && l.unite === "jour/homme";
}

/**
 * Ce que la feuille montre en s'ouvrant sur la ligne de son équipe — sa
 * planche du 18 novembre 2026 : la feuille CHANGE sa ligne au lieu d'en poser
 * une seconde, donc elle repart de cette ligne et non plus de la dictée.
 *
 * **Les jours d'homme de la ligne ne bougent pas.** Les hommes viennent de la
 * ligne quand elle les garde (posée par la feuille ou la dictée, migration
 * 0187), sinon de la dictée, sinon un seul ; on prend le premier qui tombe sur
 * un cran du compteur. 5 jour/homme tapés à la main pour 2 hommes dictés se
 * relisent 1 homme × 5 jours : valider sans rien toucher ne change pas son prix.
 *
 * Une ligne à chiffrer n'a pas de prix à prêter : son zéro se lirait gratuit.
 */
export function equipeDeSaLigne(
  ligne: { quantite: string; prixUnitaire: string; aChiffrer?: boolean | null; hommesMainDoeuvre?: number | null },
  dictee: { hommes: number | null }
): { hommes: number; jours: number; tarif: string | null } {
  const journees = Number(ligne.quantite);
  const tarif = ligne.aChiffrer ? null : prixPositif(ligne.prixUnitaire);
  const candidats = [ligne.hommesMainDoeuvre, dictee.hommes, 1].filter(
    (h): h is number => typeof h === "number" && Number.isInteger(h) && h >= 1 && h <= 20
  );
  for (const hommes of candidats) {
    const jours = journees / hommes;
    if (DUREES_MAIN_OEUVRE.some((d) => d.jours === jours)) return { hommes, jours, tarif };
  }
  // Aucun cran ne le dit (7,5 jour/homme) : le compteur prend le plus proche,
  // et le total qu'il montre avant l'appui dit ce qui changerait.
  return { hommes: 1, jours: journees, tarif };
}

/** Un prix de partenaire tel que la feuille le montre : le sien, et ce qu'il devient sur le devis. */
export type PrixDePartenaire = {
  id: string;
  societeNom: string;
  nom: string;
  unite: string;
  /** Son prix, HT, pour une unité. */
  prixHt: string;
  /** La marge qui s'applique : la sienne, sinon celle de la main d'œuvre ; `null` si aucune. */
  marge: string | null;
  margePropre: boolean;
  /** Son prix multiplié par la marge, pour une unité ; `null` sans marge. */
  venteHt: string | null;
};

/**
 * Les prix de main d'œuvre de ses partenaires, prêts pour la feuille. Le calcul
 * est celui que l'appli applique déjà à une ligne dictée (`prixDepuisAchat`) :
 * une seule règle, dictée ou choisie du doigt (`CLAUDE.md` §3).
 */
export function prixDesPartenaires(
  candidats: readonly PrixAchatCandidat[],
  marges: { materiel: string | null; mainOeuvre: string | null }
): PrixDePartenaire[] {
  return candidats
    .filter((c) => c.rubrique === "partenaire")
    .map((c) => ({
      id: c.id,
      societeNom: c.societeNom,
      nom: c.nom,
      unite: c.unite,
      prixHt: new Decimal(c.prixHt).toFixed(2),
      marge: margeQuiVaut(c.margePropre, marges.mainOeuvre),
      margePropre: c.margePropre !== null,
      venteHt: prixDepuisAchat(c, 1, marges).venteHt,
    }));
}

/**
 * Un partenaire choisi : la ligne dit son unité et son prix marge comprise,
 * **jamais son nom**. La ligne s'imprime sur le PDF et la page du client, et
 * le nom de celui qui fait le travail à sa place ne les regarde pas (sa
 * réponse du 19 novembre 2026 : « le retirer »). Le partenaire reste écrit
 * dans le calcul de l'écran Prix, qu'il est seul à lire.
 */
export function ligneDeSonPartenaire(p: PrixDePartenaire, quantite: number): LigneDeMainOeuvre {
  return {
    libelle: LIBELLE_LIGNE_MAIN_DOEUVRE,
    quantite: new Decimal(Math.max(0, quantite)).toDecimalPlaces(2).toString(),
    unite: p.unite,
    prixUnitaire: prixPositif(p.venteHt),
  };
}

/**
 * Le prix d'un partenaire avec la marge que la feuille porte : celle qu'il y a
 * tapée, ou `null` quand la case est vide (la ligne arrive alors à chiffrer,
 * jamais au prix d'achat : vide n'est pas « sans marge »).
 *
 * **Sa plainte du 16 décembre 2026** : *« quand j'ajoute celle de mes
 * partenaires elle s'affiche à 0 »*. Sans marge enregistrée, la feuille disait
 * « à donner » sans case où la donner. La case est là désormais, et ce qu'il
 * y tape chiffre la ligne par la règle de la ligne dictée (`venteAvecMarge`).
 */
export function avecLaMarge(p: PrixDePartenaire, marge: string | null): PrixDePartenaire {
  return { ...p, marge, venteHt: marge === null ? null : venteAvecMarge(p.prixHt, marge) };
}

/**
 * Un partenaire payé au temps, à la journée ou à l'heure : ses gars se
 * comptent, comme ceux de son équipe (sa demande du 16 décembre 2026, *« je
 * veux pouvoir marquer le nombre de gars pour les partenaires comme pour
 * moi »*). Au forfait ou au m², le prix ne dépend pas des bras.
 */
export function seCompteEnHommes(unite: string): boolean {
  return aLaJournee(unite) || unite === "heure" || unite === "h";
}

/** À la journée : le partenaire travaille les jours de son chantier, il ne se tape pas. */
export function aLaJournee(unite: string): boolean {
  return unite === "journée" || unite === "jour";
}

/**
 * La quantité d'un partenaire : les jours du chantier quand il se paie à la
 * journée, sinon ce qu'il tape, au-dessus de zéro. `null` quand rien ne se lit.
 *
 * **Le serveur la rejoue sur les jours dictés** : une quantité à la journée
 * envoyée par l'écran n'est jamais crue, elle se relit sur le chantier.
 */
export function quantiteDuPartenaire(p: PrixDePartenaire, jours: number, tapee: number | null): number | null {
  if (aLaJournee(p.unite)) return Number.isFinite(jours) && jours > 0 ? jours : null;
  return tapee === null ? null : quantiteAdmise(tapee);
}

const virgule = (n: number | string) => String(n).replace(".", ",");
const sansCentimes = (prix: string) => enEuros(prix).replace(/,00(?=\s*€)/, "");

/** « 3 jours », « 6,5 heures », « 40 ml » : l'unité du partenaire, dite comme il la dit. */
export function enUnite(unite: string, n: number): string {
  const mot: Record<string, [string, string]> = {
    journée: ["jour", "jours"],
    jour: ["jour", "jours"],
    heure: ["heure", "heures"],
    h: ["heure", "heures"],
    forfait: ["forfait", "forfaits"],
  };
  const m = mot[unite];
  return `${virgule(n)} ${m ? m[n > 1 ? 1 : 0] : unite}`;
}

/** « 380 € la journée », « 32 € le m² » : le prix tel qu'il le lit sur sa fiche. */
export function prixEnMots(p: PrixDePartenaire): string {
  const article: Record<string, string> = { journée: "la journée", heure: "l’heure", forfait: "le forfait" };
  return `${sansCentimes(p.prixHt)} ${article[p.unite] ?? `le ${p.unite}`}`;
}

/**
 * Un partenaire pour une quantité : la ligne, son montant, et le calcul en
 * clair. La feuille du devis, la question de la dictée et le serveur lisent
 * cette fonction-ci, et aucune autre (`CLAUDE.md` §3).
 */
export function mainOeuvreDUnPartenaire(
  p: PrixDePartenaire,
  quantite: number,
  hommes = 1
): { ligne: LigneDeMainOeuvre; montant: string | null; calcul: string } {
  // Ses gars multiplient le temps, comme ceux de son équipe : la ligne porte
  // des jours, à son prix de la journée. Le client lit des jours, comme il les paie.
  const bras = seCompteEnHommes(p.unite) && Number.isInteger(hommes) && hommes > 1 ? hommes : 1;
  const ligne = ligneDeSonPartenaire(p, tempsDesHommes(bras, quantite).toNumber());
  return {
    ligne,
    montant: montantDeLaMainOeuvre(ligne),
    calcul:
      p.marge === null
        ? "Marge sur la main d’œuvre à donner : la ligne arrivera à chiffrer."
        : `${bras > 1 ? `${bras} hommes × ` : ""}${enUnite(p.unite, quantite)} × ${sansCentimes(p.prixHt)}, ${margeEnMots(p.marge) === "sans marge" ? "sans marge" : `plus ${margeEnMots(p.marge)}`}`,
  };
}

/**
 * Un partenaire tel que l'écran le montre pendant qu'il le règle : la marge de
 * sa case relue par la règle de Réglages, ses gars quand il se paie au temps,
 * la quantité que la règle accepte, la ligne et le calcul en clair.
 *
 * **La feuille du devis et la carte de la dictée l'emploient toutes deux.**
 * Le 16 décembre 2026, la carte n'avait ni sa marge ni ses gars : elle
 * chiffrait autrement que la feuille ce qu'elle devait chiffrer pareil
 * (`CLAUDE.md` §3). Le serveur rejoue les mêmes règles (`relirePartenaire`).
 * `ligne` vaut `null` quand rien ne se pose : une marge qui ne se lit pas, ou
 * aucune quantité. Une marge vide pose une ligne à chiffrer.
 */
export function partenaireALEcran(
  p: PrixDePartenaire,
  saisie: { jours: number; quantite: number | null; hommes: number; margeTapee: string }
): { quantite: number | null; hommes: number; ligne: LigneDeMainOeuvre | null; montant: string | null; calcul: string } {
  const margeLue = lireMarge(saisie.margeTapee);
  const quantite = quantiteDuPartenaire(p, saisie.jours, saisie.quantite);
  const hommes = seCompteEnHommes(p.unite) ? saisie.hommes : 1;
  const chiffre =
    margeLue.ok && quantite !== null ? mainOeuvreDUnPartenaire(avecLaMarge(p, margeLue.marge), quantite, hommes) : null;
  return {
    quantite,
    hommes,
    ligne: chiffre?.ligne ?? null,
    montant: chiffre?.montant ?? null,
    calcul: !margeLue.ok
      ? margeLue.raison
      : margeLue.marge === null
        ? "Sans marge sur la main d’œuvre, la ligne arrivera à chiffrer."
        : chiffre === null
          ? "Écrivez une quantité au-dessus de zéro."
          : chiffre.calcul,
  };
}

/**
 * Le total de la ligne, montré avant d'ajouter ; `null` quand elle arrivera à
 * chiffrer. **La règle de toutes les lignes** (`montantDeLaLigne`) : ce que la
 * feuille annonce est ce que le devis comptera, au centime.
 */
export function montantDeLaMainOeuvre(l: LigneDeMainOeuvre): string | null {
  if (l.prixUnitaire === null) return null;
  return montantDeLaLigne(l.quantite, l.prixUnitaire);
}

/** Ce qu'une quantité de partenaire peut porter, tapée ou relue au serveur. */
export const QUANTITE_MAXIMALE = 99999;

/**
 * Une quantité de partenaire qui peut s'écrire : au centième, PUIS au-dessus
 * de zéro et sous `QUANTITE_MAXIMALE` ; `null` sinon.
 *
 * **Une fois pour la case, le calcul de l'écran et le serveur** (la revue des
 * oublis du 19 décembre 2026) : trois rédactions, dont deux comparaient avant
 * d'arrondir, si bien que 0,001 heure passait pour une quantité et que la
 * ligne s'écrivait à zéro heure ; l'une arrondissait 2,555 à 2,55, une autre à
 * 2,56. En décimal exact, comme tout centième de Cause.
 */
export function quantiteAdmise(n: number): number | null {
  const auCentieme = new Decimal(n).toDecimalPlaces(2).toNumber();
  return auCentieme > 0 && auCentieme <= QUANTITE_MAXIMALE ? auCentieme : null;
}

/**
 * Une quantité tapée : sa valeur au centième, `null` pour une case vide ou à
 * zéro (le calcul dit alors « au-dessus de zéro »), ou la phrase du refus.
 *
 * **Lue par LA lecture d'un nombre tapé** (`lireLeNombreTape`, le défaut
 * relevé le 19 décembre 2026). Elle retirait tout ce qui n'était pas chiffre,
 * signe compris : « -5 » heures valait 5, « 1/2 » valait 12, et la ligne
 * partait ainsi, sans un mot. « 40 m » perd son unité comme avant ; ce qui
 * n'est que lettres se juge tel quel.
 */
export function lireLaQuantiteTapee(saisie: string): { ok: true; quantite: number | null } | { ok: false; raison: string } {
  if (saisie.trim() === "") return { ok: true, quantite: null };
  const nombre = saisie.replace(/[^\d\s,.+-]+$/, "");
  const lu = lireLeNombreTape(nombre.trim() === "" ? saisie : nombre, "une quantité", "dans une case", QUANTITE_MAXIMALE);
  if (!lu.ok) return lu;
  return { ok: true, quantite: quantiteAdmise(Number(lu.valeur)) };
}

/** La quantité que le calcul compte : `null` tant qu'aucune ne se lit au-dessus de zéro. */
export function quantiteTapee(saisie: string): number | null {
  const lu = lireLaQuantiteTapee(saisie);
  return lu.ok ? lu.quantite : null;
}

// ── RÉPARTIE SUR LES TRAVAUX — la même feuille, l'autre choix ───────────────

/** Un travail du devis qui peut recevoir une part : chiffré, et pas la main d'œuvre elle-même. */
export type TravailQuiRecoit = {
  id: string;
  quantite: string;
  prixUnitaire: string;
  partMainDoeuvre: string | null;
};

export type TravailRepris = {
  id: string;
  prixUnitaire: string;
  montant: string;
  /** Ce que la ligne porte de main d'œuvre APRÈS : l'ancienne part, plus la nouvelle. */
  partMainDoeuvre: string;
  /** La part réellement posée par CETTE répartition, au centime. */
  partPosee: string;
};

/**
 * Ce que chaque travail devient quand il reçoit sa part.
 *
 * **La part entre dans le prix unitaire, la quantité ne bouge pas** : « 12 m²
 * à 18 € » reçoit 150 € et devient « 12 m² à 30,50 € ». Le client garde sa
 * quantité et son unité ; la préparation du devis, elle, réécrit la ligne au
 * forfait, ce qui effacerait ici ce qu'il a déjà écrit.
 *
 * **La part posée est celle que le prix rend, au centime près** : un prix
 * unitaire n'a que deux décimales, donc 150 € sur 7 m² font 149,99 €. C'est
 * CE chiffre qui est gardé et compté dans « dont main d'œuvre HT », jamais le
 * voulu : la somme dite au client tombe juste avec ses lignes.
 */
/**
 * **La part de SON équipe dans un travail**, quand ses jours d'homme la disent
 * (migration 0173) : posée par la feuille ou par sa dictée, au prix du jour
 * par homme. `null` sinon.
 *
 * Une part de partenaire n'a pas de jours (`joursDeLaPart` les tait sans prix
 * du jour) ; une part qui mêle les deux non plus, ni une part d'avant 0173.
 * Personne ne sait alors ce qui est à lui : elle reste où elle est, plutôt
 * que d'en retirer ce qui revient à un partenaire.
 */
export function partDeSonEquipe(t: { partMainDoeuvre?: string | null; joursMainDoeuvre?: string | null }): Decimal | null {
  if (t.joursMainDoeuvre === null || t.joursMainDoeuvre === undefined) return null;
  const part = new Decimal(t.partMainDoeuvre || "0");
  return part.greaterThan(0) ? part : null;
}

/**
 * Le travail SANS la part de son équipe : le prix qu'il portait avant qu'elle
 * y entre, la quantité inchangée. C'est la base d'où la feuille repart quand
 * son équipe change de forme (sa ligne, ou ses parts) : la même main d'œuvre
 * ne compte qu'une fois (`ARCHITECTURE.md` §596). `null` quand il n'en porte
 * pas.
 */
export function sansLaPartDeSonEquipe(t: {
  quantite: string;
  montant: string;
  partMainDoeuvre?: string | null;
  joursMainDoeuvre?: string | null;
}): { prixUnitaire: string; montant: string } | null {
  const part = partDeSonEquipe(t);
  const q = new Decimal(t.quantite || "0");
  if (part === null || !q.greaterThan(0)) return null;
  const prixUnitaire = new Decimal(t.montant).minus(part).div(q).toDecimalPlaces(2);
  return { prixUnitaire: prixUnitaire.toFixed(2), montant: montantDeLaLigne(t.quantite, prixUnitaire.toFixed(2)) };
}

/**
 * **Son équipe, quand sa main d'œuvre est dans les travaux** — sa planche du
 * 20 novembre 2026 (`appli/soignee/devis-main-d-oeuvre-repartie-se-rouvre.html`).
 * Répartie, elle n'a plus de ligne : la feuille rouverte repart de ses parts,
 * leurs jours d'homme au prix qu'ils ont coûté, et les hommes se trouvent
 * comme pour sa ligne (`equipeDeSaLigne`). Les parts restent celles de chaque
 * travail, pour que la barre les montre telles qu'elles sont.
 *
 * Les jours se comptent au centième : une part arrondie au centime (150 € sur
 * 7 m² font 149,99 €) ne doit pas faire tomber la durée hors du compteur.
 * `null` quand aucun travail ne porte la part de son équipe.
 */
export function equipeDeSesParts(
  travaux: readonly { id: string; partMainDoeuvre?: string | null; joursMainDoeuvre?: string | null }[],
  dictee: { hommes: number | null }
): { hommes: number; jours: number; tarif: string | null; parts: Record<string, number> } | null {
  const siennes = travaux.flatMap((t) => {
    const part = partDeSonEquipe(t);
    return part === null ? [] : [{ id: t.id, part, jours: new Decimal(t.joursMainDoeuvre ?? "0") }];
  });
  const jours = siennes.reduce((s, t) => s.plus(t.jours), new Decimal(0)).toDecimalPlaces(2);
  if (siennes.length === 0 || !jours.greaterThan(0)) return null;
  const total = siennes.reduce((s, t) => s.plus(t.part), new Decimal(0));
  const equipe = equipeDeSaLigne(
    { quantite: jours.toFixed(2), prixUnitaire: total.div(jours).toDecimalPlaces(2).toFixed(2), hommesMainDoeuvre: null },
    dictee
  );
  return { ...equipe, parts: Object.fromEntries(siennes.map((t) => [t.id, t.part.toNumber()])) };
}

export function partsAppliquees(
  travaux: readonly TravailQuiRecoit[],
  parts: Readonly<Record<string, string>>
): TravailRepris[] {
  return travaux.flatMap((t) => {
    const voulu = parts[t.id];
    if (voulu === undefined) return [];
    const q = new Decimal(t.quantite || "0");
    const part = new Decimal(voulu);
    if (!q.greaterThan(0) || !part.greaterThan(0)) return [];
    // Avant et après : la règle de toutes les lignes, jamais une multiplication
    // recopiée ici (`test-montant-de-ligne`, « la règle n'est écrite qu'à UN
    // endroit »).
    const avant = new Decimal(montantDeLaLigne(t.quantite, t.prixUnitaire));
    const nouveauPu = avant.plus(part).div(q).toDecimalPlaces(2);
    const apres = new Decimal(montantDeLaLigne(t.quantite, nouveauPu.toFixed(2)));
    const posee = apres.minus(avant);
    const ancienne = new Decimal(t.partMainDoeuvre || "0");
    return [
      {
        id: t.id,
        prixUnitaire: nouveauPu.toFixed(2),
        montant: apres.toFixed(2),
        partMainDoeuvre: ancienne.plus(posee).toFixed(2),
        partPosee: posee.toFixed(2),
      },
    ];
  });
}
