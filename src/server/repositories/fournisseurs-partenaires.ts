import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { demandesEnvoyees, devisRecus, margesAchat, prixAchat, societesAchat, type LigneDemandeEnvoyee } from "../db/schema";
import type { Ctx } from "./context";
import { prixAvantApresRetrait, prixBarre, prixQuiRevient, type MaillonDePrix, type PrixAchatCandidat, type RubriqueAchat } from "@/lib/prix-achat";
import { jourNumerique } from "@/lib/jour";
import { achatDeLaFacture, GENRE_QUI_SE_RETIRE } from "@/lib/achat-tva";
import { entrerLaFactureAuxAchats } from "./achats-tva";
import { completerLaFactureRecue } from "./pour-mon-comptable";

/**
 * Ses fournisseurs et ses partenaires (migration 0132). Les règles — la marge
 * qui vaut, l'ordre des prix, la recherche — vivent dans `src/lib/prix-achat.ts` ;
 * ici, on lit et on écrit, toujours sous `withEntreprise`.
 */

export type SocieteEnBase = typeof societesAchat.$inferSelect;
export type PrixAchatEnBase = typeof prixAchat.$inferSelect;
export type DevisRecuEnBase = typeof devisRecus.$inferSelect;
export type DemandeEnBase = typeof demandesEnvoyees.$inferSelect;

export type SocieteComplete = SocieteEnBase & {
  prix: PrixAchatEnBase[];
  devis: DevisRecuEnBase[];
  demandes: DemandeEnBase[];
};

/** Les sociétés d'une rubrique, avec ce que chacune porte. */
export async function listerSocietes(ctx: Ctx, rubrique: RubriqueAchat): Promise<SocieteComplete[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const societes = await tx
      .select()
      .from(societesAchat)
      .where(and(eq(societesAchat.rubrique, rubrique), isNull(societesAchat.deletedAt)))
      .orderBy(asc(societesAchat.createdAt));
    if (societes.length === 0) return [];
    const ids = societes.map((s) => s.id);
    const prix = await tx.select().from(prixAchat).where(and(inArray(prixAchat.societeId, ids), isNull(prixAchat.deletedAt))).orderBy(desc(prixAchat.createdAt));
    const devis = await tx.select().from(devisRecus).where(and(inArray(devisRecus.societeId, ids), isNull(devisRecus.deletedAt))).orderBy(desc(devisRecus.createdAt));
    const demandes = await tx.select().from(demandesEnvoyees).where(inArray(demandesEnvoyees.societeId, ids)).orderBy(desc(demandesEnvoyees.envoyeeLe));
    return societes.map((s) => ({
      ...s,
      prix: prix.filter((p) => p.societeId === s.id),
      devis: devis.filter((d) => d.societeId === s.id),
      demandes: demandes.filter((d) => d.societeId === s.id),
    }));
  });
}

export async function getSociete(ctx: Ctx, id: string): Promise<SocieteEnBase | undefined> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [s] = await tx
      .select()
      .from(societesAchat)
      .where(and(eq(societesAchat.id, id), isNull(societesAchat.deletedAt)));
    return s;
  });
}

export async function creerSociete(
  ctx: Ctx,
  rubrique: RubriqueAchat,
  nom: string,
  /** Lus sur son devis, ou tapés (sa planche du 19 novembre 2026). */
  contact?: { email?: string | null; telephone?: string | null }
): Promise<SocieteEnBase> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [s] = await tx
      .insert(societesAchat)
      .values({
        entrepriseId: ctx.entrepriseId,
        rubrique,
        nom,
        email: contact?.email ?? null,
        telephone: contact?.telephone ?? null,
        createdBy: ctx.utilisateurId,
      })
      .returning();
    return s;
  });
}

/** `undefined` si la société n'existe pas, ou plus, pour cette entreprise. */
export async function reglerMargeSociete(ctx: Ctx, id: string, marge: string | null): Promise<SocieteEnBase | undefined> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [s] = await tx
      .update(societesAchat)
      .set({ marge, updatedAt: new Date() })
      .where(and(eq(societesAchat.id, id), isNull(societesAchat.deletedAt)))
      .returning();
    return s;
  });
}

/** L'adresse mail, ou le début et la fin de son message : `undefined` si la société n'existe plus. */
export async function reglerContactSociete(
  ctx: Ctx,
  id: string,
  champs: { email?: string | null; telephone?: string | null; debutMail?: string | null; finMail?: string | null }
): Promise<SocieteEnBase | undefined> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [s] = await tx
      .update(societesAchat)
      .set({ ...champs, updatedAt: new Date() })
      .where(and(eq(societesAchat.id, id), isNull(societesAchat.deletedAt)))
      .returning();
    return s;
  });
}

export type MargesGenerales = { materiel: string | null; mainOeuvre: string | null };

export async function lireMarges(ctx: Ctx): Promise<MargesGenerales> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [m] = await tx.select().from(margesAchat);
    return { materiel: m?.materiel ?? null, mainOeuvre: m?.mainOeuvre ?? null };
  });
}

export async function reglerMarge(ctx: Ctx, laquelle: keyof MargesGenerales, marge: string | null): Promise<MargesGenerales> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [m] = await tx
      .insert(margesAchat)
      .values({ entrepriseId: ctx.entrepriseId, [laquelle]: marge })
      .onConflictDoUpdate({ target: margesAchat.entrepriseId, set: { [laquelle]: marge, updatedAt: new Date() } })
      .returning();
    return { materiel: m.materiel, mainOeuvre: m.mainOeuvre };
  });
}

export async function ajouterPrixAchat(
  ctx: Ctx,
  societeId: string,
  ligne: { nom: string; reference?: string | null; unite: string; prixHt: string; source: string; releveLe?: string; devisRecuId?: string | null }
): Promise<PrixAchatEnBase> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [p] = await tx
      .insert(prixAchat)
      .values({ entrepriseId: ctx.entrepriseId, societeId, createdBy: ctx.utilisateurId, ...ligne })
      .returning();
    return p;
  });
}

export async function retirerPrixAchat(ctx: Ctx, id: string): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const r = await tx
      .update(prixAchat)
      .set({ deletedAt: new Date() })
      .where(and(eq(prixAchat.id, id), isNull(prixAchat.deletedAt)))
      .returning({ id: prixAchat.id });
    return r.length === 1;
  });
}

export async function ajouterDevisRecu(
  ctx: Ctx,
  societeId: string,
  devis: { nom: string; fichierCle: string; fichierNom: string | null; nature: "photo" | "pdf" | "tableur"; genre: "devis" | "facture" }
): Promise<DevisRecuEnBase> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx
      .insert(devisRecus)
      .values({ entrepriseId: ctx.entrepriseId, societeId, createdBy: ctx.utilisateurId, ...devis })
      .returning();
    return d;
  });
}

/**
 * Retirer un devis reçu, sa demande du 26 décembre 2026 : deux photos prises
 * pour essai restaient sous sa fiche, sans geste pour les enlever. La ligne
 * est marquée retirée, comme un prix (`retirerPrixAchat`) ; son fichier reste
 * rangé, comme celui d'un véhicule retiré, parce que la sauvegarde de ses
 * données emporte aussi les lignes retirées et leur fichier
 * (`export-entreprise.ts`).
 *
 * **Ses prix partent avec lui**, sa remarque du 27 décembre 2026 (*« les devis
 * supprimés n'enlèvent pas les lignes de prix ajoutées »*) : un devis déposé
 * par erreur laissait des prix qui chiffrent ses devis. Ceux qu'il avait
 * remplacés reviennent (`prixQuiRevient`), dans la même transaction : un
 * article ne reste pas sans prix parce qu'un document faux est parti. Un prix
 * qu'un document plus récent a déjà remplacé ne revient pas ; le prix barré de
 * ce document perd le montant du devis retiré (`prixAvantApresRetrait`). Un
 * prix du devis qu'il a déjà retiré à la main ne fait rien revenir, et
 * l'article reste sans prix : rendre l'ancien est un choix qui reste le sien
 * (`docs/lot-etiquette-du-fournisseur.md`, ce qui reste ouvert).
 *
 * **Une facture ne se retire pas** (`seRetire`, `achat-tva.ts`).
 */
export async function retirerDevisRecu(ctx: Ctx, id: string): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // **Un retrait à la fois par société.** Deux devis de la même chaîne
    // retirés ensemble (deux appareils, une écriture lente) lisaient chacun la
    // chaîne d'avant l'autre, et le prix d'un devis retiré revenait : 2 chaînes
    // sur 8, puis de 5 à 9 sur 16 en quatre essais, mesuré le 27 décembre 2026
    // (`test-devis-retire-emporte-ses-prix-db.ts`).
    // Le second attend ici le premier, puis relit la chaîne qu'il a écrite.
    await tx
      .select({ id: societesAchat.id })
      .from(societesAchat)
      .innerJoin(devisRecus, eq(devisRecus.societeId, societesAchat.id))
      .where(eq(devisRecus.id, id))
      .for("update", { of: societesAchat });
    const maintenant = new Date();
    const [devis] = await tx
      .update(devisRecus)
      .set({ deletedAt: maintenant })
      .where(and(eq(devisRecus.id, id), eq(devisRecus.genre, GENRE_QUI_SE_RETIRE), isNull(devisRecus.deletedAt)))
      .returning({ id: devisRecus.id, societeId: devisRecus.societeId });
    if (!devis) return false;
    const poses = await tx
      .update(prixAchat)
      .set({ deletedAt: maintenant })
      .where(and(eq(prixAchat.devisRecuId, devis.id), isNull(prixAchat.deletedAt)))
      .returning({ remplaceId: prixAchat.remplaceId });
    // Tous les prix de cette société, retirés compris : la chaîne des
    // remplacements passe par eux. Le devis qu'on retire s'y lit retiré.
    const lignes = await tx
      .select({
        id: prixAchat.id,
        prixHt: prixAchat.prixHt,
        prixAvant: prixAchat.prixAvant,
        retireLe: prixAchat.deletedAt,
        remplaceId: prixAchat.remplaceId,
        devisRecuId: prixAchat.devisRecuId,
        devisRetireLe: devisRecus.deletedAt,
      })
      .from(prixAchat)
      .leftJoin(devisRecus, eq(devisRecus.id, prixAchat.devisRecuId))
      .where(eq(prixAchat.societeId, devis.societeId));
    const maillons = new Map<string, MaillonDePrix>(
      lignes.map((l) => [l.id, { id: l.id, prixHt: l.prixHt, retire: l.retireLe !== null, remplaceId: l.remplaceId, devisRetire: l.devisRetireLe !== null }])
    );
    const rendus = [...new Set(poses.map((p) => prixQuiRevient(p.remplaceId, maillons)).filter((r): r is string => r !== null))];
    if (rendus.length > 0) await tx.update(prixAchat).set({ deletedAt: null }).where(inArray(prixAchat.id, rendus));
    const duDevis = new Set(lignes.filter((l) => l.devisRecuId === devis.id).map((l) => l.id));
    for (const l of lignes) {
      if (l.retireLe !== null || !l.remplaceId || !duDevis.has(l.remplaceId)) continue;
      const avant = prixAvantApresRetrait(l, maillons);
      if (avant !== l.prixAvant) await tx.update(prixAchat).set({ prixAvant: avant }).where(eq(prixAchat.id, l.id));
    }
    return true;
  });
}

export async function getDevisRecu(ctx: Ctx, id: string): Promise<DevisRecuEnBase | undefined> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx
      .select()
      .from(devisRecus)
      .where(and(eq(devisRecus.id, id), isNull(devisRecus.deletedAt)));
    return d;
  });
}

/**
 * Les totaux qu'Atlas a lus sur une facture, posés après la lecture. Avec la
 * copie de son fichier parmi les tickets (`pieceDeLAchat`) et ses deux totaux
 * lus (`achatDeLaFacture`), elle entre aux achats dans la même transaction
 * (`entrerLaFactureAuxAchats`) : sa TVA compte dès qu'elle est lue. Déjà
 * payée par une ligne de banque, celle-ci paie l'achat qui en naît
 * (`completerLaFactureRecue`).
 */
export async function poserTotauxDuDevisRecu(
  ctx: Ctx,
  id: string,
  totaux: { totalHt: string | null; totalTtc: string | null },
  pieceDeLAchat: string | null
): Promise<{ ok: true } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    completerLaFactureRecue(tx, ctx, id, async () => {
      const [d] = await tx
        .update(devisRecus)
        .set(totaux)
        .where(and(eq(devisRecus.id, id), isNull(devisRecus.deletedAt)))
        .returning({ id: devisRecus.id, genre: devisRecus.genre, societeId: devisRecus.societeId, recuLe: devisRecus.recuLe });
      if (!d || d.genre !== "facture" || pieceDeLAchat === null) return null;
      const [societe] = await tx.select({ nom: societesAchat.nom, rubrique: societesAchat.rubrique }).from(societesAchat).where(eq(societesAchat.id, d.societeId)).limit(1);
      const chiffres = achatDeLaFacture(totaux, societe.rubrique);
      return chiffres ? entrerLaFactureAuxAchats(tx, ctx, { id: d.id, fournisseur: societe.nom, recuLe: d.recuLe, photoCle: pieceDeLAchat, chiffres }) : null;
    })
  );
}

/** Les prix d'une seule société, du plus récent au plus ancien. */
export async function prixDeLaSociete(ctx: Ctx, societeId: string): Promise<PrixAchatEnBase[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    tx
      .select()
      .from(prixAchat)
      .where(and(eq(prixAchat.societeId, societeId), isNull(prixAchat.deletedAt)))
      .orderBy(desc(prixAchat.createdAt))
  );
}

/**
 * Un prix qu'un devis ou une facture remplace : l'ancien se retire et le
 * nouveau garde sa trace (`prixAvant`), **dans la même transaction**. Les deux
 * à part laisseraient, sur une coupure, deux prix pour la même pièce, ou plus
 * aucun.
 */
export async function remplacerPrixAchat(
  ctx: Ctx,
  ancienId: string,
  ligne: { nom: string; reference?: string | null; unite: string; prixHt: string; source: string; releveLe?: string; devisRecuId?: string | null }
): Promise<PrixAchatEnBase | undefined> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ancien] = await tx
      .update(prixAchat)
      .set({ deletedAt: new Date() })
      .where(and(eq(prixAchat.id, ancienId), isNull(prixAchat.deletedAt)))
      .returning();
    if (!ancien) return undefined;
    const [p] = await tx
      .insert(prixAchat)
      .values({
        entrepriseId: ctx.entrepriseId,
        societeId: ancien.societeId,
        createdBy: ctx.utilisateurId,
        ...ligne,
        prixAvant: prixBarre(ancien.prixHt, ligne.prixHt),
        remplaceId: ancien.id,
      })
      .returning();
    return p;
  });
}

/** Une liste partie chez un fournisseur, gardée avec sa date. */
export async function enregistrerDemande(
  ctx: Ctx,
  societeId: string,
  demande: { titre: string; origine: "devis" | "arrosage"; lignes: LigneDemandeEnvoyee[] }
): Promise<DemandeEnBase> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [d] = await tx
      .insert(demandesEnvoyees)
      .values({ entrepriseId: ctx.entrepriseId, societeId, createdBy: ctx.utilisateurId, ...demande })
      .returning();
    return d;
  });
}

/** Tous ses prix d'achat, prêts à être rapprochés d'une ligne dictée. */
export async function prixAchatCandidats(ctx: Ctx): Promise<PrixAchatCandidat[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select({ p: prixAchat, s: societesAchat })
      .from(prixAchat)
      .innerJoin(societesAchat, eq(prixAchat.societeId, societesAchat.id))
      .where(and(isNull(prixAchat.deletedAt), isNull(societesAchat.deletedAt)));
    return lignes.map(({ p, s }) => ({
      id: p.id,
      nom: p.nom,
      unite: p.unite,
      prixHt: p.prixHt,
      releveLe: jourNumerique(p.releveLe),
      societeNom: s.nom,
      rubrique: s.rubrique,
      margePropre: s.marge,
    }));
  });
}

/**
 * Ses fournisseurs et tous leurs prix, avec la référence : de quoi chiffrer les
 * pièces d'un plan d'arrosage (`src/lib/arrosage/prix-du-plan.ts`). Les
 * partenaires n'y sont pas : ils vendent de la main d'œuvre, pas des pièces.
 */
export async function prixDesFournisseursPourLePlan(ctx: Ctx): Promise<{
  fournisseurs: { id: string; nom: string; email: string | null; debut: string | null; fin: string | null }[];
  achats: { societeId: string; societeNom: string; reference: string | null; nom: string; prixHt: string; unite: string; releveLe: string }[];
}> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const societes = await tx
      .select({ id: societesAchat.id, nom: societesAchat.nom, email: societesAchat.email, debut: societesAchat.debutMail, fin: societesAchat.finMail })
      .from(societesAchat)
      .where(and(eq(societesAchat.rubrique, "fournisseur"), isNull(societesAchat.deletedAt)))
      .orderBy(asc(societesAchat.nom));
    if (societes.length === 0) return { fournisseurs: [], achats: [] };
    const prix = await tx
      .select()
      .from(prixAchat)
      .where(and(inArray(prixAchat.societeId, societes.map((s) => s.id)), isNull(prixAchat.deletedAt)));
    const nomDe = new Map(societes.map((s) => [s.id, s.nom]));
    return {
      fournisseurs: societes,
      achats: prix.map((p) => ({
        societeId: p.societeId,
        societeNom: nomDe.get(p.societeId) ?? "",
        reference: p.reference,
        nom: p.nom,
        prixHt: p.prixHt,
        unite: p.unite,
        releveLe: p.releveLe,
      })),
    };
  });
}
