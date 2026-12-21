import { createHash } from "node:crypto";
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, notInArray, sql, type SQL } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { chantiers, clients, envoisPieces, fichiersAPurger, piecesImportees } from "../db/schema";
import type { Ctx } from "./context";
import type { ChampsLus } from "@/lib/import-pieces";
import { statutApresLecture, type PieceLueDuPdf } from "@/lib/import-pieces";
import type { ClientAPoser } from "@/lib/import-tableau";
import { complementsPourFiche } from "@/lib/rapprochement-client";
import { annulationAdmise, resteAAnnuler } from "@/lib/delai-annuler";
import { logger } from "../logger";

/**
 * DEVIS ET FACTURES IMPORTÉS — le dépôt (migration 0136).
 *
 * **Rien ne sort de `withEntreprise`** (`CLAUDE.md` §3) : ces pièces portent
 * le nom, l'adresse et ce qu'a payé chaque client d'un artisan.
 *
 * **Une pièce n'est jamais lue deux fois en même temps.** Chaque envoi de
 * fichier relance la lecture (`after()`), et plusieurs peuvent tourner
 * ensemble : `prendrePiecesALire` les réserve par `FOR UPDATE SKIP LOCKED`, et
 * une lecture interrompue (serveur redémarré) se reprend après dix minutes.
 */

export type EnvoiEnBase = typeof envoisPieces.$inferSelect;
export type PieceEnBase = typeof piecesImportees.$inferSelect;

type Tx = Parameters<Parameters<typeof withEntreprise>[2]>[0];

/**
 * **UN ENVOI NE CONNAÎT QU'UN RANGEMENT** (3 novembre 2026).
 *
 * « Annuler » défait le rangement d'un envoi : ses pièces rangées, ses fiches
 * créées, ses cases complétées. Son import du 3 novembre en a rangé 48 sur 51,
 * trois devis sans nom lisible restant à ranger. Rangés plus tard dans le
 * même envoi, ils auraient fait du premier rangement et du second un seul
 * « Annuler » : défaire le second aurait détaché de leurs fiches 48 pièces
 * acceptées depuis longtemps. Ce qui reste d'un envoi rangé part donc dans un
 * envoi neuf avant tout nouveau rangement.
 *
 * **Et ce qui reste suit toujours le DERNIER envoi**, parce que c'est le seul
 * que la bande de « Vos clients » et l'écran d'import regardent
 * (`envoiEnCours`) : laissé derrière un envoi plus récent, il n'aurait plus de
 * porte. D'où les trois appelants : le second rangement lui-même, l'envoi
 * suivant (`creerEnvoi`) et un tableau (`rangerTableau`).
 *
 * Écarté : marquer chaque pièce du rangement qui l'a posée. C'était une
 * colonne et une migration, pour tenir la même règle.
 *
 * Un envoi jamais rangé ne se vide pas : il se reprend (`creerEnvoi`).
 */
async function emporterLesRestes(tx: Tx, depuis: EnvoiEnBase | undefined, vers: string): Promise<number> {
  if (!depuis?.rangeLe) return 0;
  const emportees = await tx
    .update(piecesImportees)
    .set({ envoiId: vers, updatedAt: new Date() })
    .where(and(eq(piecesImportees.envoiId, depuis.id), ne(piecesImportees.statut, "rangee")))
    .returning({ id: piecesImportees.id });
  return emportees.length;
}

/** Le plus récent, verrouillé : deux gestes sur le même envoi passent l'un après l'autre. */
async function dernierEnvoi(tx: Tx): Promise<EnvoiEnBase | undefined> {
  const [dernier] = await tx.select().from(envoisPieces).orderBy(desc(envoisPieces.createdAt)).limit(1).for("update");
  return dernier;
}

export type OuvertureEnvoi = { ok: true; envoi: EnvoiEnBase } | { ok: false; raison: string };

/**
 * Ouvre un envoi, ou reprend celui qui n'est pas rangé. `clientId` : l'import
 * part de la fiche de ce client, et tout ce qu'il apporte se rangera chez lui
 * (sa demande du 8 novembre 2026, migration 0177).
 *
 * **Un envoi ne change jamais de destination.** Reprendre un envoi ouvert
 * ailleurs, ou emporter les restes d'un envoi d'une autre destination,
 * rangerait chez Bernard ce qui devait se ranger par les noms, ou l'inverse,
 * sans que rien ne le montre. Ces deux cas se refusent, et la phrase dit quoi
 * faire ; l'écran d'import les évite déjà, en reprenant d'abord ce qui attend
 * (`envoiAReprendre`).
 */
export async function creerEnvoi(ctx: Ctx, nom: string, attendues: number, clientId: string | null = null): Promise<OuvertureEnvoi> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    if (clientId) {
      const [client] = await tx
        .select({ id: clients.id })
        .from(clients)
        .where(and(eq(clients.id, clientId), isNull(clients.deletedAt), isNull(clients.effaceLe)))
        .limit(1);
      if (!client) return { ok: false, raison: "Ce client n’existe plus." };
    }
    const memeDestination = (e: EnvoiEnBase) => (e.clientId ?? null) === clientId;
    const AILLEURS = "Un autre import attend d’être rangé. Rangez-le d’abord.";
    // **Un envoi pas encore rangé se REPREND** au lieu d'en ouvrir un second :
    // c'est ainsi qu'un envoi coupé (appli fermée) repart où il en était quand
    // il choisit à nouveau le même fichier. Ouvrir un second envoi laisserait
    // les pièces du premier sans écran pour les ranger.
    const dernier = await dernierEnvoi(tx);
    if (dernier && !dernier.rangeLe) {
      if (!memeDestination(dernier)) return { ok: false, raison: AILLEURS };
      const [repris] = await tx
        .update(envoisPieces)
        .set({ attendues: Math.max(dernier.attendues, attendues) })
        .where(eq(envoisPieces.id, dernier.id))
        .returning();
      return { ok: true, envoi: repris };
    }
    if (dernier && !memeDestination(dernier) && (await restesDe(tx, dernier)) > 0) return { ok: false, raison: AILLEURS };
    // **Un envoi déjà rangé ne se reprend pas, même s'il garde des restes** :
    // il porterait un second rangement. Ses restes partent avec l'envoi neuf,
    // et se rangent avec ce qu'il apporte (`emporterLesRestes`).
    const [e] = await tx
      .insert(envoisPieces)
      .values({ entrepriseId: ctx.entrepriseId, nom: nom.slice(0, 160), attendues, clientId, createdBy: ctx.utilisateurId })
      .returning();
    const restes = await emporterLesRestes(tx, dernier, e.id);
    if (restes === 0) return { ok: true, envoi: e };
    // Il attend ce qu'il annonce plus ce qui restait : « 3 sur 13 », jamais « 13 sur 10 ».
    const [avecLesRestes] = await tx
      .update(envoisPieces)
      .set({ attendues: attendues + restes })
      .where(eq(envoisPieces.id, e.id))
      .returning();
    return { ok: true, envoi: avecLesRestes };
  });
}

/** Ce qu'un envoi rangé a laissé : ce qu'un envoi neuf emporterait. */
async function restesDe(tx: Tx, envoi: EnvoiEnBase): Promise<number> {
  if (!envoi.rangeLe) return 0;
  const [{ n }] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(piecesImportees)
    .where(and(eq(piecesImportees.envoiId, envoi.id), ne(piecesImportees.statut, "rangee")));
  return n;
}

/**
 * Les empreintes déjà gardées, parmi celles annoncées. L'écran ne renvoie pas
 * ce qui est déjà là : un envoi coupé reprend où il en était, et un même zip
 * importé deux fois ne double rien.
 */
export async function empreintesConnues(ctx: Ctx, empreintes: string[]): Promise<string[]> {
  if (empreintes.length === 0) return [];
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select({ e: piecesImportees.empreinte })
      .from(piecesImportees)
      .where(inArray(piecesImportees.empreinte, empreintes));
    return lignes.map((l) => l.e);
  });
}

/**
 * L'envoi est fini : il attend désormais ce qui est vraiment arrivé. Les
 * fichiers refusés en route (format, poids) ne doivent pas laisser la bande
 * attendre pour toujours une pièce qui ne viendra pas.
 */
export async function fermerEnvoi(ctx: Ctx, id: string): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await reduireLEnvoi(tx, id);
  });
}

/**
 * **L'envoi n'attend plus que ce qu'il porte ; vide, il part.** Des pièces
 * l'ont quitté sans être rangées : refusées en route (`fermerEnvoi`), lignes
 * d'un tableau annulé (`annulerRangement`), pièces retirées avant de ranger
 * (`rangerEnvoiSelonLePlan`). Vide, la bande de Vos clients annoncerait
 * « 0 sur 312 » ; gardé avec son ancien compte, elle lisait « 1 sur 3 », puis
 * « Envoi interrompu », et l'import ne le reprenait plus (`envoiAReprendre`).
 */
async function reduireLEnvoi(tx: Tx, envoiId: string): Promise<number> {
  const [{ n }] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(piecesImportees)
    .where(eq(piecesImportees.envoiId, envoiId));
  if (n === 0) await tx.delete(envoisPieces).where(eq(envoisPieces.id, envoiId));
  else await tx.update(envoisPieces).set({ attendues: n }).where(eq(envoisPieces.id, envoiId));
  return n;
}

/**
 * Efface des pièces importées, et met leurs fichiers dans la file de purge :
 * le fichier part après la transaction, jamais avant (une transaction annulée
 * ne laisse pas une pièce sans fichier). Une ligne de tableau n'a pas de
 * fichier (migration 0154). Rend le nombre de pièces parties.
 *
 * Trois appelants : une pièce rangée supprimée (`supprimerPieceImportee`),
 * les pièces retirées avant de ranger (`rangerEnvoiSelonLePlan`), et celles
 * d'un client effacé (`effacerClientDans`).
 */
export async function effacerDesPiecesDans(tx: Tx, quelles: SQL | undefined): Promise<number> {
  const parties = await tx.delete(piecesImportees).where(quelles).returning({ cle: piecesImportees.fichierCle });
  for (const { cle } of parties) if (cle) await tx.insert(fichiersAPurger).values({ storageKey: cle });
  return parties.length;
}

export async function getEnvoi(ctx: Ctx, id: string): Promise<EnvoiEnBase | undefined> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [e] = await tx.select().from(envoisPieces).where(eq(envoisPieces.id, id)).limit(1);
    return e;
  });
}

/** Garde une pièce. `null` : elle était déjà là (même empreinte). */
export async function deposerPiece(
  ctx: Ctx,
  p: { envoiId: string; empreinte: string; fichierCle: string; fichierNom: string | null }
): Promise<PieceEnBase | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .insert(piecesImportees)
      .values({ entrepriseId: ctx.entrepriseId, ...p })
      .onConflictDoNothing()
      .returning();
    return ligne ?? null;
  });
}

const REPRISE_APRES = "10 minutes";

/** Réserve jusqu'à `combien` pièces à lire, dont celles d'une lecture interrompue. */
export async function prendrePiecesALire(ctx: Ctx, combien: number): Promise<{ id: string; fichierCle: string }[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const r = await tx.execute(sql`
      UPDATE pieces_importees SET statut = 'en_lecture', lecture_commencee_le = now(), updated_at = now()
       WHERE id IN (
         SELECT id FROM pieces_importees
          WHERE statut = 'a_lire'
             OR (statut = 'en_lecture' AND lecture_commencee_le < now() - ${REPRISE_APRES}::interval)
          ORDER BY created_at
          LIMIT ${combien}
          FOR UPDATE SKIP LOCKED)
      RETURNING id, fichier_cle`);
    return (r.rows as { id: string; fichier_cle: string }[]).map((l) => ({ id: l.id, fichierCle: l.fichier_cle }));
  });
}

export async function noterLecture(ctx: Ctx, id: string, champs: ChampsLus): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(piecesImportees)
      .set({
        statut: statutApresLecture(champs),
        genre: champs.genre,
        numero: champs.numero,
        jour: champs.jour,
        montantTtc: champs.montantTtc,
        // Le HT trouvé à la lecture est cherché ; absent, `chercherLesHt` le
        // cherchera une fois, l'IA comprise (sa réponse du 8 novembre 2026).
        montantHt: champs.montantHt,
        htChercheLe: champs.montantHt ? new Date() : null,
        nomLu: champs.nomLu,
        adresseLue: champs.adresseLue?.slice(0, 300) ?? null,
        telephoneLu: champs.telephoneLu?.slice(0, 40) ?? null,
        chantierLu: champs.chantierLu?.slice(0, 300) ?? null,
        objet: champs.objetLu?.slice(0, 200) ?? null,
        objetChercheLe: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(piecesImportees.id, id), eq(piecesImportees.statut, "en_lecture")));
  });
}

/** Une pièce dont le fichier ne se lit pas du tout : elle passe à vérifier, sans rien deviner. */
export async function noterIllisible(ctx: Ctx, id: string): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(piecesImportees)
      .set({ statut: "a_verifier", updatedAt: new Date() })
      .where(and(eq(piecesImportees.id, id), eq(piecesImportees.statut, "en_lecture")));
  });
}

// ─── Ce que l'écran montre ────────────────────────────────────────────────

/**
 * Où en est l'envoi. **Les comptes disent ce qui RESTE** (3 novembre 2026) :
 * une pièce rangée n'est plus attendue, ni reçue, ni lue. Sans quoi la bande
 * annoncerait « 51 documents lus » pour trois devis à nommer.
 */
export type EtatEnvoi = {
  id: string;
  nom: string;
  /** Ouvert depuis la fiche de ce client (migration 0177) ; `null` : depuis Vos clients. */
  clientId: string | null;
  attendues: number;
  /** Arrivées sur le serveur, et pas encore rangées. */
  recues: number;
  /** Lues, qu'elles se rangent seules ou soient à vérifier. */
  lues: number;
  aVerifier: number;
  pretes: number;
  /** Les pièces de son rangement : « N documents rangés ». */
  rangees: number;
  /**
   * Ce qu'il reste de temps à « Annuler » ce rangement, en millisecondes,
   * compté à l'heure du SERVEUR ; `null` : rien à annuler. L'écran pose son
   * minuteur sur ce chiffre, jamais sur l'heure du téléphone.
   */
  annulableMs: number | null;
  /** L'arrivée de la dernière pièce : passé deux minutes sans rien, l'envoi est coupé. */
  derniereArrivee: Date | null;
};

/**
 * L'envoi le plus récent, tant qu'il a quelque chose à dire : une lecture en
 * cours, des pièces à ranger, ou « Annuler » pendant les six secondes qui
 * suivent un rangement (`ANNULER_PENDANT_MS`). `null` : rien en cours.
 *
 * **Le bandeau « N documents rangés » part au bout de ses six secondes, que
 * tout soit rangé ou non** (sa capture du 3 novembre 2026, *« il faut qu'il
 * disparaisse un jour »*). Avant, l'envoi n'était lâché qu'une fois TOUT
 * rangé : trois pièces sans nom gardaient le bandeau pour toujours. Ce qui
 * reste se montre ensuite comme avant tout rangement.
 */
export async function envoiEnCours(ctx: Ctx): Promise<EtatEnvoi | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [e] = await tx.select().from(envoisPieces).orderBy(desc(envoisPieces.createdAt)).limit(1);
    if (!e) return null;
    const [{ derniere }] = await tx
      .select({ derniere: sql<Date | null>`max(${piecesImportees.createdAt})` })
      .from(piecesImportees)
      .where(eq(piecesImportees.envoiId, e.id));
    const comptes = await tx
      .select({ statut: piecesImportees.statut, n: sql<number>`count(*)::int` })
      .from(piecesImportees)
      .where(eq(piecesImportees.envoiId, e.id))
      .groupBy(piecesImportees.statut);
    const n = (s: string) => comptes.find((c) => c.statut === s)?.n ?? 0;
    const rangees = n("rangee");
    const restent = comptes.reduce((t, c) => t + c.n, 0) - rangees;
    const annulableMs = e.rangeLe ? resteAAnnuler(e.rangeLe, Date.now()) : null;
    // Rien ne reste, et ce qui a été rangé ne s'annule plus : la bande s'en va.
    if (restent === 0 && annulableMs === null && (rangees > 0 || e.rangeLe)) return null;
    return {
      id: e.id,
      nom: e.nom,
      clientId: e.clientId,
      // **Un envoi rangé n'attend plus rien** : il ne se range qu'arrivé en
      // entier, et ne se reprend plus (`creerEnvoi`). Déduire ses pièces
      // rangées de ce qu'il annonçait mentait dès qu'un client supprimé en
      // emportait : « 1 sur 3 » se lisait « Envoi interrompu ».
      attendues: e.rangeLe ? restent : Math.max(e.attendues - rangees, restent),
      recues: restent,
      lues: n("lue") + n("a_verifier"),
      aVerifier: n("a_verifier"),
      pretes: n("lue"),
      rangees,
      annulableMs,
      derniereArrivee: derniere ? new Date(derniere) : null,
    };
  });
}

/**
 * Les pièces lues d'un envoi, à ranger : ce que l'écran « Par client » montre,
 * et ce que le rangement relit. **Le même ordre des deux côtés** (arrivée, puis
 * identifiant) : le rang d'une pièce est sa place ici (`lignesDesPdf`).
 */
export async function piecesLuesDeLEnvoi(ctx: Ctx, envoiId: string): Promise<PieceLueDuPdf[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    tx
      .select({
        id: piecesImportees.id,
        genre: piecesImportees.genre,
        numero: piecesImportees.numero,
        jour: piecesImportees.jour,
        montantTtc: piecesImportees.montantTtc,
        nomLu: piecesImportees.nomLu,
        adresseLue: piecesImportees.adresseLue,
        telephoneLu: piecesImportees.telephoneLu,
        chantierLu: piecesImportees.chantierLu,
        objetLu: piecesImportees.objet,
      })
      .from(piecesImportees)
      .where(and(eq(piecesImportees.envoiId, envoiId), inArray(piecesImportees.statut, ["lue", "a_verifier"])))
      .orderBy(asc(piecesImportees.createdAt), asc(piecesImportees.id))
  );
}

/** Ce qu'un rangement a écrit dans des cases vides, pour qu'« Annuler » les vide. */
type CaseCompletee = { clientId: string; champ: "adresse" | "telephone"; valeur: string };

/**
 * La fiche que le plan désigne : celle qu'il a déjà, dont seules les cases
 * VIDES se complètent (sa réponse du 28 octobre, `complementsPourFiche`), ou
 * une fiche neuve. Une seule écriture pour les tableaux et les PDF.
 */
async function ficheDuPlan(
  tx: Parameters<Parameters<typeof withEntreprise>[2]>[0],
  ctx: Ctx,
  c: ClientAPoser,
  crees: string[],
  completees: CaseCompletee[]
): Promise<string> {
  if (c.existant) {
    const [fiche] = await tx
      .select({ id: clients.id, nom: clients.nom, telephone: clients.telephone, email: clients.email, adresse: clients.adresse, creeLe: clients.createdAt })
      .from(clients)
      .where(and(eq(clients.id, c.existant), isNull(clients.deletedAt), isNull(clients.effaceLe)))
      .limit(1);
    // Retirée entre la lecture et le rangement : tout s'annule, et la
    // relecture la verra absente.
    if (!fiche) throw new Error("Une fiche du rangement a disparu pendant le rangement.");
    const plus = complementsPourFiche(fiche, { nom: fiche.nom, adresse: c.adresse, telephone: c.telephone });
    if (plus.adresse || plus.telephone) {
      await tx
        .update(clients)
        .set({ ...(plus.adresse ? { adresse: plus.adresse } : {}), ...(plus.telephone ? { telephone: plus.telephone } : {}), updatedAt: new Date() })
        .where(eq(clients.id, fiche.id));
      if (plus.adresse) completees.push({ clientId: fiche.id, champ: "adresse", valeur: plus.adresse });
      if (plus.telephone) completees.push({ clientId: fiche.id, champ: "telephone", valeur: plus.telephone });
    }
    return fiche.id;
  }
  // Les colonnes de `creerClient`, et elles seules.
  const [neuf] = await tx
    .insert(clients)
    .values({
      entrepriseId: ctx.entrepriseId,
      nom: c.nom,
      ...(c.adresse ? { adresse: c.adresse } : {}),
      ...(c.telephone ? { telephone: c.telephone } : {}),
      createdBy: ctx.utilisateurId,
    })
    .returning({ id: clients.id });
  crees.push(neuf.id);
  return neuf.id;
}

/**
 * Range les PDF d'un envoi selon le plan que l'écran a montré
 * (`planDeRangement` sur `lignesDesPdf`), **d'un seul tenant**, comme un
 * tableau : les fiches, les cases complétées et les pièces réussissent
 * ensemble ou pas du tout.
 *
 * Chaque pièce garde le nom tel qu'il est lu ou tapé, son genre (lu ou
 * répondu) et l'adresse de son chantier. Ce que le plan ne range pas (un nom
 * qui attend, deux clients d'un même nom sans adresse) reste à ranger.
 */
export async function rangerEnvoiSelonLePlan(
  ctx: Ctx,
  envoiId: string,
  aPoser: readonly ClientAPoser[],
  idDuRang: ReadonlyMap<number, string>,
  /**
   * Les pièces qu'il a retirées (`CorrectionDeLigne.retiree`) : elles ne sont
   * pas à lui, et partent avant le rangement, fichier compris. Laissées dans
   * l'envoi, elles revenaient à chaque ouverture de l'import, et rien ne
   * pouvait les écarter (vu en figeant la planche du 21 décembre 2026).
   */
  retirees: readonly string[] = []
): Promise<{ rangees: number; clientsCrees: number; completees: number; retirees: number }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // Verrouillé : deux onglets qui rangent le même envoi passent l'un après l'autre.
    const [envoi] = await tx.select().from(envoisPieces).where(eq(envoisPieces.id, envoiId)).limit(1).for("update");
    if (!envoi) return { rangees: 0, clientsCrees: 0, completees: 0, retirees: 0 };
    // Une pièce de l'envoi, pas encore rangée : rien d'autre ne se retire ici.
    const parties =
      retirees.length === 0
        ? 0
        : await effacerDesPiecesDans(
            tx,
            and(eq(piecesImportees.envoiId, envoi.id), inArray(piecesImportees.id, [...retirees]), inArray(piecesImportees.statut, ["lue", "a_verifier"]))
          );
    // Rangée ou effacée entre-temps par un autre onglet : tout s'annule,
    // comme pour une pièce à ranger qui a changé.
    if (parties !== retirees.length) throw new Error("Une pièce retirée a changé pendant le rangement.");
    // Rien à ranger : rien ne s'écrit, et le rangement d'avant garde son
    // « Annuler ». Des pièces retirées : l'envoi n'attend plus qu'elles.
    if (!aPoser.some((c) => c.pieces.some((p) => idDuRang.has(p.rang)))) {
      if (parties > 0) await reduireLEnvoi(tx, envoi.id);
      return { rangees: 0, clientsCrees: 0, completees: 0, retirees: parties };
    }
    // Déjà rangé une fois : ce qui reste se range dans un envoi neuf, et
    // « Annuler » ne défera que ce rangement-ci (`emporterLesRestes`).
    let ici = envoi.id;
    if (envoi.rangeLe) {
      const [neuf] = await tx
        .insert(envoisPieces)
        .values({ entrepriseId: ctx.entrepriseId, nom: envoi.nom, attendues: 1, clientId: envoi.clientId, createdBy: ctx.utilisateurId })
        .returning({ id: envoisPieces.id });
      const restes = await emporterLesRestes(tx, envoi, neuf.id);
      await tx.update(envoisPieces).set({ attendues: Math.max(restes, 1) }).where(eq(envoisPieces.id, neuf.id));
      ici = neuf.id;
    }
    const crees: string[] = [];
    const completees: CaseCompletee[] = [];
    let rangees = 0;
    for (const c of aPoser) {
      const ids = c.pieces.map((p) => idDuRang.get(p.rang)).filter((id): id is string => !!id);
      if (ids.length === 0) continue;
      const clientId = await ficheDuPlan(tx, ctx, c, crees, completees);
      for (const p of c.pieces) {
        const id = idDuRang.get(p.rang);
        if (!id) continue;
        const posee = await tx
          .update(piecesImportees)
          .set({ clientId, statut: "rangee", nomLu: p.nom, genre: p.genre, objet: p.objet, adresseChantier: p.chantier, updatedAt: new Date() })
          .where(and(eq(piecesImportees.id, id), eq(piecesImportees.envoiId, ici), inArray(piecesImportees.statut, ["lue", "a_verifier"])))
          .returning({ id: piecesImportees.id });
        // Une pièce rangée entre-temps par un autre onglet : tout s'annule,
        // plutôt qu'une fiche créée sans ses pièces.
        if (posee.length === 0) throw new Error("Une pièce du rangement a changé pendant le rangement.");
        rangees++;
      }
    }
    await tx
      .update(envoisPieces)
      .set({ clientsCrees: crees, casesCompletees: completees, rangeLe: new Date() })
      .where(eq(envoisPieces.id, ici));
    return { rangees, clientsCrees: crees.length, completees: completees.length, retirees: parties };
  });
}

// ─── Un tableau (28 octobre 2026) ─────────────────────────────────────────

/** Ce qu'un tableau a rangé, pour la phrase qui le dit. */
export type BilanTableau = {
  envoiId: string | null;
  rangees: number;
  clientsCrees: number;
  /** Déjà importées : ce tableau une seconde fois, ou le PDF de la même pièce. */
  dejaLa: number;
  /** Cases vides de fiches déjà là, complétées. */
  completees: number;
};

/** Ce qui empêche de ranger deux fois la même ligne, d'un import à l'autre. */
function empreinteDeLigne(cle: string): string {
  return createHash("sha256").update(`tableau|${cle}`).digest("hex");
}

const numeroCompare = (genre: string | null, numero: string) => `${genre}|${numero.replace(/\s+/g, "").toUpperCase()}`;

/**
 * Range un tableau, **d'un seul tenant** : les fiches créées, les cases vides
 * complétées et les pièces posées réussissent ensemble ou pas du tout. Un
 * rangement à moitié fait laisserait des fiches sans pièces, que rien ne
 * désignerait à « Annuler ».
 *
 * `aPoser` sort de `planDeRangement` (`src/lib/import-tableau.ts`) : l'écran a
 * montré ce plan-là, ligne pour ligne.
 *
 * **Une pièce déjà là ne se range pas deux fois** : même ligne d'un tableau
 * déjà importé (son empreinte), ou même numéro qu'une pièce importée en PDF.
 * Une fiche qui n'aurait plus aucune pièce ne se crée pas.
 *
 * **Une fiche déjà là ne voit que ses cases VIDES complétées** (sa réponse du
 * 28 octobre), par la règle de toute l'appli, `complementsPourFiche` ; ce qui
 * est écrit est noté sur l'envoi, pour qu'« Annuler » le vide à nouveau.
 */
export async function rangerTableau(ctx: Ctx, nom: string, aPoser: readonly ClientAPoser[]): Promise<BilanTableau> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const toutes = aPoser.flatMap((c) => c.pieces.map((p) => empreinteDeLigne(p.cle)));
    const connues = new Set<string>();
    for (let i = 0; i < toutes.length; i += 1000) {
      const lignes = await tx
        .select({ e: piecesImportees.empreinte })
        .from(piecesImportees)
        .where(inArray(piecesImportees.empreinte, toutes.slice(i, i + 1000)));
      for (const l of lignes) connues.add(l.e);
    }
    const numeros = new Set(
      (
        await tx
          .select({ genre: piecesImportees.genre, numero: piecesImportees.numero })
          .from(piecesImportees)
          .where(isNotNull(piecesImportees.numero))
      ).map((l) => numeroCompare(l.genre, l.numero!))
    );
    const retenus = aPoser
      .map((c) => ({
        ...c,
        pieces: c.pieces.filter(
          (p) => !connues.has(empreinteDeLigne(p.cle)) && !(p.numero && numeros.has(numeroCompare(p.genre, p.numero)))
        ),
      }))
      .filter((c) => c.pieces.length > 0);
    const total = retenus.reduce((t, c) => t + c.pieces.length, 0);
    if (total === 0) return { envoiId: null, rangees: 0, clientsCrees: 0, dejaLa: toutes.length, completees: 0 };

    const dernier = await dernierEnvoi(tx);
    const [envoi] = await tx
      .insert(envoisPieces)
      .values({ entrepriseId: ctx.entrepriseId, nom: nom.trim().slice(0, 160) || "Tableau", attendues: total, createdBy: ctx.utilisateurId })
      .returning({ id: envoisPieces.id });
    // Ce qu'un rangement de PDF a laissé suit le tableau : il devient le dernier envoi.
    await emporterLesRestes(tx, dernier, envoi.id);

    const crees: string[] = [];
    const completees: CaseCompletee[] = [];
    const lignes: (typeof piecesImportees.$inferInsert)[] = [];
    for (const c of retenus) {
      const clientId = await ficheDuPlan(tx, ctx, c, crees, completees);
      for (const p of c.pieces) {
        lignes.push({
          entrepriseId: ctx.entrepriseId,
          envoiId: envoi.id,
          empreinte: empreinteDeLigne(p.cle),
          fichierCle: null,
          statut: "rangee",
          genre: p.genre,
          numero: p.numero,
          jour: p.jour,
          montantTtc: p.montant,
          nomLu: p.nom,
          objet: p.objet,
          adresseChantier: p.chantier,
          clientId,
        });
      }
    }
    let rangees = 0;
    for (let i = 0; i < lignes.length; i += 500) {
      const posees = await tx.insert(piecesImportees).values(lignes.slice(i, i + 500)).onConflictDoNothing().returning({ id: piecesImportees.id });
      rangees += posees.length;
    }
    await tx
      .update(envoisPieces)
      .set({ clientsCrees: crees, casesCompletees: completees, rangeLe: new Date(), attendues: Math.max(rangees, 1) })
      .where(eq(envoisPieces.id, envoi.id));
    return { envoiId: envoi.id, rangees, clientsCrees: crees.length, dejaLa: toutes.length - rangees, completees: completees.length };
  });
}

/** Pourquoi « Annuler » ne passe pas : l'écran le dit (`annulerRangementAction`). */
export type RefusAnnulation = "introuvable" | "plus-annulable";

/**
 * « Annuler » : les pièces du rangement redeviennent prêtes, et les fiches que
 * ce rangement a créées partent, **sauf si on s'en est servi depuis** (un
 * chantier ouvert dessus, une autre pièce rangée chez elle) : on ne retire
 * jamais ce qui porte autre chose que cet envoi.
 *
 * **Le dernier rangement, et lui seul** : un envoi n'en connaît qu'un
 * (`emporterLesRestes`), défaire l'envoi, c'est défaire celui-là.
 *
 * **Un tableau s'annule en entier** (28 octobre 2026) : ses pièces n'ont pas
 * de fichier à relire, elles partent, et le tableau se réimporte. Les cases
 * vides qu'il avait complétées se vident, si personne ne les a changées depuis.
 */
export async function annulerRangement(
  ctx: Ctx,
  envoiId: string
): Promise<{ ok: true } | { ok: false; pourquoi: RefusAnnulation }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [e] = await tx.select().from(envoisPieces).where(eq(envoisPieces.id, envoiId)).limit(1).for("update");
    if (!e) return { ok: false, pourquoi: "introuvable" };
    // **Six secondes, plus la marge du réseau, comptées ICI** (`delai-annuler.ts`).
    // Le bandeau parti, un onglet resté ouvert ne défait pas un rangement
    // qu'il a laissé passer : rien ne l'en empêchait, sinon l'heure.
    if (!e.rangeLe || !annulationAdmise(e.rangeLe, Date.now())) return { ok: false, pourquoi: "plus-annulable" };
    // **Seul le dernier envoi s'annule** : derrière un envoi plus récent, les
    // pièces revenues à ranger n'auraient plus aucun écran (`envoiEnCours`).
    const dernier = await dernierEnvoi(tx);
    if (dernier?.id !== e.id) return { ok: false, pourquoi: "plus-annulable" };
    await tx.delete(piecesImportees).where(and(eq(piecesImportees.envoiId, envoiId), isNull(piecesImportees.fichierCle)));
    for (const c of e.casesCompletees) {
      const colonne = c.champ === "adresse" ? clients.adresse : clients.telephone;
      await tx
        .update(clients)
        .set(c.champ === "adresse" ? { adresse: null, updatedAt: new Date() } : { telephone: null, updatedAt: new Date() })
        .where(and(eq(clients.id, c.clientId), eq(colonne, c.valeur)));
    }
    await tx
      .update(piecesImportees)
      .set({ clientId: null, statut: "lue", updatedAt: new Date() })
      .where(and(eq(piecesImportees.envoiId, envoiId), eq(piecesImportees.statut, "rangee")));
    // Une fiche à la fois, chacune dans son point de reprise : une table qu'on
    // n'a pas listée ici peut la porter (un contrat, une fiche d'entretien), et
    // son refus ne doit retenir qu'elle, jamais l'annulation entière.
    for (const id of e.clientsCrees) {
      try {
        await tx.transaction(async (sp) => {
          await sp.delete(clients).where(
            and(
              eq(clients.id, id),
              sql`NOT EXISTS (SELECT 1 FROM ${chantiers} c WHERE c.client_id = ${clients.id})`,
              sql`NOT EXISTS (SELECT 1 FROM ${piecesImportees} p WHERE p.client_id = ${clients.id})`
            )
          );
        });
      } catch (err) {
        logger.info("Fiche créée par un import gardée à l'annulation : elle porte autre chose", {
          erreur: err instanceof Error ? err.message : String(err),
        });
      }
    }
    // Un envoi vidé (un tableau) part. Gardé, il n'attend que ce qu'il porte
    // (`reduireLEnvoi`) : un tableau qui avait emporté les restes d'un envoi
    // de PDF n'attend plus ses propres lignes, parties.
    const restent = await reduireLEnvoi(tx, envoiId);
    if (restent > 0) await tx.update(envoisPieces).set({ clientsCrees: [], casesCompletees: [], rangeLe: null }).where(eq(envoisPieces.id, envoiId));
    return { ok: true };
  });
}

// ─── Sur la fiche du client ───────────────────────────────────────────────

/** Les PDF d'un client dont l'objet n'a jamais été cherché (importés avant la migration 0161). */
export async function pdfSansObjetCherche(ctx: Ctx, clientId: string, combien: number): Promise<{ id: string; fichierCle: string }[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select({ id: piecesImportees.id, fichierCle: piecesImportees.fichierCle })
      .from(piecesImportees)
      .where(
        and(
          eq(piecesImportees.clientId, clientId),
          eq(piecesImportees.statut, "rangee"),
          isNotNull(piecesImportees.fichierCle),
          isNull(piecesImportees.objetChercheLe)
        )
      )
      .limit(combien);
    return lignes.map((l) => ({ id: l.id, fichierCle: l.fichierCle! }));
  });
}

/** L'objet trouvé, ou rien : la pièce ne se relira plus. Un objet déjà là n'est jamais écrasé. */
export async function noterObjetCherche(ctx: Ctx, id: string, objet: string | null): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(piecesImportees)
      .set({ objet: sql`coalesce(${piecesImportees.objet}, ${objet ? objet.slice(0, 200) : null})`, objetChercheLe: new Date(), updatedAt: new Date() })
      .where(eq(piecesImportees.id, id));
  });
}

/**
 * Les factures importées dont le HT n'a jamais été cherché : celles d'avant
 * la migration 0181, et celles dont la lecture ne l'a pas trouvé. Une pièce
 * encore en lecture attend sa lecture, qui le cherche déjà.
 */
export async function facturesSansHtCherche(ctx: Ctx, combien: number): Promise<{ id: string; fichierCle: string }[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select({ id: piecesImportees.id, fichierCle: piecesImportees.fichierCle })
      .from(piecesImportees)
      .where(
        and(
          eq(piecesImportees.genre, "facture"),
          isNotNull(piecesImportees.fichierCle),
          isNull(piecesImportees.montantHt),
          isNull(piecesImportees.htChercheLe),
          notInArray(piecesImportees.statut, ["a_lire", "en_lecture"])
        )
      )
      .limit(combien);
    return lignes.map((l) => ({ id: l.id, fichierCle: l.fichierCle! }));
  });
}

/** Le HT trouvé, ou rien : la pièce ne se relira plus. Un HT déjà là n'est jamais écrasé. */
export async function noterHtCherche(ctx: Ctx, id: string, ht: string | null): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(piecesImportees)
      .set({ montantHt: sql`coalesce(${piecesImportees.montantHt}, ${ht})`, htChercheLe: new Date(), updatedAt: new Date() })
      .where(eq(piecesImportees.id, id));
  });
}

// ─── Le sens des photos rangées couchées par l'ancien photoEnPdf (migration 0243) ───

/** Les pièces dont le sens n'a jamais été vérifié : leur nom dit lesquelles sont venues en photo. */
export async function piecesAuSensNonVerifie(ctx: Ctx): Promise<{ id: string; fichierCle: string; fichierNom: string }[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select({ id: piecesImportees.id, fichierCle: piecesImportees.fichierCle, fichierNom: piecesImportees.fichierNom })
      .from(piecesImportees)
      .where(and(isNull(piecesImportees.sensVerifieLe), isNotNull(piecesImportees.fichierCle), isNotNull(piecesImportees.fichierNom)));
    return lignes.map((l) => ({ id: l.id, fichierCle: l.fichierCle!, fichierNom: l.fichierNom! }));
  });
}

/** Ces pièces ne se reliront plus : leur sens est vu. */
export async function noterSensVerifie(ctx: Ctx, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx.update(piecesImportees).set({ sensVerifieLe: new Date() }).where(inArray(piecesImportees.id, ids));
  });
}

/**
 * La pièce prend son PDF redressé, si elle a encore l'ancien : une pièce
 * effacée ou réécrite entre-temps ne reçoit rien, et l'appelant retire le
 * neuf. L'ancien fichier part par la file de purge, comme tout fichier
 * remplacé : une transaction annulée ne laisse jamais une pièce sans fichier.
 */
export async function redresserLaPiece(ctx: Ctx, id: string, ancienneCle: string, nouvelleCle: string): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .update(piecesImportees)
      .set({ fichierCle: nouvelleCle, sensVerifieLe: new Date(), updatedAt: new Date() })
      .where(and(eq(piecesImportees.id, id), eq(piecesImportees.fichierCle, ancienneCle)))
      .returning({ id: piecesImportees.id });
    if (!ligne) return false;
    await tx.insert(fichiersAPurger).values({ storageKey: ancienneCle });
    return true;
  });
}

/**
 * Une pièce rangée quitte le dossier (`suppressionDeLaPiece`, sa demande du
 * 21 décembre 2026). Son fichier part par la file de purge, comme celui d'une
 * fiche effacée (`donnees-client.ts`) ; son empreinte part avec la ligne, et la
 * pièce se réimporte. Une pièce encore à ranger n'est pas de ce geste : son
 * envoi la tient. Rend `false` quand rien n'est parti.
 */
export async function supprimerPieceImportee(ctx: Ctx, id: string): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    (await effacerDesPiecesDans(tx, and(eq(piecesImportees.id, id), eq(piecesImportees.statut, "rangee")))) > 0
  );
}

export async function piecesDuClient(ctx: Ctx, clientId: string): Promise<PieceEnBase[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    tx
      .select()
      .from(piecesImportees)
      .where(and(eq(piecesImportees.clientId, clientId), eq(piecesImportees.statut, "rangee")))
  );
}

export async function getPiece(ctx: Ctx, id: string): Promise<PieceEnBase | undefined> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [p] = await tx.select().from(piecesImportees).where(eq(piecesImportees.id, id)).limit(1);
    return p;
  });
}
