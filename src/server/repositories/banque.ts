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
import { acomptesQueLaBanqueAttend, lireLeMoyenTouche, type MoyenPropose, type ReglementPourLaBanque } from "../../lib/acomptes-facture";
import { jourIso } from "../../lib/jour";
import { refusDuVirementConfirme, type AcompteRecuParLaBanque } from "../../lib/virement-en-mots";
import { moyenDuLibelle, type AcompteARapprocher } from "../../lib/rapprochement-bancaire";
import { arretQuiRange, reglementSaisiLe, type Arret } from "../../lib/pour-mon-comptable";
import { ligneEnAttente, relieeApresLArret } from "../../lib/ecritures-correctives";
import { LIGNE_ARRETEE, estFigee, ligneDuVirement, lireLesArrets } from "./dossiers-comptables";
import { lireLesCorrections } from "./ecritures-correctives";
import { lireLesDevisQuiFontFoi } from "./devis";
import {
  cocherAcompteDans,
  factureEnBrouillon,
  lireReglements,
  noterAcompteDuDevisDans,
  noterPaiementDans,
  retirerPaiementDans,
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
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, lireLaLiaison);
}

/** La liaison, dans une transaction dont l'entreprise est DÉJÀ posée. */
export async function lireLaLiaison(tx: DbOrTx): Promise<LiaisonEnregistree | null> {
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
/** `moyenAToucher` : la banque ne dit pas comment il a payé, l'écran ouvre ses quatre tuiles. */
export type ResultatReponse = { ok: true; paiementId?: string; rattache?: boolean } | { ok: false; raison: string; moyenAToucher?: true };

/**
 * « Oui » : ce virement paie cette facture.
 *
 * **Le règlement et la réponse s'écrivent dans la MÊME transaction**, ou pas
 * du tout. Le virement est verrouillé d'abord : deux appuis — l'accueil et Ma
 * TVA ouverts sur deux téléphones — ne noteront jamais deux paiements.
 *
 * Le montant à noter est décidé par l'appelant (`montantANoter`), qui a
 * revalidé la proposition contre les factures du moment : ici, on écrit.
 * `touche` : le moyen qu'il a touché, quand la banque ne l'écrit pas
 * (`moyenDuVirement`).
 */
export async function confirmerVirement(
  ctx: Ctx,
  virementId: string,
  factureId: string,
  montant: string,
  touche: MoyenPropose | null = null
): Promise<ResultatReponse> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [v] = await tx.select().from(virementsRecus).where(eq(virementsRecus.id, virementId)).for("update");
    if (!v) return { ok: false as const, raison: "Ce virement est introuvable." };
    if (v.etat !== "nouveau") return { ok: false as const, raison: "Vous avez déjà répondu pour ce virement." };
    const fige = await refusDuOuiApresLArret(tx, v);
    if (fige) return { ok: false as const, raison: fige };
    return confirmerDans(tx, ctx, v, factureId, montant, touche);
  });
}

/**
 * UN « OUI » SUR UNE LIGNE QU'UN DOSSIER ARRÊTÉ A FIGÉE (`estFigee`) ne passe
 * que si son argent attend au compte d'attente : l'annulation du règlement
 * qu'elle apportait l'y a mis (`ligneEnAttente`, migration 0252). Sinon
 * l'arrêté l'a rangée autrement (un motif, une autre facture), et la relier
 * écrirait au dossier suivant un encaissement que la banque ne porte pas.
 * Toutes les portes du « oui » passent ici (`git grep -n 'etat: "confirme"'
 * -- src/server` : quatre) : l'accueil et la ligne du dossier
 * (`confirmerDans`, `relierAuReglement`), la remise du Check up, l'acompte.
 * La quatrième, « Remettre », relie de nouveau le virement que son retrait a
 * rendu (`virementQuiApportait`) : son argent l'attend déjà.
 */
async function refusDuOuiApresLArret(tx: DbOrTx, v: Pick<typeof virementsRecus.$inferSelect, "id" | "cle">): Promise<string | null> {
  const ligne = await ligneDuVirement(tx, v.cle);
  if (!ligne || !(await estFigee(tx, ligne))) return null;
  return ligneEnAttente(await lireLesCorrections(tx), v.id) ? null : LIGNE_ARRETEE;
}

/**
 * Relier une ligne d'un dossier arrêté à un règlement qu'un dossier arrêté a
 * déjà rangé : l'un et l'autre sont écrits, chacun de son côté, et rien ne
 * ferait passer l'argent de l'un à l'autre. Le règlement se retire d'abord
 * (son annulation le reprend), puis la ligne reçoit sa réponse.
 */
async function refusDuReglementRangeSurLaLigne(tx: DbOrTx, v: Pick<typeof virementsRecus.$inferSelect, "cle">, reglementId: string): Promise<string | null> {
  const ligne = await ligneDuVirement(tx, v.cle);
  if (!ligne) return null;
  const arrets = await lireLesArrets(tx);
  if (arretQuiRange(arrets, ligne.jour, ligne.createdAt) === null) return null;
  if (!(await reglementRange(tx, arrets, reglementId))) return null;
  return "Ce règlement et cette ligne sont tous deux dans un dossier arrêté. Retirez d'abord le règlement, puis répondez à la ligne.";
}

/** Un dossier arrêté a rangé ce règlement : il l'a écrit, par sa ligne ou par son moyen. */
async function reglementRange(tx: DbOrTx, arrets: readonly Arret[], reglementId: string): Promise<boolean> {
  const [r] = await tx
    .select({ date: paiementsFacture.datePaiement, createdAt: paiementsFacture.createdAt, emiseLe: factures.emiseLe, tva: paiementsFacture.tvaDeLAcompte })
    .from(paiementsFacture)
    .leftJoin(factures, eq(factures.id, paiementsFacture.factureId))
    .where(eq(paiementsFacture.id, reglementId));
  return r !== undefined && arretQuiRange(arrets, r.date, reglementSaisiLe(r.createdAt, r.emiseLe, r.tva !== null)) !== null;
}

/**
 * Le lien d'une ligne rangée au règlement qu'un « oui » lui a relié, porté par
 * un dossier arrêté : celui de la ligne, s'il y était à son arrêt ; ou celui
 * du règlement, qui l'a fait entrer par l'attente (`ligneDuReglement`), et
 * qu'une nouvelle réponse viderait deux fois.
 */
async function lienPorteParUnArrete(tx: DbOrTx, ligne: { jour: string; createdAt: Date }, v: Pick<typeof virementsRecus.$inferSelect, "paiementId" | "reponduAt">): Promise<boolean> {
  const arrets = await lireLesArrets(tx);
  if (!relieeApresLArret(arretQuiRange(arrets, ligne.jour, ligne.createdAt), v.reponduAt)) return true;
  return v.paiementId !== null && (await reglementRange(tx, arrets, v.paiementId));
}

/**
 * LE MOYEN D'UN RÈGLEMENT APPORTÉ PAR LA BANQUE — sa planche du 19 décembre
 * 2026, devant une remise de chèque notée « virement » : *« il faut qu'il soit
 * noté en tant que chèque »*. Celui qu'il a touché, sinon celui que la banque
 * écrit dans son libellé ; ni l'un ni l'autre, le « oui » se refuse et le
 * demande (sa règle du 22 décembre 2026 : rien n'entre au dossier sans son
 * mode de paiement). **Le toucher d'abord** : chaque
 * écran lui montre d'abord celui du libellé (l'accueil n'ouvre ses tuiles que
 * sur un libellé muet, « Payé par » de Ma TVA part de lui), si bien qu'un
 * moyen touché est un moyen qu'il a vu et choisi.
 */
function moyenDuVirement(v: Pick<typeof virementsRecus.$inferSelect, "libelle">, touche: MoyenPropose | null): { ok: true; moyen: MoyenPropose } | { ok: false; raison: string; moyenAToucher: true } {
  const lu = lireLeMoyenTouche(touche ?? moyenDuLibelle(v.libelle));
  return lu.ok ? lu : { ...lu, moyenAToucher: true };
}

/** Une ligne de la banque apporte un règlement quand son « oui » est confirmé. */
const REMIS = eq(virementsRecus.etat, "confirme");

/**
 * Les règlements notés qu'aucune ligne de la banque n'apporte encore : ce
 * qu'une remise peut venir payer (`remisesDesReglements`). Un acompte noté
 * sur son chantier, avant sa facture (migration 0238), en est : son chèque se
 * remet comme un autre. Les espèces n'en sont jamais : elles se déposent par
 * la caisse (« Espèces déposées »), une liasse pour plusieurs règlements.
 */
const sansRemise = (tx: DbOrTx) =>
  and(
    or(isNull(paiementsFacture.moyen), ne(paiementsFacture.moyen, "especes")),
    notExists(tx.select({ id: virementsRecus.id }).from(virementsRecus).where(and(eq(virementsRecus.paiementId, paiementsFacture.id), REMIS)))
  );

/**
 * Les règlements qu'une ligne de la banque apporte, d'où qu'elle soit : eux
 * entrent par elle. Avec la ligne elle-même, son jour, sa saisie et son
 * virement, quand elle est au relevé : rangée dans un dossier arrêté, elle y
 * a déjà écrit sa part (`entreeDuReglement`).
 */
export async function reglementsRemis(tx: DbOrTx): Promise<Map<string, LigneDuRemis | null>> {
  const remis = await tx
    .select({ id: virementsRecus.paiementId, virementId: virementsRecus.id, relieeLe: virementsRecus.reponduAt, jour: mouvementsBancaires.jour, saisiLe: mouvementsBancaires.createdAt })
    .from(virementsRecus)
    .leftJoin(mouvementsBancaires, and(eq(mouvementsBancaires.entrepriseId, virementsRecus.entrepriseId), eq(mouvementsBancaires.cle, virementsRecus.cle)))
    .where(and(REMIS, isNotNull(virementsRecus.paiementId)));
  return new Map(
    remis.flatMap((r) => (r.id ? [[r.id, r.jour !== null && r.saisiLe !== null ? { jour: r.jour, saisiLe: r.saisiLe, virementId: r.virementId, relieeLe: r.relieeLe } : null] as const] : []))
  );
}

/** La ligne qui apporte un règlement : son jour, sa saisie, le virement qui la relie, et quand. */
export type LigneDuRemis = { jour: string; saisiLe: Date; virementId: string; relieeLe: Date | null };

/** `reglementsRemis`, pour le dossier qu'il compose. */
export async function lignesDesReglements(ctx: Ctx): Promise<Map<string, LigneDuRemis | null>> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, reglementsRemis);
}

export async function reglementsARemettre(ctx: Ctx): Promise<{ id: string; factureId: string | null; date: string; montant: string }[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ id: paiementsFacture.id, factureId: paiementsFacture.factureId, date: paiementsFacture.datePaiement, montant: paiementsFacture.montant })
      .from(paiementsFacture)
      .where(sansRemise(tx))
  );
}

/**
 * Le « oui » qui relie la ligne au règlement déjà noté, dans une transaction
 * DÉJÀ ouverte où le virement est verrouillé. Noté sur son chantier, il n'a
 * pas encore de facture : elle viendra en naissant (`porterLesAcomptesNotes`).
 */
async function relierAuReglement(
  tx: DbOrTx,
  v: typeof virementsRecus.$inferSelect,
  r: { id: string; factureId: string | null }
): Promise<ResultatReponse> {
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
  montant: string,
  touche: MoyenPropose | null
): Promise<ResultatReponse> {
  const [deja] = await tx
    .select({ id: paiementsFacture.id, factureId: paiementsFacture.factureId })
    .from(paiementsFacture)
    .where(and(eq(paiementsFacture.factureId, factureId), eq(paiementsFacture.montant, v.montant), lte(paiementsFacture.datePaiement, v.jour), sansRemise(tx)))
    .orderBy(asc(paiementsFacture.datePaiement), asc(paiementsFacture.createdAt))
    .limit(1);
  if (deja) {
    const range = await refusDuReglementRangeSurLaLigne(tx, v, deja.id);
    if (range) return { ok: false as const, raison: range };
    return relierAuReglement(tx, v, { id: deja.id, factureId });
  }

  const lu = moyenDuVirement(v, touche);
  if (!lu.ok) return lu;
  const note = await noterPaiementDans(tx, ctx, factureId, {
    date: v.jour,
    montant,
    moyen: lu.moyen,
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
 * facture quand même. Le moyen est celui que la ligne écrit, sinon celui
 * qu'il touche sur les mêmes tuiles que l'accueil (`moyenDuVirement`).
 */
export async function confirmerLaLigneRecue(
  ctx: Ctx,
  mouvementId: string,
  factureId: string,
  montant: string,
  touche: MoyenPropose | null = null
): Promise<ResultatReponse> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const v = await virementDeLaLigne(tx, ctx, mouvementId);
    if (!v.ok) return v;
    return confirmerDans(tx, ctx, v.virement, factureId, montant, touche);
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
  if (v.etat === "confirme") return { ok: false as const, raison: await refusDuVirementRange(tx, v) };
  const fige = await refusDuOuiApresLArret(tx, v);
  if (fige) return { ok: false as const, raison: fige };
  return { ok: true as const, virement: v };
}

/**
 * Le refus d'un virement déjà rangé par un « oui » : ce qu'il paie, et si
 * l'acompte qu'il apporte a figé sa TVA (il se justifie alors lui-même). Une
 * seule lecture pour la ligne reçue et pour le motif (`refusDuOui`).
 */
export async function refusDuVirementRange(tx: DbOrTx, v: Pick<typeof virementsRecus.$inferSelect, "factureId" | "paiementId">): Promise<string> {
  const [p] = v.paiementId
    ? await tx.select({ tva: paiementsFacture.tvaDeLAcompte }).from(paiementsFacture).where(eq(paiementsFacture.id, v.paiementId)).limit(1)
    : [];
  return refusDuVirementConfirme({ factureId: v.factureId, acompteFige: Boolean(p?.tva) });
}

/**
 * Le Check up relie une remise au règlement déjà noté qu'elle apporte
 * (`remisesDesReglements`), sur une facture ou sur son chantier. Revérifié
 * ici, sous verrou : le règlement peut avoir été relié ou retiré entre la
 * lecture et l'écriture.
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
    if (!r) return { ok: false as const, raison: "Ce règlement est déjà apporté par une autre ligne." };
    const range = await refusDuReglementRangeSurLaLigne(tx, v.virement, r.id);
    if (range) return { ok: false as const, raison: range };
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
 *
 * Sur une ligne qu'un dossier arrêté a figée, la réponse défaite doit laisser
 * une question à laquelle on peut répondre : son argent attend au 471
 * (`refusDuOuiApresLArret`). Un « oui » qui avait noté son règlement l'y met,
 * en le retirant : son annulation au dossier suivant (`retirerPaiementDans`).
 * Un règlement relié ne s'en détache plus quand un dossier arrêté porte le
 * lien (`lienPorteParUnArrete`) ; relié depuis, au dossier en cours, il s'en
 * détache, et la ligne attend de nouveau sa réponse. Un « non » ne se défait
 * que si l'attente est là.
 */
export async function defaireReponse(ctx: Ctx, virementId: string): Promise<ResultatReponse> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [v] = await tx.select().from(virementsRecus).where(eq(virementsRecus.id, virementId)).for("update");
    if (!v) return { ok: false as const, raison: "Ce virement est introuvable." };
    if (v.etat === "nouveau") return { ok: true as const };
    if (v.rattache) {
      const ligne = await ligneDuVirement(tx, v.cle);
      if (ligne && (await estFigee(tx, ligne)) && (await lienPorteParUnArrete(tx, ligne, v))) return { ok: false as const, raison: LIGNE_ARRETEE };
    } else if (!v.paiementId) {
      const fige = await refusDuOuiApresLArret(tx, v);
      if (fige) return { ok: false as const, raison: fige };
    }
    if (v.paiementId && !v.rattache) {
      const refus = await retirerPaiementDans(tx, ctx, v.paiementId);
      if (refus) return { ok: false as const, raison: refus };
    }
    // Retiré, le règlement a déjà rendu son virement, en base
    // (`reglement_parti_rend_son_virement`, migrations 0238 et 0252) ; gardé
    // (relié) ou sans règlement, c'est ici qu'il le rend.
    await tx
      .update(virementsRecus)
      .set({ etat: "nouveau", factureId: null, paiementId: null, rattache: false, reponduAt: null })
      .where(eq(virementsRecus.id, virementId));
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
    const lesDevis = await tx
      .select({
        id: devis.id,
        numero: devis.numeroCommercial,
        clientNom: devis.clientNom,
        clientCivilite: devis.clientCivilite,
        totalTtc: devis.totalTtc,
        envoyeLe: devis.envoyeLe,
      })
      .from(devis)
      .where(inArray(devis.id, devisIds));
    const lesAcomptes = await tx
      .select({ id: acomptesDevis.id, devisId: acomptesDevis.devisId, rang: acomptesDevis.rang, tauxCumule: acomptesDevis.tauxCumule, moment: acomptesDevis.moment })
      .from(acomptesDevis)
      .where(inArray(acomptesDevis.devisId, devisIds))
      .orderBy(asc(acomptesDevis.rang));
    // Les acomptes notés sur leur chantier avant la facture (migration 0238), à
    // la main ou par la banque, et les règlements des brouillons : ceux
    // qu'aucune ligne n'apporte encore attendent la leur (la règle de la remise).
    const brouillons = [...parChantier.values()].flatMap((c) => (c.factureId ? [c.factureId] : []));
    const notes = await tx
      .select()
      .from(paiementsFacture)
      .where(and(inArray(paiementsFacture.chantierId, chantierIds), isNull(paiementsFacture.factureId)))
      .orderBy(asc(paiementsFacture.datePaiement), asc(paiementsFacture.createdAt));
    const sansLigne = new Set(
      (
        await tx
          .select({ id: paiementsFacture.id })
          .from(paiementsFacture)
          .where(
            and(
              or(inArray(paiementsFacture.factureId, brouillons), and(inArray(paiementsFacture.chantierId, chantierIds), isNull(paiementsFacture.factureId))),
              sansRemise(tx)
            )
          )
      ).map((p) => p.id)
    );

    const attendus: AcompteARapprocher[] = [];
    for (const [chantierId, { devisId, factureId }] of parChantier) {
      const d = lesDevis.find((x) => x.id === devisId);
      // Un devis parti sans date d'envoi n'a pas de jour avant lequel aucun virement ne peut le payer.
      if (!d?.envoyeLe) continue;
      const acomptes = lesAcomptes.filter((a) => a.devisId === devisId);
      const promesse = { acomptes: acomptes.map((a) => ({ rang: a.rang, tauxCumule: a.tauxCumule, moment: a.moment })), totalTtc: d.totalTtc };

      let totalTtc: string = d.totalTtc;
      const reglements: ReglementPourLaBanque[] = [];
      if (factureId) {
        const garde = await factureEnBrouillon(tx, factureId);
        if (!garde.ok) continue;
        totalTtc = garde.facture.totalTtc;
        for (const g of await lireReglements(tx, factureId)) reglements.push({ ...g, attendSaLigne: sansLigne.has(g.id), surLeChantier: false });
      }
      for (const n of notes) {
        if (n.chantierId !== chantierId) continue;
        reglements.push({
          id: n.id,
          date: n.datePaiement,
          montant: n.montant,
          moyen: n.moyen,
          acompteRang: n.acompteRang,
          solde: n.solde,
          libelle: n.libelle,
          attendSaLigne: sansLigne.has(n.id),
          surLeChantier: true,
        });
      }

      for (const attendu of acomptesQueLaBanqueAttend(promesse, totalTtc, reglements)) {
        const commun = {
          devisId,
          numero: d.numero,
          clientNom: d.clientNom,
          clientCivilite: d.clientCivilite,
          reste: attendu.attendu,
          nom: attendu.nom,
          rang: attendu.rang,
        };
        if (attendu.dejaNote) {
          // Déjà noté : la ligne s'y relie, elle ne le précède pas.
          attendus.push({ ...commun, id: attendu.dejaNote.id, dateEmission: attendu.dejaNote.jour, dejaNote: attendu.dejaNote });
          continue;
        }
        const acompte = acomptes.find((a) => a.rang === attendu.rang);
        if (!acompte) continue;
        attendus.push({ ...commun, id: acompte.id, dateEmission: jourIso(d.envoyeLe), dejaNote: null });
      }
    }
    return attendus;
  });
}

/** `sur` : où l'acompte est noté ; `moyen` : celui du règlement, pour la phrase de la carte (`faitPourLAcompte`). */
export type ResultatAcompte = ({ ok: true } & AcompteRecuParLaBanque) | { ok: false; raison: string };

/**
 * « Oui » : ce virement est cet acompte du devis.
 *
 * Trois cas, une transaction. **Déjà noté** (au planning, ou coché sur la
 * facture), la ligne s'y relie et rien de plus n'est reçu. La facture en
 * brouillon existe : l'acompte s'y coche par la même porte que le rond
 * (`cocherAcompteDans`). Elle n'existe pas encore : **il est noté sur son
 * chantier, par la même porte que « Noter un acompte »**
 * (`noterAcompteDuDevisDans`, sa planche du 19 décembre 2026), et la facture
 * le prendra en naissant (`porterLesAcomptesNotes`). Un seul chemin avant la
 * facture : la liste du planning le montre, et « Annuler » le retire.
 *
 * Le moyen est celui que la banque écrit, sinon celui qu'il a touché
 * (`moyenDuVirement`).
 *
 * **Le chantier est verrouillé d'abord.** La facture qui naît
 * (`terminerChantier`) prend aussi sa ligne, par sa clé étrangère, et les deux
 * verrous ne passent pas ensemble : le « oui » et la facture passent l'un
 * après l'autre, et le second voit le premier. Sa facture se lit donc ici,
 * jamais sur ce que l'écran avait calculé. Deux virements acceptés sur deux
 * téléphones ne recevront pas deux fois le même acompte : le second voit le
 * premier, noté sous le même verrou.
 */
export async function confirmerAcompte(
  ctx: Ctx,
  virementId: string,
  acompte: Pick<AcompteARapprocher, "id" | "rang" | "dejaNote">,
  touche: MoyenPropose | null = null
): Promise<ResultatAcompte> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const chantierId = await chantierDeLAcompte(tx, acompte);
    if (!chantierId) return { ok: false as const, raison: "Cet acompte n'existe plus." };
    await tx.select({ id: chantiers.id }).from(chantiers).where(eq(chantiers.id, chantierId)).for("update");
    const [v] = await tx.select().from(virementsRecus).where(eq(virementsRecus.id, virementId)).for("update");
    if (!v) return { ok: false as const, raison: "Ce virement est introuvable." };
    if (v.etat !== "nouveau") return { ok: false as const, raison: "Vous avez déjà répondu pour ce virement." };
    const fige = await refusDuOuiApresLArret(tx, v);
    if (fige) return { ok: false as const, raison: fige };

    if (acompte.dejaNote) {
      const [r] = await tx
        .select({ id: paiementsFacture.id, factureId: paiementsFacture.factureId, montant: paiementsFacture.montant, moyen: paiementsFacture.moyen })
        .from(paiementsFacture)
        .where(and(eq(paiementsFacture.id, acompte.dejaNote.id), sansRemise(tx)))
        .for("update");
      if (!r) return { ok: false as const, raison: "Cet acompte est déjà apporté par une autre ligne." };
      const range = await refusDuReglementRangeSurLaLigne(tx, v, r.id);
      if (range) return { ok: false as const, raison: range };
      // Relié, le règlement noté garde son montant : la ligne doit apporter
      // exactement celui-là, sinon le relevé justifierait une somme par une autre.
      if (r.montant !== v.montant) {
        return {
          ok: false as const,
          raison: r.factureId
            ? "Cet acompte est coché pour un autre montant. Corrigez-le sur la facture."
            : "Cet acompte est noté pour un autre montant. Corrigez-le sur son chantier.",
        };
      }
      const relie = await relierAuReglement(tx, v, r);
      if (!relie.ok) return relie;
      return { ok: true as const, sur: r.factureId ? ("facture" as const) : ("chantier" as const), rattache: true, moyen: r.moyen };
    }

    if (acompte.rang === null) return { ok: false as const, raison: "Cet acompte n'existe plus." };
    const lu = moyenDuVirement(v, touche);
    if (!lu.ok) return lu;
    const { moyen } = lu;
    const recu = { date: v.jour, moyen, montant: v.montant, note: noteDuVirement(v) };
    const [facture] = await tx.select({ id: factures.id }).from(factures).where(eq(factures.chantierId, chantierId)).limit(1);
    const pose = facture
      ? await cocherAcompteDans(tx, ctx, facture.id, acompte.rang, { ...recu, origine: "banque" })
      : await noterAcompteDuDevisDans(tx, ctx, chantierId, acompte.rang, recu);
    if (!pose.ok) return pose;
    await tx
      .update(virementsRecus)
      .set({ etat: "confirme", factureId: facture?.id ?? null, paiementId: pose.id, reponduAt: new Date() })
      .where(eq(virementsRecus.id, v.id));
    return { ok: true as const, sur: facture ? ("facture" as const) : ("chantier" as const), rattache: false, moyen };
  });
}

/**
 * Le chantier de l'acompte : celui de son devis, ou celui où le règlement
 * déjà noté attend (sur son chantier, ou sur la facture du chantier).
 */
async function chantierDeLAcompte(tx: DbOrTx, acompte: Pick<AcompteARapprocher, "id" | "dejaNote">): Promise<string | null> {
  if (acompte.dejaNote) {
    const [r] = await tx
      .select({ chantierId: paiementsFacture.chantierId, deSaFacture: factures.chantierId })
      .from(paiementsFacture)
      .leftJoin(factures, eq(factures.id, paiementsFacture.factureId))
      .where(eq(paiementsFacture.id, acompte.dejaNote.id));
    return r?.chantierId ?? r?.deSaFacture ?? null;
  }
  const [sien] = await tx
    .select({ chantierId: devis.chantierId })
    .from(acomptesDevis)
    .innerJoin(devis, eq(devis.id, acomptesDevis.devisId))
    .where(eq(acomptesDevis.id, acompte.id));
  return sien?.chantierId ?? null;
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
