import { and, asc, count, eq, sql } from "drizzle-orm";
import { db, type DbOrTx } from "../db/client";
import { withEntreprise } from "../db/with-entreprise";
import { lireChaqueEntreprise, sousLEntreprise } from "../db/chaque-entreprise";
import { abonnements, compteurFacturesAtlas, entreprises, facturesAtlas, facturesAtlasEnAttente, relancesFacturesAtlas } from "../db/schema";
import { donneesFactureAtlas, numeroFactureAtlas, type AcheteurAtlas, type ResultatFactureAtlas } from "@/lib/facture-atlas";
import type { FactureCauseEmise, RetenueDeLaFacture } from "@/lib/factures-cause";
import { estUnIdentifiant } from "@/lib/identifiant";
import { PORTE_DE_MON_ENTREPRISE } from "@/lib/mentions-manquantes";
import {
  ceQueDitLeRegistre,
  cleDuRegistre,
  courrielDeLaRelance,
  courrielDuRegistre,
  relanceDuJour,
  type CeQuiManque,
  type RegistreQuiBloque,
} from "@/lib/relances-facture-cause";
import { nomDeLAbonnement, TVA_ABONNEMENT_POURCENT } from "@/lib/abonnements";
import { jourIso } from "@/lib/jour";
import type { FacturePayeeLue } from "../paiement/stripe";
import { adresseDeRetour, retourConfigure } from "../paiement/retour";
import { pieceDeLaFacture } from "../pdf/facture-x-pdf";
import { enregistrerObjet, lireObjet } from "../storage";
import { envoyerCourriel } from "../courriel";
import { exigerEditeur } from "../editeur";
import { adressesDesPatronsDans, patronsDans } from "./membres-entreprise";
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
  const file = await fileDe(tx, entrepriseId);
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
  const [acheteur] = await tx.select(COLONNES_DE_L_ACHETEUR).from(entreprises).where(eq(entreprises.id, entrepriseId)).for("no key update");
  return acheteur;
}

/** Ce que la facture Cause lit de l'artisan : les mêmes colonnes, avec ou sans verrou. */
const COLONNES_DE_L_ACHETEUR = {
  nom: entreprises.nom,
  adresse: entreprises.adresse,
  siret: entreprises.siret,
  siretAConfirmer: entreprises.siretAConfirmer,
  numeroTva: entreprises.numeroTva,
};

/** Le même artisan, sans verrou : une lecture seule (l'écran de l'éditeur, le réveil de l'heure). */
async function lireLAcheteurSansVerrou(tx: DbOrTx, entrepriseId: string): Promise<AcheteurAtlas> {
  const [acheteur] = await tx.select(COLONNES_DE_L_ACHETEUR).from(entreprises).where(eq(entreprises.id, entrepriseId));
  // Sous le contexte de son entreprise, sa ligne se lit toujours : l'absence est un défaut.
  if (!acheteur) throw new Error(`Entreprise illisible sous son propre contexte : ${entrepriseId}`);
  return acheteur;
}

type LigneDeLaFile = typeof facturesAtlasEnAttente.$inferSelect;

/**
 * Ce qui retient ce paiement dans la file, **par la règle même qui le fera
 * partir** (`pieceDuPaiement`) : ce que sa facture attend, « part » quand rien
 * ne manque plus, « refusee » pour un refus qui n'est pas une attente.
 */
function retenueDe(acheteur: AcheteurAtlas, ligne: LigneDeLaFile, aujourdHui: string): RetenueDeLaFacture {
  const essai = pieceDuPaiement(acheteur, { ...ligne, tauxPourcent: Number(ligne.tauxPourcent) }, "", aujourdHui);
  if (essai.ok) return "part";
  return essai.attend === undefined ? "refusee" : essai.attend;
}

/** La file d'une entreprise, dans l'ordre où elle part. */
const fileDe = (tx: DbOrTx, entrepriseId: string) =>
  tx
    .select()
    .from(facturesAtlasEnAttente)
    .where(eq(facturesAtlasEnAttente.entrepriseId, entrepriseId))
    .orderBy(asc(facturesAtlasEnAttente.payeeLe), asc(facturesAtlasEnAttente.createdAt));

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
 *
 * **Sous l'entreprise, pas sous le compte d'un patron** (revue du neuvième
 * temps, trouvaille 1) : la facture est l'acte de Cause, comme au paiement, qui
 * ne regarde pas la lecture seule de l'artisan. Écrite sous son compte, celle
 * d'un compte fermé échouait chaque heure, quand plus rien ne lui manquait.
 * L'identifiant vient d'une ligne de la base (le réveil) ou d'un compte que
 * `withEntreprise` vient d'admettre (Mon entreprise, la confirmation du
 * registre), jamais d'une valeur reçue.
 */
export async function emettreLesFacturesEnAttente(entrepriseId: string): Promise<number> {
  let parties: { ecrites: FactureEcrite[]; patrons: string[] };
  try {
    parties = await sousLEntreprise(entrepriseId, async (tx) => {
      const acheteur = await lireLAcheteur(tx, entrepriseId);
      if (!acheteur) return { ecrites: [], patrons: [] };
      const ecrites = await ecrireCellesQuiAttendent(tx, entrepriseId, acheteur);
      return { ecrites, patrons: ecrites.length > 0 ? await adressesDesPatronsDans(tx, entrepriseId) : [] };
    });
  } catch (erreur) {
    logger.error("Factures d'abonnement en attente non émises", {
      entrepriseId,
      erreur: erreur instanceof Error ? erreur.message : String(erreur),
    });
    return 0;
  }
  await envoyerAuxPatrons(parties.patrons, parties.ecrites);
  return parties.ecrites.length;
}

/** Une facture Cause qui attend, telle que l'éditeur la voit (`src/lib/factures-cause.ts`). */
export type FactureCauseEnAttente = {
  id: string;
  abonne: string;
  payeeLe: string;
  ttcCentimes: number;
  retenue: RetenueDeLaFacture;
  /** Les jours où une relance est partie à son entreprise. */
  relancesLe: string[];
  /** Ce que le registre a dit du SIRET qu'elle porte, si un e-mail le lui a dit. */
  registre: RegistreQuiBloque | null;
};

/**
 * LES FACTURES CAUSE DE TOUS LES ABONNÉS, À L'ÉDITEUR SEUL — sa demande du
 * 28 décembre 2026 (*« il faudrait un endroit où je range les factures de mes
 * clients »*, *« les factures en attente pas parties il faut que je puisse les
 * voir »*) et sa réponse A : celles qui attendent, celles qui sont parties.
 *
 * **Aucune politique de plus** sur les tables, à l'inverse des idées (migration
 * 0170) : la garde de l'éditeur d'abord (`exigerEditeur`), puis chaque
 * entreprise sous SON contexte, comme une tâche planifiée
 * (`lireChaqueEntreprise`). Une requête écrite ici ne voit jamais deux
 * entreprises à la fois.
 */
export async function lesFacturesCause(
  ctx: Ctx,
  aujourdHui: string = jourIso(new Date())
): Promise<{ enAttente: FactureCauseEnAttente[]; emises: FactureCauseEmise[] }> {
  await exigerEditeur(ctx, "lire les factures Cause");
  const lues = await lireChaqueEntreprise(async (tx, id) => {
    const file = await fileDe(tx, id);
    const emises = await tx
      .select({
        id: facturesAtlas.id,
        numero: facturesAtlas.numero,
        emiseLe: facturesAtlas.emiseLe,
        totalHt: facturesAtlas.totalHt,
        totalTva: facturesAtlas.totalTva,
        totalTtc: facturesAtlas.totalTtc,
        abonne: facturesAtlas.acheteurNom,
        siret: facturesAtlas.acheteurSiret,
        periodeDebut: facturesAtlas.periodeDebut,
        periodeFin: facturesAtlas.periodeFin,
        pdf: facturesAtlas.pdfStorageKey,
      })
      .from(facturesAtlas)
      .where(eq(facturesAtlas.entrepriseId, id));
    if (file.length === 0 && emises.length === 0) return undefined;
    if (file.length === 0) return { enAttente: [], emises };
    const acheteur = await lireLAcheteurSansVerrou(tx, id);
    const relances = await tx
      .select({ jour: relancesFacturesAtlas.envoyeeLe, cle: relancesFacturesAtlas.cle })
      .from(relancesFacturesAtlas)
      .where(eq(relancesFacturesAtlas.entrepriseId, id))
      .orderBy(asc(relancesFacturesAtlas.createdAt));
    const registre = ceQueDitLeRegistre(relances.map((r) => r.cle), acheteur.siret);
    const enAttente = file.map((ligne) => ({
      id: ligne.id,
      abonne: acheteur.nom,
      payeeLe: ligne.payeeLe,
      ttcCentimes: ligne.ttcCentimes,
      retenue: retenueDe(acheteur, ligne, aujourdHui),
      relancesLe: relances.map((r) => r.jour),
      registre,
    }));
    return { enAttente, emises };
  });
  return {
    enAttente: lues.flatMap((l) => l.enAttente).sort((a, b) => a.payeeLe.localeCompare(b.payeeLe)),
    emises: lues.flatMap((l) => l.emises),
  };
}

/** Combien de paiements attendent leur facture, pour la porte des Réglages : « 2 en attente ». */
export async function nombreDeFacturesCauseEnAttente(ctx: Ctx): Promise<number> {
  await exigerEditeur(ctx, "compter les factures Cause en attente");
  const comptes = await lireChaqueEntreprise(async (tx, id) => {
    const [ligne] = await tx.select({ n: count() }).from(facturesAtlasEnAttente).where(eq(facturesAtlasEnAttente.entrepriseId, id));
    return ligne && ligne.n > 0 ? ligne.n : undefined;
  });
  return comptes.reduce((total, n) => total + n, 0);
}

/**
 * Le PDF d'une facture Cause, à l'éditeur seul, tel qu'il est parti. Retrouvée
 * par son identifiant, entreprise par entreprise sous son contexte : aucune
 * politique ne l'ouvre au-delà. `null` : elle n'existe pas.
 */
export async function pdfDeLaFactureCause(ctx: Ctx, id: string): Promise<{ numero: string; pdf: Buffer } | null> {
  await exigerEditeur(ctx, "ouvrir une facture Cause");
  if (!estUnIdentifiant(id)) return null;
  const [trouvee] = await lireChaqueEntreprise(async (tx, entrepriseId) => {
    const [f] = await tx
      .select({ numero: facturesAtlas.numero, cle: facturesAtlas.pdfStorageKey })
      .from(facturesAtlas)
      .where(and(eq(facturesAtlas.entrepriseId, entrepriseId), eq(facturesAtlas.id, id)))
      .limit(1);
    return f;
  });
  if (!trouvee) return null;
  return { numero: trouvee.numero, pdf: await lireObjet(trouvee.cle) };
}

/** Un patron à qui la relance s'adresse : son adresse, son prénom pour le saluer. */
type PatronARelancer = { email: string; prenom: string | null };

/**
 * UNE RELANCE PART, UNE SEULE FOIS. Sa ligne se pose d'abord (la clé unique
 * est le verrou : deux réveils qui se croisent, le second ne pose rien et
 * n'envoie rien), puis l'e-mail part. **Partie chez aucun patron, la ligne se
 * retire** : l'heure suivante la refait, et l'écran de l'éditeur ne dit pas
 * « Relancé » pour un e-mail que personne n'a reçu.
 */
async function envoyerUneRelance(
  entrepriseId: string,
  cle: string,
  aujourdHui: string,
  patrons: readonly PatronARelancer[],
  composer: (prenom: string | null) => { objet: string; texte: string }
): Promise<boolean> {
  const posee = await sousLEntreprise(entrepriseId, (tx) =>
    tx.insert(relancesFacturesAtlas).values({ entrepriseId, cle, envoyeeLe: aujourdHui }).onConflictDoNothing().returning({ id: relancesFacturesAtlas.id })
  );
  if (posee.length === 0) return false;
  let partie = false;
  for (const p of patrons) {
    const r = await envoyerCourriel({ a: p.email, ...composer(p.prenom) });
    if (r.ok) partie = true;
    else logger.warn("Relance de la facture Cause non partie", { entrepriseId, cle, raison: r.raison });
  }
  if (!partie) {
    await sousLEntreprise(entrepriseId, (tx) =>
      tx.delete(relancesFacturesAtlas).where(and(eq(relancesFacturesAtlas.entrepriseId, entrepriseId), eq(relancesFacturesAtlas.id, posee[0].id)))
    );
  }
  return partie;
}

/**
 * Peut-il compléter Mon entreprise ? La relance lui demande ce geste ; un
 * compte fermé, un essai fini ou un abonnement résilié ne le peuvent plus
 * (lecture seule). On le demande **à la porte même qu'il passerait**
 * (`withEntreprise`, qui décide de la lecture seule), plutôt qu'à une copie de
 * sa règle qui finirait par diverger.
 */
async function peutCompleterMonEntreprise(ctx: Ctx): Promise<boolean> {
  const { rows } = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.execute<{ transaction_read_only: string }>(sql`SHOW transaction_read_only`)
  );
  return rows[0]?.transaction_read_only === "off";
}

/**
 * Le lien des e-mails : Mon entreprise, sur le site. Sans adresse publique
 * posée, il ne s'écrit pas, et la relance ne part pas sans lui : le journal
 * le dit à chaque heure (`adresseDeRetour`).
 */
function lienDeMonEntreprise(): string | null {
  if (retourConfigure()) return adresseDeRetour(PORTE_DE_MON_ENTREPRISE);
  logger.error("Relance de la facture Cause non partie : ATLAS_URL_PUBLIQUE n'est pas posée, son lien ne s'écrit pas");
  return null;
}

/**
 * LA FILE AVANCE À CHAQUE HEURE — sa réponse du 28 décembre 2026, la A des
 * relances, et *« J'aimerais que tout soit automatisé »*. Pour chaque
 * entreprise dont un paiement attend sa facture, par la règle qui la fera
 * partir (`retenueDe`), sur le plus ancien :
 *
 *   · rien ne manque plus (l'identité de Cause complétée, un envoi qui avait
 *     échoué) : la file part, sans attendre un geste de l'artisan ;
 *   · son SIRET ou son adresse manquent : la relance du jour, s'il y en a une
 *     (`relanceDuJour`), aux patrons, si son compte peut encore les écrire
 *     (`peutCompleterMonEntreprise`) ;
 *   · le registre : rien ici, `redemanderLeRegistrePourLaFile` le redemande.
 *
 * Le réveil de chaque heure l'appelle après le registre
 * (`/api/cron/notifications`). Une entreprise en panne n'arrête pas les
 * autres.
 */
type PasDeLaFile =
  | { quoi: "partir"; entrepriseId: string }
  | { quoi: "relancer"; entrepriseId: string; ctx: Ctx; relance: { cle: string; manque: CeQuiManque[] }; payeeLe: string; patrons: PatronARelancer[] };

export async function faireAvancerLesFacturesCause(aujourdHui: string = jourIso(new Date())): Promise<{ parties: number; relances: number }> {
  const aFaire = await lireChaqueEntreprise(async (tx, id): Promise<PasDeLaFile | undefined> => {
    const [premier] = await fileDe(tx, id).limit(1);
    if (!premier) return undefined;
    const retenue = retenueDe(await lireLAcheteurSansVerrou(tx, id), premier, aujourdHui);
    if (retenue === "refusee") return undefined;
    // Elle part sans le compte d'un patron, comme au paiement : c'est l'acte de Cause.
    if (retenue === "part") return { quoi: "partir", entrepriseId: id };
    const patrons = await patronsDans(tx, id);
    if (patrons.length === 0) return undefined;
    const ctx = { utilisateurId: patrons[0].utilisateurId, entrepriseId: id };
    const parties = await tx.select({ cle: relancesFacturesAtlas.cle }).from(relancesFacturesAtlas).where(eq(relancesFacturesAtlas.entrepriseId, id));
    const relance = relanceDuJour({ payeeLe: premier.payeeLe, attend: retenue, parties: parties.map((p) => p.cle), aujourdHui });
    return relance ? { quoi: "relancer", entrepriseId: id, ctx, relance, payeeLe: premier.payeeLe, patrons } : undefined;
  });
  let parties = 0;
  let relances = 0;
  const lien = aFaire.some((a) => a.quoi === "relancer") ? lienDeMonEntreprise() : null;
  for (const a of aFaire) {
    try {
      if (a.quoi === "partir") parties += await emettreLesFacturesEnAttente(a.entrepriseId);
      else if (lien && (await peutCompleterMonEntreprise(a.ctx))) {
        const { cle, manque } = a.relance;
        const payeeLe = a.payeeLe;
        if (await envoyerUneRelance(a.entrepriseId, cle, aujourdHui, a.patrons, (prenom) => courrielDeLaRelance({ prenom, payeeLe, manque, lien }))) relances += 1;
      }
    } catch (erreur) {
      logger.error("Facture Cause en attente : une entreprise n'a pas avancé", {
        entrepriseId: a.entrepriseId,
        erreur: erreur instanceof Error ? erreur.message : String(erreur),
      });
    }
  }
  return { parties, relances };
}

/**
 * LE REGISTRE A RÉPONDU, ET LA BLOQUE : il ne connaît pas le SIRET tapé, ou
 * le dit fermé. Le drapeau reste levé et la facture attendrait sans fin ; un
 * e-mail le dit aux patrons, une seule fois par numéro et par réponse
 * (`cleDuRegistre`). Appelé par `redemanderLeRegistrePourLaFile`. Rend `true`
 * quand l'e-mail est parti.
 */
export async function direQueLeRegistreLaBloque(
  ctx: Ctx,
  etat: RegistreQuiBloque,
  siret: string,
  aujourdHui: string = jourIso(new Date())
): Promise<boolean> {
  const lien = lienDeMonEntreprise();
  if (!lien || !(await peutCompleterMonEntreprise(ctx))) return false;
  const patrons = await sousLEntreprise(ctx.entrepriseId, (tx) => patronsDans(tx, ctx.entrepriseId));
  return envoyerUneRelance(ctx.entrepriseId, cleDuRegistre(etat, siret), aujourdHui, patrons, (prenom) => courrielDuRegistre({ prenom, etat, siret, lien }));
}
