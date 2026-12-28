import Decimal from "decimal.js";
import { lireUnMontantAuCentime } from "./montant-ecrivable";
import { nombreAccorde } from "./accord";

// Reprendre une liste de prix que l'artisan a déjà, plutôt que la lui faire
// retaper.
//
// **Sa demande, le 8 août 2026 :** *« si l'utilisateur a déjà un fichier Excel
// ou un PDF avec ces lignes de prix, il doit pouvoir le rentrer dans la
// catégorie réglages via une touche, et que les prix s'ajoutent
// automatiquement. »*
//
// **Ce que ce module ne fait JAMAIS : écrire.** Il lit un tableau et rend ce
// qu'il y a compris, avec ce qu'il a laissé de côté et pourquoi. La décision
// d'enregistrer appartient au patron, écran en main — c'est la règle du produit
// (`docs/AGENT.md` §2), et elle vaut ici plus qu'ailleurs : un tarif faux
// importé en silence se retrouve sur le devis d'un client sans que personne
// l'ait jamais lu.
//
// **Et il ne devine pas un prix.** Une ligne sans montant lisible est écartée
// et signalée, jamais complétée par zéro : un tarif à 0 € se proposerait ensuite
// avec l'autorité de sa grille.

export type LigneImportee = {
  intitule: string;
  /** Montant HT, normalisé « 400.00 ». */
  prix: string;
  unite: string | null;
};

export type LigneEcartee = {
  /** La ligne du fichier, telle quelle — pour qu'il la reconnaisse. */
  contenu: string;
  raison: string;
};

export type LectureTableau = {
  retenues: LigneImportee[];
  ecartees: LigneEcartee[];
};

// --- Reconnaître les colonnes ---------------------------------------------
//
// Les artisans n'ont pas tous la même feuille. On reconnaît donc les en-têtes
// qu'ils écrivent réellement, et on se rabat sur la FORME des cellules quand il
// n'y a pas d'en-tête du tout — ce qui est fréquent : beaucoup de listes
// commencent directement par « Abattage ; 600 ».

const ENTETE_INTITULE = /^(intitul|d[ée]signation|libell|prestation|description|poste|article|nom)/i;
const ENTETE_PRIX = /^(prix|tarif|montant|pu\b|p\.u|co[ûu]t|€)/i;
const ENTETE_UNITE = /^(unit|par\b|u\.|mesure)/i;

/**
 * Un montant, tel qu'un tableur français l'écrit.
 *
 * « 400,00 », « 400.00 », « 1 200,50 », « 400 € », « 400,00 €HT ». L'espace
 * insécable des milliers vient d'Excel, la virgule vient du français, et les
 * deux ensemble sont le cas le plus courant.
 *
 * Rend `null` sur tout le reste — « sur devis », « à voir », une cellule vide.
 * C'est une réponse, pas un échec : la ligne sera écartée et signalée.
 *
 * **La seule règle d'un prix hors taxes** (16 décembre 2026) : un tarif, la
 * ligne d'un devis ou d'une facture reçus (tableur ou lue par l'IA), le prix
 * tapé sur la fiche d'un fournisseur, le total d'une facture lue, les totaux
 * d'un devis ou d'une facture importés. Une seconde règle prenait 0,00 € et
 * refusait « 8 € » ; une troisième, celle des pièces importées, exigeait deux
 * décimales et perdait le total d'un devis imprimé « 1 250 € ».
 */
export function montantLu(brut: string): string | null {
  const lu = lireUnMontantTape(brut);
  return lu.ok ? lu.montant : null;
}

/**
 * Le même montant, tapé par le patron dans une case : `null` pour une case
 * vide (ou à zéro), et la phrase du refus pour ce qui ne s'écrit pas.
 *
 * **Sa demande du 17 décembre 2026 :** *« Huit autres écrans acceptent encore
 * un prix négatif »*. `montantLu` rendait `null` pour « -50 » comme pour une
 * case vide, et chaque écran en concluait à sa façon : la grille de prix
 * effaçait sa case, la fiche d'un fournisseur demandait « Tapez son prix »
 * à qui venait de le taper. Le refus se dit maintenant, par la phrase de toute
 * case (`lireLeNombreTape`), et `montantLu` n'en est plus que la forme muette.
 * Celle-là sert un tableau importé, où une ligne écartée se signale à part,
 * et ce qui a dit son refus avant d'y arriver (la main d'œuvre de la facture,
 * `majMainDoeuvreDeFacture`) ; une case qui la prend et se tait confond
 * « -50 » et une case vide. Le paiement et l'avoir la prenaient encore,
 * jusqu'au 18 décembre 2026.
 *
 * `quoi` nomme ce qui se tape dans la phrase du refus (« un prix »,
 * « un total ») ; sans lui, c'est « un montant », la case et le dépôt qui
 * la revalide disant ainsi la même phrase sans la recopier.
 */
export function lireUnMontantTape(
  saisi: string,
  quoi = "un montant"
): { ok: true; montant: string | null } | { ok: false; raison: string } {
  // **Le nombre se lit par LA lecture d'un nombre tapé** (`chiffreCanonique`,
  // vague 2 des doublons, 17 décembre 2026) : l'espace et le point des
  // milliers, l'euro, le HT. Ce montant avait la sienne, qui collait « 12 50 »
  // en 1 250 € et « 12€50 » aussi, pendant que l'autre ne lisait pas
  // « 1 234,56 ». « 12/03 » ou « 400-500 » ne sont pas des prix : les deux
  // les refusent. Le plafond est celui d'une ligne : la plus étroite des
  // colonnes qu'il remplit est un numeric(10,2), et ce montant avait le sien,
  // recopié (`PLAFOND_D_UN_MONTANT`, retiré).
  const lu = lireUnMontantAuCentime(saisi, quoi);
  if (!lu.ok || lu.montant === null) return lu;
  // Zéro n'est pas un prix (un tarif à 0 € se proposerait avec l'autorité de
  // sa grille) ; ce n'est pas non plus une faute de frappe : la case est vide.
  if (new Decimal(lu.montant).lessThanOrEqualTo(0)) return { ok: true, montant: null };
  return lu;
}

/** Une unité plausible : courte, sans chiffre. « jour/homme », « ml », « m² ». */
function uniteLue(brut: string): string | null {
  const u = brut.trim();
  if (!u || u.length > 24) return null;
  if (montantLu(u) !== null) return null;
  return u;
}

type Colonnes = { intitule: number; prix: number; unite: number | null };

/** Les colonnes désignées par une ligne d'en-tête, si c'en est une. */
function colonnesDepuisEntete(ligne: readonly string[]): Colonnes | null {
  const intitule = ligne.findIndex((c) => ENTETE_INTITULE.test(c.trim()));
  const prix = ligne.findIndex((c) => ENTETE_PRIX.test(c.trim()));
  if (intitule === -1 || prix === -1) return null;
  const unite = ligne.findIndex((c) => ENTETE_UNITE.test(c.trim()));
  return { intitule, prix, unite: unite === -1 ? null : unite };
}

/**
 * Les colonnes déduites de la FORME des lignes, faute d'en-tête.
 *
 * **Le piège évité :** prendre « la première colonne » pour l'intitulé et « la
 * deuxième » pour le prix. Une feuille sur deux commence par une colonne de
 * numéros, ou d'unités. On cherche donc la colonne qui contient le plus de
 * montants lisibles — c'est celle des prix — et, à sa gauche, la plus remplie
 * de texte.
 */
function colonnesDeduites(lignes: readonly (readonly string[])[]): Colonnes | null {
  const largeur = Math.max(0, ...lignes.map((l) => l.length));
  if (largeur < 2) return null;

  const montants = new Array(largeur).fill(0);
  const textes = new Array(largeur).fill(0);
  for (const ligne of lignes) {
    for (let c = 0; c < largeur; c++) {
      const cellule = (ligne[c] ?? "").trim();
      if (!cellule) continue;
      if (montantLu(cellule) !== null) montants[c]++;
      else textes[c]++;
    }
  }

  // **La DERNIÈRE colonne qui compte le plus de montants**, et pas la première.
  // Une feuille sur trois commence par une colonne de numéros d'article : « 1,
  // 2, 3 » sont d'excellents montants, et à égalité de compte c'est elle qui
  // gagnait — l'import créait alors des tarifs nommés « 1 » et « 2 ». Le prix
  // vient après la désignation dans à peu près toutes les listes de prix ; le
  // numéro, lui, vient avant.
  const prix = montants.lastIndexOf(Math.max(...montants));
  if (montants[prix] === 0) return null;

  let intitule = -1;
  for (let c = 0; c < largeur; c++) {
    if (c === prix) continue;
    if (intitule === -1 || textes[c] > textes[intitule]) intitule = c;
  }
  if (intitule === -1 || textes[intitule] === 0) return null;

  // L'unité : une autre colonne de texte, après le prix de préférence — c'est
  // l'ordre habituel « désignation, prix, unité ».
  let unite: number | null = null;
  for (let c = 0; c < largeur; c++) {
    if (c === prix || c === intitule) continue;
    if (textes[c] > 0) {
      unite = c;
      if (c > prix) break;
    }
  }
  return { intitule, prix, unite };
}

/**
 * Lit un tableau de cellules et en tire des tarifs.
 *
 * Fonction pure : ni base, ni réseau, ni fichier. Le décodage du CSV ou du
 * classeur vit ailleurs ; ici on ne raisonne que sur des cellules, ce qui rend
 * la règle éprouvable sur les vraies feuilles des artisans.
 */
export function lireTableau(lignes: readonly (readonly string[])[]): LectureTableau {
  const utiles = lignes.filter((l) => l.some((c) => c.trim() !== ""));
  if (utiles.length === 0) return { retenues: [], ecartees: [] };

  const parEntete = colonnesDepuisEntete(utiles[0]);
  const colonnes = parEntete ?? colonnesDeduites(utiles);
  if (!colonnes) {
    return {
      retenues: [],
      ecartees: [
        {
          contenu: utiles[0].join(" | "),
          raison:
            "Aucune colonne de prix reconnue. Il faut au moins une colonne de désignations et une de montants.",
        },
      ],
    };
  }

  const corps = parEntete ? utiles.slice(1) : utiles;
  const retenues: LigneImportee[] = [];
  const ecartees: LigneEcartee[] = [];
  const vus = new Set<string>();

  for (const ligne of corps) {
    const contenu = ligne.map((c) => c.trim()).filter(Boolean).join(" | ");
    if (!contenu) continue;

    const intitule = (ligne[colonnes.intitule] ?? "").trim();
    const prix = montantLu((ligne[colonnes.prix] ?? "").trim());

    if (!intitule) {
      ecartees.push({ contenu, raison: "Pas de désignation sur cette ligne." });
      continue;
    }
    if (prix === null) {
      // Le cas le plus fréquent, et de loin : une ligne de titre (« ABATTAGE »),
      // un sous-total, un « sur devis ». On le dit sans en faire un drame.
      ecartees.push({ contenu, raison: "Pas de montant lisible." });
      continue;
    }
    // Un même intitulé deux fois, c'est deux tarifs qui se contrediront au
    // moment de chiffrer : on garde le premier et on signale le second.
    const cle = intitule.toLowerCase();
    if (vus.has(cle)) {
      ecartees.push({ contenu, raison: `« ${intitule} » figure déjà plus haut dans le fichier.` });
      continue;
    }
    vus.add(cle);

    retenues.push({
      intitule,
      prix,
      unite: colonnes.unite === null ? null : uniteLue(ligne[colonnes.unite] ?? ""),
    });
  }

  return { retenues, ecartees };
}

// --- Confronter à ce qui existe déjà ---------------------------------------

export type TarifExistant = { id: string; intitule: string; prix: string; unite: string | null };

export type Rapprochement = {
  /** Tarifs absents de ses réglages : à créer. */
  aCreer: LigneImportee[];
  /** Tarifs déjà présents, mais dont le prix ou l'unité change. */
  aMettreAJour: { id: string; avant: TarifExistant; apres: LigneImportee }[];
  /** Déjà là, à l'identique — rien à faire, mais il doit le savoir. */
  inchangees: LigneImportee[];
};

/**
 * Ce que l'import changerait, sans rien changer.
 *
 * **Le rapprochement se fait sur l'intitulé**, insensible à la casse et aux
 * espaces. Créer un second « Main d'œuvre » à côté du premier serait le pire
 * résultat possible : le chiffrage trouverait deux tarifs concurrents et
 * s'arrêterait en demandant lequel appliquer, à chaque chantier.
 *
 * **Rien n'est écrasé sans qu'il le voie.** Un prix qui change est présenté
 * avec l'ancien à côté du nouveau : c'est ce qu'il relira avant de trancher.
 */
export function rapprocher(
  existants: readonly TarifExistant[],
  importees: readonly LigneImportee[]
): Rapprochement {
  const parIntitule = new Map(existants.map((t) => [t.intitule.trim().toLowerCase(), t]));
  const aCreer: LigneImportee[] = [];
  const aMettreAJour: Rapprochement["aMettreAJour"] = [];
  const inchangees: LigneImportee[] = [];

  for (const ligne of importees) {
    const existant = parIntitule.get(ligne.intitule.trim().toLowerCase());
    if (!existant) {
      aCreer.push(ligne);
      continue;
    }
    const memePrix = Number(existant.prix) === Number(ligne.prix);
    const memeUnite = (existant.unite ?? "").trim() === (ligne.unite ?? "").trim();
    if (memePrix && memeUnite) inchangees.push(ligne);
    else aMettreAJour.push({ id: existant.id, avant: existant, apres: ligne });
  }

  return { aCreer, aMettreAJour, inchangees };
}

/**
 * « 1 ligne laissée de côté », « 3 lignes laissées de côté » : le compte de ce
 * qu'une lecture n'a pas pris, écrit d'une seule façon (l'import des tarifs,
 * la fiche d'un fournisseur, le plan d'arrosage). La fiche l'écrivait « Une
 * ligne », l'import « 1 ligne », chacun à sa main (27 décembre 2026).
 */
export function lignesLaisseesDeCote(n: number): string {
  return nombreAccorde(n, "ligne laissée de côté", "lignes laissées de côté");
}
