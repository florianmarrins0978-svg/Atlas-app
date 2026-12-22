import type { LigneImprimee } from "@/lib/ticket-imprime";
import { cleDuDossier } from "@/lib/cle-de-stockage";
import { and, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { achatsDistincts, achatsTva, entreprises, fichiersAPurger, mouvementsBancaires } from "../db/schema";
import { achatARetirer, paiementDAbord, porteLaQuestion, questionDeDouble, sontEnDouble, type QuestionDeDouble } from "@/lib/achat-en-double";
import { achatTenu, ouLAchatEstEcrit, paiementADire, payeParADemander, ticketRange } from "@/lib/achats-par-la-piece";
import { fenetreDuDossierRange, ligneFigee } from "@/lib/pour-mon-comptable";
import { lireLesArrets, verdictDeLEntree } from "./dossiers-comptables";
import { aPlacer, lignesDesTickets, lireLesTickets, questionsDesTickets, ticketDeLaLigne } from "./pour-mon-comptable";
import type { Ctx } from "./context";
import type { MoyenPropose } from "@/lib/acomptes-facture";
import { categoriesDuSens, type CleCompta } from "@/lib/categories-comptables";
import {
  achatAutoliquide,
  type achatDeLaFacture,
  nomDeFournisseur,
  PAIEMENT_A_DIRE,
  recuperation,
  type NatureAchat,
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
  /** « Payé par » (migration 0250) ; absent : non dit. */
  moyenPaiement?: MoyenPropose | null;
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
  let auto: { tvaAutoliquidee: number; tvaRecuperee: number } | null = null;
  if (data.autoliquidation) {
    const [e] = await tx.select({ regimeTva: entreprises.regimeTva }).from(entreprises).where(eq(entreprises.id, ctx.entrepriseId)).limit(1);
    auto = achatAutoliquide({ baseHt: data.totalTtc ?? null, taux: data.autoliquidation, franchise: e?.regimeTva === "franchise" });
    // L'action refuse avant d'arriver ici un hors taxe vide : ce cas n'a pas
    // d'écran, il se dit fort plutôt que d'enregistrer une TVA nulle.
    if (!auto) throw new Error("Un achat autoliquidé sans montant hors taxe lisible.");
  }
  return {
    dateAchat: data.dateAchat,
    fournisseur: data.fournisseur.trim(),
    // Les `numeric` se posent en chaînes : un nombre flottant recollé par
    // le pilote perdrait des centimes sur les grands montants.
    totalTtc: data.totalTtc === null || data.totalTtc === undefined ? null : data.totalTtc.toFixed(2),
    tauxTva: auto ? (data.autoliquidation as number).toFixed(2) : data.tauxTva === null || data.tauxTva === undefined ? null : data.tauxTva.toFixed(2),
    // Une facture autoliquidée ne porte aucune TVA payée au fournisseur.
    tvaTicket: auto ? "0.00" : data.tvaTicket.toFixed(2),
    tvaDeductible: (auto ? auto.tvaRecuperee : tvaRecuperee).toFixed(2),
    autoliquidation: auto !== null,
    tvaAutoliquidee: auto ? auto.tvaAutoliquidee.toFixed(2) : null,
    nature: data.nature,
    vehicule,
    repas,
    avecQui,
    pourquoi,
    justificatif,
    moyenPaiement: data.moyenPaiement ?? null,
  };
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
  const [row] = await tx
    .insert(achatsTva)
    .values({
      entrepriseId: ctx.entrepriseId,
      ...(await chiffresDeLAchat(tx, ctx, data)),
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
 * - `range` (`ticketRange`) : un dossier rangé le porte, il ne s'efface plus ;
 * - `tenu` (`achatTenu`) : rangé, ou payé par une ligne de banque ;
 * - `aDire` (`paiementADire`) : son paiement manque pour entrer au dossier ;
 * - `fige` : l'achat qu'un dossier arrêté a écrit ne change plus, **sauf si
 *   son comptable l'y a rejeté** — la règle d'une ligne (`ligneFigee`), sur
 *   l'entrée qu'il a vérifiée, le ticket ou sa ligne. `ecrit` dit cette
 *   entrée, pour que la correction la lui rende « corrigée ».
 */
async function etatDesTickets(tx: DbOrTx, tickets: readonly (typeof achatsTva.$inferSelect)[]) {
  const lignes = await lignesDesTickets(tx, tickets.map((t) => t.id));
  const arrets = await lireLesArrets(tx);
  const fenetreDe = (a: (typeof arrets)[number]) => fenetreDuDossierRange(a, arrets);
  const etat = async (t: (typeof tickets)[number]) => {
    const placer = aPlacer(ticketDeLaLigne(t), lignes.get(t.id) ?? null);
    const ecrit = ouLAchatEstEcrit(placer, arrets, fenetreDe);
    const verdict = ecrit ? await verdictDeLEntree(tx, ecrit.arret.id, ecrit.vise === "ticket" ? { achatId: t.id } : { mouvementId: ecrit.ligne.id }) : null;
    return {
      placer,
      range: ticketRange(placer, arrets, fenetreDe),
      tenu: achatTenu(placer, arrets, fenetreDe),
      aDire: paiementADire(placer, arrets, fenetreDe),
      fige: ecrit !== null && ligneFigee(true, verdict),
      ecrit,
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

/**
 * Retrait réversible — la ligne reste, marquée.
 *
 * Refusé quand rien n'a bougé : c'est ce que voit une autre entreprise qui
 * tenterait le geste, la RLS filtrant sans lever d'exception. L'écran doit
 * pouvoir remettre la ligne plutôt que la faire disparaître à tort
 * (`ARCHITECTURE.md` §48).
 *
 * **Un ticket rangé dans un dossier arrêté ne s'efface plus** (`etatDesTickets`).
 */
export async function supprimerAchatTva(ctx: Ctx, id: string): Promise<{ ok: true } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ticket] = await tx.select().from(achatsTva).where(and(eq(achatsTva.id, id), isNull(achatsTva.deletedAt))).for("update");
    if (!ticket) return { ok: false as const, raison: "Cet achat n'existe plus." };
    if ((await etatDuTicket(tx, ticket)).range) return { ok: false as const, raison: "Cet achat est dans un dossier arrêté. Il ne s'efface plus." };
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
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select()
      .from(achatsTva)
      .where(and(eq(achatsTva.id, id), isNull(achatsTva.deletedAt)));
    if (!ligne || ligne.nature !== "repas" || ligne.repas !== "affaires" || ligne.tvaTicket === null) {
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
    const [row] = await tx
      .update(achatsTva)
      .set({
        avecQui,
        pourquoi,
        justificatif: preuves.justificatif,
        tvaDeductible: tvaRecuperee.toFixed(2),
        updatedAt: new Date(),
      })
      .where(and(eq(achatsTva.id, id), isNull(achatsTva.deletedAt)))
      .returning();
    if (!row) return { ok: false as const, raison: "Ce repas n'a pas pu être complété." };
    await rendreCorrige(tx, place, row);
    return { ok: true as const, ligne: row };
  });
}

/**
 * Sa pièce a changé : la ligne qui l'a écrite au dossier revient à son
 * comptable « corrigée » (`etatDeVerification`). Un ticket entré seul le dit
 * par sa propre date de retouche ; une ligne qui n'a fait que le payer n'a
 * rien à revoir. Chaque retouche d'un achat passe ici.
 */
async function rendreCorrige(tx: DbOrTx, place: Awaited<ReturnType<typeof etatDuTicket>>, retouche: { updatedAt: Date }): Promise<void> {
  if (place.ecrit?.vise === "ligne") {
    await tx.update(mouvementsBancaires).set({ justifieLe: retouche.updatedAt }).where(eq(mouvementsBancaires.id, place.ecrit.ligne.id));
  }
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
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ticket] = await tx.select().from(achatsTva).where(and(eq(achatsTva.id, id), isNull(achatsTva.deletedAt))).for("update");
    if (!ticket) return { ok: false as const, raison: "Cet achat n'existe plus." };
    if (cle !== null && !categoriesDuSens("sortie").includes(cle)) return { ok: false as const, raison: "Cette catégorie va à l'argent qui entre." };
    const place = await etatDuTicket(tx, ticket);
    if (place.fige) return { ok: false as const, raison: ACHAT_ARRETE };
    const [row] = await tx.update(achatsTva).set({ categorieComptable: cle, updatedAt: new Date() }).where(eq(achatsTva.id, id)).returning();
    await rendreCorrige(tx, place, row!);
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
 * ligne de banque, ou déjà dit.
 */
export async function poserMoyenDuPaiement(ctx: Ctx, id: string, moyen: MoyenPropose): Promise<{ ok: true } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ticket] = await tx.select().from(achatsTva).where(and(eq(achatsTva.id, id), isNull(achatsTva.deletedAt))).for("update");
    if (!ticket) return { ok: false as const, raison: "Cet achat n'existe plus." };
    const etat = await etatDuTicket(tx, ticket);
    if (etat.fige) return { ok: false as const, raison: ACHAT_ARRETE };
    if (!payeParADemander(etat.placer, etat.fige)) return { ok: false as const, raison: "Son paiement est déjà dit." };
    const [row] = await tx.update(achatsTva).set({ moyenPaiement: moyen, updatedAt: new Date() }).where(eq(achatsTva.id, id)).returning();
    await rendreCorrige(tx, etat, row!);
    return { ok: true as const };
  });
}

/**
 * CORRIGER UN TICKET REJETÉ (son choix du 21 décembre 2026, planche
 * `appli/soignee/sans-banque-suite.html`, « Rejeter ») : la feuille de l'achat
 * se rouvre sur ce qu'il avait écrit, et ses chiffres se recalculent par la
 * même règle que sa création (`chiffresDeLAchat`). Figé par un dossier arrêté
 * sauf rejeté (`etatDesTickets`), et il revient alors « corrigé ». **Sa date
 * ne le fait changer de dossier dans aucun sens** : sorti de celui que son
 * comptable vérifie, il y laisserait un trou ; entré dans un dossier arrêté
 * qui ne l'a jamais écrit, il le changerait après coup. **Son paiement se dit
 * comme à l'ajout** (sa règle du 22 décembre 2026), sauf payé par sa ligne de
 * banque, qui le dit pour lui.
 */
export async function corrigerAchat(ctx: Ctx, id: string, data: ChiffresDeLAchat): Promise<{ ok: true } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ticket] = await tx.select().from(achatsTva).where(and(eq(achatsTva.id, id), isNull(achatsTva.deletedAt))).for("update");
    if (!ticket) return { ok: false as const, raison: "Cet achat n'existe plus." };
    const avant = await etatDuTicket(tx, ticket);
    if (avant.fige) return { ok: false as const, raison: ACHAT_ARRETE };
    const apres = await etatDuTicket(tx, { ...ticket, dateAchat: data.dateAchat });
    if ((apres.ecrit?.arret.id ?? null) !== (avant.ecrit?.arret.id ?? null)) {
      return { ok: false as const, raison: "À cette date, il changerait de dossier. Gardez une date du même dossier." };
    }
    if (!data.moyenPaiement && apres.placer.ligne === null) return { ok: false as const, raison: PAIEMENT_A_DIRE };
    const [row] = await tx
      .update(achatsTva)
      .set({ ...(await chiffresDeLAchat(tx, ctx, data)), updatedAt: new Date() })
      .where(eq(achatsTva.id, id))
      .returning();
    await rendreCorrige(tx, avant, row!);
    return { ok: true as const };
  });
}

/**
 * LA PHOTO D'UN TICKET DÉJÀ SAISI (même choix) : « Prendre le ticket en
 * photo » sous un ticket rejeté. Elle rejoint l'achat, qui revient « corrigé »
 * à son comptable ; ses chiffres ne bougent pas. Figé, sauf rejeté.
 */
export async function joindrePhotoAchat(ctx: Ctx, id: string, photo: { photoCle: string; photoNetteCle: string | null }): Promise<{ ok: true } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ticket] = await tx.select().from(achatsTva).where(and(eq(achatsTva.id, id), isNull(achatsTva.deletedAt))).for("update");
    if (!ticket) return { ok: false as const, raison: "Cet achat n'existe plus." };
    const etat = await etatDuTicket(tx, ticket);
    if (etat.fige) return { ok: false as const, raison: ACHAT_ARRETE };
    const [row] = await tx
      .update(achatsTva)
      .set({ photoCle: photo.photoCle, photoNetteCle: photo.photoNetteCle, updatedAt: new Date() })
      .where(eq(achatsTva.id, id))
      .returning();
    // L'ancienne photo n'est plus nommée par rien : elle part dans la file à
    // purger, comme l'audio d'une dictée refaite (`notes-vocales.ts`).
    const remplacees = [ticket.photoCle, ticket.photoNetteCle].filter((c): c is string => c !== null && c !== photo.photoCle && c !== photo.photoNetteCle);
    if (remplacees.length) await tx.insert(fichiersAPurger).values(remplacees.map((storageKey) => ({ storageKey })));
    await rendreCorrige(tx, etat, row!);
    return { ok: true as const };
  });
}

/** Ce que la feuille d'un ticket à corriger rouvre : ce qu'il avait écrit, tel qu'en base, et si sa ligne de banque le paie. */
export async function achatACorriger(ctx: Ctx, id: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [a] = await tx
      .select({
        id: achatsTva.id,
        dateAchat: achatsTva.dateAchat,
        fournisseur: achatsTva.fournisseur,
        totalTtc: achatsTva.totalTtc,
        tauxTva: achatsTva.tauxTva,
        tvaTicket: achatsTva.tvaTicket,
        nature: achatsTva.nature,
        vehicule: achatsTva.vehicule,
        repas: achatsTva.repas,
        avecQui: achatsTva.avecQui,
        pourquoi: achatsTva.pourquoi,
        justificatif: achatsTva.justificatif,
        autoliquidation: achatsTva.autoliquidation,
        moyenPaiement: achatsTva.moyenPaiement,
        photoCle: achatsTva.photoCle,
      })
      .from(achatsTva)
      .where(and(eq(achatsTva.id, id), isNull(achatsTva.deletedAt)));
    return a ? { ...a, payeParSaLigne: (await lignesDesTickets(tx, [a.id])).has(a.id) } : null;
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
 * « La même » retire l'un des deux (`achatARetirer`), et **celui qui reste
 * prend ce que l'autre disait et qu'il ne dit pas** : son paiement et sa photo.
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
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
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
    const ceuxQui = (dit: "aDire" | "tenu") => new Set(deux.filter((a) => etats.get(a.id)![dit]).map((a) => a.id));
    if (paiementDAbord({ porteur, autre }, ceuxQui("aDire"))) return { ok: false as const, raison: `Dites d'abord comment ${porteur.facture ? "elle a été payée" : "il a été payé"}.` };
    if (reponse === "une_autre") {
      await tx.insert(achatsDistincts).values({ entrepriseId: ctx.entrepriseId, factureId: porteurId, autreId, ditPar: ctx.utilisateurId }).onConflictDoNothing();
      return { ok: true as const };
    }
    const retire = achatARetirer(porteur, autre, ceuxQui("tenu"));
    if (retire === null) return { ok: false as const, raison: "Les deux sont déjà dans un dossier ou payés par la banque. Dites-le à votre comptable." };
    const garde = retire.id === porteurId ? autre : porteur;
    const place = etats.get(garde.id)!;
    const recus = {
      ...(payeParADemander(place.placer, place.fige) && retire.moyen ? { moyenPaiement: retire.moyen } : {}),
      ...(!place.fige && garde.photoCle === null && retire.photoCle !== null ? { photoCle: retire.photoCle, photoNetteCle: retire.photoNetteCle, lignesImprimees: retire.lignesImprimees } : {}),
    };
    if ("photoCle" in recus) await tx.update(achatsTva).set({ photoCle: null, photoNetteCle: null }).where(eq(achatsTva.id, retire.id));
    if (Object.keys(recus).length > 0) {
      const [row] = await tx.update(achatsTva).set({ ...recus, updatedAt: new Date() }).where(eq(achatsTva.id, garde.id)).returning();
      await rendreCorrige(tx, place, row!);
    }
    await retirerLAchat(tx, retire.id);
    return { ok: true as const };
  });
}
