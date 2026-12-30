import { asc, desc, eq } from "drizzle-orm";
import { seulement } from "@/lib/champs-permis";
import Decimal from "decimal.js";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { and, asc as _asc, inArray } from "drizzle-orm";
import { chantiers, devis, lignesPrix, lignesPrixPrestations, prestations } from "../db/schema";
import type { Ctx } from "./context";
import { membresDuLibelle } from "../../lib/lignes-vendables";
import { reprendreLaLigne, reprendreLesLignes, type LigneReprise } from "../../lib/reprise-des-prix";
import { listerTarifs } from "./tarifs";
import { montantDeLaLigne } from "../../lib/montant-de-ligne";
import { memeValeur } from "../../lib/euros";
import { uniteAdmise } from "../../lib/unite-de-ligne";
import { referenceDuPrix } from "../../lib/prix-achat";
import { lireLeNombreTape, nombreDeLigneLu, type CaseDeLigne } from "../../lib/montant-ecrivable";
import { mainDoeuvreAdditionnee, morceauDeSaLigne, partsAppliquees, type LigneDeMainOeuvre, type TravailRepris } from "../../lib/feuille-main-oeuvre";
import type { LienDeLaLigne } from "../../lib/reponses-sous-le-travail";
import { sousFranchise } from "../../lib/franchise-tva";
import { ecrituresDuGlisse, poserLaLigneGlissee, type PlaceDansLeDevis } from "../../lib/glisser-une-ligne";
import { tauxEnBase } from "../../lib/reduction-devis";
import { estUneLigneARemplir } from "../../lib/ligne-ouverte-devis";
import { formeDuLibelle } from "../../lib/mise-en-forme";
import {
  forfaitDesLignes,
  lireLesLignesDuForfait,
  ordreApresDelier,
  ordreApresLeForfait,
  type LigneDuForfait,
} from "../../lib/lier-en-forfait";

/**
 * Un nombre de ligne refusé : la phrase qui le dit, et ce que la ligne garde
 * en base (`null` pour une ligne qui n'y est pas encore). Levé ici, rendu en
 * valeur par l'action du devis (`majLigneAction`).
 *
 * **Ce que la ligne garde, c'est aussi ce que l'écran efface avant la
 * réponse** : l'ancien prix barré tombe dès qu'il tape, le fournisseur écrit
 * sous la ligne dès qu'il quitte la case. Le refus les lui rend, sans quoi
 * ils disparaissaient de l'écran jusqu'au rechargement alors que la base les
 * garde.
 *
 * **Ce n'est plus un refus de DROIT** (`ActionRefuseeError`) : celui-là ne dit
 * pas pourquoi, et c'est voulu pour qui n'a pas le droit. Un prix négatif
 * arrivait donc à l'écran du devis sous « Action indisponible », que Next
 * remplace par un identifiant ; l'écran n'en lisait rien, gardait « -50 »
 * dans la case, et son total le comptait (sa demande du 17 décembre 2026 :
 * *« Un prix négatif doit être refusé et pas affiché »*).
 */
export class NombreDeLigneRefuseError extends Error {
  constructor(
    readonly raison: string,
    readonly enBase: {
      quantite: string;
      prixUnitaire: string;
      prixAncien: string | null;
      prixGrille: string | null;
      achatRetenu: string | null;
    } | null
  ) {
    super(raison);
    this.name = "NombreDeLigneRefuseError";
  }
}

/**
 * Lit un nombre de ligne comme le calcul de son montant le lit
 * (`lireLeNombreTape`), et refuse avant toute écriture ce qu'aucun écran
 * n'envoie. **Ce qui s'écrit est ce qui a été lu** : le texte reçu partait tel
 * quel en base, et « 1 234,56 », admis par le contrôle et compté 1 234,56 €
 * dans le montant, faisait refuser la ligne par PostgreSQL, une erreur 500
 * (relecture de la vague 2 des doublons, 17 décembre 2026).
 */
function nombreDeLigne(n: string, quoi: CaseDeLigne, enBase?: EnBase): string;
function nombreDeLigne(n: string | undefined, quoi: CaseDeLigne, enBase?: EnBase): string | undefined;
function nombreDeLigne(n: string | null | undefined, quoi: CaseDeLigne, enBase?: EnBase): string | null | undefined;
function nombreDeLigne(n: string | null | undefined, quoi: CaseDeLigne, enBase: EnBase = null): string | null | undefined {
  if (n === null || n === undefined) return n;
  const lu = lireLeNombreTape(n, quoi, "sur une ligne");
  if (!lu.ok) throw new NombreDeLigneRefuseError(lu.raison, enBase);
  return lu.valeur;
}

type EnBase = NombreDeLigneRefuseError["enBase"];

/**
 * L'ordre des lignes d'un chantier : celui que l'écran montre ET celui que le
 * devis fige pour le client. Une seule définition, parce que le devis la
 * lisait sans `ORDER BY` jusqu'au 2 novembre 2026 : il partait dans l'ordre où
 * PostgreSQL rangeait les lignes sur le disque, et une ligne retouchée passait
 * derrière les autres (`scripts/test-ordre-des-lignes-du-devis-db.ts`).
 *
 * **Deux lignes peuvent porter le même rang** : `ajouterLignePrix` compte les
 * lignes, et après un retrait la nouvelle prend celui de la dernière. La date
 * de naissance tranche alors (la dernière posée reste au bout), puis
 * l'identifiant, pour que deux lectures ne tranchent jamais différemment.
 */
export const ORDRE_DES_LIGNES_PRIX = [asc(lignesPrix.ordre), asc(lignesPrix.createdAt), asc(lignesPrix.id)] as const;

export async function listerLignesPrix(ctx: Ctx, chantierId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.select().from(lignesPrix).where(eq(lignesPrix.chantierId, chantierId)).orderBy(...ORDRE_DES_LIGNES_PRIX)
  );
}

/**
 * Écrit une ligne au détail du chantier.
 *
 * **`quantite: "1"` en dur était le défaut du 26 août 2026.** Le patron dictait
 * « huit cents mètres de haie », le modèle rendait `800` / `ml`, et cette
 * fonction écrivait `1` — le client lisait alors « 1 × 14 000 € » là où
 * l'artisan avait dit « 800 mètres à 17,50 ». Ce n'était pas un forfait décidé,
 * c'était une colonne que ce chemin ne renseignait jamais. La règle qui décide
 * de la quantité commerciale vit désormais dans `src/lib/quantite-commerciale.ts`.
 *
 * **`aChiffrer` (migration 0070) :** le travail est identifié, son prix ne
 * l'est pas. Le montant reste à `0` en base — la facturation n'accepte pas de
 * NULL — mais le drapeau dit que ce zéro n'est pas un prix, et le devis ne peut
 * pas partir tant qu'il est levé.
 */
/**
 * LE CHANTIER EST-IL EN SOUS-TRAITANCE, SANS TVA ? (migration 0119)
 *
 * Tant qu'il l'est, ses lignes suivent le taux du devis, à zéro : aucun taux ne
 * s'y pose, ni par « Ajouter une TVA », ni par une catégorie, ni par la
 * reprise d'un ancien devis. **Une seule garde, ici, pour tous les écrivains
 * des lignes de prix** : une ligne à 20 % glissée sous un devis en
 * sous-traitance réclamerait une TVA que le client ne paie pas.
 */
async function sansTvaSurLeChantier(tx: DbOrTx, chantierId: string): Promise<boolean> {
  const [c] = await tx
    .select({ autoliquidation: chantiers.autoliquidation })
    .from(chantiers)
    .where(eq(chantiers.id, chantierId))
    .limit(1);
  return c?.autoliquidation ?? false;
}

/**
 * Ce que le devis du chantier dit de ses lignes : s'il est sans TVA
 * (sous-traitance, franchise) et s'il est parti. **Une seule lecture** pour
 * le glissé et le forfait : la sous-traitance se lit sur le chantier, la
 * franchise sur la dernière version du devis, comme l'écran les lit.
 */
async function laPieceDesLignes(tx: DbOrTx, chantierId: string): Promise<{ sans: boolean; envoye: boolean }> {
  const [piece] = await tx
    .select({ regime: devis.entrepriseRegimeTva, taux: devis.tauxTva, statut: devis.statut })
    .from(devis)
    .where(eq(devis.chantierId, chantierId))
    .orderBy(desc(devis.numeroVersion))
    .limit(1);
  return {
    sans: (await sansTvaSurLeChantier(tx, chantierId)) || (!!piece && sousFranchise(piece.regime, piece.taux)),
    envoye: piece?.statut === "envoye",
  };
}

type OptionsDeLigneNeuve = {
    quantite?: string;
    prixUnitaire?: string;
    unite?: string | null;
    aChiffrer?: boolean;
    /** Le taux de sa catégorie (migration 0073). Absent : la ligne suit le devis. */
    tauxTva?: string | null;
    /** Une ligne reprise (migration 0106) : son prix sur l'ancien devis, et le tarif du jour s'il diffère. */
    prixAncien?: string | null;
    prixGrille?: string | null;
    /** Une ligne de main d'œuvre (migration 0130) : « + Main d'œuvre » dans sa catégorie. */
    mainDoeuvre?: boolean;
    /** La part de main d'œuvre comprise dans ce travail (migration 0155) : la répartition de la préparation du devis. */
    partMainDoeuvre?: string | null;
    /** Les jours d'homme de cette part (migration 0173), quand ils sont connus. */
    joursMainDoeuvre?: string | null;
    /** Les deux bases de la main d'œuvre d'une ligne reprise (migration 0173). */
    partAncienne?: string | null;
    partGrille?: string | null;
    /** Les hommes de son équipe, sur sa ligne de main d'œuvre (migration 0187). */
    hommesMainDoeuvre?: number | null;
    /** Le prix d'achat qui la chiffre, en mots (migration 0188), pour lui seul : le serveur seul le pose. */
    achatRetenu?: string | null;
    /** La référence de l'article du même prix d'achat (migration 0277) : le serveur seul la pose. */
    reference?: string | null;
    /** Sa mise en forme (migration 0220), relue contre son texte avant d'être posée. */
    miseEnForme?: unknown;
    /** Sur la ligne d'un forfait (migration 0225) : les lignes qu'il remplace, posées par le serveur seul. */
    lignesDuForfait?: LigneDuForfait[] | null;
};

export async function ajouterLignePrix(
  ctx: Ctx,
  chantierId: string,
  libelle: string,
  montant: string,
  options?: OptionsDeLigneNeuve
) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => insererLigne(tx, ctx, chantierId, libelle, montant, options));
}

/**
 * Le corps d'`ajouterLignePrix`, dans la transaction qu'on lui donne : la
 * feuille « Main d'œuvre » relit sa ligne et pose la somme dans la même
 * écriture (`ajouterALaLigneDeMainDoeuvre`), ou rien ne s'écrit.
 *
 * **`aRemplir` : une ligne vide qui devient cette ligne neuve**, à son rang et
 * sous son identifiant (`laLigneVide`, sa capture du 30 décembre 2026). Tout
 * ce qu'elle portait est remplacé par les MÊMES valeurs qu'une ligne neuve :
 * une seconde liste de colonnes aurait laissé un jour un forfait ou une
 * reprise sur la ligne remplie.
 */
async function insererLigne(
  tx: DbOrTx,
  ctx: Ctx,
  chantierId: string,
  libelle: string,
  montant: string,
  options?: OptionsDeLigneNeuve,
  aRemplir?: string
) {
  montant = nombreDeLigne(montant, "un montant");
  options = options && {
    ...options,
    quantite: nombreDeLigne(options.quantite, "une quantité"),
    prixUnitaire: nombreDeLigne(options.prixUnitaire, "un prix"),
    partMainDoeuvre: nombreDeLigne(options.partMainDoeuvre, "un montant"),
    joursMainDoeuvre: nombreDeLigne(options.joursMainDoeuvre, "une quantité"),
    partAncienne: nombreDeLigne(options.partAncienne, "un prix"),
    partGrille: nombreDeLigne(options.partGrille, "un prix"),
  };
  const sansTva = await sansTvaSurLeChantier(tx, chantierId);
  const valeurs = {
      entrepriseId: ctx.entrepriseId,
      chantierId,
      libelle,
      montant,
      quantite: options?.quantite ?? "1",
      prixUnitaire: options?.prixUnitaire ?? montant,
      unite: uniteAdmise(options?.unite),
      aChiffrer: options?.aChiffrer ?? false,
      tauxTva: sansTva ? null : (options?.tauxTva ?? null),
      prixAncien: options?.prixAncien ?? null,
      prixGrille: options?.prixGrille ?? null,
      mainDoeuvre: options?.mainDoeuvre ?? false,
      partMainDoeuvre: options?.partMainDoeuvre ?? null,
      joursMainDoeuvre: options?.joursMainDoeuvre ?? null,
      partAncienne: options?.partAncienne ?? null,
      partGrille: options?.partGrille ?? null,
      hommesMainDoeuvre: options?.hommesMainDoeuvre ?? null,
      achatRetenu: options?.achatRetenu ?? null,
      reference: options?.reference ?? null,
      miseEnForme: options?.miseEnForme === undefined ? null : formeDuLibelle(libelle, options.miseEnForme),
      lignesDuForfait: options?.lignesDuForfait ?? null,
  };
  if (aRemplir !== undefined) {
    // Ses réponses dictées partent avec ce qu'elle portait : la ligne neuve n'en a pas.
    await tx.delete(lignesPrixPrestations).where(eq(lignesPrixPrestations.lignePrixId, aRemplir));
    const [remplie] = await tx
      .update(lignesPrix)
      .set({ ...valeurs, updatedAt: new Date() })
      .where(and(eq(lignesPrix.id, aRemplir), eq(lignesPrix.chantierId, chantierId)))
      .returning();
    return remplie;
  }
  const existantes = await tx.select().from(lignesPrix).where(eq(lignesPrix.chantierId, chantierId));
  const [row] = await tx
    .insert(lignesPrix)
    .values({ ...valeurs, ordre: existantes.length })
    .returning();
  return row;
}

type DonneesDeLigne = {
    libelle?: string;
    montant?: string;
    quantite?: string;
    prixUnitaire?: string;
    /** `null` retire l'unité — une chaîne vide en base se lirait « 4  » sur le papier. */
    unite?: string | null;
    aChiffrer?: boolean;
    /**
     * Déplacer la ligne d'une catégorie de TVA à l'autre (migration 0073).
     *
     * `null` la renvoie au taux du devis — c'est ce que fait le retrait d'une
     * catégorie, plutôt que de supprimer les lignes qu'elle portait.
     */
    tauxTva?: string | null;
    /**
     * La mise en forme de la description (migration 0220), telle que l'écran
     * l'envoie : relue ici contre la liste fermée, et gardée seulement si son
     * texte est celui du libellé. `null` la retire.
     */
    miseEnForme?: unknown;
    /**
     * La référence qu'il tape dans la case « Réf. » (sa A du 28 décembre
     * 2026), relue par `referenceDuPrix` ; vide, `null` : aucune.
     */
    reference?: string | null;
};

/**
 * Ce que seul le serveur pose, jamais l'écran : les actions d'édition passent
 * `data` tel que la page l'envoie, et ce qui n'est pas dans la liste de
 * `seulement` ne doit pas pouvoir s'y glisser.
 */
type DuServeur = {
  /** Les hommes de son équipe, recalculés par la feuille (`ajouterALaLigneDeMainDoeuvre`). */
  hommesMainDoeuvre?: number | null;
  /**
   * Le prix d'achat qui chiffre la ligne, en mots (migration 0188), posé
   * par le seul choix d'un prix d'achat (`choisirUnPrixDAchatAction`).
   */
  achatRetenu?: string | null;
  /** La référence de l'article, posée avec `achatRetenu` (`ceQueLAchatLaisse`). */
  reference?: string | null;
};

export async function modifierLignePrix(ctx: Ctx, id: string, data: DonneesDeLigne, duServeur?: DuServeur) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => reecrireLigne(tx, id, data, duServeur));
}

/**
 * Le corps de `modifierLignePrix`, dans la transaction qu'on lui donne (voir
 * `insererLigne`).
 */
async function reecrireLigne(
  tx: DbOrTx,
  id: string,
  data: DonneesDeLigne,
  duServeur?: DuServeur
) {
  // **Lue AVANT les nombres** : un refus rend ce que la ligne garde, et
  // l'écran s'y remet au lieu de garder le chiffre refusé (`majLigneAction`).
  const [avant] = await tx.select().from(lignesPrix).where(eq(lignesPrix.id, id)).limit(1);
  const enBase = avant
    ? {
        quantite: avant.quantite,
        prixUnitaire: avant.prixUnitaire,
        prixAncien: avant.prixAncien,
        prixGrille: avant.prixGrille,
        achatRetenu: avant.achatRetenu,
      }
    : null;
  data = {
    ...data,
    montant: nombreDeLigne(data.montant, "un montant", enBase),
    quantite: nombreDeLigne(data.quantite, "une quantité", enBase),
    prixUnitaire: nombreDeLigne(data.prixUnitaire, "un prix", enBase),
  };
  // **Les deux sens de l'invariant `montant = quantité × prix unitaire`.**
  //
  // De bas en haut : un montant modifié seul (écran Prix, où c'est le seul
  // champ) donne quantité 1 et prix unitaire égal au montant.
  //
  // De haut en bas : une quantité ou un prix unitaire modifié (le devis
  // écrit à la main) recalcule le montant. **Ce sens manquait** — trois
  // tilleuls à 250 € donnaient un montant resté à 0,00 €, donc un devis à
  // zéro alors que l'écran affichait 750 €. Une ligne dont le total ne
  // correspond pas à son détail ne se rattrape que par un avoir.
  // Les champs déclarés et eux seuls : `{ ...data }` laissait déplacer une
  // ligne vers un autre chantier, ou réécrire son prix de grille (audit E7).
  const patch: Partial<typeof data> & {
    prixAncien?: null;
    prixGrille?: null;
    partAncienne?: null;
    partGrille?: null;
    achatRetenu?: null;
    reference?: string | null;
  } = seulement(data, [
    "libelle", "montant", "quantite", "prixUnitaire", "unite", "aChiffrer", "tauxTva",
  ]);
  if (data.unite !== undefined) patch.unite = uniteAdmise(data.unite);
  if (data.reference !== undefined) patch.reference = referenceDuPrix(data.reference);
  // **La forme ne s'écrit qu'avec son texte, et relue ici** : l'action est
  // appelable avec l'objet qu'on veut, et ce qui part en base n'est jamais
  // que des morceaux de la liste fermée (`lireMiseEnForme`), jamais du HTML.
  // Une forme dont le texte n'est pas le libellé ne s'enregistre pas : elle
  // ne s'appliquerait de toute façon pas (`formeDuLibelle`).
  if (data.miseEnForme !== undefined) {
    const libelle = data.libelle ?? avant?.libelle;
    patch.miseEnForme = libelle === undefined ? null : formeDuLibelle(libelle, data.miseEnForme);
  }
  if (data.tauxTva !== undefined && avant && (await sansTvaSurLeChantier(tx, avant.chantierId))) {
    delete patch.tauxTva;
  }
  if (data.montant !== undefined && data.prixUnitaire === undefined && data.quantite === undefined) {
    patch.prixUnitaire = data.montant;
    patch.quantite = "1";
  } else if (data.montant === undefined && (data.prixUnitaire !== undefined || data.quantite !== undefined)) {
    if (avant) {
      // **La multiplication vit dans `src/lib/montant-de-ligne.ts`, et nulle
      // part ailleurs — 13 septembre 2026.** Elle était écrite ici ET dans le
      // dépôt des factures, dont le commentaire affirmait pourtant l'appeler.
      // Deux écritures d'une règle qui décide de ce que le client paie.
      patch.montant = montantDeLaLigne(patch.quantite ?? avant.quantite, patch.prixUnitaire ?? avant.prixUnitaire);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // **POSER UN PRIX, C'EST RÉPONDRE À « À CHIFFRER » — QUEL QUE SOIT LE
  // CHAMP PAR LEQUEL ON L'A POSÉ.**
  //
  // **Le défaut du 31 août 2026, dans ses mots :** *« je suis revenu en
  // arrière, j'ai mis les prix pour chaque ligne, mais il ne veut quand même
  // pas que j'envoie mon devis »*. Et il avait raison de ne rien comprendre :
  // l'écran affichait 2 280,00 € de total, plus aucune ligne marquée « à
  // chiffrer », et l'envoi nommait pourtant deux lignes qu'il venait de
  // chiffrer.
  //
  // Cette extinction lisait `data.montant` — l'ENTRÉE. Or il y a deux
  // chemins d'écriture, et un seul envoie un montant :
  //
  // | Écran | Ce qu'il poste | Le drapeau |
  // |---|---|---|
  // | Prix | `{ montant }` | s'éteignait |
  // | Devis complet | la case quittée, `quantite` ou `prixUnitaire` | **restait levé** |
  //
  // Sur le second, le montant est CALCULÉ quinze lignes plus haut
  // (quantité × prix unitaire) : le total du devis devenait juste, l'étiquette
  // « à chiffrer » disparaissait de l'écran — elle ne s'affiche qu'à montant
  // nul —, et rien ne trahissait le drapeau resté en base. La photographie du
  // devis le recopiait à la régénération suivante (`devis.ts`), et l'envoi
  // refusait en le renvoyant vers un écran Prix où tout paraissait normal.
  // **Une boucle sans sortie : aucun geste ne pouvait la rouvrir.**
  //
  // On lit donc `patch.montant` — le RÉSULTAT, après calcul —, seul chiffre
  // qui vaille pour la question « cette ligne est-elle chiffrée ».
  //
  // **Et l'extinction reste à sens unique.** Un montant qui retombe à zéro ne
  // relève pas le drapeau : `aChiffrer` dit « le prix n'a pas été trouvé »,
  // pas « la ligne vaut zéro ». Le rallumer ferait d'une remise gratuite
  // délibérée un devis impossible à envoyer.
  // ═══════════════════════════════════════════════════════════════════════
  if (data.aChiffrer === undefined && patch.montant !== undefined && Number(patch.montant) > 0) {
    patch.aChiffrer = false;
  }

  // **UN PRIX TAPÉ SORT LA LIGNE DE LA REPRISE** (migration 0106, sa règle
  // du 26 septembre 2026). C'est un prix d'aujourd'hui, le sien : ni le
  // tarif du jour ni la hausse ne doivent le réécrire ensuite. On compare en
  // valeur, pas en chaîne : la case du prix quittée sans retouche le renvoie
  // écrit autrement, et « 17.5 » n'est pas une retouche de « 17.50 ».
  if (
    avant?.prixAncien != null &&
    patch.prixUnitaire !== undefined &&
    !memeValeur(patch.prixUnitaire, avant.prixUnitaire)
  ) {
    patch.prixAncien = null;
    patch.prixGrille = null;
    // Sa main d'œuvre sort de la reprise avec lui : un « Mettre à jour »
    // suivant ne doit pas réécrire le prix qu'il vient de taper.
    patch.partAncienne = null;
    patch.partGrille = null;
  }
  // **UN PRIX RETAPÉ À LA MAIN FAIT TOMBER LE FOURNISSEUR ÉCRIT SOUS LA
  // LIGNE** (migration 0188) : « Matériaux Garnier, 8,90 € HT le sac » sous
  // un prix qu'il a changé dirait d'où vient un chiffre qui n'en vient plus.
  // En valeur, comme la reprise : la case du prix quittée sans retouche le
  // renvoie écrit autrement, et ce n'est pas un prix changé. **La référence
  // reste** : elle nomme l'article, la mention dit d'où vient le prix, et un
  // prix retapé ne change pas d'article. Sa case « Réf. » la lui montre, il la
  // change s'il veut (sa A du 28 décembre 2026 ; tombée avec le prix, elle
  // effaçait aussi celle qu'il avait retouchée, la revue du même jour).
  if (
    duServeur?.achatRetenu === undefined &&
    avant?.achatRetenu != null &&
    patch.prixUnitaire !== undefined &&
    !memeValeur(patch.prixUnitaire, avant.prixUnitaire)
  ) {
    patch.achatRetenu = null;
  }
  const [row] = await tx
    .update(lignesPrix)
    .set({
      ...patch,
      ...(duServeur?.hommesMainDoeuvre !== undefined ? { hommesMainDoeuvre: duServeur.hommesMainDoeuvre } : {}),
      ...(duServeur?.achatRetenu !== undefined ? { achatRetenu: duServeur.achatRetenu, reference: duServeur.reference ?? null } : {}),
      updatedAt: new Date(),
    })
    .where(eq(lignesPrix.id, id))
    .returning();
  return row;
}

export async function supprimerLignePrix(ctx: Ctx, id: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx.delete(lignesPrix).where(eq(lignesPrix.id, id));
  });
}

export async function reordonnerLignesPrix(ctx: Ctx, chantierId: string, idsEnOrdre: string[]) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    for (let i = 0; i < idsEnOrdre.length; i++) {
      await tx
        .update(lignesPrix)
        .set({ ordre: i, updatedAt: new Date() })
        .where(eq(lignesPrix.id, idsEnOrdre[i]));
    }
  });
}

/**
 * Poser la ligne qu'il a glissée là où il l'a lâchée — sa demande du
 * 7 décembre 2026, la B de sa planche (`appli/devis-glisser-une-ligne.html`).
 *
 * **Les lignes sont relues ICI, jamais reçues du navigateur.** L'écran ne dit
 * que la ligne, sa TVA d'arrivée et la ligne devant laquelle il l'a lâchée ; la
 * place se recalcule sur la base, par la règle même qui a dessiné l'écran
 * (`poserLaLigneGlissee`). Un onglet resté ouvert ne réécrit donc pas un ordre
 * périmé par-dessus celui d'une autre session.
 *
 * **Toutes les lignes reçoivent leur rang**, pas seulement celle qui bouge :
 * `ajouterLignePrix` peut laisser deux lignes au même rang, et l'ordre de
 * l'écran ne tient alors qu'à leur date de naissance.
 *
 * **Sans TVA (sous-traitance, franchise)**, la ligne change de place, jamais
 * de taux : le régime se relit ici, sur le chantier et le devis.
 */
export async function glisserLigneDuDevis(
  ctx: Ctx,
  chantierId: string,
  ligneId: string,
  place: PlaceDansLeDevis,
  tauxDuDevis: string
): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select({ id: lignesPrix.id, tauxTva: lignesPrix.tauxTva, ordre: lignesPrix.ordre })
      .from(lignesPrix)
      .where(eq(lignesPrix.chantierId, chantierId))
      .orderBy(...ORDRE_DES_LIGNES_PRIX);
    const { sans } = await laPieceDesLignes(tx, chantierId);

    const pose = poserLaLigneGlissee(lignes, ligneId, place, tauxDuDevis, sans);
    if (!pose.change) return false;
    for (const { id, ...ecrit } of ecrituresDuGlisse(lignes, pose, ligneId)) {
      await tx
        .update(lignesPrix)
        .set({ ...ecrit, updatedAt: new Date() })
        .where(and(eq(lignesPrix.id, id), eq(lignesPrix.chantierId, chantierId)));
    }
    return true;
  });
}

// Total exact en Decimal — jamais de somme via `number`/parseFloat. Retourne une
// chaîne décimale à 2 décimales ; la conversion en nombre n'intervient qu'au tout
// dernier moment, côté affichage (Intl.NumberFormat), jamais pendant le calcul.
export async function totalLignesPrix(ctx: Ctx, chantierId: string): Promise<string> {
  const lignes = await listerLignesPrix(ctx, chantierId);
  const total = lignes.reduce((acc, l) => acc.plus(new Decimal(l.montant)), new Decimal(0));
  return total.toFixed(2);
}


/**
 * Dit quelles prestations cette ligne de devis vend réellement.
 *
 * **Pourquoi ce lien plutôt que le texte.** Jusqu'au 26 août 2026, une ligne et
 * ses prestations ne se connaissaient que par leur libellé. Un montant posé sur
 * une ligne portant deux travaux partait dans la case du premier mot reconnu —
 * la case d'abattage du patron est passée de 800 € à 1 500 €, tonte comprise.
 *
 * **`onConflictDoNothing`, et ce n'est pas de la paresse.** Une prestation
 * n'appartient qu'à une ligne (`lignes_prix_prestations_une_seule_ligne`). Si
 * elle est déjà rattachée ailleurs — le patron rejoue l'enchaînement, une ligne
 * a survécu à un retour arrière —, on la laisse où elle est plutôt que de faire
 * échouer l'écriture de son devis. **Le lien est une aide, il n'a jamais le
 * droit de bloquer un devis** ; c'est la même règle que l'apprentissage.
 */
export async function lierPrestationsALaLigne(
  ctx: Ctx,
  lignePrixId: string,
  prestationIds: readonly string[]
): Promise<number> {
  if (prestationIds.length === 0) return 0;
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const ecrites = await tx
      .insert(lignesPrixPrestations)
      .values(
        prestationIds.map((prestationId, ordre) => ({
          entrepriseId: ctx.entrepriseId,
          lignePrixId,
          prestationId,
          ordre,
        }))
      )
      .onConflictDoNothing()
      .returning();
    return ecrites.length;
  });
}

/**
 * Les identifiants des prestations d'un chantier dont le libellé figure dans
 * cette ligne — dans l'ordre où la ligne les énonce.
 *
 * **Un rapprochement par ÉGALITÉ, jamais par expression régulière.** On compare
 * des libellés entiers, à l'intérieur d'un seul chantier : c'est une recherche
 * d'identifiant, pas une septième lecture de texte métier. Elle disparaîtra le
 * jour où le découpage manipulera des prestations plutôt que des chaînes.
 */
export async function prestationsDuLibelle(
  ctx: Ctx,
  chantierId: string,
  libelle: string
): Promise<string[]> {
  const membres = membresDuLibelle(libelle).map((m) => m.toLowerCase());
  if (membres.length === 0) return [];
  const lignes = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ id: prestations.id, libelle: prestations.libelle })
      .from(prestations)
      .where(eq(prestations.chantierId, chantierId))
  );
  const parLibelle = new Map(lignes.map((l) => [l.libelle.trim().toLowerCase(), l.id]));
  return membres.map((m) => parLibelle.get(m)).filter((id): id is string => id !== undefined);
}

/**
 * Les prestations que cette ligne vend, telles qu'elles sont en base.
 *
 * **Le remplaçant de la lecture de libellé** (`prestationsDuLibelle`). Depuis la
 * migration 0069 la ligne SAIT ce qu'elle vend ; l'apprentissage n'a plus à
 * redéduire ses natures et ses mesures d'un texte. Une ligne d'avant n'a aucun
 * lien : la liste est vide, et l'appelant retombe alors sur le libellé.
 */
export async function prestationsDeLaLigne(ctx: Ctx, lignePrixId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    prestationsDeLaLigneDans(tx, lignePrixId)
  );
}

/**
 * La même lecture, **dans une transaction déjà ouverte**.
 *
 * **Ce n'est pas une commodité, c'est une nécessité.** `withEntreprise` ouvre
 * une transaction, donc prend une connexion du pool. L'appeler depuis
 * l'intérieur d'une autre en prend une SECONDE pendant qu'on tient la première :
 * sous quelques requêtes simultanées, le pool se vide et l'application attend
 * une connexion que personne ne rendra. `retenirLecon` a besoin de cette
 * lecture au milieu de sa propre transaction — elle passe donc par ici.
 */
export async function prestationsDeLaLigneDans(tx: DbOrTx, lignePrixId: string) {
  return (
    tx
      .select({
        id: prestations.id,
        libelle: prestations.libelle,
        nature: prestations.nature,
        espece: prestations.espece,
        methode: prestations.methode,
        quantite: prestations.quantite,
        unite: prestations.unite,
        caracteristiques: prestations.caracteristiques,
        corrigeParHumain: prestations.corrigeParHumain,
      })
      .from(lignesPrixPrestations)
      .innerJoin(
        prestations,
        and(
          eq(lignesPrixPrestations.prestationId, prestations.id),
          eq(lignesPrixPrestations.entrepriseId, prestations.entrepriseId)
        )
      )
      .where(eq(lignesPrixPrestations.lignePrixId, lignePrixId))
      .orderBy(_asc(lignesPrixPrestations.ordre))
  );
}

/**
 * Les liens des lignes de ce chantier aux prestations qu'elles vendent, dans
 * l'ordre du devis : de quoi dire ses réponses à la grille sous chaque
 * travail (`reponses-sous-le-travail.ts`, sa planche du 20 novembre 2026).
 */
export async function liensDesLignesDuChantier(ctx: Ctx, chantierId: string): Promise<LienDeLaLigne[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ lignePrixId: lignesPrixPrestations.lignePrixId, prestationId: lignesPrixPrestations.prestationId })
      .from(lignesPrixPrestations)
      .innerJoin(
        lignesPrix,
        and(eq(lignesPrixPrestations.lignePrixId, lignesPrix.id), eq(lignesPrixPrestations.entrepriseId, lignesPrix.entrepriseId))
      )
      .where(eq(lignesPrix.chantierId, chantierId))
      .orderBy(_asc(lignesPrix.ordre), _asc(lignesPrixPrestations.ordre))
  );
}

// ─── Les catégories de TVA (migration 0073) ─────────────────────────────────
//
// **Sa demande du 1er septembre 2026** : *« quand j'appuie sur ajouter une TVA,
// une catégorie s'ajoute, et là je mets toutes mes lignes qui seront en TVA à
// 10 »*. Une catégorie n'est pas une table : c'est l'ensemble des lignes qui
// partagent un taux. Les trois gestes ci-dessous sont donc des écritures sur
// des LIGNES — mais groupées ici, parce qu'ils portent tous sur plusieurs à la
// fois et qu'un écran qui les ferait une par une laisserait une catégorie à
// moitié déplacée si le réseau lâche au milieu.

/**
 * Changer le taux d'une catégorie entière.
 *
 * **Toutes ses lignes suivent, et c'est tout l'intérêt du geste** : c'est
 * précisément ce qu'il ne voulait pas refaire ligne par ligne.
 *
 * `ancien` est le taux tel que l'écran l'affiche ; les lignes qui suivent le
 * devis (taux nul) sont concernées quand `ancien` est le taux du document —
 * d'où le paramètre `tauxDuDevis`, sans lequel changer la première catégorie
 * d'un devis existant n'aurait touché aucune ligne.
 */
export async function changerTauxCategorie(
  ctx: Ctx,
  chantierId: string,
  ancien: string,
  nouveau: string,
  tauxDuDevis: string
) {
  const avant = new Decimal(ancien).toFixed(2);
  // Ramenée au taux du devis, la catégorie le suit : ses lignes n'en gardent aucun.
  const apres = tauxEnBase(nouveau, tauxDuDevis);
  const suitLeDevis = new Decimal(tauxDuDevis).toFixed(2) === avant;

  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    if (await sansTvaSurLeChantier(tx, chantierId)) return;
    const lignes = await tx.select().from(lignesPrix).where(eq(lignesPrix.chantierId, chantierId));
    for (const ligne of lignes) {
      const sien = ligne.tauxTva === null ? (suitLeDevis ? avant : null) : new Decimal(ligne.tauxTva).toFixed(2);
      if (sien !== avant) continue;
      await tx.update(lignesPrix).set({ tauxTva: apres, updatedAt: new Date() }).where(eq(lignesPrix.id, ligne.id));
    }
  });
}

/**
 * Retirer une catégorie — SES LIGNES ÉCRITES NE SONT PAS SUPPRIMÉES.
 *
 * Elles reviennent à la catégorie d'accueil, celle du taux du devis. Supprimer
 * les lignes serait la faute : il retirerait une TVA posée par erreur et
 * perdrait du même geste le travail qu'il venait de chiffrer, sans qu'aucun
 * écran ne le prévienne.
 *
 * **Une ligne où rien n'est écrit part avec sa TVA** (trouvé le 28 décembre
 * 2026 en rejouant la visite guidée) : « Ajouter une TVA » en crée une, vide
 * (`ajouterCategorieTvaAction`), et la ramener au taux du devis laissait une
 * ligne vide de plus sous le devis à chaque essai. Rien d'écrit se lit par la
 * même question que la main d'œuvre qui remplit une ligne vide
 * (`estUneLigneARemplir`, sur `ligneOuverteAEcrire`) : une seule règle dit ce
 * qu'une ligne porte. Rend les lignes parties, que l'écran les
 * quitte à son tour.
 */
export async function retirerCategorieTva(
  ctx: Ctx,
  chantierId: string,
  taux: string,
  tauxDuDevis: string
): Promise<string[]> {
  const vise = new Decimal(taux).toFixed(2);
  // Retirer la catégorie d'accueil n'a pas de sens : c'est celle où tout
  // retombe. L'écran ne propose d'ailleurs pas le geste sur elle.
  if (new Decimal(tauxDuDevis).toFixed(2) === vise) return [];

  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx.select().from(lignesPrix).where(eq(lignesPrix.chantierId, chantierId));
    const parties: string[] = [];
    for (const ligne of lignes) {
      if (ligne.tauxTva === null || new Decimal(ligne.tauxTva).toFixed(2) !== vise) continue;
      // Un forfait n'est jamais vide : sa description effacée, il porte encore
      // ses lignes liées (`estUneLigneARemplir`), qui partiraient avec lui.
      if (estUneLigneARemplir({ ...ligne, forfait: ligne.lignesDuForfait !== null })) {
        await tx.delete(lignesPrix).where(eq(lignesPrix.id, ligne.id));
        parties.push(ligne.id);
        continue;
      }
      await tx.update(lignesPrix).set({ tauxTva: null, updatedAt: new Date() }).where(eq(lignesPrix.id, ligne.id));
    }
    return parties;
  });
}

/**
 * Déplacer UNE ligne d'une catégorie de TVA à l'autre — son appui long.
 *
 * **La ligne rejoint la FIN de son nouveau groupe, et ce n'est pas un détail.**
 * L'ordre des catégories suit celui des lignes : sans ce déplacement de rang,
 * déplacer la PREMIÈRE ligne du devis faisait remonter toute sa nouvelle
 * catégorie au-dessus de l'autre — on croyait avoir bougé le tableau entier
 * alors qu'on n'avait bougé qu'une ligne. Trouvé en JOUANT la planche
 * (`appli/devis-tva-deplacer-ligne.html`), avant d'écrire ce code.
 *
 * **Vers le taux du devis, on écrit `null`** plutôt que la valeur : c'est ce que
 * porte la catégorie d'accueil, et ce que `retirerCategorieTva` y remet. Deux
 * façons d'être « au taux du devis » se seraient mises à diverger le jour où il
 * change ce taux — les lignes marquées « 20.00 » y seraient restées pendant que
 * les nulles suivaient.
 */
export async function deplacerLigneVersCategorie(
  ctx: Ctx,
  ligneId: string,
  taux: string,
  tauxDuDevis: string
) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx.select().from(lignesPrix).where(eq(lignesPrix.id, ligneId)).limit(1);
    if (!ligne) return null;
    if (await sansTvaSurLeChantier(tx, ligne.chantierId)) return ligne;

    const soeurs = await tx
      .select()
      .from(lignesPrix)
      .where(eq(lignesPrix.chantierId, ligne.chantierId));
    const dernier = soeurs.reduce((max, l) => Math.max(max, l.ordre), 0);

    const [row] = await tx
      .update(lignesPrix)
      .set({
        tauxTva: tauxEnBase(taux, tauxDuDevis),
        ordre: dernier + 1,
        updatedAt: new Date(),
      })
      .where(eq(lignesPrix.id, ligneId))
      .returning();
    return row ?? null;
  });
}

/**
 * Reprendre le détail d'un chantier passé sur un chantier neuf, AUX TARIFS
 * D'AUJOURD'HUI.
 *
 * **Sa décision du 8 septembre 2026 :** *« si on clique sur refaire il faut que
 * ça se mette au prix d'aujourd'hui, la 1 »*. La règle qui décide du prix de
 * chaque ligne est pure et vit dans `src/lib/reprise-des-prix.ts` — ici on ne
 * fait que lire, appeler, écrire.
 *
 * **Rien ne se recalcule ici, et surtout pas la quantité** : quarante mètres de
 * haie la dernière fois n'en font pas quarante cette fois-ci, mais c'est un
 * relevé de chantier, et un relevé ne s'invente pas (`CLAUDE.md` §4). Il le
 * corrige sur la vraie page du devis — celle qu'il a exigée le 8 septembre
 * précisément pour pouvoir tout reprendre à la main.
 *
 * **Les prestations liées ne suivent PAS** (`lignes_prix_prestations`) : elles
 * décrivent le découpage d'un travail dicté ce jour-là, et les recopier
 * prêterait au chantier neuf une dictée qui n'a pas eu lieu. Une ligne reprise
 * est une ligne écrite à la main, du point de vue du découpage.
 *
 * Rend le détail de ce qui a été repris — c'est ce que l'écran affiche.
 */
export async function reprendreLesLignesPrix(
  ctx: Ctx,
  depuisChantierId: string,
  versChantierId: string
): Promise<LigneReprise[]> {
  const [anciennes, grille] = await Promise.all([
    listerLignesPrix(ctx, depuisChantierId),
    listerTarifs(ctx),
  ]);

  // **Les anciens prix, le tarif du jour PROPOSÉ** (sa règle du 26 septembre
  // 2026) : rien ne change sans son oui, et la page du devis le lui demande.
  const reprises = reprendreLesLignes(
    anciennes.map((l) => ({
      libelle: l.libelle,
      miseEnForme: l.miseEnForme,
      quantite: l.quantite,
      prixUnitaire: l.prixUnitaire,
      unite: l.unite,
      aChiffrer: l.aChiffrer,
      tauxTva: l.tauxTva,
      ordre: l.ordre,
      mainDoeuvre: l.mainDoeuvre,
      partMainDoeuvre: l.partMainDoeuvre,
      joursMainDoeuvre: l.joursMainDoeuvre,
      reference: l.reference,
    })),
    grille.map((t) => ({ intitule: t.intitule, prix: t.prix, unite: t.unite }))
  );

  // **En série, jamais en parallèle.** `ajouterLignePrix` compte les lignes
  // déjà posées pour se donner un `ordre` : lancées ensemble, elles liraient
  // toutes le même compte et se retrouveraient toutes à la même place — le
  // devis sortirait dans un ordre arbitraire, et ce désordre-là ne se voit
  // qu'à l'écran.
  for (const l of reprises) {
    await ajouterLignePrix(ctx, versChantierId, l.libelle, l.montant, {
      miseEnForme: l.miseEnForme,
      quantite: l.quantite,
      prixUnitaire: l.prixUnitaire,
      unite: l.unite,
      aChiffrer: l.sort === "attend-son-prix",
      tauxTva: l.tauxTva,
      // Une ligne qui attend son prix n'a pas d'ancien prix : zéro n'en est pas un.
      // **L'ancien prix est celui du TRAVAIL** : la main d'œuvre répartie a
      // ses propres bases, pour que « Mettre à jour » ne vise que la taille
      // (sa décision du 6 novembre 2026).
      prixAncien: l.sort === "attend-son-prix" ? null : l.prixTravail,
      prixGrille: l.sort === "grille-proposee" ? l.prixGrille : null,
      mainDoeuvre: l.mainDoeuvre,
      partMainDoeuvre: l.partMainDoeuvre,
      joursMainDoeuvre: l.joursMainDoeuvre,
      partAncienne: l.sort === "attend-son-prix" ? null : l.partMainDoeuvre,
      partGrille: l.sort === "attend-son-prix" ? null : l.partGrille,
      reference: l.reference,
    });
  }

  return reprises;
}

/**
 * RELIRE UN DEVIS EXPIRÉ À SES PRIX DU JOUR — sa demande du 7 octobre 2026.
 *
 * Un client rappelle six mois après : ses lignes portent les prix d'alors.
 * Elles deviennent des lignes « reprises » (`prixAncien`), et le tarif du jour
 * est PROPOSÉ là où sa grille a changé (`prixGrille`), exactement comme pour
 * « Dernier devis » : la page du devis lui pose alors ses deux cadres du
 * 26 septembre, et rien ne change sans son oui.
 *
 * **La même règle que `reprendreLesLignesPrix`** (`reprendreLaLigne`), appliquée
 * aux lignes du chantier lui-même au lieu de celles d'un autre. Le prix
 * unitaire ne bouge pas ici : c'est `appliquerLaReprise` qui l'écrit, à sa
 * réponse.
 */
export async function proposerLaGrilleDuJour(ctx: Ctx, chantierId: string): Promise<void> {
  const [lignes, grille] = await Promise.all([listerLignesPrix(ctx, chantierId), listerTarifs(ctx)]);
  const tarifs = grille.map((t) => ({ intitule: t.intitule, prix: t.prix, unite: t.unite }));
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // **Une question neuve** : une réponse ou une hausse d'une reprise passée
    // s'appliquerait sans qu'il l'ait redonnée.
    await tx
      .update(chantiers)
      .set({ repriseGrille: null, hausseReprise: null, updatedAt: new Date() })
      .where(eq(chantiers.id, chantierId));
    for (const l of lignes) {
      const r = reprendreLaLigne(
        {
          libelle: l.libelle,
          quantite: l.quantite,
          prixUnitaire: l.prixUnitaire,
          unite: l.unite,
          aChiffrer: l.aChiffrer,
          tauxTva: l.tauxTva,
          ordre: l.ordre,
          mainDoeuvre: l.mainDoeuvre,
          partMainDoeuvre: l.partMainDoeuvre,
          joursMainDoeuvre: l.joursMainDoeuvre,
        },
        tarifs
      );
      await tx
        .update(lignesPrix)
        .set({
          // Une ligne qui attend son prix n'a pas d'ancien prix : zéro n'en est pas un.
          prixAncien: r.sort === "attend-son-prix" ? null : r.prixTravail,
          prixGrille: r.sort === "grille-proposee" ? r.prixGrille : null,
          partAncienne: r.sort === "attend-son-prix" ? null : r.partMainDoeuvre,
          partGrille: r.sort === "attend-son-prix" ? null : r.partGrille,
          updatedAt: new Date(),
        })
        .where(eq(lignesPrix.id, l.id));
    }
  });
}

/**
 * La main d'œuvre RÉPARTIE sur des travaux du devis (migration 0155) — la
 * feuille « Main d'œuvre », sa planche du 1er novembre 2026.
 *
 * Chaque travail reçoit sa part dans son prix unitaire, et la garde dans
 * `part_main_doeuvre` pour que « dont main d'œuvre HT » la compte. Le calcul
 * est celui que l'écran a montré (`partsAppliquees`), rejoué ici sur les
 * quantités et les prix LUS EN BASE, jamais sur ceux que l'écran renvoie.
 *
 * **Tout ou rien, dans une seule transaction** : une main d'œuvre posée sur
 * deux travaux sur trois ferait un devis dont le total ne correspond plus à
 * ce qu'il a vu. Un refus se rend en mots, sans rien écrire.
 */
export async function poserLesPartsDeMainDoeuvre(
  ctx: Ctx,
  chantierId: string,
  parts: Readonly<Record<string, string>>,
  /**
   * Le prix du jour par homme de SON équipe, quand c'est elle qui fait cette
   * main d'œuvre : chaque part en retient ses jours d'homme (migration 0173),
   * pour qu'un devis repris la reporte au prix du jour d'alors. `null` pour un
   * partenaire : ses jours ne se mesurent pas au prix du patron.
   */
  prixJourHomme: string | null
): Promise<
  | {
      ok: true;
      /** Chaque travail tel que posé, avec les jours d'homme de sa part : l'écran y reconnaît celle de son équipe. */
      lignes: (TravailRepris & { joursMainDoeuvre: string | null })[];
    }
  | { ok: false; raison: string }
> {
  const ids = Object.keys(parts);
  if (ids.length === 0) return { ok: false, raison: "Aucun travail ne reçoit de main d'œuvre." };
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lues = await tx
      .select()
      .from(lignesPrix)
      .where(and(eq(lignesPrix.chantierId, chantierId), inArray(lignesPrix.id, ids)));
    if (lues.length !== ids.length) {
      return { ok: false, raison: "Un des travaux n'est plus sur le devis. Rechargez l'écran." };
    }
    if (lues.some((l) => l.mainDoeuvre || !(Number(l.montant) > 0))) {
      return { ok: false, raison: "La main d'œuvre se répartit sur des travaux qui ont leur prix. Rechargez l'écran." };
    }
    // **Une main d'œuvre qui s'ajoute s'ADDITIONNE à la part qui y est déjà**
    // (sa demande du 25 décembre 2026) : la part, ses jours, et le prix.
    const repris = partsAppliquees(
      lues.map((l) => ({ id: l.id, quantite: l.quantite, prixUnitaire: l.prixUnitaire, partMainDoeuvre: l.partMainDoeuvre })),
      parts
    );
    if (repris.some((r) => nombreDeLigneLu(r.montant) === null || nombreDeLigneLu(r.prixUnitaire) === null)) {
      return { ok: false, raison: "Cette main d'œuvre ferait un prix démesuré. Vérifiez le calcul." };
    }
    const posees: (TravailRepris & { joursMainDoeuvre: string | null })[] = [];
    for (const r of repris) {
      const lue = lues.find((l) => l.id === r.id);
      const jours = joursDeLaPart(lue?.partMainDoeuvre ?? null, lue?.joursMainDoeuvre ?? null, r.partPosee, prixJourHomme);
      posees.push({ ...r, joursMainDoeuvre: jours });
      await tx
        .update(lignesPrix)
        .set({
          prixUnitaire: r.prixUnitaire,
          montant: r.montant,
          partMainDoeuvre: r.partMainDoeuvre,
          joursMainDoeuvre: jours,
          // **Une main d'œuvre posée aujourd'hui sort la ligne de la reprise**,
          // comme un prix tapé : un « Mettre à jour » suivant repartirait de
          // l'ancien prix et lui retirerait ce qu'il vient d'ajouter.
          prixAncien: null,
          prixGrille: null,
          partAncienne: null,
          partGrille: null,
          updatedAt: new Date(),
        })
        .where(eq(lignesPrix.id, r.id));
    }
    return { ok: true, lignes: posees };
  });
}

/**
 * **Toute sa main d'œuvre sur UNE ligne** (sa demande du 25 décembre 2026) :
 * ce que la feuille « Main d'œuvre » ajoute s'ADDITIONNE à la ligne de main
 * d'œuvre que l'écran désigne (`saLigne`), relue ICI dans la même écriture,
 * par la règle que la feuille a montrée (`mainDoeuvreAdditionnee`). Sans
 * elle, la ligne s'ajoute. Son libellé reste le sien : il a pu la renommer.
 *
 * L'écran a pu vieillir : une ligne qui n'est plus, en base, une main
 * d'œuvre de ce chantier se refuse en mots, et rien ne s'écrit.
 */
export async function ajouterALaLigneDeMainDoeuvre(
  ctx: Ctx,
  chantierId: string,
  morceaux: readonly LigneDeMainOeuvre[],
  tauxTva: string | null,
  saLigne: string | null,
  /** La ligne vide de cette TVA, que l'écran désigne pour qu'elle soit remplie plutôt qu'une de plus (`laLigneVide`). */
  aRemplir: string | null = null
): Promise<
  | { ok: true; ligne: typeof lignesPrix.$inferSelect; changee: boolean }
  | { ok: false; raison: string }
> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [sienne] =
      saLigne === null
        ? [undefined]
        : await tx
            .select()
            .from(lignesPrix)
            .where(and(eq(lignesPrix.chantierId, chantierId), eq(lignesPrix.id, saLigne)))
            .limit(1);
    if (saLigne !== null && !sienne?.mainDoeuvre) {
      return { ok: false, raison: "Votre ligne Main d’œuvre n’est plus sur le devis. Rechargez l’écran." };
    }
    const dejaLa: LigneDeMainOeuvre[] = sienne ? [morceauDeSaLigne(sienne)] : [];
    const somme = mainDoeuvreAdditionnee([...dejaLa, ...morceaux]);
    if (!somme.ok) return somme;
    const ligne = somme.ligne;
    const aChiffrer = ligne.prixUnitaire === null;
    const prixUnitaire = ligne.prixUnitaire ?? "0.00";
    if (sienne) {
      const changee = await reecrireLigne(
        tx,
        sienne.id,
        { quantite: ligne.quantite, prixUnitaire, unite: ligne.unite, aChiffrer },
        { hommesMainDoeuvre: ligne.hommes ?? null }
      );
      return { ok: true, ligne: changee, changee: true };
    }
    // **La ligne vide se remplit à sa place**, juste sous la bande de sa TVA
    // (`laLigneVide`, sa capture du 30 décembre 2026). Relue ici : l'écran a
    // pu vieillir, et une ligne où quelque chose s'est écrit entre-temps ne
    // se réécrit pas ; la main d'œuvre se pose alors après, comme avant.
    const [vide] =
      aRemplir === null
        ? [undefined]
        : await tx
            .select()
            .from(lignesPrix)
            .where(and(eq(lignesPrix.chantierId, chantierId), eq(lignesPrix.id, aRemplir)))
            .limit(1);
    const remplie = vide && estUneLigneARemplir({ ...vide, forfait: vide.lignesDuForfait !== null }) ? vide.id : undefined;
    const creee = await insererLigne(
      tx,
      ctx,
      chantierId,
      ligne.libelle,
      aChiffrer ? "0.00" : montantDeLaLigne(ligne.quantite, prixUnitaire),
      {
        quantite: ligne.quantite,
        prixUnitaire,
        unite: ligne.unite,
        aChiffrer,
        tauxTva,
        mainDoeuvre: true,
        hommesMainDoeuvre: ligne.hommes ?? null,
      },
      remplie
    );
    return { ok: true, ligne: creee, changee: remplie !== undefined };
  });
}

/**
 * Les jours d'homme d'une part, après qu'une main d'œuvre s'y ajoute : ceux
 * d'avant plus ceux de ce qui vient d'être posé, au prix du jour par homme.
 *
 * **Inconnus dès qu'une partie l'est** : une part d'avant sans jours, ou une
 * main d'œuvre de partenaire, et le total ne se reporte plus au nouveau prix
 * du jour. Garder ses euros vaut mieux qu'une moitié de calcul qui en invente.
 */
function joursDeLaPart(
  partAvant: string | null,
  joursAvant: string | null,
  posee: string,
  prixJourHomme: string | null
): string | null {
  if (prixJourHomme === null) return null;
  const prix = new Decimal(prixJourHomme);
  if (!prix.greaterThan(0)) return null;
  const dejaLa = new Decimal(partAvant ?? "0").greaterThan(0);
  if (dejaLa && joursAvant === null) return null;
  return new Decimal(joursAvant ?? "0").plus(new Decimal(posee).div(prix)).toDecimalPlaces(6).toFixed(6);
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LIER DES LIGNES EN UN FORFAIT, ET LES DÉLIER — sa planche du 9 décembre 2026
 * (`appli/soignee/devis-lier-en-forfait.html`).
 *
 * **Les lignes sont relues ICI, jamais reçues du navigateur** : l'écran ne dit
 * que leurs identifiants, et la règle (`forfaitDesLignes`) se rejoue sur la
 * base. Un onglet resté ouvert ne lie donc pas des prix périmés.
 *
 * **Un seul geste, ou rien** : le forfait, ses lignes gardées, ses prestations
 * dictées, le retrait des lignes liées et le nouvel ordre s'écrivent dans la
 * même transaction. Une moitié écrite laisserait le travail compté deux fois.
 *
 * **Les prestations dictées suivent le forfait**, puis reviennent à leur ligne
 * au « Délier » (`lignes_prix_prestations` est unique par prestation) : retirer
 * une ligne les emporterait sinon en cascade, et les réponses sous le travail
 * disparaîtraient avec elles.
 *
 * Un refus se rend en valeur de retour : le message d'une exception levée par
 * une action serveur ne lui parvient jamais (`AGENTS.md`).
 */
export type LignesApresLeForfait =
  /** `ecrites` : les lignes que le geste a posées (le forfait, ou les lignes rendues). */
  | { ok: true; lignes: (typeof lignesPrix.$inferSelect)[]; ecrites: string[] }
  | { ok: false; raison: string };

const DEVIS_PARTI = "Ce devis est parti : ses lignes ne se retouchent plus.";

export async function lierEnForfait(
  ctx: Ctx,
  chantierId: string,
  ids: readonly string[],
  tauxDuDevis: string
): Promise<LignesApresLeForfait> {
  const voulues = [...new Set(ids)];
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const piece = await laPieceDesLignes(tx, chantierId);
    if (piece.envoye) return { ok: false, raison: DEVIS_PARTI };
    const toutes = await tx
      .select()
      .from(lignesPrix)
      .where(eq(lignesPrix.chantierId, chantierId))
      .orderBy(...ORDRE_DES_LIGNES_PRIX);
    const choisies = toutes.filter((l) => voulues.includes(l.id));
    if (choisies.length !== voulues.length) {
      return { ok: false, raison: "Une de ces lignes n'est plus sur le devis : rechargez la page." };
    }
    const regle = forfaitDesLignes(choisies, tauxDuDevis, piece.sans);
    if (!regle.ok) return regle;

    // **Les prestations suivent l'ordre des LIGNES, puis le leur.** Trier sur
    // le seul rang du lien mêlait deux lignes dont chacune commence à 0 : la
    // base rendait l'une ou l'autre en premier, au hasard (vu le 9 décembre
    // 2026, `test-lier-en-forfait-db`).
    const rangDeLigne = new Map(choisies.map((l, i) => [l.id, i]));
    const liens = (
      await tx
        .select({
          lignePrixId: lignesPrixPrestations.lignePrixId,
          prestationId: lignesPrixPrestations.prestationId,
          ordre: lignesPrixPrestations.ordre,
        })
        .from(lignesPrixPrestations)
        .where(inArray(lignesPrixPrestations.lignePrixId, voulues))
    ).sort((a, b) => rangDeLigne.get(a.lignePrixId)! - rangDeLigne.get(b.lignePrixId)! || a.ordre - b.ordre);
    const gardees: LigneDuForfait[] = choisies.map((l) => ({
      libelle: l.libelle,
      miseEnForme: l.miseEnForme ?? null,
      quantite: l.quantite,
      prixUnitaire: l.prixUnitaire,
      unite: l.unite,
      aChiffrer: l.aChiffrer,
      tauxTva: l.tauxTva,
      prixAncien: l.prixAncien,
      prixGrille: l.prixGrille,
      mainDoeuvre: l.mainDoeuvre,
      partMainDoeuvre: l.partMainDoeuvre,
      joursMainDoeuvre: l.joursMainDoeuvre,
      partAncienne: l.partAncienne,
      partGrille: l.partGrille,
      hommesMainDoeuvre: l.hommesMainDoeuvre,
      achatRetenu: l.achatRetenu,
      reference: l.reference,
      lignesDuForfait: lireLesLignesDuForfait(l.lignesDuForfait),
      prestations: liens.filter((x) => x.lignePrixId === l.id).map((x) => x.prestationId),
    }));

    const f = regle.forfait;
    const forfait = await insererLigne(tx, ctx, chantierId, f.libelle, f.prixUnitaire, {
      quantite: f.quantite,
      prixUnitaire: f.prixUnitaire,
      unite: f.unite,
      tauxTva: f.tauxTva,
      partMainDoeuvre: f.partMainDoeuvre,
      miseEnForme: f.miseEnForme,
      lignesDuForfait: gardees,
    });
    for (const [rang, lien] of liens.entries()) {
      await tx
        .update(lignesPrixPrestations)
        .set({ lignePrixId: forfait.id, ordre: rang })
        .where(and(eq(lignesPrixPrestations.lignePrixId, lien.lignePrixId), eq(lignesPrixPrestations.prestationId, lien.prestationId)));
    }
    await tx.delete(lignesPrix).where(and(eq(lignesPrix.chantierId, chantierId), inArray(lignesPrix.id, voulues)));
    await renumeroter(tx, chantierId, ordreApresLeForfait(toutes.map((l) => l.id), voulues, forfait.id));
    return { ok: true, lignes: await lignesDansLOrdre(tx, chantierId), ecrites: [forfait.id] };
  });
}

export async function delierLeForfait(ctx: Ctx, chantierId: string, forfaitId: string): Promise<LignesApresLeForfait> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const piece = await laPieceDesLignes(tx, chantierId);
    if (piece.envoye) return { ok: false, raison: DEVIS_PARTI };
    const toutes = await tx
      .select()
      .from(lignesPrix)
      .where(eq(lignesPrix.chantierId, chantierId))
      .orderBy(...ORDRE_DES_LIGNES_PRIX);
    const forfait = toutes.find((l) => l.id === forfaitId);
    if (!forfait) return { ok: false, raison: "Ce forfait n'est plus sur le devis : rechargez la page." };
    const gardees = lireLesLignesDuForfait(forfait.lignesDuForfait);
    if (!gardees) return { ok: false, raison: "Les lignes de ce forfait ne sont plus lisibles : il ne se délie pas." };

    const rendues: string[] = [];
    for (const g of gardees) {
      const l = await insererLigne(tx, ctx, chantierId, g.libelle, montantDeLaLigne(g.quantite, g.prixUnitaire), {
        quantite: g.quantite,
        prixUnitaire: g.prixUnitaire,
        unite: g.unite,
        aChiffrer: g.aChiffrer,
        tauxTva: g.tauxTva,
        prixAncien: g.prixAncien,
        prixGrille: g.prixGrille,
        mainDoeuvre: g.mainDoeuvre,
        partMainDoeuvre: g.partMainDoeuvre,
        joursMainDoeuvre: g.joursMainDoeuvre,
        partAncienne: g.partAncienne,
        partGrille: g.partGrille,
        hommesMainDoeuvre: g.hommesMainDoeuvre,
        achatRetenu: g.achatRetenu,
        reference: g.reference,
        miseEnForme: g.miseEnForme ?? undefined,
        lignesDuForfait: g.lignesDuForfait,
      });
      rendues.push(l.id);
      // Seules les prestations encore sur le forfait reviennent : une
      // prestation effacée depuis n'est plus là, et rien ne la recrée.
      for (const [rang, prestationId] of g.prestations.entries()) {
        await tx
          .update(lignesPrixPrestations)
          .set({ lignePrixId: l.id, ordre: rang })
          .where(and(eq(lignesPrixPrestations.lignePrixId, forfaitId), eq(lignesPrixPrestations.prestationId, prestationId)));
      }
    }
    await tx.delete(lignesPrix).where(and(eq(lignesPrix.id, forfaitId), eq(lignesPrix.chantierId, chantierId)));
    await renumeroter(tx, chantierId, ordreApresDelier(toutes.map((l) => l.id), forfaitId, rendues));
    return { ok: true, lignes: await lignesDansLOrdre(tx, chantierId), ecrites: rendues };
  });
}

/** Chaque ligne reçoit son rang : deux lignes au même rang ne tiendraient qu'à leur date de naissance. */
async function renumeroter(tx: DbOrTx, chantierId: string, idsEnOrdre: readonly string[]) {
  for (const [rang, id] of idsEnOrdre.entries()) {
    await tx
      .update(lignesPrix)
      .set({ ordre: rang, updatedAt: new Date() })
      .where(and(eq(lignesPrix.id, id), eq(lignesPrix.chantierId, chantierId)));
  }
}

async function lignesDansLOrdre(tx: DbOrTx, chantierId: string) {
  return tx.select().from(lignesPrix).where(eq(lignesPrix.chantierId, chantierId)).orderBy(...ORDRE_DES_LIGNES_PRIX);
}
