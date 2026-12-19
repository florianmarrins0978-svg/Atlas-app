import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, ne, notExists, or } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import {
  acomptesDevis,
  chantiers,
  devis,
  factures,
  liaisonsBancaires,
  mouvementsBancaires,
  paiementsFacture,
  virementsRecus,
} from "../db/schema";
import type { Ctx } from "./context";
import { acomptesQueLaBanqueAttend, type ReglementPourLaBanque } from "../../lib/acomptes-facture";
import { jourIso } from "../../lib/jour";
import { surUneFacture } from "../../lib/acomptes-du-chantier";
import { refusDuVirementConfirme } from "../../lib/virement-en-mots";
import type { AcompteARapprocher } from "../../lib/rapprochement-bancaire";
import { lireLesDevisQuiFontFoi } from "./devis";
import {
  cocherAcompteDans,
  factureEnBrouillon,
  lireReglements,
  noterPaiementDans,
  retirerPaiementDans,
  virementRedevientQuestion,
} from "./paiements-facture";

/**
 * MA BANQUE — la liaison et les virements reçus (migration 0140).
 *
 * Ses choix du 23 octobre 2026 : un virement devient une carte sur l'accueil
 * ET une question dans Ma TVA, et **une réponse donnée à un endroit vaut pour
 * l'autre** (`appli/banque-numero-et-termines.html`). C'est pourquoi la réponse
 * vit ici, en base, et non dans l'écran.
 *
 * Tout passe par `withEntreprise` : une liaison ou un virement d'une autre
 * entreprise est invisible, la RLS l'a déjà décidé.
 */

export type LiaisonEnregistree = {
  session: string;
  comptes: string[];
  banque: string;
  accordJusquAu: Date;
  luLe: Date | null;
  historiqueJours: number | null;
  historiqueRefus: string | null;
  /** Le refus de la dernière tentative, NULL quand elle a réussi (0157). */
  lectureRefusee: string | null;
};

export async function liaisonDeLEntreprise(ctx: Ctx): Promise<LiaisonEnregistree | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [l] = await tx.select().from(liaisonsBancaires).limit(1);
    if (!l) return null;
    return {
      session: l.sessionId,
      comptes: l.comptes,
      banque: l.banque ?? "",
      accordJusquAu: l.accordJusquAu,
      luLe: l.luLe,
      historiqueJours: l.historiqueJours,
      historiqueRefus: l.historiqueRefus,
      lectureRefusee: l.lectureRefusee,
    };
  });
}

/** Relier à nouveau remplace : une banque par entreprise, et la lecture repart de zéro. */
export async function enregistrerLiaison(
  ctx: Ctx,
  l: { session: string; comptes: string[]; banque: string; accordJusquAu: Date }
): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const valeurs = {
      sessionId: l.session,
      comptes: l.comptes,
      banque: l.banque || null,
      accordJusquAu: l.accordJusquAu,
      luLe: null,
      historiqueJours: null,
      historiqueRefus: null,
    };
    await tx
      .insert(liaisonsBancaires)
      .values({ ...valeurs, entrepriseId: ctx.entrepriseId, createdBy: ctx.utilisateurId })
      .onConflictDoUpdate({ target: liaisonsBancaires.entrepriseId, set: valeurs });
  });
}

/**
 * Délier. Les virements déjà lus restent, avec leurs réponses : un « oui »
 * donné a noté un paiement, et ce paiement ne disparaît pas avec la banque.
 */
export async function supprimerLiaison(ctx: Ctx): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx.delete(liaisonsBancaires);
  });
}

export async function marquerBanqueLue(ctx: Ctx, quand: Date): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx.update(liaisonsBancaires).set({ luLe: quand });
  });
}

/**
 * Une lecture réussie : la profondeur atteinte, le refus qui l'a limitée s'il y
 * en a eu un, et **le refus de la tentative d'avant, effacé** dans la même
 * écriture. Sans cela, Ma banque dirait « Pas lue » après une lecture réussie.
 */
export async function noterProfondeurLue(ctx: Ctx, jours: number, refus: string | null): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx.update(liaisonsBancaires).set({ historiqueJours: jours, historiqueRefus: refus, lectureRefusee: null });
  });
}

/**
 * Une lecture refusée : sa phrase, gardée jusqu'à la prochaine réussite.
 * `luLe` ne suffit pas à le dire, il est posé avant l'appel (migration 0157).
 */
export async function noterLectureRefusee(ctx: Ctx, raison: string): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx.update(liaisonsBancaires).set({ lectureRefusee: raison });
  });
}

export type VirementEnBase = {
  cle: string;
  date: string;
  montant: string;
  payeur: string | null;
  libelle: string;
};

/** Range les virements lus. Une clé déjà connue ne double rien. Rend combien sont nouveaux. */
export async function ajouterVirements(ctx: Ctx, virements: VirementEnBase[]): Promise<number> {
  if (virements.length === 0) return 0;
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const nouveaux = await tx
      .insert(virementsRecus)
      .values(
        virements.map((v) => ({
          entrepriseId: ctx.entrepriseId,
          cle: v.cle,
          jour: v.date,
          montant: v.montant,
          payeur: v.payeur,
          libelle: v.libelle,
        }))
      )
      .onConflictDoNothing({ target: [virementsRecus.entrepriseId, virementsRecus.cle] })
      .returning({ id: virementsRecus.id });
    return nouveaux.length;
  });
}

export type VirementLuEnBase = {
  id: string;
  date: string;
  montant: string;
  payeur: string | null;
  libelle: string;
  etat: "nouveau" | "confirme" | "ecarte";
  factureId: string | null;
};

/** Les virements reçus depuis `depuis`, du plus récent au plus ancien. */
export async function virementsDepuis(ctx: Ctx, depuis: string): Promise<VirementLuEnBase[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select()
      .from(virementsRecus)
      .where(gte(virementsRecus.jour, depuis))
      .orderBy(desc(virementsRecus.jour), desc(virementsRecus.createdAt));
    return lignes.map((v) => ({
      id: v.id,
      date: v.jour,
      montant: v.montant,
      payeur: v.payeur,
      libelle: v.libelle,
      etat: v.etat,
      factureId: v.factureId,
    }));
  });
}

/** `rattache` : le « oui » a relié la ligne à un règlement déjà noté, il n'en a pas noté de nouveau. */
export type ResultatReponse = { ok: true; paiementId?: string; rattache?: boolean } | { ok: false; raison: string };

/**
 * « Oui » : ce virement paie cette facture.
 *
 * **Le règlement et la réponse s'écrivent dans la MÊME transaction**, ou pas
 * du tout. Le virement est verrouillé d'abord : deux appuis — l'accueil et Ma
 * TVA ouverts sur deux téléphones — ne noteront jamais deux paiements.
 *
 * Le montant à noter est décidé par l'appelant (`montantANoter`), qui a
 * revalidé la proposition contre les factures du moment : ici, on écrit.
 */
export async function confirmerVirement(
  ctx: Ctx,
  virementId: string,
  factureId: string,
  montant: string
): Promise<ResultatReponse> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [v] = await tx.select().from(virementsRecus).where(eq(virementsRecus.id, virementId)).for("update");
    if (!v) return { ok: false as const, raison: "Ce virement est introuvable." };
    if (v.etat !== "nouveau") return { ok: false as const, raison: "Vous avez déjà répondu pour ce virement." };
    return confirmerDans(tx, ctx, v, factureId, montant);
  });
}

/**
 * Les règlements notés qu'aucune ligne de la banque n'apporte encore : ce
 * qu'une remise peut venir payer (`remisesDesReglements`). Les espèces n'en
 * sont jamais : elles se déposent par la caisse (« Espèces déposées »), une
 * liasse pour plusieurs règlements.
 */
const sansRemise = (tx: DbOrTx) =>
  and(
    // Un acompte noté sur son chantier, avant sa facture (migration 0238),
    // n'est pas encore proposé : le « oui » d'une ligne s'écrit sur une
    // facture (`virements_recus_oui_a_une_facture`).
    isNotNull(paiementsFacture.factureId),
    or(isNull(paiementsFacture.moyen), ne(paiementsFacture.moyen, "especes")),
    notExists(
      tx
        .select({ id: virementsRecus.id })
        .from(virementsRecus)
        .where(and(eq(virementsRecus.paiementId, paiementsFacture.id), eq(virementsRecus.etat, "confirme")))
    )
  );

export async function reglementsARemettre(ctx: Ctx): Promise<{ id: string; factureId: string; date: string; montant: string }[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ id: paiementsFacture.id, factureId: paiementsFacture.factureId, date: paiementsFacture.datePaiement, montant: paiementsFacture.montant })
      .from(paiementsFacture)
      .where(sansRemise(tx))
      .then((reglements) => reglements.filter(surUneFacture))
  );
}

/** Le « oui » qui relie la ligne au règlement déjà noté, dans une transaction DÉJÀ ouverte où le virement est verrouillé. */
async function relierAuReglement(tx: DbOrTx, v: typeof virementsRecus.$inferSelect, r: { id: string; factureId: string }): Promise<ResultatReponse> {
  await tx
    .update(virementsRecus)
    .set({ etat: "confirme", factureId: r.factureId, paiementId: r.id, rattache: true, reponduAt: new Date() })
    .where(eq(virementsRecus.id, v.id));
  return { ok: true as const, paiementId: r.id, rattache: true };
}

/**
 * Le règlement et la réponse, dans une transaction DÉJÀ ouverte où le virement est verrouillé.
 *
 * **Un règlement déjà noté de ce montant, sur cette facture, et que rien
 * n'apporte encore, EST celui que la ligne apporte** (sa planche du
 * 15 décembre 2026) : un acompte noté à la main, puis vu par la banque. En
 * noter un second ferait payer deux fois la même somme, et la TVA avec.
 */
async function confirmerDans(
  tx: DbOrTx,
  ctx: Ctx,
  v: typeof virementsRecus.$inferSelect,
  factureId: string,
  montant: string
): Promise<ResultatReponse> {
  const [deja] = await tx
    .select({ id: paiementsFacture.id, factureId: paiementsFacture.factureId })
    .from(paiementsFacture)
    .where(and(eq(paiementsFacture.factureId, factureId), eq(paiementsFacture.montant, v.montant), lte(paiementsFacture.datePaiement, v.jour), sansRemise(tx)))
    .orderBy(asc(paiementsFacture.datePaiement), asc(paiementsFacture.createdAt))
    .limit(1);
  if (deja) return relierAuReglement(tx, v, { id: deja.id, factureId });

  const note = await noterPaiementDans(tx, ctx, factureId, {
    date: v.jour,
    montant,
    moyen: "virement",
    note: noteDuVirement(v),
  });
  if (!note.ok) return note;

  await tx
    .update(virementsRecus)
    .set({ etat: "confirme", factureId, paiementId: note.paiementId ?? null, reponduAt: new Date() })
    .where(eq(virementsRecus.id, v.id));
  return { ok: true as const, paiementId: note.paiementId };
}

/**
 * « C'est cette facture » : un virement reçu se règle depuis SA LIGNE du
 * dossier, sans passer par l'accueil (sa remarque du 25 octobre 2026). L'accueil
 * ne questionne que les virements qu'une facture d'Atlas explique au montant
 * près ; un acompte, ou un virement arrivé hors de la fenêtre des questions,
 * n'y apparaissait jamais, et le dossier ne s'arrêtait plus.
 *
 * **Une seule écriture pour les deux écrans** : le virement de l'accueil est
 * retrouvé par la clé de la ligne, ou créé s'il n'existe pas encore. Confirmé
 * ici, la question de l'accueil disparaît ; défait là-bas, la ligne revient.
 * Un « non » donné sur l'accueil ne ferme pas la porte : il choisit ici sa
 * facture quand même.
 */
export async function confirmerLaLigneRecue(
  ctx: Ctx,
  mouvementId: string,
  factureId: string,
  montant: string
): Promise<ResultatReponse> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const v = await virementDeLaLigne(tx, ctx, mouvementId);
    if (!v.ok) return v;
    return confirmerDans(tx, ctx, v.virement, factureId, montant);
  });
}

/**
 * Le virement de l'accueil qui porte la ligne reçue, retrouvé par sa clé ou
 * créé, et verrouillé : la ligne et l'accueil ne répondent qu'une fois.
 */
async function virementDeLaLigne(
  tx: DbOrTx,
  ctx: Ctx,
  mouvementId: string
): Promise<{ ok: true; virement: typeof virementsRecus.$inferSelect } | { ok: false; raison: string }> {
  const [m] = await tx.select().from(mouvementsBancaires).where(eq(mouvementsBancaires.id, mouvementId)).for("update");
  if (!m || m.sens !== "entree") return { ok: false as const, raison: "Cette ligne n'existe plus." };
  if (m.justification !== null) return { ok: false as const, raison: "Cette ligne est déjà justifiée." };

  await tx
    .insert(virementsRecus)
    .values({ entrepriseId: ctx.entrepriseId, cle: m.cle, jour: m.jour, montant: m.montant, payeur: m.contrepartie, libelle: m.libelle })
    .onConflictDoNothing({ target: [virementsRecus.entrepriseId, virementsRecus.cle] });
  const [v] = await tx.select().from(virementsRecus).where(eq(virementsRecus.cle, m.cle)).for("update");
  if (!v) return { ok: false as const, raison: "Ce virement est introuvable." };
  if (v.etat === "confirme") return { ok: false as const, raison: refusDuVirementConfirme(v) };
  return { ok: true as const, virement: v };
}

/**
 * Le Check up relie une remise au règlement déjà noté qu'elle apporte
 * (`remisesDesReglements`). Revérifié ici, sous verrou : le règlement peut
 * avoir été relié ou retiré entre la lecture et l'écriture.
 */
export async function relierLaRemise(ctx: Ctx, mouvementId: string, paiementId: string): Promise<ResultatReponse> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const v = await virementDeLaLigne(tx, ctx, mouvementId);
    if (!v.ok) return v;
    const [r] = await tx
      .select({ id: paiementsFacture.id, factureId: paiementsFacture.factureId })
      .from(paiementsFacture)
      .where(and(eq(paiementsFacture.id, paiementId), eq(paiementsFacture.montant, v.virement.montant), sansRemise(tx)))
      .for("update");
    if (!r || !surUneFacture(r)) return { ok: false as const, raison: "Ce règlement est déjà apporté par une autre ligne." };
    return relierAuReglement(tx, v.virement, r);
  });
}

/** « Non » : ce virement ne paie aucune facture d'Atlas. Rien n'entre au relevé. */
export async function ecarterVirement(ctx: Ctx, virementId: string): Promise<ResultatReponse> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const fait = await tx
      .update(virementsRecus)
      .set({ etat: "ecarte", reponduAt: new Date() })
      .where(and(eq(virementsRecus.id, virementId), eq(virementsRecus.etat, "nouveau")))
      .returning({ id: virementsRecus.id });
    if (fait.length === 0) return { ok: false as const, raison: "Vous avez déjà répondu pour ce virement." };
    return { ok: true as const };
  });
}

/**
 * « Annuler » : la réponse se défait, et le virement redevient une question.
 *
 * Un « oui » défait retire le règlement qu'il avait noté (`retirerPaiementDans`) :
 * une erreur de doigt ne laisse pas une TVA déclarée pour un argent qui
 * n'était pas celui-là. Sur une facture partie, le retrait garde sa trace (la
 * ligne barrée de Ma TVA) ; sur un brouillon, rien n'a été déclaré, il part
 * sans trace (17 décembre 2026).
 *
 * Un « oui » qui avait RELIÉ un règlement déjà noté (`rattache`) le garde : le
 * patron l'a noté lui-même, seule la ligne s'en détache.
 */
export async function defaireReponse(ctx: Ctx, virementId: string): Promise<ResultatReponse> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [v] = await tx.select().from(virementsRecus).where(eq(virementsRecus.id, virementId)).for("update");
    if (!v) return { ok: false as const, raison: "Ce virement est introuvable." };
    if (v.etat === "nouveau") return { ok: true as const };
    if (v.paiementId && !v.rattache) await retirerPaiementDans(tx, ctx, v.paiementId);
    await virementRedevientQuestion(tx, eq(virementsRecus.id, virementId));
    return { ok: true as const };
  });
}

// ─── L'acompte d'un devis parti, apporté par la banque (migration 0237) ──────

/**
 * Les acomptes que la banque peut apporter : ceux des devis partis dont la
 * facture n'est pas encore émise (`acomptesQueLaBanqueAttend`). Émise, la
 * facture attend son argent elle-même (`facturesEnAttente`).
 *
 * **Sept lectures, quel que soit le nombre de chantiers** : l'accueil la fait
 * à chaque ouverture. Seule la facture en brouillon se relit une à une, pour
 * son total et ses règlements (`factureEnBrouillon`, la même règle que le rond).
 */
export async function acomptesAttendus(ctx: Ctx): Promise<AcompteARapprocher[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const vivants = new Set(
      (await tx.select({ id: chantiers.id }).from(chantiers).where(isNull(chantiers.deletedAt))).map((c) => c.id)
    );
    const foi = (await lireLesDevisQuiFontFoi(tx)).filter((d) => vivants.has(d.chantierId));
    if (foi.length === 0) return [];
    const chantierIds = foi.map((d) => d.chantierId);
    const sesFactures = await tx
      .select({ id: factures.id, chantierId: factures.chantierId, devisId: factures.devisId, statut: factures.statut })
      .from(factures)
      .where(inArray(factures.chantierId, chantierIds));

    // Chaque chantier : le devis que sa facture en brouillon a repris, ou celui qui fait foi.
    const parChantier = new Map<string, { devisId: string; factureId: string | null }>();
    for (const d of foi) parChantier.set(d.chantierId, { devisId: d.id, factureId: null });
    for (const f of sesFactures) {
      if (f.statut === "emise" || !f.devisId) parChantier.delete(f.chantierId);
      else if (parChantier.has(f.chantierId)) parChantier.set(f.chantierId, { devisId: f.devisId, factureId: f.id });
    }
    if (parChantier.size === 0) return [];

    const devisIds = [...parChantier.values()].map((c) => c.devisId);
    // L'une après l'autre : une transaction n'a qu'une connexion, et `pg`
    // refusera bientôt deux requêtes lancées ensemble dessus.
    const lesDevis = await tx
      .select({ id: devis.id, numero: devis.numeroCommercial, clientNom: devis.clientNom, totalTtc: devis.totalTtc, envoyeLe: devis.envoyeLe })
      .from(devis)
      .where(inArray(devis.id, devisIds));
    const lesAcomptes = await tx
      .select({ id: acomptesDevis.id, devisId: acomptesDevis.devisId, rang: acomptesDevis.rang, tauxCumule: acomptesDevis.tauxCumule })
      .from(acomptesDevis)
      .where(inArray(acomptesDevis.devisId, devisIds))
      .orderBy(asc(acomptesDevis.rang));
    // Reçus par la banque avant que la facture existe : ils attendent d'y être cochés (`porterLesAcomptesRecus`).
    const recusAvant = await tx
      .select({ id: virementsRecus.id, montant: virementsRecus.montant, chantierId: devis.chantierId, rang: acomptesDevis.rang })
      .from(virementsRecus)
      .innerJoin(acomptesDevis, eq(acomptesDevis.id, virementsRecus.acompteDevisId))
      .innerJoin(devis, eq(devis.id, acomptesDevis.devisId))
      .where(and(eq(virementsRecus.etat, "confirme"), isNull(virementsRecus.paiementId), inArray(devis.chantierId, chantierIds)));
    // Les règlements des brouillons qu'aucune ligne n'apporte encore : la règle de la remise.
    const brouillons = [...parChantier.values()].flatMap((c) => (c.factureId ? [c.factureId] : []));
    const sansLigne = new Set(
      (
        await tx
          .select({ id: paiementsFacture.id })
          .from(paiementsFacture)
          .where(and(inArray(paiementsFacture.factureId, brouillons), sansRemise(tx)))
      ).map((p) => p.id)
    );

    const attendus: AcompteARapprocher[] = [];
    for (const [chantierId, { devisId, factureId }] of parChantier) {
      const d = lesDevis.find((x) => x.id === devisId);
      // Un devis parti sans date d'envoi n'a pas de jour avant lequel aucun virement ne peut le payer.
      if (!d?.envoyeLe) continue;
      const acomptes = lesAcomptes.filter((a) => a.devisId === devisId);
      if (acomptes.length === 0) continue;
      const promesse = { acomptes: acomptes.map((a) => ({ rang: a.rang, tauxCumule: a.tauxCumule })), totalTtc: d.totalTtc };

      let totalTtc: string = d.totalTtc;
      const reglements: ReglementPourLaBanque[] = [];
      if (factureId) {
        const garde = await factureEnBrouillon(tx, factureId);
        if (!garde.ok) continue;
        totalTtc = garde.facture.totalTtc;
        for (const g of await lireReglements(tx, factureId)) reglements.push({ ...g, attendSaLigne: sansLigne.has(g.id) });
      }
      for (const v of recusAvant) {
        if (v.chantierId === chantierId) reglements.push({ id: v.id, montant: v.montant, acompteRang: v.rang, attendSaLigne: false });
      }

      for (const attendu of acomptesQueLaBanqueAttend(promesse, totalTtc, reglements)) {
        const acompte = acomptes.find((a) => a.rang === attendu.rang);
        if (!acompte) continue;
        attendus.push({
          id: acompte.id,
          devisId,
          numero: d.numero,
          clientNom: d.clientNom,
          reste: attendu.attendu,
          dateEmission: jourIso(d.envoyeLe),
          nom: attendu.nom,
          rang: attendu.rang,
          dejaNote: attendu.dejaNote,
        });
      }
    }
    return attendus;
  });
}

/** `coche` : l'acompte est coché sur sa facture ; sinon il le sera à sa naissance. */
export type ResultatAcompte = { ok: true; coche: boolean; rattache: boolean } | { ok: false; raison: string };

/**
 * « Oui » : ce virement est cet acompte du devis.
 *
 * Trois cas, une transaction. Coché à la main, la ligne s'y relie et rien de
 * plus n'est reçu. La facture en brouillon existe : l'acompte s'y coche par la
 * même porte que le rond (`cocherAcompteDans`). Elle n'existe pas encore : le
 * virement porte l'acompte, et la facture le cochera en naissant
 * (`porterLesAcomptesRecus`).
 *
 * **Le chantier est verrouillé d'abord.** La facture qui naît
 * (`terminerChantier`) prend aussi sa ligne, par sa clé étrangère, et les deux
 * verrous ne passent pas ensemble : le « oui » et la facture passent l'un
 * après l'autre, et le second voit le premier. Sa facture se lit donc ici,
 * jamais sur ce que l'écran avait calculé. **L'acompte est verrouillé** : deux
 * virements acceptés sur deux téléphones ne le recevront pas deux fois.
 */
export async function confirmerAcompte(
  ctx: Ctx,
  virementId: string,
  acompte: Pick<AcompteARapprocher, "id" | "rang" | "dejaNote">
): Promise<ResultatAcompte> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [sien] = await tx
      .select({ chantierId: devis.chantierId })
      .from(acomptesDevis)
      .innerJoin(devis, eq(devis.id, acomptesDevis.devisId))
      .where(eq(acomptesDevis.id, acompte.id));
    if (!sien) return { ok: false as const, raison: "Cet acompte n'existe plus." };
    await tx.select({ id: chantiers.id }).from(chantiers).where(eq(chantiers.id, sien.chantierId)).for("update");
    const [v] = await tx.select().from(virementsRecus).where(eq(virementsRecus.id, virementId)).for("update");
    if (!v) return { ok: false as const, raison: "Ce virement est introuvable." };
    if (v.etat !== "nouveau") return { ok: false as const, raison: "Vous avez déjà répondu pour ce virement." };
    const [a] = await tx.select({ id: acomptesDevis.id }).from(acomptesDevis).where(eq(acomptesDevis.id, acompte.id)).for("update");
    if (!a) return { ok: false as const, raison: "Cet acompte n'existe plus." };
    const [deja] = await tx
      .select({ id: virementsRecus.id })
      .from(virementsRecus)
      .where(and(eq(virementsRecus.acompteDevisId, acompte.id), eq(virementsRecus.etat, "confirme")))
      .limit(1);
    if (deja) return { ok: false as const, raison: "Cet acompte est déjà reçu par un autre virement." };

    if (acompte.dejaNote) {
      const [r] = await tx
        .select({ id: paiementsFacture.id, factureId: paiementsFacture.factureId, montant: paiementsFacture.montant })
        .from(paiementsFacture)
        .where(and(eq(paiementsFacture.id, acompte.dejaNote), sansRemise(tx)))
        .for("update");
      if (!r || !surUneFacture(r)) return { ok: false as const, raison: "Cet acompte est déjà apporté par une autre ligne." };
      // Relié, le règlement coché garde son montant : la ligne doit apporter
      // exactement celui-là, sinon le relevé justifierait une somme par une autre.
      if (r.montant !== v.montant) return { ok: false as const, raison: "Cet acompte est coché pour un autre montant. Corrigez-le sur la facture." };
      const relie = await relierAuReglement(tx, v, r);
      return relie.ok ? { ok: true as const, coche: true, rattache: true } : relie;
    }

    const [facture] = await tx.select({ id: factures.id }).from(factures).where(eq(factures.chantierId, sien.chantierId)).limit(1);
    if (facture) {
      const coche = await cocherAcompteDans(tx, ctx, facture.id, acompte.rang, {
        date: v.jour,
        moyen: "virement",
        origine: "banque",
        montant: v.montant,
        note: noteDuVirement(v),
      });
      if (!coche.ok) return coche;
      await tx
        .update(virementsRecus)
        .set({ etat: "confirme", factureId: facture.id, paiementId: coche.id, acompteDevisId: acompte.id, reponduAt: new Date() })
        .where(eq(virementsRecus.id, v.id));
      return { ok: true as const, coche: true, rattache: false };
    }

    await tx
      .update(virementsRecus)
      .set({ etat: "confirme", acompteDevisId: acompte.id, reponduAt: new Date() })
      .where(eq(virementsRecus.id, v.id));
    return { ok: true as const, coche: false, rattache: false };
  });
}

/**
 * La facture naît : les acomptes que la banque a apportés avant elle s'y
 * cochent, dans la transaction qui la pose.
 *
 * **Un acompte qu'elle ne peut pas recevoir rend son virement à la question**
 * (son rang absent du devis repris, ou plus de place dans ce qui reste à
 * payer) : un « oui » ne reste jamais confirmé sur rien.
 */
export async function porterLesAcomptesRecus(tx: DbOrTx, ctx: Ctx, factureId: string, chantierId: string): Promise<void> {
  const recus = await tx
    .select({ virement: virementsRecus, rang: acomptesDevis.rang })
    .from(virementsRecus)
    .innerJoin(acomptesDevis, eq(acomptesDevis.id, virementsRecus.acompteDevisId))
    .innerJoin(devis, eq(devis.id, acomptesDevis.devisId))
    .where(and(eq(virementsRecus.etat, "confirme"), isNull(virementsRecus.paiementId), isNotNull(virementsRecus.acompteDevisId), eq(devis.chantierId, chantierId)))
    .orderBy(asc(acomptesDevis.rang), asc(virementsRecus.jour))
    .for("update", { of: virementsRecus });
  for (const { virement: v, rang } of recus) {
    const coche = await cocherAcompteDans(tx, ctx, factureId, rang, {
      date: v.jour,
      moyen: "virement",
      origine: "banque",
      montant: v.montant,
      note: noteDuVirement(v),
    });
    if (!coche.ok) {
      await virementRedevientQuestion(tx, eq(virementsRecus.id, v.id));
      continue;
    }
    await tx.update(virementsRecus).set({ factureId, paiementId: coche.id }).where(eq(virementsRecus.id, v.id));
  }
}

/** Ce que le règlement noté par la banque garde de sa ligne. */
function noteDuVirement(v: Pick<typeof virementsRecus.$inferSelect, "libelle">): string {
  return v.libelle ? `Virement reçu : ${v.libelle}`.slice(0, 200) : "Virement reçu";
}

// ─── Pour mon comptable — chaque ligne du relevé (migration 0142) ────────────

export type MouvementEnBase = {
  cle: string;
  date: string;
  montant: string;
  sens: "entree" | "sortie";
  contrepartie: string | null;
  libelle: string;
};

/**
 * Range les lignes du relevé lues. Une clé déjà connue ne double rien.
 * Rend combien sont nouvelles.
 *
 * **Rangées à CHAQUE lecture**, et pas le jour où le dossier s'arrête : les
 * banques ne rendent d'ordinaire que quatre-vingt-dix jours d'historique.
 */
export async function ajouterMouvements(ctx: Ctx, mouvements: readonly MouvementEnBase[]): Promise<number> {
  if (mouvements.length === 0) return 0;
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const nouveaux = await tx
      .insert(mouvementsBancaires)
      .values(
        mouvements.map((m) => ({
          entrepriseId: ctx.entrepriseId,
          cle: m.cle,
          jour: m.date,
          montant: m.montant,
          sens: m.sens,
          contrepartie: m.contrepartie,
          libelle: m.libelle,
        }))
      )
      .onConflictDoNothing({ target: [mouvementsBancaires.entrepriseId, mouvementsBancaires.cle] })
      .returning({ id: mouvementsBancaires.id });
    return nouveaux.length;
  });
}

export type MouvementLuEnBase = MouvementEnBase & { id: string };

/** Les lignes du relevé entre deux jours compris, dans l'ordre du relevé. */
export async function mouvementsEntre(ctx: Ctx, du: string, au: string): Promise<MouvementLuEnBase[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select()
      .from(mouvementsBancaires)
      .where(and(gte(mouvementsBancaires.jour, du), lte(mouvementsBancaires.jour, au)))
      .orderBy(asc(mouvementsBancaires.jour), asc(mouvementsBancaires.createdAt));
    return lignes.map((m) => ({
      id: m.id,
      cle: m.cle,
      date: m.jour,
      montant: m.montant,
      sens: m.sens,
      contrepartie: m.contrepartie,
      libelle: m.libelle,
    }));
  });
}
