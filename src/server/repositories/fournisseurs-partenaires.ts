import { and, asc, desc, eq, inArray, isNull, type SQL } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { demandesEnvoyees, devisRecus, margesAchat, prixAchat, societesAchat, type LigneDemandeEnvoyee } from "../db/schema";
import type { Ctx } from "./context";
import { regimeDuCompte } from "./entreprises";
import { coutDAchat, prixAvantApresRetrait, prixBarre, prixQuiRevient, prixQuiTientSaPlace, tvaQuiDemeure, type MaillonDePrix, type PrixAchatCandidat, type RubriqueAchat } from "@/lib/prix-achat";
import { apresLaHausse } from "@/lib/feuilles-du-taux";
import { memeValeur } from "@/lib/euros";
import type { DbOrTx } from "../db/client";
import { jourNumerique } from "@/lib/jour";
import type { PrixAchatDuFournisseur } from "@/lib/arrosage/prix-du-plan";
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

/**
 * Ce qu'un prix porte quand il s'écrit : ce que le geste dit de lui. Son taux
 * (`tauxTva`, migration 0276) : `null` quand le geste n'en dit rien. Son TTC
 * (`prixTtc`, migration 0281) : celui qu'il a donné, d'où le hors taxes est
 * tiré (`prixDonneTtc`) ; absent, le prix est donné hors taxes, et un prix qui
 * en remplace un autre ne garde jamais le TTC de l'ancien.
 */
type LigneDePrix = {
  nom: string;
  reference?: string | null;
  unite: string;
  prixHt: string;
  tauxTva: string | null;
  prixTtc?: string | null;
  source: string;
  releveLe?: string;
  devisRecuId?: string | null;
};

export async function ajouterPrixAchat(ctx: Ctx, societeId: string, ligne: LigneDePrix): Promise<PrixAchatEnBase> {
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
 * prix du devis qu'il a déjà retiré à la main ne fait rien revenir : sa
 * décision du 27 décembre 2026, *« si je retire le prix à la main, il reste
 * sans prix jusqu'à ce que je le modifie »*.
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
    const [sienne] = await tx.select({ societeId: devisRecus.societeId }).from(devisRecus).where(eq(devisRecus.id, id));
    if (!sienne) return false;
    await verrouillerLaSociete(tx, sienne.societeId);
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
    // Le devis qu'on retire s'y lit retiré.
    const { lignes, maillons } = await chaineDesPrix(tx, devis.societeId);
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

/**
 * Tous les prix d'une société, retirés compris : la chaîne des remplacements
 * passe par eux. Relue dans la transaction de celui qui va l'écrire.
 */
async function chaineDesPrix(tx: DbOrTx, societeId: string) {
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
    .where(eq(prixAchat.societeId, societeId));
  const maillons = new Map<string, MaillonDePrix>(
    lignes.map((l) => [l.id, { id: l.id, prixHt: l.prixHt, retire: l.retireLe !== null, remplaceId: l.remplaceId, devisRetire: l.devisRetireLe !== null }])
  );
  return { lignes, maillons };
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
 * **Un geste qui touche la chaîne des prix d'une société la verrouille
 * d'abord** : retirer un devis (`retirerDevisRecu`) et augmenter tous ses prix
 * (`augmenterLesPrix`). L'un relit la chaîne pendant que l'autre la réécrit ;
 * sans verrou commun, chacun écrivait sur ce que l'autre venait de changer, et
 * deux écritures de plusieurs lignes dans un ordre différent pouvaient
 * s'attendre l'une l'autre jusqu'à l'échec.
 *
 * **Un verrou qui laisse naître les prix** (`no key update`) : chaque prix
 * écrit relit sa société pour sa clé étrangère (`key share`), que `update`
 * bloque. Un prix touché pendant une hausse tenait sa ligne et attendait la
 * société ; la hausse tenait la société et attendait la ligne : Postgres
 * tranchait par une erreur (`40P01`), et la hausse échouait, 9 fois sur 10
 * (`test-gestes-des-prix-db.ts`, 27 décembre 2026). Entre eux, les deux gestes
 * de chaîne s'attendent toujours.
 */
async function verrouillerLaSociete(tx: DbOrTx, societeId: string): Promise<boolean> {
  const [s] = await tx.select({ id: societesAchat.id }).from(societesAchat).where(eq(societesAchat.id, societeId)).for("no key update");
  return s !== undefined;
}

/**
 * Le prix qui en remplace un autre, déjà retiré dans la même transaction : il
 * garde la trace de l'ancien (`remplaceId`, rendu si son devis part) et son
 * montant barré (`prixBarre`). **Un montant ne se change jamais sur place** :
 * un devis, une facture, un prix touché ou une hausse passent tous par ici.
 * Seul le montant barré d'un prix se récrit, quand le devis dont il venait est
 * retiré (`retirerDevisRecu`, `prixAvantApresRetrait`).
 */
function quiRemplace(ctx: Ctx, ancien: PrixAchatEnBase, ligne: LigneDePrix): typeof prixAchat.$inferInsert {
  return {
    entrepriseId: ctx.entrepriseId,
    societeId: ancien.societeId,
    createdBy: ctx.utilisateurId,
    ...ligne,
    tauxTva: tvaQuiDemeure(ligne.tauxTva, ancien.tauxTva),
    prixAvant: prixBarre(ancien.prixHt, ligne.prixHt),
    remplaceId: ancien.id,
  };
}

/**
 * Retirer des prix et poser à la place de chacun celui qui le remplace
 * (`quiRemplace`), **dans la même transaction** : les deux à part laisseraient,
 * sur une coupure, deux prix pour la même pièce, ou plus aucun. Un prix déjà
 * retiré ne se remplace pas. Le devis, le prix touché et la hausse passent
 * tous par ici.
 */
async function remplacerDans(tx: DbOrTx, ctx: Ctx, lesquels: SQL | undefined, ligneDe: (ancien: PrixAchatEnBase) => LigneDePrix): Promise<PrixAchatEnBase[]> {
  const anciens = await tx.update(prixAchat).set({ deletedAt: new Date() }).where(and(lesquels, isNull(prixAchat.deletedAt))).returning();
  if (anciens.length === 0) return [];
  return tx.insert(prixAchat).values(anciens.map((a) => quiRemplace(ctx, a, ligneDe(a)))).returning();
}

/**
 * Un prix qu'un devis, une facture ou une étiquette remplace : l'ancien se
 * retire et le nouveau garde sa trace (`prixAvant`). **L'ancien remplacé
 * entre-temps** (une hausse, un prix touché, un autre document) : c'est celui
 * qui a pris sa place qui se remplace (`prixQuiTientSaPlace`), sans quoi la
 * ligne s'ajoutait à côté de lui. Retiré à la main, il n'y a plus rien à
 * remplacer : `undefined`, et l'appelant ajoute.
 */
export async function remplacerPrixAchat(ctx: Ctx, ancienId: string, ligne: LigneDePrix): Promise<PrixAchatEnBase | undefined> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ancien] = await tx.select({ societeId: prixAchat.societeId }).from(prixAchat).where(eq(prixAchat.id, ancienId));
    if (!ancien) return undefined;
    // Chaque tour suit un remplacement validé pendant le précédent : la
    // relecture le voit, et la famille n'a qu'un prix encore là.
    for (let cible: string | null = ancienId; cible !== null; cible = prixQuiTientSaPlace(ancienId, (await chaineDesPrix(tx, ancien.societeId)).maillons)) {
      const [p] = await remplacerDans(tx, ctx, eq(prixAchat.id, cible), () => ligne);
      if (p) return p;
    }
    return undefined;
  });
}

/**
 * Changer un prix en touchant sa ligne, sa planche du 27 décembre 2026 : *« sur
 * chaque ligne de prix pouvoir cliquer et modifier le prix si admettons le prix
 * change »*. Le nom, la référence et l'unité restent ; l'ancien se lit barré,
 * comme après une facture. Le même montant ne remplace rien.
 *
 * Le prix devient le sien (`devisRecuId` vide) : retirer plus tard le devis
 * d'où venait l'ancien ne l'emporte pas, comme un prix qu'il a retiré à la main
 * ne fait rien revenir (sa décision du 27 décembre 2026).
 *
 * **Sa TVA se donne sur la même feuille** (sa planche du 28 décembre 2026).
 * Le même montant à une autre TVA ne remplace pas le prix : seul son taux
 * s'écrit, et le prix garde sa source et son devis. Un montant ne se change
 * jamais sur place (`quiRemplace`) ; un taux, si, puisqu'il ne barre rien.
 * `tauxTva` `null` : la feuille n'en a choisi aucun, celui du prix reste.
 *
 * **Son TTC suit ce que la feuille a tenu** (migration 0281) : le TTC d'une
 * étiquette tant qu'il n'a rien tapé, sinon aucun. Le même hors taxes avec un
 * autre TTC ne barre rien non plus : seuls le taux et le TTC s'écrivent. Et
 * le même TTC à une autre TVA non plus : le prix qu'il a donné n'a pas changé,
 * seul le hors taxes qui en découle s'écrit avec son taux, et la ligne garde
 * sa source et son devis (« Changer seulement la TVA ne barre pas le prix »,
 * sa planche du 28 décembre 2026).
 */
export async function changerPrixAchat(
  ctx: Ctx,
  id: string,
  prix: { prixHt: string; tauxTva: string | null; prixTtc: string | null },
  source: string
): Promise<{ change: boolean } | undefined> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ancien] = await tx
      .select()
      .from(prixAchat)
      .where(and(eq(prixAchat.id, id), isNull(prixAchat.deletedAt)))
      .for("update");
    if (!ancien) return undefined;
    const { prixHt, prixTtc } = prix;
    const taux = tvaQuiDemeure(prix.tauxTva, ancien.tauxTva);
    const memeTaux = taux === null ? ancien.tauxTva === null : ancien.tauxTva !== null && memeValeur(ancien.tauxTva, taux);
    const memeTtc = prixTtc === null ? ancien.prixTtc === null : ancien.prixTtc !== null && memeValeur(ancien.prixTtc, prixTtc);
    const memeHt = memeValeur(ancien.prixHt, prixHt);
    if (memeHt && memeTaux && memeTtc) return { change: false };
    if (memeHt || (prixTtc !== null && memeTtc)) {
      await tx.update(prixAchat).set({ prixHt, tauxTva: taux, prixTtc }).where(eq(prixAchat.id, ancien.id));
      return { change: true };
    }
    await remplacerDans(tx, ctx, eq(prixAchat.id, ancien.id), (a) => ({ nom: a.nom, reference: a.reference, unite: a.unite, prixHt, tauxTva: taux, prixTtc, source, devisRecuId: null }));
    return { change: true };
  });
}

/**
 * Augmenter tous ses prix chez une société, sa demande du 26 décembre 2026
 * (*« au lieu de changer à chaque fois les prix 1 à 1, on rajoute 5, 10, 15 %
 * en plus sur l'ensemble des prix »*). **Ceux qu'il a vus, et eux seuls**
 * (`ids`) : un prix arrivé entre-temps n'a pas été compté dans « Augmenter les
 * 12 prix ». Tout ou rien, sous le verrou de la société. Chaque prix est
 * remplacé par ce que l'écran a montré pendant « Annuler » (`apresLaHausse` :
 * le montant au centime le plus proche, la source de la hausse), et devient
 * le sien, comme un prix touché (`changerPrixAchat`).
 *
 * Rend le nombre de prix augmentés ; `undefined` si la société n'existe plus.
 */
export async function augmenterLesPrix(
  ctx: Ctx,
  societeId: string,
  ids: readonly string[],
  taux: string,
  jour: string
): Promise<number | undefined> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    if (!(await verrouillerLaSociete(tx, societeId))) return undefined;
    if (ids.length === 0) return 0;
    const poses = await remplacerDans(tx, ctx, and(eq(prixAchat.societeId, societeId), inArray(prixAchat.id, [...ids])), (a) => {
      const { prixHt, source } = apresLaHausse(a, taux, jour);
      return { nom: a.nom, reference: a.reference, unite: a.unite, prixHt, tauxTva: a.tauxTva, source, devisRecuId: null };
    });
    return poses.length;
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

/**
 * Tous ses prix d'achat, prêts à être rapprochés d'une ligne dictée, **chacun
 * avec ce qu'il lui coûte** selon son réglage de TVA (`coutDAchat`) : le
 * chiffrage ne lit que ce coût, et le réglage se lit ici, une fois, dans la
 * même transaction que les prix.
 */
export async function prixAchatCandidats(ctx: Ctx): Promise<PrixAchatCandidat[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const regimeTva = await regimeDuCompte(tx, ctx.entrepriseId);
    const lignes = await tx
      .select({ p: prixAchat, s: societesAchat })
      .from(prixAchat)
      .innerJoin(societesAchat, eq(prixAchat.societeId, societesAchat.id))
      .where(and(isNull(prixAchat.deletedAt), isNull(societesAchat.deletedAt)));
    return lignes.map(({ p, s }) => ({
      id: p.id,
      nom: p.nom,
      reference: p.reference,
      unite: p.unite,
      prixHt: p.prixHt,
      tauxTva: p.tauxTva,
      cout: coutDAchat(p, regimeTva),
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
 * **Chaque prix dit ce qu'il lui coûte** (`coutDAchat`), comme au devis : en
 * franchise, le total du plan est ce qu'il paiera.
 */
export async function prixDesFournisseursPourLePlan(ctx: Ctx): Promise<{
  fournisseurs: { id: string; nom: string; email: string | null; debut: string | null; fin: string | null }[];
  achats: PrixAchatDuFournisseur[];
}> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const societes = await tx
      .select({ id: societesAchat.id, nom: societesAchat.nom, email: societesAchat.email, debut: societesAchat.debutMail, fin: societesAchat.finMail })
      .from(societesAchat)
      .where(and(eq(societesAchat.rubrique, "fournisseur"), isNull(societesAchat.deletedAt)))
      .orderBy(asc(societesAchat.nom));
    if (societes.length === 0) return { fournisseurs: [], achats: [] };
    const regimeTva = await regimeDuCompte(tx, ctx.entrepriseId);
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
        cout: coutDAchat(p, regimeTva),
        unite: p.unite,
        releveLe: p.releveLe,
      })),
    };
  });
}
