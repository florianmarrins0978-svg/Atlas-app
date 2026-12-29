import { estLAllureParDefaut, normaliserAllure, type Allure } from "./allure-documents";
import { objet, placesDeLaPhoto, type CadreDeLaPage } from "./logo-de-la-photo";
import {
  apresLeChangementDe,
  apresLeRetrait,
  avecUnLogoEnPlus,
  estUnIdentifiantDeLogo,
  fondAvecUneAutreImage,
  fondDuJour,
  lirePlaces,
  LOGOS_AU_PLUS,
  type LogoPose,
  type PlaceDuLogo,
  type PlacesDuPapier,
  sansLesSupprimes,
  type TailleImage,
} from "./places-du-papier";
import {
  avecCeQuIlDoitPorter,
  formeDeLAppli,
  formeDeLaFacture,
  lireForme,
  type FormeEnCases,
  type Situation,
} from "./tableau-en-cases";

/**
 * CE QUE LE DEVIS PORTE, ET CE QUE LA FACTURE PORTE, chacun entier : couleurs,
 * police, logos, places, fond de page. Sa demande du 22 décembre 2026
 * (`appli/soignee/la-meme-chose-pour-la-facture.html`) : *« ce que je veux pour
 * le devis, je veux la même chose pour la facture. Et après, on peut également
 * le régler pour la facture. Et ensuite, on valide les deux »*.
 *
 * Il règle un BROUILLON ; ses documents ne changent qu'à « Valider ». Les
 * règles vivent ici, pures ; `allures-documents.ts` les range.
 */
export const DOCUMENTS_HABILLES = ["devis", "facture"] as const;
export type DocumentHabille = (typeof DOCUMENTS_HABILLES)[number];

export const estUnDocumentHabille = (v: unknown): v is DocumentHabille => v === "devis" || v === "facture";

export type ImageRangee = { cle: string; mime: string };
/** Un logo et son image. `id` à `null` : le sien, le premier. */
export type LogoRange = { id: string | null } & ImageRangee;

export type ReglagesDuPapier = {
  /** `null` : rien de réglé, le document suit la charte (`allure-documents.ts`). */
  allure: Allure | null;
  /** Ses logos, le sien d'abord. */
  logos: LogoRange[];
  places: PlacesDuPapier | null;
  /** L'image propre du fond de page, ou `null` : il porte son logo. */
  fond: ImageRangee | null;
  /**
   * La forme de la page (migration 0277) : `null`, la forme Cause ; sinon le
   * tableau en cases (`tableau-en-cases.ts`), relu pour CE document : la
   * facture a ses cases et ses totaux.
   */
  forme: FormeEnCases | null;
  /**
   * La facture « comme le devis » (sa A du 28 décembre 2026, « Pour la facture
   * faut mettre à la fois la A et la B ») : elle imprime le tableau du devis,
   * un seul à régler (`formeImprimee`), et `forme` reste nulle. Faux : sa forme
   * à elle (la B), ou la forme Cause. Toujours faux sur le devis.
   */
  formeDuDevis: boolean;
  /**
   * Son tableau, quand il est revenu à la forme Cause (« Garder la forme
   * Cause ») : « Un tableau en cases » le lui rend tel qu'il l'avait réglé,
   * jusqu'à « Valider », qui l'oublie (sa règle du 24 décembre 2026 : « Il faut
   * pouvoir faire marche arrière à chaque fois »). Comme ses textes supprimés.
   */
  formeQuittee: FormeEnCases | null;
};

/** Ce que les écrans reçoivent : l'allure toujours entière, et les images par leur clé. */
export type ReglagesMontres = {
  allure: Allure;
  logos: LogoPose[];
  places: PlacesDuPapier | null;
  fond: string | null;
  forme: FormeEnCases | null;
  formeDuDevis: boolean;
  formeQuittee: FormeEnCases | null;
};

/** Les deux documents, tels que réglés, et ceux qui attendent « Valider ». */
export type AlluresMontrees = { reglages: Record<DocumentHabille, ReglagesMontres>; aValider: DocumentHabille[] };

/** Ce que la base porte : ce qui s'imprime, et ce qui attend d'être validé. */
export type EtatsDuPapier = {
  valide: Record<DocumentHabille, ReglagesDuPapier>;
  brouillon: Partial<Record<DocumentHabille, ReglagesDuPapier>>;
};

function lireImage(v: unknown): ImageRangee | null {
  const { cle, mime } = objet(v);
  return typeof cle === "string" && cle !== "" && typeof mime === "string" && mime !== "" ? { cle, mime } : null;
}

/** L'allure telle que la base la garde : le défaut s'écrit `null`, jamais en clair. */
export function allureAEcrire(saisie: Partial<Allure> | null): Allure | null {
  if (saisie === null) return null;
  const a = normaliserAllure(saisie);
  return estLAllureParDefaut(a) ? null : a;
}

/** Les réglages d'un document relus de la base : rien n'est cru sur parole. */
export function lireReglages(brut: unknown, document: DocumentHabille): ReglagesDuPapier {
  const r = objet(brut);
  const logos = (Array.isArray(r.logos) ? r.logos : []).flatMap((l): LogoRange[] => {
    const image = lireImage(l);
    const { id } = objet(l);
    return image && (id === null || estUnIdentifiantDeLogo(id)) ? [{ id, ...image }] : [];
  });
  return {
    allure: allureAEcrire(r.allure && typeof r.allure === "object" ? (r.allure as Partial<Allure>) : null),
    logos: logos.slice(0, LOGOS_AU_PLUS),
    places: lirePlaces(r.places),
    fond: lireImage(r.fond),
    forme: lireForme(r.forme, document),
    // **Absent, elle suit le devis** : une facture rangée avant la migration
    // 0278 n'avait pas de tableau à choisir, il n'a rien choisi ; elle se lit
    // comme une facture sans réglage à elle (`factureDuDevis`). Seul « Forme
    // Cause » ou son tableau à elle écrivent `false`.
    formeDuDevis: document === "facture" && r.formeDuDevis !== false,
    formeQuittee: lireForme(r.formeQuittee, document),
  };
}

// La base rend un objet dans un autre ordre de clés que celui qu'on lui a
// donné : deux réglages se comparent dans un ordre constant.
const enTexte = (v: unknown): string =>
  JSON.stringify(v, (_, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1)))
      : x
  );

export const reglagesPareils = (a: ReglagesDuPapier | ReglagesMontres, b: ReglagesDuPapier | ReglagesMontres) => enTexte(a) === enTexte(b);

export const clesDesReglages = (r: ReglagesDuPapier): string[] => [...r.logos.map((l) => l.cle), ...(r.fond ? [r.fond.cle] : [])];

/** Toutes les images qu'un document, validé ou en brouillon, porte encore. */
export const clesDesEtats = (e: EtatsDuPapier): string[] =>
  DOCUMENTS_HABILLES.flatMap((d) => [e.valide[d], e.brouillon[d]].flatMap((r) => (r ? clesDesReglages(r) : [])));

/** Ce qu'il voit et règle : son brouillon, sinon ce que ses documents portent. */
export const reglagesCourants = (e: EtatsDuPapier, d: DocumentHabille): ReglagesDuPapier => e.brouillon[d] ?? e.valide[d];

/** Les deux documents tels qu'il les règle, brouillons compris. */
export const lesDeuxCourants = (e: EtatsDuPapier): Record<DocumentHabille, ReglagesDuPapier> => ({
  devis: reglagesCourants(e, "devis"),
  facture: reglagesCourants(e, "facture"),
});

/** Un brouillon redevenu pareil à ce qui s'imprime n'est plus un brouillon : rien à valider. */
export function avecLeBrouillon(e: EtatsDuPapier, d: DocumentHabille, r: ReglagesDuPapier): EtatsDuPapier {
  const propre = lireReglages(r, d);
  const brouillon = { ...e.brouillon };
  if (reglagesPareils(propre, e.valide[d])) delete brouillon[d];
  else brouillon[d] = propre;
  return { ...e, brouillon };
}

/**
 * La forme qu'il choisit (`null` : la forme Cause). Revenir à la forme Cause
 * garde son tableau sous la main (`formeQuittee`) jusqu'à « Valider »
 * (`aImprimer`) ; une forme posée, au doigt ou par une photo, l'oublie :
 * c'est elle qu'il a désormais sous la main.
 */
type SaForme = Pick<ReglagesDuPapier, "forme" | "formeDuDevis" | "formeQuittee">;

export const avecLaForme = <R extends SaForme>(r: R, forme: FormeEnCases | null): R => ({
  ...r,
  forme,
  formeDuDevis: false,
  formeQuittee: forme === null ? (r.forme ?? r.formeQuittee) : null,
});

/**
 * « Comme le devis » : la facture imprime le tableau du devis. Le sien, s'il
 * en avait un, reste sous la main jusqu'à « Valider », par la règle de la
 * forme Cause (`avecLaForme`).
 */
export const avecLaFormeDuDevis = <R extends SaForme>(r: R): R => ({ ...avecLaForme(r, null), formeDuDevis: true });

/**
 * La forme que ce document imprime : la facture « comme le devis » porte celle
 * du devis, à ses cases (`formeDeLaFacture`). Une seule réponse pour l'aperçu,
 * « Placer mon logo » et la facture qui part.
 */
export const formeImprimee = (
  reglages: Readonly<Record<DocumentHabille, Pick<ReglagesDuPapier, "forme" | "formeDuDevis">>>,
  d: DocumentHabille
): FormeEnCases | null => (d === "facture" && reglages.facture.formeDuDevis ? formeDeLaFacture(reglages.devis.forme) : reglages[d].forme);

/**
 * Le tableau que « Un tableau en cases » ouvre : le sien, posé ou quitté ;
 * sinon, sur la facture, celui de son devis à ses cases (sa A, d'où part la
 * B) ; sinon celui de l'appli, tout prêt. Il porte ce que la pièce doit porter.
 */
export function tableauDeDepart(
  reglages: Readonly<Record<DocumentHabille, Pick<ReglagesDuPapier, "forme" | "formeQuittee">>>,
  s: Situation
): FormeEnCases {
  const { forme, formeQuittee } = reglages[s.document];
  const duDevis = s.document === "facture" ? formeDeLaFacture(reglages.devis.forme) : null;
  return forme ?? formeQuittee ?? (duDevis ? avecCeQuIlDoitPorter(duDevis, s) : formeDeLAppli(s));
}

/**
 * Un document tel qu'il partira : ses réglages, et la forme qu'il imprime
 * (`formeImprimee`). Ce que « Placer mon logo » et le PDF lisent ; ce qu'il
 * règle, lui, garde son choix (`formeDuDevis`).
 */
export const aLImpression = (reglages: Readonly<Record<DocumentHabille, ReglagesDuPapier>>, d: DocumentHabille): ReglagesDuPapier => ({
  ...reglages[d],
  forme: formeImprimee(reglages, d),
});

/**
 * Ce que « La même chose pour la facture » prend au devis : tout, son tableau
 * compris, qu'elle suit désormais (« comme le devis »).
 */
const repriseParLaFacture = <R extends ReglagesDuPapier | ReglagesMontres>(devis: R, facture: R): R => {
  const { forme, formeDuDevis, formeQuittee } = avecLaFormeDuDevis(facture);
  return { ...devis, forme, formeDuDevis, formeQuittee };
};

/**
 * La facture sans réglage à elle : le devis, qu'elle suit en tout, son tableau
 * compris. La première validation la fige, son tableau mis à part : elle le
 * suit jusqu'à ce qu'il en choisisse un autre.
 */
export const factureDuDevis = (devis: ReglagesDuPapier): ReglagesDuPapier =>
  repriseParLaFacture(devis, { ...devis, forme: null, formeDuDevis: true, formeQuittee: null });

export const commeLeDevis = (e: EtatsDuPapier): EtatsDuPapier => {
  const { devis, facture } = lesDeuxCourants(e);
  return avecLeBrouillon(e, "facture", repriseParLaFacture(devis, facture));
};

/** La facture a-t-elle déjà tout ce que « La même chose pour la facture » lui donnerait ? */
export const factureCommeLeDevis = (devis: ReglagesMontres, facture: ReglagesMontres): boolean =>
  reglagesPareils(repriseParLaFacture(devis, facture), facture);

export const documentsAValider = (e: EtatsDuPapier): DocumentHabille[] => DOCUMENTS_HABILLES.filter((d) => e.brouillon[d]);

/** « Valider » : ce qui était réglé s'imprime, et ce qu'il a supprimé ou quitté part pour de bon (`sansLesSupprimes`). */
const aImprimer = (r: ReglagesDuPapier): ReglagesDuPapier => ({ ...r, places: sansLesSupprimes(r.places), formeQuittee: null });
export const valides = (e: EtatsDuPapier): EtatsDuPapier => {
  const { devis, facture } = lesDeuxCourants(e);
  return { valide: { devis: aImprimer(devis), facture: aImprimer(facture) }, brouillon: {} };
};

const montrer = (r: ReglagesDuPapier): ReglagesMontres => ({
  // Rien de réglé rend le défaut : l'écran s'ouvre sur ce que ses documents portent.
  allure: normaliserAllure(r.allure),
  logos: r.logos.map(({ id, cle }) => ({ id, cle })),
  places: r.places,
  fond: r.fond?.cle ?? null,
  forme: r.forme,
  formeDuDevis: r.formeDuDevis,
  formeQuittee: r.formeQuittee,
});

export const alluresMontrees = (e: EtatsDuPapier): AlluresMontrees => {
  const { devis, facture } = lesDeuxCourants(e);
  return { reglages: { devis: montrer(devis), facture: montrer(facture) }, aValider: documentsAValider(e) };
};

/** Le mot du bouton : ce qu'il valide, et rien d'autre. */
export function motDeValider(aValider: readonly DocumentHabille[]): string {
  if (aValider.length === 2) return "Valider les deux";
  return aValider[0] === "facture" ? "Valider la facture" : "Valider le devis";
}

/**
 * Les places que « Placer mon logo » envoie, gardées pour les seuls logos qui
 * existent encore : un écran resté ouvert pendant qu'un logo était retiré
 * ailleurs renverrait sa place. **Quelle image porte le fond, ce sont les
 * réglages qui le savent**, pour la même raison.
 */
export function placesGardees(saisie: PlacesDuPapier | null, r: ReglagesDuPapier): PlacesDuPapier | null {
  const lues = lirePlaces(saisie);
  if (!lues) return null;
  const { autres: envoyes, ...reste } = lues;
  const existants = new Set(r.logos.map((l) => l.id));
  const autres = Object.fromEntries(Object.entries(envoyes ?? {}).filter(([id]) => existants.has(id)));
  return {
    ...reste,
    ...(reste.fond ? { fond: { ...reste.fond, autre: !!r.fond } } : {}),
    ...(Object.keys(autres).length > 0 ? { autres } : {}),
  };
}

// ── Ses gestes sur ses images : chacun rend les réglages d'après, ou `null` quand il est refusé ──

export const sonLogo = (r: ReglagesDuPapier): LogoRange | null => r.logos.find((l) => l.id === null) ?? null;
const rapportDe = (t: TailleImage) => t.largeur / t.hauteur;

/** Son premier logo : le sien, à la place du jour. Déjà là (posé ailleurs entre-temps), il ne s'écrase pas. */
export const avecSonLogo = (r: ReglagesDuPapier, image: ImageRangee): ReglagesDuPapier | null =>
  sonLogo(r) ? null : { ...r, logos: [{ id: null, ...image }, ...r.logos] };

/** Un logo de plus, à `place` (`avecUnLogoEnPlus`) ; le cinquième est refusé. */
export const avecUnAutreLogo = (
  r: ReglagesDuPapier,
  id: string,
  image: ImageRangee,
  sienDuJour: PlaceDuLogo,
  place: PlaceDuLogo
): ReglagesDuPapier | null =>
  r.logos.length >= LOGOS_AU_PLUS
    ? null
    : { ...r, logos: [...r.logos, { id, ...image }], places: avecUnLogoEnPlus(r.places, sienDuJour, id, place) };

/** « Changer » : l'image d'un logo, sa place gardée (`apresLeChangementDe`). `avant` illisible : la place ne bouge pas. */
export const avecUneAutreImage = (
  r: ReglagesDuPapier,
  id: string | null,
  image: ImageRangee,
  avant: TailleImage | null,
  apres: TailleImage
): ReglagesDuPapier | null =>
  r.logos.some((l) => l.id === id)
    ? {
        ...r,
        logos: r.logos.map((l) => (l.id === id ? { id, ...image } : l)),
        places: avant ? apresLeChangementDe(r.places, id, avant, apres) : r.places,
      }
    : null;

/** « Prendre ce logo » : le sien remplacé, à la place que la photo montre ; pris en fond aussi, le fond reprend son logo. */
export const avecLeLogoDeLaPhoto = (
  r: ReglagesDuPapier,
  image: ImageRangee,
  taille: TailleImage,
  cadre: CadreDeLaPage,
  fond: CadreDeLaPage | null
): ReglagesDuPapier => ({
  ...r,
  logos: [{ id: null, ...image }, ...r.logos.filter((l) => l.id !== null)],
  fond: fond ? null : r.fond,
  places: placesDeLaPhoto(r.places, rapportDe(taille), cadre, fond),
});

/** Une image à lui pour le fond, allumé. `avant` : la taille de celle que le fond portait. */
export function avecUneImageDeFond(r: ReglagesDuPapier, image: ImageRangee, avant: TailleImage | null, apres: TailleImage): ReglagesDuPapier {
  const fond = r.places?.fond;
  const place = !fond
    ? fondDuJour(rapportDe(apres), true)
    : avant
      ? fondAvecUneAutreImage(fond, rapportDe(avant), rapportDe(apres), true)
      : { ...fond, autre: true };
  return { ...r, fond: image, places: { ...r.places, fond: { ...place, visible: true } } };
}

/** « Mon logo » : le fond reprend son logo, même largeur et même centre quand les deux images se lisent. */
export function fondSurSonLogo(r: ReglagesDuPapier, avant: TailleImage | null, sien: TailleImage | null): ReglagesDuPapier {
  const fond = r.places?.fond;
  if (!fond) return { ...r, fond: null };
  const place = avant && sien ? fondAvecUneAutreImage(fond, rapportDe(avant), rapportDe(sien), false) : { ...fond, autre: false };
  return { ...r, fond: null, places: { ...r.places, fond: place } };
}

/** « En fond de page » : allumé la première fois, il prend la place du jour ; jamais posé, l'éteindre ne fait rien. */
export function fondBascule(r: ReglagesDuPapier, visible: boolean, image: TailleImage | null): ReglagesDuPapier {
  const fond = r.places?.fond ?? (visible ? fondDuJour(image ? rapportDe(image) : 1, !!r.fond) : null);
  return fond ? { ...r, places: { ...r.places, fond: { ...fond, visible } } } : r;
}

/**
 * Un logo retiré. Le sien (`id` à `null`) parti, **le suivant prend sa place de
 * premier**, là où il était ; sans suivant, la page revient à aujourd'hui.
 */
export function sansCeLogo(r: ReglagesDuPapier, id: string | null): ReglagesDuPapier {
  if (!r.logos.some((l) => l.id === id)) return r;
  const reste = r.logos.filter((l) => l.id !== id);
  const promu = id === null ? (reste[0]?.id ?? null) : null;
  return {
    ...r,
    logos: reste.map((l) => (promu !== null && l.id === promu ? { ...l, id: null } : l)),
    places: apresLeRetrait(r.places, id, promu),
  };
}

/**
 * L'adresse d'un écran d'allure pour ce document. Le devis n'écrit rien : c'est
 * l'adresse de toujours. `autres` s'ajoute après lui, dans la même question
 * (« Placer » venu de « Votre tableau » : `depuis=tableau`).
 */
export const adresseDe = (chemin: string, d: DocumentHabille, autres: Readonly<Record<string, string>> = {}): string => {
  const question = new URLSearchParams({ ...(d === "facture" ? { document: "facture" } : {}), ...autres }).toString();
  return question ? `${chemin}?${question}` : chemin;
};

/** Le document qu'une adresse demande (`?document=`) : la facture, ou le devis par défaut. */
export const documentDemande = (v: unknown): DocumentHabille => (v === "facture" ? "facture" : "devis");
