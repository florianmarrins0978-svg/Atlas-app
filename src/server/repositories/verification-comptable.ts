import { and, desc, eq, inArray, isNull, max, sql } from "drizzle-orm";
import { db, type DbOrTx } from "../db/client";
import { withEntreprise } from "../db/with-entreprise";
import { achatsTva, attestationsComptable, entreprises, envoisComptable, rectifications, retoursComptable, verdictsComptable } from "../db/schema";
import { empreinteDuJeton, tirerUnJeton } from "../empreinte-du-code";
import {
  VALIDITE_LIEN_COMPTABLE_JOURS,
  avancementDeLaVerification,
  etatDeVerification,
  noteDuRejet,
  nomChezLeComptable,
  venteDeLaLigne,
  type VerdictDuComptable,
} from "@/lib/pour-mon-comptable";
import { attestationAJour, type Conclusion, type LigneAttestee, type SaisieLue } from "@/lib/attestation-comptable";
import type { AnnulationDuDossier } from "@/lib/annulations-au-registre";
import { cartesDuComptable, type CarteDuComptable } from "@/lib/cartes-du-comptable";
import type { ComptesDeLEntreprise } from "@/lib/categories-comptables";
import { courrielDuRetour } from "@/lib/retour-comptable";
import { venteDemandee } from "@/lib/acces-comptable";
import { fichierDuTicket, lireLesTickets, pieceDeLaLigne, type LigneDuReleve } from "./pour-mon-comptable";
import { instantDuDernierArret, lireFenetreDuDossier, lireLeDossierArrete, lireLesArrets, lireLesDossiersArretes, verdictVisant, type DossierArrete, type EntreeVisee, type PorteDuDossier } from "./dossiers-comptables";
import { ouvrirLeDossierDuCabinet } from "./acces-comptables";
import { clesDesVentes } from "./ventes-du-dossier";
import { lireLesComptes } from "./entreprises";
import { lireLesAnnulationsDuDossier } from "./annulations-du-dossier";
import { lireLesLignesACorriger, type LigneACorrigerDuDossier, type LigneRetiree } from "./lignes-a-corriger";
import { corrigeesQuiLeRefont } from "@/lib/rectifications";
import { lireLesRectifications } from "./rectifications";
import { avecVerification, idDuVerdict, lignesDuDossierRange, lignesVerifiees, verdictsDuDossier, type LignePourLeComptable } from "./lignes-verifiees";
import type { Ctx } from "./context";

/**
 * POUR MON COMPTABLE, LOT 4 — le comptable vérifie, par un lien privé
 * (migration 0145, écran 7 de `appli/pour-mon-comptable.html`).
 *
 * Le comptable n'a pas de compte. Comme le client devant son devis
 * (`envois-devis.ts`, `lireParJeton`), la transaction pose d'abord l'empreinte
 * de son jeton, qui ouvre SA ligne d'envoi et elle seule (politique dédiée),
 * puis l'entreprise lue sur cet envoi : le reste se lit sous l'isolation
 * ordinaire. Jamais une entreprise venue du navigateur.
 *
 * DEUX PORTES, UN SEUL GESTE (15 décembre 2026) : la comptable invitée vérifie
 * aussi depuis son espace, sans lien (`...AuCabinet`). Sa session ouvre SON
 * client, puis le dossier (`ouvrirLeDossierDuCabinet`). Ce qui suit la porte
 * est le même code pour les deux : les verdicts se rangent par dossier, et le
 * patron les lit au même endroit, quel que soit le chemin pris. Ses pièces se
 * lisent par la route de son espace (`pieceDuDossierAuCabinet`), qui sert déjà les
 * lignes d'un dossier arrêté.
 */

export type Refus = { ok: false; raison: string };

export type DossierPourLeComptable = {
  entreprise: string;
  du: string;
  au: string;
  envoyeLe: Date;
  annulations: AnnulationDuDossier[];
} & CeQuElleCorrige;

type CeQuElleCorrige = {
  lignes: LigneAVerifierDuDossier[];
  retirees: LigneRetiree[];
  comptes: ComptesDeLEntreprise;
  /** Ses fichiers ont quitté Cause : ils ne se refont plus. */
  sorti: boolean;
  /**
   * L'empreinte du PDF du dossier : l'attestation la cite, et la lie ainsi au
   * fichier exact. `null` : il se refait à la signature, avec les corrections
   * qui attendent.
   */
  empreinte: string | null;
};

/** Une ligne telle que la comptable la vérifie : son verdict, ce qu'elle écrit, et ce qui s'y corrige (`lireLesLignesACorriger`). */
export type LigneAVerifierDuDossier = LignePourLeComptable & { ecrite: LigneACorrigerDuDossier };

/** Un nouveau lien pour ce dossier. Le jeton n'est rendu qu'ici : la base n'en garde que l'empreinte. */
export async function creerLienComptable(ctx: Ctx, dossierId: string, maintenant: Date): Promise<{ ok: true; jeton: string } | Refus> {
  const jeton = tirerUnJeton();
  try {
    await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.insert(envoisComptable).values({
        entrepriseId: ctx.entrepriseId,
        dossierId,
        jetonEmpreinte: empreinteDuJeton(jeton),
        creePar: ctx.utilisateurId,
        expireLe: new Date(maintenant.getTime() + VALIDITE_LIEN_COMPTABLE_JOURS * 86_400_000),
      })
    );
  } catch (err) {
    // La clé double refuse un dossier d'une autre entreprise, ou inconnu.
    const e = err as { code?: string; cause?: { code?: string } };
    if ((e?.cause?.code ?? e?.code) === "23503") return { ok: false, raison: "Ce dossier n'existe pas." };
    throw err;
  }
  return { ok: true, jeton };
}

/**
 * Ouvre la transaction sur le dossier du jeton : l'envoi d'abord (par son
 * empreinte), puis son entreprise. Rien pour un jeton inconnu ou expiré.
 */
async function ouvrir(tx: DbOrTx, jeton: string, maintenant: Date) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(jeton)) return null;
  await tx.execute(sql`SELECT set_config('app.jeton_comptable', ${empreinteDuJeton(jeton)}, true)`);
  const [envoi] = await tx.select().from(envoisComptable).where(eq(envoisComptable.jetonEmpreinte, empreinteDuJeton(jeton))).limit(1);
  if (!envoi || envoi.expireLe.getTime() <= maintenant.getTime()) return null;
  await tx.execute(sql`SELECT set_config('app.entreprise_id', ${envoi.entrepriseId}, true)`);
  const dossier = await lireLeDossierArrete(tx, envoi.dossierId);
  if (!dossier) return null;
  return { envoi, dossier };
}

/** Le refus du lien qui ne s'ouvre plus : expiré, ou inventé. */
export const LIEN_FERME = "Ce lien n'est plus valable. Demandez-en un nouveau.";

/** Le lien s'envoie sans nom : ses corrections disent « votre comptable ». */
const COMPTABLE_DU_LIEN = "votre comptable";

/** La porte du lien. */
export const parLeLien =
  (jeton: string, maintenant: Date): PorteDuDossier =>
  (fn) =>
    db.transaction(async (tx) => {
      const ouvert = await ouvrir(tx, jeton, maintenant);
      return ouvert ? fn(tx, ouvert.dossier, { entrepriseId: ouvert.dossier.entrepriseId, utilisateurId: null, comptable: COMPTABLE_DU_LIEN }) : null;
    });

/** Ce que vise le verdict d'une entrée : sa ligne de banque, ou le ticket entré seul (0246). */
const entreeDe = (l: Pick<LigneDuReleve, "id" | "origine">): EntreeVisee => (l.origine === "banque" ? { mouvementId: l.id } : { achatId: l.id });

/**
 * Valider, rejeter, ou enlever le verdict (`null`) d'une entrée du dossier :
 * une ligne de banque, ou un ticket qu'il a écrit seul. L'entrée doit être
 * DANS le dossier : une porte ouverte sur lui n'ouvre pas le reste du relevé,
 * ni les autres tickets.
 */
export async function poserLeVerdict(
  tx: DbOrTx,
  dossier: DossierArrete,
  ligneId: string,
  verdict: VerdictDuComptable | null,
  note: string | null,
  maintenant: Date
): Promise<{ ok: true } | Refus> {
  const ligne = (await lignesDuDossierRange(tx, dossier)).find((l) => l.id === ligneId);
  if (!ligne) return { ok: false, raison: "Cette ligne n'est pas dans le dossier." };
  const entree = entreeDe(ligne);

  const avant = (await verdictsDuDossier(tx, dossier.id)).get(ligneId) ?? null;
  if (verdict === null) {
    await tx.delete(verdictsComptable).where(and(eq(verdictsComptable.dossierId, dossier.id), verdictVisant(entree)));
    return { ok: true };
  }
  const etatAvant = etatDeVerification(avant, ligne.justifieLe);
  const valeurs = {
    verdict,
    note: verdict === "rejete" ? noteDuRejet(note) : null,
    avaitValide: verdict === "rejete" && (etatAvant.etat === "valide" || (etatAvant.etat === "rejete" && etatAvant.avaitValide)),
    ligneJustifieeLe: ligne.justifieLe,
    poseLe: maintenant,
  };
  await tx
    .insert(verdictsComptable)
    .values({ entrepriseId: dossier.entrepriseId, dossierId: dossier.id, ...entree, ...valeurs })
    .onConflictDoUpdate({ target: [verdictsComptable.dossierId, "mouvementId" in entree ? verdictsComptable.mouvementId : verdictsComptable.achatId], set: valeurs });
  return { ok: true };
}

/** Les règlements qu'un dossier rangé annule : elle les lit, sans verdict (son choix du 22 décembre 2026). */
const annulationsDuDossierRange = async (tx: DbOrTx, dossier: DossierArrete) => lireLesAnnulationsDuDossier(tx, await lireFenetreDuDossier(tx, dossier));

/** Ses lignes avec ce qu'elles écrivent et ce qui s'y corrige, et celles qu'il a écrites et qui n'y sont plus. */
async function avecLeursCorrections(tx: DbOrTx, dossier: DossierArrete, lignes: readonly LignePourLeComptable[]): Promise<CeQuElleCorrige> {
  const lues = await lireLesLignesACorriger(tx, dossier, lignes);
  return {
    lignes: lignes.map((l) => ({ ...l, ecrite: lues.lignes.get(l.id)! })),
    retirees: lues.retirees,
    comptes: await lireLesComptes(tx, dossier.entrepriseId),
    sorti: dossier.sortiLe !== null,
    empreinte: dossier.sortiLe === null && corrigeesQuiLeRefont(dossier.id, await lireLesRectifications(tx)).length > 0 ? null : dossier.empreinte,
  };
}

/** Le dossier tel que le comptable le vérifie, ou rien. */
export async function dossierParJeton(jeton: string, maintenant: Date = new Date()): Promise<DossierPourLeComptable | null> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrir(tx, jeton, maintenant);
    if (!ouvert) return null;
    const { envoi, dossier } = ouvert;
    const [ent] = await tx.select({ nom: entreprises.nom }).from(entreprises).where(eq(entreprises.id, envoi.entrepriseId)).limit(1);
    return {
      entreprise: ent?.nom ?? "",
      du: dossier.du,
      au: dossier.au,
      envoyeLe: envoi.creeLe,
      ...(await avecLeursCorrections(tx, dossier, await lignesVerifiees(tx, dossier))),
      annulations: await annulationsDuDossierRange(tx, dossier),
    };
  });
}

/** Le verdict d'une entrée, par le lien (`poserLeVerdict`) : un jeton n'ouvre que son dossier. */
export async function poserVerdictParJeton(
  jeton: string,
  ligneId: string,
  verdict: VerdictDuComptable | null,
  note: string | null,
  maintenant: Date = new Date()
): Promise<{ ok: true } | Refus> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrir(tx, jeton, maintenant);
    if (!ouvert) return { ok: false as const, raison: LIEN_FERME };
    return poserLeVerdict(tx, ouvert.dossier, ligneId, verdict, note, maintenant);
  });
}

/**
 * Le PDF d'une vente que ce dossier montre, par le lien : la facture qu'une
 * annulation concerne, ou la facture, ou la facture d'acompte, qu'une de ses
 * lignes paie (`venteDeLaLigne`). Une autre vente, même de la même
 * entreprise, ne s'ouvre pas. `demande` : `facture-<numéro>` ou `acompte-<numéro>`.
 */
export async function venteParJeton(jeton: string, demande: string, maintenant: Date = new Date()): Promise<{ cle: string } | null> {
  const vente = venteDemandee(demande);
  if (!vente || vente.genre === "avoir") return null;
  return db.transaction(async (tx) => {
    const ouvert = await ouvrir(tx, jeton, maintenant);
    if (!ouvert) return null;
    // Une annulation sous son devis n'a pas de facture (`reste` vide) : son
    // numéro peut être celui d'une autre, qui ne s'ouvre pas par elle.
    const annulee = (await annulationsDuDossierRange(tx, ouvert.dossier)).some((a) => a.reste !== null && `facture-${a.facture}` === demande);
    if (!annulee && !(await lignesDuDossierRange(tx, ouvert.dossier)).some((l) => venteDeLaLigne(l) === demande)) return null;
    const [f] = await clesDesVentes(tx, [vente]);
    return f?.cle ? { cle: f.cle } : null;
  });
}

/** Le fichier d'une pièce de la ligne (photo du ticket, facture reçue), pour le comptable. */
export async function pieceParJeton(
  jeton: string,
  ligneId: string,
  maintenant: Date = new Date()
): Promise<{ cle: string; nature: "photo" | "pdf" } | null> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrir(tx, jeton, maintenant);
    if (!ouvert) return null;
    const ligne = (await lignesDuDossierRange(tx, ouvert.dossier)).find((l) => l.id === ligneId);
    if (!ligne) return null;
    return pieceDeLaLigne(ligne);
  });
}

// ─── Depuis son espace : la même vérification, sans lien ────────────────────

/** Le refus de toute porte du cabinet qui ne s'ouvre plus : session fermée, accès retiré, dossier d'un autre client. */
export const CABINET_FERME = "Ce dossier ne vous est plus ouvert.";

export type DossierAVerifierAuCabinet = {
  entreprise: string;
  /** La fin de son exercice : « Fermer » ramène à la carte du dossier, dans SON exercice. */
  moisFin: number;
  du: string;
  au: string;
  arreteLe: Date;
  /** Son adresse, celle de sa session : le renvoi la porte sans la lui redemander. */
  email: string;
  annulations: AnnulationDuDossier[];
  retour: RetourDuDossier | null;
  attestation: AttestationDuDossier | null;
} & CeQuElleCorrige;

/** Le dossier arrêté de son client, tel qu'elle le vérifie depuis son espace, ou rien. */
export async function dossierAVerifierAuCabinet(jeton: string, accesId: string, dossierId: string): Promise<DossierAVerifierAuCabinet | null> {
  return db.transaction(
    async (tx) => {
      const ouvert = await ouvrirLeDossierDuCabinet(tx, jeton, accesId, dossierId);
      if (!ouvert) return null;
      const { email, entreprise, moisFin, dossier } = ouvert;
      const brutes = await lignesDuDossierRange(tx, dossier);
      const verdicts = await verdictsDuDossier(tx, dossier.id);
      return {
        entreprise,
        moisFin,
        du: dossier.du,
        au: dossier.au,
        arreteLe: dossier.arreteLe,
        email,
        ...(await avecLeursCorrections(tx, dossier, avecVerification(brutes, verdicts))),
        annulations: await annulationsDuDossierRange(tx, dossier),
        retour: await dernierRetour(tx, dossier.id),
        attestation: await derniereAttestation(tx, dossier.id, brutes, verdicts),
      };
    },
    { accessMode: "read only" }
  );
}

/** Valider, rejeter, ou enlever le verdict d'une entrée, depuis son espace. */
export async function poserVerdictAuCabinet(
  jeton: string,
  accesId: string,
  dossierId: string,
  ligneId: string,
  verdict: VerdictDuComptable | null,
  note: string | null,
  maintenant: Date = new Date()
): Promise<{ ok: true } | Refus> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrirLeDossierDuCabinet(tx, jeton, accesId, dossierId);
    if (!ouvert) return { ok: false as const, raison: CABINET_FERME };
    return poserLeVerdict(tx, ouvert.dossier, ligneId, verdict, note, maintenant);
  });
}

export type VerificationDuDossier = {
  dossierId: string;
  /** Rien tant qu'aucun lien n'est parti et qu'elle n'a rien posé depuis son espace. */
  suivie: boolean;
  verifiees: number;
  total: number;
  rejets: { ligne: LigneDuReleve; note: string | null; avaitValide: boolean }[];
  /** La dernière attestation signée, et si elle vaut encore pour le dossier tel qu'il est. */
  attestation: AttestationDuDossier | null;
  /** Le dernier renvoi à corriger, et combien de lignes l'attendent « corrigées ». */
  retour: RetourDuDossier | null;
  corrigees: number;
};

/** Pour le patron, dans Mes dossiers : où en est son comptable, et ce qu'il a rejeté. */
export async function verificationsDesDossiers(ctx: Ctx): Promise<VerificationDuDossier[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const dossiers = await lireLesDossiersArretes(tx);
    const envois = new Set((await tx.select({ d: envoisComptable.dossierId }).from(envoisComptable)).map((e) => e.d));
    const resultat: VerificationDuDossier[] = [];
    for (const d of dossiers) {
      const brutes = await lignesDuDossierRange(tx, d);
      const verdicts = await verdictsDuDossier(tx, d.id);
      const lignes = avecVerification(brutes, verdicts);
      const a = avancementDeLaVerification(lignes.map((l) => l.verification));
      resultat.push({
        dossierId: d.id,
        suivie: envois.has(d.id) || verdicts.size > 0,
        verifiees: a.verifiees,
        total: a.total,
        attestation: await derniereAttestation(tx, d.id, brutes, verdicts),
        retour: await dernierRetour(tx, d.id),
        corrigees: lignes.filter((l) => l.verification.etat === "corrigee").length,
        rejets: lignes.flatMap((l) =>
          l.verification.etat === "rejete"
            ? [{ ligne: l, note: l.verification.note, avaitValide: l.verification.avaitValide }]
            : []
        ),
      });
    }
    return resultat;
  });
}

/** Pour le patron, en tête de Mes dossiers : ce que sa comptable a corrigé depuis le dernier arrêt. */
export async function cartesDeMonComptable(ctx: Ctx): Promise<CarteDuComptable[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const toutes = await lireLesRectifications(tx);
    const achats = [...new Set(toutes.flatMap((r) => (r.comptable === null ? [] : (r.apres?.achat?.id ?? []))))];
    if (toutes.every((r) => r.comptable === null)) return [];
    const tickets = achats.length > 0 ? await lireLesTickets(tx, inArray(achatsTva.id, achats)) : [];
    const pieces = new Map(tickets.map(({ ticket: t }) => [t.id, { facture: t.facture, fichier: fichierDuTicket(t)?.nature ?? null }]));
    return cartesDuComptable(toutes, instantDuDernierArret(await lireLesArrets(tx)), pieces);
  });
}

// ─── Lot 6 : l'attestation qu'il signe (migration 0151) ─────────────────────

export type AttestationDuDossier = {
  id: string;
  conclusion: Conclusion;
  lignes: number;
  validees: number;
  rejetees: number;
  signataireNom: string;
  signataireSociete: string;
  signeLe: Date;
  /** Rien n'a bougé depuis la signature : ni verdict, ni justification. */
  aJour: boolean;
};

/**
 * La dernière attestation du dossier, et si elle vaut encore. Le patron qui
 * reprend ou retire une ligne rejetée, le comptable qui change un verdict ou
 * corrige une ligne : l'un ou l'autre, APRÈS la signature, la rend périmée
 * (`attestationAJour`).
 */
async function derniereAttestation(
  tx: DbOrTx,
  dossierId: string,
  lignes: LigneDuReleve[],
  verdicts: Map<string, typeof verdictsComptable.$inferSelect>
): Promise<AttestationDuDossier | null> {
  const [a] = await tx
    .select()
    .from(attestationsComptable)
    .where(eq(attestationsComptable.dossierId, dossierId))
    .orderBy(desc(attestationsComptable.signeLe))
    .limit(1);
  if (!a) return null;
  const etats = avecVerification(lignes, verdicts).map((l) => l.verification);
  const av = avancementDeLaVerification(etats);
  // Une ligne retirée ne laisse ni verdict ni pièce à relire : seule sa correction dit que le dossier a bougé.
  const [corrige] = await tx.select({ le: max(rectifications.saisieLe) }).from(rectifications).where(eq(rectifications.dossierId, dossierId));
  const changements = [...lignes.map((l) => l.justifieLe), ...[...verdicts.values()].map((v) => v.poseLe), corrige?.le ?? null];
  return {
    id: a.id,
    conclusion: a.conclusion,
    lignes: a.lignes,
    validees: a.validees,
    rejetees: a.rejetees,
    signataireNom: a.signataireNom,
    signataireSociete: a.signataireSociete,
    signeLe: a.signeLe,
    aJour: attestationAJour(a.signeLe, changements, av.total > 0 && av.verifiees === av.total),
  };
}

/** L'attestation que le comptable a signée sur ce lien, ou rien. */
export async function attestationParJeton(jeton: string, maintenant: Date = new Date()): Promise<AttestationDuDossier | null> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrir(tx, jeton, maintenant);
    if (!ouvert) return null;
    const { dossier } = ouvert;
    return derniereAttestation(tx, dossier.id, await lignesDuDossierRange(tx, dossier), await verdictsDuDossier(tx, dossier.id));
  });
}

export type DossierASigner = {
  entrepriseId: string;
  entreprise: string;
  /** L'adresse de l'entreprise, pour l'avis : rien si elle n'en a pas donné. */
  email: string | null;
  du: string;
  au: string;
  empreinteDuDossier: string;
  lignes: LigneAttestee[];
  /** Ce que la signature a vu : si l'état bouge avant le rangement, elle ne se range pas. */
  etat: string;
};

/** L'état des verdicts du dossier, en une chaîne : deux lectures qui l'égalent ont vu le même dossier. */
function etatDesVerdicts(verdicts: Map<string, typeof verdictsComptable.$inferSelect>): string {
  return [...verdicts.values()]
    .map((v) => `${idDuVerdict(v)}:${v.verdict}:${v.poseLe.getTime()}`)
    .sort()
    .join("|");
}

/**
 * Le dossier tel que le comptable s'apprête à le signer. **Refusé tant qu'une
 * ligne reste à vérifier** : une attestation porte sur le dossier entier.
 */
async function dossierASigner(tx: DbOrTx, dossier: DossierArrete): Promise<{ ok: true; dossier: DossierASigner } | Refus> {
  const [ent] = await tx.select({ nom: entreprises.nom, email: entreprises.email }).from(entreprises).where(eq(entreprises.id, dossier.entrepriseId)).limit(1);
  const verdicts = await verdictsDuDossier(tx, dossier.id);
  const lignes = avecVerification(await lignesDuDossierRange(tx, dossier), verdicts);
  if (lignes.length === 0 || lignes.some((l) => l.verification.etat !== "valide" && l.verification.etat !== "rejete")) {
    return { ok: false, raison: "Il reste des lignes à vérifier." };
  }
  return {
    ok: true,
    dossier: {
      entrepriseId: dossier.entrepriseId,
      entreprise: ent?.nom ?? "",
      email: ent?.email?.trim() || null,
      du: dossier.du,
      au: dossier.au,
      empreinteDuDossier: dossier.empreinte,
      lignes: lignes.map((l) => ({
        jour: l.jour,
        libelle: nomChezLeComptable(l),
        montant: l.montant,
        sens: l.sens,
        verdict: l.verification.etat === "rejete" ? ("rejete" as const) : ("valide" as const),
        note: l.verification.etat === "rejete" ? l.verification.note : null,
      })),
      etat: etatDesVerdicts(verdicts),
    },
  };
}

export async function dossierASignerParJeton(jeton: string, maintenant: Date): Promise<{ ok: true; dossier: DossierASigner } | Refus> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrir(tx, jeton, maintenant);
    if (!ouvert) return { ok: false as const, raison: LIEN_FERME };
    return dossierASigner(tx, ouvert.dossier);
  });
}

/** Le même dossier à signer, depuis son espace (16 décembre 2026). */
export async function dossierASignerAuCabinet(jeton: string, accesId: string, dossierId: string): Promise<{ ok: true; dossier: DossierASigner } | Refus> {
  return db.transaction(
    async (tx) => {
      const ouvert = await ouvrirLeDossierDuCabinet(tx, jeton, accesId, dossierId);
      if (!ouvert) return { ok: false as const, raison: CABINET_FERME };
      return dossierASigner(tx, ouvert.dossier);
    },
    { accessMode: "read only" }
  );
}

/**
 * Range l'attestation signée. **Refusé si un verdict a bougé** depuis la
 * lecture : le PDF dirait un état que la base n'a plus.
 */
export type AttestationARanger = { saisie: SaisieLue; etat: string; lignes: number; rejetees: number; fichierCle: string; tailleOctets: number; empreinte: string };

async function rangerLAttestation(tx: DbOrTx, dossier: DossierArrete, a: AttestationARanger, maintenant: Date): Promise<{ ok: true; attestation: AttestationDuDossier } | Refus> {
  if (etatDesVerdicts(await verdictsDuDossier(tx, dossier.id)) !== a.etat) {
    return { ok: false, raison: "Le dossier a changé pendant la signature. Relisez-le, puis signez à nouveau." };
  }
  const s = a.saisie.signataire;
  const [r] = await tx
    .insert(attestationsComptable)
    .values({
      entrepriseId: dossier.entrepriseId,
      dossierId: dossier.id,
      conclusion: a.saisie.conclusion,
      observations: a.saisie.observations,
      lignes: a.lignes,
      validees: a.lignes - a.rejetees,
      rejetees: a.rejetees,
      signataireNom: s.nom,
      signataireFonction: s.fonction,
      signataireSociete: s.societe,
      signataireOrdre: s.ordre,
      signataireSiren: s.siren,
      signataireAdresse: s.adresse,
      signataireEmail: s.email,
      signataireTelephone: s.telephone,
      fichierCle: a.fichierCle,
      tailleOctets: a.tailleOctets,
      empreinte: a.empreinte,
      signeLe: maintenant,
    })
    .returning();
  return {
    ok: true,
    attestation: {
      id: r.id,
      conclusion: r.conclusion,
      lignes: r.lignes,
      validees: r.validees,
      rejetees: r.rejetees,
      signataireNom: r.signataireNom,
      signataireSociete: r.signataireSociete,
      signeLe: r.signeLe,
      aJour: true,
    },
  };
}

export async function rangerAttestationParJeton(jeton: string, a: AttestationARanger, maintenant: Date): Promise<{ ok: true; attestation: AttestationDuDossier } | Refus> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrir(tx, jeton, maintenant);
    if (!ouvert) return { ok: false as const, raison: LIEN_FERME };
    return rangerLAttestation(tx, ouvert.dossier, a, maintenant);
  });
}

/** La même attestation, rangée depuis son espace : la session est relue au moment de ranger. */
export async function rangerAttestationAuCabinet(
  jeton: string,
  accesId: string,
  dossierId: string,
  a: AttestationARanger,
  maintenant: Date
): Promise<{ ok: true; attestation: AttestationDuDossier } | Refus> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrirLeDossierDuCabinet(tx, jeton, accesId, dossierId);
    if (!ouvert) return { ok: false as const, raison: CABINET_FERME };
    return rangerLAttestation(tx, ouvert.dossier, a, maintenant);
  });
}

async function fichierDeLaDerniereAttestation(tx: DbOrTx, dossierId: string): Promise<{ cle: string } | null> {
  const [a] = await tx
    .select({ cle: attestationsComptable.fichierCle })
    .from(attestationsComptable)
    .where(eq(attestationsComptable.dossierId, dossierId))
    .orderBy(desc(attestationsComptable.signeLe))
    .limit(1);
  return a ?? null;
}

/** Le PDF de la dernière attestation de ce lien, pour que le comptable le garde. */
export async function fichierDeLAttestationParJeton(jeton: string, maintenant: Date = new Date()): Promise<{ cle: string } | null> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrir(tx, jeton, maintenant);
    return ouvert ? fichierDeLaDerniereAttestation(tx, ouvert.dossier.id) : null;
  });
}

/** Le PDF de la dernière attestation du dossier, depuis son espace. */
export async function fichierDeLAttestationAuCabinet(jeton: string, accesId: string, dossierId: string): Promise<{ cle: string } | null> {
  return db.transaction(
    async (tx) => {
      const ouvert = await ouvrirLeDossierDuCabinet(tx, jeton, accesId, dossierId);
      return ouvert ? fichierDeLaDerniereAttestation(tx, ouvert.dossier.id) : null;
    },
    { accessMode: "read only" }
  );
}

/** Le PDF d'une attestation de l'entreprise, pour le patron. */
export async function fichierDeLAttestation(ctx: Ctx, id: string): Promise<{ cle: string } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [a] = await tx.select({ cle: attestationsComptable.fichierCle }).from(attestationsComptable).where(eq(attestationsComptable.id, id)).limit(1);
    return a ?? null;
  });
}

export type AttestationAMontrer = { id: string; conclusion: Conclusion; signataireNom: string; lignes: number; rejetees: number; signeLe: Date };

/** Les attestations que le patron n'a pas encore vues, la plus récente d'abord : la carte de l'accueil. */
export async function attestationsAMontrer(ctx: Ctx): Promise<AttestationAMontrer[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({
        id: attestationsComptable.id,
        conclusion: attestationsComptable.conclusion,
        signataireNom: attestationsComptable.signataireNom,
        lignes: attestationsComptable.lignes,
        rejetees: attestationsComptable.rejetees,
        signeLe: attestationsComptable.signeLe,
      })
      .from(attestationsComptable)
      .where(isNull(attestationsComptable.vuLe))
      .orderBy(desc(attestationsComptable.signeLe))
  );
}

/** « J'ai vu » : la carte quitte l'accueil. L'attestation, elle, ne bouge pas. */
export async function marquerAttestationVue(ctx: Ctx, id: string): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .update(attestationsComptable)
      .set({ vuLe: sql`now()` })
      .where(and(eq(attestationsComptable.id, id), isNull(attestationsComptable.vuLe)))
  );
}

// ─── Lot 7 : renvoyer à corriger (migration 0152) ───────────────────────────

export type RetourDuDossier = { id: string; renvoyeLe: Date; message: string | null; email: string | null; rejetees: number };

async function dernierRetour(tx: DbOrTx, dossierId: string): Promise<RetourDuDossier | null> {
  const [r] = await tx
    .select({ id: retoursComptable.id, renvoyeLe: retoursComptable.renvoyeLe, message: retoursComptable.message, email: retoursComptable.email, rejetees: retoursComptable.rejetees })
    .from(retoursComptable)
    .where(eq(retoursComptable.dossierId, dossierId))
    .orderBy(desc(retoursComptable.renvoyeLe))
    .limit(1);
  return r ?? null;
}

/**
 * Le comptable renvoie le dossier à corriger. **Refusé sans ligne rejetée** :
 * les lignes à reprendre sont ses rejets, il n'y a rien d'autre à renvoyer.
 * L'avis part chez le patron, à l'adresse de son entreprise ; il ne porte rien
 * du dossier (`courrielDuRetour`).
 */
type Renvoi = { ok: true; retour: RetourDuDossier; courriel: { a: string; objet: string; texte: string } | null };

async function renvoyer(tx: DbOrTx, dossier: DossierArrete, r: { message: string | null; email: string | null }, maintenant: Date): Promise<Renvoi | Refus> {
  const rejetees = (await lignesVerifiees(tx, dossier)).filter((l) => l.verification.etat === "rejete").length;
  if (rejetees === 0) return { ok: false, raison: "Aucune ligne rejetée à renvoyer." };
  const [ent] = await tx.select({ email: entreprises.email }).from(entreprises).where(eq(entreprises.id, dossier.entrepriseId)).limit(1);
  const [retour] = await tx
    .insert(retoursComptable)
    .values({ entrepriseId: dossier.entrepriseId, dossierId: dossier.id, message: r.message, email: r.email, rejetees, renvoyeLe: maintenant })
    .returning({ id: retoursComptable.id, renvoyeLe: retoursComptable.renvoyeLe, message: retoursComptable.message, email: retoursComptable.email, rejetees: retoursComptable.rejetees });
  const email = ent?.email?.trim() || null;
  return { ok: true, retour, courriel: email ? { a: email, ...courrielDuRetour({ du: dossier.du, au: dossier.au, rejetees }) } : null };
}

export async function renvoyerParJeton(
  jeton: string,
  r: { message: string | null; email: string | null },
  maintenant: Date
): Promise<Renvoi | Refus> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrir(tx, jeton, maintenant);
    if (!ouvert) return { ok: false as const, raison: LIEN_FERME };
    return renvoyer(tx, ouvert.dossier, r, maintenant);
  });
}

/** Le même renvoi, depuis son espace : son adresse est celle de sa session, jamais une saisie. */
export async function renvoyerAuCabinet(
  jeton: string,
  accesId: string,
  dossierId: string,
  r: { message: string | null },
  maintenant: Date = new Date()
): Promise<Renvoi | Refus> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrirLeDossierDuCabinet(tx, jeton, accesId, dossierId);
    if (!ouvert) return { ok: false as const, raison: CABINET_FERME };
    return renvoyer(tx, ouvert.dossier, { message: r.message, email: ouvert.email }, maintenant);
  });
}

/** Le dernier renvoi de ce dossier, pour la page du comptable. */
export async function dernierRetourParJeton(jeton: string, maintenant: Date = new Date()): Promise<RetourDuDossier | null> {
  return db.transaction(async (tx) => {
    const ouvert = await ouvrir(tx, jeton, maintenant);
    return ouvert ? dernierRetour(tx, ouvert.dossier.id) : null;
  });
}

export type RetourAMontrer = { id: string; message: string | null; rejetees: number; renvoyeLe: Date };

/** Les renvois que le patron n'a pas encore vus, le plus récent d'abord : la carte de l'accueil. */
export async function retoursAMontrer(ctx: Ctx): Promise<RetourAMontrer[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ id: retoursComptable.id, message: retoursComptable.message, rejetees: retoursComptable.rejetees, renvoyeLe: retoursComptable.renvoyeLe })
      .from(retoursComptable)
      .where(isNull(retoursComptable.vuLe))
      .orderBy(desc(retoursComptable.renvoyeLe))
  );
}

/** « J'ai vu » : la carte quitte l'accueil. La demande, elle, reste dans Mes dossiers. */
export async function marquerRetourVu(ctx: Ctx, id: string): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .update(retoursComptable)
      .set({ vuLe: sql`now()` })
      .where(and(eq(retoursComptable.id, id), isNull(retoursComptable.vuLe)))
  );
}
