import Decimal from "decimal.js";

/**
 * Le prix accordé au client — la règle, en un seul endroit.
 *
 * Le patron, le 16 août 2026 : *« si jamais un client me demande une réduction,
 * [pouvoir] lui demander "fais cinq pour cent sur le montant du devis" et il
 * ajoute une petite ligne réduction ou prix accordé au client — cinq pour cent,
 * ou dix, ou quinze. C'est moi qui choisis le nombre de pourcentage. »*
 *
 * Puis, sur `docs/maquettes/61-la-reduction-au-client.html` : **« Sous le total
 * et prix accordé au client »** — l'arrangement B, et son libellé.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * CE QUE B COÛTE, ET POURQUOI CE FICHIER EXISTE.
 *
 * Il lui a été dit avant qu'il choisisse : B n'est pas une ligne du tableau,
 * donc la réduction ne voyage pas toute seule. Il faut la porter dans le devis,
 * dans la facture, dans le PDF des deux, à l'écran, et dans tout ce qui recopie
 * un total. **Chaque endroit oublié est un montant faux.** Il a choisi en
 * connaissance de cause.
 *
 * La parade est ce fichier : **un seul calcul, que tout le monde appelle.**
 * Le jour où quelqu'un recalcule un total à la main quelque part, il se
 * trompera — pas parce qu'il est distrait, mais parce que l'ordre des
 * opérations est piégeux.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * L'ORDRE DES OPÉRATIONS N'EST PAS NÉGOCIABLE.
 *
 * La réduction s'applique sur le **HT**, et la TVA se calcule **après**.
 * L'appliquer sur le TTC rendrait une TVA fausse sur un document qui finit dans
 * une déclaration : ce n'est pas une préférence de présentation, c'est la seule
 * façon juste, et elle lui a été annoncée comme non soumise à son choix.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * `Decimal` PARTOUT, ET JAMAIS `number`. C'est de l'argent : 870 × 0,15 vaut
 * 130.49999999999997 en virgule flottante, et un devis à 739,50 € deviendrait
 * un devis à 739,51 €. Le reste du dépôt suit déjà cette règle
 * (`factures.ts`, `devis.ts`) ; ce fichier ne fait pas exception.
 */

/** Les bornes du pourcentage. **Elles servent à l'écran ET au serveur** : une seule règle. */
export const BORNES_REDUCTION = { min: 0, max: 100 } as const;

/**
 * Une catégorie de TVA du document : son taux, ce qu'elle porte, ce qu'elle doit.
 *
 * **Sa demande du 1er septembre 2026** : *« lorsque j'ai plusieurs choses à
 * rajouter ou une seule en TVA à 10, j'appuie sur ajouter une TVA, une
 * catégorie s'ajoute, et là je mets toutes mes lignes qui seront en TVA à 10 »*
 * — la main d'œuvre à 20 %, les plantes à 10 %, sur le même devis.
 *
 * **Le taux ne se pose pas ligne par ligne, et c'est LUI qui l'a tranché.** Une
 * première proposition mettait une colonne TVA sur chaque ligne ; il a répondu
 * qu'il voulait une catégorie. Il a raison : sur un téléphone, poser le même
 * taux sur huit lignes fait huit gestes et huit occasions de se tromper d'un
 * chiffre — et un taux faux ne se voit pas sur le devis, il se voit à la
 * déclaration de TVA.
 */
export type CategorieTva = {
  /** « 20.00 », « 10.00 » — deux décimales, comme la colonne en base. */
  taux: string;
  /** Ce que portent ses lignes, avant le prix accordé. */
  brutHt: string;
  /** Sa part du prix accordé, au prorata. `null` quand il n'y en a pas. */
  reductionMontant: string | null;
  /** Ce sur quoi SA TVA se calcule — brut moins sa part de réduction. */
  baseHt: string;
  /** Ce qu'elle doit. */
  tva: string;
};

export type TotauxDevis = {
  /** Ce que valent les lignes, avant tout geste commercial. */
  brutHt: string;
  /** `null` : aucun prix accordé — le document n'écrit alors rien du tout. */
  reductionPourcent: string | null;
  /** Ce qui est retiré, en euros. `null` quand il n'y a pas de réduction. */
  reductionMontant: string | null;
  /** Ce sur quoi la TVA se calcule, et ce que la comptabilité doit voir. */
  totalHt: string;
  totalTva: string;
  totalTtc: string;
  /**
   * La ventilation par taux, dans l'ordre où ses catégories apparaissent.
   *
   * **Toujours renseignée, même à un seul taux** — une case à un élément. Un
   * appelant qui n'en veut pas lit `totalTva` comme avant ; celui qui imprime
   * le document déroule cette liste. Deux chemins selon le nombre de taux
   * auraient fait deux calculs, donc deux résultats (`CLAUDE.md` §3).
   */
  parTaux: CategorieTva[];
};

/**
 * Le plus haut taux de TVA qui ait un sens : 100 %. Le document le borne là
 * (`tauxTvaValide`), le ticket le refuse au-delà (`lireLeChampDuTicket`) ;
 * la borne, elle, ne s'écrit qu'ici.
 */
export const TAUX_TVA_MAXIMAL = 100;

/**
 * Un taux de TVA tel qu'il a pu être saisi au doigt, ramené à une valeur sûre.
 *
 * **Cette règle existait déjà, écrite en dur dans le dépôt du devis** — un
 * `Math.min(100, Math.max(0, Number(…)))` que l'écran ne partageait pas. Elle
 * vit ici depuis que les catégories l'appellent aussi : trois validations du
 * même chiffre auraient fini par accepter trois choses différentes
 * (`CLAUDE.md` §3), et c'est un taux de TVA — il finit dans une déclaration.
 *
 * **On borne au lieu de refuser**, comme le prix accordé au client : « 200 »
 * vient d'un doigt qui a glissé, et un écran qui refuse sans rien dire fait
 * recommencer. `null` quand il n'y a rien à lire — l'appelant décide alors.
 */
export function tauxTvaValide(valeur: unknown): string | null {
  if (valeur === null || valeur === undefined || String(valeur).trim() === "") return null;
  const brut = String(valeur).replace(",", ".").trim();
  if (!/^\d+(\.\d+)?$/.test(brut)) return null;
  const n = new Decimal(brut);
  if (n.greaterThan(TAUX_TVA_MAXIMAL)) return new Decimal(TAUX_TVA_MAXIMAL).toFixed(2);
  return n.toDecimalPlaces(2).toFixed(2);
}

/**
 * Le TTC d'un hors taxes à un taux en pour cent, au centime : HT × (100 + taux) / 100.
 *
 * **Écrit une fois** (28 décembre 2026, la TVA d'un prix d'achat) : l'avoir
 * (`ttcDeLaLigne`), le passage d'un contrat (`ttcDuPassage`), la ligne du
 * papier (`lignes-du-papier.ts`) et le prix unitaire envoyé à l'Urssaf
 * (`urssaf/branchement.ts`) le calculaient chacun de leur côté, et un
 * cinquième allait naître pour le prix d'achat.
 */
export function ttcAuTaux(ht: Decimal.Value, taux: Decimal.Value): Decimal {
  return new Decimal(ht).times(new Decimal(taux).plus(100)).dividedBy(100).toDecimalPlaces(2);
}

/**
 * Le hors taxes d'un TTC à un taux en pour cent, au centime : TTC × 100 /
 * (100 + taux). **Le chemin inverse ne revient pas toujours** : à 10 %, un TTC
 * sur onze n'a aucun hors taxes au centime qui le redonne (10,50 € donne
 * 9,55 €, qui redonne 10,51 €). Qui part d'un TTC le garde donc, et la TVA est
 * la différence : l'avoir (`ventilerTtc`) et le prix d'une étiquette
 * (`prixDonneTtc`, migration 0281). Un ticket de caisse se ventile dans l'autre
 * sens, sa TVA d'abord, comme la caisse l'imprime (`tvaDepuisTtc`).
 */
export function htAuTaux(ttc: Decimal.Value, taux: Decimal.Value): Decimal {
  return new Decimal(ttc).times(100).dividedBy(new Decimal(taux).plus(100)).toDecimalPlaces(2);
}

/**
 * Une ligne telle que les totaux la lisent. `supplement` : un travail ajouté
 * sur la facture, hors du devis, que la remise du devis ne touche pas.
 */
export type LigneRemisable = { montant: string; tauxTva?: string | null; supplement?: boolean | null };

/** Une ligne du devis reçoit la remise accordée ; un travail ajouté, non. */
export function recoitLaRemise(ligne: { supplement?: boolean | null }): boolean {
  return !ligne.supplement;
}

/** Le taux d'une ligne, ou celui du document quand elle n'en porte pas. */
export function tauxDeLaLigne(
  ligne: { tauxTva?: string | null },
  tauxDuDocument: string
): string {
  const brut = ligne.tauxTva;
  if (brut === null || brut === undefined || String(brut).trim() === "") {
    return new Decimal(tauxDuDocument).toFixed(2);
  }
  return new Decimal(String(brut).replace(",", ".")).toFixed(2);
}

/**
 * Le taux qu'une ligne GARDE en base quand elle passe dans une catégorie.
 *
 * **Au taux du document, elle n'en garde aucun (`null`) : elle le suit.** C'est
 * ce que portent les lignes de la catégorie d'accueil, et ce que le retrait
 * d'une catégorie y remet. Écrire « 20.00 » à la place confond deux lignes à
 * l'écran, puis les sépare au premier changement du taux du devis : une TVA
 * à 20 % réapparaît sous ses yeux (16 décembre 2026, le changement de taux
 * d'une catégorie l'avait recopiée sans ce cas, `test-tva-multiple-db.ts`).
 *
 * Déplacer, glisser et changer le taux d'une catégorie lisent cette règle-ci,
 * et aucune autre : trois copies existaient, la quatrième l'avait oubliée.
 */
export function tauxEnBase(taux: string, tauxDuDocument: string): string | null {
  const vise = new Decimal(taux).toFixed(2);
  return vise === new Decimal(tauxDuDocument).toFixed(2) ? null : vise;
}

/**
 * Un pourcentage tel qu'il a pu être dicté ou saisi, ramené à une valeur sûre.
 *
 * **Hors bornes, on borne au lieu de refuser** — même choix que les conditions
 * de document (`conditions-documents.ts`) : une saisie à 150 % vient d'un doigt
 * qui a glissé, et un écran qui refuse sans rien dire fait recommencer.
 *
 * **Zéro vaut « aucune réduction »**, pas « une réduction de zéro » : une ligne
 * « Remise de 0 % — 0,00 € » sur un devis n'apprend rien à
 * personne et fait douter du reste.
 */
export function pourcentValide(valeur: unknown): string | null {
  if (valeur === null || valeur === undefined || valeur === "") return null;
  const brut = typeof valeur === "number" ? String(valeur) : String(valeur).replace(",", ".").trim();
  if (!/^-?\d+(\.\d+)?$/.test(brut)) return null;
  const n = new Decimal(brut);
  if (n.lessThanOrEqualTo(BORNES_REDUCTION.min)) return null;
  if (n.greaterThan(BORNES_REDUCTION.max)) return String(BORNES_REDUCTION.max);
  // Deux décimales : la colonne en base est `numeric(5,2)`, et laisser passer
  // « 7,333 » ferait diverger l'écran de ce qui est enregistré.
  return n.toDecimalPlaces(2).toString();
}

/**
 * Les totaux d'un devis ou d'une facture, réduction comprise.
 *
 * **`totalHt` est le montant APRÈS réduction**, et c'est le choix qui fait tenir
 * le reste. Tout ce qui existe déjà — le relevé de TVA, l'export comptable, le
 * suivi des paiements — lit `totalHt` en croyant lire ce qui est dû. Y laisser
 * le prix plein aurait fait déclarer une TVA sur de l'argent que le client ne
 * paie pas, et il aurait fallu corriger chacun de ces endroits sans en oublier.
 * Le prix plein reste lisible dans `brutHt`, pour le document.
 */
export function totauxAvecReduction(
  lignes: readonly LigneRemisable[],
  tauxTva: string,
  reductionPourcent?: string | number | null,
): TotauxDevis {
  const brut = lignes.reduce((acc, l) => acc.plus(new Decimal(l.montant)), new Decimal(0));
  const pourcent = pourcentValide(reductionPourcent);

  // **La remise se compte sur ce qui l'a reçue** : les lignes du devis. Les
  // travaux ajoutés sur la facture n'ont jamais été remisés (sa « A » du
  // 7 octobre 2026) ; les y inclure lui faisait offrir 10 % de ce qu'il
  // n'avait pas promis.
  const remisable = lignes
    .filter(recoitLaRemise)
    .reduce((acc, l) => acc.plus(new Decimal(l.montant)), new Decimal(0));

  // **Arrondi ici, une fois pour toutes.** Un montant retiré qu'on garderait à
  // pleine précision donnerait un net dont les deux décimales ne correspondent
  // plus à la soustraction écrite sur le papier — et le client refait le calcul.
  const montant = pourcent === null
    ? null
    : remisable.times(new Decimal(pourcent)).dividedBy(100).toDecimalPlaces(2);

  const net = montant === null ? brut : brut.minus(montant);

  // ─── Le brut de chaque catégorie, dans l'ordre où ses lignes arrivent ─────
  //
  // **L'ordre est celui du tableau, pas celui des taux.** Sa première catégorie
  // est celle où il a commencé à écrire ; classer par taux décroissant lui
  // ferait relire un document réordonné à chaque ajout de ligne.
  const ordre: string[] = [];
  const brutParTaux = new Map<string, Decimal>();
  const remisableParTaux = new Map<string, Decimal>();
  for (const ligne of lignes) {
    const taux = tauxDeLaLigne(ligne, tauxTva);
    const dejaVu = brutParTaux.get(taux);
    if (dejaVu === undefined) ordre.push(taux);
    brutParTaux.set(taux, (dejaVu ?? new Decimal(0)).plus(new Decimal(ligne.montant)));
    if (recoitLaRemise(ligne)) {
      remisableParTaux.set(taux, (remisableParTaux.get(taux) ?? new Decimal(0)).plus(new Decimal(ligne.montant)));
    }
  }
  // Un devis vide garde sa catégorie : l'écran doit pouvoir montrer « TVA 20 % »
  // avant qu'une seule ligne soit écrite, sinon le bloc des totaux clignote.
  if (ordre.length === 0) {
    const taux = new Decimal(tauxTva).toFixed(2);
    ordre.push(taux);
    brutParTaux.set(taux, new Decimal(0));
  }

  // ─── Le prix accordé se répartit AU PRORATA, et le centime résiduel se pose ─
  //
  // **C'est le piège de tout ce lot, et il ne se voit pas à l'œil.** Une remise
  // retirée du seul total laisserait chaque catégorie calculer sa TVA sur son
  // brut : le client paierait alors une TVA sur de l'argent qu'il ne verse pas,
  // et l'écart part dans une déclaration. La remise appartient donc à chaque
  // catégorie, en proportion de ce qu'elle porte.
  //
  // **Le résidu va à la plus grosse base, jamais à la dernière rencontrée.**
  // Trois catégories et une remise de 100,00 € peuvent rendre 33,33 + 33,33 +
  // 33,33 = 99,99 : il manque un centime, et le total ne retomberait pas sur la
  // soustraction imprimée juste au-dessus. On le pose là où il pèse le moins.
  const partReduction = new Map<string, Decimal>();
  if (montant !== null && remisable.greaterThan(0)) {
    // Seules les catégories qui portent des lignes remisées prennent une part.
    const remisees = ordre.filter((taux) => remisableParTaux.get(taux)?.greaterThan(0));
    let reste = montant;
    let plusGrosse = remisees[0]!;
    for (const taux of remisees) {
      if (remisableParTaux.get(taux)!.greaterThan(remisableParTaux.get(plusGrosse)!)) plusGrosse = taux;
    }
    for (const taux of remisees) {
      if (taux === plusGrosse) continue;
      const part = montant.times(remisableParTaux.get(taux)!).dividedBy(remisable).toDecimalPlaces(2);
      partReduction.set(taux, part);
      reste = reste.minus(part);
    }
    partReduction.set(plusGrosse, reste);
  }

  // ─── Chaque catégorie arrondit SA TVA, et le total en est la somme ─────────
  //
  // Arrondir chaque taux puis sommer, plutôt que l'inverse : ce sont ces
  // lignes-là que le client lit et additionne. Un total qui ne vaudrait pas la
  // somme de ce qui est imprimé au-dessus fait douter de toute la feuille.
  const parTaux: CategorieTva[] = ordre.map((taux) => {
    const brutCat = brutParTaux.get(taux)!;
    const partCat = partReduction.get(taux) ?? null;
    const baseCat = partCat === null ? brutCat : brutCat.minus(partCat);
    return {
      taux,
      brutHt: brutCat.toFixed(2),
      reductionMontant: partCat === null ? null : partCat.toFixed(2),
      baseHt: baseCat.toFixed(2),
      tva: baseCat.times(new Decimal(taux)).dividedBy(100).toDecimalPlaces(2).toFixed(2),
    };
  });

  const tva = parTaux.reduce((acc, c) => acc.plus(new Decimal(c.tva)), new Decimal(0));

  return {
    brutHt: brut.toFixed(2),
    reductionPourcent: pourcent,
    reductionMontant: montant === null ? null : montant.toFixed(2),
    totalHt: net.toFixed(2),
    totalTva: tva.toFixed(2),
    totalTtc: net.plus(tva).toFixed(2),
    parTaux,
  };
}

/**
 * Les taux ouverts sur un document, dans l'ordre d'apparition de ses lignes.
 *
 * L'écran s'en sert pour dessiner ses catégories — y compris celle qui ne
 * porte encore aucune ligne, juste après « Ajouter une TVA ».
 */
export function tauxOuverts(
  lignes: readonly { tauxTva?: string | null }[],
  tauxDuDocument: string
): string[] {
  const vus: string[] = [];
  for (const ligne of lignes) {
    const taux = tauxDeLaLigne(ligne, tauxDuDocument);
    if (!vus.includes(taux)) vus.push(taux);
  }
  if (vus.length === 0) vus.push(new Decimal(tauxDuDocument).toFixed(2));
  return vus;
}

/**
 * LE TAUX QUE PROPOSE « AJOUTER UNE TVA ».
 *
 * **10 % d'abord, et ce n'est pas un chiffre au hasard** : c'est l'exemple que
 * le patron a donné deux fois le 1er septembre 2026, et le taux des végétaux
 * qu'il achète. Viennent ensuite les autres taux français usuels. Un taux déjà
 * ouvert n'est jamais reproposé — sans quoi le geste rouvrirait la catégorie
 * qui existe, et rien ne se passerait à l'écran.
 *
 * **Elle vit ici parce qu'elle était écrite dans le devis, et NULLE PART sur la
 * facture** : là-bas « Ajouter une TVA » posait 10 % en dur sur toutes les
 * lignes. Deux rédactions d'un même geste, dont une appauvrie — c'est ce que
 * `CLAUDE.md` §3 refuse, et c'est ce qui a coûté au patron de ne pas pouvoir
 * poser deux TVA sur une facture (11 septembre 2026).
 */
export function tauxTvaPropose(dejaOuverts: readonly string[]): string {
  return TAUX_USUELS.find((t) => !dejaOuverts.includes(t)) ?? TAUX_USUELS[0];
}

/**
 * Les taux français usuels, dans l'ordre où « Ajouter une TVA » les propose :
 * 10 % d'abord (`tauxTvaPropose`). Le prix d'achat en tire ses pastilles
 * (`TAUX_D_ACHAT`) : une seule liste des taux qu'il emploie.
 */
export const TAUX_USUELS: readonly string[] = ["10.00", "5.50", "20.00", "0.00"];

/** « 20 » plutôt que « 20.00 » — personne n'écrit deux décimales sur un taux rond. */
export function tauxLisible(taux: string): string {
  return new Decimal(taux).toDecimalPlaces(2).toString().replace(".", ",");
}

/**
 * Les lignes rangées sous leur catégorie — l'ordre du tableau, à l'écran comme
 * sur le papier.
 *
 * **Pourquoi regrouper plutôt que laisser l'ordre de saisie.** Sa demande est
 * une CATÉGORIE : « une catégorie s'ajoute et là je mets toutes mes lignes qui
 * seront en TVA à 10 ». Des lignes à 10 % éparpillées entre des lignes à 20 %
 * sous un même titre de catégorie ne seraient plus une catégorie du tout — et
 * le client, lui, ne pourrait pas vérifier le sous-total qu'il lit en face.
 *
 * **Une seule fonction pour les deux surfaces.** L'écran groupe et le PDF
 * groupe ; deux tris écrits séparément auraient fini par ranger différemment,
 * et il aurait relu un document qui ne ressemble plus à son écran.
 */
/**
 * LES BLOCS D'UN DOCUMENT : ce qui a été accepté, puis ce qui s'est ajouté.
 *
 * **Sa décision du 9 septembre 2026 : une seule facture, en deux blocs.** Le
 * client voit ce qu'il avait accepté, puis les travaux supplémentaires — et
 * c'est précisément ce qui évite la discussion au moment de payer. Une facture
 * qui les mêlerait montrerait un total plus haut que le devis signé, sans rien
 * pour l'expliquer.
 *
 * **Le bloc du devis passe toujours en premier**, quel que soit l'ordre des
 * lignes en base : c'est l'ordre dans lequel on raconte un chantier — ce qui
 * était prévu, puis ce qui s'est ajouté.
 *
 * `supplement` absent vaut `false` : les lignes d'un DEVIS n'ont pas cette
 * colonne, et ce document-là n'a qu'un seul bloc par construction.
 */
/**
 * Le titre du second bloc — **écrit ICI, et nulle part ailleurs**.
 *
 * Il vivait en dur dans le PDF. L'écran de la facture en aurait posé un second,
 * et deux libellés pour un même bloc finissent par diverger : le client aurait
 * lu un mot sur son papier et le patron un autre sur son téléphone, sur la
 * seule ligne qui explique pourquoi la facture dépasse le devis signé.
 */
export const TITRE_TRAVAUX_SUPPLEMENTAIRES = "TRAVAUX SUPPLÉMENTAIRES";

export function lignesParBloc<T extends { tauxTva?: string | null; supplement?: boolean | null }>(
  lignes: readonly T[],
  tauxDuDocument: string
): { supplement: boolean; taux: string; lignes: T[] }[] {
  const blocs: { supplement: boolean; taux: string; lignes: T[] }[] = [];
  for (const supplement of [false, true]) {
    const dedans = lignes.filter((l) => Boolean(l.supplement) === supplement);
    // On ne fabrique pas un bloc vide : un titre « Travaux supplémentaires »
    // au-dessus de rien ferait chercher au client ce qui n'existe pas.
    if (dedans.length === 0) continue;
    for (const groupe of lignesParCategorie(dedans, tauxDuDocument)) {
      blocs.push({ supplement, taux: groupe.taux, lignes: groupe.lignes });
    }
  }
  // Un document VIDE garde sa catégorie, pour la même raison qu'en dessous :
  // l'écran dessine son bouton « Ajouter une ligne » dans un bloc.
  if (blocs.length === 0) {
    blocs.push({ supplement: false, taux: new Decimal(tauxDuDocument).toFixed(2), lignes: [] });
  }
  return blocs;
}

export function lignesParCategorie<T extends { tauxTva?: string | null }>(
  lignes: readonly T[],
  tauxDuDocument: string
): { taux: string; lignes: T[] }[] {
  const groupes: { taux: string; lignes: T[] }[] = [];
  for (const ligne of lignes) {
    const taux = tauxDeLaLigne(ligne, tauxDuDocument);
    const groupe = groupes.find((g) => g.taux === taux);
    if (groupe) groupe.lignes.push(ligne);
    else groupes.push({ taux, lignes: [ligne] });
  }
  // ═══════════════════════════════════════════════════════════════════════
  // **UN DEVIS VIDE GARDE SA CATÉGORIE — et l'oublier a cassé l'écran.**
  //
  // Rendre une liste vide était mathématiquement juste et pratiquement
  // désastreux : l'écran du devis dessine ses lignes ET son bouton « Ajouter
  // une ligne » à l'intérieur de chaque catégorie. Sans catégorie, plus de
  // bouton — **sur un devis neuf, c'est-à-dire au moment précis où il commence
  // à écrire**, il n'y avait plus rien pour ajouter la première ligne.
  //
  // Aucun type ne le voyait, et aucune suite base non plus : le calcul reste
  // juste sur zéro ligne. C'est la suite qui entre PAR LE BOUTON qui l'a
  // attrapé (`CLAUDE.md` §5 quater), au premier `page.click`.
  //
  // `totauxAvecReduction` tient déjà la même règle pour `parTaux` ; les deux
  // devaient s'accorder, sinon l'écran aurait dessiné une catégorie que les
  // totaux ignoraient.
  // ═══════════════════════════════════════════════════════════════════════
  if (groupes.length === 0) {
    groupes.push({ taux: new Decimal(tauxDuDocument).toFixed(2), lignes: [] });
  }
  return groupes;
}

/**
 * LES TAUX SE NOMMENT-ILS À L'ÉCRAN ? Dès qu'une catégorie n'est pas celle du
 * document, et pas seulement quand il y en a deux.
 *
 * **Sa remarque du 7 décembre 2026 :** une TVA à 10 % ajoutée sur un devis qui
 * n'a aucune ligne au taux du devis, il écrit, puis « Main d'œuvre » : la main
 * d'œuvre partait sous une TVA à 20 % qui s'ouvrait d'elle-même. L'écran lisait
 * « une seule catégorie » comme « la catégorie du devis » : il taisait le titre
 * de la sienne, écrivait « TVA (20 %) » au-dessus d'un montant calculé à 10 %,
 * et ses boutons posaient leurs lignes au taux du devis.
 *
 * Une seule catégorie qui n'est pas au taux du document se nomme donc comme
 * deux. Le papier n'a jamais eu le défaut : il écrit le taux de chaque ligne.
 */
export function tauxANommer(categories: readonly { taux: string }[], tauxDuDocument: string): boolean {
  if (categories.length > 1) return true;
  return categories.length === 1 && categories[0]!.taux !== new Decimal(tauxDuDocument).toFixed(2);
}

/**
 * Ce que le document écrit sous le total — l'arrangement B, tel qu'il l'a choisi.
 *
 * Écrit ici et pas dans l'écran : la même phrase doit sortir à l'identique sur
 * l'écran du devis, sur son PDF, sur la facture et sur le PDF de la facture.
 * Quatre rédactions du même prix accordé finiraient par se contredire, et c'est
 * le client qui verrait la différence.
 *
 * **« Remise », depuis le 13 septembre 2026.** Le 16 août il avait désigné
 * « Prix accordé au client » contre « Réduction » ; le 12 septembre, sur la
 * planche `appli/devis-remise-main-d-oeuvre-conditions.html`, il a tranché pour
 * « Remise de N % » — le mot que son client lit sur tous les autres devis.
 */
export const LIBELLE_REDUCTION = "Remise";

/** « Remise de 15 % », ou `null` s'il n'y en a pas. */
export function libelleReduction(pourcent: string | null): string | null {
  if (pourcent === null) return null;
  // « 15 » plutôt que « 15.00 » : personne n'écrit deux décimales sur un
  // pourcentage rond, et le document est celui que son client lit.
  const lisible = new Decimal(pourcent).toDecimalPlaces(2).toString().replace(".", ",");
  return `${LIBELLE_REDUCTION} de ${lisible} %`;
}
