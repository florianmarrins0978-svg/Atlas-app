import { asc, eq, sql } from "drizzle-orm";
import { db, type DbOrTx } from "../db/client";
import { withEntreprise } from "../db/with-entreprise";
import { abonnements, compteurFacturesAtlas, entreprises, facturesAtlas, facturesAtlasEnAttente } from "../db/schema";
import { donneesFactureAtlas, numeroFactureAtlas, type AcheteurAtlas, type ResultatFactureAtlas } from "@/lib/facture-atlas";
import { nomDeLAbonnement, TVA_ABONNEMENT_POURCENT } from "@/lib/abonnements";
import { jourIso } from "@/lib/jour";
import type { FacturePayeeLue } from "../paiement/stripe";
import { pieceDeLaFacture } from "../pdf/facture-x-pdf";
import { enregistrerObjet } from "../storage";
import { envoyerCourriel } from "../courriel";
import { adressesDesPatronsDans } from "./membres-entreprise";
import { getEnv } from "../env";
import { logger } from "../logger";
import type { Ctx } from "./context";

export type EmissionFactureAtlas = "emise" | "deja-emise" | "en-attente" | "abonnement-inconnu" | "refusee";

/** Un paiement reçu, figé au jour où Stripe l'a encaissé : ce que sa facture dira. */
type PaiementRecu = {
  facturePrestataire: string;
  payeeLe: string;
  periodeDebut: string;
  periodeFin: string;
  /** Le code de la formule payée, et son nom imprimé (« Artisan, avec les outils de paysage »). */
  formule: string;
  formuleNom: string;
  htCentimes: number;
  tvaCentimes: number;
  ttcCentimes: number;
  /** Le taux de TVA du jour du paiement : un taux changé depuis ne la touche pas. */
  tauxPourcent: number;
};

type FactureEcrite = {
  facturePrestataire: string;
  numero: string;
  pdf: Awaited<ReturnType<typeof pieceDeLaFacture>>;
  total: string;
};

/** La pièce que ce paiement donnerait, avec ce numéro et ce jour. */
function pieceDuPaiement(acheteur: AcheteurAtlas, paiement: PaiementRecu, numero: string, dateEmission: string): ResultatFactureAtlas {
  return donneesFactureAtlas({
    vendeur: getEnv().vendeurAtlas,
    acheteur,
    numero,
    dateEmission,
    encaissement: {
      htCentimes: paiement.htCentimes,
      tvaCentimes: paiement.tvaCentimes,
      ttcCentimes: paiement.ttcCentimes,
      tauxPourcent: paiement.tauxPourcent,
      formuleNom: paiement.formuleNom,
      periodeDebut: paiement.periodeDebut,
      periodeFin: paiement.periodeFin,
      payeeLe: paiement.payeeLe,
    },
  });
}

/**
 * ÉCRIRE UNE FACTURE CAUSE, dans une transaction déjà sous le contexte de
 * l'entreprise : la porte unique, que seule la file ouvre.
 *
 * **Le numéro et la ligne dans la même transaction** : le compteur se
 * verrouille, la pièce se compose, le PDF se range, la ligne s'écrit. Un échec
 * n'importe où annule tout, compteur compris : la suite reste sans trou.
 *
 * **La pièce se vérifie AVANT de tirer son numéro** : un refus (SIRET ou
 * adresse de l'artisan absents, identité de Cause incomplète, montants qui ne
 * se recoupent pas) ne doit pas consommer un rang, sinon la suite aurait un
 * trou.
 *
 * **Le jour se lit sous le verrou du compteur** : une facture qui tire un rang
 * après une autre ne peut pas porter un jour d'avant le sien, et la suite des
 * numéros suit l'ordre des dates, d'un artisan à l'autre, minuit compris.
 *
 * **Factur-X, ou le PDF ordinaire** par la règle du lot Factur-X
 * (`pieceDeLaFacture`) : une adresse d'artisan sans code postal fait partir un
 * PDF, ce qui reste une facture valable avant septembre 2027, et le refus se
 * journalise. Ce qui ne part JAMAIS : une facture sans l'identité de Cause.
 */
async function ecrireLaFacture(
  tx: DbOrTx,
  p: { entrepriseId: string; acheteur: AcheteurAtlas; paiement: PaiementRecu }
): Promise<{ ok: true; facture: FactureEcrite } | Extract<ResultatFactureAtlas, { ok: false }>> {
  const { paiement, acheteur } = p;
  const essai = pieceDuPaiement(acheteur, paiement, "", jourIso(new Date()));
  if (!essai.ok) return essai;

  const [compteur] = await tx
    .update(compteurFacturesAtlas)
    .set({ dernier: sql`${compteurFacturesAtlas.dernier} + 1` })
    .where(eq(compteurFacturesAtlas.id, 1))
    .returning({ rang: compteurFacturesAtlas.dernier });
  if (!compteur) throw new Error("Le compteur des factures de Cause est absent (migration 0175).");
  const instant = new Date();
  const dateEmission = jourIso(instant);

  const numero = numeroFactureAtlas(compteur.rang, Number(dateEmission.slice(0, 4)));
  const piece = pieceDuPaiement(acheteur, paiement, numero, dateEmission);
  // Les mêmes entrées qu'à l'essai, seuls le numéro et le jour changent : ne peut pas refuser.
  if (!piece.ok) throw new Error(`Facture d'abonnement refusée après l'essai : ${piece.raison}`);

  const pdf = await pieceDeLaFacture(piece.donnees, {}, instant);
  const objet = await enregistrerObjet(`atlas/factures/${p.entrepriseId}`, Buffer.from(pdf), ".pdf");
  await tx.insert(facturesAtlas).values({
    entrepriseId: p.entrepriseId,
    rang: compteur.rang,
    numero,
    facturePrestataire: paiement.facturePrestataire,
    emiseLe: dateEmission,
    periodeDebut: paiement.periodeDebut,
    periodeFin: paiement.periodeFin,
    formule: paiement.formule,
    totalHt: piece.donnees.totalHt,
    totalTva: piece.donnees.totalTva,
    totalTtc: piece.donnees.totalTtc,
    acheteurNom: acheteur.nom,
    acheteurAdresse: acheteur.adresse,
    acheteurSiret: acheteur.siret,
    acheteurNumeroTva: acheteur.numeroTva,
    pdfStorageKey: objet.storageKey,
  });
  return { ok: true, facture: { facturePrestataire: paiement.facturePrestataire, numero, pdf, total: piece.donnees.totalTtc } };
}

/**
 * LA FILE PART, dans l'ordre des paiements : chaque ligne dans la transaction
 * qui écrit sa facture. L'appelant tient la ligne de l'entreprise verrouillée
 * (`lireLAcheteur`) : deux émissions simultanées n'écrivent pas deux fois la
 * même, la seconde trouve la file vide.
 *
 * **On s'arrête au premier refus**, pour ne pas faire partir un paiement
 * récent avant un ancien. Ce que l'artisan doit encore donner ne se dit pas au
 * journal (l'accueil le lui dit), ni le registre qui n'a pas encore confirmé
 * son SIRET (le réveil de chaque heure le redemande, et le journal le
 * répéterait à chaque heure) ; l'identité de Cause incomplète, si : c'est à
 * Cause de la compléter. Un autre refus ne devrait pas arriver, les montants
 * ayant été contrôlés avant d'entrer ; il se journalise, et la file garde la
 * ligne.
 */
async function ecrireCellesQuiAttendent(tx: DbOrTx, entrepriseId: string, acheteur: AcheteurAtlas): Promise<FactureEcrite[]> {
  const file = await tx
    .select()
    .from(facturesAtlasEnAttente)
    .where(eq(facturesAtlasEnAttente.entrepriseId, entrepriseId))
    .orderBy(asc(facturesAtlasEnAttente.payeeLe), asc(facturesAtlasEnAttente.createdAt));
  const ecrites: FactureEcrite[] = [];
  for (const ligne of file) {
    const paiement: PaiementRecu = { ...ligne, tauxPourcent: Number(ligne.tauxPourcent) };
    const r = await ecrireLaFacture(tx, { entrepriseId, acheteur, paiement });
    if (!r.ok) {
      if (!r.attend || r.attend.includes("identite-de-cause")) {
        logger.error("Facture d'abonnement en attente", { facture: paiement.facturePrestataire, raison: r.raison });
      }
      break;
    }
    await tx.delete(facturesAtlasEnAttente).where(eq(facturesAtlasEnAttente.id, ligne.id));
    ecrites.push(r.facture);
  }
  return ecrites;
}

/** L'e-mail au patron part après la transaction : un service coupé ne défait pas une facture émise. */
async function envoyerAuxPatrons(patrons: string[], factures: FactureEcrite[]): Promise<void> {
  for (const f of factures) {
    for (const a of patrons) {
      const r = await envoyerCourriel({
        a,
        objet: `Votre facture Cause ${f.numero}`,
        texte: `Votre facture d'abonnement Cause ${f.numero}, ${f.total.replace(".", ",")} € TTC, est jointe.`,
        pieceJointe: { nom: `${f.numero}.pdf`, contenu: f.pdf },
      });
      if (!r.ok) logger.warn("Facture d'abonnement émise, e-mail non parti", { numero: f.numero, raison: r.raison });
    }
  }
}

/**
 * L'acheteur, l'artisan tel que Mon entreprise le dit, **sa ligne verrouillée
 * jusqu'à la fin de la transaction** : le crochet et Mon entreprise qui
 * émettent en même temps se suivent, et le second relit ce que le premier a
 * écrit. Le verrou se prend sur l'entreprise, pas sur la file, qui ne
 * s'accorde pas UPDATE (migration 0275). `NO KEY` laisse passer les tables qui
 * désignent l'entreprise : y écrire une ligne n'attend pas.
 */
async function lireLAcheteur(tx: DbOrTx, entrepriseId: string): Promise<AcheteurAtlas | undefined> {
  const [acheteur] = await tx
    .select({
      nom: entreprises.nom,
      adresse: entreprises.adresse,
      siret: entreprises.siret,
      siretAConfirmer: entreprises.siretAConfirmer,
      numeroTva: entreprises.numeroTva,
    })
    .from(entreprises)
    .where(eq(entreprises.id, entrepriseId))
    .for("no key update");
  return acheteur;
}

/**
 * ÉMETTRE LA FACTURE D'ABONNEMENT DE CAUSE, au crochet `invoice.paid` (ses
 * réponses du 5 novembre 2026 : TVA, et Factur-X).
 *
 * Sans session, comme le reste du crochet : l'entreprise se DÉDUIT de
 * l'abonnement reconnu (la politique `abonnements_par_identifiant_prestataire`
 * n'ouvre que cette ligne), jamais d'une valeur envoyée par Stripe. Un
 * paiement déjà facturé, ou déjà rangé, ne refait rien (`facture_prestataire`
 * unique dans les deux tables).
 *
 * **Le paiement entre dans la file, puis la file part** : une seule porte, et
 * l'ordre des paiements tenu par construction. Ce qui peut partir part dans
 * cette transaction ; ce qui attend le SIRET ou l'adresse de l'artisan (sa
 * réponse du 28 décembre 2026 : *« elle attend le siret et l'adresse »*), que
 * le registre confirme ce SIRET (*« on attend »*), ou l'identité de Cause,
 * reste sans numéro et part quand rien ne manque : à l'enregistrement de Mon
 * entreprise ou à la confirmation du registre (`emettreLesFacturesEnAttente`),
 * ou au paiement suivant. Stripe ne répète pas un 200 : sans la file, le paiement
 * serait perdu pour la facture.
 *
 * Des montants qui ne se recoupent pas n'entrent pas (ils ne partiraient
 * jamais, et bloqueraient la file) : le refus se journalise, avec le paiement.
 */
export async function emettreLaFactureDAbonnement(lue: FacturePayeeLue): Promise<EmissionFactureAtlas> {
  const rien = { ecrites: [], patrons: [] };
  const resultat = await db.transaction(async (tx): Promise<{ statut: EmissionFactureAtlas; ecrites: FactureEcrite[]; patrons: string[] }> => {
    await tx.execute(sql`SELECT set_config('app.abonnement_prestataire', ${lue.abonnementPrestataire}, true)`);
    const [abonnement] = await tx
      .select({ entrepriseId: abonnements.entrepriseId, formule: abonnements.formule, modules: abonnements.modules })
      .from(abonnements)
      .where(eq(abonnements.abonnementPrestataire, lue.abonnementPrestataire))
      .limit(1);
    if (!abonnement) return { statut: "abonnement-inconnu", ...rien };
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${abonnement.entrepriseId}, true)`);
    // Le verrou d'abord : un crochet répété en même temps relit ensuite ce que
    // le premier a écrit, et s'arrête au doublon plutôt qu'à la contrainte.
    const acheteur = await lireLAcheteur(tx, abonnement.entrepriseId);
    if (!acheteur) return { statut: "abonnement-inconnu", ...rien };

    const [deja] = await tx
      .select({ id: facturesAtlas.id })
      .from(facturesAtlas)
      .where(eq(facturesAtlas.facturePrestataire, lue.facturePrestataire))
      .limit(1);
    if (deja) return { statut: "deja-emise", ...rien };
    const [range] = await tx
      .select({ id: facturesAtlasEnAttente.id })
      .from(facturesAtlasEnAttente)
      .where(eq(facturesAtlasEnAttente.facturePrestataire, lue.facturePrestataire))
      .limit(1);
    if (range) return { statut: "en-attente", ...rien };

    const paiement: PaiementRecu = {
      facturePrestataire: lue.facturePrestataire,
      payeeLe: lue.payeeLe,
      periodeDebut: lue.periodeDebut,
      periodeFin: lue.periodeFin,
      formule: abonnement.formule,
      // « Artisan, avec les outils de paysage » : ce qui a été payé, en entier.
      formuleNom: nomDeLAbonnement(abonnement.formule, abonnement.modules),
      htCentimes: lue.htCentimes,
      tvaCentimes: lue.tvaCentimes,
      ttcCentimes: lue.ttcCentimes,
      tauxPourcent: TVA_ABONNEMENT_POURCENT,
    };
    const essai = pieceDuPaiement(acheteur, paiement, "", lue.payeeLe);
    const entre = essai.ok || essai.attend !== undefined;
    if (entre) {
      await tx
        .insert(facturesAtlasEnAttente)
        .values({ entrepriseId: abonnement.entrepriseId, ...paiement, tauxPourcent: String(paiement.tauxPourcent) });
    } else {
      logger.error("Facture d'abonnement non émise", { facture: lue.facturePrestataire, raison: essai.raison });
    }
    const ecrites = await ecrireCellesQuiAttendent(tx, abonnement.entrepriseId, acheteur);
    const patrons = ecrites.length > 0 ? await adressesDesPatronsDans(tx, abonnement.entrepriseId) : [];
    const statut = !entre
      ? "refusee"
      : ecrites.some((f) => f.facturePrestataire === lue.facturePrestataire)
        ? "emise"
        : "en-attente";
    return { statut, ecrites, patrons };
  });

  await envoyerAuxPatrons(resultat.patrons, resultat.ecrites);
  return resultat.statut;
}

/**
 * LES FACTURES CAUSE QUI ATTENDAIENT PARTENT, maintenant que Mon entreprise
 * porte le SIRET et l'adresse (`mettreAJourEntreprise`, après sa transaction),
 * ou que le registre a confirmé ce SIRET (`reconfirmerLeSiret`).
 * Datées du jour où elles partent, chez lui (`ecrireLaFacture`) ; le jour du
 * paiement s'imprime dans leurs conditions (`donneesFactureAtlas`).
 *
 * Rend le nombre de factures parties. **Une panne ici ne remonte pas** : Mon
 * entreprise est déjà écrite, et lui répondre « l'enregistrement n'a pas
 * abouti » serait faux. Elle se journalise, la file garde ses lignes, et le
 * paiement suivant les reprend d'abord (`emettreLaFactureDAbonnement`).
 */
export async function emettreLesFacturesEnAttente(ctx: Ctx): Promise<number> {
  let parties: { ecrites: FactureEcrite[]; patrons: string[] };
  try {
    parties = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
      const acheteur = await lireLAcheteur(tx, ctx.entrepriseId);
      if (!acheteur) return { ecrites: [], patrons: [] };
      const ecrites = await ecrireCellesQuiAttendent(tx, ctx.entrepriseId, acheteur);
      return { ecrites, patrons: ecrites.length > 0 ? await adressesDesPatronsDans(tx, ctx.entrepriseId) : [] };
    });
  } catch (erreur) {
    logger.error("Factures d'abonnement en attente non émises", {
      entrepriseId: ctx.entrepriseId,
      erreur: erreur instanceof Error ? erreur.message : String(erreur),
    });
    return 0;
  }
  await envoyerAuxPatrons(parties.patrons, parties.ecrites);
  return parties.ecrites.length;
}
