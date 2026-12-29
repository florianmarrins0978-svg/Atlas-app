// LA FACTURE D'ACOMPTE (migration 0256) : la faire, la lire, la servir.
//
// Sa réponse « 4. Oui » du 20 décembre 2026 et sa B du 22 décembre
// (`appli/soignee/facture-d-acompte.html`) : « La faire » sous chaque acompte
// reçu d'un client professionnel, et elle part par « Envoyer à… », comme une
// facture. Ses règles vivent dans `src/lib/facture-d-acompte.ts`.

import { and, eq, inArray, or, sql } from "drizzle-orm";
import { db, type DbOrTx } from "../db/client";
import { withEntreprise } from "../db/with-entreprise";
import { chantiers, clients, envoisFacturesDAcompte, factures, facturesDAcompte, paiementsFacture } from "../db/schema";
import type { Ctx } from "./context";
import type { CanalClient } from "@/lib/canal-client";
import { siretDuClient, type CiviliteClient } from "@/lib/civilite";
import { jourIso } from "@/lib/jour";
import { categorieDeLaFacture } from "@/lib/cadre-de-facturation";
import { enCentimes, type FactureDAcompteDuDossier } from "@/lib/dossier-du-comptable";
import { methodeDeLAcompte } from "@/lib/methode-des-taux";
import { estUnIdentifiant } from "@/lib/identifiant";
import { nomAvecForme } from "@/lib/formes-juridiques";
import {
  clientDeLaFactureDAcompte,
  lignesDeLaFactureDAcompte,
  noteDeLaFactureDAcompte,
  refusDeLaFactureDAcompte,
  totauxDeLaFactureDAcompte,
} from "@/lib/facture-d-acompte";
import { attribuerNumero, emetteurAVerifierDuJour, emetteurDuJour } from "./factures";
import { acompteDeSaFactureDAcompte, insererSurLeBrouillon } from "./paiements-facture";
import { refusDuMoyenTouche, type MoyenDePaiement } from "@/lib/acomptes-facture";
import type { TvaDeLAcompte } from "@/lib/exigibilite-tva";
import { allureDesDocuments, reconfirmerLeSiret } from "./entreprises";
import { VALIDITE_LIEN_JOURS } from "./envois-factures";
import { genererJeton } from "./envois-devis";
import { composerFactureDAcomptePdf } from "../pdf/facture-pdf";
import { enregistrerObjet, lireObjet } from "../storage";
import { logger } from "../logger";

export type FactureDAcompte = { id: string; numero: string };

/** Le client de l'acompte, par son chantier, ou par la facture qui l'a repris. */
async function clientDuPaiement(tx: DbOrTx, p: { chantierId: string | null; factureId: string | null }) {
  const chantierId =
    p.chantierId ??
    (p.factureId === null
      ? null
      : ((await tx.select({ chantierId: factures.chantierId }).from(factures).where(eq(factures.id, p.factureId)).limit(1))[0]?.chantierId ?? null));
  if (chantierId === null) return null;
  const [c] = await tx
    .select({
      chantierId: chantiers.id,
      nom: clients.nom,
      civilite: clients.civilite,
      adresse: clients.adresse,
      telephone: clients.telephone,
      siret: clients.siret,
      aLEtranger: clients.aLEtranger,
      adresseChantier: chantiers.adresseChantier,
      nomDuChantier: chantiers.nom,
    })
    .from(chantiers)
    .leftJoin(clients, eq(clients.id, chantiers.clientId))
    .where(eq(chantiers.id, chantierId))
    .limit(1);
  return c ?? null;
}

export type ResultatFactureDAcompte = { ok: true; factureDAcompte: FactureDAcompte } | { ok: false; raison: string };

/**
 * « La faire » : la numérote dans la suite des factures, compose son papier,
 * l'enregistre.
 *
 * **Tout dans UNE transaction, le papier avant l'insertion**, comme l'avoir
 * (`faireUnAvoir`) : un numéro pris sans pièce laisserait un trou dans la
 * suite, et la pièce ne se modifie plus une fois écrite
 * (`trg_facture_d_acompte_immuable`). Le paiement est verrouillé : deux appuis
 * ne font pas deux factures pour un acompte (la base le tient aussi,
 * `factures_d_acompte_paiement_uk`).
 */
export async function faireLaFactureDAcompte(ctx: Ctx, paiementId: string, maintenant: Date = new Date()): Promise<ResultatFactureDAcompte> {
  // Une adresse tapée à la main n'est pas une erreur de base : un « introuvable ».
  if (!estUnIdentifiant(paiementId)) return { ok: false, raison: "Cet acompte est introuvable." };
  // Hors de la transaction, comme avant d'émettre la facture des travaux : un
  // SIRET retapé a sa chance d'être confirmé (`reconfirmerLeSiret`).
  await reconfirmerLeSiret(ctx);
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [p] = await tx.select().from(paiementsFacture).where(eq(paiementsFacture.id, paiementId)).limit(1).for("update");
    if (!p) return { ok: false as const, raison: "Cet acompte est introuvable." };
    const [deja] = await tx.select({ numero: facturesDAcompte.numero }).from(facturesDAcompte).where(eq(facturesDAcompte.paiementId, p.id));
    const [travaux] = p.factureId
      ? await tx.select({ statut: factures.statut, numero: factures.numeroCommercial }).from(factures).where(eq(factures.id, p.factureId)).limit(1)
      : [];
    const { client, emetteur, refus } = await jugerLaFactureDAcompte(tx, ctx, await clientDuPaiement(tx, p), p.tvaDeLAcompte, {
      deja: deja?.numero ?? null,
      travauxPartis: travaux?.statut === "emise" ? travaux.numero : null,
      jour: jourIso(maintenant),
    });
    if (refus || !p.tvaDeLAcompte || !client) return { ok: false as const, raison: refus ?? "Cet acompte est introuvable." };
    // Le numéro après les refus : un refus rendu en valeur valide la
    // transaction, et un numéro pris pour rien laisserait un trou.
    const numero = await attribuerNumero(tx, ctx.entrepriseId, "facture", maintenant);
    return { ok: true as const, factureDAcompte: await faireSaFactureDans(tx, ctx, { ...p, tvaDeLAcompte: p.tvaDeLAcompte }, client, emetteur, numero, maintenant) };
  });
}

/**
 * « FACTURE D'ACOMPTE », SUR LA FACTURE EN BROUILLON — son « La A » du
 * 28 décembre 2026 (`appli/soignee/facture-d-acompte-pour-tous.html`) : il
 * tape ce qu'il reçoit aujourd'hui, touche le moyen ; l'acompte se note sur la
 * facture, et sa facture d'acompte se fait du même geste. Pour tout client,
 * particulier compris, devis parti ou non (`acompteDeSaFactureDAcompte`).
 *
 * **Une seule transaction** : la facture d'acompte refusée (l'adresse du
 * client manque), l'acompte ne se note pas, et le patron le refait d'un geste.
 * Sans devis, son numéro est la pièce de l'acompte : il se prend avant que
 * l'acompte ne s'écrive, et y entre (`TvaDeLAcompte`).
 */
export async function noterLAcompteEtFaireSaFacture(
  ctx: Ctx,
  factureId: string,
  saisie: { montant: string; moyen: MoyenDePaiement | null },
  maintenant: Date = new Date()
): Promise<ResultatFactureDAcompte> {
  if (!estUnIdentifiant(factureId)) return { ok: false, raison: "Cette facture est introuvable." };
  const refusDuMoyen = refusDuMoyenTouche(saisie.moyen);
  if (refusDuMoyen) return { ok: false, raison: refusDuMoyen };
  const date = jourIso(maintenant);
  // Comme « La faire » : un SIRET retapé a sa chance d'être confirmé, hors de la transaction.
  await reconfirmerLeSiret(ctx);
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const a = await acompteDeSaFactureDAcompte(tx, ctx.entrepriseId, factureId, { date, montant: saisie.montant });
    if (!a.ok) return a;
    const fiche = await clientDuPaiement(tx, { chantierId: a.facture.chantierId, factureId: null });
    const { client, emetteur, refus } = await jugerLaFactureDAcompte(tx, ctx, fiche, a.tva, { deja: null, travauxPartis: null, jour: date });
    if (refus || !client) return { ok: false as const, raison: refus ?? "Cette facture est introuvable." };
    const numero = await attribuerNumero(tx, ctx.entrepriseId, "facture", maintenant);
    const tva: TvaDeLAcompte = a.tva.devis !== null ? a.tva : { ...a.tva, devis: null, factureDAcompte: numero };
    const p = await insererSurLeBrouillon(
      tx,
      ctx,
      a.facture,
      { date, montant: a.montant, moyen: saisie.moyen, numero: null },
      a.montant,
      { acompteRang: null, origine: "saisi" },
      tva
    );
    return { ok: true as const, factureDAcompte: await faireSaFactureDans(tx, ctx, { ...p, tvaDeLAcompte: tva }, client, emetteur, numero, maintenant) };
  });
}

/**
 * Le client que la pièce nommera (`clientDeLaFactureDAcompte`), mon entreprise
 * du jour, et pourquoi elle ne se fait pas : les deux portes la jugent ainsi,
 * sur ce qu'elle imprimera.
 */
async function jugerLaFactureDAcompte(
  tx: DbOrTx,
  ctx: Ctx,
  fiche: Awaited<ReturnType<typeof clientDuPaiement>>,
  tva: Pick<TvaDeLAcompte, "client" | "parts"> | null,
  a: { deja: string | null; travauxPartis: string | null; jour: string }
) {
  const client = fiche === null ? null : clientDeLaFactureDAcompte(tva, fiche);
  const { emetteur, aVerifier } = await emetteurAVerifierDuJour(tx, ctx.entrepriseId);
  const refus = refusDeLaFactureDAcompte({
    emetteur: aVerifier,
    client: {
      nom: client?.nom ?? null,
      civilite: client?.civilite ?? null,
      adresse: client?.adresse ?? null,
      aLEtranger: client?.aLEtranger ?? null,
      siret: client?.siret ?? null,
    },
    tva,
    deja: a.deja,
    travauxPartis: a.travauxPartis,
    ceQueVousFacturez: emetteur.entrepriseCeQueVousFacturez,
    jour: a.jour,
  });
  return { client, emetteur, refus };
}

/** Son papier, puis sa ligne, sous le numéro déjà pris : les deux portes y passent. */
async function faireSaFactureDans(
  tx: DbOrTx,
  ctx: Ctx,
  p: typeof paiementsFacture.$inferSelect & { tvaDeLAcompte: TvaDeLAcompte },
  /** Le client que la pièce nomme (`clientDeLaFactureDAcompte`), celui sur lequel elle a été jugée. */
  client: NonNullable<Awaited<ReturnType<typeof clientDuPaiement>>>,
  /** Mon entreprise du jour, celle sur laquelle elle a été jugée (`emetteurAVerifierDuJour`). */
  emetteur: Awaited<ReturnType<typeof emetteurDuJour>>,
  numero: string,
  maintenant: Date
): Promise<FactureDAcompte> {
  const tva = p.tvaDeLAcompte;
  // Sans devis, la pièce nomme les travaux : le nom du chantier ce jour-là.
  const ceQuIlPaie = { devis: tva.devis, travaux: tva.devis === null ? client.nomDuChantier : null };
  const totaux = totauxDeLaFactureDAcompte(tva.parts);
  const date = jourIso(maintenant);
  // Une facture d'acompte est une facture : elle porte l'allure de la
  // facture (0253), pas celle du devis.
  const { allure, logo, places, autresLogos, imageDuFond } = await allureDesDocuments(tx, ctx.entrepriseId, "facture");
  const { pdf } = await composerFactureDAcomptePdf(
    {
      ...emetteur,
      regimeTva: emetteur.entrepriseRegimeTva,
      // Né une fois et jamais refait : le réglage du jour EST celui de la
      // pièce. Chez qui fait les deux, rien ne se choisit sur un acompte : la
      // catégorie d'office (`categorieDeLaFacture`).
      categorieOperations: categorieDeLaFacture(emetteur.entrepriseCeQueVousFacturez, null),
      tvaSurLesDebits: emetteur.entrepriseTvaSurLesDebits === true,
      numeroCommercial: numero,
      dateEmission: date,
      numeroDevis: tva.devis,
      clientNom: client.nom,
      clientCivilite: (client.civilite as CiviliteClient | null) ?? null,
      clientAdresse: client.adresse,
      clientTelephone: client.telephone,
      clientSiret: siretDuClient(client),
      adresseChantier: client.adresseChantier,
      devise: "EUR",
      tauxTva: tva.parts[0]?.taux ?? "0.00",
      totalHt: totaux.ht,
      totalTva: totaux.tva,
      totalTtc: totaux.ttc,
      lignes: lignesDeLaFactureDAcompte(ceQuIlPaie, tva),
      reglements: [{ date: p.datePaiement, montant: p.montant, moyen: p.moyen, numero: p.numero, solde: false, libelle: null, acompteRang: null, factureDAcompte: null }],
      noteDeLAcompte: noteDeLaFactureDAcompte({ moyen: p.moyen, date: p.datePaiement }),
    },
    { allure, logo, places, autresLogos, imageDuFond }
  );
  const objet = await enregistrerObjet(`chantiers/${client.chantierId}/factures-d-acompte`, Buffer.from(pdf), ".pdf");
  const [cree] = await tx
    .insert(facturesDAcompte)
    .values({
      entrepriseId: ctx.entrepriseId,
      paiementId: p.id,
      numero,
      dateEmission: date,
      devisNumero: ceQuIlPaie.devis,
      travaux: ceQuIlPaie.travaux,
      // Le même nom que son papier (`clientDeLaFactureDAcompte`) : la pièce et son registre disent le même client.
      clientNom: client.nom,
      // Le nom que le PDF imprime : la page du client le relit d'ici.
      entrepriseNom: emetteur.entrepriseNom,
      entrepriseFormeJuridique: emetteur.entrepriseFormeJuridique,
      parts: tva.parts,
      totalHt: totaux.ht,
      totalTva: totaux.tva,
      totalTtc: totaux.ttc,
      pdfStorageKey: objet.storageKey,
      pdfChecksum: objet.checksum,
      createdBy: ctx.utilisateurId,
    })
    .returning({ id: facturesDAcompte.id, numero: facturesDAcompte.numero });
  return cree!;
}

/** Son papier, tel qu'il est né : pour le patron (`/api/factures/acompte/[id]/pdf`). */
export async function pdfDeLaFactureDAcompte(ctx: Ctx, id: string): Promise<{ numero: string; pdf: Buffer } | null> {
  if (!estUnIdentifiant(id)) return null;
  const [f] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.select({ numero: facturesDAcompte.numero, cle: facturesDAcompte.pdfStorageKey }).from(facturesDAcompte).where(eq(facturesDAcompte.id, id))
  );
  if (!f) return null;
  return { numero: f.numero, pdf: await lireObjet(f.cle) };
}

/** Ce que « Envoyer à… » sait de la pièce et de son client : l'écran d'envoi. */
export async function factureDAcomptePourEnvoi(ctx: Ctx, id: string) {
  if (!estUnIdentifiant(id)) return null;
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [f] = await tx
      .select({
        id: facturesDAcompte.id,
        numero: facturesDAcompte.numero,
        dateEmission: facturesDAcompte.dateEmission,
        devis: facturesDAcompte.devisNumero,
        travaux: facturesDAcompte.travaux,
        clientNom: facturesDAcompte.clientNom,
        totalTtc: facturesDAcompte.totalTtc,
        paiementId: facturesDAcompte.paiementId,
      })
      .from(facturesDAcompte)
      .where(eq(facturesDAcompte.id, id))
      .limit(1);
    if (!f) return null;
    const [p] = await tx.select({ chantierId: paiementsFacture.chantierId, factureId: paiementsFacture.factureId }).from(paiementsFacture).where(eq(paiementsFacture.id, f.paiementId));
    const client = p ? await clientDuPaiement(tx, p) : null;
    const [chantier] = client
      ? await tx.select({ clientId: chantiers.clientId }).from(chantiers).where(eq(chantiers.id, client.chantierId))
      : [];
    const [envoi] = await tx
      .select({ jeton: envoisFacturesDAcompte.jeton })
      .from(envoisFacturesDAcompte)
      .where(and(eq(envoisFacturesDAcompte.factureDAcompteId, id), sql`${envoisFacturesDAcompte.expireAt} > now()`))
      .limit(1);
    return { ...f, chantierId: client?.chantierId ?? null, clientId: chantier?.clientId ?? null, jeton: envoi?.jeton ?? null };
  });
}

/**
 * Le lien de la pièce, préparé ou retrouvé (« Envoyer à… »). Un second appui ne
 * fabrique pas un second lien ; le canal choisi ensuite corrige le registre,
 * comme pour la facture (`preparerLienFactureAction`).
 */
export async function preparerLienFactureDAcompte(
  ctx: Ctx,
  id: string,
  canal: CanalClient,
  maintenant: Date = new Date()
): Promise<{ ok: true; jeton: string } | { ok: false; raison: string }> {
  if (!estUnIdentifiant(id)) return { ok: false, raison: "Cette facture d'acompte est introuvable." };
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [f] = await tx.select({ id: facturesDAcompte.id }).from(facturesDAcompte).where(eq(facturesDAcompte.id, id)).limit(1);
    if (!f) return { ok: false as const, raison: "Cette facture d'acompte est introuvable." };
    const [existant] = await tx
      .select()
      .from(envoisFacturesDAcompte)
      .where(and(eq(envoisFacturesDAcompte.factureDAcompteId, id), sql`${envoisFacturesDAcompte.expireAt} > ${maintenant}`))
      .limit(1);
    if (existant) {
      if (existant.canal !== canal) await tx.update(envoisFacturesDAcompte).set({ canal }).where(eq(envoisFacturesDAcompte.id, existant.id));
      return { ok: true as const, jeton: existant.jeton };
    }
    const [envoi] = await tx
      .insert(envoisFacturesDAcompte)
      .values({ entrepriseId: ctx.entrepriseId, factureDAcompteId: id, jeton: genererJeton(), canal, expireAt: new Date(maintenant.getTime() + VALIDITE_LIEN_JOURS * 86400_000) })
      .returning({ jeton: envoisFacturesDAcompte.jeton });
    return { ok: true as const, jeton: envoi!.jeton };
  });
}

/**
 * La pièce, lue par son client depuis son lien, sans compte.
 *
 * **Le contexte d'entreprise se déduit du jeton, et de lui seul** : la lecture
 * publique de `envois_factures_d_acompte` ne voit que la ligne du jeton posé
 * (`app.jeton_envoi`), puis la pièce se lit sous l'entreprise de cet envoi,
 * comme la facture (`factureParJeton`). Un lien expiré ne rend rien.
 */
async function lirePieceParJeton<T>(jeton: string, maintenant: Date, lire: (tx: DbOrTx, factureDAcompteId: string) => Promise<T | null>): Promise<T | null> {
  if (!jeton) return null;
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.jeton_envoi', ${jeton}, true)`);
    const [envoi] = await tx.select().from(envoisFacturesDAcompte).where(eq(envoisFacturesDAcompte.jeton, jeton)).limit(1);
    if (!envoi || envoi.expireAt.getTime() <= maintenant.getTime()) return null;
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${envoi.entrepriseId}, true)`);
    return lire(tx, envoi.factureDAcompteId);
  });
}

/** Ce que la page du client montre : de quoi reconnaître la pièce et l'ouvrir. */
export async function factureDAcompteParJeton(jeton: string, maintenant: Date = new Date()) {
  return lirePieceParJeton(jeton, maintenant, async (tx, id) => {
    const [f] = await tx
      .select({
        numero: facturesDAcompte.numero,
        totalTtc: facturesDAcompte.totalTtc,
        devis: facturesDAcompte.devisNumero,
        entreprise: facturesDAcompte.entrepriseId,
        entrepriseNom: facturesDAcompte.entrepriseNom,
        entrepriseFormeJuridique: facturesDAcompte.entrepriseFormeJuridique,
      })
      .from(facturesDAcompte)
      .where(eq(facturesDAcompte.id, id))
      .limit(1);
    if (!f) return null;
    // Le nom de son émission, celui de son PDF (0265). Émise avant, la pièce
    // n'en a gardé aucun, et sa ligne immuable ne se rattrape pas : elle dit
    // le nom du jour, comme elle l'a toujours dit.
    const emetteur = f.entrepriseNom !== null ? { entrepriseNom: f.entrepriseNom, entrepriseFormeJuridique: f.entrepriseFormeJuridique } : await emetteurDuJour(tx, f.entreprise);
    return { numero: f.numero, totalTtc: f.totalTtc, devis: f.devis, entrepriseNom: nomAvecForme(emetteur.entrepriseNom, emetteur.entrepriseFormeJuridique) };
  });
}

/** Son papier, ouvert par le client : le fichier né avec elle, jamais refait. */
export async function pdfFactureDAcompteParJeton(jeton: string, maintenant: Date = new Date()): Promise<{ octets: Buffer; nom: string } | null> {
  const cle = await lirePieceParJeton(jeton, maintenant, async (tx, id) => {
    const [f] = await tx.select({ cle: facturesDAcompte.pdfStorageKey, numero: facturesDAcompte.numero }).from(facturesDAcompte).where(eq(facturesDAcompte.id, id)).limit(1);
    return f ?? null;
  });
  if (!cle) return null;
  try {
    return { octets: await lireObjet(cle.cle), nom: `facture-d-acompte-${cle.numero}.pdf` };
  } catch (err) {
    // Fichier disparu du stockage : le journal le dit, le client lit « lien
    // plus valable », jamais un document reconstruit (`pdfFactureParJeton`).
    logger.error("PDF de facture d'acompte illisible par son lien", { erreur: err instanceof Error ? err.message : String(err) });
    return null;
  }
}

/**
 * Les factures d'acompte des chantiers d'un client, par l'acompte qu'elles
 * facturent : noté au chantier, ou coché sur une de ses factures. Lues par
 * l'effacement d'un client (`cequiDoitRester`) et par sa fiche (la colonne des
 * factures, et le dossier qu'on en télécharge).
 */
export async function facturesDAcompteDesChantiers(tx: DbOrTx, chantierIds: readonly string[], factureIds: readonly string[]) {
  if (chantierIds.length === 0 && factureIds.length === 0) return [];
  const desPaiements = or(
    chantierIds.length > 0 ? inArray(paiementsFacture.chantierId, [...chantierIds]) : undefined,
    factureIds.length > 0 ? inArray(paiementsFacture.factureId, [...factureIds]) : undefined
  );
  return tx
    .select({
      id: facturesDAcompte.id,
      numero: facturesDAcompte.numero,
      date: facturesDAcompte.dateEmission,
      totalTtc: facturesDAcompte.totalTtc,
    })
    .from(facturesDAcompte)
    .innerJoin(paiementsFacture, eq(paiementsFacture.id, facturesDAcompte.paiementId))
    .where(desPaiements);
}

/**
 * Toutes les factures d'acompte de l'entreprise, avec le jour de l'acompte
 * qu'elles acquittent : le dossier ne garde que les siennes
 * (`facturesDAcompteDuDossier`). Dans une transaction dont l'entreprise est
 * DÉJÀ posée : le dossier du patron, et celui que sa comptable regarde.
 */
export async function lireLesFacturesDAcompte(tx: DbOrTx): Promise<FactureDAcompteDuDossier[]> {
  const lues = await tx
    .select({ f: facturesDAcompte, payeLe: paiementsFacture.datePaiement, tva: paiementsFacture.tvaDeLAcompte })
    .from(facturesDAcompte)
    .innerJoin(paiementsFacture, and(eq(paiementsFacture.id, facturesDAcompte.paiementId), eq(paiementsFacture.entrepriseId, facturesDAcompte.entrepriseId)));
  return lues.map(({ f, payeLe, tva }) => ({
    numero: f.numero,
    date: f.dateEmission,
    creeeLe: f.createdAt,
    client: f.clientNom ?? "",
    devis: f.devisNumero,
    travaux: f.travaux,
    paiementId: f.paiementId,
    payeLe,
    parTaux: f.parts.map((x) => ({ taux: x.taux, ht: enCentimes(x.ht), tva: enCentimes(x.tva) })),
    ht: enCentimes(f.totalHt),
    tva: enCentimes(f.totalTva),
    ttc: enCentimes(f.totalTtc),
    dAbordLePlusHaut: tva !== null && methodeDeLAcompte(tva) === "taux_haut",
  }));
}
