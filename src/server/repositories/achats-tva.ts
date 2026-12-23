import type { LigneImprimee } from "@/lib/ticket-imprime";
import { cleDuDossier } from "@/lib/cle-de-stockage";
import { and, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { achatsDistincts, achatsTva, entreprises, fichiersAPurger, mouvementsBancaires } from "../db/schema";
import { achatARetirer, paiementDAbord, porteLaQuestion, questionDeDouble, sontEnDouble, type QuestionDeDouble } from "@/lib/achat-en-double";
import { achatTenu, ouLAchatEstEcrit, ouLePaiementEstEcrit, paiementADire, paiementQuiPasse, payeParADemander, resteAPayer } from "@/lib/achats-par-la-piece";
import { fenetreDuDossierRange, ligneFigee } from "@/lib/pour-mon-comptable";
import { estFigee, lireLesArrets, verdictDeLEntree } from "./dossiers-comptables";
import { enRectifiant, lePatronRectifie } from "./rectifications";
import { aPlacer, lignesDesTickets, lireLesTickets, questionsDesTickets, ticketDeLaLigne } from "./pour-mon-comptable";
import { categoriesRetenuesPar } from "./categories-retenues";
import { lePatron, type AuteurDeLaCorrection, type Ctx } from "./context";
import type { MoyenPropose } from "@/lib/acomptes-facture";
import { categoriesDuSens, type CleCompta } from "@/lib/categories-comptables";
import { jourIso } from "@/lib/jour";
import {
  achatAutoliquide,
  estTauxAutoliquidation,
  type achatDeLaFacture,
  nomDeFournisseur,
  PAIEMENT_A_DIRE,
  PAS_ENCORE_PAYE,
  recuperation,
  refusDePasEncorePaye,
  refusDuJourDePaiement,
  tvaDuTotal,
  TVA_SOUS_LE_TOTAL,
  type NatureAchat,
  type ReponseDuPaiement,
  type TauxAutoliquidation,
  type RepasAchat,
  type SaisieAchat,
  type VehiculeAchat,
} from "@/lib/achat-tva";

/**
 * Les achats du patron, et la TVA qu'il peut déduire.
 *
 * **Tout passe par `withEntreprise`** — une requête hors de ce cadre ne rend
 * rien, silencieusement (`CLAUDE.md` §3). Sur cette table plus qu'ailleurs :
 * les tickets d'un artisan disent où il fait le plein et ce qu'il achète.
 */

export type AchatTva = {
  id: string;
  dateAchat: string;
  fournisseur: string;
  totalTtc: string | null;
  tauxTva: string | null;
  tvaDeductible: string;
  photoCle: string | null;
  saisie: SaisieAchat;
  nature: NatureAchat | null;
  vehicule: VehiculeAchat | null;
  repas: RepasAchat | null;
  avecQui: string | null;
  pourquoi: string | null;
  justificatif: boolean | null;
  tvaTicket: string | null;
  autoliquidation: boolean;
  tvaAutoliquidee: string | null;
  /** La facture déposée sur la fiche d'un fournisseur (migration 0248) : elle se dit « Facture » (`natureEnMots`). */
  facture: boolean;
};

/**
 * Les achats d'une période, du plus récent au plus ancien.
 *
 * Bornes **incluses** des deux côtés, comme `periodeTva` les rend : un achat du
 * 31 août appartient à août. Un intervalle ouvert à droite perdrait le dernier
 * jour de chaque mois — soit douze jours par an, et personne ne s'en
 * apercevrait avant de comparer avec le comptable.
 */
export async function listerAchatsTva(ctx: Ctx, debut: string, fin: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({
        id: achatsTva.id,
        dateAchat: achatsTva.dateAchat,
        fournisseur: achatsTva.fournisseur,
        totalTtc: achatsTva.totalTtc,
        tauxTva: achatsTva.tauxTva,
        tvaDeductible: achatsTva.tvaDeductible,
        photoCle: achatsTva.photoCle,
        saisie: achatsTva.saisie,
        nature: achatsTva.nature,
        vehicule: achatsTva.vehicule,
        repas: achatsTva.repas,
        avecQui: achatsTva.avecQui,
        pourquoi: achatsTva.pourquoi,
        justificatif: achatsTva.justificatif,
        tvaTicket: achatsTva.tvaTicket,
        autoliquidation: achatsTva.autoliquidation,
        tvaAutoliquidee: achatsTva.tvaAutoliquidee,
        facture: sql<boolean>`${achatsTva.factureRecueId} IS NOT NULL`,
      })
      .from(achatsTva)
      .where(
        and(
          isNull(achatsTva.deletedAt),
          gte(achatsTva.dateAchat, debut),
          lte(achatsTva.dateAchat, fin)
        )
      )
      .orderBy(desc(achatsTva.dateAchat), desc(achatsTva.createdAt))
  );
}

/**
 * Le total déductible d'une période, compté par la base.
 *
 * **En SQL et non en additionnant la liste en JavaScript** : les montants sont
 * des `numeric`, et les rendre en chaînes pour les recoller en nombres
 * flottants réintroduirait précisément l'erreur d'arrondi que `numeric` évite.
 * `COALESCE` parce qu'une période sans achat doit rendre zéro, pas `null` —
 * l'écran soustrairait alors `null` et afficherait « NaN ».
 */
export async function totalTvaDeductible(ctx: Ctx, debut: string, fin: string): Promise<number> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [row] = await tx
      .select({
        total: sql<string>`COALESCE(SUM(${achatsTva.tvaDeductible}), 0)::text`,
      })
      .from(achatsTva)
      .where(
        and(
          isNull(achatsTva.deletedAt),
          gte(achatsTva.dateAchat, debut),
          lte(achatsTva.dateAchat, fin)
        )
      );
    return Number(row?.total ?? 0);
  });
}

/**
 * La TVA autoliquidée d'une période, et la base hors taxe qui la porte : elle
 * entre dans la TVA collectée de Ma TVA (la déclaration la demande avec sa
 * base). Comptée par la base, comme la déductible.
 */
export async function totalAutoliquide(ctx: Ctx, debut: string, fin: string): Promise<{ tva: number; base: number }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [row] = await tx
      .select({
        tva: sql<string>`COALESCE(SUM(${achatsTva.tvaAutoliquidee}), 0)::text`,
        base: sql<string>`COALESCE(SUM(${achatsTva.totalTtc}), 0)::text`,
      })
      .from(achatsTva)
      .where(and(isNull(achatsTva.deletedAt), eq(achatsTva.autoliquidation, true), gte(achatsTva.dateAchat, debut), lte(achatsTva.dateAchat, fin)));
    return { tva: Number(row?.tva ?? 0), base: Number(row?.base ?? 0) };
  });
}

/**
 * Les fournisseurs dont la DERNIÈRE facture était autoliquidée : la suivante
 * allume l'interrupteur d'avance (sa planche, « La suivante »). Leur dernière
 * facture ne l'était pas : il l'a éteint, on n'insiste pas.
 */
export async function fournisseursAutoliquides(ctx: Ctx): Promise<string[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select({ fournisseur: achatsTva.fournisseur, autoliquidation: achatsTva.autoliquidation })
      .from(achatsTva)
      .where(isNull(achatsTva.deletedAt))
      .orderBy(desc(achatsTva.dateAchat), desc(achatsTva.createdAt));
    const vus = new Map<string, boolean>();
    for (const l of lignes) {
      const nom = nomDeFournisseur(l.fournisseur);
      if (!vus.has(nom)) vus.set(nom, l.autoliquidation);
    }
    return [...vus].filter(([, oui]) => oui).map(([nom]) => nom);
  });
}

/**
 * Ce qu'il écrit d'un achat, sur sa feuille : la création (`creerAchatTva`)
 * et la correction d'un ticket rejeté (`corrigerAchat`) le reçoivent, et le
 * calculent par la même fonction (`chiffresDeLAchat`).
 */
export type ChiffresDeLAchat = {
  dateAchat: string;
  fournisseur: string;
  totalTtc?: number | null;
  tauxTva?: number | null;
  tvaTicket: number;
  nature: NatureAchat;
  vehicule?: VehiculeAchat | null;
  repas?: RepasAchat | null;
  avecQui?: string | null;
  pourquoi?: string | null;
  justificatif?: boolean;
  /** Le taux d'une facture autoliquidée ; `totalTtc` est alors son hors taxe. */
  autoliquidation?: TauxAutoliquidation | null;
  /** « Payé par » (migration 0250), ou « Pas encore payé » (0257) ; absent : non dit. */
  moyenPaiement?: ReponseDuPaiement | null;
};

/**
 * Les colonnes d'un achat d'après ce qu'il a écrit.
 *
 * **La part qui compte se calcule ICI, jamais ne se reçoit.** Le navigateur
 * envoie la TVA du ticket et la nature ; `recuperation` en tire ce qui entre
 * au total, avec la même fonction que l'écran (`CLAUDE.md` §3). Un écran
 * trafiqué ne peut donc pas faire compter un hôtel.
 */
async function chiffresDeLAchat(tx: DbOrTx, ctx: Ctx, data: ChiffresDeLAchat) {
  // Une précision qui ne concerne pas cette nature ne s'enregistre pas : un
  // véhicule sur un repas mentirait sur la ligne, et on ne saurait plus lequel
  // des deux croire.
  const vehicule = data.nature === "carburant" ? (data.vehicule ?? null) : null;
  const repas = data.nature === "repas" ? (data.repas ?? null) : null;
  const affaires = repas === "affaires";
  const avecQui = affaires ? data.avecQui?.trim() || null : null;
  const pourquoi = affaires ? data.pourquoi?.trim() || null : null;
  const justificatif = affaires ? Boolean(data.justificatif) : null;
  const { tvaRecuperee } = recuperation({
    nature: data.nature,
    vehicule,
    repas,
    avecQui,
    pourquoi,
    justificatif: Boolean(justificatif),
    totalTtc: data.totalTtc ?? null,
    tauxTva: data.tauxTva ?? null,
    tvaTicket: data.tvaTicket,
  });
  // **L'autoliquidation se calcule ICI**, comme la part qui se déduit : sur
  // le hors taxe et le taux, et zéro de déductible en franchise, que le
  // serveur lit sur l'entreprise. Rien de ce qui compte ne vient du navigateur.
  const auto = data.autoliquidation ? await autoliquide(tx, ctx.entrepriseId, data.totalTtc ?? null, data.autoliquidation) : null;
  return {
    dateAchat: data.dateAchat,
    fournisseur: data.fournisseur.trim(),
    // Les `numeric` se posent en chaînes : un nombre flottant recollé par
    // le pilote perdrait des centimes sur les grands montants.
    ...(auto ?? {
      totalTtc: data.totalTtc === null || data.totalTtc === undefined ? null : data.totalTtc.toFixed(2),
      tauxTva: data.tauxTva === null || data.tauxTva === undefined ? null : data.tauxTva.toFixed(2),
      tvaTicket: data.tvaTicket.toFixed(2),
      tvaDeductible: tvaRecuperee.toFixed(2),
      tvaAutoliquidee: null,
    }),
    autoliquidation: auto !== null,
    nature: data.nature,
    vehicule,
    repas,
    avecQui,
    pourquoi,
    justificatif,
    ...colonnesDuPaiement(data.moyenPaiement ?? null),
  };
}

/** Les colonnes d'une facture autoliquidée : sa TVA due sur le hors taxe, et ce qui s'en déduit, rien en franchise. */
async function autoliquide(tx: DbOrTx, entrepriseId: string, baseHt: number | null, taux: TauxAutoliquidation): Promise<ChiffresDUnTicket> {
  const [e] = await tx.select({ regimeTva: entreprises.regimeTva }).from(entreprises).where(eq(entreprises.id, entrepriseId)).limit(1);
  const auto = achatAutoliquide({ baseHt, taux, franchise: e?.regimeTva === "franchise" });
  // L'action refuse avant d'arriver ici un hors taxe vide : ce cas n'a pas
  // d'écran, il se dit fort plutôt que d'enregistrer une TVA nulle.
  if (!auto || baseHt === null) throw new Error("Un achat autoliquidé sans montant hors taxe lisible.");
  return {
    totalTtc: baseHt.toFixed(2),
    tauxTva: taux.toFixed(2),
    // Une facture autoliquidée ne porte aucune TVA payée au fournisseur.
    tvaTicket: "0.00",
    tvaDeductible: auto.tvaRecuperee.toFixed(2),
    tvaAutoliquidee: auto.tvaAutoliquidee.toFixed(2),
  };
}

/** Sa réponse à « Payé par », dans ses deux colonnes : un moyen, ou une facture qui reste à payer. */
function colonnesDuPaiement(reponse: ReponseDuPaiement | null): { moyenPaiement: MoyenPropose | null; aPayer: boolean } {
  return reponse === PAS_ENCORE_PAYE ? { moyenPaiement: null, aPayer: true } : { moyenPaiement: reponse, aPayer: false };
}

/** Ce qui entre avec un achat : ses chiffres, et la pièce qui le prouve. */
type AchatAEnregistrer = ChiffresDeLAchat & {
  photoCle?: string | null;
  /** La photo recadrée et nettoyée au téléphone (migration 0200), à côté de l'originale. */
  photoNetteCle?: string | null;
  lignesImprimees?: LigneImprimee[] | null;
  saisie: SaisieAchat;
};

async function insererAchat(tx: DbOrTx, ctx: Ctx, data: AchatAEnregistrer & { factureRecueId?: string }) {
  const retenue = await categoriesRetenuesPar(tx);
  const [row] = await tx
    .insert(achatsTva)
    .values({
      entrepriseId: ctx.entrepriseId,
      ...(await chiffresDeLAchat(tx, ctx, data)),
      categorieComptable: retenue(data.fournisseur, "sortie"),
      photoCle: data.photoCle ?? null,
      photoNetteCle: data.photoNetteCle ?? null,
      lignesImprimees: data.lignesImprimees ?? null,
      saisie: data.saisie,
      factureRecueId: data.factureRecueId ?? null,
      createdBy: ctx.utilisateurId,
    })
    .returning();
  return row;
}

/** Enregistrer un achat : ses chiffres (`chiffresDeLAchat`), et la pièce qui le prouve. */
export async function creerAchatTva(ctx: Ctx, data: AchatAEnregistrer) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => insererAchat(tx, ctx, data));
}

/**
 * LA FACTURE D'UN FOURNISSEUR ENTRE AUX ACHATS (son choix du 21 décembre 2026,
 * migration 0248) : déposée sur sa fiche, ses deux totaux lus, elle rejoint Ma
 * TVA et entre au dossier de sa date par sa pièce, comme un ticket. Sans
 * banque, elle n'entrait nulle part.
 *
 * Dans la transaction qui pose ses totaux (`poserTotauxDuDevisRecu`) : une
 * facture aux totaux lus sans son achat ne compterait pas sa TVA. Le jour est
 * celui du dépôt, le seul qu'elle porte (sa date imprimée ne se lit pas). Ses
 * chiffres et sa nature, `achatDeLaFacture`. Sa pièce est une copie de
 * son fichier parmi les tickets : partagée, l'effacement de l'un purgerait le
 * fichier de l'autre (`FICHIERS_PAR_TABLE`), et la route d'un ticket ne sert
 * que le dossier des tickets (`photoDuTicket`).
 */
export async function entrerLaFactureAuxAchats(
  tx: DbOrTx,
  ctx: Ctx,
  facture: { id: string; fournisseur: string; recuLe: string; photoCle: string; chiffres: NonNullable<ReturnType<typeof achatDeLaFacture>> }
) {
  return insererAchat(tx, ctx, {
    dateAchat: facture.recuLe,
    fournisseur: facture.fournisseur,
    totalTtc: facture.chiffres.totalTtc,
    tvaTicket: facture.chiffres.tvaTicket,
    nature: facture.chiffres.nature,
    photoCle: facture.photoCle,
    saisie: "scan",
    factureRecueId: facture.id,
  });
}

/**
 * Où en sont des tickets : leur place pour la règle des achats (leur ligne de
 * banque, les dossiers arrêtés), le dossier rangé qui les a écrits et
 * l'entrée que son comptable y vérifie (`ouLAchatEstEcrit`), et ce qui en
 * découle. Une seule lecture pour un ticket ou pour une liste : ses gardes et
 * Ma TVA, qui demande « Payé par » sous chaque ticket qui ne le dit pas, ne
 * peuvent pas en juger autrement.
 *
 * - `tenu` (`achatTenu`) : payé par une ligne de banque, ou écrit par un dossier arrêté ;
 * - `aDire` (`paiementADire`) : son paiement manque pour entrer au dossier ;
 * - `fige` : l'achat qu'un dossier arrêté a écrit ne change plus, **sauf si
 *   son comptable l'y a rejeté** — la règle d'une ligne (`ligneFigee`), sur
 *   l'entrée qu'il a vérifiée, le ticket ou sa ligne. `ecrit` dit cette
 *   entrée, pour que la correction la lui rende « corrigée » ;
 * - `paiement` : le dossier arrêté qui a écrit « Je l'ai payée » (migration 0257).
 *   `aPart` : dans un autre dossier que l'achat, il a son propre verdict, et
 *   se fige ou se corrige sans lui.
 */
async function etatDesTickets(tx: DbOrTx, tickets: readonly (typeof achatsTva.$inferSelect)[]) {
  const lignes = await lignesDesTickets(tx, tickets.map((t) => t.id));
  const arrets = await lireLesArrets(tx);
  const fenetreDe = (a: (typeof arrets)[number]) => fenetreDuDossierRange(a, arrets);
  const etat = async (t: (typeof tickets)[number]) => {
    const placer = aPlacer(ticketDeLaLigne(t), lignes.get(t.id) ?? null);
    const ecrit = ouLAchatEstEcrit(placer, arrets, fenetreDe);
    const verdict = ecrit ? await verdictDeLEntree(tx, ecrit.arret.id, ecrit.vise === "ticket" ? { achatId: t.id } : { mouvementId: ecrit.ligne.id }) : null;
    const fige = ecrit !== null && ligneFigee(true, verdict);
    const paye = ouLePaiementEstEcrit(placer, arrets, fenetreDe);
    const aPart = paye !== null && paye.id !== ecrit?.arret.id;
    return {
      placer,
      tenu: achatTenu(placer, arrets, fenetreDe),
      aDire: paiementADire(placer, arrets, fenetreDe),
      fige,
      ecrit,
      paiement: paye && { arret: paye, aPart, fige: aPart ? ligneFigee(true, await verdictDeLEntree(tx, paye.id, { achatId: t.id })) : fige },
    };
  };
  const etats = new Map<string, Awaited<ReturnType<typeof etat>>>();
  for (const t of tickets) etats.set(t.id, await etat(t));
  return etats;
}

async function etatDuTicket(tx: DbOrTx, ticket: typeof achatsTva.$inferSelect) {
  return (await etatDesTickets(tx, [ticket])).get(ticket.id)!;
}

/** Un achat retiré reste en base, daté : le relevé, le dossier et Ma TVA ne le lisent plus. */
async function retirerLAchat(tx: DbOrTx, id: string) {
  await tx.update(achatsTva).set({ deletedAt: new Date(), updatedAt: new Date() }).where(eq(achatsTva.id, id));
}

type Refus = { ok: false; raison: string };
type TicketEnBase = typeof achatsTva.$inferSelect;
type PlaceDuTicket = Awaited<ReturnType<typeof etatDuTicket>>;

/**
 * UN GESTE SUR UN ACHAT : verrouillé d'abord, et passé par `enRectifiant`, qui
 * garde ce qu'un dossier arrêté en avait écrit. Aucun geste n'écrit dans
 * `achats_tva` hors d'ici (`scripts/test-chaque-geste-rectifie.ts`).
 */
async function surLAchat<R>(tx: DbOrTx, auteur: AuteurDeLaCorrection, id: string, geste: (ticket: TicketEnBase) => Promise<R | Refus>): Promise<R | Refus> {
  return enRectifiant(tx, auteur, { mouvements: [], achats: [id] }, async () => {
    const [ticket] = await tx.select().from(achatsTva).where(and(eq(achatsTva.id, id), isNull(achatsTva.deletedAt))).for("update");
    return ticket ? geste(ticket) : { ok: false as const, raison: "Cet achat n'existe plus." };
  });
}

/** Le même, pour un geste du patron. */
async function surUnAchat<R>(ctx: Ctx, id: string, geste: (tx: DbOrTx, ticket: TicketEnBase) => Promise<R | Refus>): Promise<R | Refus> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => surLAchat(tx, lePatron(ctx), id, (ticket) => geste(tx, ticket)));
}

/**
 * Retrait réversible — la ligne reste, marquée.
 *
 * Refusé quand rien n'a bougé : c'est ce que voit une autre entreprise qui
 * tenterait le geste, la RLS filtrant sans lever d'exception. L'écran doit
 * pouvoir remettre la ligne plutôt que la faire disparaître à tort
 * (`ARCHITECTURE.md` §48).
 *
 * **Figé par un dossier arrêté, il ne s'efface pas, sauf si son comptable le
 * rejette** (la règle de toute correction, `ligneFigee`) : le dossier suivant
 * l'annule alors (migration 0258). Son paiement et la ligne de banque qui le
 * paie comptent autant que lui : l'un d'eux figé, le retirer le changerait.
 */
export async function supprimerAchatTva(ctx: Ctx, id: string): Promise<{ ok: true } | Refus> {
  return surUnAchat(ctx, id, async (tx, ticket) => {
    const { placer, fige, paiement } = await etatDuTicket(tx, ticket);
    const saLigneFigee = placer.ligne !== null && (await estFigee(tx, { ...placer.ligne, createdAt: placer.ligne.saisiLe }));
    if (fige || paiement?.fige || saLigneFigee) return { ok: false as const, raison: "Cet achat est dans un dossier arrêté. Il ne s'efface plus, sauf si votre comptable le rejette." };
    await retirerLAchat(tx, id);
    return { ok: true as const };
  });
}

/**
 * Compléter les preuves d'un repas d'affaires noté sans elles.
 *
 * *« Si on n'a pas de stylo pour l'écrire sur le ticket, comment on fait ? »*
 * On l'écrit plus tard, dans le camion : le texte ne dit pas que ce doit être
 * fait à table. Le repas a été noté sans compter ; il compte dès que les trois
 * preuves sont là, recalculé ici par la même règle.
 *
 * Refusé, avec sa phrase, quand la ligne n'est pas un repas d'affaires de
 * cette entreprise (la RLS filtre sans lever, et l'écran doit le dire), ou
 * quand un dossier arrêté la porte.
 */
export async function completerRepasAchat(
  ctx: Ctx,
  id: string,
  preuves: { avecQui: string; pourquoi: string; justificatif: boolean }
) {
  return surUnAchat(ctx, id, async (tx, ligne) => {
    if (ligne.nature !== "repas" || ligne.repas !== "affaires" || ligne.tvaTicket === null) {
      return { ok: false as const, raison: "Ce repas n'a pas pu être complété." };
    }
    // Sa TVA est au FEC d'un dossier arrêté : la changer ici ferait dire à Ma
    // TVA autre chose que ce que son comptable a reçu, sauf s'il la demande.
    const place = await etatDuTicket(tx, ligne);
    if (place.fige) return { ok: false as const, raison: "Ce repas est dans un dossier arrêté. Ses preuves ne se complètent plus, sauf si votre comptable le rejette." };
    const avecQui = preuves.avecQui.trim() || null;
    const pourquoi = preuves.pourquoi.trim() || null;
    const { tvaRecuperee } = recuperation({
      nature: "repas",
      vehicule: null,
      repas: "affaires",
      avecQui,
      pourquoi,
      justificatif: preuves.justificatif,
      totalTtc: ligne.totalTtc === null ? null : Number(ligne.totalTtc),
      tauxTva: ligne.tauxTva === null ? null : Number(ligne.tauxTva),
      tvaTicket: Number(ligne.tvaTicket),
    });
    return { ok: true as const, ligne: await retoucher(tx, place, id, { avecQui, pourquoi, justificatif: preuves.justificatif, tvaDeductible: tvaRecuperee.toFixed(2) }) };
  });
}

/**
 * CHAQUE RETOUCHE D'UN ACHAT PASSE ICI. Sa pièce a changé : la ligne qui l'a
 * écrite au dossier revient à son comptable « corrigée » (`etatDeVerification`).
 * Un ticket entré seul le dit par sa propre date de retouche ; une ligne qui
 * n'a fait que le payer n'a rien à revoir.
 */
async function retoucher(tx: DbOrTx, place: PlaceDuTicket, id: string, colonnes: Partial<TicketEnBase>, maintenant = new Date()): Promise<TicketEnBase> {
  const [row] = await tx.update(achatsTva).set({ ...colonnes, updatedAt: maintenant }).where(eq(achatsTva.id, id)).returning();
  if (place.ecrit?.vise === "ligne") {
    await tx.update(mouvementsBancaires).set({ justifieLe: maintenant }).where(eq(mouvementsBancaires.id, place.ecrit.ligne.id));
  }
  return row!;
}

/** Un achat qu'un dossier arrêté a écrit : il ne change plus, sauf si son comptable le rejette. */
const ACHAT_ARRETE = "Cet achat est dans un dossier arrêté. Il ne change plus, sauf si votre comptable le rejette.";

/**
 * LA CATÉGORIE DU COMPTABLE D'UN TICKET ENTRÉ SEUL (migration 0247) — son
 * choix du 21 décembre 2026 (planche `appli/soignee/sans-banque-suite.html`,
 * « Autre ») : sans banque, un ticket se range d'un appui, comme une ligne
 * (`poserCategorie`). `null` le rend à celle que sa nature dit. Un ticket
 * qu'un dossier arrêté a écrit ne change plus, sauf rejeté (`etatDesTickets`) : il
 * revient alors « corrigé » à son comptable.
 */
export async function poserCategorieDuTicket(ctx: Ctx, id: string, cle: CleCompta | null): Promise<{ ok: true } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => rangerLAchat(tx, lePatron(ctx), id, cle));
}

/** Le même geste, pour le patron comme pour sa comptable, qu'un dossier arrêté n'arrête pas. */
export async function rangerLAchat(tx: DbOrTx, auteur: AuteurDeLaCorrection, id: string, cle: CleCompta | null): Promise<{ ok: true } | Refus> {
  return surLAchat(tx, auteur, id, async (ticket) => {
    if (cle !== null && !categoriesDuSens("sortie").includes(cle)) return { ok: false as const, raison: "Cette catégorie va à l'argent qui entre." };
    const place = await etatDuTicket(tx, ticket);
    if (place.fige && auteur.comptable === null) return { ok: false as const, raison: ACHAT_ARRETE };
    await retoucher(tx, place, id, { categorieComptable: cle });
    return { ok: true as const };
  });
}

/** Ce que sa comptable lit sur la photo, et corrige : le nom, le total, la TVA qui compte. */
export type RepriseDeLAchat = { fournisseur: string } | { totalTtc: number; tva: number | null };

/**
 * SA COMPTABLE REPREND CE QU'UN TICKET MAL LU DISAIT, depuis sa page (sa
 * demande du 23 décembre 2026) : aucun rejet n'est nécessaire, c'est elle.
 *
 * **La TVA qu'elle tape est celle qui compte** : celle que son écran montre et
 * que le FEC écrit. Laissée comme elle se propose (`tvaDuTotal`), le ticket
 * garde la TVA qu'il imprime et la part qu'il en récupère ; tapée autrement,
 * c'est la sienne, sans part ni taux. Une facture autoliquidée n'a pas de TVA à
 * taper : la sienne se recalcule sur le nouveau hors taxe.
 */
export async function reprendreLAchat(tx: DbOrTx, auteur: AuteurDeLaCorrection, id: string, reprise: RepriseDeLAchat): Promise<{ ok: true } | Refus> {
  return surLAchat(tx, auteur, id, async (ticket) => {
    const place = await etatDuTicket(tx, ticket);
    if (place.fige && auteur.comptable === null) return { ok: false as const, raison: ACHAT_ARRETE };
    if ("fournisseur" in reprise) {
      await retoucher(tx, place, id, { fournisseur: reprise.fournisseur });
      return { ok: true as const };
    }
    const chiffres = await chiffresRepris(tx, auteur.entrepriseId, ticket, reprise);
    if (chiffres === null) return { ok: false as const, raison: TVA_SOUS_LE_TOTAL };
    const maintenant = new Date();
    // Son paiement, écrit dans un autre dossier arrêté, change de montant avec lui.
    const paiementChange = place.paiement?.aPart && chiffres.totalTtc !== ticket.totalTtc;
    await retoucher(tx, place, id, { ...chiffres, ...(paiementChange ? { payeCorrigeLe: maintenant } : {}) }, maintenant);
    return { ok: true as const };
  });
}

/** Les colonnes des chiffres d'un ticket repris ; `null` : la TVA mange le total. */
async function chiffresRepris(
  tx: DbOrTx,
  entrepriseId: string,
  ticket: TicketEnBase,
  { totalTtc, tva }: Extract<RepriseDeLAchat, { totalTtc: number }>
): Promise<ChiffresDUnTicket | null> {
  if (ticket.autoliquidation) {
    const taux = Number(ticket.tauxTva);
    if (!estTauxAutoliquidation(taux)) throw new Error("Un achat autoliquidé sans son taux.");
    return autoliquide(tx, entrepriseId, totalTtc, taux);
  }
  const lu = ticketDeLaLigne(ticket);
  const total = totalTtc.toFixed(2);
  const inchange = { totalTtc: total, tauxTva: ticket.tauxTva, tvaTicket: ticket.tvaTicket, tvaDeductible: ticket.tvaDeductible, tvaAutoliquidee: null };
  // Sa TVA ne compte nulle part (franchise, assurance) : elle suit son total, et rien ne s'y tape.
  const proposee = tvaDuTotal(totalTtc, lu.regleTva);
  const comptee = tva ?? (total === ticket.totalTtc ? Number(ticket.tvaDeductible) : proposee.comptee);
  if (comptee >= totalTtc && comptee > 0) return null;
  if (total === ticket.totalTtc && comptee.toFixed(2) === ticket.tvaDeductible) return inchange;
  if (total !== ticket.totalTtc && comptee === proposee.comptee) {
    return { ...inchange, tauxTva: lu.regleTva.taux === null ? null : lu.regleTva.taux.toFixed(2), tvaTicket: proposee.ticket.toFixed(2), tvaDeductible: comptee.toFixed(2) };
  }
  return { ...inchange, tauxTva: null, tvaTicket: comptee.toFixed(2), tvaDeductible: comptee.toFixed(2) };
}

type ChiffresDUnTicket = Pick<TicketEnBase, "totalTtc" | "tauxTva" | "tvaTicket" | "tvaDeductible" | "tvaAutoliquidee">;

/** « Remettre comme avant » : le ticket reprend ce qu'il disait avant qu'elle le corrige (`remettreLaLigne`, pour une ligne de banque). */
export async function remettreLAchat(tx: DbOrTx, auteur: AuteurDeLaCorrection, id: string, avant: ChiffresDUnTicket & Pick<TicketEnBase, "fournisseur"> & Partial<Pick<TicketEnBase, "categorieComptable">>): Promise<{ ok: true } | Refus> {
  return surLAchat(tx, auteur, id, async (ticket) => {
    const place = await etatDuTicket(tx, ticket);
    const maintenant = new Date();
    await retoucher(tx, place, id, { ...avant, ...(place.paiement?.aPart && avant.totalTtc !== ticket.totalTtc ? { payeCorrigeLe: maintenant } : {}) }, maintenant);
    return { ok: true as const };
  });
}

/**
 * Les achats d'une période sous lesquels Ma TVA demande « Payé par »
 * (`payeParADemander`) : ceux qui ne le disent pas, qu'aucune ligne de banque
 * ne paie, et qu'aucun dossier arrêté n'a figés.
 */
export async function achatsAuPayeParADemander(ctx: Ctx, debut: string, fin: string): Promise<Set<string>> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const tickets = await tx
      .select()
      .from(achatsTva)
      .where(and(isNull(achatsTva.deletedAt), isNull(achatsTva.moyenPaiement), gte(achatsTva.dateAchat, debut), lte(achatsTva.dateAchat, fin)));
    const etats = await etatDesTickets(tx, tickets);
    return new Set(tickets.filter((t) => { const e = etats.get(t.id)!; return payeParADemander(e.placer, e.fige); }).map((t) => t.id));
  });
}

/**
 * « PAYÉ PAR » DIT APRÈS COUP, sous un ticket déjà saisi (son choix A du
 * 21 décembre 2026, planche `appli/soignee/sans-banque-suite.html`) : le
 * dossier qui reçoit le ticket écrit son paiement (`ecritureDuTicket`). Refusé
 * par la règle de l'écran (`payeParADemander`) : figé par un dossier arrêté,
 * sauf rejeté, et alors il revient « corrigé » à son comptable ; payé par sa
 * ligne de banque, ou déjà dit. « Pas encore payé » se dit au même endroit, et
 * la même facture attend alors « Je l'ai payée » (`noterLaFacturePayee`).
 */
export async function poserMoyenDuPaiement(ctx: Ctx, id: string, reponse: ReponseDuPaiement): Promise<{ ok: true } | { ok: false; raison: string }> {
  return surUnAchat(ctx, id, async (tx, ticket) => {
    const etat = await etatDuTicket(tx, ticket);
    if (etat.fige) return { ok: false as const, raison: ACHAT_ARRETE };
    if (!payeParADemander(etat.placer, etat.fige)) return { ok: false as const, raison: PAIEMENT_DEJA_DIT };
    const refus = reponse === PAS_ENCORE_PAYE ? refusDePasEncorePaye({ autoliquidee: ticket.autoliquidation, aUnTotal: etat.placer.aUnTotal }) : null;
    if (refus) return { ok: false as const, raison: refus };
    await retoucher(tx, etat, id, colonnesDuPaiement(reponse));
    return { ok: true as const };
  });
}

const PAIEMENT_DEJA_DIT = "Son paiement est déjà dit.";

/**
 * « JE L'AI PAYÉE » (sa demande du 23 décembre 2026) : la facture qu'il disait « Pas
 * encore payé » l'est, tel jour, de telle façon. Son achat ne bouge pas, même
 * dans un dossier arrêté : `payeNoteLe` range le paiement dans le dossier de
 * ce jour (`entreeSeuleDuTicket`), et `updatedAt` reste ce qu'il était, sans
 * quoi l'achat que son comptable a validé lui reviendrait à vérifier.
 *
 * **Ce paiement, rejeté par son comptable, se corrige par le même geste** :
 * `payeCorrigeLe` le lui rend « corrigé ». Daté d'un autre mois, il quitte
 * l'arrêté, et le dossier d'aujourd'hui écrit les deux moitiés (`enRectifiant`).
 */
export async function noterLaFacturePayee(
  ctx: Ctx,
  id: string,
  paye: { moyen: MoyenPropose; jour: string },
  maintenant: Date = new Date()
): Promise<{ ok: true } | { ok: false; raison: string }> {
  return surUnAchat(ctx, id, async (tx, ticket) => {
    const { placer, paiement } = await etatDuTicket(tx, ticket);
    const rejete = paiement !== null && paiement.aPart && !paiement.fige;
    if (!rejete && !resteAPayer(placer)) return { ok: false as const, raison: PAIEMENT_DEJA_DIT };
    const refus = refusDuJourDePaiement(paye.jour, { dateAchat: ticket.dateAchat, aujourdhui: jourIso(maintenant) });
    if (refus) return { ok: false as const, raison: refus };
    await tx
      .update(achatsTva)
      .set({ aPayer: false, moyenPaiement: paye.moyen, payeLe: paye.jour, ...(rejete ? { payeCorrigeLe: maintenant } : { payeNoteLe: maintenant }) })
      .where(eq(achatsTva.id, id));
    return { ok: true as const };
  });
}

/**
 * CORRIGER UN TICKET REJETÉ (son choix du 21 décembre 2026, planche
 * `appli/soignee/sans-banque-suite.html`, « Rejeter ») : la feuille de l'achat
 * se rouvre sur ce qu'il avait écrit, et ses chiffres se recalculent par la
 * même règle que sa création (`chiffresDeLAchat`). Figé par un dossier arrêté
 * sauf rejeté (`etatDesTickets`), et il revient alors « corrigé ». Sa date
 * peut le faire changer de dossier : celui d'aujourd'hui annule ce que
 * l'arrêté avait écrit, et le porte à sa vraie date (`enRectifiant`). **Son paiement se dit
 * comme à l'ajout** (sa règle du 22 décembre 2026), sauf payé par sa ligne de
 * banque, qui le dit pour lui, ou payé dans un autre dossier arrêté : ce
 * paiement-là a sa propre carte (`noterLaFacturePayee`), et tant qu'il est figé
 * le total ne bouge plus, il ne solderait plus la facture. `payeLe` : le jour
 * de « Je l'ai payée », que la feuille rouvre avec le reste.
 */
export async function corrigerAchat(ctx: Ctx, id: string, data: ChiffresDeLAchat & { payeLe?: string | null }): Promise<{ ok: true } | { ok: false; raison: string }> {
  return surUnAchat(ctx, id, async (tx, ticket) => {
    const avant = await etatDuTicket(tx, ticket);
    if (avant.fige) return { ok: false as const, raison: ACHAT_ARRETE };
    const aPart = avant.paiement?.aPart ? avant.paiement : null;
    if (!data.moyenPaiement && !aPart && avant.placer.ligne === null) return { ok: false as const, raison: PAIEMENT_A_DIRE };
    const maintenant = new Date();
    const chiffres = await chiffresDeLAchat(tx, ctx, data);
    const autreMontant = chiffres.totalTtc !== ticket.totalTtc || chiffres.autoliquidation !== ticket.autoliquidation;
    if (aPart?.fige && autreMontant) {
      return { ok: false as const, raison: "Son paiement est dans un autre dossier arrêté. Son total ne change plus, sauf si votre comptable le rejette aussi." };
    }
    // Plus payée, ou autoliquidée (sa date est celle du paiement), « Je l'ai payée » s'efface.
    const payeLe = !aPart && (chiffres.moyenPaiement === null || chiffres.autoliquidation) ? null : ticket.payeLe && !aPart && data.payeLe ? data.payeLe : ticket.payeLe;
    const refus = payeLe && refusDuJourDePaiement(payeLe, { dateAchat: data.dateAchat, aujourdhui: jourIso(maintenant) });
    if (refus) return { ok: false as const, raison: refus };
    const colonnes = {
      ...chiffres,
      ...(aPart ? { moyenPaiement: ticket.moyenPaiement, aPayer: false } : {}),
      payeLe,
      payeNoteLe: payeLe ? ticket.payeNoteLe : null,
      payeCorrigeLe: aPart && autreMontant ? maintenant : payeLe ? ticket.payeCorrigeLe : null,
    };
    await retoucher(tx, avant, id, colonnes, maintenant);
    return { ok: true as const };
  });
}

/**
 * LA PHOTO D'UN TICKET DÉJÀ SAISI (même choix) : « Prendre le ticket en
 * photo » sous un ticket rejeté. Elle rejoint l'achat, qui revient « corrigé »
 * à son comptable ; ses chiffres ne bougent pas. Figé, sauf rejeté.
 */
export async function joindrePhotoAchat(ctx: Ctx, id: string, photo: { photoCle: string; photoNetteCle: string | null }): Promise<{ ok: true } | { ok: false; raison: string }> {
  return surUnAchat(ctx, id, async (tx, ticket) => {
    const etat = await etatDuTicket(tx, ticket);
    if (etat.fige) return { ok: false as const, raison: ACHAT_ARRETE };
    await retoucher(tx, etat, id, { photoCle: photo.photoCle, photoNetteCle: photo.photoNetteCle });
    // L'ancienne photo n'est plus nommée par rien : elle part dans la file à
    // purger, comme l'audio d'une dictée refaite (`notes-vocales.ts`).
    const remplacees = [ticket.photoCle, ticket.photoNetteCle].filter((c): c is string => c !== null && c !== photo.photoCle && c !== photo.photoNetteCle);
    if (remplacees.length) await tx.insert(fichiersAPurger).values(remplacees.map((storageKey) => ({ storageKey })));
    return { ok: true as const };
  });
}

/**
 * Ce que la feuille d'un ticket à corriger rouvre : ce qu'il avait écrit, tel
 * qu'en base, et ce qu'elle ne demande plus. `payeAilleurs` : sa ligne de
 * banque le paie, ou « Je l'ai payée » est écrit dans un autre dossier arrêté.
 */
export async function achatACorriger(ctx: Ctx, id: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ticket] = await tx.select().from(achatsTva).where(and(eq(achatsTva.id, id), isNull(achatsTva.deletedAt)));
    if (!ticket) return null;
    const { placer, paiement } = await etatDuTicket(tx, ticket);
    const { dateAchat, fournisseur, totalTtc, tauxTva, tvaTicket, nature, vehicule, repas, avecQui, pourquoi, justificatif, autoliquidation, photoCle, payeLe } = ticket;
    return {
      id,
      dateAchat,
      fournisseur,
      totalTtc,
      tauxTva,
      tvaTicket,
      nature,
      vehicule,
      repas,
      avecQui,
      pourquoi,
      justificatif,
      autoliquidation,
      photoCle,
      payeLe,
      paiement: ticket.aPayer ? PAS_ENCORE_PAYE : ticket.moyenPaiement,
      payeAilleurs: placer.ligne !== null || (paiement?.aPart ?? false),
    };
  });
}
export type AchatACorriger = NonNullable<Awaited<ReturnType<typeof achatACorriger>>>;

/**
 * La photo d'un ticket, par l'identifiant de l'ACHAT, relue sous la RLS.
 *
 * **On sert par identifiant, jamais par clé** (la règle de
 * `/api/phyto/image/[id]`) : c'est ce qui permet à l'assistant de joindre un
 * ticket sans qu'aucune clé de stockage ne passe par le navigateur.
 *
 * **Et le préfixe se revérifie** : une clé posée avant le contrôle du
 * 29 août 2026 (`termines/tva/actions.ts`) pouvait viser un autre dossier.
 * Une clé hors des tickets de l'entreprise ne s'ouvre pas.
 */
export async function photoDuTicket(ctx: Ctx, achatId: string): Promise<string | null> {
  const [ligne] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ photoCle: achatsTva.photoCle })
      .from(achatsTva)
      .where(and(eq(achatsTva.id, achatId), isNull(achatsTva.deletedAt)))
      .limit(1)
  );
  const cle = ligne?.photoCle ?? null;
  return cleDuDossier(cle, dossierDesTickets(ctx.entrepriseId)) ? cle : null;
}

/** Où se range la photo d'un ticket : l'écran y range, et ce dépôt n'en sert pas d'autre. */
export function dossierDesTickets(entrepriseId: string): string {
  return `entreprises/${entrepriseId}/tickets`;
}

/**
 * Les achats de la période sous lesquels Ma TVA demande « En double ? », et la
 * question de chacun (`questionsDesTickets`, la lecture du dossier). L'autre
 * achat se cherche à toute date : une facture arrive souvent le mois suivant
 * l'achat photographié.
 */
export async function achatsEnDoubleDeLaPeriode(ctx: Ctx, debut: string, fin: string): Promise<Map<string, QuestionDeDouble>> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const montants = tx
      .select({ total: achatsTva.totalTtc })
      .from(achatsTva)
      .where(and(isNull(achatsTva.deletedAt), gte(achatsTva.dateAchat, debut), lte(achatsTva.dateAchat, fin)));
    const { doubles, aDire } = await questionsDesTickets(tx, await lireLesTickets(tx, inArray(achatsTva.totalTtc, montants)), await lireLesArrets(tx));
    const deLaPeriode = doubles.filter(({ porteur }) => porteur.dateAchat >= debut && porteur.dateAchat <= fin);
    return new Map(deLaPeriode.map((d) => [d.porteur.id, questionDeDouble(d, d.porteur.id, aDire)]));
  });
}

/**
 * « La même » ou « Une autre », sous « En double ? », dans Ma TVA comme au
 * dossier. Refusé tant que le paiement doit se dire d'abord (`paiementDAbord`).
 * « Une autre » garde les deux achats, et la question ne revient plus.
 *
 * « La même » retire l'un des deux (`achatARetirer`), même quand un dossier
 * arrêté les a écrits tous les deux : le suivant annule celui qui part. **Celui qui reste
 * prend ce que l'autre disait et qu'il ne dit pas** : son paiement
 * (`paiementQuiPasse`) et sa photo.
 * Le ticket scanné deux fois, dont le second seul disait « Carte », ne doit pas
 * le redemander. La photo change d'achat sans se partager : l'effacement de
 * l'un purgerait le fichier de l'autre (`FICHIERS_PAR_TABLE`).
 */
export async function trancherLeDouble(
  ctx: Ctx,
  porteurId: string,
  autreId: string,
  reponse: "la_meme" | "une_autre"
): Promise<{ ok: true } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    lePatronRectifie(tx, ctx, { mouvements: [], achats: [porteurId, autreId] }, async () => {
      const deux = await tx
        .select()
        .from(achatsTva)
        .where(and(inArray(achatsTva.id, [porteurId, autreId]), isNull(achatsTva.deletedAt)))
        .orderBy(achatsTva.id)
        .for("update");
      const lignePorteur = deux.find((a) => a.id === porteurId);
      const ligneAutre = deux.find((a) => a.id === autreId);
      if (!lignePorteur || !ligneAutre) return { ok: false as const, raison: "Cet achat n'existe plus." };
      const porteur = ticketDeLaLigne(lignePorteur);
      const autre = ticketDeLaLigne(ligneAutre);
      if (!sontEnDouble(porteur, autre) || !porteLaQuestion(porteur, autre)) return { ok: false as const, raison: "Ces deux achats ne se ressemblent pas." };
      const etats = await etatDesTickets(tx, deux);
      if (paiementDAbord({ porteur, autre }, new Set(deux.filter((a) => etats.get(a.id)!.aDire).map((a) => a.id)))) return { ok: false as const, raison: `Dites d'abord comment ${porteur.facture ? "elle a été payée" : "il a été payé"}.` };
      if (reponse === "une_autre") {
        await tx.insert(achatsDistincts).values({ entrepriseId: ctx.entrepriseId, factureId: porteurId, autreId, ditPar: ctx.utilisateurId }).onConflictDoNothing();
        return { ok: true as const };
      }
      const retire = achatARetirer(porteur, autre, new Map(deux.map((a) => [a.id, etats.get(a.id)!.tenu])));
      if (retire === null) return { ok: false as const, raison: "Une ligne de banque paie chacun des deux : ce sont deux achats." };
      const garde = retire.id === porteurId ? autre : porteur;
      const place = etats.get(garde.id)!;
      const paye = paiementQuiPasse(place.placer, etats.get(retire.id)!.placer, { fige: place.fige, peutAttendre: garde.peutAttendre, maintenant: new Date() });
      if (paye) {
        await tx
          .update(achatsTva)
          .set({ moyenPaiement: paye.moyen, aPayer: paye.aPayer, payeLe: paye.regle?.jour ?? null, payeNoteLe: paye.regle?.saisiLe ?? null })
          .where(eq(achatsTva.id, garde.id));
      }
      const photo = !place.fige && garde.photoCle === null && retire.photoCle !== null ? { photoCle: retire.photoCle, photoNetteCle: retire.photoNetteCle, lignesImprimees: retire.lignesImprimees } : null;
      if (photo) await tx.update(achatsTva).set({ photoCle: null, photoNetteCle: null }).where(eq(achatsTva.id, retire.id));
      // Une facture qui restait à payer ne change pas quand on dit son paiement
      // (`noterLaFacturePayee`) ; un achat muet, ou sans photo, si.
      if (photo || (paye && !resteAPayer(place.placer))) await retoucher(tx, place, garde.id, photo ?? {});
      await retirerLAchat(tx, retire.id);
      return { ok: true as const };
    })
  );
}
