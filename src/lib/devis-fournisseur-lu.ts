import Decimal from "decimal.js";
import { auMetreLineaire, lireAdresseMail, lireTelephone, nomDuPrix, referenceDuPrix, tauxDAchat, UNITES_ACHAT, type RubriqueAchat } from "./prix-achat";
import { normaliserPourRecherche } from "./recherche-client";
import { typeDuDocument } from "./vehicules";
import { lignesLaisseesDeCote, montantLu, type LectureTableau } from "./import-tarifs";
import { jourNumerique } from "./jour";
import { enCapitale } from "./capitale";
import { champDuModele } from "./json-du-modele";
import { enEuros } from "./euros";

/**
 * CE QUE L'IA A LU SUR UN DEVIS REÇU d'un fournisseur ou d'un partenaire, en
 * photo ou en PDF. Sa demande du 19 octobre 2026 : *« quand je reçois un devis
 * de mes fournisseurs, une petite base où enregistrer les devis »*, et le devis
 * lu passe ses prix dans « Mes prix » **après son accord**, comme
 * `ImportTarifs.tsx`.
 *
 * Le patron de `document-vehicule-lu.ts` : la réponse du modèle se relit ici,
 * en fonction pure éprouvée sans clé (`scripts/test-devis-fournisseur-lu.ts`) ;
 * l'appel au fournisseur vit dans `src/server/ai/services/lire-devis-fournisseur.ts`.
 *
 * **Rien ne se devine** : une ligne sans désignation ou sans prix unitaire lisible
 * n'est pas proposée, elle est comptée parmi les écartées et l'écran le dit.
 */

export type LigneDevisLue = {
  designation: string;
  reference: string | null;
  quantite: string | null;
  /** L'unité du devis quand elle est l'une des siennes, sinon la première de la rubrique. */
  unite: string;
  /** Le prix unitaire hors taxes, remise déduite quand le devis la porte sur la ligne. */
  prixHt: string;
  /**
   * Le taux de TVA imprimé pour la ligne (sa question du 28 décembre 2026),
   * l'un des siens (`tauxDAchat`) ; `null` quand il ne se lit pas : la ligne
   * dira « TVA à donner ».
   */
  tauxTva: string | null;
};

/**
 * Le fournisseur qui a émis le document, lu dans son en-tête (sa planche du
 * 19 novembre 2026, `appli/fournisseur-depuis-son-devis.html`). Ce qui ne se
 * lit pas, ou ne ressemble pas à un mail ou à un numéro, vaut `null`.
 */
export type EmetteurLu = { nom: string | null; email: string | null; telephone: string | null };

export type DevisLu = {
  /** `null` : rien de l'en-tête ne s'est lu (un tableur n'en a pas). */
  emetteur: EmetteurLu | null;
  lignes: LigneDevisLue[];
  ecartees: number;
  /** Les totaux imprimés d'une facture, lus et jamais calculés ; `null` quand ils ne se lisent pas. */
  totalHt: string | null;
  totalTtc: string | null;
  /**
   * La photo est l'étiquette d'une plante ou d'un article, pas un devis : sa
   * capture du 28 décembre 2026, l'étiquette du photinia importée depuis sa
   * photothèque, lue comme un devis et gardée sous « Devis » (« 1 ligne
   * laissée de côté »). Le dépôt la passe au lecteur d'étiquette
   * (`deposerDevisRecuAction`). Un tableur n'en est jamais une.
   */
  estUneEtiquette: boolean;
};

/**
 * Ce que rend la lecture d'un devis : ses lignes, ou la raison pour laquelle
 * rien n'a été lu (un compte sans crédit, un modèle trop lent, une réponse
 * coupée). Le type vivait avec l'appel au modèle ; il est ici pour que la
 * phrase montrée à l'écran naisse de la même règle (`prixAProposer`).
 */
export type LectureDuDevis = { ok: true; devis: DevisLu } | { ok: false; raison: string };

/**
 * CE QUE LA LECTURE PROPOSE, ET SINON POURQUOI RIEN. Sa capture du 26 décembre
 * 2026 : l'étiquette d'un photinia prise en photo sur la fiche d'un
 * fournisseur, et « Devis gardé. Cause n'a pas pu en lire les prix ». La
 * raison de la lecture était jetée en route, et la même phrase disait un
 * compte sans crédit comme un papier lu sans aucun prix hors taxes. Son
 * étiquette n'imprime que « PV Public TTC », le prix de vente au public, que
 * la lecture écarte à bon droit : ce n'est pas son prix d'achat.
 */
export function prixAProposer(lecture: LectureDuDevis): { propose: true; devis: DevisLu } | { propose: false; pourquoi: string } {
  if (!lecture.ok) return { propose: false, pourquoi: lecture.raison };
  if (lecture.devis.lignes.length > 0) return { propose: true, devis: lecture.devis };
  const ecartees = ecarteesEnMots(lecture.devis.ecartees, 0);
  return { propose: false, pourquoi: ecartees === null ? "Cause n’y a trouvé aucun article." : ecartees };
}

/**
 * LES LIGNES QUE LA LECTURE N'A PAS PRISES, dites de la même façon sur la fiche
 * du fournisseur et sur le plan d'arrosage. Le compte réunit plusieurs causes :
 * une ligne sans nom ou sans prix hors taxes (`lireReponseDevisFournisseur`),
 * et sur un tableur un intitulé déjà plus haut (`lireTableau`). La phrase les
 * nomme toutes pour n'en accuser aucune à tort ; un doublon suppose une ligne
 * prise avant lui, il ne se nomme donc que si une ligne l'a été.
 */
export function ecarteesEnMots(ecartees: number, prises: number): string | null {
  if (ecartees === 0) return null;
  const lignes = lignesLaisseesDeCote(ecartees);
  return prises === 0 ? `${lignes} : sans nom ou sans prix hors taxes.` : `${lignes} : sans nom, sans prix hors taxes ou en double.`;
}

const UNITES_LUES: Record<string, string> = {
  u: "pièce", un: "pièce", unite: "pièce", unité: "pièce", pce: "pièce", pc: "pièce", piece: "pièce", pièce: "pièce",
  sac: "sac", sacs: "sac", m: "m", ml: "ml", mètre: "m", metre: "m", "m2": "m²", "m²": "m²", "m3": "m³", "m³": "m³",
  kg: "kg", palette: "palette", h: "heure", heure: "heure", heures: "heure", j: "journée", jour: "journée",
  journée: "journée", journee: "journée", forfait: "forfait", ens: "forfait",
};

/** L'unité écrite sur le document quand elle est l'une des siennes, sinon la première de la rubrique. */
function uniteDeLaRubrique(brut: string | null, rubrique: RubriqueAchat): string {
  const siennes = UNITES_ACHAT[rubrique];
  const lue = UNITES_LUES[(brut ?? "").trim().toLowerCase().replace(/\.$/, "")];
  if (lue && siennes.includes(lue)) return lue;
  // Un partenaire n'a que « m » : un « ml » lu reste un mètre linéaire.
  if (auMetreLineaire(lue)) return siennes.find((u) => auMetreLineaire(u)) ?? siennes[0];
  return siennes[0];
}

/**
 * Le prix net d'une remise imprimée sur la ligne, au centime le plus proche.
 *
 * **En décimal du début à la fin** (16 décembre 2026) : `1 - 7 / 100` vaut
 * 0,92999… en virgule flottante, et 7 % sur 50,50 € donnaient 46,96 € au lieu
 * de 46,97 €. Une remise illisible, nulle ou totale ne s'applique pas : le prix
 * imprimé reste, et rien ne se devine.
 */
function apresRemise(prixHt: string, remise: string | null): string {
  const r = remise === null ? "" : remise.replace(/[\s%]/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(r)) return prixHt;
  const taux = new Decimal(r);
  if (taux.lessThanOrEqualTo(0) || taux.greaterThanOrEqualTo(100)) return prixHt;
  return new Decimal(prixHt).times(new Decimal(100).minus(taux)).dividedBy(100).toFixed(2);
}

/** Le texte du modèle, transformé en lignes, ou `null` s'il n'en rend aucune. */
export function lireReponseDevisFournisseur(texte: string, rubrique: RubriqueAchat): DevisLu | null {
  const debut = texte.indexOf("{");
  const fin = texte.lastIndexOf("}");
  if (debut === -1 || fin <= debut) return null;
  let brut: { lignes?: unknown; total_ht?: unknown; total_ttc?: unknown; fournisseur?: unknown; etiquette?: unknown };
  try {
    brut = JSON.parse(texte.slice(debut, fin + 1)) as typeof brut;
  } catch {
    // Une réponse qui n'est pas du JSON ne dit rien du devis : rien n'est
    // proposé, et l'écran dit que le devis n'a pas été lu.
    return null;
  }
  if (!Array.isArray(brut.lignes)) return null;
  const chaine = (v: unknown) => champDuModele(v, 160);
  const lignes: LigneDevisLue[] = [];
  let ecartees = 0;
  for (const l of brut.lignes as Record<string, unknown>[]) {
    // Le nom et la référence d'une ligne s'enregistrent par leurs règles
    // (`nomDuPrix`, `referenceDuPrix`) : les mêmes qu'un prix tapé ou lu sur une étiquette.
    const designation = nomDuPrix(l?.designation);
    const prix = chaine(l?.prix_unitaire_ht);
    // **Le prix d'une ligne se lit comme sur un tableur** (`montantLu`) : une
    // seule règle pour la même ligne de devis, qu'elle vienne d'une photo ou
    // d'un fichier Excel. Elle refuse zéro, qu'un modèle recopierait d'une
    // colonne « Montant » vide, et lit « 235,00 € HT ».
    const prixHt = prix === null ? null : montantLu(prix);
    if (!designation || prixHt === null) {
      ecartees++;
      continue;
    }
    lignes.push({
      designation,
      reference: referenceDuPrix(l?.reference),
      quantite: chaine(l?.quantite),
      unite: uniteDeLaRubrique(chaine(l?.unite), rubrique),
      prixHt: apresRemise(prixHt, chaine(l?.remise_pourcent)),
      tauxTva: tauxDAchat(chaine(l?.taux_tva)),
    });
  }
  const total = (v: unknown) => {
    const t = chaine(v);
    return t === null ? null : montantLu(t);
  };
  return {
    emetteur: emetteurLu(brut.fournisseur, chaine),
    lignes,
    ecartees,
    totalHt: total(brut.total_ht),
    totalTtc: total(brut.total_ttc),
    // Seul un `true` du modèle le dit : un « oui » ou une absence ne font pas
    // d'un devis une étiquette, qui ne se garderait pas.
    estUneEtiquette: brut.etiquette === true,
  };
}

/**
 * Le plus de prix pris d'un document : vingt pages d'une soixantaine de
 * lignes. Au-delà, un refus qui se dit ; à deux cents, la fin s'oubliait.
 */
export const LIGNES_DU_DEVIS_MAX = 1200;

/**
 * Un devis lu page par page, réuni : les lignes à la suite, l'en-tête de la
 * première page qui en porte un, et les totaux de la DERNIÈRE qui en porte,
 * parce que les pages d'avant n'impriment qu'un report. Une seule page qui
 * n'est pas une étiquette, et le document est un devis : il se garde.
 */
export function reunirLesPages(pages: DevisLu[]): DevisLu {
  const derniere = pages.findLast((p) => p.totalHt !== null || p.totalTtc !== null);
  return {
    emetteur: pages.find((p) => p.emetteur !== null)?.emetteur ?? null,
    lignes: pages.flatMap((p) => p.lignes),
    ecartees: pages.reduce((n, p) => n + p.ecartees, 0),
    totalHt: derniere?.totalHt ?? null,
    totalTtc: derniere?.totalTtc ?? null,
    estUneEtiquette: pages.length > 0 && pages.every((p) => p.estUneEtiquette),
  };
}

/** L'en-tête lu, chaque champ revérifié : un mail qui n'en est pas un, un numéro qui n'en est pas un, valent `null`. */
function emetteurLu(v: unknown, chaine: (v: unknown) => string | null): EmetteurLu | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const nom = chaine(o.nom);
  const brutMail = chaine(o.email);
  const mail = brutMail === null ? null : lireAdresseMail(brutMail);
  const brutTel = chaine(o.telephone);
  const tel = brutTel === null ? null : lireTelephone(brutTel);
  const e = {
    nom: nom === null ? null : nom.slice(0, 120),
    email: mail && mail.ok ? mail.email : null,
    telephone: tel && tel.ok ? tel.telephone : null,
  };
  return e.nom === null && e.email === null && e.telephone === null ? null : e;
}

const FORMES_JURIDIQUES = new Set(["sarl", "sas", "sasu", "sa", "eurl", "ei", "snc", "sci", "scop", "eirl", "ets", "etablissements"]);
const nomPropre = (nom: string) =>
  normaliserPourRecherche(nom)
    .split(" ")
    .filter((m) => m && !FORMES_JURIDIQUES.has(m))
    .join(" ");
const neufDerniersChiffres = (t: string | null) => {
  const c = (t ?? "").replace(/\D/g, "");
  return c.length >= 9 ? c.slice(-9) : null;
};

/**
 * Le fournisseur qu'il a déjà, reconnu sur le devis : **le même nom sans sa
 * forme juridique** (« MATERIAUX GARNIER SAS » est « Matériaux Garnier »), le
 * même mail, ou le même numéro. Jamais un nom voisin : « Garnier » seul n'est
 * pas « Matériaux Garnier », et l'écran laisse toujours dire « Ce n'est pas
 * lui ».
 */
export function societeReconnue<T extends { id: string; nom: string; email: string | null; telephone: string | null }>(
  lu: EmetteurLu | null,
  siennes: readonly T[]
): T | null {
  if (!lu) return null;
  const nom = lu.nom ? nomPropre(lu.nom) : "";
  const mail = lu.email?.toLowerCase() ?? null;
  const tel = neufDerniersChiffres(lu.telephone);
  return (
    siennes.find(
      (s) =>
        (nom !== "" && nomPropre(s.nom) === nom) ||
        (mail !== null && s.email?.toLowerCase() === mail) ||
        (tel !== null && neufDerniersChiffres(s.telephone) === tel)
    ) ?? null
  );
}

/**
 * Un fichier Excel ou CSV reçu d'un fournisseur, déjà lu en tableau par la
 * règle des tarifs (`lireTableau`) : les colonnes s'y reconnaissent de la même
 * façon, et une ligne sans montant lisible est écartée et comptée. Un tableur
 * ne porte pas de total qu'on sache désigner : il n'en est pas inventé.
 */
export function lignesDuTableau(lecture: LectureTableau, rubrique: RubriqueAchat): DevisLu {
  const lignes: LigneDevisLue[] = [];
  let ecartees = lecture.ecartees.length;
  for (const l of lecture.retenues) {
    const designation = nomDuPrix(l.intitule);
    // Le prix est déjà lu par la règle des tarifs (`montantLu`) : le relire
    // ici ne ferait qu'ajouter une seconde règle sur la même cellule.
    if (!designation) {
      ecartees++;
      continue;
    }
    lignes.push({ designation, reference: null, quantite: null, unite: uniteDeLaRubrique(l.unite, rubrique), prixHt: l.prix, tauxTva: null });
  }
  return { emetteur: null, lignes, ecartees, totalHt: null, totalTtc: null, estUneEtiquette: false };
}

// ── Un devis ou une facture confrontés à ses prix ──────────────────────────

export type PrixConnu = { id: string; nom: string; reference: string | null; unite: string; prixHt: string; tauxTva: string | null };

export type Rapprochement =
  | { etat: "nouveau" }
  | { etat: "inchange" | "plus cher" | "moins cher"; ancien: PrixConnu };

/**
 * Ce que la ligne d'un devis ou d'une facture ferait à ses prix (la partie
 * « Prix » de la fiche) : le dernier document reçu remplace (16 décembre
 * 2026, il ne valait que pour la facture). **La référence d'abord**,
 * quand les deux la portent : c'est elle qui désigne la pièce chez le
 * fournisseur. Sinon le même nom, sans accents ni casse, **dans la même unité** :
 * un sac et une palette du même sable sont deux prix.
 *
 * Le même appel construit l'écran et décide au serveur : un prix remplacé est
 * celui qu'il a vu barré, et pas un autre.
 */
export function rapprocherDuPrix(
  ligne: { designation: string; reference: string | null; unite: string; prixHt: string },
  connus: readonly PrixConnu[]
): Rapprochement {
  const ref = (r: string | null) => (r ?? "").replace(/\s+/g, "").toLowerCase();
  const nom = normaliserPourRecherche(ligne.designation);
  const ancien =
    (ref(ligne.reference) && connus.find((p) => ref(p.reference) === ref(ligne.reference))) ||
    connus.find((p) => p.unite === ligne.unite && normaliserPourRecherche(p.nom) === nom);
  if (!ancien) return { etat: "nouveau" };
  const ecart = new Decimal(ligne.prixHt).comparedTo(ancien.prixHt);
  return { etat: ecart === 0 ? "inchange" : ecart > 0 ? "plus cher" : "moins cher", ancien };
}

/** « réf. SAB04, plus cher », « Nouvelle fourniture ». */
export function detailDeLaLigneLue(reference: string | null, r: Rapprochement, rubrique: RubriqueAchat): string {
  const etat =
    r.etat === "nouveau" ? (rubrique === "fournisseur" ? "nouvelle fourniture" : "nouvelle prestation") : r.etat === "inchange" ? "prix inchangé" : r.etat;
  if (reference) return `réf. ${reference}, ${etat}`;
  return enCapitale(etat);
}

/**
 * **Une date se dit une fois** (27 décembre 2026). Un document déposé sans nom
 * prend sa date pour nom (« Devis du 27/12/2026 ») : ce qui le cite ne la
 * redit pas, ni sur ses prix ni sous son nom. Rend le jour à dire, ou `null`.
 */
export function jourHorsDuNom(nom: string, jour: string): string | null {
  return nom.includes(jour) ? null : jour;
}

/** « Lu sur le devis « Haie Durand » du 12/10/2026 ». */
export function sourceDuDevisLu(nomDuDevis: string, recuLe: string): string {
  const jour = jourHorsDuNom(nomDuDevis, jourNumerique(recuLe));
  return `Lu sur le devis « ${nomDuDevis} »${jour ? ` du ${jour}` : ""}`;
}

/** « Lu sur la facture « Point P octobre » du 23/10/2026 ». */
export function sourceDeLaFactureLue(nomDeLaFacture: string, recuLe: string): string {
  const jour = jourHorsDuNom(nomDeLaFacture, jourNumerique(recuLe));
  return `Lu sur la facture « ${nomDeLaFacture} »${jour ? ` du ${jour}` : ""}`;
}

/**
 * Ce qui se lit sous le nom d'un document reçu : sa date, sauf si son nom la
 * porte déjà, puis ses totaux (une facture) ou son fichier (un devis).
 * `recuLe` est le jour déjà écrit (« 27/12/2026 »).
 */
export function recuEnMots(d: {
  nom: string;
  recuLe: string;
  genre: "devis" | "facture";
  nature: "photo" | "pdf" | "tableur";
  fichierNom: string | null;
  totalTtc: string | null;
  totauxATaper: boolean;
}): string {
  const jour = jourHorsDuNom(d.nom, d.recuLe);
  if (d.genre === "facture") {
    if (d.totauxATaper) return [jour && `Reçue le ${jour}.`, "Totaux non lus."].filter(Boolean).join(" ");
    return [jour && `Reçue le ${jour}`, d.totalTtc && `${enEuros(d.totalTtc)} TTC`].filter(Boolean).join(", ");
  }
  return [jour && `Reçu le ${jour}`, d.nature === "photo" ? "Photo" : (d.fichierNom ?? "PDF")].filter(Boolean).join(", ");
}

/**
 * Ce que le champ d'un devis ou d'une facture reçus accepte, écrit une fois :
 * un PDF, une photo, un tableau Excel ou CSV (les mêmes que sert
 * `typeDuFichierRecu`). Sous « Importer un fichier », « PDF » ouvre aussi un
 * tableau Excel (« ça me va », 27 décembre 2026), sans les photos, qui ont
 * leurs deux portes.
 */
const TABLEUR_RECU = ".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const DOCUMENT_RECU = `application/pdf,${TABLEUR_RECU}`;
export const DEVIS_RECU = `application/pdf,image/jpeg,image/png,${TABLEUR_RECU}`;

/**
 * Le type servi d'un devis ou d'une facture reçus, d'après l'extension que le
 * serveur a posée. Une photo ou un PDF s'ouvrent dans la page ; un tableur se
 * télécharge, aucun navigateur de téléphone ne sachant l'afficher.
 */
export function typeDuFichierRecu(cle: string): { type: string; joint: boolean } | null {
  const document = typeDuDocument(cle);
  if (document) return { type: document, joint: false };
  const ext = cle.toLowerCase().split(".").pop();
  if (ext === "xlsx") return { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", joint: true };
  if (ext === "csv") return { type: "text/csv; charset=utf-8", joint: true };
  return null;
}
