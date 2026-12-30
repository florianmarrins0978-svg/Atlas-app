"use server";

import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerProprietaire } from "@/server/autorisation";
import { refusDuPdfDepose } from "@/server/pdf/attestation-deposee";
import { enregistrerObjet, lireObjet, supprimerObjet } from "@/server/storage";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { preparerPhotoEntrante } from "@/server/photo-entrante";
import { morceauxALire } from "@/server/morceaux-a-lire";
import { logger } from "@/server/logger";
import { lireDevisFournisseur } from "@/server/ai/services/lire-devis-fournisseur";
import { lireEtiquette } from "@/server/ai/services/lire-etiquette";
import { lireFichierTarifs } from "@/server/import/lire-fichier-tarifs";
import {
  ajouterDevisRecu,
  ajouterPrixAchat,
  augmenterLesPrix,
  changerPrixAchat,
  creerSociete,
  getDevisRecu,
  getSociete,
  listerSocietes,
  poserTotauxDuDevisRecu,
  prixDeLaSociete,
  remplacerPrixAchat,
  reglerMarge,
  reglerContactSociete,
  reglerMargeSociete,
  retirerDevisRecu,
  retirerPrixAchat,
} from "@/server/repositories/fournisseurs-partenaires";
import { lireAdresseMail, lireMarge, lireMorceauDeMessage, lireTelephone, nomDeLaSociete, nomDuPrix, prixDonneTtc, referenceDuPrix, sourceDuPrixTape, tauxDAchat, UNITES_ACHAT, type RubriqueAchat } from "@/lib/prix-achat";
import { lirePrixEtTva, lireUneHausse, lireUnPrix, type PrixDeLaFeuille } from "@/lib/feuilles-du-taux";
import { peutEtreUneEtiquette, seLitCommeUneEtiquette, seScanneUneEtiquette, sourceDeLEtiquette, UNITE_D_UNE_ETIQUETTE, type EtiquetteLue } from "@/lib/etiquette-lue";
import { getEntreprise } from "@/server/repositories/entreprises";
import { normaliserPourRecherche } from "@/lib/recherche-client";
import { montantLu } from "@/lib/import-tarifs";
import {
  LIGNES_DU_DEVIS_MAX,
  lignesDuTableau,
  rapprocherDuPrix,
  sourceDeLaFactureLue,
  societeReconnue,
  sourceDuDevisLu,
  typeDuFichierRecu,
  type DevisLu,
  type EmetteurLu,
  type LectureDuDevis,
  type PrixConnu,
} from "@/lib/devis-fournisseur-lu";
// Les mêmes bornes qu'un papier de véhicule : un PDF ou une photo de moins de
// 8 Mo. Une seconde liste de formats finirait par diverger de la première.
import { refusDuDocumentVehicule } from "@/lib/vehicules";
import { jourIso, jourNumerique } from "@/lib/jour";
import { achatDeLaFacture, montantSaisi, refusDuTicket, totauxATaper, tvaDuTicket } from "@/lib/achat-tva";
import { estUnIdentifiant } from "@/lib/identifiant";
import { typeDepuisCle } from "@/lib/type-de-fichier";
import { extname } from "node:path";
import { dossierDesTickets } from "@/server/repositories/achats-tva";

// La borne de l'import des tarifs : un tableur plus lourd n'est plus une liste de prix.
const TABLEUR_MAX_OCTETS = 5_000_000;

/**
 * LES GESTES DE « FOURNISSEURS ET PARTENAIRES » — sa planche du 18 et du
 * 19 octobre 2026. **Le patron seul** : ce sont ses prix d'achat et ses marges.
 *
 * Un refus attendu se rend en VALEUR, jamais en exception : le message d'une
 * exception levée ici n'arriverait pas jusqu'à son écran (`AGENTS.md`).
 */

type Refus = { ok: false; raison: string };

async function patron(action: string): Promise<{ ok: true; ctx: Awaited<ReturnType<typeof getCurrentCtx>> } | Refus> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, action);
  } catch {
    return { ok: false, raison: "Seul le patron peut modifier ses fournisseurs et ses partenaires." };
  }
  return { ok: true, ctx };
}

function journaliser(quoi: string, err: unknown) {
  logger.error(quoi, { erreur: err instanceof Error ? err.message : String(err) });
}

export async function creerSocieteAction(rubrique: RubriqueAchat, nom: string): Promise<{ ok: true; id: string } | Refus> {
  const garde = await patron("ajouter un fournisseur ou un partenaire");
  if (!garde.ok) return garde;
  const propre = nomDeLaSociete(nom);
  if (!propre) return { ok: false, raison: "Donnez son nom." };
  if (rubrique !== "fournisseur" && rubrique !== "partenaire") return { ok: false, raison: "Cette rubrique n’existe pas." };
  try {
    const s = await creerSociete(garde.ctx, rubrique, propre);
    declarerLEcriture();
    return { ok: true, id: s.id };
  } catch (err) {
    journaliser("Création d'un fournisseur impossible", err);
    return { ok: false, raison: "La société n’a pas pu être ajoutée. Réessayez." };
  }
}

/** Une des deux marges générales. Vide : plus de marge, la ligne reste à chiffrer. */
export async function reglerMargeGeneraleAction(
  laquelle: "materiel" | "mainOeuvre",
  brut: string
): Promise<{ ok: true; marge: string | null } | Refus> {
  const garde = await patron("régler une marge");
  if (!garde.ok) return garde;
  if (laquelle !== "materiel" && laquelle !== "mainOeuvre") return { ok: false, raison: "Cette marge n’existe pas." };
  const lu = lireMarge(brut);
  if (!lu.ok) return lu;
  try {
    const m = await reglerMarge(garde.ctx, laquelle, lu.marge);
    declarerLEcriture();
    return { ok: true, marge: m[laquelle] };
  } catch (err) {
    journaliser("Réglage d'une marge impossible", err);
    return { ok: false, raison: "La marge n’a pas pu être enregistrée. Réessayez." };
  }
}

/** La marge d'une seule société. Vide : elle reprend la marge générale. */
export async function reglerMargeSocieteAction(id: string, brut: string): Promise<{ ok: true; marge: string | null } | Refus> {
  const garde = await patron("régler la marge d'une société");
  if (!garde.ok) return garde;
  const lu = lireMarge(brut);
  if (!lu.ok) return lu;
  try {
    const s = await reglerMargeSociete(garde.ctx, id, lu.marge);
    if (!s) return { ok: false, raison: "Cette société n’existe plus." };
    declarerLEcriture();
    return { ok: true, marge: s.marge };
  } catch (err) {
    journaliser("Réglage de la marge d'une société impossible", err);
    return { ok: false, raison: "La marge n’a pas pu être enregistrée. Réessayez." };
  }
}

/**
 * L'adresse mail d'un fournisseur, et le début et la fin de SON message — sa
 * planche du 20 octobre 2026 (`appli/arrosage-prix-par-fournisseur.html`).
 * L'adresse se tape sur sa fiche, le message sous la liste du plan ; tous deux
 * se gardent pour les prochaines fois. Un champ absent ne bouge pas.
 */
export async function reglerContactAction(
  id: string,
  champs: { email?: string; telephone?: string; debut?: string; fin?: string }
): Promise<{ ok: true; email: string | null; telephone: string | null; debut: string | null; fin: string | null } | Refus> {
  const garde = await patron("régler l'adresse ou le message d'un fournisseur");
  if (!garde.ok) return garde;
  const aRegler: { email?: string | null; telephone?: string | null; debutMail?: string | null; finMail?: string | null } = {};
  if (typeof champs.email === "string") {
    const lu = lireAdresseMail(champs.email);
    if (!lu.ok) return lu;
    aRegler.email = lu.email;
  }
  if (typeof champs.telephone === "string") {
    const lu = lireTelephone(champs.telephone);
    if (!lu.ok) return lu;
    aRegler.telephone = lu.telephone;
  }
  if (typeof champs.debut === "string") aRegler.debutMail = lireMorceauDeMessage(champs.debut);
  if (typeof champs.fin === "string") aRegler.finMail = lireMorceauDeMessage(champs.fin);
  try {
    const avant = await getSociete(garde.ctx, id);
    if (!avant || avant.rubrique !== "fournisseur") return { ok: false, raison: "Ce fournisseur n’existe plus." };
    const s = await reglerContactSociete(garde.ctx, avant.id, aRegler);
    if (!s) return { ok: false, raison: "Ce fournisseur n’existe plus." };
    declarerLEcriture();
    return { ok: true, email: s.email, telephone: s.telephone, debut: s.debutMail, fin: s.finMail };
  } catch (err) {
    journaliser("Réglage du contact d'un fournisseur impossible", err);
    // Dire CE qui n'a pas tenu : sa fiche n'envoie que l'adresse, la liste du
    // plan d'arrosage que le début ou la fin du message. « Ce n'a pas pu être
    // enregistré » n'était pas une phrase (planche du 26 octobre 2026).
    const quoi =
      typeof champs.email === "string"
        ? "L’adresse n’a pas pu être enregistrée"
        : typeof champs.telephone === "string"
          ? "Le téléphone n’a pas pu être enregistré"
          : "Le message n’a pas pu être enregistré";
    return { ok: false, raison: `${quoi}. Réessayez.` };
  }
}

const aujourdhui = () => jourNumerique(jourIso(new Date()));

export async function ajouterPrixAction(
  societeId: string,
  ligne: { nom: string; unite: string; prix: string }
): Promise<{ ok: true } | Refus> {
  const garde = await patron("ajouter un prix d'achat");
  if (!garde.ok) return garde;
  const nom = nomDuPrix(ligne.nom);
  // **La règle du prix lu sur un devis** (`lireUnMontantTape`, par `lireUnPrix`, que la feuille d’un prix lit aussi), et aucune
  // autre : une seconde règle prenait 0,00 €, que le chiffrage aurait proposé
  // comme le moins cher, et refusait « 8 € » (16 décembre 2026). Et le refus
  // dit pourquoi (17 décembre 2026) : « -50 » s'entendait répondre « Tapez son
  // prix hors taxes » par qui venait de le taper.
  if (!nom) return { ok: false, raison: "Donnez son nom." };
  const lu = lireUnPrix(ligne.prix);
  if ("refus" in lu) return { ok: false, raison: lu.refus };
  const prixHt = lu.valeur;
  try {
    const s = await getSociete(garde.ctx, societeId);
    if (!s) return { ok: false, raison: "Cette société n’existe plus." };
    if (!UNITES_ACHAT[s.rubrique].includes(ligne.unite)) return { ok: false, raison: "Choisissez son unité." };
    // Sans TVA : la ligne dit « TVA à donner », et se touche pour la donner (sa planche du 28 décembre 2026).
    await ajouterPrixAchat(garde.ctx, s.id, { nom, unite: ligne.unite, prixHt, tauxTva: null, source: sourceDuPrixTape(jourIso(new Date())) });
    declarerLEcriture();
    return { ok: true };
  } catch (err) {
    journaliser("Ajout d'un prix d'achat impossible", err);
    return { ok: false, raison: "Le prix n’a pas pu être enregistré. Réessayez." };
  }
}

export async function retirerPrixAction(id: string): Promise<{ ok: true } | Refus> {
  const garde = await patron("retirer un prix d'achat");
  if (!garde.ok) return garde;
  try {
    if (!(await retirerPrixAchat(garde.ctx, id))) return { ok: false, raison: "Ce prix n’existe plus." };
    declarerLEcriture();
    return { ok: true };
  } catch (err) {
    journaliser("Retrait d'un prix d'achat impossible", err);
    return { ok: false, raison: "Le prix n’a pas pu être retiré. Réessayez." };
  }
}

/**
 * Changer un prix en touchant sa ligne (sa planche du 27 décembre 2026), et sa
 * TVA sur la même feuille (celle du 28 décembre). Le montant se relit par la
 * règle d'un prix tapé (`lireUnMontantTape`), et le même refus se dit qu'à
 * l'ajout ; le taux, par celle d'un taux lu (`tauxDAchat`). `taux` `null` :
 * aucune pastille touchée, celui du prix reste. Un prix donné TTC (une
 * étiquette) arrive avec son TTC, que la feuille garde tant qu'il ne tape
 * rien : son hors taxes s'en retire à la TVA touchée (`lirePrixEtTva`).
 */
export async function changerPrixAction(id: string, prix: PrixDeLaFeuille, taux: string | null): Promise<{ ok: true; change: boolean } | Refus> {
  const garde = await patron("changer un prix d'achat");
  if (!garde.ok) return garde;
  const lu = lirePrixEtTva(prix, taux);
  if ("refus" in lu) return { ok: false, raison: lu.refus };
  if (!estUnIdentifiant(id)) return { ok: false, raison: "Ce prix n’existe plus." };
  try {
    const r = await changerPrixAchat(garde.ctx, id, lu, sourceDuPrixTape(jourIso(new Date())));
    if (!r) return { ok: false, raison: "Ce prix n’existe plus." };
    if (r.change) declarerLEcriture();
    return { ok: true, change: r.change };
  } catch (err) {
    journaliser("Changement d'un prix d'achat impossible", err);
    return { ok: false, raison: "Le prix n’a pas pu être changé. Réessayez." };
  }
}

/**
 * Augmenter tous ses prix chez une société, ceux qu'il a vus à l'écran
 * (`augmenterLesPrix`). Le taux se relit par la lecture de la feuille
 * (`lireUneHausse`) : une requête forgée entend le même refus.
 */
export async function augmenterLesPrixAction(
  societeId: string,
  ids: readonly string[],
  taux: string
): Promise<{ ok: true; augmentes: number } | Refus> {
  const garde = await patron("augmenter ses prix d'achat");
  if (!garde.ok) return garde;
  const lu = lireUneHausse(taux);
  if ("refus" in lu) return { ok: false, raison: lu.refus };
  if (!estUnIdentifiant(societeId)) return { ok: false, raison: "Cette société n’existe plus." };
  if (!Array.isArray(ids) || ids.length > LIGNES_DU_DEVIS_MAX || !ids.every((id) => estUnIdentifiant(id))) {
    return { ok: false, raison: "Ces prix ne se lisent pas. Rechargez l’écran." };
  }
  try {
    const n = await augmenterLesPrix(garde.ctx, societeId, ids, lu.valeur, jourIso(new Date()));
    if (n === undefined) return { ok: false, raison: "Cette société n’existe plus." };
    if (n > 0) declarerLEcriture();
    return { ok: true, augmentes: n };
  } catch (err) {
    journaliser("Hausse des prix d'achat impossible", err);
    return { ok: false, raison: "Les prix n’ont pas pu être augmentés. Réessayez." };
  }
}

/**
 * Une photo prête, lue comme une étiquette, celle d'une plante en pépinière
 * (sa planche du 27 décembre 2026, choix A). **Rien ne se garde** : ni la
 * photo, ni un devis (« ça me va »). Sans lecture, sa raison, que l'écran dit,
 * comme `lireLeFichier` : rien n'est levé, sans quoi un devis lu en même temps
 * (`lireCeQuiArrive`) tomberait avec elle.
 */
async function lireLaPhotoDeLEtiquette(octets: Buffer, mimeType: string): Promise<{ ok: true; etiquette: EtiquetteLue } | Refus> {
  try {
    const [photo] = await morceauxALire({ octets, mimeType, redressee: false });
    const lu = await lireEtiquette(photo);
    if (!lu.ok) logger.warn("Lecture d'une étiquette refusée", { raison: lu.raison });
    return lu;
  } catch (err) {
    journaliser("Lecture d'une étiquette impossible", err);
    return { ok: false, raison: "L’étiquette n’a pas pu être lue. Réessayez." };
  }
}

/**
 * L'article d'une étiquette lue entre dans ses prix, **au prix qu'il a tapé**
 * (choix A), ou **à celui de l'étiquette touché**, ramené à sa TVA, son TTC
 * gardé (sa réponse « Il faut la A » du 29 décembre 2026), et à la TVA qu'il
 * a touchée (sa planche du 28 décembre 2026 : une étiquette n'en imprime
 * aucune). Il passe par la règle des lignes d'un
 * devis (`prendreLesLignes`) : la même référence ou le même nom remplace le
 * prix d'avant, barré ; sinon il s'ajoute. Une plante se compte à la pièce.
 * `taux` `null` : aucune pastille touchée, la ligne dira « TVA à donner ».
 *
 * **Chez un fournisseur qu'il n'a pas encore** (`{ nouveau }`, la porte de la
 * liste, sa planche du 28 décembre 2026) : la société ne naît qu'avec ce
 * premier prix, tout relu avant, comme un devis rangé depuis la liste
 * (`rangerLeDevisLuAction`) ; « Annuler » ne laisse rien.
 */
export async function ajouterLEtiquetteAction(
  chez: string | { nouveau: string },
  etiquette: { nom: string | null; reference: string | null },
  prix: PrixDeLaFeuille,
  taux: string | null
): Promise<{ ok: true; societeId: string } | Refus> {
  const garde = await patron("ajouter le prix d'une étiquette");
  if (!garde.ok) return garde;
  let chezQui: { id: string } | { nouveau: string };
  if (typeof chez === "string") chezQui = { id: chez };
  else {
    const nouveau = nomDeLaSociete(chez.nouveau);
    if (!nouveau) return { ok: false, raison: "Donnez le nom du fournisseur." };
    chezQui = { nouveau };
  }
  const nom = nomDuPrix(etiquette.nom);
  if (!nom) return { ok: false, raison: "Donnez son nom." };
  const lu = lirePrixEtTva(prix, taux);
  if ("refus" in lu) return { ok: false, raison: lu.refus };
  try {
    const societe = "id" in chezQui ? await getSociete(garde.ctx, chezQui.id) : await creerSociete(garde.ctx, "fournisseur", chezQui.nouveau);
    if (!societe) return { ok: false, raison: "Cette société n’existe plus." };
    if (!seScanneUneEtiquette(societe.rubrique)) return { ok: false, raison: "Une étiquette se scanne chez un fournisseur." };
    const reference = referenceDuPrix(etiquette.reference);
    await prendreLesLignes(
      garde.ctx,
      { source: sourceDeLEtiquette(reference, jourIso(new Date())), devisRecuId: null },
      societe,
      [{ designation: nom, reference, unite: UNITE_D_UNE_ETIQUETTE, ...lu }]
    );
    declarerLEcriture();
    return { ok: true, societeId: societe.id };
  } catch (err) {
    journaliser("Ajout du prix d'une étiquette impossible", err);
    return { ok: false, raison: "Le prix n’a pas pu être enregistré. Réessayez." };
  }
}

/** Retirer un devis reçu de sa fiche, une facture jamais (`retirerDevisRecu` dit pourquoi). */
export async function retirerDevisRecuAction(id: string): Promise<{ ok: true } | Refus> {
  const garde = await patron("retirer un devis reçu");
  if (!garde.ok) return garde;
  if (!estUnIdentifiant(id)) return { ok: false, raison: "Ce devis n’existe plus." };
  try {
    if (!(await retirerDevisRecu(garde.ctx, id))) return { ok: false, raison: "Ce devis n’existe plus." };
    declarerLEcriture();
    return { ok: true };
  } catch (err) {
    journaliser("Retrait d'un devis reçu impossible", err);
    return { ok: false, raison: "Le devis n’a pas pu être retiré. Réessayez." };
  }
}

/**
 * Le fichier reçu, vérifié comme tout fichier qui entre : un tableur se lit
 * AVANT d'être gardé (celui que la règle des tarifs ne sait pas ouvrir est
 * refusé avec sa raison, plutôt que rangé illisible) ; une photo passe la
 * porte commune (signature vérifiée, position GPS retirée) ; un PDF est relu.
 * Le dépôt dans une fiche et le dépôt depuis la liste passent ici l'un et
 * l'autre : une seule porte pour un même fichier.
 */
type FichierPret = {
  octets: Buffer;
  extension: string;
  mimeRange: string;
  nature: "photo" | "pdf" | "tableur";
  nomDuFichier: string;
  /** Ce que la règle des tarifs a lu d'un tableur ; `null` pour une photo ou un PDF, que lit l'IA. */
  luDuTableur: DevisLu | null;
};

async function preparerLeFichier(
  fichier: unknown,
  genre: "devis" | "facture",
  rubrique: RubriqueAchat,
  entrepriseId: string
): Promise<{ ok: true; pret: FichierPret } | Refus> {
  if (!(fichier instanceof File)) return { ok: false, raison: "Aucun fichier reçu." };
  const mime = fichier.type.split(";")[0].trim().toLowerCase();
  // Un CSV n'a pas de type sûr (« text/csv », « application/vnd.ms-excel »,
  // ou rien du tout depuis un iPhone) : tout ce qui n'est ni un PDF ni une
  // image va à la règle des tarifs, qui reconnaît le fichier à son CONTENU.
  const estTableur = mime !== "application/pdf" && !mime.startsWith("image/");
  if (estTableur) {
    if (fichier.size === 0) return { ok: false, raison: "Ce fichier est vide." };
    if (fichier.size > TABLEUR_MAX_OCTETS) return { ok: false, raison: "Ce fichier dépasse 5 Mo. Prenez-en un plus léger." };
  } else {
    const refus = refusDuDocumentVehicule(mime, fichier.size);
    if (refus) return { ok: false, raison: refus };
  }
  const limite = await verifierLimite(`televersement:${entrepriseId}`, LIMITES.televersementFichier);
  if (!limite.autorise) return { ok: false, raison: limite.message };

  let pret: FichierPret;
  if (estTableur) {
    const brut = new Uint8Array(await fichier.arrayBuffer());
    const lecture = lireFichierTarifs(fichier.name, brut);
    if (lecture.statut === "refuse") return { ok: false, raison: lecture.raison };
    const extension = lecture.format === "excel" ? ".xlsx" : ".csv";
    pret = {
      octets: Buffer.from(brut),
      extension,
      mimeRange: typeDuFichierRecu(`f${extension}`)?.type ?? "application/octet-stream",
      nature: "tableur",
      nomDuFichier: fichier.name.slice(0, 160),
      luDuTableur: lignesDuTableau(lecture.lecture, rubrique),
    };
  } else if (mime === "application/pdf") {
    const brut = new Uint8Array(await fichier.arrayBuffer());
    // Aucun plafond de pages (`null`) : un devis de cinq pages était refusé
    // avec « une attestation en tient une ou deux » (16 décembre 2026,
    // `test-fournisseurs-devis-e2e.ts`). Les 8 Mo du fichier bornent déjà tout.
    const refusPdf = await refusDuPdfDepose(brut, null);
    if (refusPdf) return { ok: false, raison: refusPdf };
    pret = { octets: Buffer.from(brut), extension: ".pdf", mimeRange: mime, nature: "pdf", nomDuFichier: fichier.name.slice(0, 160), luDuTableur: null };
  } else {
    const prete = await preparerPhotoEntrante(fichier, genre === "facture" ? "facture reçue" : "devis reçu");
    if (!prete.ok) return { ok: false, raison: prete.raison };
    pret = {
      octets: Buffer.from(prete.photo.octets),
      extension: prete.photo.extension,
      mimeRange: prete.photo.mimeType,
      nature: "photo",
      nomDuFichier: fichier.name.slice(0, 160),
      luDuTableur: null,
    };
  }
  if (!typeDuFichierRecu(`f${pret.extension}`)) return { ok: false, raison: "Ce format ne se lit pas. Choisissez un PDF, une photo ou un fichier Excel." };
  return { ok: true, pret };
}

/**
 * Ce qui se lit du fichier : le tableur par la règle des tarifs, le reste par
 * l'IA. Rien n'est levé : sans lecture, sa raison, que l'écran dit (sa capture
 * du 26 décembre 2026, `prixAProposer`). Elle était jetée ici, et un compte
 * sans crédit passait pour un papier sans prix.
 */
async function lireLeFichier(pret: FichierPret, rubrique: RubriqueAchat): Promise<LectureDuDevis> {
  if (pret.luDuTableur) return { ok: true, devis: pret.luDuTableur };
  try {
    const lu = await lireDevisFournisseur(await morceauxALire({ octets: pret.octets, mimeType: pret.mimeRange, redressee: false }), rubrique);
    if (!lu.ok) logger.warn("Lecture d'un devis reçu refusée", { raison: lu.raison });
    return lu;
  } catch (err) {
    journaliser("Lecture d'un devis reçu impossible", err);
    return { ok: false, raison: "Le document n’a pas pu être lu. Réessayez." };
  }
}

/**
 * CE QUI ARRIVE PAR UNE PORTE, LU : un devis, une facture, ou l'étiquette
 * d'une plante. Sa règle du 28 décembre 2026 : *« Peu importe par quelle porte
 * je passe, il doit pouvoir reconnaître et enregistrer un devis [ou] une
 * étiquette »*. « Scanner une étiquette » ne lisait qu'une étiquette, et un
 * devis photographié par là devenait le nom d'une plante ; « Importer un
 * fichier » lisait tout comme un devis.
 *
 * La lecture du devis dit ce qu'est la photo, et sans elle la porte
 * (`seLitCommeUneEtiquette`). Par le scan, l'étiquette est l'attendue : sa
 * lecture part en même temps, sans quoi chaque étiquette attendrait deux
 * lectures l'une après l'autre, et il les scanne à la file. Par une autre
 * porte, le devis est l'attendu : l'étiquette ne se lit que reconnue, et un
 * devis ne coûte qu'une lecture. Ailleurs (un PDF, un tableur, un
 * partenaire), aucune étiquette ne se lit.
 */
async function lireCeQuiArrive(
  pret: FichierPret,
  rubrique: RubriqueAchat,
  parLeScan: boolean
): Promise<{ lecture: LectureDuDevis } | { etiquette: { ok: true; etiquette: EtiquetteLue } | Refus }> {
  const etiquette = () => lireLaPhotoDeLEtiquette(pret.octets, pret.mimeRange);
  if (parLeScan && peutEtreUneEtiquette(pret.nature, rubrique)) {
    const [lecture, lue] = await Promise.all([lireLeFichier(pret, rubrique), etiquette()]);
    return seLitCommeUneEtiquette(lecture, pret.nature, rubrique, true) ? { etiquette: lue } : { lecture };
  }
  const lecture = await lireLeFichier(pret, rubrique);
  return seLitCommeUneEtiquette(lecture, pret.nature, rubrique, parLeScan) ? { etiquette: await etiquette() } : { lecture };
}

async function garderLeFichier(
  ctx: Awaited<ReturnType<typeof getCurrentCtx>>,
  societeId: string,
  pret: FichierPret,
  nomDonne: unknown,
  genre: "devis" | "facture"
) {
  const objet = await enregistrerObjet(`entreprises/${ctx.entrepriseId}/devis-recus`, pret.octets, pret.extension, pret.mimeRange);
  const nom =
    nomDeLaSociete(nomDonne) ?? `${genre === "facture" ? "Facture" : "Devis"} du ${aujourdhui()}`;
  return ajouterDevisRecu(ctx, societeId, {
    nom,
    fichierCle: objet.storageKey,
    fichierNom: pret.nature === "photo" ? null : pret.nomDuFichier,
    nature: pret.nature,
    genre,
  });
}

/**
 * GARDER UN DEVIS OU UNE FACTURE REÇUS — une photo, un PDF, ou un fichier Excel
 * ou CSV (sa demande du 23 octobre 2026), nommé. Le fichier est rangé dès qu'il
 * est lu ; ce qu'Atlas y LIT est seulement rendu à l'écran.
 * **Aucun prix n'est écrit avant son accord** (`accepterLignesDuDevisAction`),
 * comme `ImportTarifs.tsx`.
 *
 * La lecture ne fait jamais échouer le dépôt : sans elle, le document est gardé
 * et les prix se tapent à la main.
 *
 * **Sauf l'étiquette d'une plante** (sa capture du 28 décembre 2026) : la photo
 * du photinia importée depuis sa photothèque était gardée sous « Devis », et
 * l'écran disait « 1 ligne laissée de côté », faute du prix hors taxes qu'une
 * étiquette n'imprime pas. Reconnue par la lecture, chez un fournisseur, elle
 * rend ce que porte l'étiquette et rien ne se garde (son choix A du
 * 27 décembre 2026, `etiquette-lue.ts`). C'est pourquoi le fichier se range
 * après sa lecture, et non avant. « Scanner une étiquette » est l'une de ces
 * portes : un devis photographié par là se garde comme un devis
 * (`lireCeQuiArrive`).
 */
export async function deposerDevisRecuAction(
  formData: FormData
): Promise<{ ok: true; devisId: string; lecture: LectureDuDevis } | { ok: true; etiquette: EtiquetteLue } | Refus> {
  const garde = await patron("garder un devis ou une facture reçus");
  if (!garde.ok) return garde;
  const { ctx } = garde;
  try {
    const societeId = formData.get("societeId");
    const genre = formData.get("genre") === "facture" ? "facture" : "devis";
    if (typeof societeId !== "string") return { ok: false, raison: "Cette société n’existe plus." };
    const societe = await getSociete(ctx, societeId);
    if (!societe) return { ok: false, raison: "Cette société n’existe plus." };
    const prep = await preparerLeFichier(formData.get("fichier"), genre, societe.rubrique, ctx.entrepriseId);
    if (!prep.ok) return prep;
    // La porte ne décide que si la lecture ne dit pas ce qu'est la photo (`seLitCommeUneEtiquette`).
    const arrive = await lireCeQuiArrive(prep.pret, societe.rubrique, formData.get("porte") === "scan");
    if ("etiquette" in arrive) return arrive.etiquette;
    const { lecture } = arrive;
    const devis = await garderLeFichier(ctx, societe.id, prep.pret, formData.get("nom"), genre);
    const lu = lecture.ok ? lecture.devis : null;
    // Les totaux se gardent sur la facture même s'il ne prend aucun prix : ils
    // disent ce qu'il a payé, à côté du fichier. Les deux lus, elle entre aux
    // achats avec une copie de son fichier parmi les tickets
    // (`entrerLaFactureAuxAchats`) ; un tableur n'est pas une pièce qui se montre.
    if (genre === "facture" && lu && (lu.totalHt !== null || lu.totalTtc !== null)) {
      const piece =
        achatDeLaFacture(lu, societe.rubrique) && prep.pret.nature !== "tableur"
          ? (await enregistrerObjet(dossierDesTickets(ctx.entrepriseId), prep.pret.octets, prep.pret.extension, prep.pret.mimeRange)).storageKey
          : null;
      await poserTotauxDuDevisRecu(ctx, devis.id, { totalHt: lu.totalHt, totalTtc: lu.totalTtc }, piece);
    }
    declarerLEcriture();
    return { ok: true, devisId: devis.id, lecture };
  } catch (err) {
    journaliser("Dépôt d'un devis reçu impossible", err);
    return { ok: false, raison: "Le document n’a pas pu être gardé. Réessayez." };
  }
}

/**
 * TAPER LES TOTAUX D'UNE FACTURE ILLISIBLE — son choix du 22 décembre 2026
 * (`appli/soignee/sans-banque-quatre-choix.html`, « Facture illisible ») :
 * déposée sans totaux lus, elle n'entrait nulle part. Tapés sur la feuille d'un
 * achat (son total, son taux, sa TVA), ils se posent comme des totaux lus
 * (`poserTotauxDuDevisRecu`) : elle entre à Ma TVA et au dossier, comme une
 * facture lue, par la même règle (`achatDeLaFacture`).
 *
 * Les nombres se relisent par la règle de la feuille (`refusDuTicket`,
 * `tvaDuTicket`) : une requête forgée entend la même phrase. Une facture sans
 * TVA n'y entre pas plus qu'une facture lue sans TVA : rien ne dit si elle est
 * autoliquidée ou en franchise, et Ma TVA le demande.
 */
export async function taperLesTotauxAction(factureId: string, formData: FormData): Promise<{ ok: true } | Refus> {
  const garde = await patron("taper les totaux d'une facture reçue");
  if (!garde.ok) return garde;
  const { ctx } = garde;
  if (!estUnIdentifiant(factureId)) return { ok: false, raison: "Cette facture n’existe plus." };
  const champs = { ttc: String(formData.get("totalTtc") ?? ""), taux: String(formData.get("tauxTva") ?? ""), tva: String(formData.get("tvaTicket") ?? "") };
  const refus = refusDuTicket(champs);
  if (refus) return { ok: false, raison: refus };
  const totalTtc = montantSaisi(champs.ttc);
  const tva = tvaDuTicket(champs.tva, totalTtc);
  if (totalTtc === null || tva === null) return { ok: false, raison: "Il manque le total de la facture." };
  const totaux = { totalHt: ((Math.round(totalTtc * 100) - Math.round(tva * 100)) / 100).toFixed(2), totalTtc: totalTtc.toFixed(2) };
  try {
    const facture = await getDevisRecu(ctx, factureId);
    const societe = facture ? await getSociete(ctx, facture.societeId) : undefined;
    if (!facture || !societe || facture.genre !== "facture") return { ok: false, raison: "Cette facture n’existe plus." };
    if (!totauxATaper(facture)) return { ok: false, raison: "Ses totaux sont déjà connus." };
    if (!achatDeLaFacture(totaux, societe.rubrique)) {
      return { ok: false, raison: tva === 0 ? "Une facture sans TVA se note dans Ma TVA, où l’autoliquidation se choisit." : "Cette TVA dépasse le total de la facture." };
    }
    // Sa pièce est une copie de son fichier parmi les tickets, comme au dépôt
    // (`entrerLaFactureAuxAchats` dit pourquoi elle ne se partage pas).
    const copie = await enregistrerObjet(dossierDesTickets(ctx.entrepriseId), await lireObjet(facture.fichierCle), extname(facture.fichierCle), typeDepuisCle(facture.fichierCle));
    const pose = await poserTotauxDuDevisRecu(ctx, facture.id, totaux, copie.storageKey);
    if (!pose.ok) {
      // Aucun achat n'est né : la copie de son fichier n'est à personne.
      await supprimerObjet(copie.storageKey);
      return pose;
    }
    declarerLEcriture();
    return { ok: true };
  } catch (err) {
    journaliser("Totaux tapés d'une facture reçue impossibles à enregistrer", err);
    return { ok: false, raison: "Les totaux n’ont pas pu être enregistrés. Réessayez." };
  }
}

/**
 * Une ligne à prendre ; son taux, `null` ou absent, ne se lit pas
 * (`tauxDAchat`). `prixTtc` : le TTC qu'il a donné (une étiquette), d'où le
 * hors taxes se tire.
 */
type LigneAPrendre = { designation: string; reference?: string | null; unite: string; prixHt: string; tauxTva?: string | null; prixTtc?: string | null };

/** D'où viennent les prix d'un devis ou d'une facture : « Lu sur le devis … », et le document qui les emporte s'il se retire. */
function origineDuDocument(devis: { id: string; nom: string; recuLe: string; genre: "devis" | "facture" }) {
  const lu = devis.genre === "facture" ? sourceDeLaFactureLue : sourceDuDevisLu;
  return { source: lu(devis.nom, devis.recuLe), releveLe: devis.recuLe, devisRecuId: devis.id };
}

const TROP_DE_PRIX: Refus = { ok: false, raison: `Pas plus de ${LIGNES_DU_DEVIS_MAX} prix à la fois. Déposez ce document en plusieurs fois.` };

/**
 * Ce qu'il a accepté d'un devis ou d'une facture lus passe dans ses prix, la
 * partie « Prix » de la fiche (et non « Mes prix », l'écran de ses grilles de
 * vente).
 * **Rien n'est repris du navigateur sans être relu** : nom, unité et prix se
 * revalident ici, et la société est celle du document, jamais une autre.
 *
 * **Un devis ou une facture REMPLACE le prix qu'il confirme ou corrige** : le
 * dernier document reçu dit le prix du moment. Le rapprochement se refait ici,
 * sur les prix en base, avec la règle qui a dessiné l'écran
 * (`rapprocherDuPrix`) : un prix remplacé est celui qu'il a vu barré.
 *
 * Jusqu'au 16 décembre 2026, seule la facture remplaçait ; un devis ajoutait,
 * et deux prix du même article cohabitaient, le chiffrage proposant le moins
 * cher, parfois le plus vieux. Sa réponse : *« un devis avec de nouveaux prix
 * remplace l'ancien »*.
 */
async function prendreLesLignes(
  ctx: Awaited<ReturnType<typeof getCurrentCtx>>,
  origine: { source: string; releveLe?: string; devisRecuId: string | null },
  societe: { id: string; rubrique: RubriqueAchat },
  lignes: readonly LigneAPrendre[]
): Promise<{ ajoutes: number; refuses: number }> {
  let connus: PrixConnu[] = await prixDeLaSociete(ctx, societe.id);
  let ajoutes = 0;
  let refuses = 0;
  for (const l of lignes) {
    const nom = nomDuPrix(l.designation);
    // Relu comme à la lecture du devis : un taux venu du navigateur qui
    // n'est pas des siens ne s'écrit pas, la ligne dira « TVA à donner ».
    const tauxTva = tauxDAchat(l.tauxTva);
    // Un TTC donné se relit et redonne son hors taxes ici : celui du
    // navigateur ne s'écrit jamais à côté d'un TTC qui n'est pas le sien.
    const ttcLu = l.prixTtc === undefined || l.prixTtc === null ? null : montantLu(String(l.prixTtc));
    const donne = ttcLu !== null && tauxTva !== null ? prixDonneTtc(ttcLu, tauxTva) : null;
    // La règle qui a lu la ligne la relit ici (`montantLu`) : un prix à zéro
    // venu du navigateur est refusé comme il l'aurait été sur le devis.
    const prixHt = donne === null ? montantLu(String(l.prixHt ?? "")) : donne.prixHt;
    const ttcIllisible = l.prixTtc !== undefined && l.prixTtc !== null && donne === null;
    if (!nom || prixHt === null || ttcIllisible || !UNITES_ACHAT[societe.rubrique].includes(l.unite)) {
      refuses++;
      continue;
    }
    const ligne = {
      nom,
      reference: referenceDuPrix(l.reference),
      unite: l.unite,
      prixHt,
      tauxTva,
      prixTtc: donne === null ? null : donne.prixTtc,
      ...origine,
    };
    const r = rapprocherDuPrix({ designation: nom, reference: ligne.reference, unite: l.unite, prixHt }, connus);
    const ancienId = r.etat !== "nouveau" ? r.ancien.id : null;
    // L'ancien remplacé entre-temps : son remplaçant se remplace ; retiré à la
    // main, il n'y a plus rien à remplacer, et la ligne s'ajoute.
    const pose = (ancienId && (await remplacerPrixAchat(ctx, ancienId, ligne))) || (await ajouterPrixAchat(ctx, societe.id, ligne));
    // Deux lignes du même document pour la même pièce : la seconde remplace
    // la première, jamais un prix déjà retiré.
    connus = [pose, ...connus.filter((p) => p.id !== ancienId)];
    ajoutes++;
  }
  return { ajoutes, refuses };
}

export async function accepterLignesDuDevisAction(
  devisId: string,
  lignes: LigneAPrendre[]
): Promise<{ ok: true; ajoutes: number; refuses: number } | Refus> {
  const garde = await patron("prendre les prix d'un devis reçu");
  if (!garde.ok) return garde;
  if (lignes.length > LIGNES_DU_DEVIS_MAX) return TROP_DE_PRIX;
  try {
    const devis = await getDevisRecu(garde.ctx, devisId);
    if (!devis) return { ok: false, raison: "Ce document n’existe plus." };
    const societe = await getSociete(garde.ctx, devis.societeId);
    if (!societe) return { ok: false, raison: "Cette société n’existe plus." };
    const r = await prendreLesLignes(garde.ctx, origineDuDocument(devis), societe, lignes);
    declarerLEcriture();
    return { ok: true, ...r };
  } catch (err) {
    journaliser("Prise des prix d'un devis reçu impossible", err);
    return { ok: false, raison: "Les prix n’ont pas pu être enregistrés. Réessayez." };
  }
}

// ── Un devis déposé sans choisir la société ────────────────────────────────
//
// Sa planche du 19 novembre 2026 (`appli/fournisseur-depuis-son-devis.html`),
// codée le 20 sur son « oui » : depuis la liste, il prend un devis en photo
// sans choisir le fournisseur. Cause lit son nom, son mail, son téléphone et
// ses prix ; nouveau, sa fiche se propose préremplie ; déjà chez lui, la
// sienne se complète. **En deux temps, et rien n'est gardé au premier** : lire
// ne range ni le fichier ni la société, ranger se fait sur son appui, avec le
// même fichier renvoyé. « Ne rien créer » ne laisse donc aucune trace.

export type SocieteProposee = { id: string; nom: string; email: string | null; telephone: string | null };

/**
 * L'en-tête lu, sans ce qui est à lui : un modèle qui recopierait le nom de
 * l'artisan (le destinataire, imprimé lui aussi) lui ferait créer sa propre
 * entreprise comme fournisseur.
 */
function pasLuiMeme(e: EmetteurLu | null, sonNom: string | null): EmetteurLu | null {
  if (!e?.nom || !sonNom) return e;
  if (normaliserPourRecherche(e.nom) !== normaliserPourRecherche(sonNom)) return e;
  return e.email === null && e.telephone === null ? null : { ...e, nom: null };
}

/**
 * Lire ce qu'il dépose depuis la liste, sans avoir choisi la société : un
 * devis, ou l'étiquette d'une plante. **L'étiquette se lit ici aussi** (sa
 * règle du 28 décembre 2026, *« peu importe par quelle porte »*, et sa planche
 * du même jour) : reconnue par la lecture du devis, elle se lit à son tour,
 * et revient avec ses fournisseurs, pour qu'il dise chez lequel elle entre.
 * Rien ne se garde : ni la photo, ni une société.
 */
export async function lireUnDevisSansSocieteAction(formData: FormData): Promise<
  | { ok: true; lecture: LectureDuDevis; emetteur: EmetteurLu | null; reconnue: SocieteProposee | null; siennes: SocieteProposee[] }
  | { ok: true; etiquette: EtiquetteLue; siennes: SocieteProposee[] }
  | Refus
> {
  const garde = await patron("lire un devis reçu");
  if (!garde.ok) return garde;
  const { ctx } = garde;
  const rubrique: RubriqueAchat = formData.get("rubrique") === "partenaire" ? "partenaire" : "fournisseur";
  try {
    const prep = await preparerLeFichier(formData.get("fichier"), "devis", rubrique, ctx.entrepriseId);
    if (!prep.ok) return prep;
    const [lecture, entreprise, societes] = await Promise.all([lireLeFichier(prep.pret, rubrique), getEntreprise(ctx), listerSocietes(ctx, rubrique)]);
    const siennes = societes.map((x) => ({ id: x.id, nom: x.nom, email: x.email, telephone: x.telephone }));
    // Rangée comme un devis, elle deviendrait un devis vide chez un fournisseur
    // créé de son passeport de plante : la même étiquette que sa capture du
    // 28 décembre. La porte n'est pas le scan : la lecture seule la reconnaît.
    if (seLitCommeUneEtiquette(lecture, prep.pret.nature, rubrique, false)) {
      const lue = await lireLaPhotoDeLEtiquette(prep.pret.octets, prep.pret.mimeRange);
      return lue.ok ? { ok: true, etiquette: lue.etiquette, siennes } : lue;
    }
    const emetteur = pasLuiMeme(lecture.ok ? lecture.devis.emetteur : null, entreprise?.nom ?? null);
    return { ok: true, lecture, emetteur, reconnue: societeReconnue(emetteur, siennes), siennes };
  } catch (err) {
    journaliser("Lecture d'un devis sans société impossible", err);
    return { ok: false, raison: "Le devis n’a pas pu être lu. Réessayez." };
  }
}

/**
 * Ranger le devis lu, sur son appui : chez la société choisie (dont le mail et
 * le téléphone qui manquaient se complètent, jamais ne s'écrasent), ou chez
 * une société créée de ce qu'il a relu. Puis les prix cochés, par la même
 * règle que la fiche (`prendreLesLignes`).
 */
export async function rangerLeDevisLuAction(
  formData: FormData
): Promise<{ ok: true; societeId: string; ajoutes: number; refuses: number } | Refus> {
  const garde = await patron("ranger un devis reçu");
  if (!garde.ok) return garde;
  const { ctx } = garde;
  const rubrique: RubriqueAchat = formData.get("rubrique") === "partenaire" ? "partenaire" : "fournisseur";
  const texte = (cle: string) => {
    const v = formData.get(cle);
    return typeof v === "string" ? v : "";
  };
  let lignes: LigneAPrendre[];
  try {
    const brutes: unknown = JSON.parse(texte("lignes") || "[]");
    lignes = Array.isArray(brutes) ? (brutes as LigneAPrendre[]) : [];
  } catch (err) {
    journaliser("Lignes d'un devis lu illisibles", err);
    return { ok: false, raison: "Les prix cochés ne se lisent pas. Rechargez l’écran." };
  }
  if (lignes.length > LIGNES_DU_DEVIS_MAX) return TROP_DE_PRIX;
  const mail = lireAdresseMail(texte("email"));
  if (!mail.ok) return mail;
  const tel = lireTelephone(texte("telephone"));
  if (!tel.ok) return tel;
  try {
    // Le fichier d'abord : refusé, il ne doit laisser derrière lui ni société
    // créée, ni contact complété.
    const prep = await preparerLeFichier(formData.get("fichier"), "devis", rubrique, ctx.entrepriseId);
    if (!prep.ok) return prep;
    let societeId: string;
    const choisie = texte("societeId");
    if (choisie) {
      const s = await getSociete(ctx, choisie);
      if (!s || s.rubrique !== rubrique) return { ok: false, raison: "Cette société n’existe plus. Rechargez l’écran." };
      const manquants: { email?: string | null; telephone?: string | null } = {};
      if (s.email === null && mail.email) manquants.email = mail.email;
      if (s.telephone === null && tel.telephone) manquants.telephone = tel.telephone;
      if (Object.keys(manquants).length > 0) await reglerContactSociete(ctx, s.id, manquants);
      societeId = s.id;
    } else {
      const nom = nomDeLaSociete(texte("nom"));
      if (!nom) return { ok: false, raison: "Donnez son nom." };
      const creee = await creerSociete(ctx, rubrique, nom, { email: mail.email, telephone: tel.telephone });
      societeId = creee.id;
    }
    const devis = await garderLeFichier(ctx, societeId, prep.pret, formData.get("nomDevis"), "devis");
    const r = await prendreLesLignes(ctx, origineDuDocument(devis), { id: societeId, rubrique }, lignes);
    declarerLEcriture();
    return { ok: true, societeId, ...r };
  } catch (err) {
    journaliser("Rangement d'un devis lu impossible", err);
    return { ok: false, raison: "Le devis n’a pas pu être rangé. Réessayez." };
  }
}
