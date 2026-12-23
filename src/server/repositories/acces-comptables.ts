import { estUnIdentifiant } from "@/lib/identifiant";
import { and, asc, count, desc, eq, gt, inArray, isNull, max, min, sql } from "drizzle-orm";
import { db, type DbOrTx } from "../db/client";
import { withEntreprise } from "../db/with-entreprise";
import { accesComptables, avoirs, codesComptables, dossiersComptables, entreprises, factures, facturesDAcompte, journalComptable, sessionsComptables, verdictsComptable } from "../db/schema";
import { getEnv } from "../env";
import { envoyerCourriel } from "../courriel";
import { logger } from "../logger";
import { lireObjet } from "../storage";
import { empreinteDeLaSaisie, empreinteDuCode, empreinteDuJeton, tirerUnCode, tirerUnJeton } from "../empreinte-du-code";
import { VALIDITE_CODE_MS, verdictDeRenvoi, verdictDuCode } from "@/lib/code-verification";
import {
  adresseDeConnexion,
  courrielDInvitation,
  courrielDuCodeComptable,
  dossiersDeLExercice,
  DOSSIER_EN_COURS,
  enCoursDansLExercice,
  lireLInvitation,
  pieceDuRang,
  rangsCherches,
  rangsDuDossierEnCours,
  type FormeDuDossier,
  type GenreDeVente,
  type Invitation,
  type LigneEnCours,
  type PersonneInvitee,
  type RangDuCabinet,
} from "@/lib/acces-comptable";
import { lireLesFacturesDAcompte } from "./factures-d-acompte";
import { fichiersDuDossierArrete, fichiersDuZip, nomDuZip, type FichierDuZip, type VenteDuZip } from "@/lib/zip-du-dossier";
import { apresLePassage, nouveautesDuClient, repereDuPassage, type Nouveaute } from "@/lib/passage-du-comptable";
import type { AnnulationDuDossier } from "@/lib/annulations-au-registre";
import { estUneFactureDAcompte, facturesDAcompteDuDossier, registreDesVentes, registreEnSuite, type FactureDAcompteDuDossier, type RangDuRegistre } from "@/lib/dossier-du-comptable";
import type { FenetreDuDossier } from "@/lib/pour-mon-comptable";
import { lireDossierEnCours, lireFenetreDuDossier } from "./dossiers-comptables";
import { ligneAJustifier, lireLeDossier, paieUnAchatDAilleurs, pieceDeLaLigne } from "./pour-mon-comptable";
import { lignesVerifiees } from "./lignes-verifiees";
import { lireFacturesDuDossier } from "./ventes-du-dossier";
import { lireLesAnnulationsDuDossier } from "./annulations-du-dossier";
import type { Ctx } from "./context";

/**
 * L'ACCÈS PERMANENT DU COMPTABLE, lot A (migration 0231).
 *
 * Deux côtés, deux façons d'ouvrir la base :
 *
 * - **le patron** passe par `withEntreprise`, comme partout : il invite, il
 *   retire, il lit le journal ;
 * - **le comptable** n'est membre d'aucune entreprise. Sa transaction pose son
 *   contexte pas à pas : l'empreinte du cookie ouvre SA session, l'adresse de
 *   la session ouvre SES accès encore valables, et l'entreprise lue sur un de
 *   ces accès ouvre le reste, sous l'isolation ordinaire. **Jamais une
 *   entreprise venue du navigateur** : l'identifiant d'accès de l'adresse ne
 *   sert qu'à choisir parmi ceux que la base a déjà rendus.
 *
 * **Ses lectures se font en transaction `READ ONLY`** : l'isolation ordinaire
 * autorise l'écriture dans l'entreprise posée, et c'est Postgres, pas la
 * vigilance du code, qui garantit que rien ne se modifie. Seul le
 * téléchargement écrit, et seulement sa ligne de journal.
 */

export type Refus = { ok: false; raison: string };

/** La ligne retenue au journal du patron : chaque fichier téléchargé. */
export type TelechargementDuJournal = { fichier: string; nom: string; le: Date };

export type AccesDeLEntreprise = {
  personnes: (PersonneInvitee & { id: string })[];
  journal: TelechargementDuJournal[];
  /** « Ce que votre comptable voit » : le dossier en cours aussi (migration 0232). */
  voitEnCours: boolean;
};

// ─── Le côté du patron ───────────────────────────────────────────────────────

/** Les personnes qui ont accès (retirées exclues), et ce qu'elles ont téléchargé. */
export async function accesDeLEntreprise(ctx: Ctx): Promise<AccesDeLEntreprise> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const vivants = await tx
      .select({ id: accesComptables.id, nom: accesComptables.nom, email: accesComptables.email, inviteLe: accesComptables.inviteLe })
      .from(accesComptables)
      .where(isNull(accesComptables.retireLe))
      .orderBy(asc(accesComptables.inviteLe));
    const premieres = vivants.length
      ? await tx
          .select({ accesId: journalComptable.accesId, le: min(journalComptable.le) })
          .from(journalComptable)
          .where(and(eq(journalComptable.quoi, "connexion"), inArray(journalComptable.accesId, vivants.map((v) => v.id))))
          .groupBy(journalComptable.accesId)
      : [];
    const premiere = new Map(premieres.map((p) => [p.accesId, p.le]));
    // Un accès retiré garde ses lignes : ce qui a été téléchargé l'a été.
    const journal = await tx
      .select({ fichier: journalComptable.fichier, nom: accesComptables.nom, le: journalComptable.le })
      .from(journalComptable)
      .innerJoin(accesComptables, eq(accesComptables.id, journalComptable.accesId))
      .where(eq(journalComptable.quoi, "telechargement"))
      .orderBy(desc(journalComptable.le))
      .limit(30);
    const [ent] = await tx.select({ voitEnCours: entreprises.comptableVoitEnCours }).from(entreprises).where(eq(entreprises.id, ctx.entrepriseId)).limit(1);
    // Sa propre entreprise se lit toujours : absente, c'est le contexte qui est
    // faux, et un réglage montré « par défaut » le cacherait.
    if (!ent) throw new Error("accesDeLEntreprise : l'entreprise du contexte ne se lit pas.");
    return {
      personnes: vivants.map((v) => ({ ...v, premiereConnexion: premiere.get(v.id) ?? null })),
      journal: journal.map((j) => ({ fichier: j.fichier ?? "", nom: j.nom, le: j.le })),
      voitEnCours: ent.voitEnCours,
    };
  });
}

/**
 * « Ce que votre comptable voit » : le dossier en cours aussi, ou les dossiers
 * arrêtés seulement. Réglé une fois pour l'entreprise, valable pour chaque
 * personne invitée ; il prend effet à la page suivante qu'elle ouvre.
 */
export async function reglerCeQueLeComptableVoit(ctx: Ctx, voitEnCours: boolean): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx.update(entreprises).set({ comptableVoitEnCours: voitEnCours, updatedAt: new Date() }).where(eq(entreprises.id, ctx.entrepriseId));
  });
}

/**
 * Invite une personne : la ligne d'abord, l'e-mail ensuite. Un e-mail qui
 * échoue laisse l'invitation posée, et « Renvoyer » la refait partir.
 */
export async function inviterUnComptable(
  ctx: Ctx,
  brut: { email: unknown; nom: unknown },
  adresseDeLaPorte: string
): Promise<{ ok: true; envoye: boolean } | Refus> {
  let pose: { ok: true; invitation: Invitation; entreprise: string } | Refus;
  try {
    pose = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx): Promise<{ ok: true; invitation: Invitation; entreprise: string } | Refus> => {
      const vivants = await tx.select({ email: accesComptables.email }).from(accesComptables).where(isNull(accesComptables.retireLe));
      const lu = lireLInvitation(brut, vivants.map((v) => v.email));
      if (!lu.ok) return lu;
      await tx.insert(accesComptables).values({ entrepriseId: ctx.entrepriseId, email: lu.valeur.email, nom: lu.valeur.nom, invitePar: ctx.utilisateurId });
      const [ent] = await tx.select({ nom: entreprises.nom }).from(entreprises).where(eq(entreprises.id, ctx.entrepriseId)).limit(1);
      return { ok: true, invitation: lu.valeur, entreprise: ent?.nom ?? "" };
    });
  } catch (err) {
    // Deux appuis simultanés : l'index unique tient la seconde invitation.
    const e = err as { code?: string; cause?: { code?: string } };
    if ((e?.cause?.code ?? e?.code) === "23505") return { ok: false, raison: "Cette personne est déjà invitée." };
    throw err;
  }
  if (!pose.ok) return pose;
  return { ok: true, envoye: await envoyerLInvitation(pose.invitation.email, pose.entreprise, adresseDeLaPorte) };
}

/** « Renvoyer » : l'invitation d'une personne qui n'est pas encore entrée. */
export async function renvoyerLInvitation(ctx: Ctx, accesId: string, adresseDeLaPorte: string): Promise<{ ok: true; envoye: boolean } | Refus> {
  const lu = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [a] = await tx
      .select({ email: accesComptables.email })
      .from(accesComptables)
      .where(and(eq(accesComptables.id, accesId), isNull(accesComptables.retireLe)))
      .limit(1);
    const [ent] = await tx.select({ nom: entreprises.nom }).from(entreprises).where(eq(entreprises.id, ctx.entrepriseId)).limit(1);
    return a ? { email: a.email, entreprise: ent?.nom ?? "" } : null;
  });
  if (!lu) return { ok: false, raison: "Cette invitation n’existe plus." };
  return { ok: true, envoye: await envoyerLInvitation(lu.email, lu.entreprise, adresseDeLaPorte) };
}

/** `porte` : l'adresse de la page de connexion ; son adresse e-mail y est déjà tapée. */
async function envoyerLInvitation(email: string, entreprise: string, porte: string): Promise<boolean> {
  const adresse = `${porte}?email=${encodeURIComponent(email)}`;
  const envoi = await envoyerCourriel({ a: email, ...courrielDInvitation({ entreprise, adresse }) });
  if (!envoi.ok) logger.error("Invitation du comptable non envoyée", { raison: envoi.raison });
  return envoi.ok;
}

/**
 * Retirer l'accès : tout se ferme à l'instant, parce que la politique de
 * lecture du comptable exige `retire_le IS NULL`. Ses sessions restent
 * ouvertes pour ses AUTRES clients, et celui-ci n'y figure plus.
 */
export async function retirerUnComptable(ctx: Ctx, accesId: string, maintenant: Date): Promise<{ ok: true } | Refus> {
  const retire = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .update(accesComptables)
      .set({ retireLe: maintenant, retirePar: ctx.utilisateurId })
      .where(and(eq(accesComptables.id, accesId), isNull(accesComptables.retireLe)))
      .returning({ id: accesComptables.id })
  );
  return retire.length ? { ok: true } : { ok: false, raison: "Cet accès n’existe plus." };
}

// ─── Le côté du comptable : la connexion ─────────────────────────────────────

async function poserAdresse(tx: DbOrTx, email: string) {
  await tx.execute(sql`SELECT set_config('app.comptable_email', ${email}, true)`);
}

/** Les accès vivants de cette adresse, dits en clair : la politique n'est que le mur de derrière. */
function invitationsVivantes(email: string) {
  return and(eq(accesComptables.email, email), isNull(accesComptables.retireLe));
}

function secret(): string {
  return getEnv().authSecret;
}

/**
 * « Recevoir un code ». **La réponse ne dit jamais si l'adresse a été
 * invitée** : une adresse inconnue reçoit la même phrase et aucun e-mail, et
 * une adresse invitée qui redemande trop vite n'en reçoit pas d'autre, en
 * silence. Les bornes sont celles de `code-verification.ts`.
 */
export async function demanderUnCodeComptable(saisie: unknown, maintenant: Date): Promise<{ ok: true } | Refus> {
  const email = adresseDeConnexion(saisie);
  if (!email) return { ok: false, raison: "Cette adresse e-mail ne semble pas complète." };
  const code = tirerUnCode();
  const empreinte = empreinteDuCode(code, email, secret());
  const aEnvoyer = await db.transaction(async (tx) => {
    await poserAdresse(tx, email);
    // L'adresse et le retrait se disent dans la requête, en plus de la
    // politique : sous un rôle qui traverse la RLS (le serveur des suites
    // navigateur), la politique seule aurait envoyé un code à n'importe qui.
    const [invitee] = await tx.select({ id: accesComptables.id }).from(accesComptables).where(invitationsVivantes(email)).limit(1);
    if (!invitee) return false;
    const [ligne] = await tx.select().from(codesComptables).where(eq(codesComptables.email, email)).for("update").limit(1);
    const expireLe = new Date(maintenant.getTime() + VALIDITE_CODE_MS);
    if (!ligne) {
      await tx.insert(codesComptables).values({ email, empreinte, expireLe, dernierEnvoi: maintenant, creeLe: maintenant });
      return true;
    }
    const verdict = verdictDeRenvoi(ligne, maintenant);
    if (!verdict.ok) return false;
    await tx
      .update(codesComptables)
      .set({
        empreinte,
        expireLe,
        essais: 0,
        envois: verdict.nouvelleFenetre ? 1 : ligne.envois + 1,
        dernierEnvoi: maintenant,
        ...(verdict.nouvelleFenetre ? { creeLe: maintenant } : {}),
      })
      .where(eq(codesComptables.email, email));
    return true;
  });
  if (aEnvoyer) {
    const envoi = await envoyerCourriel({ a: email, ...courrielDuCodeComptable(code) });
    if (!envoi.ok) logger.error("Code du comptable non envoyé", { raison: envoi.raison });
  }
  return { ok: true };
}

/**
 * Le code tapé. Juste : il meurt, une session naît, et chaque entreprise qui
 * l'a invitée lit « connexion » à son journal. **L'essai se compte avant de
 * comparer**, dans la transaction qui lit le code.
 *
 * Une adresse sans code demandé rend « Code incorrect. », la phrase d'un
 * mauvais code : elle ne dit pas si l'adresse a été invitée.
 */
export type VerdictDeLEntree = { ok: true; jeton: string } | { ok: false; raison: string; codeMort: boolean };

export async function entrerAvecLeCode(saisieEmail: unknown, saisieCode: string, maintenant: Date): Promise<VerdictDeLEntree> {
  const email = adresseDeConnexion(saisieEmail);
  if (!email) return { ok: false, raison: "Cette adresse e-mail ne semble pas complète.", codeMort: false };
  return db.transaction(async (tx): Promise<VerdictDeLEntree> => {
    await poserAdresse(tx, email);
    const [ligne] = await tx.select().from(codesComptables).where(eq(codesComptables.email, email)).for("update").limit(1);
    if (!ligne) return { ok: false, raison: "Code incorrect.", codeMort: false };
    const verdict = verdictDuCode(ligne, empreinteDeLaSaisie(saisieCode, email, secret()), maintenant);
    if (!verdict.ok) {
      await tx.update(codesComptables).set({ essais: ligne.essais + 1 }).where(eq(codesComptables.email, email));
      return { ok: false, raison: verdict.refus, codeMort: verdict.codeMort };
    }
    await tx.delete(codesComptables).where(eq(codesComptables.email, email));

    // L'accès a pu être retiré entre le code demandé et le code tapé.
    const acces = await tx
      .select({ id: accesComptables.id, entrepriseId: accesComptables.entrepriseId })
      .from(accesComptables)
      .where(invitationsVivantes(email));
    if (!acces.length) return { ok: false, raison: "Aucun accès n’est ouvert à cette adresse.", codeMort: true };

    await tx.delete(sessionsComptables).where(eq(sessionsComptables.email, email));
    const jeton = tirerUnJeton();
    await tx.insert(sessionsComptables).values({
      email,
      jetonEmpreinte: empreinteDuJeton(jeton),
      ouverteLe: maintenant,
    });
    for (const a of acces) {
      await tx.execute(sql`SELECT set_config('app.entreprise_id', ${a.entrepriseId}, true)`);
      await tx.insert(journalComptable).values({ entrepriseId: a.entrepriseId, accesId: a.id, quoi: "connexion", le: maintenant });
    }
    return { ok: true, jeton };
  });
}

/** « Se déconnecter » : la session se ferme en base, le cookie ne sert plus à rien. */
export async function fermerLaSessionComptable(jeton: string, maintenant: Date): Promise<void> {
  if (!JETON.test(jeton)) return;
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.session_comptable', ${empreinteDuJeton(jeton)}, true)`);
    await tx
      .update(sessionsComptables)
      .set({ fermeeLe: maintenant })
      .where(and(eq(sessionsComptables.jetonEmpreinte, empreinteDuJeton(jeton)), isNull(sessionsComptables.fermeeLe)));
  });
}

// ─── Le côté du comptable : ce qu'elle lit ───────────────────────────────────

/** 32 octets en base64url : 43 caractères. Toute autre forme n'est pas un jeton. */
const JETON = /^[A-Za-z0-9_-]{43}$/;

/** Ouvre la session du jeton : son adresse, ou rien (inconnue ou fermée). Elle n'a pas d'échéance. */
async function ouvrirLaSession(tx: DbOrTx, jeton: string): Promise<string | null> {
  if (!JETON.test(jeton)) return null;
  await tx.execute(sql`SELECT set_config('app.session_comptable', ${empreinteDuJeton(jeton)}, true)`);
  const [s] = await tx.select().from(sessionsComptables).where(eq(sessionsComptables.jetonEmpreinte, empreinteDuJeton(jeton))).limit(1);
  if (!s || s.fermeeLe) return null;
  await poserAdresse(tx, s.email);
  return s.email;
}

/**
 * L'accès demandé, parmi ceux que la base rend à cette adresse, puis son
 * entreprise posée. Rien pour un accès retiré, d'une autre adresse, ou inventé.
 */
async function ouvrirLeClient(tx: DbOrTx, email: string, accesId: string) {
  if (!estUnIdentifiant(accesId)) return null;
  // L'adresse et le retrait se redisent ici, en plus de la politique : une
  // entreprise déjà posée dans la transaction ouvrirait aussi les accès des
  // autres comptables de ce client.
  const [a] = await tx
    .select()
    .from(accesComptables)
    .where(and(eq(accesComptables.id, accesId), eq(accesComptables.email, email), isNull(accesComptables.retireLe)))
    .limit(1);
  if (!a) return null;
  await tx.execute(sql`SELECT set_config('app.entreprise_id', ${a.entrepriseId}, true)`);
  const [ent] = await tx
    .select({ nom: entreprises.nom, siret: entreprises.siret, voitEnCours: entreprises.comptableVoitEnCours, forme: entreprises.formeJuridique, moisFin: entreprises.moisFinExercice })
    .from(entreprises)
    .where(eq(entreprises.id, a.entrepriseId))
    .limit(1);
  return ent ? { acces: a, entreprise: ent } : null;
}


export type ClientDuComptable = { accesId: string; entreprise: string; dossiers: number; dernierAu: string | null };

/** Qui est connecté, et ses clients : tous les artisans qui l'ont invitée. */
export async function comptableDeLaSession(jeton: string): Promise<{ email: string; clients: ClientDuComptable[] } | null> {
  return db.transaction(
    async (tx) => {
      const email = await ouvrirLaSession(tx, jeton);
      if (!email) return null;
      const acces = await tx.select({ id: accesComptables.id }).from(accesComptables).where(invitationsVivantes(email));
      const clients: ClientDuComptable[] = [];
      for (const a of acces) {
        const ouvert = await ouvrirLeClient(tx, email, a.id);
        if (!ouvert) continue;
        const [r] = await tx.select({ n: count(), dernier: max(dossiersComptables.au) }).from(dossiersComptables);
        clients.push({ accesId: a.id, entreprise: ouvert.entreprise.nom, dossiers: Number(r?.n ?? 0), dernierAu: r?.dernier ?? null });
      }
      clients.sort((x, y) => x.entreprise.localeCompare(y.entreprise, "fr"));
      return { email, clients };
    },
    { accessMode: "read only" }
  );
}

export type DossierPourLeCabinet = { id: string; du: string; au: string; excel: boolean; fec: boolean; arreteLe: Date };

/**
 * Un client : son dossier en cours, s'il le laisse voir (`null` sinon), et ses
 * dossiers arrêtés, du plus récent au plus ancien.
 */
export async function clientDuComptable(
  jeton: string,
  accesId: string,
  maintenant: Date = new Date()
): Promise<{ email: string; entreprise: string; forme: string | null; moisFin: number; enCours: { du: string; au: string } | null; dossiers: DossierPourLeCabinet[] } | null> {
  return db.transaction(
    async (tx) => {
      const email = await ouvrirLaSession(tx, jeton);
      if (!email) return null;
      const ouvert = await ouvrirLeClient(tx, email, accesId);
      if (!ouvert) return null;
      const dossiers = await tx
        .select({ id: dossiersComptables.id, du: dossiersComptables.du, au: dossiersComptables.au, excelCle: dossiersComptables.excelCle, fecCle: dossiersComptables.fecCle, arreteLe: dossiersComptables.arreteLe })
        .from(dossiersComptables)
        .orderBy(desc(dossiersComptables.du));
      return {
        email,
        entreprise: ouvert.entreprise.nom,
        forme: ouvert.entreprise.forme,
        moisFin: ouvert.entreprise.moisFin,
        enCours: ouvert.entreprise.voitEnCours ? await enCoursEnJours(tx, maintenant) : null,
        dossiers: dossiers.map((d) => ({ id: d.id, du: d.du, au: d.au, excel: Boolean(d.excelCle), fec: Boolean(d.fecCle), arreteLe: d.arreteLe })),
      };
    },
    { accessMode: "read only" }
  );
}

// ─── « Nouveau depuis votre passage » (planche du 8 décembre 2026) ──────────

/**
 * La page d'un client, ouverte par elle : ce qui a bougé depuis son passage,
 * puis ce passage noté sur SON accès à ce client (`apresLePassage`). Le
 * repère se lit avant d'écrire ; il vaut celui d'après, et sa liste de
 * clients, qui ne fait que lire, dit donc le même compte. `null` : l'accès
 * n'est pas à elle, ou plus.
 */
export async function passerChezLeClient(jeton: string, accesId: string, maintenant: Date = new Date()): Promise<Nouveaute[] | null> {
  return db.transaction(async (tx) => {
    const email = await ouvrirLaSession(tx, jeton);
    if (!email) return null;
    const ouvert = await ouvrirLeClient(tx, email, accesId);
    if (!ouvert) return null;
    const nouveautes = await nouveautesDuClientOuvert(tx, ouvert, maintenant);
    const apres = apresLePassage(passageDe(ouvert.acces), maintenant);
    // L'adresse se redit, comme dans `ouvrirLeClient` : l'entreprise posée
    // ouvrirait aussi l'accès d'un autre comptable de ce client.
    await tx
      .update(accesComptables)
      .set({ dernierPassage: apres.dernier, passagePrecedent: apres.precedent })
      .where(and(eq(accesComptables.id, ouvert.acces.id), eq(accesComptables.email, email)));
    return nouveautes;
  });
}

/** Combien de nouveautés chez chacun de ses clients, par accès. Rien ne s'écrit : seule la page du client note un passage. */
export async function nouveautesDesClients(jeton: string, maintenant: Date = new Date()): Promise<Map<string, number> | null> {
  return db.transaction(
    async (tx) => {
      const email = await ouvrirLaSession(tx, jeton);
      if (!email) return null;
      const acces = await tx.select({ id: accesComptables.id }).from(accesComptables).where(invitationsVivantes(email));
      const parAcces = new Map<string, number>();
      for (const a of acces) {
        const ouvert = await ouvrirLeClient(tx, email, a.id);
        if (ouvert) parAcces.set(a.id, (await nouveautesDuClientOuvert(tx, ouvert, maintenant)).length);
      }
      return parAcces;
    },
    { accessMode: "read only" }
  );
}

const passageDe = (a: { dernierPassage: Date | null; passagePrecedent: Date | null }) => ({ dernier: a.dernierPassage, precedent: a.passagePrecedent });

/**
 * Ce qui a bougé chez un client DÉJÀ ouvert : son dossier en cours, s'il le
 * montre, ses dossiers arrêtés depuis le repère, et les lignes rejetées que le
 * patron a corrigées depuis. Rien quand elle n'est jamais passée.
 */
async function nouveautesDuClientOuvert(tx: DbOrTx, ouvert: ClientOuvert, maintenant: Date): Promise<Nouveaute[]> {
  const repere = repereDuPassage(passageDe(ouvert.acces), maintenant);
  if (!repere) return [];
  const dossiers = await tx
    .select({ id: dossiersComptables.id, du: dossiersComptables.du, au: dossiersComptables.au, arreteLe: dossiersComptables.arreteLe })
    .from(dossiersComptables)
    .where(gt(dossiersComptables.arreteLe, repere));
  const enCours = ouvert.entreprise.voitEnCours ? await enCoursDepuis(tx, ouvert.entreprise.nom, repere, maintenant) : null;
  return nouveautesDuClient({ repere, enCours, dossiers, corrigees: await dossiersAvecUnRejet(tx) });
}

/**
 * Les dossiers où elle a rejeté au moins une ligne, chacun lu comme SA
 * vérification le lit (`lignesVerifiees`) : « corrigée » se décide là, et
 * nulle part ailleurs. Seuls ceux qui portent un rejet se relisent : ce sont
 * les seuls où une ligne peut l'être.
 */
async function dossiersAvecUnRejet(tx: DbOrTx) {
  const ids = (await tx.selectDistinct({ id: verdictsComptable.dossierId }).from(verdictsComptable).where(eq(verdictsComptable.verdict, "rejete"))).map((r) => r.id);
  if (!ids.length) return [];
  const dossiers = await tx.select().from(dossiersComptables).where(inArray(dossiersComptables.id, ids));
  const lus = [];
  for (const d of dossiers) lus.push({ id: d.id, du: d.du, au: d.au, lignes: await lignesVerifiees(tx, d) });
  return lus;
}

/**
 * Le dossier en cours depuis le repère, **lu comme elle le lit** (`dossierDuCabinet`,
 * les lectures de l'arrêt) : une pièce ajoutée est une vente émise depuis (une
 * facture d'acompte à sa création, comme un avoir), ou une ligne justifiée
 * depuis PAR UNE PIÈCE (`pieceDeLaLigne`) ; un motif ou un ticket perdu n'en
 * apporte aucune. Les lignes sans pièce se comptent telles
 * qu'elles sont maintenant.
 */
async function enCoursDepuis(tx: DbOrTx, entreprise: string, repere: Date, maintenant: Date): Promise<{ ajoutees: number; sansPiece: number }> {
  const { dossier, brutes } = await dossierDuCabinet(tx, entreprise, await lireDossierEnCours(tx, maintenant));
  const lignes = brutes.filter((l) => pieceDeLaLigne(l) !== null && l.justifieLe !== null && l.justifieLe.getTime() > repere.getTime()).length;
  const acomptes = dossier.facturesDAcompte.filter((f) => f.creeeLe.getTime() > repere.getTime()).length;
  return { ajoutees: lignes + acomptes + (await ventesEmisesDepuis(tx, dossier.ventes, repere)), sansPiece: dossier.lignes.filter((l) => l.aJustifier).length };
}

/** Les ventes du dossier émises depuis le repère : une facture à son émission, un avoir à sa création (il naît émis). */
async function ventesEmisesDepuis(tx: DbOrTx, ventes: readonly { genre: "facture" | "avoir"; numero: string }[], repere: Date): Promise<number> {
  const numeros = (genre: "facture" | "avoir") => ventes.filter((v) => v.genre === genre).map((v) => v.numero);
  const [lesFactures, lesAvoirs] = await Promise.all([
    numeros("facture").length
      ? tx
          .select({ n: count() })
          .from(factures)
          .where(and(inArray(factures.numeroCommercial, numeros("facture")), eq(factures.statut, "emise"), gt(factures.emiseLe, repere)))
      : [{ n: 0 }],
    numeros("avoir").length ? tx.select({ n: count() }).from(avoirs).where(and(inArray(avoirs.numero, numeros("avoir")), gt(avoirs.createdAt, repere))) : [{ n: 0 }],
  ]);
  return Number(lesFactures[0]?.n ?? 0) + Number(lesAvoirs[0]?.n ?? 0);
}

/** Les deux jours du dossier en cours : ce que la carte du client en dit. */
async function enCoursEnJours(tx: DbOrTx, maintenant: Date): Promise<{ du: string; au: string }> {
  const { du, au } = await lireDossierEnCours(tx, maintenant);
  return { du, au };
}

export type DossierEnCoursPourLeCabinet = {
  entreprise: string;
  du: string;
  au: string;
  lignes: LigneEnCours[];
  ventes: RangDuRegistre[];
  facturesDAcompte: FactureDAcompteDuDossier[];
  ventesDAvant: RangDuRegistre[];
  annulations: AnnulationDuDossier[];
};

/**
 * LE DOSSIER EN COURS d'un client, tel que son comptable le regarde (sa
 * demande du 15 décembre 2026). **Les lectures sont celles de l'arrêt** :
 * le dossier (`lireDossierEnCours`), ses entrées et leurs pièces, lignes de
 * banque et tickets entrés seuls (`lireLeDossier`), ses ventes (`lireFacturesDuDossier`, puis
 * `registreDesVentes`), dans la transaction de sa session, en lecture seule.
 * Le jour d'un arrêt, le dossier suivant n'a encore aucun jour à lui, mais
 * peut déjà porter ce qui a été saisi depuis : la même règle le dit.
 *
 * `"cache"` : le patron montre ses dossiers une fois arrêtés seulement
 * (« Ce que votre comptable voit »). `null` : l'accès n'est pas à elle, ou
 * plus, et la page n'existe pas.
 */
export async function dossierEnCoursDuClient(jeton: string, accesId: string, maintenant: Date = new Date()): Promise<DossierEnCoursPourLeCabinet | "cache" | null> {
  return db.transaction(
    async (tx) => {
      const email = await ouvrirLaSession(tx, jeton);
      if (!email) return null;
      const ouvert = await ouvrirLeClient(tx, email, accesId);
      if (!ouvert) return null;
      if (!ouvert.entreprise.voitEnCours) return "cache";
      return (await dossierDuCabinet(tx, ouvert.entreprise.nom, await lireDossierEnCours(tx, maintenant))).dossier;
    },
    { accessMode: "read only" }
  );
}

/**
 * Un dossier, en cours ou arrêté, dans une transaction dont la session et le
 * client sont DÉJÀ ouverts : les lectures de l'arrêt, sur sa fenêtre
 * (`lireLeDossier`), lignes de banque et tickets entrés seuls. Les entrées
 * brutes gardent leurs pièces.
 */
async function dossierDuCabinet(tx: DbOrTx, entreprise: string, fenetre: FenetreDuDossier) {
  const { entrees } = await lireLeDossier(tx, fenetre);
  const brutes = entrees.map((e) => e.l);
  const numerosPayes = brutes.flatMap((l) => (l.factureEmise ? [l.factureEmise.numero] : []));
  const registre = registreDesVentes(await lireFacturesDuDossier(tx, fenetre, numerosPayes), fenetre);
  const dossier: DossierEnCoursPourLeCabinet = {
    entreprise,
    du: fenetre.du,
    au: fenetre.au,
    lignes: entrees.map(({ l, ecriture }) => ({
      id: l.id,
      jour: l.jour,
      montant: l.montant,
      sens: l.sens,
      libelle: l.libelle,
      contrepartie: l.contrepartie,
      justification: l.justification,
      motif: l.motif,
      ticket: l.ticket,
      factureRecue: l.factureRecue,
      pieceJointe: l.pieceJointe,
      factureEmise: l.factureEmise,
      acompteRecu: l.acompteRecu,
      aJustifier: ligneAJustifier(l),
      piece: pieceDeLaLigne(l) !== null,
      origine: l.origine,
      paieUnAchatDAilleurs: paieUnAchatDAilleurs(ecriture),
    })),
    ventes: registre.periode,
    facturesDAcompte: facturesDAcompteDuDossier(await lireLesFacturesDAcompte(tx), fenetre),
    ventesDAvant: registre.avant,
    annulations: await lireLesAnnulationsDuDossier(tx, fenetre),
  };
  return { dossier, brutes };
}

type ClientOuvert = NonNullable<Awaited<ReturnType<typeof ouvrirLeClient>>>;

/**
 * La fenêtre du dossier demandé : le dossier en cours, si le patron le
 * montre, ou un dossier arrêté par son identifiant, relu sous l'isolation du
 * client. Rien pour un dossier d'ailleurs ou inventé.
 */
async function fenetreDemandee(tx: DbOrTx, ouvert: ClientOuvert, dossier: string, maintenant: Date): Promise<FenetreDuDossier | null> {
  if (dossier === DOSSIER_EN_COURS) return ouvert.entreprise.voitEnCours ? lireDossierEnCours(tx, maintenant) : null;
  if (!estUnIdentifiant(dossier)) return null;
  const [d] = await tx.select({ du: dossiersComptables.du, au: dossiersComptables.au, arreteLe: dossiersComptables.arreteLe }).from(dossiersComptables).where(eq(dossiersComptables.id, dossier)).limit(1);
  return d ? lireFenetreDuDossier(tx, d) : null;
}

/**
 * LA PIÈCE D'UN RANG, dans le dossier en cours (`DOSSIER_EN_COURS`) ou dans
 * un dossier arrêté : la photo du ticket, la facture reçue, celle faite hors
 * de Cause, ou le PDF d'une facture, d'une facture d'acompte ou d'un avoir émis. **Seul un rang de la
 * liste qu'elle voit s'ouvre** (`pieceDuRang`, la règle de l'écran) : le
 * dossier se relit, et une ligne d'un autre dossier, sans pièce, ou d'un
 * autre client ne rend rien. Le dossier en cours caché par le patron non plus.
 *
 * Elle REGARDE, rien ne s'écrit au journal du patron : le journal dit ce qui
 * a été téléchargé, et une pièce regardée ne l'est pas.
 */
export async function pieceDuDossierAuCabinet(jeton: string, accesId: string, dossier: string, rang: string, maintenant: Date = new Date()): Promise<{ cle: string } | null> {
  return db.transaction(
    async (tx) => {
      const email = await ouvrirLaSession(tx, jeton);
      if (!email) return null;
      const ouvert = await ouvrirLeClient(tx, email, accesId);
      if (!ouvert) return null;
      const fenetre = await fenetreDemandee(tx, ouvert, dossier, maintenant);
      if (!fenetre) return null;
      const lu = await dossierDuCabinet(tx, ouvert.entreprise.nom, fenetre);
      const piece = pieceDuRang(rangsDuDossierEnCours(lu.dossier), rang);
      if (!piece) return null;
      if ("ligne" in piece) {
        const ligne = lu.brutes.find((l) => l.id === piece.ligne);
        const fichier = ligne ? pieceDeLaLigne(ligne) : null;
        return fichier ? { cle: fichier.cle } : null;
      }
      const [vente] = await clesDesVentes(tx, [piece]);
      return vente?.cle ? { cle: vente.cle } : null;
    },
    { accessMode: "read only" }
  );
}

/**
 * La clé du PDF de chaque vente, lue par son numéro : une facture émise, une
 * facture d'acompte, ou un avoir. La même lecture pour une pièce ouverte et pour le .zip : une
 * vente ne se lit pas de deux façons selon la porte. `null` : la vente est au
 * dossier, son PDF n'a pas été rangé.
 */
export async function clesDesVentes(tx: DbOrTx, ventes: readonly { genre: GenreDeVente; numero: string }[]): Promise<VenteDuZip[]> {
  const numeros = (genre: GenreDeVente) => ventes.filter((v) => v.genre === genre).map((v) => v.numero);
  const [lesFactures, lesAvoirs, lesAcomptes] = await Promise.all([
    numeros("facture").length
      ? tx.select({ numero: factures.numeroCommercial, cle: factures.pdfStorageKey }).from(factures).where(and(inArray(factures.numeroCommercial, numeros("facture")), eq(factures.statut, "emise")))
      : [],
    numeros("avoir").length ? tx.select({ numero: avoirs.numero, cle: avoirs.pdfStorageKey }).from(avoirs).where(inArray(avoirs.numero, numeros("avoir"))) : [],
    numeros("acompte").length
      ? tx.select({ numero: facturesDAcompte.numero, cle: facturesDAcompte.pdfStorageKey }).from(facturesDAcompte).where(inArray(facturesDAcompte.numero, numeros("acompte")))
      : [],
  ]);
  const cle = {
    facture: new Map(lesFactures.map((f) => [f.numero, f.cle])),
    avoir: new Map(lesAvoirs.map((a) => [a.numero, a.cle])),
    acompte: new Map(lesAcomptes.map((a) => [a.numero, a.cle])),
  };
  return ventes.map((v) => ({ genre: v.genre, numero: v.numero, cle: cle[v.genre].get(v.numero) ?? null }));
}

/** Un rang trouvé par la recherche, et le dossier où sa pièce s'ouvre. */
export type PieceDeLExercice = RangDuCabinet & { dossier: string };

/**
 * TOUT CE QUE LA RECHERCHE PARCOURT SUR UN EXERCICE (sa planche du
 * 8 décembre) : les ventes et la banque du dossier en cours, s'il est montré
 * et s'il est de cet exercice, puis de chacun de ses dossiers arrêtés
 * (`dossiersDeLExercice`, le rangement de l'écran). Les lectures sont celles
 * de l'arrêt, dossier par dossier : ce qu'elle trouve est ce que chaque
 * dossier contient, chaque entrée une fois (`rangsCherches`).
 */
export async function piecesDeLExercice(jeton: string, accesId: string, exercice: number | null, maintenant: Date = new Date()): Promise<PieceDeLExercice[] | null> {
  return db.transaction(
    async (tx) => {
      const email = await ouvrirLaSession(tx, jeton);
      if (!email) return null;
      const ouvert = await ouvrirLeClient(tx, email, accesId);
      if (!ouvert) return null;
      if (exercice === null) return [];
      const { nom, moisFin, voitEnCours } = ouvert.entreprise;
      const fenetres: { dossier: string; fenetre: FenetreDuDossier }[] = [];
      if (voitEnCours) {
        const enCours = await lireDossierEnCours(tx, maintenant);
        if (enCoursDansLExercice(enCours, exercice, moisFin)) fenetres.push({ dossier: DOSSIER_EN_COURS, fenetre: enCours });
      }
      const arretes = await tx.select({ id: dossiersComptables.id, du: dossiersComptables.du, au: dossiersComptables.au, arreteLe: dossiersComptables.arreteLe }).from(dossiersComptables);
      for (const d of dossiersDeLExercice(arretes, exercice, moisFin)) fenetres.push({ dossier: d.id, fenetre: await lireFenetreDuDossier(tx, d) });
      const pieces: PieceDeLExercice[] = [];
      for (const { dossier, fenetre } of fenetres) {
        for (const r of rangsCherches(rangsDuDossierEnCours((await dossierDuCabinet(tx, nom, fenetre)).dossier))) pieces.push({ ...r, dossier });
      }
      return pieces;
    },
    { accessMode: "read only" }
  );
}

export type FichierPourLeCabinet = { contenu: Uint8Array; nom: string; forme: FormeDuDossier };

/**
 * Un fichier d'un dossier arrêté, et sa ligne au journal du patron. **Le
 * fichier se lit DANS la transaction** : un stockage qui refuse annule la
 * ligne, et le journal ne dit jamais « téléchargé » pour rien.
 */
export async function fichierPourLeComptable(
  jeton: string,
  accesId: string,
  dossierId: string,
  forme: FormeDuDossier,
  maintenant: Date = new Date()
): Promise<FichierPourLeCabinet | null> {
  if (!estUnIdentifiant(dossierId)) return null;
  return db.transaction(async (tx) => {
    const email = await ouvrirLaSession(tx, jeton);
    if (!email) return null;
    const ouvert = await ouvrirLeClient(tx, email, accesId);
    if (!ouvert) return null;
    const [d] = await tx.select().from(dossiersComptables).where(eq(dossiersComptables.id, dossierId)).limit(1);
    if (!d) return null;
    const choix = fichiersDuDossierArrete(d, ouvert.entreprise.siret)[forme];
    // Un dossier rangé avant le 24 novembre 2026 n'a que son PDF.
    if (!choix.cle) return null;
    const contenu = await lireObjet(choix.cle);
    await tx.insert(journalComptable).values({ entrepriseId: ouvert.acces.entrepriseId, accesId: ouvert.acces.id, quoi: "telechargement", fichier: choix.nom, le: maintenant });
    return { contenu: new Uint8Array(contenu), nom: choix.nom, forme };
  });
}

/**
 * LE DOSSIER ARRÊTÉ QU'ELLE VÉRIFIE LIGNE À LIGNE (sa réponse du 15 décembre
 * 2026, « il faut que la comptable puisse rejeter une ligne ») : sa session,
 * l'accès à SON client, puis le dossier, lu sous l'entreprise ainsi posée. La
 * transaction est celle de l'appelant, qui y écrit ses verdicts
 * (`verification-comptable.ts`) : elle n'est donc pas en lecture seule.
 *
 * Le dossier en cours ne s'ouvre pas ici : il bouge encore, et un verdict se
 * pose sur une ligne telle qu'un arrêt l'a figée.
 */
export async function ouvrirLeDossierDuCabinet(tx: DbOrTx, jeton: string, accesId: string, dossierId: string) {
  if (!estUnIdentifiant(dossierId)) return null;
  const email = await ouvrirLaSession(tx, jeton);
  if (!email) return null;
  const ouvert = await ouvrirLeClient(tx, email, accesId);
  if (!ouvert) return null;
  const [dossier] = await tx.select().from(dossiersComptables).where(eq(dossiersComptables.id, dossierId)).limit(1);
  return dossier ? { email, entreprise: ouvert.entreprise.nom, moisFin: ouvert.entreprise.moisFin, dossier } : null;
}

/**
 * CE QU'UN DOSSIER ARRÊTÉ EMPORTE DANS SON .ZIP (sa planche du 8 décembre,
 * « Tout le mois, rangé ») : le nom du .zip, et chaque fichier rangé avec la
 * clé d'où il se lit (`fichiersDuZip`). Les lectures sont celles de l'arrêt,
 * dans une transaction qui ne fait que lire : les fichiers, eux, se lisent
 * hors d'elle, un à un, pendant que le .zip part (`zip/route.ts`).
 *
 * Rien ne s'écrit ici au journal du patron : c'est `noterLeZip`, une fois
 * tout parti.
 */
export async function zipPourLeComptable(jeton: string, accesId: string, dossierId: string): Promise<{ nom: string; fichiers: FichierDuZip[] } | null> {
  if (!estUnIdentifiant(dossierId)) return null;
  return db.transaction(
    async (tx) => {
      const email = await ouvrirLaSession(tx, jeton);
      if (!email) return null;
      const ouvert = await ouvrirLeClient(tx, email, accesId);
      if (!ouvert) return null;
      const [d] = await tx.select().from(dossiersComptables).where(eq(dossiersComptables.id, dossierId)).limit(1);
      if (!d) return null;
      const lu = await dossierDuCabinet(tx, ouvert.entreprise.nom, await lireFenetreDuDossier(tx, d));
      const dAilleurs = new Set(lu.dossier.lignes.filter((l) => l.paieUnAchatDAilleurs).map((l) => l.id));
      const lignes = lu.brutes.flatMap((l) => {
        const piece = pieceDeLaLigne(l);
        return piece ? [{ ...l, cle: piece.cle, paieUnAchatDAilleurs: dAilleurs.has(l.id) }] : [];
      });
      return {
        nom: nomDuZip(ouvert.entreprise.nom, d),
        fichiers: fichiersDuZip({
          ventes: await clesDesVentes(
            tx,
            registreEnSuite(lu.dossier.ventes, lu.dossier.facturesDAcompte).map((v) => (estUneFactureDAcompte(v) ? { genre: "acompte" as const, numero: v.numero } : v))
          ),
          lignes,
          dossier: d,
          siret: ouvert.entreprise.siret,
        }),
      };
    },
    { accessMode: "read only" }
  );
}

/**
 * Le .zip est parti : sa ligne au journal du patron, qu'il voit sous « Votre
 * comptable ». `false` quand la session ou l'accès ne tient plus : la route
 * fait alors tomber le .zip, qui ne part pas sans que l'artisan le voie.
 */
export async function noterLeZip(jeton: string, accesId: string, nom: string, maintenant: Date = new Date()): Promise<boolean> {
  return db.transaction(async (tx) => {
    const email = await ouvrirLaSession(tx, jeton);
    if (!email) return false;
    const ouvert = await ouvrirLeClient(tx, email, accesId);
    if (!ouvert) return false;
    await tx.insert(journalComptable).values({ entrepriseId: ouvert.acces.entrepriseId, accesId: ouvert.acces.id, quoi: "telechargement", fichier: nom, le: maintenant });
    return true;
  });
}
