import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import Decimal from "decimal.js";
import { withEntreprise } from "../db/with-entreprise";
import { allureDesDocuments, attestationLue, formatNumeroDe, habillageDesReglages, reconfirmerLeSiret, regimeDuCompte } from "./entreprises";
import { reglagesARegler } from "./allures-documents";
import type { TraceDocument } from "../pdf/document-commun";
import { ecrireNumero, numeroDuDevisSurLePapier, repartChaqueAnnee } from "@/lib/numero-documents";
import { lignesDuDocument } from "@/lib/preparation-devis";
import { formeDuLibelle } from "@/lib/mise-en-forme";
import { lireForme } from "@/lib/tableau-en-cases";
import type { DbOrTx } from "../db/client";
import {
  chantiers,
  clients,
  devis,
  entreprises,
  factures,
  lignesDevis,
  lignesFacture,
  parametresChiffrage,
  acomptesDevis,
  contratsEntretien,
} from "../db/schema";
import { conditionsDepuisEntreprise, type ConditionsLues } from "../../lib/conditions-documents";
import type { AcompteDevis } from "../../lib/acomptes-devis";
import { refusDesReglementsAuDelaDuTotal, type ReglementRecu } from "../../lib/acomptes-facture";
import type { Ctx } from "./context";
import { lireDevisQuiFaitFoi } from "./devis";
import { porterLesAcomptesNotes } from "./paiements-facture";
import { composerFacturePdf, genererPdfFacture, type FacturePdfData } from "../pdf/facture-pdf";
import { composerLePapierAPlacer, type PapierAPlacer } from "./papier-a-placer";
import { fabriquerFactureX, pieceDeLaFacture } from "../pdf/facture-x-pdf";
import { adresseDuClientPourLaPlateforme, deposerDansLaTransaction, marquerLaPlateformeCoupee, plateformePourDeposer } from "./plateforme-facture";
import { transmettreALUrssafDansLaTransaction } from "./avance-immediate";
import type { Refus as RefusDeLaPlateforme } from "../plateformes/api-commune";
import { enregistrerObjet } from "../storage";
import { jourIso, lePlusTot, moisDuPatron } from "../../lib/jour";
import { factureDExemple } from "../../lib/facture-d-exemple";
import { echeanceFacture } from "../../lib/rappels";
import { datesDeLaFactureQuiPart, validerEcheance } from "../../lib/echeance-facture";
import { ALLURE_PAR_DEFAUT, allureDepuisColonnes } from "../../lib/allure-documents";
import { lirePlaces } from "../../lib/places-du-papier";
import { repriseDuDevis } from "../../lib/facture-face-au-devis";
import { factureNeeSansDevis, ligneDuDevis } from "../../lib/bloc-de-la-ligne";
import { estUneLigneARemplir } from "../../lib/ligne-ouverte-devis";
import { ecrituresDuGlisse, poserLaLigneSurLaFacture, type PlaceDansLeDevis } from "../../lib/glisser-une-ligne";
import { pourcentValide, tauxTvaValide, totauxAvecReduction } from "../../lib/reduction-devis";
import { montantDeLaLigne } from "../../lib/montant-de-ligne";
import {
  forfaitDesLignes,
  lireLesLignesDeFactureDuForfait,
  type LigneDeFactureDuForfait,
} from "../../lib/lier-en-forfait";
import { lireLeNombreTape, type CaseDeLigne } from "../../lib/montant-ecrivable";
import { lireUnMontantTape } from "../../lib/import-tarifs";
import { mainDoeuvreApresUnAjout, montantMainDoeuvreValide } from "../../lib/main-doeuvre-devis";
import { montantDeLaMainOeuvre, type LigneDeMainOeuvre } from "../../lib/feuille-main-oeuvre";
import { ongletDepuisJalons } from "../../lib/onglet-chantier";
import { creneauxParChantier } from "./occupation-chantiers";
import { lireLaPose, lireLesCreneaux } from "./creneaux-poses";
import { chantierAFacturer, type ChantierAFacturer } from "../../lib/chantier-a-facturer";
import { ligneDuPassage, ttcDuPassage } from "../../lib/contrats-entretien";
import {
  dansLaPeriode,
  enAttenteDeReglement,
  regimeDeCeQuiEstFacture,
  entreeDeLAcompte,
  entreesDuReleve,
  pourquoiDeLAcompte,
  type Exigibilite,
  type RegimeDeLEntreprise,
  type EntreeReleve,
  pieceDeLAcompte,
  type TvaDeLAcompte,
} from "../../lib/exigibilite-tva";
import { exigibiliteDe, facturesEnAttente, lireFacturesEtAcomptes, lireReglements, methodeDesTauxDans } from "./paiements-facture";
import {
  consigneDuLibelle,
  ibanSansEspace,
  messageNouvelIban,
  modalitesDeLaFacture,
  modalitesDePaiement,
  porteUnAutreIban,
} from "../../lib/modalites-paiement";
import { uniteAdmise } from "../../lib/unite-de-ligne";
import { referenceDuPrix } from "../../lib/prix-achat";
import { arretDeLaFacture, compterLaFranchise, type ArretDuPlafond } from "../../lib/franchise-plafond";
import { chiffresDeLAnnee } from "./franchise-plafond";
import { dateDesTravauxProposee, laFactureOuverteLeTermine } from "../../lib/creneaux-chantier";
import { manquesDeLaFacture, type EmetteurAVerifier, type Manque } from "../../lib/mentions-manquantes";
import { estUneEntreprise, estUnClientPublic, recoitLaFactureElectronique, siretDuClient } from "../../lib/civilite";
import { caseParDefaut, laCaseExiste } from "../../lib/services-a-la-personne";
import { papierServicesALaPersonne, type CaseDuDocument } from "./services-a-la-personne";
import { delaiDePaiement, echeanceMaxJours, referenceChorusLue } from "../../lib/facture-publique";
import { numeroTvaLu, TAUX_SANS_TVA } from "../../lib/autoliquidation";
import { lignesDeLaPiece, sansTva } from "../../lib/franchise-tva";
import {
  facturesEncoreALaTva,
  mettreSansTvaCeQuiNEstPasParti,
  poserLesTauxSansTva,
  rendreLesTaux,
} from "./pieces-sans-tva";
import { avecCivilite, type CiviliteChoisie, type CiviliteClient } from "../../lib/civilite";
import { clientChange, clientDuBrouillon } from "../../lib/client-du-brouillon";
import { categorieDeLaFacture, type CeQueLOnFacture } from "../../lib/cadre-de-facturation";
import { regrouperParPiece, type PieceRegroupee, type Repartition } from "../../lib/tva-par-taux";

// Fin de chantier, facture et TVA — docs/AGENT.md §2.3.
//
// La facture naît du devis : mêmes lignes, mêmes montants. C'est ce qui permet
// à l'écran de confirmation d'être franchissable en un geste quand rien n'a
// bougé — il n'y a rien à ressaisir, seulement à vérifier.
//
// Rappel de §6 : Atlas PRÉPARE la facture, il ne l'émet pas au sens légal.

/** Délai de paiement porté sur la facture, à défaut d'accord particulier. */
const DELAI_PAIEMENT_JOURS = 30;

/**
 * Son délai quand il en a posé un (0 = comptant), 30 jours à défaut ; et
 * jamais plus de 30 jours pour un client public, qui paie dans ce délai
 * (`delaiDePaiement`, 22 octobre 2026).
 */
function echeanceDuDelai(depuis: Date, delaiPaiementJours: number | null, clientPublic: boolean): Date {
  return echeanceFacture(depuis, delaiDePaiement(delaiPaiementJours ?? DELAI_PAIEMENT_JOURS, clientPublic));
}

/**
 * Le taux du document quand il n'a jamais ouvert ses paramètres de chiffrage.
 *
 * **La même valeur que la colonne**, `parametres_chiffrage.taux_tva_defaut`,
 * qui la porte en `DEFAULT '20.00'`. Elle ne sert qu'aux factures directes
 * d'une entreprise dont la ligne de paramètres n'existe pas encore — le devis,
 * lui, passe par `getOuCreerParametresChiffrage`, qui la crée.
 */
const TAUX_TVA_PAR_DEFAUT = "20.00";

// Numérotation atomique, calquée sur celle des devis : le verrou de ligne posé
// par cet UPDATE sérialise les créations concurrentes d'une même entreprise.
// `prochain_numero_facture` est le PROCHAIN numéro libre, pas le dernier pris.
//
// **LE MILLÉSIME N'EST PLUS ÉCRIT EN DUR — correctif du 26 août 2026**, et la
// remise à 1 du 1ᵉʳ janvier se joue DANS l'UPDATE : voir le commentaire jumeau
// de `attribuerNumeroDevis`, qui porte le pourquoi en entier.
//
// **Les deux suites restent distinctes**, et c'est la règle du dessus : mêler
// devis et factures rendrait illisible la numérotation continue qu'attend un
// contrôle. D'où deux colonnes de compteur ET deux colonnes d'année — un devis
// peut partir en décembre et sa facture en janvier.
export async function attribuerNumeroFacture(
  tx: DbOrTx,
  entrepriseId: string,
  maintenant: Date = new Date()
): Promise<string> {
  return attribuerNumero(tx, entrepriseId, "facture", maintenant);
}

/**
 * Le prochain numéro d'une suite qui n'est pas celle des devis : les factures,
 * ou les avoirs (migration 0101).
 *
 * **Une seule écriture du compteur pour les deux suites.** Recopier l'UPDATE
 * pour les avoirs, c'était deux règles de remise à zéro au 1ᵉʳ janvier, et la
 * première correction n'en toucherait qu'une (`CLAUDE.md` §3). Les noms de
 * colonnes viennent d'une table fermée, jamais d'une saisie.
 */
const COMPTEUR = {
  facture: { prochain: sql.raw("prochain_numero_facture"), annee: sql.raw("annee_facture") },
  avoir: { prochain: sql.raw("prochain_numero_avoir"), annee: sql.raw("annee_avoir") },
} as const;

export async function attribuerNumero(
  tx: DbOrTx,
  entrepriseId: string,
  genre: keyof typeof COMPTEUR,
  maintenant: Date = new Date()
): Promise<string> {
  // L'heure réelle, lue chez le patron : lue à l'heure du processus (en UTC
  // sur son espace), une pièce faite le 1er janvier à 0 h 30 prenait un
  // numéro de l'année d'avant. Jamais la date de la pièce : le compteur ne
  // fait qu'avancer, et une pièce datée d'avant (seules les suites en posent)
  // le ferait repartir sur un numéro déjà pris. Les suites fixent l'heure ici.
  const { annee, mois } = moisDuPatron(maintenant);

  const format = await formatNumeroDe(tx, entrepriseId);
  const remise = repartChaqueAnnee(format);
  const { prochain, annee: colonneAnnee } = COMPTEUR[genre];

  const result: unknown = await tx.execute(sql`
    UPDATE entreprise_compteurs
    SET ${prochain} = CASE
          WHEN ${remise} AND ${colonneAnnee} IS DISTINCT FROM ${annee} THEN 2
          ELSE ${prochain} + 1
        END,
        ${colonneAnnee} = ${annee}
    WHERE entreprise_id = ${entrepriseId}
    RETURNING ${prochain} - 1 AS numero
  `);
  const numero = (result as { rows: { numero: number }[] }).rows[0].numero;
  return ecrireNumero(format, genre, { annee, mois, numero });
}

/**
 * CE QU'UNE FACTURE RECOPIE DE SON DEVIS — écrit une fois, appelé deux fois.
 *
 * Ce que le client a accepté : **lui-même, et les prix**. C'est cela, et rien
 * d'autre, qui doit traverser depuis le devis.
 *
 * **Pourquoi une fonction plutôt que deux listes de champs.** La création
 * (`terminerChantier`) et la reprise (`reprendreLeDevisSurLaFacture`) recopient
 * exactement les mêmes colonnes. Deux listes tenues à la main auraient divergé
 * au premier champ ajouté — et le champ oublié, ce serait un prix, une adresse
 * ou un prix accordé absent de la facture (`CLAUDE.md` §3).
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **L'IDENTITÉ DE L'ÉMETTEUR N'EN FAIT PLUS PARTIE — corrigé le 8 septembre
 * 2026, sur sa question.** *« Lorsque l'utilisateur modifie son IBAN dans ses
 * réglages ou le nom de sa société, les infos se modifient automatiquement dans
 * le lien que recevra le client ? »* — puis : *« ne fais pas de pansement, je
 * veux que tu corriges le problème à la racine. »*
 *
 * Elles ne se modifiaient pas, et la racine était ici : la facture recopiait
 * l'identité DU DEVIS, figée le jour du devis. **Un devis de janvier facturé en
 * juin partait avec l'IBAN de janvier** — et si l'artisan avait changé de banque
 * entre-temps, son client virait l'argent sur un compte fermé, sur une facture
 * toute neuve. Le nom de l'entreprise avait le même défaut, en pire : une
 * facture porte alors une raison sociale qui n'existe plus.
 *
 * Une facture n'est pas une copie du devis : c'est une pièce NEUVE, émise
 * aujourd'hui, qui porte l'identité d'aujourd'hui. C'est la règle que suivaient
 * déjà le régime de TVA (migration 0039) et le délai de paiement ; elle vaut
 * désormais pour toute l'identité (`identiteDeLEmetteur`, migration 0076).
 *
 * **Ce qui n'en fait PAS partie non plus :** le numéro commercial (consommé, il
 * ne se rejoue pas), la date d'émission et l'échéance (celles de la facture).
 */
/**
 * CE QU'UNE FACTURE TIENT DE SON ORIGINE — d'un devis, ou de la fiche client.
 *
 * **Ce type est ce qui empêche les deux portes de diverger** (`CLAUDE.md` §3).
 * Il est tiré des colonnes de la table, pas écrit à la main : le jour où une
 * colonne obligatoire s'ajoute, les DEUX chemins cessent de compiler — celui du
 * devis et celui de la facture directe. Une liste recopiée, elle, aurait laissé
 * le second partir sans elle, et le champ manquant aurait été un prix ou une
 * adresse absents des seules factures faites sans devis.
 */
type OrigineDeLaFacture = Pick<
  typeof factures.$inferInsert,
  | "devisId"
  | "clientNom"
  | "clientCivilite"
  | "clientSiret"
  | "autoliquidation"
  | "clientNumeroTva"
  | "clientAdresse"
  | "clientTelephone"
  | "clientEmail"
  | "adresseChantier"
  | "tauxTva"
  | "totalHt"
  | "totalTva"
  | "totalTtc"
  | "conditionsPaiement"
  | "devise"
  | "reductionPourcent"
  | "reductionMontant"
  | "mainDoeuvreHt"
  | "titre"
  | "servicesALaPersonne"
>;

function instantaneDuDevis(d: typeof devis.$inferSelect): OrigineDeLaFacture {
  return {
    devisId: d.id,
    clientNom: d.clientNom,
    clientCivilite: d.clientCivilite,
    clientSiret: d.clientSiret,
    // **La sous-traitance suit le devis accepté** (son choix B du 4 octobre
    // 2026) : ses lignes arrivent déjà sans TVA, et le client a accepté ce
    // prix-là. Le numéro du donneur d'ordre vient avec.
    autoliquidation: d.autoliquidation,
    clientNumeroTva: d.clientNumeroTva,
    clientAdresse: d.clientAdresse,
    clientTelephone: d.clientTelephone,
    clientEmail: d.clientEmail,
    adresseChantier: d.adresseChantier,
    conditionsPaiement: d.conditionsPaiement,
    devise: d.devise,
    tauxTva: d.tauxTva,
    totalHt: d.totalHt,
    totalTva: d.totalTva,
    totalTtc: d.totalTtc,
    // **Le prix accordé suit le devis jusqu'ici, et c'est la moitié de la
    // fonctionnalité.** Une remise consentie sur le devis puis absente de la
    // facture ferait payer au client le prix qu'on venait de lui retirer — et
    // c'est lui qui s'en apercevrait.
    reductionPourcent: d.reductionPourcent,
    reductionMontant: d.reductionMontant,
    // Le même papier (migration 0092) : la main d'œuvre nommée et le titre
    // suivent le devis sur la facture.
    mainDoeuvreHt: d.mainDoeuvreHt,
    titre: d.titre,
    // La case « Services à la personne » suit le devis accepté (migration
    // 0178) : le client a lu la mention du crédit d'impôt sur son devis.
    servicesALaPersonne: d.servicesALaPersonne,
  };
}

/**
 * L'IDENTITÉ DE L'ÉMETTEUR, LUE SUR L'ENTREPRISE — au moment où la facture naît.
 *
 * **Les colonnes que cette fonction rend sont ensuite FIGÉES**, et c'est
 * essentiel : le PDF servi au client est le fichier ARCHIVÉ à l'arrêt, jamais un
 * document reconstruit (`factures/[jeton]/pdf/route.ts`). Si la page du client
 * lisait l'entreprise vivante pendant que le PDF porte l'ancienne valeur, le même
 * envoi montrerait DEUX IBAN au même client — pire que le défaut qu'on répare.
 *
 * Ce qui a changé le 8 septembre 2026 n'est donc pas le figeage : c'est son
 * INSTANT. Il était au devis, il est à la facture.
 *
 * **Le titulaire du compte y entre (migration 0076)** : un chèque libellé à
 * l'enseigne quand le compte est ouvert au nom propre se fait refuser au
 * guichet, et rien ne le figeait jusqu'ici.
 */
export type EntreprisePourFacture = Pick<
  typeof entreprises.$inferSelect,
  | "nom"
  | "adresse"
  | "siret"
  | "email"
  | "telephone"
  | "iban"
  | "titulaireCompte"
  | "numeroRm"
  | "formeJuridique"
  | "capitalSocial"
  | "villeRcs"
  | "assureurDecennale"
  | "adresseAssureurDecennale"
  | "attestationDecennaleCle"
  | "attestationDecennaleMime"
  | "contratDecennale"
  | "couvertureDecennale"
  | "mediateurNom"
  | "mediateurCoordonnees"
  | "mentionsLegalesPosition"
  | "regimeTva"
  | "numeroTva"
  | "ceQueVousFacturez"
  | "tvaExigibilite"
>;

export const COLONNES_EMETTEUR = {
  nom: entreprises.nom,
  adresse: entreprises.adresse,
  siret: entreprises.siret,
  numeroRm: entreprises.numeroRm,
  email: entreprises.email,
  telephone: entreprises.telephone,
  iban: entreprises.iban,
  titulaireCompte: entreprises.titulaireCompte,
  formeJuridique: entreprises.formeJuridique,
  capitalSocial: entreprises.capitalSocial,
  villeRcs: entreprises.villeRcs,
  assureurDecennale: entreprises.assureurDecennale,
  adresseAssureurDecennale: entreprises.adresseAssureurDecennale,
  attestationDecennaleCle: entreprises.attestationDecennaleCle,
  attestationDecennaleMime: entreprises.attestationDecennaleMime,
  contratDecennale: entreprises.contratDecennale,
  couvertureDecennale: entreprises.couvertureDecennale,
  mediateurNom: entreprises.mediateurNom,
  mediateurCoordonnees: entreprises.mediateurCoordonnees,
  mentionsLegalesPosition: entreprises.mentionsLegalesPosition,
  regimeTva: entreprises.regimeTva,
  numeroTva: entreprises.numeroTva,
  ceQueVousFacturez: entreprises.ceQueVousFacturez,
  tvaExigibilite: entreprises.tvaExigibilite,
} as const;

/**
 * **L'identité que chaque pièce fige de son émetteur** : la facture, et le
 * contrat d'entretien, qui la fige telle quelle dans son en-tête (migration
 * 0264, écrite en SQL). Ce que seule la facture y ajoute vit dans
 * `emetteurDeLaFacture` : ajouté ici, il entrerait dans chaque contrat envoyé,
 * et les contrats figés par la 0264 ne l'auraient pas.
 */
export function identiteDeLEmetteur(e: EntreprisePourFacture | undefined) {
  return {
    // **Le nom ne peut pas être vide en base**, et une facture sans émetteur
    // n'est pas une facture : l'entreprise introuvable rend une chaîne vide
    // plutôt que de faire tomber l'insertion sur une contrainte, ce qui
    // n'apprendrait rien à personne. En pratique elle existe toujours — on est
    // dans son propre contexte d'entreprise.
    entrepriseNom: e?.nom ?? "",
    entrepriseAdresse: e?.adresse ?? null,
    entrepriseSiret: e?.siret ?? null,
    entrepriseNumeroRm: e?.numeroRm ?? null,
    entrepriseEmail: e?.email ?? null,
    entrepriseTelephone: e?.telephone ?? null,
    entrepriseIban: e?.iban ?? null,
    entrepriseTitulaireCompte: e?.titulaireCompte ?? null,
    entrepriseFormeJuridique: e?.formeJuridique ?? null,
    entrepriseCapitalSocial: e?.capitalSocial ?? null,
    entrepriseVilleRcs: e?.villeRcs ?? null,
    // Figées au jour de l'émission, comme le SIRET (migration 0094).
    entrepriseAssureurDecennale: e?.assureurDecennale ?? null,
    // Ses coordonnées et l'attestation du jour (migration 0121).
    entrepriseAdresseAssureurDecennale: e?.adresseAssureurDecennale ?? null,
    entrepriseAttestationDecennaleCle: e?.attestationDecennaleCle ?? null,
    entrepriseAttestationDecennaleMime: e?.attestationDecennaleMime ?? null,
    entrepriseContratDecennale: e?.contratDecennale ?? null,
    entrepriseCouvertureDecennale: e?.couvertureDecennale ?? null,
    entrepriseMediateurNom: e?.mediateurNom ?? null,
    entrepriseMediateurCoordonnees: e?.mediateurCoordonnees ?? null,
    entrepriseMentionsLegalesPosition: e?.mentionsLegalesPosition ?? null,
    // Le régime au jour de l'émission (migration 0039) : il était déjà lu ici,
    // et il rejoint simplement le reste de l'identité.
    entrepriseRegimeTva: e?.regimeTva ?? null,
    // Saisi dans Réglages depuis la création du compte, et oublié ici jusqu'au
    // 3 octobre 2026 : aucune facture ne le portait (migration 0117).
    entrepriseNumeroTva: e?.numeroTva ?? null,
  };
}

/** L'émetteur tel que la facture le fige : son identité, et ce que seule la facture porte. */
export function emetteurDeLaFacture(e: EntreprisePourFacture | undefined) {
  return {
    ...identiteDeLEmetteur(e),
    // Deux des mentions de la loi du 1er septembre 2027 (migration 0262),
    // celles de l'émetteur : ce qu'il facture, et son option pour les débits.
    entrepriseCeQueVousFacturez: e?.ceQueVousFacturez ?? null,
    entrepriseTvaSurLesDebits: e ? e.tvaExigibilite === "debits" : null,
  };
}

/**
 * L'émetteur tel qu'il est AUJOURD'HUI — ce qu'un brouillon portera en partant.
 *
 * Une seule lecture pour l'émission et pour l'aperçu du brouillon : ce qu'il
 * regarde avant d'envoyer est ce qui part, et deux lectures finiraient par
 * diverger (`CLAUDE.md` §3).
 */
export async function emetteurDuJour(tx: DbOrTx, entrepriseId: string) {
  return emetteurDeLaFacture(await entrepriseDuJour(tx, entrepriseId));
}

/** L'identité du jour, sans ce que seule la facture porte : ce que le contrat d'entretien fige. */
export async function identiteDuJour(tx: DbOrTx, entrepriseId: string) {
  return identiteDeLEmetteur(await entrepriseDuJour(tx, entrepriseId));
}

async function entrepriseDuJour(tx: DbOrTx, entrepriseId: string) {
  const [e] = await tx
    .select(COLONNES_EMETTEUR)
    .from(entreprises)
    .where(eq(entreprises.id, entrepriseId))
    .limit(1);
  return e;
}

/**
 * Un brouillon reprend de la fiche de son client ce qui lui manque, **EN BASE**
 * (`clientDuBrouillon`), seulement tant qu'il est brouillon.
 *
 * **Écrit, et non recomposé à chaque lecture — 26 décembre 2026.** La reprise
 * se faisait au vol, à trois endroits (l'aperçu, le refus, l'émission) ;
 * l'écran de la facture, la case des services à la personne à l'émission, la
 * sous-traitance et l'échéance d'une mairie lisaient la ligne figée, et une
 * même facture se disait « Entreprise » sur son PDF et « Mr. » sur son écran
 * (revue du lot `docs/lot-notes-codees-factur-x.md`). Écrite dans la ligne,
 * comme le brouillon d'un devis se réécrit depuis la fiche à chaque ouverture
 * (`getOuCreerDevisBrouillon`), elle est la même pour tous. Une facture émise
 * ne passe jamais ici : elle est immuable (trigger PostgreSQL).
 */
async function brouillonALaFiche(tx: DbOrTx, f: typeof factures.$inferSelect): Promise<typeof factures.$inferSelect> {
  if (f.statut !== "brouillon") return f;
  const [fiche] = await tx
    .select({
      nom: clients.nom,
      adresse: clients.adresse,
      adresseChantier: chantiers.adresseChantier,
      civilite: clients.civilite,
      siret: clients.siret,
      aLEtranger: clients.aLEtranger,
    })
    .from(chantiers)
    .leftJoin(clients, eq(clients.id, chantiers.clientId))
    .where(eq(chantiers.id, f.chantierId))
    .limit(1);
  const repris = clientDuBrouillon(f, fiche ?? null);
  if (!clientChange(f, repris)) return f;
  const [relue] = await tx.update(factures).set(repris).where(eq(factures.id, f.id)).returning();
  if (!relue) throw new Error("Facture introuvable");
  return relue;
}

/** Une ligne d'une facture qui naît ou se reprend, avant d'avoir sa facture. */
type LigneDeLaFactureNeuve = Omit<typeof lignesFacture.$inferInsert, "entrepriseId" | "factureId">;

/**
 * La facture se fera-t-elle sans TVA ? La sous-traitance vient du devis repris
 * (ou de rien, sans devis), la franchise du régime d'aujourd'hui (`sansTva`) :
 * **un devis envoyé à 20 % avant la franchise se facture sans TVA**, puisque
 * c'est aujourd'hui que la facture part (BOFiP, BOI-TVA-DECLA-40-10-20, § 60).
 */
function auRegimeDuJour(
  instantane: OrigineDeLaFacture,
  regimeTva: "assujettie" | "franchise" | null | undefined
): { instantane: OrigineDeLaFacture; sans: boolean } {
  const sans = sansTva({ autoliquidation: instantane.autoliquidation, regimeTva });
  if (!sans) return { instantane, sans };
  // Le hors taxe EST le prix : aucune taxe ne s'y ajoute.
  return { instantane: { ...instantane, tauxTva: TAUX_SANS_TVA, totalTva: "0.00", totalTtc: instantane.totalHt }, sans };
}

/** Les lignes posées sur leur facture, telles que la pièce les porte (`lignesDeLaPiece`). */
function lignesAPoser(entrepriseId: string, factureId: string, lignes: LigneDeLaFactureNeuve[], sans: boolean) {
  return lignesDeLaPiece(
    lignes.map((l) => ({ ...l, tauxTva: l.tauxTva ?? null })),
    sans
  ).map((l) => ({ ...l, entrepriseId, factureId }));
}

/** Les lignes de la facture, recopiées de celles du devis. */
function lignesDuDevis(lignes: (typeof lignesDevis.$inferSelect)[]): LigneDeLaFactureNeuve[] {
  return lignes.map((l) => ({
    libelle: l.libelle,
    // Sa forme suit son texte, du devis à la facture (migration 0220).
    miseEnForme: l.miseEnForme,
    quantite: l.quantite,
    prixUnitaire: l.prixUnitaire,
    montant: l.montant,
    // **Sans ce report, une facture née d'un devis à deux TVA se réglait sur un
    // seul taux** — et l'écart partait dans une déclaration trimestrielle, là
    // où il coûte à l'artisan (migration 0073).
    tauxTva: l.tauxTva,
    // « 3 ml », pas « 3 » : l'unité suivait le devis et s'arrêtait ici (0092).
    unite: l.unite,
    // Sa référence aussi : la facture en cases l'imprime dans sa colonne « Réf. » (0278).
    reference: l.reference,
    ordre: l.ordre,
  }));
}

export class FinChantierImpossibleError extends Error {
  constructor(readonly motif: "devis_absent" | "devis_non_envoye" | "deja_facture") {
    super(motif);
    this.name = "FinChantierImpossibleError";
  }
}

/**
 * Bâtit la facture du chantier, en brouillon, et le déclare terminé s'il a
 * fini ses jours, ou si le patron le dit réalisé (`realise`, « Le chantier est
 * réalisé ? » ; `laFactureOuverteLeTermine`, sa 2 du 28 décembre 2026).
 *
 * Rien ne part ici : c'est précisément l'objet de l'arrêt 3 (docs/AGENT.md
 * §2.3). Le patron voit la facture avant qu'elle n'existe pour son client.
 *
 * Idempotente : rappuyer sur « Fin de chantier » redonne la facture déjà bâtie
 * plutôt que d'en créer une seconde. Un double appui est le geste le plus banal
 * qui soit sur un téléphone, et deux factures pour un chantier doubleraient la
 * TVA collectée.
 */
export async function terminerChantier(
  ctx: Ctx,
  chantierId: string,
  maintenant: Date = new Date(),
  { realise = false }: { realise?: boolean } = {}
) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [existante] = await tx
      .select()
      .from(factures)
      .where(eq(factures.chantierId, chantierId))
      .limit(1);
    if (existante) {
      if (existante.statut === "emise") throw new FinChantierImpossibleError("deja_facture");
      if (!realise) return existante;
      // Sa facture née ailleurs pendant que la question restait ouverte (« Créer
      // une facture » et son nom, un autre écran) : le dire réalisé le termine
      // quand même, et ses travaux ne restent pas dans l'avenir
      // (`dateDesTravauxProposee`, la même règle qu'à la naissance).
      await direLeChantierFini(tx, chantierId);
      await tx.update(chantiers).set({ updatedBy: ctx.utilisateurId, updatedAt: maintenant }).where(eq(chantiers.id, chantierId));
      if (existante.dateTravaux === null) return existante;
      const dateTravaux = lePlusTot(existante.dateTravaux, jourIso(maintenant));
      if (dateTravaux === existante.dateTravaux) return existante;
      await tx.update(factures).set({ dateTravaux }).where(eq(factures.id, existante.id));
      return { ...existante, dateTravaux };
    }

    const [chantier] = await tx
      .select()
      .from(chantiers)
      .where(and(eq(chantiers.id, chantierId), eq(chantiers.entrepriseId, ctx.entrepriseId)))
      .limit(1);
    if (!chantier) throw new FinChantierImpossibleError("devis_absent");

    // **La dernière version ENVOYÉE, et non la dernière version.** Facturer sur
    // un brouillon reviendrait à facturer un prix que le client n'a jamais vu ;
    // mais prendre la dernière *quelle qu'elle soit* faisait refuser un chantier
    // dont la v1 était bel et bien partie, au motif — faux — qu'aucun devis
    // n'avait été envoyé. Voir `lireDevisQuiFaitFoi`.
    const [devisSource] = await lireDevisQuiFaitFoi(tx, chantierId);
    // **Un passage de contrat d'entretien n'a pas de devis : son prix accepté
    // est celui du contrat** (26 septembre 2026, facturation B). Même porte que
    // le devis, parce que c'est la même question : facturer ce que le client a
    // accepté. Sans elle, « Fin de chantier » refusait le passage au motif
    // « pas de devis, rien à facturer ».
    if (!devisSource && chantier.contratEntretienId) {
      return poserLaFactureDuPassage(tx, ctx, chantier, maintenant, realise);
    }
    if (!devisSource) {
      // **Les deux refus n'appellent pas le même geste**, et le patron doit
      // savoir lequel : écrire le devis, ou l'envoyer.
      const [unDevisQuelconque] = await tx
        .select({ id: devis.id })
        .from(devis)
        .where(eq(devis.chantierId, chantierId))
        .limit(1);
      throw new FinChantierImpossibleError(unDevisQuelconque ? "devis_non_envoye" : "devis_absent");
    }

    const lignes = await tx
      .select()
      .from(lignesDevis)
      .where(eq(lignesDevis.devisId, devisSource.id))
      .orderBy(asc(lignesDevis.ordre));

    return poserLaFactureBrouillon(tx, ctx, {
      chantierId,
      // Du devis : le client, les prix et le délai — ce qu'il a accepté.
      instantane: instantaneDuDevis(devisSource),
      lignes: lignesDuDevis(lignes),
      maintenant,
      realise,
      delaiDuDevis: devisSource,
    });
  });
}

/**
 * LA FACTURE D'UN PASSAGE DE CONTRAT : une ligne, la prestation au prix du
 * contrat (`ligneDuPassage`), au taux du contrat. Le client se lit sur sa
 * fiche et s'y fige, comme une facture sans devis.
 *
 * **Sans prix lisible, la facture naît vide** plutôt que de supposer un
 * montant (`CLAUDE.md` §4) : il la complète à la main.
 */
async function poserLaFactureDuPassage(
  tx: DbOrTx,
  ctx: Ctx,
  chantier: typeof chantiers.$inferSelect,
  maintenant: Date,
  realise: boolean
) {
  const [contrat] = await tx
    .select({ prestations: contratsEntretien.prestations, tauxTva: contratsEntretien.tauxTva })
    .from(contratsEntretien)
    .where(eq(contratsEntretien.id, chantier.contratEntretienId as string))
    .limit(1);
  const [client] = chantier.clientId
    ? await tx.select().from(clients).where(eq(clients.id, chantier.clientId)).limit(1)
    : [];
  const ligne =
    contrat && chantier.contratPassage
      ? ligneDuPassage(contrat.prestations, chantier.contratPassage, chantier.datePlanifiee)
      : null;
  const taux = contrat?.tauxTva ?? TAUX_TVA_PAR_DEFAUT;
  const montant = ligne ? montantDeLaLigne("1", ligne.prixUnitaireHt) : null;
  const totaux = montant ? totauxAvecReduction([{ montant, tauxTva: taux }], taux, null) : null;

  return poserLaFactureBrouillon(tx, ctx, {
    chantierId: chantier.id,
    instantane: {
      devisId: null,
      reductionPourcent: null,
      reductionMontant: null,
      conditionsPaiement: null,
      clientNom: client?.nom ?? null,
      clientCivilite: client?.civilite ?? null,
      clientSiret: client ? siretDuClient(client) : null,
      clientAdresse: client?.adresse ?? null,
      clientTelephone: client?.telephone ?? null,
      clientEmail: client?.email ?? null,
      adresseChantier: chantier.adresseChantier,
      tauxTva: taux,
      totalHt: totaux?.totalHt ?? "0.00",
      totalTva: totaux?.totalTva ?? "0.00",
      totalTtc: totaux?.totalTtc ?? "0.00",
    },
    lignes:
      ligne && montant
        ? [
            {
              libelle: ligne.libelle,
              quantite: "1",
              unite: "passage",
              prixUnitaire: ligne.prixUnitaireHt,
              montant,
              tauxTva: taux,
              ordre: 1,
              // Sans devis, une ligne est ordinaire, jamais un supplément (0085).
              supplement: false,
            },
          ]
        : [],
    maintenant,
    realise,
  });
}

/**
 * CE QUE TOUTE FACTURE POSE, D'OÙ QU'ELLE VIENNE.
 *
 * **Écrit une fois, appelé deux fois** — par `terminerChantier`, qui la bâtit
 * depuis un devis, et par `creerFactureSansDevis`, qui la bâtit depuis la fiche
 * du client. Ce sont les deux seules portes, et ce qu'elles ont en commun est
 * exactement ce qui ne doit pas diverger : le numéro consommé, l'identité de
 * l'émetteur figée à cet instant, l'échéance déduite de son délai réglé, et le
 * chantier passé en terminé s'il a fini ses jours.
 *
 * **Deux listes de champs auraient divergé au premier ajout**, et le champ
 * oublié aurait été un IBAN ou un SIRET absent des seules factures directes —
 * c'est-à-dire une facture sans mention légale, invisible tant qu'on ne facture
 * qu'avec devis (`CLAUDE.md` §3).
 *
 * **Les LIGNES y passent aussi depuis le 6 décembre 2026.** Recopiées du devis,
 * tirées du contrat, ou aucune sans devis : elles restaient au dehors, faute de
 * rien à mettre en commun. Leur TAUX l'est devenu : une facture en franchise
 * naît sans TVA (`auRegimeDuJour`), et le régime se lit ici, avec le reste de
 * l'émetteur. Laissée à chaque porte, la règle en aurait oublié une.
 */
async function poserLaFactureBrouillon(
  tx: DbOrTx,
  ctx: Ctx,
  {
    chantierId,
    instantane: origine,
    lignes = [],
    maintenant,
    realise,
    delaiDuDevis,
  }: {
    chantierId: string;
    /** Le client et les prix — du devis, ou de la fiche client. */
    instantane: OrigineDeLaFacture;
    /** Ses lignes : du devis, du contrat, ou aucune (une facture directe naît vide). */
    lignes?: LigneDeLaFactureNeuve[];
    maintenant: Date;
    /** Le patron le dit réalisé (« Le chantier est réalisé ? ») : la facture le termine, quel que soit le jour. */
    realise: boolean;
    /**
     * Le délai de paiement du devis d'origine, celui que le client a accepté.
     * Absent quand la facture naît sans devis : le délai des Réglages le
     * remplace, faute d'autre engagement.
     */
    delaiDuDevis?: { delaiPaiementJours: number | null };
  }
) {
  // **TOUTE l'identité de l'émetteur se lit MAINTENANT**, pour être figée dans
  // la facture — une pièce comptable garde ce qu'elle portait le jour de son
  // émission. Le régime de TVA le faisait déjà seul depuis la migration 0039 ;
  // le nom, l'adresse, le SIRET et surtout l'IBAN venaient encore du devis, et
  // pouvaient dater de plusieurs mois (migration 0076, `identiteDeLEmetteur`).
  //
  // Le délai de paiement se lit du même coup, pour la facture née SANS devis :
  // une facture issue d'un devis prend le délai de ce devis (check-up du
  // 7 octobre 2026), sans quoi un devis accepté « comptant » donnait une
  // facture à 30 jours parce que les Réglages avaient changé entre-temps.
  const [entrepriseCourante] = await tx
    .select({
      ...COLONNES_EMETTEUR,
      delaiPaiementJours: entreprises.delaiPaiementJours,
      sapDeclaree: entreprises.sapDeclaree,
      sapActiviteACote: entreprises.sapActiviteACote,
    })
    .from(entreprises)
    .where(eq(entreprises.id, ctx.entrepriseId))
    .limit(1);
  const { instantane, sans } = auRegimeDuJour(origine, entrepriseCourante?.regimeTva);

  // **La case d'une facture née SANS devis suit la règle d'un devis neuf**
  // (migration 0178) : une seule règle pour un document neuf, `caseParDefaut`.
  // Celle d'une facture née d'un devis vient du devis (`instantaneDuDevis`).
  const servicesALaPersonne =
    instantane.servicesALaPersonne ??
    caseParDefaut({
      declaree: entrepriseCourante?.sapDeclaree ?? false,
      activiteACote: entrepriseCourante?.sapActiviteACote ?? false,
      clientNom: instantane.clientNom,
      clientCivilite: instantane.clientCivilite,
    });

  const numeroCommercial = await attribuerNumeroFacture(tx, ctx.entrepriseId);

  // **La date des travaux se propose d'après le planning** (son choix 6A du
  // 3 octobre 2026), et il la change sur l'écran s'il le faut. Le repli des
  // créneaux est celui du planning (`creneauxOccupes`) : un chantier jamais
  // morcelé vaut son bloc.
  const pose = (await lireLaPose(tx, chantierId)) ?? { jour: null, moment: null, dureeDemiJournees: null };
  const sesDemis = await lireLesCreneaux(tx, chantierId);
  const dateTravaux = dateDesTravauxProposee(pose, sesDemis, jourIso(maintenant), realise);

  const clientPublic = estUnClientPublic(instantane.clientNom, instantane.clientCivilite);
  const echeance = echeanceDuDelai(
    maintenant,
    delaiDuDevis ? delaiDuDevis.delaiPaiementJours : (entrepriseCourante?.delaiPaiementJours ?? null),
    clientPublic
  );

  // **Le code service vient de la FICHE**, quelle que soit la porte : le devis
  // ne le porte pas (le bon de commande arrive après lui). Repris ici, il se
  // change ensuite sur la facture pour elle seule (sa réponse du 22 octobre
  // 2026 : une mairie a parfois plusieurs services qui commandent).
  const [fiche] = clientPublic
    ? await tx
        .select({ codeService: clients.codeService })
        .from(clients)
        .innerJoin(chantiers, eq(chantiers.clientId, clients.id))
        .where(eq(chantiers.id, chantierId))
        .limit(1)
    : [];

  const [facture] = await tx
    .insert(factures)
    .values({
      entrepriseId: ctx.entrepriseId,
      chantierId,
      numeroCommercial,
      ...instantane,
      // De l'entreprise, à cet instant : l'émetteur et ses modalités de
      // paiement. L'ordre compte peu ici (les deux ne partagent aucune clé),
      // mais il se lit dans le sens de la règle.
      ...emetteurDeLaFacture(entrepriseCourante),
      dateEmission: jourIso(maintenant),
      dateEcheance: jourIso(echeance),
      dateTravaux,
      clientCodeService: fiche?.codeService ?? null,
      servicesALaPersonne,
      createdBy: ctx.utilisateurId,
    })
    .returning();
  if (lignes.length > 0) {
    await tx.insert(lignesFacture).values(lignesAPoser(ctx.entrepriseId, facture.id, lignes, sans));
  }
  // Les acomptes notés au fil du chantier deviennent ses règlements en
  // naissant (sa demande du 19 décembre 2026) : par devis, contrat ou
  // facture directe, chaque facture d'un chantier naît ici.
  await porterLesAcomptesNotes(tx, facture, chantierId);

  // **Ouverte avant son dernier jour, elle ne le termine pas** (sa 2 du
  // 28 décembre 2026) : le chantier reste au planning jusqu'au bout, et l'envoi
  // de la facture, ou « Le chantier est réalisé ? », le termine s'il a fini
  // plus tôt.
  await tx.update(chantiers).set({ updatedBy: ctx.utilisateurId, updatedAt: maintenant }).where(eq(chantiers.id, chantierId));
  if (laFactureOuverteLeTermine(pose, sesDemis, jourIso(maintenant), realise)) await direLeChantierFini(tx, chantierId);

  return facture;
}

/**
 * LA FIN DU CHANTIER, écrite d'un seul endroit : sa facture née une fois ses
 * jours finis, ou le jour où il le dit réalisé (`laFactureOuverteLeTermine`),
 * sa question restée ouverte (`terminerChantier`), et l'envoi de sa facture
 * (`emettreFacture`). La première fin dite reste.
 */
async function direLeChantierFini(tx: DbOrTx, chantierId: string) {
  await tx.update(chantiers).set({ termineAt: sql`COALESCE(termine_at, now())` }).where(eq(chantiers.id, chantierId));
}

/**
 * LE CHANTIER DONT UN CLIENT ATTEND SA FACTURE — 3 octobre 2026.
 *
 * Ceux de ce client qui portent un devis ENVOYÉ et aucune facture émise : la
 * même question que `terminerChantier` (« quel prix a-t-il accepté ? »), posée
 * avant de créer quoi que ce soit. Aucune barrière de date, comme « Fin de
 * chantier » : c'est le patron qui sait quand un chantier est fait. Le choix
 * entre plusieurs vit dans `chantierAFacturer`.
 *
 * **Et ceux dont la facture attend en brouillon** (sa demande du 27 décembre
 * 2026 : *« en rentrant le nom de mon client dont le chantier n'est pas fini,
 * il faudrait que je puisse retomber sur la facture »*). Sans devis, « Créer
 * une facture » ouvrait un second chantier et une seconde facture vide ;
 * `terminerChantier` rend la facture qui existe déjà.
 */
export async function chantierDuClientAFacturer(
  ctx: Ctx,
  clientId: string,
  adresseSaisie: string
): Promise<ChantierAFacturer> {
  const candidats = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ id: chantiers.id, adresseChantier: chantiers.adresseChantier })
      .from(chantiers)
      .where(
        and(
          eq(chantiers.clientId, clientId),
          isNull(chantiers.deletedAt),
          // Le brouillon d'un passage de contrat n'en est pas un : il naît de
          // son contrat (`poserLaFactureDuPassage`) et se facture par lui. Le
          // compter ouvrirait le passage d'avril à la place du dépannage du jour.
          sql`(EXISTS (SELECT 1 FROM ${devis} WHERE ${devis.chantierId} = ${chantiers.id} AND ${devis.statut} = 'envoye')
            OR (${chantiers.contratEntretienId} IS NULL
              AND EXISTS (SELECT 1 FROM ${factures} WHERE ${factures.chantierId} = ${chantiers.id} AND ${factures.statut} = 'brouillon')))`,
          sql`NOT EXISTS (SELECT 1 FROM ${factures} WHERE ${factures.chantierId} = ${chantiers.id} AND ${factures.statut} = 'emise')`
        )
      )
  );
  return chantierAFacturer(candidats, adresseSaisie);
}

/** Ce qui bloque une facture directe, et le geste que chaque refus appelle. */
export class FactureDirecteImpossibleError extends Error {
  constructor(readonly motif: "chantier_absent" | "deja_facture" | "chantier_avec_devis") {
    super(motif);
    this.name = "FactureDirecteImpossibleError";
  }
}

/**
 * FACTURER SANS PASSER PAR LA CASE DEVIS — sa demande du 10 septembre 2026.
 *
 * *« Il faut que l'on puisse facturer sans avoir besoin de passer par la case
 * devis. »* Un dépannage fait dans la journée et réglé sur place : il n'y a
 * jamais eu de devis, et il n'y en aura pas.
 *
 * **La facture naît VIDE**, et c'est tout l'écart avec `terminerChantier`. Là,
 * les lignes viennent du devis — ce que le client a accepté. Ici, il n'y a rien
 * à reprendre : il les saisit lui-même sur l'écran d'après, chacune avec sa TVA
 * (`ajouterLigneDeFacture`). Poser une ligne d'exemple « pour l'aider » serait
 * une prestation inventée sur une pièce comptable (`CLAUDE.md` §4).
 *
 * ─── LE CLIENT SE LIT SUR SA FICHE, ET IL S'Y FIGE ─────────────────────────
 *
 * Même règle que le devis : une facture dit comment on s'adressait à son
 * destinataire LE JOUR où elle a été établie (migration 0038). Corriger la
 * fiche du client six mois plus tard ne doit pas réécrire une facture partie.
 *
 * ─── CE QUI EST REFUSÉ, ET POURQUOI CHAQUE REFUS ─────────────────────────
 *
 *   · `deja_facture` — une facture par chantier, c'est la contrainte
 *     `factures_chantier_uk`. On le dit ici pour que le refus arrive à l'écran
 *     plutôt que sous forme de panne ;
 *   · `chantier_avec_devis` — **sa décision, portée sur la planche :** « on ne
 *     touche pas aux chantiers existants ; un chantier ouvert sans devis
 *     continuera de refuser la facture ». Un chantier QUI A un devis se facture
 *     par la porte ordinaire, sans quoi le prix que le client a accepté ne
 *     serait repris nulle part. Les deux portes ne doivent jamais mener au même
 *     chantier.
 *
 * **Le numéro de facture est consommé ici**, comme partout : une facture
 * abandonnée laisse un trou dans la suite, et c'est le comportement voulu — une
 * numérotation qui se rebouche est une numérotation qu'un contrôle refuse.
 */
export async function creerFactureSansDevis(
  ctx: Ctx,
  chantierId: string,
  maintenant: Date = new Date()
) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [chantier] = await tx
      .select()
      .from(chantiers)
      .where(and(eq(chantiers.id, chantierId), eq(chantiers.entrepriseId, ctx.entrepriseId)))
      .limit(1);
    if (!chantier) throw new FactureDirecteImpossibleError("chantier_absent");

    const [dejaFacture] = await tx
      .select({ id: factures.id })
      .from(factures)
      .where(eq(factures.chantierId, chantierId))
      .limit(1);
    if (dejaFacture) throw new FactureDirecteImpossibleError("deja_facture");

    const [unDevis] = await tx
      .select({ id: devis.id })
      .from(devis)
      .where(eq(devis.chantierId, chantierId))
      .limit(1);
    if (unDevis) throw new FactureDirecteImpossibleError("chantier_avec_devis");

    const [client] = chantier.clientId
      ? await tx.select().from(clients).where(eq(clients.id, chantier.clientId)).limit(1)
      : [];

    // Le taux du DOCUMENT — celui qu'il a réglé pour ses chiffrages, jamais un
    // « 20 » écrit en dur qui contredirait son réglage. Il ne sert qu'aux lignes
    // qui ne portent pas le leur : chacune porte sa TVA (migration 0073), et
    // c'est ce que la planche montre.
    const [parametres] = await tx
      .select({ taux: parametresChiffrage.tauxTvaDefaut })
      .from(parametresChiffrage)
      .where(eq(parametresChiffrage.entrepriseId, ctx.entrepriseId))
      .limit(1);

    return poserLaFactureBrouillon(tx, ctx, {
      chantierId,
      instantane: {
        // **NUL, et c'est le fait qu'il n'y a pas eu de devis** (migration
        // 0085) — pas une donnée manquante qu'on comblerait plus tard.
        devisId: null,
        // Aucune remise : il n'y a pas de prix accepté d'avance sur lequel en
        // consentir une. Ce qu'il facture EST le prix qu'il vient de saisir.
        reductionPourcent: null,
        reductionMontant: null,
        conditionsPaiement: null,
        clientNom: client?.nom ?? null,
        clientCivilite: client?.civilite ?? null,
        clientSiret: client ? siretDuClient(client) : null,
        clientAdresse: client?.adresse ?? null,
        clientTelephone: client?.telephone ?? null,
        clientEmail: client?.email ?? null,
        adresseChantier: chantier.adresseChantier,
        tauxTva: parametres?.taux ?? TAUX_TVA_PAR_DEFAUT,
        // **Zéro parce qu'elle est VIDE**, et non parce qu'on ignore le
        // montant. Les trois totaux se recalculent depuis les lignes à chaque
        // affichage comme à l'émission (`totauxAvecReduction`) : ces colonnes
        // ne sont qu'un point de départ, jamais ce qui fait foi.
        totalHt: "0.00",
        totalTva: "0.00",
        totalTtc: "0.00",
      },
      maintenant,
      // Il ouvre une facture : il ne dit rien du chantier. Sans jour posé, elle le
      // termine (`laFactureOuverteLeTermine`).
      realise: false,
    });
  });
}

export async function getFacturePourChantier(ctx: Ctx, chantierId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [lue] = await tx
      .select()
      .from(factures)
      .where(eq(factures.chantierId, chantierId))
      .limit(1);
    if (!lue) return null;
    // Ce que l'écran montre est ce qui partira : la fiche complétée depuis
    // s'écrit ici, comme à l'aperçu et à l'émission.
    const facture = await brouillonALaFiche(tx, lue);
    const lignes = await tx
      .select()
      .from(lignesFacture)
      .where(eq(lignesFacture.factureId, facture.id))
      .orderBy(asc(lignesFacture.ordre));
    // **De QUEL devis ces lignes viennent, et l'écran doit le dire.** Le PDF
    // l'écrit depuis toujours — « Établie à partir du devis n° … » —, l'écran du
    // patron non : il montrait « Reprise du devis » sans jamais nommer lequel.
    // C'est précisément l'information qui manquait pour voir qu'une v2 envoyée
    // depuis n'avait pas atteint la facture.
    //
    // **Une facture directe n'en a pas, et on ne va pas le chercher** (migration
    // 0085). Interroger la table sur un identifiant nul ne rendrait rien de toute
    // façon — mais une requête qu'on sait vide est une requête qu'on n'écrit pas.
    const [devisRepris] = facture.devisId
      ? await tx
          .select({ numero: devis.numeroCommercial, version: devis.numeroVersion })
          .from(devis)
          .where(eq(devis.id, facture.devisId))
          .limit(1)
      : [];
    return {
      facture,
      lignes,
      numeroDevis: devisRepris?.numero ?? null,
      versionDevis: devisRepris?.version ?? null,
    };
  });
}

/**
 * REPREND LE DEVIS QUI FAIT FOI SUR UNE FACTURE ENCORE EN BROUILLON.
 *
 * **Le défaut qu'elle referme, et c'était de l'argent perdu.** `terminerChantier`
 * est idempotente : rappuyer sur « Créer la facture » redonne la facture déjà
 * bâtie plutôt que d'en créer une seconde — c'est juste, un double appui est le
 * geste le plus banal sur un téléphone. Mais cela voulait dire aussi qu'un devis
 * corrigé et renvoyé APRÈS la fin de chantier n'atteignait **jamais** la
 * facture : elle gardait les lignes et les montants d'avant, et le second arrêt
 * du parcours se franchissait sur l'ancien prix, sans qu'un seul écran le dise.
 *
 * **Elle ne s'appelle JAMAIS toute seule**, et c'est le point. Réécrire ses
 * montants dans son dos les ferait changer entre le moment où il ouvre l'écran
 * et celui où il appuie — sur le seul écran qui engage son argent. La règle
 * (`src/lib/facture-face-au-devis.ts`) dit, l'écran montre, il reprend
 * (`CLAUDE.md` §4 : rien n'est validé sans un geste du patron).
 *
 * **Le refus se rend en valeur, jamais en exception** (`AGENTS.md`) : le message
 * d'une exception d'action serveur n'arrive pas jusqu'à lui.
 *
 * **Le numéro et la date ne bougent pas** : un numéro de facture est consommé,
 * et sa date est celle de la facture. **L'échéance suit le délai du devis
 * repris** (7 octobre 2026), comptée depuis cette date : c'est ce délai que le
 * client a accepté.
 */
export async function reprendreLeDevisSurLaFacture(
  ctx: Ctx,
  factureId: string
): Promise<{ ok: true; numeroDevis: string } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [f] = await tx.select().from(factures).where(eq(factures.id, factureId)).limit(1);
    // `withEntreprise` borne déjà à son entreprise : une facture d'à côté n'est
    // pas « refusée », elle n'existe tout simplement pas pour cette requête.
    if (!f) return { ok: false, raison: "Cette facture est introuvable." };
    if (f.statut !== "brouillon") {
      return { ok: false, raison: "La facture est déjà arrêtée : elle ne se réécrit plus." };
    }
    // **Une facture directe n'a aucun devis à reprendre** (migration 0086), et
    // ce refus n'est pas une formalité : sans lui, un devis écrit APRÈS coup sur
    // le même chantier effacerait les lignes qu'il vient de saisir — le WHERE de
    // la reprise ne garde que les suppléments, et une facture directe n'en a
    // aucun. Il perdrait sa facture entière en appuyant sur « Reprendre ».
    if (factureNeeSansDevis(f)) {
      return { ok: false, raison: "Cette facture a été faite sans devis : il n'y a rien à reprendre." };
    }

    const [d] = await lireDevisQuiFaitFoi(tx, f.chantierId);
    if (!d) return { ok: false, raison: "Ce chantier n'a aucun devis envoyé à reprendre." };

    const etat = repriseDuDevis(
      { devisId: f.devisId, statut: "brouillon" },
      { id: d.id, numeroCommercial: d.numeroCommercial, numeroVersion: d.numeroVersion }
    );
    if (etat.aJour) return { ok: false, raison: "Cette facture reprend déjà le dernier devis envoyé." };

    const lignes = await tx
      .select()
      .from(lignesDevis)
      .where(eq(lignesDevis.devisId, d.id))
      .orderBy(asc(lignesDevis.ordre));

    // Les anciennes lignes partent d'abord : les garder ferait une facture qui
    // additionne deux versions du même chantier.
    //
    // **SAUF LES TRAVAUX SUPPLÉMENTAIRES — migration 0082.** Ils ne viennent
    // pas du devis : les effacer ici ferait disparaître en silence le travail
    // qu'il a ajouté, au moment même où il croit ne remettre à jour que les
    // prix. Le supplément survit à toutes les reprises, par construction.
    // **L'identité se rafraîchit aussi, et seulement parce que la facture est
    // encore un BROUILLON** (garde ci-dessus). Rien n'est parti chez le client :
    // reprendre le dernier devis sans reprendre l'IBAN du jour laisserait une
    // facture à moitié à jour — des prix de juin et des coordonnées de janvier.
    // Le régime du jour avec : un devis repris en franchise se facture sans TVA.
    const [entrepriseCourante] = await tx
      .select(COLONNES_EMETTEUR)
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    const { instantane, sans } = auRegimeDuJour(instantaneDuDevis(d), entrepriseCourante?.regimeTva);
    await tx
      .delete(lignesFacture)
      .where(and(eq(lignesFacture.factureId, f.id), eq(lignesFacture.supplement, false)));
    if (lignes.length > 0) {
      await tx.insert(lignesFacture).values(lignesAPoser(ctx.entrepriseId, f.id, lignesDuDevis(lignes), sans));
    }
    await tx
      .update(factures)
      .set({
        // La sous-traitance vient du devis repris, avec ses taux : la facture
        // suit le devis, elle ne la décide pas (4 octobre 2026).
        ...instantane,
        ...emetteurDeLaFacture(entrepriseCourante),
        tauxAvantAutoliquidation: null,
        // Le délai du devis repris, compté depuis la date de la facture.
        dateEcheance: jourIso(echeanceDuDelai(new Date(`${f.dateEmission}T00:00:00Z`), d.delaiPaiementJours, estUnClientPublic(d.clientNom, d.clientCivilite))),
      })
      .where(eq(factures.id, f.id));

    return { ok: true, numeroDevis: d.numeroCommercial };
  });
}

/**
 * Corrige l'échéance d'une facture ENCORE EN BROUILLON — sa demande du 25 août.
 *
 * **Le refus se rend en valeur, jamais en exception** (`AGENTS.md`) : le message
 * d'une exception d'action serveur n'arrive pas jusqu'au patron.
 *
 * **Une facture ARRÊTÉE ne bouge plus.** Une fois émise, elle est partie chez le
 * client et inscrite au relevé : changer sa date la ferait mentir. On refuse, et
 * l'écran ne montre le champ que tant qu'elle est brouillon — la vérification
 * ici est le vrai garde-fou, l'écran n'est qu'une politesse.
 *
 * **Elle rend la date RELUE en base**, jamais la saisie : une valeur hors bornes
 * est retombée, et l'écran doit afficher ce qui s'imprimera.
 */
// ═══════════════════════════════════════════════════════════════════════════
// LES LIGNES QU'IL SAISIT LUI-MÊME — 31 août, tranchées le 9, élargies le 10,
// et toutes corrigeables avant l'envoi depuis le 17 décembre 2026
// ═══════════════════════════════════════════════════════════════════════════
//
// **Elles s'appelaient « travaux supplémentaires », et ce nom est devenu faux
// le 10 septembre 2026.** Il l'était pour une raison précise : sur une facture
// née d'un devis, la seule chose qu'il puisse saisir EST un supplément. Sa
// demande de facturer sans devis a ajouté un cas où ces mêmes trois gestes
// posent des lignes ordinaires — et une fonction dont le nom annonce autre
// chose que ce qu'elle fait est exactement ce qui coûte une heure de lecture au
// développeur qu'il appellera un jour (`CLAUDE.md` §4 sexies).
//
// Le geste, lui, n'a pas changé : ajouter, corriger, retirer une ligne. Le
// bloc où elle tombe se lit sur sa provenance (`src/lib/bloc-de-la-ligne.ts`),
// et l'écran des travaux en plus continue d'écrire « travaux supplémentaires »
// là où c'en sont : le mot vit à l'écran, plus dans le nom du dépôt.
//
// *« Si on effectue des travaux en plus chez un client, on n'a aucun moyen de
// rajouter les TS sur la facture. »* Puis, le 9 septembre : *« à la place de la
// phrase "rien n'a changé depuis le devis ?", je veux un bouton "ajouter des
// travaux supplémentaires" ; ça ouvre la vraie page du devis, et une catégorie
// se crée direct comme pour l'ajout d'une TVA »* — et **une seule facture**.
//
// ─── CE QUI N'A PAS EU BESOIN D'ÊTRE ÉCRIT, ET POURQUOI ────────────────────
//
// Ni les totaux, ni la TVA par taux, ni le PDF, ni le relevé. `emettreFacture`
// recalcule déjà tout depuis `lignes_facture` par `totauxAvecReduction`, qui
// sait grouper par taux depuis le devis à plusieurs TVA. **Une ligne de
// supplément est une ligne de facture** ; seule sa PROVENANCE est nouvelle.
//
// ─── LE REFUS, ET IL NE SE NÉGOCIE PAS ─────────────────────────────────────
//
// **Une facture ARRÊTÉE ne bouge plus** : elle est partie chez le client et
// inscrite au relevé de TVA. Le trigger PostgreSQL le refuserait de toute
// façon (migration 0018) ; on le dit ici en clair, pour que le refus arrive à
// l'écran plutôt que sous la forme d'une panne.
//
// ─── CE QUI A ÉTÉ RETIRÉ LE 17 DÉCEMBRE 2026, ET POURQUOI ──────────────────
//
// Un second refus tenait les lignes du devis hors de ces gestes, dans le WHERE
// de chaque écriture (`seulesLesLignesCorrigeables`) : sa règle du
// 9 septembre, *« le reste, impossible de les modifier »*. Sa demande du
// 17 décembre la remplace : *« avant d'envoyer la facture, je puisse supprimer
// des lignes si je le souhaite et je puisse modifier le prix des lignes si je
// le souhaite »*. Une ligne du devis qui n'a pas été faite se retire, un prix
// qui a changé se corrige, et le total suit (`emettreFacture` recalcule tout
// depuis les lignes). Le WHERE garde la facture : une ligne d'une autre
// facture ne vise rien.

/** Une ligne de la facture, telle que l'écran la manipule. */
export type LigneSupplementaire = {
  id: string;
  libelle: string;
  quantite: string;
  prixUnitaire: string;
  montant: string;
  tauxTva: string | null;
  /** « jour/homme » pour la main d'œuvre que sa feuille pose ; `null` pour une ligne vide. */
  unite: string | null;
  ordre: number;
  /**
   * **DANS QUEL BLOC ELLE TOMBE, dit par le SERVEUR** (migration 0086).
   *
   * Il manquait, et son absence obligeait l'écran à le recalculer de son côté
   * pour poser la ligne neuve dans sa liste — deux réponses à une seule
   * question, dont la seconde se serait trompée le jour où la première change.
   * C'est le serveur qui range la ligne : c'est à lui de dire où.
   */
  supplement: boolean;
};

/** Le refus se rend en VALEUR : le message d'une exception n'arrive pas à lui. */
type Refus = { ok: false; raison: string };

/**
 * La facture est-elle encore ouverte à l'écriture ? Et de quel devis vient-elle ?
 *
 * **Un seul endroit pour ces deux questions**, appelé par les trois gestes :
 * trois copies de la même garde finissent par diverger, et c'est celle qu'on
 * aurait oublié de corriger qui laisserait retoucher une facture partie.
 *
 * **Le `devisId` sort d'ici, et il n'est pas décoratif** (migration 0086) : il
 * décide du bloc d'une ligne neuve (`factureNeeSansDevis`). Le lire dans la
 * même requête que le statut évite un second aller à la base, et surtout
 * évite qu'il soit lu ailleurs, autrement.
 */
async function factureEncoreEnBrouillon(
  tx: DbOrTx,
  factureId: string
): Promise<{ ok: true; devisId: string | null; sansTva: boolean } | Refus> {
  // **Le régime se lit avec elle, au jour du geste** (6 décembre 2026) : une
  // ligne posée sur une facture en franchise ne porte aucune TVA, comme sous
  // la sous-traitance (`sansTva`).
  const [f] = await tx
    .select({
      statut: factures.statut,
      devisId: factures.devisId,
      autoliquidation: factures.autoliquidation,
      regimeTva: entreprises.regimeTva,
    })
    .from(factures)
    .innerJoin(entreprises, eq(entreprises.id, factures.entrepriseId))
    .where(eq(factures.id, factureId))
    .limit(1);
  // `withEntreprise` borne déjà à son entreprise : une facture d'à côté n'est
  // pas « refusée », elle n'existe tout simplement pas pour cette requête.
  if (!f) return { ok: false, raison: "Cette facture est introuvable." };
  if (f.statut !== "brouillon") {
    return { ok: false, raison: "La facture est déjà arrêtée : elle ne se réécrit plus." };
  }
  return { ok: true, devisId: f.devisId, sansTva: sansTva(f) };
}

/** Ce qu'une ligne neuve porte en naissant. */
type ContenuDeLigne = {
  libelle: string;
  quantite: string;
  prixUnitaire: string;
  montant: string;
  unite: string | null;
};

/**
 * Pose une ligne neuve sur une facture encore en brouillon : son rang, son
 * bloc, son taux. **Une seule écriture pour les deux gestes** (la ligne vide,
 * la main d'œuvre de sa feuille), sans quoi le second rangerait autrement.
 *
 * **Le taux se relit ici** (`tauxTvaValide`, la fonction de la feuille de la
 * TVA) : depuis le 4 novembre 2026, il le TAPE (« 8,5 »). PostgreSQL refusait
 * la virgule par une exception, que l'écran n'aurait jamais pu dire ; un taux
 * illisible se refuse maintenant avec ses mots. `null` : celui de la facture.
 */
async function poserUneLigne(
  tx: DbOrTx,
  ctx: Ctx,
  factureId: string,
  garde: { devisId: string | null; sansTva: boolean },
  taux: string | null | undefined,
  contenu: ContenuDeLigne,
  /** La ligne vide de sa TVA, que l'écran désigne pour qu'elle soit remplie plutôt qu'une de plus (`laLigneVide`). */
  aRemplir: string | null = null
): Promise<{ ok: true; ligne: LigneSupplementaire } | Refus> {
  const tauxLu = taux === null || taux === undefined ? null : tauxTvaValide(taux);
  if (taux !== null && taux !== undefined && tauxLu === null) {
    return { ok: false, raison: `« ${String(taux).trim()} » n'est pas un taux de TVA.` };
  }
  const tauxTva = garde.sansTva ? TAUX_SANS_TVA : tauxLu;

  // Ce qu'une ligne neuve porte, posée ou remplie : une seule liste, sans
  // quoi la ligne remplie garderait un jour un forfait ou une forme d'avant.
  const valeurs = {
    entrepriseId: ctx.entrepriseId,
    factureId,
    ...contenu,
    miseEnForme: null,
    reference: null,
    lignesDuForfait: null,
    // Une pièce sans TVA (sous-traitance ou franchise) : une ligne neuve naît
    // sans TVA, quel que soit le taux de la catégorie où il l'ajoute (`sansTva`).
    tauxTva,
    // **Sur une facture directe, c'est une ligne ORDINAIRE** (migration
    // 0085). La marquer « supplément » ferait imprimer au client le titre
    // « TRAVAUX SUPPLÉMENTAIRES » au-dessus de la seule chose qu'on lui
    // facture — supplémentaire à quoi ? La règle est celle de l'écran,
    // appelée et non redite ici.
    supplement: !factureNeeSansDevis(garde),
  };

  // **La ligne vide se remplit à sa place**, juste sous la bande de sa TVA
  // (`laLigneVide`, sa capture du 30 décembre 2026). Relue ici : l'écran a pu
  // vieillir, et une ligne où quelque chose s'est écrit entre-temps, un
  // forfait ou une ligne du devis ne se réécrit pas ; la ligne neuve se pose
  // alors après.
  if (aRemplir !== null) {
    const [vide] = await tx
      .select()
      .from(lignesFacture)
      .where(and(eq(lignesFacture.id, aRemplir), eq(lignesFacture.factureId, factureId)))
      .limit(1);
    if (vide && !ligneDuDevis(garde, vide) && estUneLigneARemplir({ ...vide, forfait: vide.lignesDuForfait !== null })) {
      const [remplie] = await tx.update(lignesFacture).set(valeurs).where(eq(lignesFacture.id, vide.id)).returning();
      return { ok: true, ligne: remplie };
    }
  }

  // Le rang se prend APRÈS la dernière ligne de la facture, suppléments
  // compris : deux lignes au même rang se rendraient dans un ordre que la
  // base choisit, et il changerait d'un affichage à l'autre.
  const [dernier] = await tx
    .select({ ordre: lignesFacture.ordre })
    .from(lignesFacture)
    .where(eq(lignesFacture.factureId, factureId))
    .orderBy(desc(lignesFacture.ordre))
    .limit(1);

  const [ligne] = await tx
    .insert(lignesFacture)
    .values({ ...valeurs, ordre: (dernier?.ordre ?? 0) + 1 })
    .returning();

  return { ok: true, ligne };
}

/**
 * Ajoute une ligne vide, que le patron remplit sur place.
 *
 * **Vide, et non « à remplir plus tard »** : c'est le geste du devis, où
 * « + Ajouter une ligne » pose une ligne qu'on remplit sur place. Le montant
 * suit la saisie ; tant qu'il n'y a pas de prix, l'écran écrit « à chiffrer »
 * plutôt que « 0,00 € » — un zéro se lit « gratuit » (sa correction du 26 août).
 */
export async function ajouterLigneDeFacture(
  ctx: Ctx,
  factureId: string,
  taux?: string | null
): Promise<{ ok: true; ligne: LigneSupplementaire } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    return poserUneLigne(tx, ctx, factureId, garde, taux, {
      libelle: "",
      quantite: "1",
      prixUnitaire: "0",
      montant: "0",
      unite: null,
    });
  });
}

/**
 * LA MAIN D'ŒUVRE DE SA FEUILLE, SUR LA FACTURE — sa planche du 4 novembre
 * 2026 (`appli/soignee/facture.html`, page « ts »).
 *
 * La ligne arrive comme sur le devis : « Main d'œuvre », en jours d'homme au
 * prix du jour, ou au nom d'un partenaire, déjà RECALCULÉE au serveur par
 * `ligneDuChoix` (jamais le prix que l'écran annonçait). Dans la TVA où il a
 * appuyé ; sur une facture née d'un devis, c'est un travail en plus.
 *
 * **« dont main d'œuvre HT » la compte dans la même transaction**
 * (`mainDoeuvreApresUnAjout`) : la facture garde un montant, pas la somme de
 * lignes qu'elle ne sait pas reconnaître (§459). À chiffrer, il ne bouge pas.
 */
export async function ajouterMainDoeuvreDeFacture(
  ctx: Ctx,
  factureId: string,
  taux: string | null,
  mainOeuvre: LigneDeMainOeuvre,
  /** La ligne vide de cette TVA, remplie plutôt qu'une de plus (`poserUneLigne`). */
  aRemplir: string | null = null
): Promise<{ ok: true; ligne: LigneSupplementaire; mainDoeuvreHt: string | null } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const montant = montantDeLaMainOeuvre(mainOeuvre);
    const pose = await poserUneLigne(tx, ctx, factureId, garde, taux, {
      libelle: mainOeuvre.libelle,
      quantite: mainOeuvre.quantite,
      prixUnitaire: mainOeuvre.prixUnitaire ?? "0",
      montant: montant ?? "0",
      unite: uniteAdmise(mainOeuvre.unite),
    }, aRemplir);
    if (!pose.ok) return pose;

    const [f] = await tx
      .select({ mainDoeuvreHt: factures.mainDoeuvreHt })
      .from(factures)
      .where(eq(factures.id, factureId))
      .limit(1);
    const avant = f?.mainDoeuvreHt ?? null;
    const mainDoeuvreHt = mainDoeuvreApresUnAjout(avant, montant, await brutHtDeLaFacture(tx, factureId));
    if (mainDoeuvreHt !== avant) {
      await tx.update(factures).set({ mainDoeuvreHt }).where(eq(factures.id, factureId));
    }
    return { ok: true, ligne: pose.ligne, mainDoeuvreHt };
  });
}

/**
 * Corrige une ligne — libellé, quantité, prix, ou son taux. Une ligne du devis
 * comme un travail en plus (sa demande du 17 décembre 2026) : elle garde son
 * bloc, son prix change, et le total suit.
 *
 * **« dont main d'œuvre HT » reste une part du total** : un prix qui baisse le
 * ramène sous le nouveau total (`mainDoeuvreTenueSousLeTotal`), et l'écran
 * reçoit ce que la base a retenu.
 */
export async function majLigneDeFacture(
  ctx: Ctx,
  factureId: string,
  ligneId: string,
  champs: {
    libelle?: string;
    quantite?: string;
    prixUnitaire?: string;
    /** « ml », « m³ »… — vide : aucune. Même colonne que le devis (0092). */
    unite?: string | null;
    /** La référence de l'article (migration 0278), relue comme sur le devis : vide, aucune. */
    reference?: string | null;
    tauxTva?: string | null;
    /** La forme de la description, posée au bandeau comme sur le devis (migration 0220). */
    miseEnForme?: unknown;
  }
): Promise<
  | { ok: true; montant: string; mainDoeuvreHt: string | null }
  | (Refus & { enBase: { quantite: string; prixUnitaire: string } | null })
> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return { ...garde, enBase: null };

    const [avant] = await tx
      .select()
      .from(lignesFacture)
      .where(and(eq(lignesFacture.id, ligneId), eq(lignesFacture.factureId, factureId)))
      .limit(1);
    if (!avant) return { ok: false, raison: "Cette ligne n'est plus sur la facture : rechargez la page.", enBase: null };

    // **Ce que le champ porte se LIT ici, pas à l'écran** — sa capture du
    // 15 septembre 2026 : « 2,50 » tapé au clavier français, PostgreSQL refuse
    // la virgule, et la ligne « Érigerons » ne s'enregistrait plus. L'écran du
    // devis normalisait avant d'envoyer ; celui de la facture non — et le
    // prochain écran aurait refait le même défaut (`CLAUDE.md` §4 quater). Une
    // case vidée vaut « 1 » et « 0 », comme sur le devis ; ce qui n'est pas un
    // nombre se refuse avec ses mots, jamais par « Réessayez ».
    //
    // **Le nombre d'une ligne se lit par la règle du devis** (`lireLeNombreDeLigne`),
    // sa réponse du 17 décembre 2026 : refuser le prix négatif. Le devis le
    // refusait depuis l'audit du 26 octobre ; la facture lisait par
    // `chiffreCanonique` seul, et « -50 » retirait 50 € sans le dire, alors que
    // le retrait d'une ligne enlève désormais ce qui n'a pas été fait. La même
    // règle refuse aussi le démesuré, que PostgreSQL rendait en erreur 500.
    // La règle dit elle-même pourquoi elle refuse, avec les mots du devis
    // (`lireLeNombreTape`) : la phrase ne s'écrit plus ici.
    const lire = (saisi: string | undefined, enBase: string, defaut: string, quoi: CaseDeLigne) => {
      if (saisi === undefined) return { ok: true as const, valeur: enBase };
      if (saisi.trim() === "") return { ok: true as const, valeur: defaut };
      return lireLeNombreTape(saisi, quoi, "sur une ligne");
    };
    // **Un refus rend ce que la ligne garde en base**, et l'écran s'y remet
    // (`persisterLigne`) : il calcule le total sur ce qu'il tape, et sans cela
    // il annonçait 600 € sur le « -50 » refusé pendant que la base gardait
    // 1 140 €, jusqu'au rechargement (suite navigateur, 17 décembre 2026).
    const enBase = { quantite: avant.quantite, prixUnitaire: avant.prixUnitaire };
    const quantite = lire(champs.quantite, avant.quantite, "1", "une quantité");
    if (!quantite.ok) return { ...quantite, enBase };
    const prixUnitaire = lire(champs.prixUnitaire, avant.prixUnitaire, "0", "un prix");
    if (!prixUnitaire.ok) return { ...prixUnitaire, enBase };
    const montant = montantDeLaLigne(quantite.valeur, prixUnitaire.valeur);

    await tx
      .update(lignesFacture)
      .set({
        libelle: champs.libelle ?? avant.libelle,
        quantite: quantite.valeur,
        prixUnitaire: prixUnitaire.valeur,
        montant,
        ...(champs.unite !== undefined ? { unite: uniteAdmise(champs.unite) } : {}),
        ...(champs.reference !== undefined ? { reference: referenceDuPrix(champs.reference) } : {}),
        // **La forme se relit ici, jamais telle qu'elle arrive** : l'action
        // s'appelle avec l'objet qu'on veut. Seuls les morceaux de la liste
        // fermée passent, et seulement si leur texte redonne le libellé
        // (`formeDuLibelle`, la même règle que les lignes du devis).
        ...(champs.miseEnForme !== undefined
          ? { miseEnForme: formeDuLibelle(champs.libelle ?? avant.libelle, champs.miseEnForme) }
          : {}),
        // `undefined` : on ne touche pas au taux. `null` : on le RETIRE, et la
        // ligne retombe sur celui de la facture. Les confondre effacerait le
        // taux à chaque correction de libellé.
        // Sans TVA (sous-traitance ou franchise) : aucun taux ne s'y pose.
        ...(champs.tauxTva !== undefined && !garde.sansTva ? { tauxTva: champs.tauxTva } : {}),
      })
      .where(eq(lignesFacture.id, ligneId));

    return { ok: true, montant, mainDoeuvreHt: await mainDoeuvreTenueSousLeTotal(tx, factureId) };
  });
}

/**
 * Retire UNE ligne : une ligne du devis qui n'a pas été faite, ou un travail
 * en plus (sa demande du 17 décembre 2026). Le total suit, et « dont main
 * d'œuvre HT » reste une part du total (`mainDoeuvreTenueSousLeTotal`).
 *
 * **L'identifiant est obligatoire.** Sans lui, l'appel retirait toutes les
 * lignes qu'il avait le droit de toucher : tant que c'étaient les seuls
 * suppléments, c'était « refermer la catégorie ». Les lignes du devis étant
 * désormais permises, il aurait vidé la facture entière d'un appel. L'écran
 * retire une catégorie ligne à ligne (`retirerLaCategorie`).
 */
export async function retirerLignesDeFacture(
  ctx: Ctx,
  factureId: string,
  ligneId: string
): Promise<{ ok: true; retirees: number; mainDoeuvreHt: string | null } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;

    const retirees = await tx
      .delete(lignesFacture)
      .where(and(eq(lignesFacture.factureId, factureId), eq(lignesFacture.id, ligneId)))
      .returning({ id: lignesFacture.id });

    return { ok: true, retirees: retirees.length, mainDoeuvreHt: await mainDoeuvreTenueSousLeTotal(tx, factureId) };
  });
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LIER DES TRAVAUX EN PLUS EN UN FORFAIT, ET LES DÉLIER — sa planche du
 * 11 décembre 2026 (`appli/soignee/facture-lier-en-forfait.html`).
 *
 * Le geste du devis (`lierEnForfait`, `lignes-prix.ts`), sur la facture :
 *
 * | | |
 * |---|---|
 * | ce qui se lie | des lignes d'un MÊME bloc : le devis avec le devis, les travaux en plus entre eux. Le forfait garde leur provenance (17 décembre 2026) |
 * | la règle | `forfaitDesLignes`, rejouée sur les lignes lues ICI : l'écran n'envoie que des identifiants |
 * | un seul geste | le forfait, ses lignes gardées et le retrait des lignes liées dans la même transaction |
 * | « dont main d'œuvre » | inchangé : le total ne bouge pas d'un centime, et c'est un montant de la facture, pas des lignes |
 *
 * **Le rang des autres lignes ne bouge pas** : le forfait prend celui de la
 * première ligne liée, et « Délier » décale seulement ce qui suit. Renuméroter
 * toute la facture aurait réécrit les rangs des lignes du devis, que la
 * reprise du devis recopie avec les siens.
 */
export type LignesDeFactureApresLeForfait =
  | { ok: true; lignes: (typeof lignesFacture.$inferSelect)[]; ecrites: string[] }
  | Refus;

export async function lierEnForfaitSurLaFacture(
  ctx: Ctx,
  factureId: string,
  ids: readonly string[]
): Promise<LignesDeFactureApresLeForfait> {
  const voulues = [...new Set(ids)];
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const choisies = await tx
      .select()
      .from(lignesFacture)
      .where(and(eq(lignesFacture.factureId, factureId), inArray(lignesFacture.id, voulues)))
      .orderBy(asc(lignesFacture.ordre), asc(lignesFacture.id));
    if (choisies.length !== voulues.length) {
      return { ok: false, raison: "Une de ces lignes n'est plus sur la facture : rechargez la page." };
    }
    // **Un forfait ne mêle pas les deux blocs.** Le papier imprime le devis
    // puis « Travaux supplémentaires » (`document-commun.ts`) : un forfait fait
    // d'une ligne de chaque n'aurait pas de bloc où s'imprimer sans mentir sur
    // l'une des deux. Il prend la provenance de ses lignes.
    const enPlus = choisies[0]?.supplement === true;
    if (choisies.some((l) => (l.supplement === true) !== enPlus)) {
      return { ok: false, raison: "Une ligne du devis et un travail en plus ne se lient pas ensemble." };
    }
    const [f] = await tx.select({ tauxTva: factures.tauxTva }).from(factures).where(eq(factures.id, factureId)).limit(1);
    // Une ligne de facture n'a pas de drapeau « à chiffrer » : son prix est
    // celui qu'il a tapé, zéro compris, comme l'écran l'affiche.
    const regle = forfaitDesLignes(choisies, f.tauxTva, garde.sansTva);
    if (!regle.ok) return regle;

    const gardees: LigneDeFactureDuForfait[] = choisies.map((l) => ({
      libelle: l.libelle,
      miseEnForme: l.miseEnForme ?? null,
      quantite: l.quantite,
      prixUnitaire: l.prixUnitaire,
      unite: l.unite,
      tauxTva: l.tauxTva,
      reference: l.reference,
      lignesDuForfait: lireLesLignesDeFactureDuForfait(l.lignesDuForfait),
    }));
    const forfait = regle.forfait;
    const [pose] = await tx
      .insert(lignesFacture)
      .values({
        entrepriseId: ctx.entrepriseId,
        factureId,
        libelle: forfait.libelle,
        miseEnForme: forfait.miseEnForme,
        quantite: forfait.quantite,
        prixUnitaire: forfait.prixUnitaire,
        montant: montantDeLaLigne(forfait.quantite, forfait.prixUnitaire),
        unite: forfait.unite,
        tauxTva: garde.sansTva ? TAUX_SANS_TVA : forfait.tauxTva,
        ordre: choisies[0].ordre,
        supplement: enPlus,
        lignesDuForfait: gardees,
      })
      .returning({ id: lignesFacture.id });
    await tx.delete(lignesFacture).where(and(eq(lignesFacture.factureId, factureId), inArray(lignesFacture.id, voulues)));
    return { ok: true, lignes: await lignesDeLaFacture(tx, factureId), ecrites: [pose.id] };
  });
}

export async function delierLeForfaitDeLaFacture(
  ctx: Ctx,
  factureId: string,
  forfaitId: string
): Promise<LignesDeFactureApresLeForfait> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const [forfait] = await tx
      .select()
      .from(lignesFacture)
      .where(and(eq(lignesFacture.factureId, factureId), eq(lignesFacture.id, forfaitId)))
      .limit(1);
    if (!forfait) return { ok: false, raison: "Ce forfait n'est plus sur la facture : rechargez la page." };
    const gardees = lireLesLignesDeFactureDuForfait(forfait.lignesDuForfait);
    if (!gardees) return { ok: false, raison: "Les lignes de ce forfait ne sont plus lisibles : il ne se délie pas." };

    // Ce qui suit le forfait recule d'autant de rangs qu'il rend de lignes en
    // plus : l'ordre relatif de toute la facture est gardé.
    await tx
      .update(lignesFacture)
      .set({ ordre: sql`${lignesFacture.ordre} + ${gardees.length - 1}` })
      .where(and(eq(lignesFacture.factureId, factureId), gt(lignesFacture.ordre, forfait.ordre)));
    const rendues = await tx
      .insert(lignesFacture)
      .values(
        gardees.map((g, rang) => ({
          entrepriseId: ctx.entrepriseId,
          factureId,
          libelle: g.libelle,
          miseEnForme: g.miseEnForme ?? undefined,
          quantite: g.quantite,
          prixUnitaire: g.prixUnitaire,
          montant: montantDeLaLigne(g.quantite, g.prixUnitaire),
          unite: g.unite,
          reference: g.reference,
          tauxTva: garde.sansTva ? TAUX_SANS_TVA : g.tauxTva,
          ordre: forfait.ordre + rang,
          supplement: forfait.supplement,
          lignesDuForfait: g.lignesDuForfait,
        }))
      )
      .returning({ id: lignesFacture.id });
    await tx.delete(lignesFacture).where(and(eq(lignesFacture.id, forfaitId), eq(lignesFacture.factureId, factureId)));
    return { ok: true, lignes: await lignesDeLaFacture(tx, factureId), ecrites: rendues.map((r) => r.id) };
  });
}

/**
 * GLISSER UNE LIGNE DE LA FACTURE — sa demande du 17 décembre 2026 : *« il
 * faut faire exactement la même chose que pour les devis »*. Le geste du devis
 * (`glisserLigneDuDevis`), sur la facture encore en brouillon.
 *
 * L'écran n'envoie que la ligne, la TVA et sa voisine du dessous : la base
 * relit ses lignes et rejoue la règle de l'écran (`poserLaLigneSurLaFacture`),
 * qui garde chaque ligne dans son bloc. Un onglet resté ouvert ne réécrit donc
 * pas un ordre que la base n'a plus. **Les rangs se renumérotent dans l'ordre
 * relu**, ceux de l'autre bloc compris quand ils glissent d'un cran : deux
 * lignes au même rang se rendraient dans un ordre que la base choisit.
 */
export async function glisserLigneSurLaFacture(
  ctx: Ctx,
  factureId: string,
  ligneId: string,
  place: PlaceDansLeDevis
): Promise<{ ok: true; change: boolean } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const lignes = await tx
      .select({ id: lignesFacture.id, tauxTva: lignesFacture.tauxTva, supplement: lignesFacture.supplement, ordre: lignesFacture.ordre })
      .from(lignesFacture)
      .where(eq(lignesFacture.factureId, factureId))
      .orderBy(asc(lignesFacture.ordre), asc(lignesFacture.id));
    if (!lignes.some((l) => l.id === ligneId)) {
      return { ok: false, raison: "Cette ligne n'est plus sur la facture : rechargez la page." };
    }
    const [f] = await tx.select({ tauxTva: factures.tauxTva }).from(factures).where(eq(factures.id, factureId)).limit(1);
    const pose = poserLaLigneSurLaFacture(lignes, garde, ligneId, place, f!.tauxTva, garde.sansTva);
    if (!pose.change) return { ok: true, change: false };
    for (const { id, ...ecrit } of ecrituresDuGlisse(lignes, pose, ligneId)) {
      await tx
        .update(lignesFacture)
        .set({ ...ecrit })
        .where(and(eq(lignesFacture.id, id), eq(lignesFacture.factureId, factureId)));
    }
    return { ok: true, change: true };
  });
}

async function lignesDeLaFacture(tx: DbOrTx, factureId: string) {
  return tx
    .select()
    .from(lignesFacture)
    .where(eq(lignesFacture.factureId, factureId))
    .orderBy(asc(lignesFacture.ordre), asc(lignesFacture.id));
}

export async function majEcheanceFacture(
  ctx: Ctx,
  factureId: string,
  dateEcheanceIso: string
): Promise<{ ok: true; dateEcheance: string } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [f] = await tx
      .select({
        dateEmission: factures.dateEmission,
        statut: factures.statut,
        clientNom: factures.clientNom,
        clientCivilite: factures.clientCivilite,
      })
      .from(factures)
      .where(eq(factures.id, factureId))
      .limit(1);
    // `withEntreprise` borne déjà à son entreprise : une facture d'à côté n'est
    // pas « refusée », elle n'existe tout simplement pas pour cette requête.
    if (!f) return { ok: false, raison: "Cette facture est introuvable." };
    if (f.statut !== "brouillon") {
      return { ok: false, raison: "La facture est déjà arrêtée : son échéance ne change plus." };
    }
    // **30 jours au plus pour un client public**, revérifié ici : l'écran borne
    // le calendrier, mais une saisie peut arriver d'ailleurs.
    const v = validerEcheance(
      f.dateEmission,
      dateEcheanceIso,
      echeanceMaxJours(estUnClientPublic(f.clientNom, f.clientCivilite))
    );
    if (!v.ok) return v;
    await tx.update(factures).set({ dateEcheance: v.iso }).where(eq(factures.id, factureId));
    return { ok: true, dateEcheance: v.iso };
  });
}

/**
 * LE PRIX ACCORDÉ AU CLIENT, SUR UNE FACTURE.
 *
 * **Sa demande du 11 septembre 2026 :** *« on n'a pas mis la réduction client
 * cliquable comme sur le devis »*. Le geste existait sur le devis depuis le
 * 16 août ; la facture, elle, savait AFFICHER une remise reprise du devis mais
 * n'avait aucun moyen d'en poser une.
 *
 * **Le pourcentage est relu, jamais cru sur parole** : `pourcentValide` est la
 * même fonction qui sert au devis, à l'écran et au document. Ce qu'elle refuse
 * — un texte, un nombre hors bornes, zéro — vaut « aucune réduction », et la
 * colonne redevient nulle plutôt que de garder un « 0 » qui ferait imprimer une
 * ligne vide sur la facture du client.
 *
 * **LES DEUX COLONNES VONT ENSEMBLE — et la base le fait respecter.** La
 * première version de cette fonction n'écrivait que le pourcentage, en se
 * disant que le montant se recalcule ; PostgreSQL l'a refusée sur
 * `factures_reduction_paire_ck` (migration 0048). La contrainte a raison, et sa
 * raison est écrite là-bas : un pourcentage sans montant laisse le document
 * incapable de dire ce qu'il a retiré.
 *
 * Le montant est donc calculé sur les lignes du moment, par la même fonction
 * que l'écran et le PDF (`totauxAvecReduction`) — jamais par une seconde
 * arithmétique. Il est REFIGÉ à l'arrêt de la facture (`emettreFacture`), ce
 * qui règle le cas d'une ligne corrigée après la remise : en brouillon, l'écran
 * recalcule à chaque affichage, et la pièce qui part porte le bon chiffre.
 */
export async function majReductionDeFacture(
  ctx: Ctx,
  factureId: string,
  pourcentBrut: string | null
): Promise<{ ok: true; reductionPourcent: string | null } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    // **La remise d'un devis appartient au devis** (sa « A » du 7 octobre
    // 2026) : le client l'a acceptée, la facture la reprend telle quelle. La
    // retirer ici refacturait le devis plein tarif. Elle ne se pose que sur
    // une facture née sans devis.
    if (garde.devisId !== null) {
      return { ok: false, raison: "La remise vient du devis accepté : elle se change sur le devis." };
    }

    const pourcent = pourcentValide(pourcentBrut);

    const [f] = await tx
      .select({ tauxTva: factures.tauxTva })
      .from(factures)
      .where(eq(factures.id, factureId))
      .limit(1);
    const lignes = await tx
      .select({ montant: lignesFacture.montant, tauxTva: lignesFacture.tauxTva, supplement: lignesFacture.supplement })
      .from(lignesFacture)
      .where(eq(lignesFacture.factureId, factureId));
    const totaux = totauxAvecReduction(lignes, f?.tauxTva ?? TAUX_TVA_PAR_DEFAUT, pourcent);

    await tx
      .update(factures)
      .set({
        reductionPourcent: totaux.reductionPourcent,
        reductionMontant: totaux.reductionMontant,
      })
      .where(eq(factures.id, factureId));
    return { ok: true, reductionPourcent: totaux.reductionPourcent };
  });
}

/**
 * « dont main d'œuvre HT » sur la facture, tant qu'elle est en brouillon —
 * la même borne que le devis (`montantMainDoeuvreValide`) : une part ne
 * dépasse pas le tout. `null` ou une case vide retirent la ligne.
 *
 * **Un montant refusé ne la retire pas** (sa demande du 17 décembre 2026 :
 * *« Huit autres écrans acceptent encore un prix négatif »*). « -50 » valait
 * « aucune » et effaçait la main d'œuvre sans un mot. Le refus se rend avec
 * ce que la facture garde, et la case s'y remet.
 */
export async function majMainDoeuvreDeFacture(
  ctx: Ctx,
  factureId: string,
  valeur: string | null
): Promise<{ ok: true; mainDoeuvreHt: string | null } | (Refus & { mainDoeuvreHt?: string | null })> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const lu = lireUnMontantTape(valeur ?? "");
    if (!lu.ok) {
      const [f] = await tx
        .select({ mainDoeuvreHt: factures.mainDoeuvreHt })
        .from(factures)
        .where(eq(factures.id, factureId))
        .limit(1);
      return { ok: false, raison: lu.raison, mainDoeuvreHt: f?.mainDoeuvreHt ?? null };
    }
    const mainDoeuvreHt = montantMainDoeuvreValide(lu.montant, await brutHtDeLaFacture(tx, factureId));
    await tx.update(factures).set({ mainDoeuvreHt }).where(eq(factures.id, factureId));
    return { ok: true, mainDoeuvreHt };
  });
}

/**
 * « dont main d'œuvre HT » TENU SOUS LE TOTAL, après un geste qui change ce que
 * valent les lignes — sa demande du 17 décembre 2026.
 *
 * La borne (`montantMainDoeuvreValide`) n'était posée qu'à la saisie de la main
 * d'œuvre : le total ne pouvait que monter, les lignes du devis ne bougeant
 * pas. Depuis qu'une ligne du devis se retire ou baisse, une part pouvait
 * dépasser le tout, et le papier aurait imprimé « dont main d'œuvre 900 € »
 * sous un total de 300 €. La borne suit donc chaque écriture qui change le
 * total, dans la même transaction, par la même règle.
 *
 * **Elle ne fait que TENIR, jamais grossir** : un prix qui monte laisse « dont »
 * où il l'a mis. La facture ne sait pas reconnaître ses lignes de main d'œuvre
 * (§459, `lignes_facture` n'a pas leur drapeau) : retirer une ligne de main
 * d'œuvre ne retire donc rien de « dont » tant qu'il reste sous le total.
 */
async function mainDoeuvreTenueSousLeTotal(tx: DbOrTx, factureId: string): Promise<string | null> {
  const [f] = await tx
    .select({ mainDoeuvreHt: factures.mainDoeuvreHt })
    .from(factures)
    .where(eq(factures.id, factureId))
    .limit(1);
  const avant = f?.mainDoeuvreHt ?? null;
  if (avant === null) return null;
  const tenue = montantMainDoeuvreValide(avant, await brutHtDeLaFacture(tx, factureId));
  if (tenue !== avant) await tx.update(factures).set({ mainDoeuvreHt: tenue }).where(eq(factures.id, factureId));
  return tenue;
}

/**
 * Le plafond de « dont main d'œuvre HT » : ce que valent les lignes, avant
 * remise, par la règle des totaux. **Une seule lecture** pour la saisie, la
 * feuille et les gestes sur les lignes, qui bornent au même chiffre.
 */
async function brutHtDeLaFacture(tx: DbOrTx, factureId: string): Promise<string> {
  const [f] = await tx.select({ tauxTva: factures.tauxTva }).from(factures).where(eq(factures.id, factureId)).limit(1);
  const lignes = await tx
    .select({ montant: lignesFacture.montant, tauxTva: lignesFacture.tauxTva })
    .from(lignesFacture)
    .where(eq(lignesFacture.factureId, factureId));
  return totauxAvecReduction(lignes, f?.tauxTva ?? TAUX_TVA_PAR_DEFAUT, null).brutHt;
}

/** Son titre sur la facture (migration 0092). Vide : aucun. */
export async function majTitreDeFacture(
  ctx: Ctx,
  factureId: string,
  titre: string | null
): Promise<{ ok: true; titre: string | null } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const propre = titre?.trim() || null;
    await tx.update(factures).set({ titre: propre }).where(eq(factures.id, factureId));
    return { ok: true, titre: propre };
  });
}

/**
 * LES DEUX NUMÉROS DE CHORUS PRO, sur une facture encore en brouillon — ses
 * choix du 22 octobre 2026 (`appli/facture-mairie-chorus.html`).
 *
 * Le numéro d'engagement est celui de SON bon de commande ; le code service,
 * repris de la fiche, se change ici pour elle seule. **Vide est permis** :
 * certaines mairies n'en donnent pas, et bloquer la facture la laisserait
 * impayée pour un champ qu'elles n'exigent pas. Une facture arrêtée ne change
 * plus : ce qu'elle porte est parti.
 */
export async function majReferencesChorusFacture(
  ctx: Ctx,
  factureId: string,
  saisie: { numeroEngagement: string; codeService: string }
): Promise<{ ok: true; numeroEngagement: string | null; codeService: string | null } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const numeroEngagement = referenceChorusLue(saisie.numeroEngagement) || null;
    const codeService = referenceChorusLue(saisie.codeService) || null;
    await tx
      .update(factures)
      .set({ clientNumeroEngagement: numeroEngagement, clientCodeService: codeService })
      .where(eq(factures.id, factureId));
    return { ok: true, numeroEngagement, codeService };
  });
}

/**
 * Corrige la date des travaux d'une facture encore en brouillon — son choix 6A.
 *
 * Vide se refuse : la date est une mention de la pièce, et c'est le planning
 * qui l'a proposée. Une date qui n'en est pas une aussi, avec ses mots.
 */
export async function majDateTravauxFacture(
  ctx: Ctx,
  factureId: string,
  date: string
): Promise<{ ok: true; dateTravaux: string } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const jour = date.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(jour) || Number.isNaN(Date.parse(`${jour}T12:00:00Z`))) {
      return { ok: false, raison: "Choisissez la date des travaux." };
    }
    await tx.update(factures).set({ dateTravaux: jour }).where(eq(factures.id, factureId));
    return { ok: true, dateTravaux: jour };
  });
}

/**
 * SOUS-TRAITANCE, SANS TVA — le bouton de la facture (`src/lib/autoliquidation.ts`).
 *
 * **Refusé en franchise** : un artisan en franchise ne facture déjà aucune TVA,
 * et sa pièce porte « art. 293 B » ; l'autoliquidation est une mécanique
 * d'assujetti. Les deux mentions côte à côte se contrediraient.
 *
 * En l'activant, le numéro de TVA du donneur d'ordre se reprend de sa fiche
 * s'il y est (son choix 5B) ; il reste modifiable sur la facture.
 */
export async function majAutoliquidationFacture(
  ctx: Ctx,
  factureId: string,
  active: boolean
): Promise<{ ok: true; autoliquidation: boolean; clientNumeroTva: string | null } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const [f] = await tx
      .select({
        chantierId: factures.chantierId,
        devisId: factures.devisId,
        clientNom: factures.clientNom,
        clientCivilite: factures.clientCivilite,
        autoliquidation: factures.autoliquidation,
        clientNumeroTva: factures.clientNumeroTva,
      })
      .from(factures)
      .where(eq(factures.id, factureId))
      .limit(1);
    if (!f) return { ok: false, raison: "Cette facture est introuvable." };
    if (f.autoliquidation === active) {
      return { ok: true, autoliquidation: active, clientNumeroTva: f.clientNumeroTva };
    }
    // **Une facture née d'un devis SUIT le devis, dans les deux sens** — sa
    // remarque du 4 octobre 2026, *« le bouton sur la facture ne sert plus à
    // rien »*. Le client a accepté un prix avec ou sans TVA ; la facture ne le
    // contredit pas. Le bouton ne vit plus que sur une facture faite sans devis.
    if (f.devisId) {
      return { ok: false, raison: "La sous-traitance suit le devis : c'est sur le devis qu'elle se change." };
    }

    if (active) {
      if ((await regimeDuCompte(tx, ctx.entrepriseId)) === "franchise") {
        return { ok: false, raison: "En franchise de TVA, vos factures sont déjà sans TVA." };
      }
      if (!estUneEntreprise(f.clientNom, f.clientCivilite)) {
        return { ok: false, raison: "La sous-traitance se fait pour une entreprise : choisissez Entreprise sur sa fiche." };
      }
      const [fiche] = await tx
        .select({ numeroTva: clients.numeroTva })
        .from(chantiers)
        .innerJoin(clients, eq(clients.id, chantiers.clientId))
        .where(eq(chantiers.id, f.chantierId))
        .limit(1);
      const numero = f.clientNumeroTva ?? fiche?.numeroTva ?? null;
      await poserLesTauxSansTva(tx, factureId);
      await tx
        .update(factures)
        .set({ autoliquidation: true, clientNumeroTva: numero })
        .where(eq(factures.id, factureId));
      return { ok: true, autoliquidation: true, clientNumeroTva: numero };
    }

    await rendreLesTaux(tx, ctx.entrepriseId, factureId);
    await tx.update(factures).set({ autoliquidation: false }).where(eq(factures.id, factureId));
    return { ok: true, autoliquidation: false, clientNumeroTva: f.clientNumeroTva };
  });
}

/**
 * « Cette facture » (son choix A du 27 décembre 2026) : chez qui fait les
 * deux, ce que la facture porte. Elle se change tant qu'elle est un
 * brouillon ; l'action a déjà lu la valeur.
 */
export async function majCategorieDeLaFacture(
  ctx: Ctx,
  factureId: string,
  categorie: CeQueLOnFacture
): Promise<{ ok: true; categorie: CeQueLOnFacture } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    await tx.update(factures).set({ categorieOperations: categorie }).where(eq(factures.id, factureId));
    return { ok: true, categorie };
  });
}

/**
 * LA CASE « SERVICES À LA PERSONNE » DE LA FACTURE (migration 0178).
 *
 * Reprise du devis, elle **se change encore tant que la facture est un
 * brouillon**, comme le reste de la facture (sa planche du 8 novembre 2026 :
 * décochée, la facture redevient normale) ; arrêtée, elle ne bouge plus
 * (`factureEncoreEnBrouillon`, et `trg_facture_immuable` derrière lui).
 *
 * Cochée seulement si elle existe : une entreprise déclarée et le client
 * PORTÉ par la facture, particulier (`laCaseExiste`, la règle de l'écran).
 */
export async function majServicesALaPersonneFacture(
  ctx: Ctx,
  factureId: string,
  coche: boolean
): Promise<{ ok: true; servicesALaPersonne: boolean } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    if (coche) {
      const [f] = await tx
        .select({ clientNom: factures.clientNom, clientCivilite: factures.clientCivilite })
        .from(factures)
        .where(eq(factures.id, factureId))
        .limit(1);
      const [e] = await tx
        .select({ declaree: entreprises.sapDeclaree })
        .from(entreprises)
        .where(eq(entreprises.id, ctx.entrepriseId))
        .limit(1);
      if (!e?.declaree) {
        return { ok: false, raison: "Votre entreprise n'est pas déclarée : voyez Mon entreprise." };
      }
      if (!laCaseExiste({ declaree: e.declaree, clientNom: f?.clientNom, clientCivilite: f?.clientCivilite ?? null })) {
        return { ok: false, raison: "Le crédit d'impôt est celui d'un particulier : ce client n'en est pas un." };
      }
    }
    await tx.update(factures).set({ servicesALaPersonne: coche }).where(eq(factures.id, factureId));
    return { ok: true, servicesALaPersonne: coche };
  });
}

/**
 * Le numéro de TVA du donneur d'ordre — retenu sur la facture ET sur sa fiche
 * (son choix 5B : *« mais avec la possibilité de modifier »*). La facture
 * suivante de ce client le reprendra ; il le corrige ici quand il change.
 */
export async function majTvaClientFacture(
  ctx: Ctx,
  factureId: string,
  saisi: string
): Promise<{ ok: true; clientNumeroTva: string } | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const garde = await factureEncoreEnBrouillon(tx, factureId);
    if (!garde.ok) return garde;
    const numero = numeroTvaLu(saisi);
    if (numero === null) {
      return { ok: false, raison: "Ce numéro de TVA n'a pas la bonne forme : FR suivi de 11 chiffres en France." };
    }
    const [f] = await tx
      .update(factures)
      .set({ clientNumeroTva: numero })
      .where(eq(factures.id, factureId))
      .returning({ chantierId: factures.chantierId });
    const [c] = f
      ? await tx.select({ clientId: chantiers.clientId }).from(chantiers).where(eq(chantiers.id, f.chantierId)).limit(1)
      : [];
    if (c?.clientId) {
      await tx.update(clients).set({ numeroTva: numero, updatedAt: new Date() }).where(eq(clients.id, c.clientId));
    }
    return { ok: true, clientNumeroTva: numero };
  });
}

/**
 * L'ÉMETTEUR DU JOUR TEL QUE LES MANQUES D'UNE FACTURE LE LISENT : celui que
 * la pièce portera en partant (`emetteurDuJour`), et le drapeau du registre,
 * qu'elle n'imprime pas. La facture des travaux et la facture d'acompte le
 * lisent pareil.
 */
export async function emetteurAVerifierDuJour(
  tx: DbOrTx,
  entrepriseId: string
): Promise<{ emetteur: Awaited<ReturnType<typeof emetteurDuJour>>; aVerifier: EmetteurAVerifier }> {
  const e = await emetteurDuJour(tx, entrepriseId);
  const [drapeau] = await tx
    .select({ siretAConfirmer: entreprises.siretAConfirmer })
    .from(entreprises)
    .where(eq(entreprises.id, entrepriseId))
    .limit(1);
  return {
    emetteur: e,
    aVerifier: {
      nom: e.entrepriseNom,
      adresse: e.entrepriseAdresse,
      siret: e.entrepriseSiret,
      formeJuridique: e.entrepriseFormeJuridique,
      capitalSocial: e.entrepriseCapitalSocial,
      villeRcs: e.entrepriseVilleRcs,
      mediateurNom: e.entrepriseMediateurNom,
      assureurDecennale: e.entrepriseAssureurDecennale,
      regimeTva: e.entrepriseRegimeTva,
      numeroTva: e.entrepriseNumeroTva,
      telephone: e.entrepriseTelephone,
      email: e.entrepriseEmail,
      adresseAssureurDecennale: e.entrepriseAdresseAssureurDecennale,
      siretAConfirmer: drapeau?.siretAConfirmer ?? false,
      attestationDecennale: !!e.entrepriseAttestationDecennaleCle,
    },
  };
}

/**
 * Ce qui manque à la facture pour partir en règle — son choix 1A du 3 octobre
 * 2026. Lu sur l'émetteur DU JOUR, celui que la pièce portera en partant
 * (`emetteurDuJour`), et sur le client figé sur la facture, au jour où elle
 * partirait (le SIRET du client au 1er septembre 2027).
 */
export async function manquesDeLaFactureAEmettre(ctx: Ctx, factureId: string, maintenant: Date = new Date()): Promise<Manque[]> {
  await reconfirmerLeSiret(ctx);
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [lue] = await tx.select().from(factures).where(eq(factures.id, factureId)).limit(1);
    if (!lue) return [];
    const f = await brouillonALaFiche(tx, lue);
    const { emetteur: e, aVerifier } = await emetteurAVerifierDuJour(tx, ctx.entrepriseId);
    return manquesDeLaFacture(
      aVerifier,
      {
        nom: f.clientNom,
        adresse: f.clientAdresse,
        adresseChantier: f.adresseChantier,
        civilite: f.clientCivilite,
        aLEtranger: f.clientALEtranger,
        siret: f.clientSiret,
      },
      { active: f.autoliquidation, numeroTvaClient: f.clientNumeroTva },
      e.entrepriseCeQueVousFacturez,
      jourIso(maintenant)
    );
  });
}

/**
 * La facture a été bâtie sur une version du devis que le client n'a plus :
 * elle ne part pas avant d'avoir repris la dernière (check-up du 7 octobre
 * 2026). Le bandeau « Reprendre ce devis » le disait, rien ne l'arrêtait, et
 * une facture émise ne se corrige plus que par un avoir.
 */
export class FactureEnRetardSurLeDevisError extends Error {
  constructor(numeroCommercial: string, numeroVersion: number) {
    super(
      `Le devis ${numeroCommercial} a été corrigé (v${numeroVersion}) : reprenez-le sur la facture avant de l'envoyer.`
    );
    this.name = "FactureEnRetardSurLeDevisError";
  }
}

/** Les règlements reçus dépassent le total : la phrase est celle de la règle. */
export class FactureReglementsAuDelaDuTotalError extends Error {
  constructor(phrase: string) {
    super(phrase);
    this.name = "FactureReglementsAuDelaDuTotalError";
  }
}

export class FactureDejaEmiseError extends Error {
  constructor() {
    super("Cette facture a déjà été émise.");
    this.name = "FactureDejaEmiseError";
  }
}

/**
 * La facture ferait passer le plafond majoré de la franchise (sa planche du
 * 5 novembre 2026, A et B). Ce n'est pas un refus : l'action le rend en
 * valeur, l'écran DEMANDE, et « L'envoyer sans TVA » la refait partir avec
 * `malgreLePlafond`. Le compte voyage avec l'erreur : c'est lui que l'arrêt
 * montre, calculé dans la même transaction que l'émission.
 */
export class FacturePasseLePlafondError extends Error {
  constructor(readonly arret: ArretDuPlafond) {
    super("Cette facture passe le plafond de la franchise.");
    this.name = "FacturePasseLePlafondError";
  }
}

/**
 * EN FRANCHISE, UNE FACTURE QUI PORTE ENCORE DE LA TVA NE PART PAS.
 *
 * Une TVA écrite sur une facture est due, même en franchise (BOFiP,
 * BOI-TVA-DECLA-40-10-20, § 60). Toute porte qui pose un taux la met déjà à
 * zéro (`sansTva`) ; celle-ci tient ce qui passerait quand même, un régime
 * changé pendant qu'une ligne s'écrivait. **Elle se remet sans TVA, après le
 * retour en arrière** (`emettreFacture`), et ne part pas : il relit le prix qui
 * partira avant de l'envoyer, ses montants ne changent pas sous son doigt.
 */
export class FactureAvecTvaEnFranchiseError extends Error {
  constructor() {
    super("En franchise, une facture ne porte pas de TVA : elle vient d'être remise sans TVA. Relisez son total, puis envoyez-la.");
    this.name = "FactureAvecTvaEnFranchiseError";
  }
}

/**
 * Fige la facture sur les montants confirmés — l'arrêt 3 franchi.
 *
 * Les montants sont recalculés depuis les lignes plutôt que repris tels quels :
 * le patron a pu corriger une ligne à l'écran de confirmation, et un total qui
 * ne correspondrait pas à son détail est le genre d'erreur qu'on ne rattrape
 * que par un avoir.
 */
/**
 * Rassemble ce que la facture imprime.
 *
 * Une seule construction pour l'aperçu et pour l'émission : deux finiraient par
 * ne plus décrire la même pièce, et l'écart n'apparaîtrait que chez le client.
 */
/**
 * Ce qui part sur le papier — et **les totaux s'y CALCULENT**, ils ne s'y
 * recopient plus.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **LE DÉFAUT DU 10 SEPTEMBRE 2026, et il est parti chez un client.** Le patron
 * ajoute un travail supplémentaire de 2 700 € ; son PDF liste bien les trois
 * lignes (4 450 €), écrit **Total HT 1 750 €**, **TVA 890 €** et **Total TTC
 * 2 100 €**. Trois chiffres, trois bases — et aucun ne tombe juste.
 *
 * **La cause était une DUPLICATION**, pas un calcul faux : cette fonction
 * recopiait `f.totalHt` et `f.totalTtc` des colonnes de la facture, pendant que
 * le bloc de totaux du PDF **recalculait la TVA depuis les lignes**
 * (`document-commun.ts`, `totauxAvecReduction`). Les colonnes datant d'avant
 * l'ajout, elles décrivaient une facture qui n'existait plus. C'est très
 * exactement ce que `CLAUDE.md` §3 interdit — *jamais de règle dupliquée entre
 * l'affichage et la vérification* —, et le §4 bis le redit pour l'arrosage :
 * *un récapitulatif se RECALCULE, il ne se recopie pas*.
 *
 * **Une seule source, donc : les lignes.** La même fonction qu'à l'émission,
 * appelée ici — et `emettreFacture` a cessé de passer ses trois totaux par
 * dessus, puisqu'ils se retrouvent identiques.
 *
 * **Ce que cela ne change PAS pour une facture émise.** Elle est immuable
 * (trigger PostgreSQL), ses lignes ne bougent plus : recalculer depuis elles
 * rend exactement ce que ses colonnes portent. Et son PDF, lui, est figé à
 * l'émission et jamais régénéré.
 */
/**
 * Ce que le papier de la facture lit AUTOUR de la ligne : le numéro et les
 * acomptes du devis d'origine, les conditions figées sur ce devis (ou celles
 * des Réglages pour une facture née sans devis), et les règlements reçus dans
 * l'ordre où ils sont tombés.
 *
 * **Le devis est figé, donc ces lectures le sont aussi** : une facture ne naît
 * que d'un devis envoyé (`lireDevisQuiFaitFoi`), qu'aucun geste ne modifie
 * plus. Lire au moment de composer ne fait donc pas changer la pièce.
 */
export type ComplementsDeLaFacture = {
  numeroDevis: string | null;
  acomptesDuDevis: AcompteDevis[];
  conditionsReglees: ConditionsLues;
  reglements: ReglementRecu[];
};

/**
 * Les conditions telles que les Réglages les disent AUJOURD'HUI — celles d'une
 * facture née sans devis, et celles de la facture d'exemple. Une seule lecture
 * pour les deux : l'exemple doit montrer ce que la prochaine vraie facture
 * imprimera, pas une recopie qui dériverait.
 */
async function conditionsDesReglages(tx: DbOrTx, entrepriseId: string): Promise<ConditionsLues> {
  const [e] = await tx.select().from(entreprises).where(eq(entreprises.id, entrepriseId)).limit(1);
  const c = conditionsDepuisEntreprise(e);
  return {
    acomptePourcent: c.acomptePourcent,
    delaiPaiementJours: c.delaiPaiementJours,
    moyensPaiement: c.moyensPaiement,
    rappelerPenalites: c.rappelerPenalites,
    textePied: c.textePied,
    conditionsGenerales: c.conditionsGenerales,
  };
}

export async function complementsDeLaFacture(
  tx: DbOrTx,
  entrepriseId: string,
  f: Pick<typeof factures.$inferSelect, "id" | "devisId">
): Promise<ComplementsDeLaFacture> {
  const [d] = f.devisId
    ? await tx.select().from(devis).where(eq(devis.id, f.devisId)).limit(1)
    : [];
  const acomptes = f.devisId
    ? await tx
        .select({ rang: acomptesDevis.rang, tauxCumule: acomptesDevis.tauxCumule, moment: acomptesDevis.moment })
        .from(acomptesDevis)
        .where(eq(acomptesDevis.devisId, f.devisId))
        .orderBy(asc(acomptesDevis.rang))
    : [];
  let conditionsReglees: ConditionsLues;
  if (d) {
    conditionsReglees = {
      acomptePourcent: d.acomptePourcent,
      delaiPaiementJours: d.delaiPaiementJours,
      moyensPaiement: d.moyensPaiement,
      rappelerPenalites: d.rappelerPenalites,
      textePied: d.textePied,
      conditionsGenerales: d.conditionsGenerales,
    };
  } else {
    conditionsReglees = await conditionsDesReglages(tx, entrepriseId);
  }
  return {
    numeroDevis: d ? numeroDuDevisSurLePapier(d.numeroCommercial, d.numeroVersion) : null,
    acomptesDuDevis: acomptes,
    conditionsReglees,
    // La lecture de l'écran, la seule (`lireReglements`) : le papier en
    // recopiait les colonnes une à une, et l'acompte qu'est chaque règlement
    // (migration 0237) n'y serait arrivé qu'à condition d'y penser deux fois.
    reglements: await lireReglements(tx, f.id),
  };
}

/**
 * Ce que le papier lit d'une facture, et rien de plus. **Resserré le
 * 26 septembre 2026 pour la facture d'exemple** : elle n'a ni identifiant, ni
 * chantier, ni date de création, et lui en inventer pour satisfaire la ligne
 * entière aurait été fabriquer une fausse facture. La vraie, elle, passe telle
 * quelle : sa ligne porte tous ces champs.
 */
export type FactureAImprimer = Pick<
  typeof factures.$inferSelect,
  | "numeroCommercial" | "dateEmission" | "dateEcheance" | "mainDoeuvreHt" | "titre"
  | "entrepriseNom" | "entrepriseRegimeTva" | "entrepriseAdresse" | "entrepriseSiret" | "entrepriseNumeroRm"
  | "entrepriseTelephone" | "entrepriseEmail" | "entrepriseIban" | "entrepriseTitulaireCompte"
  | "entrepriseFormeJuridique" | "entrepriseCapitalSocial" | "entrepriseVilleRcs"
  | "entrepriseAssureurDecennale" | "entrepriseAdresseAssureurDecennale" | "entrepriseContratDecennale" | "entrepriseCouvertureDecennale"
  | "entrepriseMediateurNom" | "entrepriseMediateurCoordonnees" | "entrepriseMentionsLegalesPosition"
  | "entrepriseNumeroTva" | "dateTravaux" | "autoliquidation" | "clientNumeroTva" | "clientSiret" | "clientALEtranger"
  | "entrepriseCeQueVousFacturez" | "entrepriseTvaSurLesDebits" | "categorieOperations"
  | "clientNumeroEngagement" | "clientCodeService"
  | "clientNom" | "clientCivilite" | "clientAdresse" | "clientTelephone" | "adresseChantier"
  | "conditionsPaiement" | "devise" | "tauxTva" | "reductionPourcent"
>;

export type LigneAImprimer = Pick<
  typeof lignesFacture.$inferSelect,
  "libelle" | "quantite" | "prixUnitaire" | "montant" | "tauxTva" | "unite" | "reference" | "supplement" | "ordre"
> & {
  /** La forme de la description (migration 0220) ; absente, elle s'écrit en texte simple. */
  miseEnForme?: unknown;
};

export function donneesFacture(
  f: FactureAImprimer,
  lignes: readonly LigneAImprimer[],
  complements: ComplementsDeLaFacture
): FacturePdfData {
  const modalites = modalitesDeLaFacture(f);
  const totaux = totauxAvecReduction(lignes, f.tauxTva, f.reductionPourcent);
  return {
    numeroCommercial: f.numeroCommercial,
    dateEmission: f.dateEmission,
    dateEcheance: f.dateEcheance,
    dateTravaux: f.dateTravaux,
    autoliquidation: f.autoliquidation,
    numeroDevis: complements.numeroDevis,
    categorieOperations: categorieDeLaFacture(f.entrepriseCeQueVousFacturez, f.categorieOperations),
    tvaSurLesDebits: f.entrepriseTvaSurLesDebits === true,
    // Le même papier que le devis (migration 0092).
    mainDoeuvreHt: f.mainDoeuvreHt,
    titre: f.titre,
    acomptesDuDevis: complements.acomptesDuDevis,
    reglements: complements.reglements,
    conditionsReglees: complements.conditionsReglees,
    entrepriseNom: f.entrepriseNom,
    regimeTva: f.entrepriseRegimeTva,
    entrepriseAdresse: f.entrepriseAdresse,
    entrepriseSiret: f.entrepriseSiret,
    entrepriseNumeroRm: f.entrepriseNumeroRm,
    entrepriseNumeroTva: f.entrepriseNumeroTva,
    entrepriseTelephone: f.entrepriseTelephone,
    entrepriseEmail: f.entrepriseEmail,
    // **LES MÊMES FONCTIONS QUE LA PAGE DU CLIENT** (`modalites-paiement.ts`) :
    // l'IBAN groupé par quatre, l'ordre du chèque, la consigne du libellé. Le
    // client reçoit deux pièces — cette page et ce PDF — et deux rédactions
    // séparées finiraient par lui donner deux consignes différentes pour le même
    // règlement (`CLAUDE.md` §3).
    entrepriseIban: modalites.ibanLisible,
    consignePaiement: consigneDuLibelle(f.numeroCommercial),
    ordreDuCheque: modalites.ordreDuCheque,
    entrepriseFormeJuridique: f.entrepriseFormeJuridique,
    entrepriseCapitalSocial: f.entrepriseCapitalSocial,
    entrepriseVilleRcs: f.entrepriseVilleRcs,
    // Relues sur le DOCUMENT, pas sur l'entreprise (migration 0094) : c'est ce
    // qui était vrai le jour où il est parti.
    entrepriseAssureurDecennale: f.entrepriseAssureurDecennale,
    entrepriseAdresseAssureurDecennale: f.entrepriseAdresseAssureurDecennale,
    entrepriseContratDecennale: f.entrepriseContratDecennale,
    entrepriseCouvertureDecennale: f.entrepriseCouvertureDecennale,
    entrepriseMediateurNom: f.entrepriseMediateurNom,
    entrepriseMediateurCoordonnees: f.entrepriseMediateurCoordonnees,
    entrepriseMentionsLegalesPosition: f.entrepriseMentionsLegalesPosition,
    clientNom: f.clientNom,
    clientCivilite: f.clientCivilite,
    clientSiret: f.clientSiret,
    clientALEtranger: f.clientALEtranger,
    clientNumeroEngagement: f.clientNumeroEngagement,
    clientCodeService: f.clientCodeService,
    clientAdresse: f.clientAdresse,
    clientTelephone: f.clientTelephone,
    // Seulement en sous-traitance : ailleurs, il n'a rien à faire sur la pièce.
    clientNumeroTva: f.autoliquidation ? f.clientNumeroTva : null,
    adresseChantier: f.adresseChantier,
    conditionsPaiement: f.conditionsPaiement,
    devise: f.devise,
    tauxTva: f.tauxTva,
    totalHt: totaux.totalHt,
    totalTva: totaux.totalTva,
    totalTtc: totaux.totalTtc,
    reductionPourcent: f.reductionPourcent,
    // **Le montant retiré suit les totaux, jamais la colonne.** Un montant resté
    // sur l'ancien HT donnerait un « Total HT après remise » qui ne serait la
    // différence de rien — le raisonnement était déjà écrit à l'émission.
    reductionMontant: totaux.reductionMontant,
    // L'aperçu du brouillon montre ce qui partira : sans la ligne laissée
    // vide, que l'émission efface (`emettreFacture`).
    lignes: lignesDuDocument(lignes)
      .sort((a, b) => a.ordre - b.ordre)
      .map((l) => ({
        libelle: l.libelle,
        miseEnForme: l.miseEnForme,
        quantite: l.quantite,
        prixUnitaire: l.prixUnitaire,
        montant: l.montant,
        // Le taux de sa catégorie voyage jusqu'au papier : sans lui, la facture
        // ventilerait tout sur le taux du document (migration 0073).
        tauxTva: l.tauxTva,
        unite: l.unite,
        // Sa référence, que la facture en cases imprime dans sa colonne (migration 0278).
        reference: l.reference,
        // **Et son bloc avec lui (migration 0082).** Sans cette ligne, le titre
        // « TRAVAUX SUPPLÉMENTAIRES » du PDF ne s'affichait JAMAIS : les lignes
        // arrivaient sans la colonne, et tout retombait dans le bloc du devis.
        supplement: l.supplement,
      })),
  };
}

/**
 * Le PDF d'une facture non encore émise, à la demande et jamais conservé.
 *
 * Comme pour le devis : seule la pièce réellement émise est archivée, et c'est
 * celle-là qui fait foi. Un brouillon régénéré à chaque ouverture ne peut pas
 * être pris pour la facture officielle.
 */
/**
 * L'allure, le logo, et l'attestation FIGÉE sur la pièce (son choix A du
 * 5 octobre 2026) : celle du jour où elle part, jamais celle d'aujourd'hui.
 */
async function habillageDeLaFacture(
  tx: DbOrTx,
  entrepriseId: string,
  f: CaseDuDocument & { entrepriseAttestationDecennaleCle: string | null; entrepriseAttestationDecennaleMime: string | null }
) {
  return {
    ...(await allureDesDocuments(tx, entrepriseId, "facture")),
    attestation: await attestationLue(f.entrepriseAttestationDecennaleCle, f.entrepriseAttestationDecennaleMime),
    // Le logo et la mention des services à la personne, quand la case est
    // retenue (migration 0178). La facture d'exemple ne porte pas la case.
    servicesALaPersonne: await papierServicesALaPersonne(tx, entrepriseId, f),
  };
}

export async function genererPdfFacturePourApercu(ctx: Ctx, factureId: string): Promise<Uint8Array> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [f] = await tx.select().from(factures).where(eq(factures.id, factureId)).limit(1);
    if (!f) throw new Error("Facture introuvable");
    const { donnees, habillage } = await cetteFactureAImprimer(tx, ctx.entrepriseId, f);
    return genererPdfFacture(donnees, habillage);
  });
}

async function cetteFactureAImprimer(tx: DbOrTx, entrepriseId: string, lue: typeof factures.$inferSelect) {
  const f = await brouillonALaFiche(tx, lue);
  const lignes = await tx.select().from(lignesFacture).where(eq(lignesFacture.factureId, f.id));
  // Un brouillon s'affiche avec l'émetteur qu'il emportera (`emettreFacture`) ;
  // une pièce émise, avec celui qu'elle porte, et rien d'autre.
  const papier =
    f.statut === "brouillon"
      ? { ...f, ...(await emetteurDuJour(tx, entrepriseId)) }
      : f;
  return {
    donnees: donneesFacture(papier, lignes, await complementsDeLaFacture(tx, entrepriseId, f)),
    habillage: await habillageDeLaFacture(tx, entrepriseId, papier),
  };
}

/**
 * La facture sur laquelle il règle son papier, la règle du devis
 * (`sonDevisDeReglage`) : sa dernière envoyée, sinon son dernier brouillon ;
 * sans aucune, `null` : jamais une facture d'exemple.
 */
async function saFactureDeReglage(tx: DbOrTx) {
  const [f] = await tx
    .select()
    .from(factures)
    .orderBy(desc(sql`${factures.statut} <> 'brouillon'`), sql`${factures.emiseLe} desc nulls last`, desc(factures.createdAt))
    .limit(1);
  return f ?? null;
}

/** La page de « Placer mon logo », pour la facture (`papierPourPlacerLeLogo`). */
export async function papierDeLaFacturePourPlacerLeLogo(ctx: Ctx): Promise<PapierAPlacer | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const f = await saFactureDeReglage(tx);
    if (!f) return null;
    const { donnees, habillage } = await cetteFactureAImprimer(tx, ctx.entrepriseId, f);
    return composerLePapierAPlacer(tx, ctx.entrepriseId, "facture", habillage, (h) => composerFacturePdf(donnees, h));
  });
}

/**
 * La page de « Votre tableau », pour la facture (sa B du 28 décembre 2026) :
 * la règle du devis (`papierDuTableau`), sur sa facture de réglage.
 */
export async function papierDuTableauDeLaFacture(
  ctx: Ctx
): Promise<{ pdf: Uint8Array; parties: NonNullable<TraceDocument["parties"]> } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const f = await saFactureDeReglage(tx);
    if (!f) return null;
    const { donnees, habillage } = await cetteFactureAImprimer(tx, ctx.entrepriseId, f);
    const { pdf, trace } = await composerFacturePdf(donnees, {
      ...habillage,
      ...(await habillageDesReglages(await reglagesARegler(tx, ctx.entrepriseId, "facture"))),
    });
    return { pdf, parties: (trace.parties ?? []).filter((p) => p.page === 1) };
  });
}

/**
 * ─── L'EXEMPLAIRE ACQUITTÉ — sa demande du 23 octobre 2026 ─────────────────
 *
 * *« La même facture avec la mention acquittée, même numéro, tout pareil »*,
 * pour l'assurance du client (`appli/facture-acquittee.html`).
 *
 * La pièce émise ne se réécrit pas : son PDF archivé reste celui du premier
 * envoi. Celui-ci se compose depuis ce que la ligne a FIGÉ (émetteur,
 * adresses, dates, lignes, allure), et les règlements d'aujourd'hui y
 * ajoutent leurs lignes, « Montants versés » et le tampon, par les mêmes
 * fonctions que le papier d'origine.
 *
 * **L'allure est celle figée à l'émission** (migration 0074), pas celle des
 * Réglages : un accent changé depuis rendrait une facture qui ne ressemble
 * plus à celle que le client a déjà. Une facture antérieure à 0074 n'en a pas
 * gardé ; elle prend l'allure du jour, faute de mieux. Le logo, lui, n'a
 * jamais été figé ; **sa place, si** (migration 0222) : celle du jour de
 * l'émission, `null` voulant dire la place d'avant, que toute facture plus
 * ancienne portait. **Sa forme de même** (migration 0278) : en cases ou
 * Cause, celle de l'émission.
 */
export async function pdfExemplaireAcquitte(
  tx: DbOrTx,
  entrepriseId: string,
  f: typeof factures.$inferSelect
): Promise<Uint8Array> {
  const lignes = await tx.select().from(lignesFacture).where(eq(lignesFacture.factureId, f.id));
  const complements = await complementsDeLaFacture(tx, entrepriseId, f);
  const habillage = await habillageDeLaFacture(tx, entrepriseId, f);
  const allure = allureDepuisColonnes({ typographie: f.docTypographie, fond: f.docFond, accent: f.docAccent });
  return genererPdfFacture(donneesFacture(f, lignes, complements), {
    ...habillage,
    allure: allure ?? habillage.allure,
    places: lirePlaces(f.docPlaces),
    forme: lireForme(f.docForme, "facture"),
  });
}

/**
 * LA FACTURE D'EXEMPLE — sa demande du 26 septembre 2026 : *« une fois qu'on
 * remplit toutes les infos concernant les devis facture, on a un bouton pour
 * visualiser à quoi il ressemblera, avec deux trois lignes factices avec des
 * TVA différentes »* (planche `appli/apercu-du-document.html`, « A et B »).
 *
 * **Le vrai papier, jamais un dessin à part** : `genererPdfFacture`, nourri de
 * l'identité, des conditions et de l'allure que les Réglages portent en ce
 * moment — exactement ce qu'une facture créée maintenant recopierait. Seuls le
 * client et les trois lignes sont factices (`facture-d-exemple.ts`).
 *
 * **Rien ne s'écrit.** Aucune ligne, aucun fichier rangé, et surtout aucun
 * numéro pris : le compteur se LIT, il ne s'incrémente pas. Une suite de
 * factures ne doit pas avoir de trou, et un aperçu n'a pas à en creuser un.
 */
export async function genererPdfFactureExemple(ctx: Ctx, maintenant: Date = new Date()): Promise<Uint8Array> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const { donnees, habillage } = await exempleAImprimer(tx, ctx.entrepriseId, maintenant);
    return genererPdfFacture(donnees, { ...habillage, exemple: true });
  });
}

/**
 * Le papier de l'exemple : l'identité, les conditions et l'habillage que les
 * Réglages portent en ce moment, un client et trois lignes factices. Lu sans
 * rien écrire, ni numéro pris (`numeroSansLePrendre`).
 */
async function exempleAImprimer(tx: DbOrTx, entrepriseId: string, maintenant: Date) {
  const identite = await emetteurDuJour(tx, entrepriseId);
  const exemple = factureDExemple(identite.entrepriseRegimeTva);
  const jour = jourIso(maintenant);
  const f: FactureAImprimer = {
    ...identite,
    ...exemple.client,
    numeroCommercial: await numeroSansLePrendre(tx, entrepriseId, maintenant),
    dateEmission: jour,
    dateEcheance: null,
    dateTravaux: jour,
    autoliquidation: false,
    // L'exemple porte le réglage de l'artisan, comme ses factures : rien de
    // choisi sur une facture qui n'existe pas.
    categorieOperations: null,
    clientNumeroTva: null,
    clientSiret: null,
    clientALEtranger: null,
    clientNumeroEngagement: null,
    clientCodeService: null,
    mainDoeuvreHt: null,
    titre: null,
    conditionsPaiement: null,
    devise: "EUR",
    tauxTva: exemple.tauxDuDocument,
    reductionPourcent: null,
  };
  const complements: ComplementsDeLaFacture = {
    numeroDevis: null,
    acomptesDuDevis: [],
    reglements: [],
    conditionsReglees: await conditionsDesReglages(tx, entrepriseId),
  };
  // L'attestation des Réglages, comme le reste de l'identité : l'exemple
  // montre ce qu'une facture créée maintenant emporterait.
  const habillage = await habillageDeLaFacture(tx, entrepriseId, identite);
  return { donnees: donneesFacture(f, exemple.lignes, complements), habillage };
}

/**
 * Le numéro que porterait la prochaine facture, LU sans être pris.
 *
 * Même format, même remise à zéro au 1ᵉʳ janvier que `attribuerNumero` : la
 * même fonction écrit le numéro (`ecrireNumero`), la même dit si l'année le
 * remet à 1 (`repartChaqueAnnee`). Seul le SELECT remplace l'UPDATE.
 */
async function numeroSansLePrendre(tx: DbOrTx, entrepriseId: string, maintenant: Date): Promise<string> {
  const { annee, mois } = moisDuPatron(maintenant);
  const format = await formatNumeroDe(tx, entrepriseId);
  const result: unknown = await tx.execute(sql`
    SELECT prochain_numero_facture AS prochain, annee_facture AS annee
    FROM entreprise_compteurs WHERE entreprise_id = ${entrepriseId}
  `);
  const [c] = (result as { rows: { prochain: number; annee: number | null }[] }).rows;
  const repart = repartChaqueAnnee(format) && c?.annee !== annee;
  const numero = !c || repart ? 1 : Number(c.prochain);
  return ecrireNumero(format, "facture", { annee, mois, numero });
}

/**
 * La plateforme n'a pas pris la facture : rien n'est émis, le brouillon reste
 * (son choix 3 B, `ARCHITECTURE.md` §555). Le message est la phrase rendue au
 * patron ; `famille` dit quel geste elle appelle.
 */
export class FacturePasPriseParLaPlateformeError extends Error {
  readonly famille: RefusDeLaPlateforme["famille"];
  constructor(refus: RefusDeLaPlateforme) {
    super(refus.raison);
    this.name = "FacturePasPriseParLaPlateformeError";
    this.famille = refus.famille;
  }
}

/**
 * L'Urssaf n'a pas pris la demande de paiement : rien n'est émis, le
 * brouillon reste, comme pour la plateforme (lot 3, `ARCHITECTURE.md` §577).
 * Le message est la phrase rendue au patron : un refus de la règle (« Une
 * facture par mois du calendrier ») ou celui de l'Urssaf.
 */
export class FacturePasPriseParLUrssafError extends Error {
  constructor(raison: string) {
    super(raison);
    this.name = "FacturePasPriseParLUrssafError";
  }
}

export async function emettreFacture(
  ctx: Ctx,
  factureId: string,
  maintenant: Date = new Date(),
  {
    malgreLePlafond = false,
    versLUrssaf = false,
    enPdf = false,
  }: {
    /** Son « L'envoyer sans TVA », après l'arrêt du plafond : rien d'autre ne le pose. */
    malgreLePlafond?: boolean;
    /** « Envoyer à l'Urssaf » : la demande de paiement part dans la même transaction (lot 3). */
    versLUrssaf?: boolean;
    /**
     * « Envoyer en PDF » (sa planche du 15 décembre 2026) : le jour du départ
     * s'écrit DANS l'arrêt, la seule écriture qu'une facture émise laisse
     * passer (migration 0235).
     */
    enPdf?: boolean;
  } = {}
) {
  try {
    return await emettreDansLaBase(ctx, factureId, maintenant, { malgreLePlafond, versLUrssaf, enPdf });
  } catch (err) {
    // **Après le retour en arrière**, sinon la marque partirait avec lui : la
    // liaison dit « coupée » jusqu'à ce qu'il remplace ses identifiants.
    if (err instanceof FacturePasPriseParLaPlateformeError && err.famille === "coupee") {
      await marquerLaPlateformeCoupee(ctx, maintenant);
    }
    if (err instanceof FactureAvecTvaEnFranchiseError) {
      await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
        mettreSansTvaCeQuiNEstPasParti(tx, ctx.entrepriseId)
      );
    }
    throw err;
  }
}

async function emettreDansLaBase(
  ctx: Ctx,
  factureId: string,
  maintenant: Date,
  { malgreLePlafond, versLUrssaf, enPdf }: { malgreLePlafond: boolean; versLUrssaf: boolean; enPdf: boolean }
) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [lue] = await tx.select().from(factures).where(eq(factures.id, factureId)).limit(1);
    if (!lue) throw new Error("Facture introuvable");
    if (lue.statut === "emise") throw new FactureDejaEmiseError();
    // Le client du jour, écrit avant tout le reste : la pièce, sa case et sa
    // Factur-X lisent la même ligne.
    const avant = await brouillonALaFiche(tx, lue);

    // La même règle que le bandeau de l'écran (`repriseDuDevis`), appelée ici
    // pour qu'aucun chemin ne fasse partir une facture sur un devis dépassé.
    const [foi] = await lireDevisQuiFaitFoi(tx, avant.chantierId);
    const reprise = repriseDuDevis(
      { devisId: avant.devisId, statut: "brouillon" },
      foi ? { id: foi.id, numeroCommercial: foi.numeroCommercial, numeroVersion: foi.numeroVersion } : null
    );
    if (!reprise.aJour) throw new FactureEnRetardSurLeDevisError(reprise.numeroCommercial, reprise.numeroVersion);

    const toutes = await tx
      .select()
      .from(lignesFacture)
      .where(eq(lignesFacture.factureId, factureId));
    // **Une ligne sans rien ne part pas — 29 septembre 2026.** « + Ajouter une
    // ligne » et « Ajouter une TVA » l'écrivent dès l'appui ; laissée vide, elle
    // s'imprimait pour toujours sur la pièce émise, et revenait en choix blanc
    // dans l'avoir. Le brouillon est encore à lui : elle s'efface ici, avant le
    // PDF et avant que le trigger ne fige la facture (`lignesDuDocument`, la
    // règle du devis).
    const lignes = lignesDuDocument(toutes);
    const sansRien = toutes.filter((l) => !lignes.includes(l)).map((l) => l.id);
    if (sansRien.length > 0) await tx.delete(lignesFacture).where(inArray(lignesFacture.id, sansRien));

    // **La même règle que le devis, appelée et non réécrite.** Le patron a
    // choisi l'arrangement B : la réduction n'est pas une ligne, donc ce
    // recalcul-ci l'oublierait s'il additionnait seulement les lignes — et la
    // facture émise, immuable, partirait au prix plein.
    const t = totauxAvecReduction(lignes, avant.tauxTva, avant.reductionPourcent);
    const totalHt = new Decimal(t.totalHt);
    const totalTva = new Decimal(t.totalTva);
    const totalTtc = new Decimal(t.totalTtc);

    // **LA PIÈCE PREND LA DATE DU JOUR OÙ ELLE PART, et son échéance suit.**
    // Posées à la création du brouillon, les deux dataient de la fin du chantier
    // — son constat du 22 septembre 2026. Elles se recalculent ICI, avant le
    // PDF : plus bas, le papier archivé porterait encore la date du brouillon,
    // et c'est celui-là que le client garde (`datesDeLaFactureQuiPart`).
    const dates = datesDeLaFactureQuiPart(jourIso(maintenant), avant);

    // **ET SON ÉMETTEUR AUSSI, PAR LA MÊME RAISON — 3 octobre 2026.** Lue à la
    // création du brouillon, l'identité restait celle de ce jour-là : un
    // brouillon ouvert avant la migration 0117 serait parti sans le numéro de
    // TVA, mention obligatoire, et un IBAN changé entre-temps serait parti
    // périmé. La pièce porte ce qui est vrai le jour où elle part ; c'est la
    // règle que la reprise du devis applique déjà au brouillon.
    const emetteur = await emetteurDuJour(tx, ctx.entrepriseId);
    if (
      emetteur.entrepriseRegimeTva === "franchise" &&
      (await facturesEncoreALaTva(tx, ctx.entrepriseId, [factureId])).length > 0
    ) {
      throw new FactureAvecTvaEnFranchiseError();
    }
    // **LE PLAFOND DE LA FRANCHISE, ICI ET NULLE PART AILLEURS — sa planche du
    // 5 novembre 2026.** Comme le devis à jour juste au-dessus : c'est ici que
    // passe toute facture qui part, celle de l'écran comme celle d'un passage
    // d'entretien, et aucun chemin ne la fait passer le plafond majoré sans
    // qu'il l'ait vu. Le total est celui-là même qui s'écrit sur la pièce, et
    // l'année celle de sa date d'émission.
    if (emetteur.entrepriseRegimeTva === "franchise" && !malgreLePlafond) {
      const annee = Number(dates.dateEmission.slice(0, 4));
      const compte = compterLaFranchise(await chiffresDeLAnnee(tx, ctx.entrepriseId, annee));
      const arret = arretDeLaFacture(compte, totalHt.toFixed(2));
      if (arret) throw new FacturePasseLePlafondError(arret);
    }

    // La pièce est figée au moment de l'émission, jamais régénérée ensuite :
    // une facture émise est immuable (trigger PostgreSQL), et un PDF reconstruit
    // depuis les données du jour ne serait plus celui que le client a reçu.
    const complements = await complementsDeLaFacture(tx, ctx.entrepriseId, avant);
    // **Le total que la pièce porte, face à ce qui est déjà reçu.** Une ligne
    // retirée ou un prix baissé après l'acompte le font passer dessous ; la
    // pièce partait alors avec « Net à payer 0,00 € » sous un acompte plus
    // grand qu'elle. Ici passe toute facture qui part.
    const tropRecu = refusDesReglementsAuDelaDuTotal(totalTtc.toFixed(2), complements.reglements);
    if (tropRecu) throw new FactureReglementsAuDelaDuTotalError(tropRecu);

    // La case et le client viennent de la facture, l'attestation de l'émetteur du jour.
    const habillage2 = await habillageDeLaFacture(tx, ctx.entrepriseId, { ...avant, ...emetteur });
    // **Les quatre totaux ne se repassent plus ici — 10 septembre 2026.**
    // `donneesFacture` les calcule elle-même depuis ces mêmes lignes, avec cette
    // même fonction. Les lui imposer était la moitié d'une duplication dont
    // l'autre moitié — le PDF brouillon, qui recopiait les colonnes — a sorti
    // une facture aux totaux faux. Seul le STATUT reste forcé : la pièce
    // archivée doit dire « émise » alors que la ligne ne le sera qu'après.
    // **Une entreprise reçoit une Factur-X** (`ARCHITECTURE.md` §555) : le
    // même papier, polices embarquées, sans verrou, son XML dedans. C'est
    // cette pièce-là qui s'archive et que son lien sert.
    const donnees = donneesFacture({ ...avant, ...emetteur, ...dates }, lignes, complements);
    // **Avec une plateforme reliée, rien ne part sans elle** (son choix 3 B) :
    // une Factur-X que la règle refuse, une liaison coupée ou une plateforme
    // muette défont l'émission entière, numéro compris. Sans plateforme, la
    // pièce part comme avant (`pieceDeLaFacture`).
    const plateforme = recoitLaFactureElectronique({ nom: donnees.clientNom, civilite: donnees.clientCivilite, aLEtranger: donnees.clientALEtranger })
      ? await plateformePourDeposer(tx, ctx.entrepriseId)
      : null;
    if (plateforme && !plateforme.ok) throw new FacturePasPriseParLaPlateformeError(plateforme);
    let pdfBytes: Uint8Array;
    if (plateforme) {
      const adresse = await adresseDuClientPourLaPlateforme(plateforme, { nom: donnees.clientNom ?? null, siret: donnees.clientSiret ?? null });
      if (!adresse.ok) throw new FacturePasPriseParLaPlateformeError(adresse);
      const fx = await fabriquerFactureX({ ...donnees, clientAdresseElectronique: adresse.adresse }, habillage2, maintenant);
      if (!fx.ok) {
        throw new FacturePasPriseParLaPlateformeError({
          ok: false,
          famille: "refusee",
          raison: `La facture ne peut pas partir en facture électronique : ${fx.raison}`,
        });
      }
      pdfBytes = fx.pdf;
    } else {
      pdfBytes = await pieceDeLaFacture(donnees, habillage2, maintenant);
    }

    const objet = await enregistrerObjet(
      `chantiers/${avant.chantierId}/factures`,
      Buffer.from(pdfBytes),
      ".pdf"
    );

    // **L'ALLURE PART AVEC LA PIÈCE, et c'est la même valeur que le PDF.**
    // `habillage2` vient d'être lu pour composer le document archivé : l'écrire
    // ici, c'est garantir que la page du client et son PDF montrent la même
    // chose — pas deux lectures à deux instants, qui divergeraient au premier
    // changement de réglage (migration 0074).
    //
    // **Le défaut s'écrit EN CLAIR**, jamais nul : les trois colonnes nulles
    // signifient « facture antérieure à 0074 », et confondre les deux ferait
    // repeindre après coup une facture partie sans allure.
    const allureFigee = habillage2.allure ?? ALLURE_PAR_DEFAUT;

    const [facture] = await tx
      .update(factures)
      .set({
        statut: "emise",
        emiseLe: maintenant,
        envoyeeEnPdfLe: enPdf ? maintenant : null,
        ...emetteur,
        ...dates,
        docTypographie: allureFigee.typographie,
        docFond: allureFigee.fond,
        docAccent: allureFigee.accent,
        // **La place du logo part avec elle, la même que son PDF** (migration
        // 0222). `null` : comme aujourd'hui, et c'est aussi ce que toute
        // facture émise avant ce lot portait. Rien à écrire en clair ici.
        docPlaces: habillage2.places,
        // **Sa forme aussi** (migration 0278) : `null`, la forme Cause, que
        // toute facture émise avant portait.
        docForme: habillage2.forme,
        totalHt: totalHt.toFixed(2),
        totalTva: totalTva.toFixed(2),
        totalTtc: totalTtc.toFixed(2),
        // **La méthode du jour, figée avec elle** (migration 0268) : ses
        // règlements se partageront sous elle, même si le réglage change.
        methodeDesTaux: await methodeDesTauxDans(tx, ctx.entrepriseId),
        reductionMontant: t.reductionMontant,
        pdfStorageKey: objet.storageKey,
        pdfChecksum: objet.checksum,
      })
      .where(eq(factures.id, factureId))
      .returning();

    // **L'envoi termine le chantier** (sa 2 du 28 décembre 2026) : sa facture
    // ouverte avant son dernier jour l'avait laissé en cours, et c'est ici qu'il
    // dit l'avoir fini plus tôt. Sans quoi un chantier facturé resterait
    // « pas terminé » pour la fiche du client et pour ses rappels.
    await tx
      .update(chantiers)
      .set({ factureEnvoyeeAt: sql`COALESCE(facture_envoyee_at, now())` })
      .where(eq(chantiers.id, facture.chantierId));
    await direLeChantierFini(tx, facture.chantierId);

    // **Le dépôt en dernier, dans la même transaction** : s'il échoue, tout ce
    // qui précède se défait, et la plateforme n'a rien reçu. S'il réussit, la
    // facture est chez elle ET émise ici, jamais l'un sans l'autre.
    if (plateforme) {
      const depot = await deposerDansLaTransaction(tx, ctx.entrepriseId, plateforme, {
        id: facture.id,
        numero: facture.numeroCommercial,
        pdf: pdfBytes,
      });
      if (!depot.ok) throw new FacturePasPriseParLaPlateformeError(depot);
    }

    // **L'avance immédiate, en dernier aussi, et pour la même raison** (lot 3) :
    // la facture est écrite émise, son numéro et sa date sont ceux qui partent ;
    // un refus de l'Urssaf défait tout, et la facture reste un brouillon. Une
    // facture acceptée est chez l'Urssaf ET arrêtée ici. La plateforme ne sert
    // qu'une entreprise cliente, l'Urssaf qu'un particulier : jamais les deux.
    if (versLUrssaf) {
      const envoi = await transmettreALUrssafDansLaTransaction(tx, ctx, facture.id, maintenant);
      if (!envoi.ok) throw new FacturePasPriseParLUrssafError(envoi.raison);
    }

    return facture;
  });
}

// --- Onglet « Chantiers terminés » -----------------------------------------

export type ChantierTermine = {
  id: string;
  nom: string;
  clientNom: string | null;
  clientCivilite: CiviliteClient | null;
  datePlanifiee: string | null;
  termineAt: Date | null;
  factureEnvoyeeAt: Date | null;
  factureId: string | null;
  factureStatut: "brouillon" | "emise" | null;
  factureNumero: string | null;
  totalTtc: string | null;
};

/**
 * Les chantiers rangés dans l'onglet « Terminés ».
 *
 * Deux populations dans une seule liste, et c'est voulu : ceux qui restent à
 * clôturer et ceux déjà facturés. Les séparer en deux écrans obligerait le
 * patron à savoir d'avance dans lequel chercher.
 *
 * **Le tri n'est pas fait ici : il vient de `ongletDepuisJalons`.** Cette
 * fonction recopiait la règle en SQL (`date_planifiee <= aujourd'hui`) là où
 * l'écran Chantiers l'appliquait en TypeScript avec un `<` strict. Un chantier
 * prévu AUJOURD'HUI tombait donc dans les deux onglets à la fois — le défaut
 * même que le patron avait signalé le 6 août 2026, revenu par la porte du
 * signe. Et un chantier clôturé AVANT sa date n'entrait dans aucun des trois :
 * sa facture en brouillon n'était plus joignable que par son adresse.
 *
 * Le SQL ne garde donc qu'un filtre de volume — un sur-ensemble sûr de ce que
 * la règle peut retenir. C'est la règle, et elle seule, qui tranche ensuite.
 */
export async function listerChantiersTermines(ctx: Ctx, aujourdHui: string = jourIso(new Date())) {
  const { lus, creneauxPoses } = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => ({
    lus: await tx
      .select({
        id: chantiers.id,
        nom: chantiers.nom,
        clientNom: clients.nom,
        clientCivilite: clients.civilite,
        datePlanifiee: chantiers.datePlanifiee,
        // Son dernier jour range un chantier commencé (`ongletDepuisJalons`).
        creneauDebut: chantiers.creneauDebut,
        dureeDemiJournees: chantiers.dureeDemiJournees,
        termineAt: chantiers.termineAt,
        factureEnvoyeeAt: chantiers.factureEnvoyeeAt,
        factureId: factures.id,
        factureStatut: factures.statut,
        factureNumero: factures.numeroCommercial,
        // **La date de la FACTURE, pas celle du chantier.** L'écran refait le
        // 22 août 2026 écrit « Facturé le 20 août » : le dire d'après
        // `datePlanifiee` affirmerait une date d'émission qu'on n'a pas — le
        // chantier a pu être fait le 20 et facturé le 30. Un écran qui invente
        // une date de facture est pire qu'un écran muet.
        factureDateEmission: factures.dateEmission,
        totalTtc: factures.totalTtc,
        // **Le montant PRÉVU au devis, pour ce qui n'est pas encore facturé.**
        // L'écran doit dire combien attend d'être facturé — c'est la seule
        // question qu'on lui pose. Il dira aussi d'où vient ce chiffre :
        // « Montants prévus aux devis », jamais « à encaisser ». Un devis n'est
        // pas une facture, et le montant peut encore bouger
        // (`docs/AGENT.md` §3).
        //
        // La dernière version envoyée fait foi : un devis corrigé puis renvoyé
        // porte plusieurs lignes, et retenir la première annoncerait un montant
        // que le client a refusé.
        devisNumero: sql<string | null>`(
          SELECT d."numero_commercial" FROM "devis" d
          WHERE d."chantier_id" = ${chantiers.id} AND d."statut" = 'envoye'
          ORDER BY d."numero_version" DESC LIMIT 1
        )`,
        devisTotalTtc: sql<string | null>`(
          SELECT d."total_ttc" FROM "devis" d
          WHERE d."chantier_id" = ${chantiers.id} AND d."statut" = 'envoye'
          ORDER BY d."numero_version" DESC LIMIT 1
        )`,
        // **Un passage de contrat n'a pas de devis : son prix accepté est celui
        // du contrat** (26 septembre 2026). Sans lui, Terminés l'annonçait
        // « À facturer » sans montant.
        contratPassage: chantiers.contratPassage,
        contratPrestations: contratsEntretien.prestations,
        contratTauxTva: contratsEntretien.tauxTva,
        // Pour le tri « Date du devis » (bouton Filtre, 27 septembre 2026) :
        // le même dernier devis envoyé que le montant prévu, sinon la ligne
        // se rangerait sur un devis et afficherait le prix d'un autre.
        devisDateEmission: sql<string | null>`(
          SELECT d."date_emission"::text FROM "devis" d
          WHERE d."chantier_id" = ${chantiers.id} AND d."statut" = 'envoye'
          ORDER BY d."numero_version" DESC LIMIT 1
        )`,
      })
      .from(chantiers)
      .leftJoin(clients, eq(chantiers.clientId, clients.id))
      .leftJoin(factures, eq(factures.chantierId, chantiers.id))
      .leftJoin(contratsEntretien, eq(contratsEntretien.id, chantiers.contratEntretienId))
      .where(
        and(
          isNull(chantiers.deletedAt),
          // Sur-ensemble : un chantier sans date ET jamais clos ne peut pas être
          // rangé dans les terminés, quoi que dise la règle. Élargir ici est
          // sans danger ; restreindre serait reprendre la règle en SQL.
          or(
            isNotNull(chantiers.datePlanifiee),
            isNotNull(chantiers.termineAt),
            isNotNull(chantiers.factureEnvoyeeAt)
          )
        )
      )
      // Le plus récemment réalisé en tête : c'est celui que le patron vient
      // clôturer en rentrant du chantier.
      .orderBy(sql`${chantiers.datePlanifiee} DESC NULLS FIRST`),
    creneauxPoses: await creneauxParChantier(tx, ctx.entrepriseId),
  }));

  return lus
    .map((c) => ({ ...c, creneaux: creneauxPoses.get(c.id) ?? null }))
    .filter((c) => ongletDepuisJalons(c, aujourdHui) === "termines")
    .map(({ devisTotalTtc, contratPassage, contratPrestations, contratTauxTva, ...c }) => ({
      ...c,
      // Le montant PRÉVU : celui que le client a accepté, par devis ou par
      // contrat. Un seul champ, pour que l'écran n'ait rien à choisir.
      totalPrevuTtc:
        devisTotalTtc ??
        (contratPassage && contratPrestations && contratTauxTva
          ? ttcDuPassage(contratPrestations, contratPassage, contratTauxTva)
          : null),
    }));
}

// --- Relevé de TVA collectée ------------------------------------------------

export type LigneReleveTva = {
  /**
   * Pour ouvrir la facture depuis sa ligne : un règlement se vérifie sur la
   * pièce. `null` : un acompte, que son devis justifie (`numeroCommercial`).
   */
  factureId: string | null;
  numeroCommercial: string;
  /**
   * **La date qui compte pour la période**, et non plus forcément l'émission.
   *
   * Aux encaissements, c'est celle du règlement : c'est lui qui rend la TVA
   * exigible (migration 0045). Le nom reste `dateEmission` parce qu'une
   * douzaine d'écrans et de suites le lisent ; `motif` dit laquelle des deux
   * c'est, pour que l'écran ne mente pas au patron.
   */
  dateEmission: string;
  clientNom: string | null;
  totalHt: string;
  tauxTva: string;
  totalTva: string;
  totalTtc: string;
  /**
   * `paiement` : la ligne est un encaissement. `emission` : le régime des débits.
   * `avoir` : un avoir, aux débits, qui retire sa TVA le jour où il est émis.
   * `acompte` : un acompte reçu avant sa facture, déclaré le jour reçu sur le
   * devis qui fait foi ; `numeroCommercial` est alors celui du devis, et la
   * ligne reste la même après l'émission de la facture (migration 0255).
   */
  motif?: "emission" | "paiement" | "avoir" | "acompte";
  /**
   * Le régime sous lequel elle est entrée : le réglage, sauf pour une vente de
   * biens, entrée à sa facture (`regimeDeCeQuiEstFacture`). Le mot de son
   * montant en dépend (`motDuMontant`).
   */
  regime: Exigibilite;
  /**
   * Un acompte sans devis : `numeroCommercial` est celui de sa facture
   * d'acompte, sa pièce (`TvaDeLAcompte`, migration 0274).
   */
  sansDevis?: true;
  /**
   * Comment la ligne se répartit entre les taux de sa pièce, telle que la
   * règle l'a comptée (`entreesDuReleve`) : la page par taux la lit ici, sans
   * relire les lignes de la facture.
   */
  repartition: Repartition;
  /** Pourquoi ce règlement a ces taux, ouvert au toucher (`pourquoiCesTaux`) ; `null` : un seul taux. */
  pourquoi: string | null;
  /** Le total que la facture imprime ; `null` pour un acompte ou un avoir, qui ne s'ouvrent pas sur elle. */
  ttcDeLaFacture: string | null;
};

export type ReleveTva = {
  debut: string;
  fin: string;
  lignes: LigneReleveTva[];
  totalHt: string;
  totalTva: string;
  totalTtc: string;
  /**
   * Son réglage, tel qu'il l'a écrit : chaque facture du relevé a été lue
   * dessus (`regimeDeCeQuiEstFacture`), et Mon entreprise le montre coché.
   */
  reglage: Exigibilite;
  /**
   * Le régime de ce qu'il facture : ce que l'écran annonce quand aucune ligne
   * ne parle. Aux débits chez qui ne vend que des biens, quel que soit le
   * réglage.
   */
  regime: Exigibilite;
  /** Ce qui n'y est pas encore, et qui attend son paiement. Zéro aux débits. */
  enAttente: { nombre: number; ttc: string; tva: string };
};

/**
 * Le relevé de TVA collectée d'une période.
 *
 * Calculé à partir des factures émises, jamais stocké : une table de TVA
 * tenue en parallèle finirait par diverger de ce qui a été facturé, et c'est
 * exactement l'écart qu'un contrôle cherche. La stabilité du relevé tient à
 * l'immuabilité d'une facture émise (trigger, 0018_factures.sql), pas à une
 * copie.
 */
export async function releveTvaCollectee(ctx: Ctx, debut: string, fin: string): Promise<ReleveTva> {
  // **Le régime décide de la DATE qui compte** (migration 0045). Aux
  // encaissements — le défaut légal d'une prestation de services —, une facture
  // n'entre au relevé qu'à hauteur de ce qui a été reçu, à la date où il l'a
  // été. Aux débits, elle y entre entière le jour de son émission.
  const [entreprise, lus] = await Promise.all([exigibiliteDe(ctx), ceQueLeReleveLit(ctx)]);
  return assemblerReleve(lus, debut, fin, entreprise);
}

/**
 * Le relevé sous les DEUX régimes, en une seule lecture des factures.
 *
 * **Sa question du 26 août 2026 :** *« lorsque je change entre les deux, rien
 * ne se passe, c'est normal ? »* — et c'était normal : quand toutes les
 * factures d'un mois ont été payées dans le mois, les deux régimes tombent sur
 * le même chiffre. Ce qui manquait n'était pas un calcul, c'était une phrase
 * qui le DISE : un écran qui ne bouge pas sans rien dire se lit comme une
 * panne.
 *
 * **Une seule lecture, deux assemblages.** Appeler `releveTvaCollectee` deux
 * fois relirait toutes les factures et tous les règlements pour rien. Et
 * recalculer le second total à la main dans l'écran serait une seconde
 * implémentation de la même règle — ce que `CLAUDE.md` §3 interdit, parce que
 * les deux finissent toujours par diverger.
 */
export async function relevesSousLesDeuxRegimes(
  ctx: Ctx,
  debut: string,
  fin: string
): Promise<{ retenu: ReleveTva; autre: ReleveTva }> {
  const [entreprise, lus] = await Promise.all([exigibiliteDe(ctx), ceQueLeReleveLit(ctx)]);
  const oppose: Exigibilite = entreprise.reglage === "encaissements" ? "debits" : "encaissements";
  return {
    retenu: assemblerReleve(lus, debut, fin, entreprise),
    autre: assemblerReleve(lus, debut, fin, { ...entreprise, reglage: oppose }),
  };
}

/**
 * Ce que le relevé lit, en une transaction : les factures émises avec leurs
 * règlements, et les acomptes que la facture n'a pas encore repris, dont la
 * TVA est déjà due (migration 0255).
 */
function ceQueLeReleveLit(ctx: Ctx) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, lireFacturesEtAcomptes);
}

/**
 * Une pièce de la page « TVA collectée » : une facture, un avoir ou un acompte,
 * ses lignes du relevé additionnées (`regrouperParPiece`). `ttcDeLaFacture` :
 * le total que la facture imprime, pour dire si la pièce la compte entière ;
 * `null` pour un avoir ou un acompte, qui ne s'ouvrent pas sur la facture.
 */
export type PieceDuReleve = PieceRegroupee<LigneReleveTva> & { ttcDeLaFacture: string | null };

/**
 * Les pièces du relevé, une par facture, découpées par taux — la page
 * « TVA collectée » (`termines/tva/collectee`) et la liste « Vos factures » de
 * Ma TVA, ses planches du 25 septembre et du 26 décembre 2026 (la A : une
 * ligne par facture).
 *
 * **Le relevé est celui que `tvaDeLaPeriode` a lu**, pris tel quel : les
 * pièces ne font que regrouper ses lignes et les répartir entre les taux que
 * chaque ligne porte (`src/lib/tva-par-taux.ts`), au centime. Leur total est
 * donc, par construction, celui de Ma TVA, et rien ne se relit : la base ne
 * peut pas dire un autre partage que celui que la règle a compté.
 */
export function piecesDuReleve(releve: ReleveTva): PieceDuReleve[] {
  return regrouperParPiece(releve.lignes).map((p) => ({ ...p, ttcDeLaFacture: p.lignes[0].ttcDeLaFacture }));
}

/** Ce que les factures déjà lues donnent, sous un réglage donné. */
function assemblerReleve(
  lus: Awaited<ReturnType<typeof ceQueLeReleveLit>>,
  debut: string,
  fin: string,
  { reglage, vousFacturez }: RegimeDeLEntreprise
): ReleveTva {
  const avecPaiements = lus.factures;
  const lignes: LigneReleveTva[] = [];
  // **Un acompte se déclare au jour reçu, sous les deux régimes** (CGI
  // art. 269-2-a et c), sur ce qu'il a figé, sous le numéro de son devis.
  // Avant sa facture, il n'a qu'elle ; repris par une facture émise, il sort
  // d'`entreesDuReleve` comme le reste : la même ligne, au même mois.
  // Sa pièce : son devis, ou sa facture d'acompte sans devis (`pieceDeLAcompte`).
  const ligneDeLAcompte = (e: EntreeReleve, tva: TvaDeLAcompte, regimeDeLaLigne: Exigibilite): LigneReleveTva => ({
    factureId: null,
    numeroCommercial: pieceDeLAcompte(tva),
    ...(tva.devis === null ? { sansDevis: true as const } : {}),
    dateEmission: e.date,
    clientNom: tva.client,
    totalHt: e.ht,
    tauxTva: tauxDeLaFacture({ totalHt: e.ht, totalTva: e.tva }),
    totalTva: e.tva,
    totalTtc: e.ttc,
    motif: "acompte",
    regime: regimeDeLaLigne,
    repartition: e.repartition,
    pourquoi: pourquoiDeLAcompte(tva),
    ttcDeLaFacture: null,
  });
  for (const a of lus.acomptes) {
    if (dansLaPeriode(a, debut, fin)) lignes.push(ligneDeLAcompte(entreeDeLAcompte(a), a.tvaDeLAcompte, reglage));
  }
  // **Chaque facture sous le régime de ce qu'elle porte** : une vente compte
  // le mois de sa facture, quel que soit le réglage (`regimeDeCeQuiEstFacture`).
  const regimeDe = (f: (typeof avecPaiements)[number]) => regimeDeCeQuiEstFacture(f.categorie, reglage);
  for (const f of avecPaiements) {
    for (const e of entreesDuReleve(f, f.paiements, regimeDe(f), f.taux)) {
      if (!dansLaPeriode(e, debut, fin)) continue;
      if (e.motif === "acompte") {
        const tva = e.acompte?.tvaDeLAcompte;
        if (!tva) throw new Error(`L'acompte du ${e.date} sur la facture ${f.numeroCommercial} a des parts figées sans leur devis.`);
        lignes.push(ligneDeLAcompte(e, tva, regimeDe(f)));
        continue;
      }
      lignes.push({
        factureId: f.id,
        // Une ligne d'avoir porte le numéro de l'avoir : c'est la pièce qu'un
        // contrôle demandera pour justifier cette TVA retirée.
        numeroCommercial: e.motif === "avoir" && e.numeroAvoir ? e.numeroAvoir : f.numeroCommercial,
        dateEmission: e.date,
        clientNom: f.clientNom,
        totalHt: e.ht,
        // Le taux figé sur la facture : un acompte ne change pas le taux, il
        // n'en encaisse qu'une part.
        tauxTva: tauxDeLaFacture(f),
        totalTva: e.tva,
        totalTtc: e.ttc,
        motif: e.motif,
        regime: regimeDe(f),
        repartition: e.repartition,
        pourquoi: e.pourquoi ?? null,
        ttcDeLaFacture: e.motif === "avoir" ? null : f.totalTtc,
      });
    }
  }

  // **LE DERNIER ENREGISTRÉ EN TÊTE** — sa règle du 22 septembre 2026 :
  // *« l'ordre pour la TVA collectée et la TVA déductible doit être le dernier
  // enregistré visible »*.
  //
  // Le relevé sortait du plus ANCIEN au plus récent : le règlement qu'il venait
  // de noter tombait tout en bas d'une liste de neuf, et il fallait la parcourir
  // entière pour vérifier qu'il avait bien été pris. Or c'est la seule raison
  // d'ouvrir cette preuve juste après avoir noté quelque chose.
  //
  // La liste des achats sort déjà ainsi (`achats-tva.ts`, `desc(dateAchat)`) :
  // les deux preuves du même écran se lisent désormais dans le même sens.
  //
  // **Le numéro départage à date égale, du plus grand au plus petit** : il
  // grandit avec le temps, donc la facture la plus récente passe devant. Tout ce
  // qui décide de l'ordre est ainsi ÉCRIT sur la ligne — la date et le numéro —,
  // et rien ne s'explique par une colonne qu'il ne voit pas.
  //
  // **L'ordre du CALCUL, lui, ne bouge pas** : `entreesDuReleve` répartit la TVA
  // des acomptes dans l'ordre où l'argent est rentré, et le règlement qui solde
  // porte le reliquat d'arrondi. Ce tri-ci ne touche que l'affichage.
  lignes.sort((a, b) =>
    a.dateEmission === b.dateEmission
      ? b.numeroCommercial.localeCompare(a.numeroCommercial)
      : a.dateEmission < b.dateEmission
        ? 1
        : -1
  );

  const somme = (champ: "totalHt" | "totalTva" | "totalTtc") =>
    lignes.reduce((acc, l) => acc.plus(new Decimal(l[champ])), new Decimal(0)).toFixed(2);

  return {
    debut,
    fin,
    lignes,
    totalHt: somme("totalHt"),
    totalTva: somme("totalTva"),
    totalTtc: somme("totalTtc"),
    reglage,
    regime: regimeDeCeQuiEstFacture(vousFacturez, reglage),
    enAttente: enAttenteDeReglement(avecPaiements.map((f) => ({ facture: f, paiements: f.paiements, regime: regimeDe(f), taux: f.taux }))),
  };
}

/**
 * Le taux d'une facture, tel qu'il a été figé.
 *
 * Recalculé depuis les totaux quand la colonne manque — une facture ancienne
 * peut l'avoir laissée vide, et le relevé doit rester lisible.
 */
function tauxDeLaFacture(f: { totalHt: string; totalTva: string }): string {
  const ht = new Decimal(f.totalHt || "0");
  if (ht.lessThanOrEqualTo(0)) return "0.00";
  return new Decimal(f.totalTva || "0").dividedBy(ht).times(100).toDecimalPlaces(2).toFixed(2);
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LES FACTURES PARTIES AVEC UN AUTRE IBAN QUE CELUI D'AUJOURD'HUI.
 *
 * **Tranché par lui le 8 septembre 2026**, maquette à l'appui
 * (`appli/changer-d-iban.html`) : *« oui je le veux »*.
 *
 * Depuis la migration 0076, une facture prend l'IBAN de l'entreprise au jour où
 * elle naît. Celles déjà parties gardent l'ancien — et ce n'est pas un défaut :
 * leur PDF est le fichier ARCHIVÉ que le client a dans son téléphone, et le
 * réécrire ferait mentir la page. Reste un risque qui coûte de l'argent : un
 * virement sur un compte fermé.
 *
 * **Trois filtres, et chacun retire un faux positif :**
 *
 * | | |
 * |---|---|
 * | `facturesEnAttente` | seules celles **émises et non soldées** — une facture déjà payée n'a plus rien à corriger |
 * | `porteUnAutreIban` | l'IBAN figé diffère de celui d'aujourd'hui, comparé NU : une espace de saisie ne doit pas faire prévenir tous ses clients |
 * | l'IBAN d'aujourd'hui existe | sans nouveau compte, il n'y a rien à annoncer |
 *
 * **La liste vide n'est pas une erreur, c'est le cas ordinaire** : rien ne
 * s'affiche alors, ni « 0 facture » ni coche verte (`CLAUDE.md` §4 ter).
 * ═══════════════════════════════════════════════════════════════════════════
 */
export type FactureAPrevenir = {
  id: string;
  numeroCommercial: string;
  dateEmission: string;
  clientNom: string | null;
  clientCivilite: string | null;
  clientTelephone: string | null;
  clientEmail: string | null;
  /** Ce qui reste dû — c'est ce qu'on montre, pas le total de la facture. */
  reste: string;
  /** Le message tout écrit, prêt à partir. */
  message: string;
};

export async function facturesAvecAncienIban(ctx: Ctx): Promise<FactureAPrevenir[]> {
  const [enAttente, modalites] = await Promise.all([
    facturesEnAttente(ctx),
    withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
      const [e] = await tx
        .select({ nom: entreprises.nom, iban: entreprises.iban, titulaireCompte: entreprises.titulaireCompte })
        .from(entreprises)
        .where(eq(entreprises.id, ctx.entrepriseId))
        .limit(1);
      // **`null` plutôt qu'une entreprise vide** : une lecture qui a échoué
      // n'est pas « une entreprise sans IBAN », et prévenir sur cette base
      // enverrait un message sans compte dedans.
      return e ? modalitesDePaiement({ iban: e.iban, titulaireCompte: e.titulaireCompte, nomEntreprise: e.nom }) : null;
    }),
  ]);

  if (!modalites?.ibanLisible) return [];
  const ibanDuJour = modalites.ibanLisible;

  const nu = modalites.ibanACopier;
  return enAttente
    .filter((f) => porteUnAutreIban(f.entrepriseIban, nu))
    // **Ce dont le client a déjà été prévenu ne se redemande pas** (migration
    // 0078). Sans ce filtre, l'alerte réclamerait les mêmes trois clients
    // chaque jour jusqu'au paiement — et un avertissement qui parle à tort
    // s'apprend à être ignoré (`CLAUDE.md` §4 ter).
    .filter((f) => f.ibanSignale === null || f.ibanSignale !== nu)
    .map((f) => ({
      id: f.id,
      numeroCommercial: f.numeroCommercial,
      dateEmission: f.dateEmission,
      clientNom: f.clientNom,
      clientCivilite: f.clientCivilite,
      clientTelephone: f.clientTelephone,
      clientEmail: f.clientEmail,
      reste: f.reste,
      // **Le message est composé ICI, pas à l'écran.** Trois écrans le
      // proposent (les réglages, l'attente de paiement, et l'écran du premier
      // jour) : trois rédactions finiraient par envoyer trois consignes
      // différentes au même client (`CLAUDE.md` §3).
      message: messageNouvelIban({
        clientAvecCivilite: avecCivilite(f.clientNom ?? "", f.clientCivilite as CiviliteChoisie),
        numeroFacture: f.numeroCommercial,
        ibanLisible: ibanDuJour,
        entrepriseNom: f.entrepriseNom,
      }),
    }));
}

/**
 * NOTER QU'ON A PRÉVENU CE CLIENT — et de QUEL compte.
 *
 * **On range l'IBAN, pas un oui.** Un drapeau resterait levé au changement de
 * banque suivant, et ce client-là ne serait jamais averti du second compte
 * (migration 0078). En rangeant l'IBAN annoncé, la question se referme d'elle-
 * même : s'il ne vaut plus celui d'aujourd'hui, il reste à prévenir.
 *
 * **Rangé NU**, par la même fonction que partout ailleurs : « FR76 3000 » et
 * « fr763000 » sont le même compte, et deux façons de les écrire en feraient
 * deux.
 *
 * **Posé quand il OUVRE le message, pas quand le client répond.** Atlas ne voit
 * pas partir un SMS — il ouvre la messagerie de l'artisan, et la suite lui
 * appartient. Attendre une preuve qu'on n'aura jamais laisserait l'alerte
 * réclamer indéfiniment ; ce qu'on note, c'est le geste, et il est honnête de
 * ne pas prétendre davantage.
 */
export async function marquerIbanSignale(ctx: Ctx, factureId: string): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [e] = await tx
      .select({ iban: entreprises.iban })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    const nu = (e?.iban ?? "").trim();
    // Sans IBAN, il n'y a rien à annoncer : noter quoi que ce soit ferait taire
    // l'alerte pour un compte qui n'existe pas.
    if (nu === "") return;
    await tx
      .update(factures)
      .set({ ibanSignale: ibanSansEspace(nu) })
      .where(eq(factures.id, factureId));
  });
}
