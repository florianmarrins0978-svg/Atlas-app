import { manquesDuDevis, type Manque } from "@/lib/mentions-manquantes";
import { TAUX_SANS_TVA, tauxRendus, tauxSousAutoliquidation } from "@/lib/autoliquidation";
import { lignesDeLaPiece, sansTva } from "@/lib/franchise-tva";
import { avecCivilite, detacherCivilite, estUneEntreprise, siretDuClient } from "@/lib/civilite";
import { caseParDefaut, laCaseExiste } from "@/lib/services-a-la-personne";
import { and, asc, desc, eq, isNull, sql, type SQL } from "drizzle-orm";
import { jourIso, moisDuPatron } from "@/lib/jour";
import { withEntreprise } from "../db/with-entreprise";
import { allureDesDocuments, attestationLue, formatNumeroDe, habillageDesReglages, reconfirmerLeSiret, regimeDuCompte } from "./entreprises";
import { reglagesARegler } from "./allures-documents";
import { conditionsDepuisEntreprise } from "@/lib/conditions-documents";
import { totauxAvecReduction, pourcentValide, tauxTvaValide } from "@/lib/reduction-devis";
import { mainDoeuvreDesLignes } from "@/lib/main-doeuvre-devis";
import { ibanEnGroupes } from "@/lib/modalites-paiement";
import type { DbOrTx } from "../db/client";
import { devis, lignesDevis, lignesPrix, chantiers, clients, entreprises, acomptesDevis } from "../db/schema";
import { dureeDuChantier, dureeEnDemiJournees, libelleDuree } from "@/lib/disponibilites";
import {
  REFUS_DU_MOMENT,
  acompteDOffice,
  acompteDemandeSonMot,
  acompteSuivantPropose,
  momentEcritLu,
  tauxCumuleValide,
  tauxCumulesBornes,
  type AcompteDevis,
} from "@/lib/acomptes-devis";
import { AUCUNE_PROMESSE, type PromesseDuDevis } from "@/lib/acomptes-facture";
import type { Ctx } from "./context";
import { composerDevisPdf, genererPdfDevis, type DevisPdfData, type OptionsDevisPdf } from "../pdf/devis-pdf";
import { basculerSaut, cleDeSaut, sansEspacesDevant, unEspaceDePlus } from "@/lib/sauts-de-page";
import { PIED_DOCUMENT, type TraceDocument } from "../pdf/document-commun";
import { composerLePapierAPlacer, type PapierAPlacer } from "./papier-a-placer";
import { enregistrerObjet } from "../storage";
import { ecrireNumero, numeroDuDevisSurLePapier, repartChaqueAnnee } from "@/lib/numero-documents";
import { categoriesDeLaFacture, type CategoriePiece } from "@/lib/tva-par-taux";
import { lignesDuDocument, lignesEnAttenteDePrix } from "@/lib/preparation-devis";
import { ORDRE_DES_LIGNES_PRIX } from "./lignes-prix";
import { papierServicesALaPersonne, type CaseDuDocument } from "./services-a-la-personne";
import {
  listeOuAjouter,
  tachesDuDevis,
  travailAuRang,
  travauxAffiches,
  travauxDeLaSaisie,
  type ListeEcrite,
  type SourceDesTravaux,
  type TravauxAffiches,
} from "@/lib/taches-du-devis";

const TAUX_TVA_DEFAUT = "20.00";

// Numérotation atomique — le verrou de ligne posé par cet UPDATE sérialise les
// créations concurrentes pour une même entreprise (voir tests de concurrence).
// `prochain_numero_devis` représente le PROCHAIN numéro disponible, pas le dernier attribué.
//
// **LE MILLÉSIME N'EST PLUS ÉCRIT EN DUR — correctif du 26 août 2026.** Cette
// fonction rendait `` `2026-${…}` ``. En janvier 2027, ses devis auraient encore
// dit 2026 : un défaut à retardement, que le typage ne voit pas et qu'aucune
// suite n'attrape puisqu'elles tournent aujourd'hui.
//
// **LA REMISE À 1 SE FAIT DANS LE MÊME UPDATE, et c'est la seule façon sûre.**
// La lire d'abord pour l'écrire ensuite ouvrirait une fenêtre où deux devis
// créés à la même seconde le 1ᵉʳ janvier prendraient tous deux le numéro 1 —
// un doublon, exactement ce que la loi interdit. Le `CASE` tranche à l'intérieur
// du verrou de ligne.
export async function attribuerNumeroDevis(
  tx: DbOrTx,
  entrepriseId: string,
  maintenant: Date = new Date()
): Promise<string> {
  // L'heure réelle, lue chez le patron, jamais la date d'une pièce : la raison
  // est écrite sur `attribuerNumero` (factures.ts).
  const { annee, mois } = moisDuPatron(maintenant);

  const format = await formatNumeroDe(tx, entrepriseId);
  // Sans année au numéro, le compteur ne repart jamais : le remettre à 1
  // ferait deux documents de même numéro à un an d'écart.
  const remise = repartChaqueAnnee(format);

  const result: unknown = await tx.execute(sql`
    UPDATE entreprise_compteurs
    SET prochain_numero_devis = CASE
          WHEN ${remise} AND annee_devis IS DISTINCT FROM ${annee} THEN 2
          ELSE prochain_numero_devis + 1
        END,
        annee_devis = ${annee}
    WHERE entreprise_id = ${entrepriseId}
    RETURNING prochain_numero_devis - 1 AS numero
  `);
  const numero = (result as { rows: { numero: number }[] }).rows[0].numero;
  return ecrireNumero(format, "devis", { annee, mois, numero });
}

/**
 * Les totaux du devis, réduction comprise.
 *
 * **Le calcul lui-même vit dans `src/lib/reduction-devis.ts`**, et pas ici :
 * l'écran, le PDF, la facture et son PDF en ont besoin du mot pour mot. Le
 * patron a choisi l'arrangement B le 16 août 2026 — la réduction n'est PAS une
 * ligne du tableau, donc elle ne voyage pas toute seule, et chaque endroit qui
 * recalculerait à la main serait un montant faux sur un document parti chez un
 * client. Une seule règle, appelée partout.
 */
function calculerTotaux(
  lignes: { montant: string; tauxTva?: string | null }[],
  tauxTva: string,
  reductionPourcent?: string | null
) {
  const t = totauxAvecReduction(lignes, tauxTva, reductionPourcent);
  return {
    totalHt: t.totalHt,
    totalTva: t.totalTva,
    totalTtc: t.totalTtc,
    reductionPourcent: t.reductionPourcent,
    reductionMontant: t.reductionMontant,
  };
}

export async function getDevisPourChantier(ctx: Ctx, chantierId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const rows = await tx
      .select()
      .from(devis)
      .where(eq(devis.chantierId, chantierId))
      .orderBy(desc(devis.numeroVersion))
      .limit(1);
    return rows[0] ?? null;
  });
}

/**
 * LE DEVIS QUI FAIT FOI — la dernière version **ENVOYÉE**, jamais un brouillon.
 *
 * **Une seule fonction pour la seule question qui compte au moment de
 * facturer :** quel prix le client a-t-il vu ? `getDevisPourChantier` rend la
 * dernière version *quelle qu'elle soit*, brouillon commencé la veille compris,
 * et c'est une autre question.
 *
 * **Le défaut qu'elle referme.** `terminerChantier` prenait la dernière
 * version, puis refusait si elle n'était pas envoyée. Un devis v1 envoyé et une
 * v2 laissée en brouillon rendaient donc « Le devis de ce chantier n'a jamais
 * été envoyé » — une phrase FAUSSE, sur un chantier parfaitement facturable, et
 * un refus qu'aucun geste ne pouvait lever (`AGENTS.md` : une erreur qui accuse
 * à tort coûte plus cher que pas d'erreur du tout).
 *
 * **C'est déjà la règle ailleurs** — `listerChantiersTermines` annonce le
 * montant « prévu au devis » d'après la dernière version envoyée. Les deux
 * écrans disent enfin la même chose du même chantier.
 */
export function lireDevisQuiFaitFoi(tx: DbOrTx, chantierId: string) {
  return devisQuiFontFoi(tx, chantierId);
}

/**
 * Le devis qui fait foi de CHAQUE chantier, en une lecture : la banque cherche
 * l'acompte attendu de tous les devis partis à chaque ouverture de l'accueil
 * (`acomptesAttendus`). Même règle que `lireDevisQuiFaitFoi`, qui l'appelle.
 */
export function lireLesDevisQuiFontFoi(tx: DbOrTx) {
  return devisQuiFontFoi(tx);
}

function devisQuiFontFoi(tx: DbOrTx, chantierId?: string) {
  return tx
    .selectDistinctOn([devis.chantierId])
    .from(devis)
    .where(and(eq(devis.statut, "envoye"), chantierId === undefined ? undefined : eq(devis.chantierId, chantierId)))
    .orderBy(devis.chantierId, desc(devis.numeroVersion));
}

export async function devisQuiFaitFoi(ctx: Ctx, chantierId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await lireDevisQuiFaitFoi(tx, chantierId);
    return d ?? null;
  });
}

/**
 * Les versions de devis d'un chantier, de la plus ancienne à la plus récente.
 *
 * **Née de sa question du 25 août 2026** : *« ressors-moi le PREMIER devis de
 * M. Bernard »*. L'assistant n'avait que `getDevisPourChantier`, qui rend la
 * dernière — et il en a conclu, devant le patron, qu'Atlas ne gardait que
 * celle-là. C'est faux : un devis envoyé est conservé, et le suivant devient
 * une version 2 (`getOuCreerDevisBrouillon`).
 *
 * **Croissante, et non décroissante comme partout ailleurs :** ici on lit une
 * histoire, on ne cherche pas l'état courant. « Le premier » doit être le
 * premier de la liste.
 */
export async function listerVersionsDevis(ctx: Ctx, chantierId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const rows = await tx
      .select({
        numeroVersion: devis.numeroVersion,
        numeroCommercial: devis.numeroCommercial,
        statut: devis.statut,
        totalTtc: devis.totalTtc,
      })
      .from(devis)
      .where(eq(devis.chantierId, chantierId))
      .orderBy(asc(devis.numeroVersion));
    return rows;
  });
}

/**
 * Une version précise d'un devis — ou la plus récente si l'on n'en nomme aucune.
 *
 * Un seul chemin pour les deux cas : deux fonctions voisines finiraient par
 * filtrer différemment, et l'écart se verrait sur un devis qu'on croit lire.
 */
export async function lireVersionDevis(ctx: Ctx, chantierId: string, version?: number) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const rows = await tx
      .select()
      .from(devis)
      .where(
        version === undefined
          ? eq(devis.chantierId, chantierId)
          : and(eq(devis.chantierId, chantierId), eq(devis.numeroVersion, version))
      )
      .orderBy(desc(devis.numeroVersion))
      .limit(1);
    return rows[0] ?? null;
  });
}

/**
 * Les lignes d'un devis, dans l'ordre où il les a figées : la seule lecture,
 * pour l'aperçu, le PDF envoyé, la feuille sans prix et l'assistant. Sans
 * `ORDER BY`, elles sortaient dans l'ordre du disque, juste par accident tant
 * qu'aucun geste ne réécrit une ligne de devis.
 */
function lignesDuDevis(tx: DbOrTx, devisId: string) {
  return tx.select().from(lignesDevis).where(eq(lignesDevis.devisId, devisId)).orderBy(asc(lignesDevis.ordre));
}

export async function getLignesDevis(ctx: Ctx, devisId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lignesDuDevis(tx, devisId));
}

// Utilisée par l'écran Devis/Export pour un simple affichage : si la dernière
// version a déjà été envoyée, la retourne telle quelle, en lecture seule — ne
// déclenche jamais la création d'une nouvelle version simplement parce que
// l'écran est consulté. Retourne null si aucun devis n'existe encore ou si le
// dernier est un brouillon (l'appelant doit alors passer par
// getOuCreerDevisBrouillon pour le créer/régénérer).
export async function chargerDevisPourEcran(ctx: Ctx, chantierId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [dernier] = await tx
      .select()
      .from(devis)
      .where(eq(devis.chantierId, chantierId))
      .orderBy(desc(devis.numeroVersion))
      .limit(1);
    if (dernier && dernier.statut === "envoye") return dernier;
    return null;
  });
}

// Crée le brouillon s'il n'en existe aucun, régénère ses lignes/totaux depuis
// les lignes de prix courantes s'il en existe déjà un (tant que non envoyé —
// jamais de recalcul d'un devis envoyé), ou ouvre une nouvelle version si la
// dernière version existante a déjà été envoyée.
export async function getOuCreerDevisBrouillon(ctx: Ctx, chantierId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // **Un seul « get ou crée » à la fois par chantier.** Deux rendus qui se
    // chevauchent — l'écran du devis redemandé pendant que le premier rendu
    // crée encore le brouillon — lisaient tous deux « aucun devis » et
    // inséraient chacun la version 1 : le second tombait sur
    // `devis_chantier_version_uk`, et l'écran restait blanc (13 septembre 2026,
    // sous la suite des acomptes). Le verrou est lié à la transaction : le
    // second attend, puis TROUVE le brouillon du premier. Hors transaction il
    // ne survit pas, et il ne bloque rien d'autre que ce même chantier.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${chantierId}))`);
    const [chantier] = await tx.select().from(chantiers).where(eq(chantiers.id, chantierId)).limit(1);
    if (!chantier) throw new Error("Chantier introuvable");

    const [entreprise] = await tx.select().from(entreprises).where(eq(entreprises.id, ctx.entrepriseId)).limit(1);
    const client = chantier.clientId
      ? (await tx.select().from(clients).where(eq(clients.id, chantier.clientId)).limit(1))[0]
      : null;

    // **Une ligne sans rien reste sur la feuille, jamais sur le devis**
    // (`lignesDuDocument`) : ni sur le PDF du client, ni dans ses totaux, ni sur
    // la fiche de l'équipe. Tous les gestes qui en posent une passent par ici.
    //
    // **Dans l'ordre de l'écran** (`ORDRE_DES_LIGNES_PRIX`) : le rang `i` posé
    // plus bas est celui que le client lira.
    //
    // **En sous-traitance ou en franchise, le document est à zéro** (migration
    // 0119, puis le 6 décembre 2026 pour la franchise, `sansTva`) : ses lignes
    // n'y portent pas leur catégorie, ni ses totaux (`lignesDeLaPiece`).
    const sans = sansTva({ autoliquidation: chantier.autoliquidation, regimeTva: entreprise.regimeTva });
    const lignesPrixActuelles = lignesDeLaPiece(
      lignesDuDocument(
        await tx.select().from(lignesPrix).where(eq(lignesPrix.chantierId, chantierId)).orderBy(...ORDRE_DES_LIGNES_PRIX)
      ),
      sans
    );

    const [dernier] = await tx
      .select()
      .from(devis)
      .where(eq(devis.chantierId, chantierId))
      .orderBy(desc(devis.numeroVersion))
      .limit(1);

    // **Les six conditions se figent ici**, avec l'identité : les relire au
    // moment de composer le PDF ferait changer ce qui engage un devis DÉJÀ
    // envoyé, parce qu'un réglage a bougé depuis (`ARCHITECTURE.md` §102).
    //
    // **Les cinq autres n'y étaient pas avant le 25 août 2026**, et c'est LUI
    // qui l'a vu : *« les autres qui sont en ON doivent-ils être visibles sur le
    // devis ? car je ne vois rien »*. Elles se réglaient, s'affichaient dans
    // l'aperçu des Réglages, et n'atteignaient aucun document.
    const conditions = conditionsDepuisEntreprise(entreprise);

    const snapshotEnTete = {
      validiteJours: conditions.validiteJours,
      acomptePourcent:
        conditions.acomptePourcent === null ? null : String(conditions.acomptePourcent),
      delaiPaiementJours: conditions.delaiPaiementJours,
      moyensPaiement: conditions.moyensPaiement,
      rappelerPenalites: conditions.rappelerPenalites,
      textePied: conditions.textePied,
      // Figées comme les autres (migration 0090) : le texte résolu — le sien, le
      // texte d'origine, ou vide s'il l'a effacé.
      conditionsGenerales: conditions.conditionsGenerales,
      entrepriseNom: entreprise.nom,
      entrepriseAdresse: entreprise.adresse,
      entrepriseSiret: entreprise.siret,
      entrepriseNumeroRm: entreprise.numeroRm,
      entrepriseNumeroTva: entreprise.numeroTva,
      entrepriseEmail: entreprise.email,
      entrepriseTelephone: entreprise.telephone,
      entrepriseIban: entreprise.iban,
      // Les trois mentions légales, et leur emplacement (migration 0072) —
      // recopiées comme le reste de l'identité.
      entrepriseFormeJuridique: entreprise.formeJuridique,
      entrepriseCapitalSocial: entreprise.capitalSocial,
      entrepriseVilleRcs: entreprise.villeRcs,
      // Figées au jour du devis, comme le SIRET (migration 0094) : un numéro de
      // contrat d'assurance change, et c'est cette pièce qui prouve la
      // couverture au moment du chantier.
      entrepriseAssureurDecennale: entreprise.assureurDecennale,
      // Ses coordonnées et l'attestation (migration 0121) : c'est l'attestation
      // du jour de la pièce qui prouve la couverture du chantier.
      entrepriseAdresseAssureurDecennale: entreprise.adresseAssureurDecennale,
      entrepriseAttestationDecennaleCle: entreprise.attestationDecennaleCle,
      entrepriseAttestationDecennaleMime: entreprise.attestationDecennaleMime,
      entrepriseContratDecennale: entreprise.contratDecennale,
      entrepriseCouvertureDecennale: entreprise.couvertureDecennale,
      entrepriseMediateurNom: entreprise.mediateurNom,
      entrepriseMediateurCoordonnees: entreprise.mediateurCoordonnees,
      entrepriseMentionsLegalesPosition: entreprise.mentionsLegalesPosition,
      // Le régime au jour du devis (migration 0118), comme sur la facture : la
      // mention 293 B s'imprime au pied d'un devis en franchise.
      entrepriseRegimeTva: entreprise.regimeTva,
      clientNom: client?.nom,
      // Recopiée comme le nom : le document dit comment on s'adressait à son
      // destinataire CE JOUR-LÀ (migration 0038).
      clientCivilite: client?.civilite ?? null,
      clientSiret: client ? siretDuClient(client) : null,
      // La sous-traitance du CHANTIER, figée sur le devis (migration 0119) :
      // un devis parti garde ce qu'il disait, même si le chantier bascule.
      autoliquidation: chantier.autoliquidation,
      clientNumeroTva: chantier.autoliquidation ? (client?.numeroTva ?? null) : null,
      clientAdresse: client?.adresse,
      clientTelephone: client?.telephone,
      clientEmail: client?.email,
      adresseChantier: chantier.adresseChantier,
    };

    // Le taux de TVA appartient au DOCUMENT : le patron peut l'avoir corrigé
    // sur son devis (10 % en rénovation, 20 % en neuf). Recalculer au taux par
    // défaut effacerait sa correction à la première ligne ajoutée.
    //
    // **En sous-traitance ou en franchise, le document est à zéro** (plus haut),
    // y compris pour une nouvelle version après un envoi : sans cela, elle
    // repartait à 20 % sur des lignes qui suivent le taux du devis.
    //
    // **Une version faite en franchise ne lègue pas son zéro** : l'entreprise
    // sortie de la franchise, la suivante reprend le taux du devis neuf.
    //
    // **Une version corrigée garde ce que la précédente portait** (check-up du
    // 7 octobre 2026) : le taux, la remise, et plus bas le titre, la main
    // d'œuvre et les notes. Elle repartait à 20 % sans remise, et la facture
    // reprise de cette version facturait le plein tarif d'un devis accordé à
    // −10 %. Corriger une ligne ne renégocie pas le reste, comme l'échéancier.
    const taux = sans
      ? TAUX_SANS_TVA
      : dernier && dernier.entrepriseRegimeTva !== "franchise"
        ? dernier.tauxTva
        : TAUX_TVA_DEFAUT;
    // **La réduction survit à la régénération et à la nouvelle version.** Elle a
    // été accordée au client ; la perdre en silence lui ferait renvoyer un
    // document plus cher que celui qu'il avait promis.
    const reduction = dernier ? dernier.reductionPourcent : null;
    const totaux = calculerTotaux(lignesPrixActuelles, taux, reduction);

    if (dernier && dernier.statut === "brouillon") {
      // Régénération : remplace les lignes et recalcule les totaux, ne change
      // ni le numéro commercial ni le numéro de version.
      await tx.delete(lignesDevis).where(eq(lignesDevis.devisId, dernier.id));
      // **« dont main d'œuvre HT » se recalcule avec les lignes** (sa réponse A
      // du 13 octobre 2026) : la somme de ses lignes de main d'œuvre, lues dans
      // cette transaction, sous le verrou du chantier. Plus rien ne la tape à
      // part, donc plus rien ne peut la contredire.
      const [d] = await tx
        .update(devis)
        .set({
          ...snapshotEnTete,
          // Le taux décidé plus haut s'écrit aussi en régénérant, pas seulement
          // à la création : sans lui, un brouillon passé en franchise gardait
          // 20 % sur des totaux calculés à zéro.
          tauxTva: taux,
          ...totaux,
          mainDoeuvreHt: mainDoeuvreDesLignes(lignesPrixActuelles),
        })
        .where(eq(devis.id, dernier.id))
        .returning();
      if (lignesPrixActuelles.length > 0) {
        await tx.insert(lignesDevis).values(
          lignesPrixActuelles.map((l, i) => ({
            entrepriseId: ctx.entrepriseId,
            devisId: d.id,
            libelle: l.libelle,
            // Sa forme suit son texte, recopiée comme lui (migration 0220).
            miseEnForme: l.miseEnForme,
            quantite: l.quantite,
            prixUnitaire: l.prixUnitaire,
            montant: l.montant,
            // **L'unité et l'état « à chiffrer » descendent au document**
            // (migration 0070). Sans l'unité, « 800 × 17,50 € » ne dit pas 800
            // de quoi ; sans l'état, le contrôle avant envoi devrait relire les
            // lignes de prix, qui ont pu bouger depuis.
            unite: l.unite,
            // La référence de l'article, que le devis en cases imprime (migration 0277).
            reference: l.reference,
            aChiffrer: l.aChiffrer,
            // **Le taux de sa catégorie descend au document** (migration 0073).
            // Recopié, jamais relu : un devis garde ce qu'il portait, et changer
            // la ligne du chantier l'an prochain ne doit pas réécrire une pièce
            // déjà partie. Nul quand il n'a qu'un taux — le devis commande.
            tauxTva: l.tauxTva,
            mainDoeuvre: l.mainDoeuvre,
            partMainDoeuvre: l.partMainDoeuvre,
            lignePrixId: l.id,
            ordre: i,
          }))
        );
      }
      return d;
    }

    // Nouvelle version (aucun devis existant, ou dernier déjà envoyé).
    const numeroCommercial = dernier ? dernier.numeroCommercial : await attribuerNumeroDevis(tx, ctx.entrepriseId);
    const numeroVersion = dernier ? dernier.numeroVersion + 1 : 1;

    const [d] = await tx
      .insert(devis)
      .values({
        entrepriseId: ctx.entrepriseId,
        chantierId,
        numeroCommercial,
        numeroVersion,
        statut: "brouillon",
        ...snapshotEnTete,
        // **Le jour de l'atelier, pas celui de Greenwich** (`jourIso`,
        // `ARCHITECTURE.md` §182). Écrit ici en UTC, un devis rédigé après
        // minuit portait la date de la veille — et la définition unique du
        // jour ne servait à rien, puisque celui-ci passait à côté.
        dateEmission: jourIso(new Date()),
        tauxTva: taux,
        ...totaux,
        titre: dernier?.titre ?? null,
        conditionsPaiement: dernier?.conditionsPaiement ?? null,
        // Ses sauts de page passent à la correction, comme son titre et ses
        // notes : ils désignent des lignes de prix, qui sont les mêmes.
        sautsDePage: dernier?.sautsDePage ?? [],
        espacesDePage: dernier?.espacesDePage ?? {},
        // Ses lignes de main d'œuvre sont celles du chantier : elles passent
        // d'une version à l'autre avec les lignes, et « dont » les suit.
        mainDoeuvreHt: mainDoeuvreDesLignes(lignesPrixActuelles),
        // **La case « Services à la personne » (migration 0178)** : une
        // version corrigée garde le choix de la précédente, comme son titre ;
        // un devis neuf prend la règle (`caseParDefaut`), cochée seulement
        // sans activité à côté.
        servicesALaPersonne: dernier
          ? dernier.servicesALaPersonne
          : caseParDefaut({
              declaree: entreprise.sapDeclaree,
              activiteACote: entreprise.sapActiviteACote,
              clientNom: client?.nom,
              clientCivilite: client?.civilite ?? null,
            }),
        createdBy: ctx.utilisateurId,
      })
      .returning();

    if (lignesPrixActuelles.length > 0) {
      await tx.insert(lignesDevis).values(
        lignesPrixActuelles.map((l, i) => ({
          entrepriseId: ctx.entrepriseId,
          devisId: d.id,
          libelle: l.libelle,
          miseEnForme: l.miseEnForme,
          quantite: l.quantite,
          prixUnitaire: l.prixUnitaire,
          montant: l.montant,
          unite: l.unite,
          reference: l.reference,
          aChiffrer: l.aChiffrer,
          tauxTva: l.tauxTva,
          mainDoeuvre: l.mainDoeuvre,
          partMainDoeuvre: l.partMainDoeuvre,
          // La ligne de prix d'où elle vient : c'est elle qu'un saut de page
          // désigne, puisque cette ligne-ci sera réécrite (migration 0164).
          lignePrixId: l.id,
          ordre: i,
        }))
      );
    }

    // ── L'ÉCHÉANCIER D'UNE NOUVELLE VERSION — 17 septembre 2026 ────────────
    //
    // **Ce qu'il a posé à la main SUIT sa correction.** Sa panne, capture à
    // l'appui : *« ça prend qu'un seul acompte, ça m'a supprimé mes 2 autres et
    // je n'arrive pas à les remettre »*. Son devis portait 30 / 50 / 75 ;
    // rouvert pour correction (« Corriger le devis » crée une version), il n'en
    // portait plus qu'un — celui des Réglages.
    //
    // Les deux autres n'étaient supprimés par aucun geste : ils n'étaient
    // jamais RECOPIÉS. Le dépôt en faisait une décision — *« elle repart des
    // Réglages, comme le taux de TVA et la remise »* —, et elle était fausse :
    // un échéancier n'est pas un réglage d'entreprise, c'est ce qu'il a promis
    // à CE client. Corriger une virgule du devis ne le renégocie pas.
    //
    // **Le premier acompte des Réglages ne vaut donc que pour un devis qui
    // n'en a jamais eu** — la naissance du tout premier. Et « aucun acompte »
    // se recopie aussi fidèlement que trois : un devis dont il a retiré la
    // ligne du doigt ne la voit pas revenir à la version suivante.
    const repris = dernier ? await lireAcomptes(tx, dernier.id) : [];
    const dOffice = acompteDOffice(conditions.acomptePourcent);
    if (dernier) {
      if (repris.length > 0) await ecrireAcomptes(tx, ctx.entrepriseId, d.id, repris);
    } else if (dOffice) {
      await ecrireAcomptes(tx, ctx.entrepriseId, d.id, [dOffice]);
    }

    if (!chantier.devisGenereAt) {
      await tx.update(chantiers).set({ devisGenereAt: new Date() }).where(eq(chantiers.id, chantierId));
    }

    return d;
  });
}

// ─── Les acomptes d'un devis ───────────────────────────────────────────────

async function lireAcomptes(tx: DbOrTx, devisId: string): Promise<AcompteDevis[]> {
  const rows = await tx
    .select({ rang: acomptesDevis.rang, tauxCumule: acomptesDevis.tauxCumule, moment: acomptesDevis.moment })
    .from(acomptesDevis)
    .where(eq(acomptesDevis.devisId, devisId))
    .orderBy(asc(acomptesDevis.rang));
  return rows.map((r) => ({ rang: r.rang, tauxCumule: r.tauxCumule, moment: r.moment }));
}

/**
 * Réécrit l'échéancier ENTIER d'un devis : rangs 1..n dans l'ordre donné, taux
 * bornés par la règle commune.
 *
 * **Tout réécrire plutôt que corriger une ligne**, et ce n'est pas de la
 * paresse : retirer l'acompte du milieu fait remonter les suivants d'un rang
 * (le 3ᵉ devient « à mi-parcours »), et monter le 2ᵉ à 100 emporte le 3ᵉ. Une
 * écriture par ligne aurait dû rejouer ces deux règles ici — elles vivent dans
 * `tauxCumulesBornes`, et n'ont qu'à y rester.
 *
 * **Son mot remonte avec son acompte** (migration 0239) : le mot qu'il a écrit
 * pour un acompte d'après le troisième le suit à son nouveau rang.
 */
async function ecrireAcomptes(
  tx: DbOrTx,
  entrepriseId: string,
  devisId: string,
  acomptes: readonly AcompteDevis[]
): Promise<AcompteDevis[]> {
  const bornes = tauxCumulesBornes(acomptes);
  // L'ordre de `tauxCumulesBornes` : celui des rangs.
  const tries = [...acomptes].sort((a, b) => a.rang - b.rang);
  const propres = bornes.map((tauxCumule, i) => ({ rang: i + 1, tauxCumule, moment: tries[i].moment ?? null }));
  await tx.delete(acomptesDevis).where(eq(acomptesDevis.devisId, devisId));
  if (propres.length > 0) {
    await tx.insert(acomptesDevis).values(
      propres.map((a) => ({ entrepriseId, devisId, rang: a.rang, tauxCumule: a.tauxCumule, moment: a.moment }))
    );
  }
  return propres;
}

export async function getAcomptesDevis(ctx: Ctx, devisId: string): Promise<AcompteDevis[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireAcomptes(tx, devisId));
}

/**
 * Ce que le devis d'une facture a promis : ses acomptes et SON total. C'est
 * sur lui que les acomptes se comptent, jamais sur celui de la facture.
 */
export async function getPromesseDuDevis(ctx: Ctx, devisId: string | null): Promise<PromesseDuDevis> {
  if (!devisId) return AUCUNE_PROMESSE;
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lirePromesseDuDevis(tx, devisId));
}

/**
 * CE QUE LE DEVIS QUI FAIT FOI PORTE À CHAQUE TAUX : la pièce sur laquelle un
 * acompte reçu avant la facture calcule sa TVA (`partsDeLAcompte`, migration
 * 0255). `null` : aucun devis n'est parti, aucun taux n'est connu.
 *
 * **Les taux du papier du devis** (`categoriesDeLaFacture`, remise comprise) ;
 * un devis sans TVA (franchise, sous-traitance autoliquidée) n'a qu'une part,
 * à 0 %, comme ses totaux le disent.
 */
export async function lireTvaDuDevisQuiFaitFoi(
  tx: DbOrTx,
  chantierId: string
): Promise<{ numero: string; client: string | null; totalTtc: string; parTaux: CategoriePiece[] } | null> {
  const [d] = await lireDevisQuiFaitFoi(tx, chantierId);
  if (!d) return null;
  const lignes = await tx
    .select({ montant: lignesDevis.montant, tauxTva: lignesDevis.tauxTva })
    .from(lignesDevis)
    .where(eq(lignesDevis.devisId, d.id));
  const sansTaxe = Number(d.totalTva) === 0;
  return {
    numero: numeroDuDevisSurLePapier(d.numeroCommercial, d.numeroVersion),
    client: d.clientNom,
    totalTtc: d.totalTtc,
    parTaux: sansTaxe ? [{ taux: "0.00", ht: d.totalHt, tva: "0.00" }] : categoriesDeLaFacture(lignes, d.tauxTva, d.reductionPourcent),
  };
}

/**
 * La même lecture, dans une transaction déjà ouverte : cocher un acompte la
 * fait sous le verrou de sa facture (`cocherAcompte`).
 */
export async function lirePromesseDuDevis(tx: DbOrTx, devisId: string | null): Promise<PromesseDuDevis> {
  if (!devisId) return AUCUNE_PROMESSE;
  const [d] = await tx.select({ totalTtc: devis.totalTtc }).from(devis).where(eq(devis.id, devisId)).limit(1);
  if (!d) return AUCUNE_PROMESSE;
  return { acomptes: await lireAcomptes(tx, devisId), totalTtc: d.totalTtc };
}

/**
 * « + Ajouter un acompte » : le rang suivant, à sa valeur d'office (les
 * Réglages, puis 50, puis 75 — cumulés).
 *
 * **Un refus se DIT, il ne se tait pas — 17 septembre 2026.** Sa phrase :
 * *« je n'arrive pas à les remettre »*. Ce geste rendait `null` dans trois cas
 * (devis parti, trois acomptes déjà, devis réglé à 100 %) et l'écran ne
 * faisait rien du tout ; depuis « La B » du 20 décembre 2026, le nombre
 * d'acomptes n'a plus de borne, il en reste deux : un appui sans effet et sans un mot se lit comme une
 * application cassée, et il rappuie (`AGENTS.md`, « rendre le défaut bavard »).
 * Chaque refus porte donc sa raison, et c'est elle qui s'affiche.
 */
export type PoseAcompte =
  | { ok: true; acomptes: AcompteDevis[] }
  | { ok: false; raison: string };

/**
 * `taux` : le chiffre qu'il a tapé dans la feuille de l'acompte (sa réponse du
 * 1er novembre 2026, *« je dois pouvoir écrire ce que je veux »*). Absent, la
 * valeur d'office. Illisible, un refus en mots : jamais un acompte d'office
 * posé à la place de celui qu'il a écrit.
 *
 * `mot` : le moment qu'il écrit pour un acompte d'après le troisième (« La B »,
 * 20 décembre 2026). Il n'y en a pas d'office : sans lui, un refus en mots.
 */
export async function poserAcompteSuivant(ctx: Ctx, devisId: string, taux?: string, mot?: string): Promise<PoseAcompte> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx.select().from(devis).where(eq(devis.id, devisId)).limit(1);
    if (!d) return { ok: false, raison: "Ce devis est introuvable. Rechargez l'écran." };
    if (d.statut === "envoye") {
      return {
        ok: false,
        raison: "Ce devis est parti chez votre client : son échéancier ne se corrige plus. Rechargez l'écran.",
      };
    }
    const actuels = await lireAcomptes(tx, devisId);
    const suivant = acompteSuivantPropose(actuels, d.acomptePourcent);
    if (!suivant) return { ok: false, raison: "Les acomptes posés règlent déjà la totalité du devis." };
    const tape = taux === undefined ? null : tauxCumuleValide(taux);
    if (taux !== undefined && (tape === null || Number(tape) === 0)) {
      return { ok: false, raison: "Écrivez un pourcentage, par exemple 30." };
    }
    const moment = acompteDemandeSonMot(suivant.rang) ? momentEcritLu(mot) : null;
    if (acompteDemandeSonMot(suivant.rang) && moment === null) return { ok: false, raison: REFUS_DU_MOMENT };
    const pose = { ...suivant, tauxCumule: tape ?? suivant.tauxCumule, moment };
    return { ok: true, acomptes: await ecrireAcomptes(tx, ctx.entrepriseId, devisId, [...actuels, pose]) };
  });
}

/**
 * Le taux cumulé d'un acompte, tel qu'il l'a tapé — borné par la même règle
 * que l'écran (`tauxCumulesBornes`) : une seule règle sert à construire
 * l'écran et à revalider ce qu'il renvoie (`CLAUDE.md` §3).
 */
export async function changerTauxAcompte(
  ctx: Ctx,
  devisId: string,
  rang: number,
  taux: string
): Promise<AcompteDevis[] | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx.select().from(devis).where(eq(devis.id, devisId)).limit(1);
    if (!d || d.statut === "envoye") return null;
    const propre = tauxCumuleValide(taux);
    if (propre === null) return null;
    const actuels = await lireAcomptes(tx, devisId);
    if (!actuels.some((a) => a.rang === rang)) return null;
    return ecrireAcomptes(
      tx,
      ctx.entrepriseId,
      devisId,
      actuels.map((a) => (a.rang === rang ? { ...a, tauxCumule: propre } : a))
    );
  });
}

/**
 * Le « − » d'un acompte : la ligne quitte les totaux, les suivantes remontent
 * d'un rang. Le dernier retiré, plus rien ne se réclame dans les notes : ni à
 * l'écran (`phrasesAcomptesDuDevis`), ni à l'envoi (`envoyerDevis`).
 */
export async function retirerAcompte(ctx: Ctx, devisId: string, rang: number): Promise<AcompteDevis[] | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx.select().from(devis).where(eq(devis.id, devisId)).limit(1);
    if (!d || d.statut === "envoye") return null;
    const actuels = await lireAcomptes(tx, devisId);
    return ecrireAcomptes(tx, ctx.entrepriseId, devisId, actuels.filter((a) => a.rang !== rang));
  });
}

/**
 * ─── CE QUE LE PDF REÇOIT — UNE SEULE FOIS, POUR LES TROIS SORTIES ──────────
 *
 * L'aperçu, l'envoi et la feuille sans prix composaient chacun leur propre
 * copie de ce bloc, et elles avaient divergé : **le PDF ENVOYÉ — celui que le
 * client télécharge par son lien — partait sans la validité ni les conditions
 * réglées** ; seul l'aperçu les portait. Trouvé le 12 septembre 2026 en
 * branchant les acomptes, qui auraient fait une quatrième divergence.
 *
 * Une seule fonction : ce que l'artisan voit dans l'aperçu est ce que le client
 * reçoit, à l'octet près (`CLAUDE.md` §3).
 */
function donneesPdfDuDevis(
  d: typeof devis.$inferSelect,
  lignes: (typeof lignesDevis.$inferSelect)[],
  acomptes: readonly AcompteDevis[],
  statut: "brouillon" | "envoye",
  dureeEstimee: string | null
): DevisPdfData {
  return {
    numeroCommercial: d.numeroCommercial,
    numeroVersion: d.numeroVersion,
    statut,
    dateEmission: d.dateEmission,
    entrepriseNom: d.entrepriseNom,
    entrepriseAdresse: d.entrepriseAdresse,
    entrepriseSiret: d.entrepriseSiret,
    entrepriseNumeroRm: d.entrepriseNumeroRm,
    entrepriseNumeroTva: d.entrepriseNumeroTva,
    entrepriseTelephone: d.entrepriseTelephone,
    entrepriseEmail: d.entrepriseEmail,
    // Le modèle d'Arborea imprime les modalités de virement : sans l'IBAN, le
    // client reçoit un devis qu'il ne peut pas payer. (`sansChiffrage` l'ignore.)
    //
    // Groupé par quatre, comme sur la facture (check-up du 7 octobre 2026) :
    // le même IBAN s'écrivait de deux façons sur les deux pièces du client.
    entrepriseIban: d.entrepriseIban ? ibanEnGroupes(d.entrepriseIban) : null,
    entrepriseFormeJuridique: d.entrepriseFormeJuridique,
    entrepriseCapitalSocial: d.entrepriseCapitalSocial,
    entrepriseVilleRcs: d.entrepriseVilleRcs,
    // Relues sur le DOCUMENT, pas sur l'entreprise (migration 0094) : c'est ce
    // qui était vrai le jour où il est parti.
    entrepriseAssureurDecennale: d.entrepriseAssureurDecennale,
    entrepriseAdresseAssureurDecennale: d.entrepriseAdresseAssureurDecennale,
    entrepriseContratDecennale: d.entrepriseContratDecennale,
    entrepriseCouvertureDecennale: d.entrepriseCouvertureDecennale,
    entrepriseMediateurNom: d.entrepriseMediateurNom,
    entrepriseMediateurCoordonnees: d.entrepriseMediateurCoordonnees,
    entrepriseMentionsLegalesPosition: d.entrepriseMentionsLegalesPosition,
    regimeTva: d.entrepriseRegimeTva,
    dureeEstimee,
    autoliquidation: d.autoliquidation,
    clientNom: d.clientNom,
    clientCivilite: d.clientCivilite,
    clientSiret: d.clientSiret,
    clientNumeroTva: d.autoliquidation ? d.clientNumeroTva : null,
    clientAdresse: d.clientAdresse,
    clientTelephone: d.clientTelephone,
    adresseChantier: d.adresseChantier,
    conditionsPaiement: d.conditionsPaiement,
    validiteJours: d.validiteJours,
    // Les cinq conditions figées à la création (migration 0064). C'est le PDF
    // qui les met en phrases, parce que le total y est connu — le montant de
    // l'acompte en dépend.
    conditionsReglees: {
      acomptePourcent: d.acomptePourcent,
      delaiPaiementJours: d.delaiPaiementJours,
      moyensPaiement: d.moyensPaiement,
      rappelerPenalites: d.rappelerPenalites,
      textePied: d.textePied,
      conditionsGenerales: d.conditionsGenerales,
    },
    // « dont main d'œuvre HT » (migration 0090) : nommée sous le total, jamais comptée.
    mainDoeuvreHt: d.mainDoeuvreHt,
    // Son titre, s'il en a donné un (migration 0092).
    titre: d.titre,
    // Les lignes des totaux, cumulées (migration 0088) : le PDF en tire ce qui
    // tombe à chaque acompte et le reste à régler, par la règle commune.
    acomptes: [...acomptes],
    devise: d.devise,
    tauxTva: d.tauxTva,
    totalHt: d.totalHt,
    totalTva: d.totalTva,
    totalTtc: d.totalTtc,
    reductionPourcent: d.reductionPourcent,
    reductionMontant: d.reductionMontant,
    // Ses sauts de page, et ce qu'ils désignent : une ligne se reconnaît par sa
    // ligne de prix, à défaut (devis d'avant la migration 0164) par elle-même.
    sautsDePage: d.sautsDePage,
    espacesDePage: d.espacesDePage,
    lignes: lignes.map((l) => ({
      id: l.lignePrixId ?? l.id,
      libelle: l.libelle,
      miseEnForme: l.miseEnForme,
      quantite: l.quantite,
      prixUnitaire: l.prixUnitaire,
      montant: l.montant,
      unite: l.unite,
      // La référence de l'article, que le devis et la facture en cases impriment (migrations 0277 et 0278).
      reference: l.reference,
      aChiffrer: l.aChiffrer,
      // Le taux de sa catégorie voyage jusqu'au papier : sans lui, le PDF
      // ventilerait tout sur le taux du document (migration 0073).
      tauxTva: l.tauxTva,
    })),
  };
}

/**
 * La durée estimée du chantier, telle qu'elle s'imprime sur le devis.
 *
 * Lue sur le chantier — la durée réservée, à défaut celle qu'il a dictée —, et
 * NULLE quand ni l'une ni l'autre n'existe : la durée par défaut du planning
 * (`DUREE_PAR_DEFAUT_DEMI_JOURNEES`) sert à réserver, pas à engager l'artisan
 * auprès de son client (`CLAUDE.md` §4).
 */
async function dureeEstimeeDuChantier(tx: DbOrTx, chantierId: string): Promise<string | null> {
  const [c] = await tx
    .select({ dureeDemiJournees: chantiers.dureeDemiJournees, dureePrevue: chantiers.dureePrevue })
    .from(chantiers)
    .where(eq(chantiers.id, chantierId))
    .limit(1);
  if (!c || (c.dureeDemiJournees == null && dureeEnDemiJournees(c.dureePrevue) == null)) return null;
  return libelleDuree(dureeDuChantier(c));
}

/**
 * Ce qui manque au devis tel qu'il PARTIRAIT — sa photographie, pas
 * l'entreprise d'aujourd'hui (choix 1A du 3 octobre 2026). Une seule règle
 * pour l'écran et pour l'envoi : `manquesDuDevis`.
 */
export async function manquesDuDevisAEnvoyer(ctx: Ctx, devisId: string): Promise<Manque[]> {
  await reconfirmerLeSiret(ctx);
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx.select().from(devis).where(eq(devis.id, devisId)).limit(1);
    if (!d) return [];
    // Le registre parle du SIRET d'AUJOURD'HUI, pas de la photographie du devis.
    const [drapeau] = await tx
      .select({ siretAConfirmer: entreprises.siretAConfirmer })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    return manquesDuDevis(
      {
        nom: d.entrepriseNom,
        adresse: d.entrepriseAdresse,
        siret: d.entrepriseSiret,
        formeJuridique: d.entrepriseFormeJuridique,
        capitalSocial: d.entrepriseCapitalSocial,
        villeRcs: d.entrepriseVilleRcs,
        mediateurNom: d.entrepriseMediateurNom,
        assureurDecennale: d.entrepriseAssureurDecennale,
        regimeTva: d.entrepriseRegimeTva,
        numeroTva: null,
        telephone: d.entrepriseTelephone,
        email: d.entrepriseEmail,
        adresseAssureurDecennale: d.entrepriseAdresseAssureurDecennale,
        siretAConfirmer: drapeau?.siretAConfirmer ?? false,
        attestationDecennale: !!d.entrepriseAttestationDecennaleCle,
      },
      { nom: d.clientNom, adresse: d.clientAdresse, adresseChantier: d.adresseChantier },
      d.conditionsGenerales,
      d.autoliquidation
    );
  });
}

/**
 * L'allure, le logo, et l'attestation FIGÉE sur ce devis (son choix A du
 * 5 octobre 2026). La feuille de chantier n'en a pas besoin : elle garde
 * `allureDesDocuments` seul.
 *
 * Et les services à la personne quand sa case est retenue (migration 0178) :
 * le logo en tête, la mention au pied.
 */
async function habillageDuDevis(
  tx: DbOrTx,
  entrepriseId: string,
  d: CaseDuDocument & { entrepriseAttestationDecennaleCle: string | null; entrepriseAttestationDecennaleMime: string | null }
) {
  return {
    ...(await allureDesDocuments(tx, entrepriseId, "devis")),
    attestation: await attestationLue(d.entrepriseAttestationDecennaleCle, d.entrepriseAttestationDecennaleMime),
    servicesALaPersonne: await papierServicesALaPersonne(tx, entrepriseId, d),
  };
}

// Génère le PDF pour un devis (brouillon ou envoyé) sans jamais persister la
// clé de stockage pour un brouillon (seul le PDF du devis réellement envoyé est
// conservé comme référence officielle — voir envoyerDevis).
export async function genererPdfPourApercu(ctx: Ctx, devisId: string): Promise<Uint8Array> {
  return (await composerLApercu(ctx, devisId)).pdf;
}

/** L'aperçu composé, et sa trace : où chaque ligne et chaque bloc est tombé. */
async function composerLApercu(ctx: Ctx, devisId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx.select().from(devis).where(eq(devis.id, devisId)).limit(1);
    if (!d) throw new Error("Devis introuvable");
    return { ...(await composerCeDevis(tx, ctx.entrepriseId, d)), devis: d };
  });
}

/**
 * Le PDF de `d` tel qu'il est passé, sans le relire : l'action d'un espace
 * compose AVANT d'écrire, pour savoir si la page le tient.
 */
async function composerCeDevis(
  tx: DbOrTx,
  entrepriseId: string,
  d: typeof devis.$inferSelect,
  habillage?: OptionsDevisPdf
) {
  const lignes = await lignesDuDevis(tx, d.id);
  return composerDevisPdf(
    donneesPdfDuDevis(
      d,
      lignes,
      await lireAcomptes(tx, d.id),
      d.statut as "brouillon" | "envoye",
      await dureeEstimeeDuChantier(tx, d.chantierId)
    ),
    habillage ?? (await habillageDuDevis(tx, entrepriseId, d))
  );
}

/**
 * LA PAGE DE « PLACER MON LOGO » : SON VRAI DEVIS, JAMAIS UN EXEMPLE.
 *
 * Sa demande du 9 décembre 2026 : *« l'endroit où on peut agrandir le logo,
 * c'est pas le vrai devis de mes clients »*, puis le soir même : *« je veux
 * pas un devis d'exemple, je veux le vrai »*. Son **dernier devis envoyé**,
 * celui que son client a reçu ; sans devis envoyé, **son dernier brouillon**,
 * avec son vrai client ; sans aucun devis, `null` : l'écran le dit, plutôt
 * que de régler son logo sur un client inventé (`CLAUDE.md` §4). Un brouillon
 * plus récent ne passe pas devant l'envoyé.
 *
 * Composée par `composerCeDevis`, le chemin même de l'aperçu et de l'envoi :
 * une seule fabrique, aucun dessin à part. Ce que la page ne peint pas :
 * `composerLePapierAPlacer`.
 */
export async function papierPourPlacerLeLogo(ctx: Ctx): Promise<PapierAPlacer | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const d = await sonDevisDeReglage(tx);
    if (!d) return null;
    return composerLePapierAPlacer(tx, ctx.entrepriseId, "devis", await habillageDuDevis(tx, ctx.entrepriseId, d), (h) =>
      composerCeDevis(tx, ctx.entrepriseId, d, h)
    );
  });
}

/** Le devis sur lequel il règle son papier : son dernier envoyé, sinon son dernier brouillon. */
async function sonDevisDeReglage(tx: DbOrTx) {
  const [d] = await tx
    .select()
    .from(devis)
    .orderBy(desc(sql`${devis.statut} = 'envoye'`), sql`${devis.envoyeLe} desc nulls last`, desc(devis.createdAt))
    .limit(1);
  return d ?? null;
}

/**
 * LA PAGE DE « VOTRE TABLEAU » (sa planche du 27 décembre 2026) : son vrai
 * devis, le même que « Placer mon logo », habillé de TOUT ce qu'il règle,
 * brouillon compris : ses logos, ses phrases, sa forme. Et la place de chaque
 * partie du tableau sur la première page, pour que l'écran entoure celle
 * qu'il règle. **Rien ne s'écrit.**
 */
export async function papierDuTableau(
  ctx: Ctx
): Promise<{ pdf: Uint8Array; parties: NonNullable<TraceDocument["parties"]> } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const d = await sonDevisDeReglage(tx);
    if (!d) return null;
    const habillage = {
      ...(await habillageDuDevis(tx, ctx.entrepriseId, d)),
      ...(await habillageDesReglages(await reglagesARegler(tx, ctx.entrepriseId, "devis"))),
    };
    const { pdf, trace } = await composerCeDevis(tx, ctx.entrepriseId, d, habillage);
    return { pdf, parties: (trace.parties ?? []).filter((p) => p.page === 1) };
  });
}

/**
 * LE DEVIS SIGNÉ DEPUIS SON LIEN — sa planche du 17 novembre 2026, et son
 * « tu peux coder » du 18.
 *
 * **Recomposé, et rangé À CÔTÉ de celui de l'envoi.** Le PDF parti au client
 * est protégé contre la modification (`proteger-pdf.ts`) : rien ne peut s'y
 * poser après coup, et c'est voulu. On recompose donc le même devis, par le
 * même chemin que l'envoi (`donneesPdfDuDevis`, `habillageDuDevis`), avec le
 * trait du client dans l'encadré. Celui de l'envoi (`pdf_storage_key`) ne
 * change jamais : il reste la pièce de référence.
 *
 * **Ce que la recomposition ne garantit pas, et qui s'écrit :** l'allure, le
 * logo, la forme (Cause ou en cases) ou les conditions générales réglés ENTRE
 * l'envoi et la signature apparaissent sur l'exemplaire signé. Les lignes, les
 * prix, le client et les conditions du devis, eux, sont figés à l'envoi.
 */
export async function composerLeDevisSigne(
  tx: DbOrTx,
  entrepriseId: string,
  devisId: string,
  signature: { png: Uint8Array; jour: string }
): Promise<Uint8Array | null> {
  const [d] = await tx.select().from(devis).where(eq(devis.id, devisId)).limit(1);
  // Un brouillon ne s'est jamais présenté au client : il n'a rien pu signer.
  if (!d || d.statut === "brouillon") return null;
  const donnees = donneesPdfDuDevis(
    d,
    await lignesDuDevis(tx, d.id),
    await lireAcomptes(tx, d.id),
    "envoye",
    await dureeEstimeeDuChantier(tx, d.chantierId)
  );
  return genererPdfDevis(donnees, {
    ...(await habillageDuDevis(tx, entrepriseId, d)),
    // Le nom tel que l'en-tête du devis l'imprime, civilité comprise.
    signature: { png: signature.png, nom: avecCivilite(donnees.clientNom, donnees.clientCivilite), jour: signature.jour },
  });
}

/**
 * Où chaque élément du devis est tombé, pour l'aperçu qu'il touche : sa planche
 * du 3 novembre 2026, « Touchez une ligne pour commencer une nouvelle page à
 * cet endroit ». **La mise en page se lit dans la trace du VRAI PDF**, celui
 * que l'aperçu peint : l'écran ne la recalcule pas, il ne pourrait que se
 * tromper d'une ligne.
 *
 * Un devis envoyé ne se met plus en page : il est parti tel quel, avec ses
 * sauts (`modifiable` faux, aucun élément).
 */
export async function miseEnPageDuDevis(ctx: Ctx, devisId: string) {
  const { trace, devis: d } = await composerLApercu(ctx, devisId);
  const modifiable = d.statut === "brouillon";
  return {
    modifiable,
    sauts: d.sautsDePage,
    /** Ce qu'il a demandé ; `espaces` dit ce que les pages en ont tenu, et où. */
    espacesDemandes: d.espacesDePage,
    hauteurPage: PIED_DOCUMENT.hauteurPage,
    elements: modifiable ? trace.elements.filter((e) => cleDeSaut(e.cle) !== null) : [],
    espaces: modifiable ? trace.espaces : [],
  };
}

/**
 * Pose ou retire un saut de page devant un élément — « Nouvelle page ici » et
 * sa croix. **Un devis envoyé refuse**, en valeur de retour : il est parti
 * tel quel, et le déclencheur d'immuabilité le refuserait de toute façon.
 */
export async function basculerSautDePage(
  ctx: Ctx,
  devisId: string,
  cle: string
): Promise<{ ok: true; sauts: string[] } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx
      .select({ statut: devis.statut, sauts: devis.sautsDePage, espaces: devis.espacesDePage })
      .from(devis)
      .where(eq(devis.id, devisId))
      .limit(1);
    if (!d) return { ok: false as const, raison: "Ce devis n'existe plus." };
    if (d.statut !== "brouillon") return { ok: false as const, raison: "Ce devis est envoyé : sa mise en page ne change plus." };
    const sauts = basculerSaut(d.sauts, cle);
    // Un saut posé devant un élément l'emporte sur ses espaces : il les retire,
    // plutôt que de les laisser dormir et revenir quand il retire le saut.
    const espaces = sauts.includes(cle) ? sansEspacesDevant(d.espaces, cle) : d.espaces;
    await tx.update(devis).set({ sautsDePage: sauts, espacesDePage: espaces }).where(eq(devis.id, devisId));
    return { ok: true as const, sauts };
  });
}

/** « Tout remettre » : la mise en page d'Atlas, sans ses sauts ni ses espaces. */
export async function retirerLesSautsDePage(
  ctx: Ctx,
  devisId: string
): Promise<{ ok: true } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx.select({ statut: devis.statut }).from(devis).where(eq(devis.id, devisId)).limit(1);
    if (!d) return { ok: false as const, raison: "Ce devis n'existe plus." };
    if (d.statut !== "brouillon") return { ok: false as const, raison: "Ce devis est envoyé : sa mise en page ne change plus." };
    await tx.update(devis).set({ sautsDePage: [], espacesDePage: {} }).where(eq(devis.id, devisId));
    return { ok: true as const };
  });
}

/**
 * « Un espace ici », puis « Encore un espace » : une ligne blanche de plus
 * devant `cle`, sur la même page (sa réponse du 4 novembre 2026, « d'affilée »).
 *
 * **La page dit si elle le tient, et c'est le générateur qui répond** : le
 * devis se compose avec l'espace de plus AVANT d'être écrit. Si l'espace n'y
 * est pas posé (la page est pleine, ou la règle du pied a fait passer la fin à
 * la suivante), rien ne s'écrit et il lit « Plus de place sur cette page. ».
 * Une règle refaite ici à la main se serait trompée d'une ligne.
 */
export async function ajouterUnEspaceDevant(
  ctx: Ctx,
  devisId: string,
  cle: string
): Promise<{ ok: true } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx.select().from(devis).where(eq(devis.id, devisId)).limit(1);
    if (!d) return { ok: false as const, raison: "Ce devis n'existe plus." };
    if (d.statut !== "brouillon") return { ok: false as const, raison: "Ce devis est envoyé : sa mise en page ne change plus." };
    const espaces = unEspaceDePlus(d.espacesDePage, cle);
    if (!espaces) return { ok: false as const, raison: PLUS_DE_PLACE };
    const { trace } = await composerCeDevis(tx, ctx.entrepriseId, { ...d, espacesDePage: espaces });
    const pose = trace.espaces.find((e) => e.cle === cle);
    if (!pose || pose.n < espaces[cle]) return { ok: false as const, raison: PLUS_DE_PLACE };
    await tx.update(devis).set({ espacesDePage: espaces }).where(eq(devis.id, devisId));
    return { ok: true as const };
  });
}

const PLUS_DE_PLACE = "Plus de place sur cette page.";

/** La croix de la puce des espaces : plus aucun devant `cle`. */
export async function retirerLesEspacesDevant(
  ctx: Ctx,
  devisId: string,
  cle: string
): Promise<{ ok: true } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx.select({ statut: devis.statut, espaces: devis.espacesDePage }).from(devis).where(eq(devis.id, devisId)).limit(1);
    if (!d) return { ok: false as const, raison: "Ce devis n'existe plus." };
    if (d.statut !== "brouillon") return { ok: false as const, raison: "Ce devis est envoyé : sa mise en page ne change plus." };
    await tx.update(devis).set({ espacesDePage: sansEspacesDevant(d.espaces, cle) }).where(eq(devis.id, devisId));
    return { ok: true as const };
  });
}

// Envoi : génère le PDF final, le persiste, puis fait passer statut -> envoye
// et fixe pdf_storage_key dans la MÊME mise à jour — le trigger d'immuabilité
// autorise cette transition (OLD.statut vaut encore 'brouillon' à cet instant),
// mais bloquera toute modification ultérieure, PDF inclus.
export async function envoyerDevis(ctx: Ctx, devisId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [avant] = await tx.select().from(devis).where(eq(devis.id, devisId)).limit(1);
    if (!avant) throw new Error("Devis introuvable");
    if (avant.statut === "envoye") throw new Error("Ce devis a déjà été envoyé.");

    const lignes = await lignesDuDevis(tx, devisId);

    // **Un devis dont une ligne attend son prix ne part pas.**
    //
    // Sa demande du 27 août 2026. Le document sait lui-même qu'il n'est pas
    // complet (migration 0070) : le contrôle porte sur SA photographie, et non
    // sur les lignes de prix, qui ont pu bouger depuis qu'il a été préparé.
    //
    // Un devis envoyé est immuable — le corriger demande une nouvelle version,
    // et le client, lui, a déjà lu « 0 € » en face d'un travail.
    //
    // **La phrase vient de `lignesEnAttenteDePrix`, et n'est plus réécrite
    // ici.** Elle l'était, et les deux versions ont divergé : celle-ci disait
    // « 2 lignes attendent **son** prix […] Posez-**le** » — le pluriel traité
    // sur le verbe et nulle part ailleurs. Une seule fonction pour l'écran et
    // pour le serveur (`CLAUDE.md` §3).
    const enAttente = lignesEnAttenteDePrix(lignes);
    if (enAttente) {
      throw new Error(
        `Ce devis ne peut pas être envoyé : ${enAttente} ` +
          "Posez leur montant sur l'écran du devis, puis revenez ici."
      );
    }
    // **Sans acompte posé, le devis part sans condition d'acompte** (sa
    // décision du 7 octobre 2026). `acomptePourcent` est le réglage recopié à
    // la création : laissé tel quel, il ferait réapparaître « 30 % à la
    // commande » dès l'envoi, sur le devis comme sur la facture qui en naîtra
    // (`complementsDeLaFacture` lit cette colonne). C'est à l'envoi que le
    // devis se fige, donc c'est ici que son échéancier devient sa condition.
    const acomptes = await lireAcomptes(tx, devisId);
    const fige = acomptes.length === 0 ? { ...avant, acomptePourcent: null } : avant;
    const habillage = await habillageDuDevis(tx, ctx.entrepriseId, avant);
    const pdfBytes = await genererPdfDevis(
      donneesPdfDuDevis(
        fige,
        lignes,
        acomptes,
        "envoye",
        await dureeEstimeeDuChantier(tx, avant.chantierId)
      ),
      habillage
    );

    const objet = await enregistrerObjet(
      `chantiers/${avant.chantierId}/devis`,
      Buffer.from(pdfBytes),
      ".pdf"
    );

    const [d] = await tx
      .update(devis)
      .set({
        statut: "envoye",
        acomptePourcent: fige.acomptePourcent,
        envoyeLe: new Date(),
        pdfStorageKey: objet.storageKey,
        pdfChecksum: objet.checksum,
      })
      .where(eq(devis.id, devisId))
      .returning();

    await tx
      .update(chantiers)
      .set({ devisEnvoyeAt: sql`COALESCE(devis_envoye_at, now())` })
      .where(eq(chantiers.id, d.chantierId));

    return d;
  });
}

/**
 * Ce qui appartient au DOCUMENT, et non à ses sources : le taux de TVA et les
 * conditions imprimées au bas de la page.
 *
 * Ces deux champs ne figurent pas dans `snapshotEnTete` : ils survivent donc
 * aux régénérations du brouillon, ce qui est exactement le comportement voulu —
 * une ligne de prix ajoutée ne doit pas effacer les conditions écrites la
 * veille.
 *
 * Un devis déjà envoyé est refusé : il est immuable (trigger PostgreSQL), et le
 * corriger passe par une nouvelle version.
 */
export async function mettreAJourEnTeteDevis(
  ctx: Ctx,
  devisId: string,
  data: {
    tauxTva?: string;
    conditionsPaiement?: string;
    reductionPourcent?: string | null;
    /** Son titre (migration 0092). Vide ou `null` : aucun. */
    titre?: string | null;
  }
) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // **Le même verrou que le rendu du brouillon** (`getOuCreerDevisBrouillon`),
    // pris AVANT de lire. Le rendu recopie le taux de TVA, la remise et les
    // totaux depuis ce qu'il a lu ; joué en même temps que ce geste-ci, il
    // réécrivait la valeur d'avant par-dessus la sienne — les 5 % du « + Remise »
    // n'arrivaient pas en base, la main d'œuvre retirée revenait (13 septembre
    // 2026, `test-reduction-devis-e2e`, `test-planche-b-devis-e2e`). Sous le
    // verrou, l'un attend l'autre et lit ce qu'il a écrit.
    const [cible] = await tx
      .select({ chantierId: devis.chantierId })
      .from(devis)
      .where(eq(devis.id, devisId))
      .limit(1);
    if (!cible) return null;
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${cible.chantierId}))`);
    const [avant] = await tx.select().from(devis).where(eq(devis.id, devisId)).limit(1);
    if (!avant || avant.statut === "envoye") return null;

    const valeurs: {
      tauxTva?: string;
      conditionsPaiement?: string;
      reductionPourcent?: string | null;
      titre?: string | null;
      updatedAt: Date;
    } = { updatedAt: new Date() };
    // Un titre vide est un titre absent : rien ne s'imprime, rien ne se garde.
    if (data.titre !== undefined) valeurs.titre = data.titre?.trim() || null;
    if (data.tauxTva !== undefined) {
      // **La même règle que les catégories, appelée et non réécrite.** Elle
      // vivait ici en `Math.min(100, Math.max(0, …))` ; depuis que l'écran des
      // catégories valide lui aussi des taux, deux validations séparées
      // auraient fini par accepter deux choses différentes (`CLAUDE.md` §3).
      // En sous-traitance ou en franchise, le taux du document reste à zéro
      // (migration 0119, `sansTva`).
      const [c] = await tx
        .select({ autoliquidation: chantiers.autoliquidation, regimeTva: entreprises.regimeTva })
        .from(chantiers)
        .innerJoin(entreprises, eq(entreprises.id, chantiers.entrepriseId))
        .where(eq(chantiers.id, cible.chantierId))
        .limit(1);
      const taux = tauxTvaValide(data.tauxTva);
      if (taux !== null && c && !sansTva(c)) valeurs.tauxTva = taux;
    }
    if (data.conditionsPaiement !== undefined) valeurs.conditionsPaiement = data.conditionsPaiement;
    // **Le prix accordé au client passe par la MÊME borne que l'écran**
    // (`pourcentValide`) : une seule règle sert à construire l'écran et à
    // revalider ce qu'il renvoie, sans quoi les deux finissent par diverger
    // (`CLAUDE.md` §3). Rendre `null` retire la réduction — c'est ainsi qu'on
    // revient en arrière quand le client n'obtient finalement rien.
    if (data.reductionPourcent !== undefined) {
      valeurs.reductionPourcent = pourcentValide(data.reductionPourcent);
    }

    const lignes = await lignesDuDevis(tx, devisId);
    const totaux = calculerTotaux(
      lignes,
      valeurs.tauxTva ?? avant.tauxTva,
      data.reductionPourcent !== undefined ? valeurs.reductionPourcent : avant.reductionPourcent
    );

    const [row] = await tx
      .update(devis)
      .set({ ...valeurs, ...totaux })
      .where(eq(devis.id, devisId))
      .returning();
    return row ?? null;
  });
}

/**
 * Le devis d'un chantier, rendu SANS un seul prix — la feuille que le salarié
 * emporte.
 *
 * **Sa décision du 21 août 2026 :** *« le salarié ne doit pas avoir accès au
 * prix [...] je pense que le plus simple, ça serait de mettre le devis en PDF
 * sans les prix »*. Le raisonnement complet est dans `devis-pdf.ts` :
 * l'alternative — une liste de prestations saisie à côté — aurait été une
 * SECONDE version de ce qui est à faire, et les deux auraient divergé.
 *
 * **Toujours le devis ENVOYÉ, jamais un brouillon**, tant qu'il en existe un :
 * c'est celui que le client a reçu, donc celui sur lequel les deux parties se
 * sont entendues. Un brouillon en cours d'écriture enverrait l'équipe faire ce
 * qui n'a pas encore été proposé. Sans devis envoyé, on rend le brouillon —
 * mieux vaut la liste du jour que rien, et le titre du PDF dit ce qu'il est.
 *
 * **Régénéré, jamais servi depuis le stockage.** Le PDF figé au moment de
 * l'envoi porte, lui, tous les prix : le servir ici reviendrait exactement à ce
 * qu'on cherche à éviter.
 */
export async function genererDevisSansPrix(
  ctx: Ctx,
  chantierId: string
): Promise<Uint8Array | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const d = await devisÀImprimer(tx, chantierId);
    if (!d) return null;
    const lignes = await lignesDuDevis(tx, d.id);
    const habillage = await allureDesDocuments(tx, ctx.entrepriseId, "devis");
    // Les mêmes données que le devis chiffré : c'est `sansChiffrage` qui
    // décide de ce qui ne s'imprime pas (prix, totaux, acomptes, IBAN,
    // conditions), pas une copie amputée de ce bloc.
    return genererPdfDevis(
      // La feuille de travail n'imprime ni début ni durée : rien à lire.
      donneesPdfDuDevis(d, lignes, await lireAcomptes(tx, d.id), d.statut as "brouillon" | "envoye", null),
      { sansChiffrage: true, ...habillage }
    );
  });
}

/**
 * Ce qu'il y a à faire sur ce chantier, en toutes lettres et sans un prix.
 *
 * C'est ce que porte la feuille du planning, sous le nom du client. Le devis
 * se lit au même endroit que pour le PDF ci-dessus (`devisÀImprimer`) : deux
 * lectures séparées finiraient par ne plus dire la même chose, et l'équipe
 * croirait l'écran plutôt que le papier. Les travaux écrits sur la fiche, eux,
 * ne sont pas sur le PDF : le devis n'en porte aucun (sa règle du 26 décembre
 * 2026 ; `travauxAffiches` décide de la liste).
 *
 * **Une action et non un chargement de page** : la plupart des journées ne
 * s'ouvrent sur aucune feuille, et charger les lignes de tous les chantiers
 * planifiés ferait payer à chaque ouverture du planning ce qui ne sert qu'à un
 * appui.
 */
export type FeuilleDuChantier = {
  /** Ce qu'il y a à faire, ligne par ligne, sans un prix. */
  taches: string[];
  /**
   * Un devis existe-t-il ?
   *
   * **L'écran s'en sert pour ne pas offrir un bouton qui mène à rien.** Sans
   * devis, le PDF sans les prix n'a rien à imprimer et la route répond 404 : un
   * bouton qui ouvre une erreur est pire qu'un bouton absent — il fait douter de
   * l'application entière. Le cas est courant depuis le 10 septembre 2026 : un
   * client se pose au planning sans devis.
   */
  avecDevis: boolean;
  /**
   * Combien des premières lignes viennent du devis (`travauxAffiches`) : elles
   * ne s'enlèvent pas sur la fiche. Les autres sont écrites à la main, et la
   * liste se complète toujours (sa règle du 26 décembre 2026).
   */
  duDevis: number;
};

export async function tachesDuChantier(
  ctx: Ctx,
  chantierId: string
): Promise<FeuilleDuChantier> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    lireLesTravaux(tx, ctx, chantierId)
  );
}

/** Ce dont la règle d'affichage a besoin : le devis qui fait la liste, et les deux listes écrites. */
async function lireLaSource(
  tx: DbOrTx,
  ctx: Ctx,
  chantierId: string
): Promise<{ source: SourceDesTravaux; avecDevis: boolean }> {
  const d = await devisÀImprimer(tx, chantierId);
  const [chantier] = await tx
    .select({ aLaMain: chantiers.travauxALaMain, enPlus: chantiers.travauxEnPlus })
    .from(chantiers)
    .where(and(eq(chantiers.id, chantierId), eq(chantiers.entrepriseId, ctx.entrepriseId)))
    .limit(1);
  const lignes = d
    ? tachesDuDevis(
        await tx
          .select({
            libelle: lignesDevis.libelle,
            quantite: lignesDevis.quantite,
            unite: lignesDevis.unite,
            mainDoeuvre: lignesDevis.mainDoeuvre,
          })
          .from(lignesDevis)
          .where(eq(lignesDevis.devisId, d.id))
          .orderBy(lignesDevis.ordre)
      )
    : null;
  return {
    source: {
      envoye: d?.statut === "envoye" ? lignes : null,
      brouillon: d?.statut === "brouillon" ? lignes : null,
      aLaMain: chantier?.aLaMain ?? [],
      enPlus: chantier?.enPlus ?? [],
    },
    avecDevis: d !== null,
  };
}

async function lireLesTravaux(tx: DbOrTx, ctx: Ctx, chantierId: string): Promise<FeuilleDuChantier> {
  const { source, avecDevis } = await lireLaSource(tx, ctx, chantierId);
  return { ...travauxAffiches(source), avecDevis };
}

/**
 * Les deux gestes sur les travaux écrits à la main — sa réponse du 7 octobre
 * 2026, et sa règle du 26 décembre : on ajoute toujours, sur la fiche, jamais
 * sur le devis. **Ils rendent un refus, ils ne lèvent pas** : le message d'une
 * exception d'action serveur n'arrive pas jusqu'à lui (`AGENTS.md`).
 *
 * **Ils rendent la liste affichée entière**, lignes du devis comprises : la
 * fiche la prend telle quelle. Rendre la seule liste écrite effaçait les
 * lignes du devis de l'écran, et un brouillon que la dernière croix révèle
 * restait caché jusqu'au rechargement.
 */
export type ResultatTravaux = ({ ok: true } & TravauxAffiches) | { ok: false; raison: string };

const COLONNE_ECRITE = { aLaMain: chantiers.travauxALaMain, enPlus: chantiers.travauxEnPlus } as const;

/** La liste écrite, sous le nom de son champ : une clé calculée perdrait la vérification des types. */
function laListe(liste: ListeEcrite, valeur: string[] | SQL) {
  return liste === "aLaMain" ? { travauxALaMain: valeur } : { travauxEnPlus: valeur };
}

export async function ajouterTravailALaMain(
  ctx: Ctx,
  chantierId: string,
  libelle: string
): Promise<ResultatTravaux> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    ajouterDesTravauxALaMain(tx, ctx, chantierId, [libelle])
  );
}

/**
 * Des travaux ajoutés d'un coup, dans la transaction de l'appelant : « Ajouter
 * un travail » sur la fiche (un seul), et « Poser » un chantier qui attend
 * (`poserDesMoities`), où ils partent avec ses demi-journées ou pas du tout.
 * Une seule écriture : la règle d'affichage, celle du choix de la liste et
 * celle d'un travail ne se relisent qu'ici.
 */
export async function ajouterDesTravauxALaMain(
  tx: DbOrTx,
  ctx: Ctx,
  chantierId: string,
  libelles: readonly string[]
): Promise<ResultatTravaux> {
  const { source } = await lireLaSource(tx, ctx, chantierId);
  const lus = travauxDeLaSaisie(libelles, travauxAffiches(source).taches.length);
  if ("refus" in lus) return { ok: false, raison: lus.refus };
  const liste = listeOuAjouter(source);
  const colonne = COLONNE_ECRITE[liste];
  // **Ajoutés en base, pas recopiés depuis l'écran** : deux téléphones qui
  // ajoutent en même temps gardent chacun les siens.
  const [row] = await tx
    .update(chantiers)
    .set({
      ...laListe(
        liste,
        sql`array_cat(${colonne}, ARRAY[${sql.join(
          lus.travaux.map((t) => sql`${t}::text`),
          sql`, `
        )}]::text[])`
      ),
      updatedBy: ctx.utilisateurId,
      updatedAt: new Date(),
    })
    .where(
      and(eq(chantiers.id, chantierId), eq(chantiers.entrepriseId, ctx.entrepriseId), isNull(chantiers.deletedAt))
    )
    .returning({ ecrite: colonne });
  if (!row) return { ok: false, raison: "Ce chantier n'existe plus." };
  return { ok: true, ...travauxAffiches({ ...source, [liste]: row.ecrite }) };
}

export async function enleverTravailALaMain(
  ctx: Ctx,
  chantierId: string,
  rang: number,
  libelle: string
): Promise<ResultatTravaux> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const { source } = await lireLaSource(tx, ctx, chantierId);
    // **Le rang ET le libellé** : un rang seul enlèverait le mauvais travail si
    // un autre téléphone en a enlevé un plus haut entre-temps.
    if (travauxAffiches(source).taches[rang] !== libelle) {
      return { ok: false, raison: "La liste a changé entre-temps : rouvrez la fiche." };
    }
    const ou = travailAuRang(source, rang);
    if (!ou) return { ok: false, raison: "Ce travail vient du devis : il ne s'enlève pas ici." };
    const apres = source[ou.liste].filter((_, i) => i !== ou.rang);
    const [row] = await tx
      .update(chantiers)
      .set({
        ...laListe(ou.liste, apres),
        updatedBy: ctx.utilisateurId,
        updatedAt: new Date(),
      })
      .where(
        and(eq(chantiers.id, chantierId), eq(chantiers.entrepriseId, ctx.entrepriseId), isNull(chantiers.deletedAt))
      )
      .returning({ ecrite: COLONNE_ECRITE[ou.liste] });
    if (!row) return { ok: false, raison: "Ce chantier n'existe plus." };
    return { ok: true, ...travauxAffiches({ ...source, [ou.liste]: row.ecrite }) };
  });
}

/** Le devis à imprimer : l'envoyé le plus récent, sinon le brouillon. */
async function devisÀImprimer(tx: DbOrTx, chantierId: string) {
  const [envoye] = await tx
    .select()
    .from(devis)
    .where(sql`${devis.chantierId} = ${chantierId} AND ${devis.statut} = 'envoye'`)
    .orderBy(desc(devis.numeroVersion))
    .limit(1);
  if (envoye) return envoye;
  const [brouillon] = await tx
    .select()
    .from(devis)
    .where(eq(devis.chantierId, chantierId))
    .orderBy(desc(devis.numeroVersion))
    .limit(1);
  return brouillon ?? null;
}

// --- Reprendre une ligne du devis d'un autre client -----------------------

/**
 * Une ligne de devis retrouvée ailleurs, avec de quoi la reconnaître.
 *
 * **Le nom du client vient du devis, pas de la fiche client.** Un devis fige le
 * nom de son destinataire au jour où il est établi (colonne `clientNom`) :
 * c'est ce nom-là qui est sur la feuille qu'il a sous les yeux, et donc celui
 * qu'il cite quand il demande « la ligne du devis de Bernard ».
 */
export type LigneDevisAilleurs = {
  ligneId: string;
  devisId: string;
  libelle: string;
  montant: string;
  quantite: string;
  prixUnitaire: string;
  client: string | null;
  chantier: string;
  numeroDevis: string;
  dateEmission: string;
};

/**
 * Cherche une ligne de devis dans TOUTE l'entreprise — tous clients confondus.
 *
 * **Sa demande du 25 août 2026 :** *« qu'il soit en mesure d'aller chercher une
 * ligne dans un devis de n'importe quel client et la poser sur un devis déjà
 * ouvert de n'importe quel client »*.
 *
 * **Ce qui borne la recherche, c'est la RLS, pas un filtre écrit ici.**
 * `withEntreprise` pose le contexte d'isolation : une entreprise voisine ne
 * remonte rien, silencieusement. C'est la seule barrière qui tienne — un `WHERE
 * entreprise_id = …` écrit à la main serait une seconde règle, et c'est
 * exactement ce que `CLAUDE.md` §3 interdit.
 *
 * **Deux filtres, tous deux facultatifs** : un mot du libellé, et le client tel
 * qu'il le désigne. Sans aucun des deux, on ne rend rien plutôt que le devis
 * entier de l'entreprise : une liste de trois cents lignes ne se lit pas, et
 * l'assistant choisirait alors au hasard.
 *
 * **Le client se cherche mot à mot dans tout le dossier**, comme
 * `RechercherChantier` : « Mme Costa à Vertou » (la visite du 28 décembre
 * 2026) devenait la phrase entière cherchée dans le nom figé, « Costa », et ne
 * trouvait rien. La civilité se détache par la règle de la fiche
 * (`detacherCivilite`) ; chaque autre mot doit paraître dans le nom, l'adresse
 * ou le chantier du devis.
 */
export async function rechercherLignesDevisEntreprise(
  ctx: Ctx,
  filtres: { motCle?: string | null; client?: string | null },
  maximum = 12
): Promise<LigneDevisAilleurs[]> {
  const motCle = (filtres.motCle ?? "").trim();
  const motsDuClient = detacherCivilite(filtres.client).nom.split(/[\s,]+/).filter(Boolean);
  if (!motCle && motsDuClient.length === 0) return [];

  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const conditions = [];
    if (motCle) conditions.push(sql`${lignesDevis.libelle} ILIKE ${"%" + motCle + "%"}`);
    const dossier = sql`concat_ws(' ', ${devis.clientNom}, ${devis.clientAdresse}, ${chantiers.nom}, ${chantiers.adresseChantier})`;
    for (const mot of motsDuClient) conditions.push(sql`${dossier} ILIKE ${"%" + mot + "%"}`);

    const lignes = await tx
      .select({
        ligneId: lignesDevis.id,
        devisId: devis.id,
        libelle: lignesDevis.libelle,
        montant: lignesDevis.montant,
        quantite: lignesDevis.quantite,
        prixUnitaire: lignesDevis.prixUnitaire,
        client: devis.clientNom,
        chantier: chantiers.nom,
        numeroDevis: devis.numeroCommercial,
        dateEmission: devis.dateEmission,
      })
      .from(lignesDevis)
      .innerJoin(devis, eq(lignesDevis.devisId, devis.id))
      .innerJoin(chantiers, eq(devis.chantierId, chantiers.id))
      .where(sql.join(conditions, sql` AND `))
      .orderBy(desc(devis.dateEmission), lignesDevis.ordre)
      .limit(maximum);

    return lignes.map((l) => ({ ...l, dateEmission: String(l.dateEmission) }));
  });
}

/**
 * Relit UNE ligne par son identifiant, au moment de la recopier.
 *
 * **Le montant ne voyage jamais.** Ni le navigateur ni le modèle ne le
 * réémettent : ils ne portent que l'identifiant de la ligne d'origine, et le
 * prix est relu ici, à l'instant où l'on écrit. C'est le même remède que pour
 * un tarif (`ajouter_ligne_prix`), et pour la même raison : un montant transmis
 * est un montant qu'on peut changer en chemin, sur un document qui part chez un
 * client.
 *
 * Rend `null` quand la ligne a disparu — ou qu'elle appartient à une autre
 * entreprise, ce que la RLS rend indiscernable, et c'est très bien ainsi.
 */
export async function getLigneDevisPourCopie(
  ctx: Ctx,
  ligneId: string
): Promise<{ libelle: string; montant: string } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select({ libelle: lignesDevis.libelle, montant: lignesDevis.montant })
      .from(lignesDevis)
      .where(eq(lignesDevis.id, ligneId))
      .limit(1);
    return ligne ?? null;
  });
}

/**
 * LE DEVIS EN SOUS-TRAITANCE, SANS TVA — son choix B du 4 octobre 2026
 * (`appli/devis-sous-traitance.html`) : l'interrupteur, décoché d'office, sur
 * le devis d'un client Entreprise.
 *
 * **L'état vit sur le CHANTIER**, parce que ses lignes de prix y vivent et que
 * chaque version du devis en repart. L'allumer met les lignes au taux du devis
 * (`null`) et le devis à zéro, en gardant les taux d'avant : l'éteindre les
 * rend, une ligne à 10 % redevient à 10 %. Même principe que la facture
 * (`ARCHITECTURE.md` §443) : écran, PDF, page du client et facture lisent les
 * taux, aucun ne peut réclamer la TVA par oubli.
 *
 * Refusé en franchise (déjà sans TVA), pour un client qui n'est pas une
 * entreprise (une sous-traitance se fait pour une entreprise), et sur un devis
 * parti (il ne change plus).
 */
export async function majAutoliquidationDevis(
  ctx: Ctx,
  chantierId: string,
  active: boolean
): Promise<{ ok: true; autoliquidation: boolean } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // Le verrou du rendu du brouillon : joué en même temps, il réécrirait le
    // taux d'avant par-dessus (`mettreAJourEnTeteDevis`).
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${chantierId}))`);
    const [c] = await tx.select().from(chantiers).where(eq(chantiers.id, chantierId)).limit(1);
    if (!c) return { ok: false, raison: "Ce chantier est introuvable." };
    if (c.autoliquidation === active) return { ok: true, autoliquidation: active };

    const [brouillon] = await tx
      .select()
      .from(devis)
      .where(eq(devis.chantierId, chantierId))
      .orderBy(desc(devis.numeroVersion))
      .limit(1);
    if (!brouillon || brouillon.statut !== "brouillon") {
      return { ok: false, raison: "Le devis est parti : il ne change plus." };
    }

    if (active) {
      if ((await regimeDuCompte(tx, ctx.entrepriseId)) === "franchise") {
        return { ok: false, raison: "En franchise de TVA, vos devis sont déjà sans TVA." };
      }
      const [client] = c.clientId
        ? await tx.select().from(clients).where(eq(clients.id, c.clientId)).limit(1)
        : [];
      if (!estUneEntreprise(client?.nom, client?.civilite)) {
        return { ok: false, raison: "La sous-traitance se fait pour une entreprise : choisissez Entreprise sur sa fiche." };
      }
    }

    const lignes = await tx
      .select({ id: lignesPrix.id, tauxTva: lignesPrix.tauxTva })
      .from(lignesPrix)
      .where(eq(lignesPrix.chantierId, chantierId));

    if (active) {
      const sans = tauxSousAutoliquidation({ tauxTva: brouillon.tauxTva, lignes });
      await tx
        .update(chantiers)
        .set({ autoliquidation: true, tauxAvantAutoliquidation: sans.avant })
        .where(eq(chantiers.id, chantierId));
      // Les lignes SUIVENT le devis (`null`), à zéro : une ligne ajoutée ensuite
      // le suit aussi, sans taux à poser.
      await tx.update(lignesPrix).set({ tauxTva: null, updatedAt: new Date() }).where(eq(lignesPrix.chantierId, chantierId));
      await tx.update(devis).set({ tauxTva: TAUX_SANS_TVA }).where(eq(devis.id, brouillon.id));
    } else {
      const rendus = tauxRendus({ tauxTva: brouillon.tauxTva, lignes }, c.tauxAvantAutoliquidation, TAUX_TVA_DEFAUT);
      await tx
        .update(chantiers)
        .set({ autoliquidation: false, tauxAvantAutoliquidation: null })
        .where(eq(chantiers.id, chantierId));
      for (const l of rendus.lignes) {
        await tx.update(lignesPrix).set({ tauxTva: l.tauxTva, updatedAt: new Date() }).where(eq(lignesPrix.id, l.id));
      }
      await tx.update(devis).set({ tauxTva: rendus.tauxTva }).where(eq(devis.id, brouillon.id));
    }
    return { ok: true, autoliquidation: active };
  });
}

/**
 * LA CASE « SERVICES À LA PERSONNE » DU DEVIS (migration 0178), une pour tout
 * le devis.
 *
 * **Cochée seulement si elle existe** : une entreprise déclarée et un client
 * particulier, par la règle de l'écran (`laCaseExiste`). Le client se lit sur
 * sa fiche, comme pour la sous-traitance : c'est lui que l'écran montre, et le
 * brouillon le recopie à chaque rendu. Décocher reste toujours permis.
 *
 * Sur la DERNIÈRE version, et seulement en brouillon : un devis parti ne
 * change plus (trigger PostgreSQL), le corriger ouvre une version qui garde
 * ce choix.
 */
export async function majServicesALaPersonneDevis(
  ctx: Ctx,
  chantierId: string,
  coche: boolean
): Promise<{ ok: true; servicesALaPersonne: boolean } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // Le verrou du rendu du brouillon, comme la sous-traitance.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${chantierId}))`);
    const [c] = await tx.select().from(chantiers).where(eq(chantiers.id, chantierId)).limit(1);
    if (!c) return { ok: false, raison: "Ce chantier est introuvable." };
    const [brouillon] = await tx
      .select({ id: devis.id, statut: devis.statut })
      .from(devis)
      .where(eq(devis.chantierId, chantierId))
      .orderBy(desc(devis.numeroVersion))
      .limit(1);
    if (!brouillon || brouillon.statut !== "brouillon") {
      return { ok: false, raison: "Le devis est parti : il ne change plus." };
    }
    if (coche) {
      const [e] = await tx
        .select({ declaree: entreprises.sapDeclaree })
        .from(entreprises)
        .where(eq(entreprises.id, ctx.entrepriseId))
        .limit(1);
      const [client] = c.clientId
        ? await tx.select().from(clients).where(eq(clients.id, c.clientId)).limit(1)
        : [];
      if (!e?.declaree) {
        return { ok: false, raison: "Votre entreprise n'est pas déclarée : voyez Mon entreprise." };
      }
      if (!laCaseExiste({ declaree: e.declaree, clientNom: client?.nom, clientCivilite: client?.civilite ?? null })) {
        return { ok: false, raison: "Le crédit d'impôt est celui d'un particulier : ce client n'en est pas un." };
      }
    }
    await tx.update(devis).set({ servicesALaPersonne: coche }).where(eq(devis.id, brouillon.id));
    return { ok: true, servicesALaPersonne: coche };
  });
}
