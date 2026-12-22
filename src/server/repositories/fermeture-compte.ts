import { and, eq, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { db } from "../db/client";
import { withEntreprise } from "../db/with-entreprise";
import {
  abonnements,
  clients,
  entreprises,
  fichiersAPurger,
  liaisonsBancaires,
  messagesAssistant,
  photosDiagnostic,
} from "../db/schema";
import {
  JOURS_AVANT_EFFACEMENT,
  JOURS_AVANT_PREVENIR,
  aPrevenir,
  courrielAvantEffacement,
  dateDEffacement,
  etatDeLaFermeture,
  REPONSE_OUBLIEE,
  archiveAEffacer,
  effacerAussiLesPieces,
  resteAEffacer,
  type ChoixFactures,
  type EtatFermeture,
  type Fermeture,
} from "@/lib/fermeture-compte";
import { effacerChantiersSansClientDans, effacerClientDans } from "./donnees-client";
import { oublierDesDossiersDans, tousLesDossiersDans } from "./dossiers-arrosage";
import { imagesDesAllures } from "./allures-documents";
import { logger } from "../logger";
import { envoyerCourriel } from "../courriel";
import { adressesDesPatronsDans } from "./membres-entreprise";
import type { Ctx } from "./context";

/**
 * FERMER SON COMPTE — ce qui s'écrit en base (question 33 de
 * `docs/QUESTIONS.md`, planche `appli/soignee/fermer-mon-compte.html`).
 *
 * Les règles sont dans `src/lib/fermeture-compte.ts` ; ce fichier ne fait que
 * les poser et les lire. Ce qui ferme vraiment le compte (la lecture seule, le
 * refus des salariés) vit dans `withEntreprise`, l'unique porte de chaque
 * écriture.
 */

export type FermetureDuCompte = {
  etat: EtatFermeture;
  /** Sa réponse pour ses factures, posée en fermant ou en résiliant ; null s'il n'a rien dit. */
  choixFactures: ChoixFactures | null;
  /** Une ligne d'abonnement existe : rouvrir après la fermeture passe par l'abonnement. */
  aUneLigneDAbonnement: boolean;
};

/**
 * Les trois dates telles quelles, pour `etatDeLAcces` : le ruban de l'accueil
 * et le bouton éteint disent « Compte fermé » depuis la même règle que la
 * lecture seule de `withEntreprise`.
 */
export async function fermetureDeLEntreprise(ctx: Ctx): Promise<Fermeture | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select({
        demandeeLe: entreprises.fermetureDemandeeLe,
        effectiveLe: entreprises.fermetureLe,
        resteEffaceLe: entreprises.resteEffaceLe,
      })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    return ligne ?? null;
  });
}

export async function lireLaFermeture(ctx: Ctx, maintenant: Date = new Date()): Promise<FermetureDuCompte> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select({
        demandeeLe: entreprises.fermetureDemandeeLe,
        effectiveLe: entreprises.fermetureLe,
        resteEffaceLe: entreprises.resteEffaceLe,
        choixFactures: entreprises.facturesAuDepart,
        abonnement: abonnements.id,
      })
      .from(entreprises)
      .leftJoin(abonnements, eq(abonnements.entrepriseId, entreprises.id))
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    const fermeture: Fermeture | null = ligne
      ? { demandeeLe: ligne.demandeeLe, effectiveLe: ligne.effectiveLe, resteEffaceLe: ligne.resteEffaceLe }
      : null;
    return {
      etat: etatDeLaFermeture(fermeture, maintenant),
      choixFactures: ligne?.choixFactures ?? null,
      aUneLigneDAbonnement: Boolean(ligne?.abonnement),
    };
  });
}

/** Sa réponse pour ses factures, et la phrase qu'il a lue en la donnant (`phraseLue`). */
export type ReponseFactures = { choix: ChoixFactures; phrase: string };

/**
 * Pose la fermeture, AVEC sa réponse pour ses factures : on ne ferme pas sans
 * elle (planche du 1er décembre 2026). `effectiveLe` vient de
 * `dateDeFermeture` : la fin de ce qui est payé, ou maintenant. Le « qui » est
 * l'utilisateur de la session, jamais une entrée du navigateur.
 *
 * **La date d'effacement n'est pas posée ici** : elle se calcule depuis
 * `effectiveLe` (`dateDEffacement`), et l'écrire en plus ferait deux sources.
 */
export async function programmerLaFermeture(
  ctx: Ctx,
  effectiveLe: Date,
  reponse: ReponseFactures,
  maintenant: Date = new Date()
): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(entreprises)
      .set({
        fermetureDemandeeLe: maintenant,
        fermetureLe: effectiveLe,
        resteEffaceLe: null,
        prevenuLe: null,
        ...colonnesDeLaReponse(reponse, ctx.utilisateurId, maintenant),
        updatedAt: maintenant,
      })
      .where(eq(entreprises.id, ctx.entrepriseId));
  });
}

/** Les quatre colonnes de la réponse, posées ensemble (contrainte de 0209). */
function colonnesDeLaReponse(reponse: ReponseFactures, utilisateurId: string, maintenant: Date) {
  return {
    facturesAuDepart: reponse.choix,
    facturesAuDepartLe: maintenant,
    facturesAuDepartPar: utilisateurId,
    facturesAuDepartPhrase: reponse.phrase,
  };
}



/**
 * Retire la fermeture : avant son effet (il change d'avis), ou après, pour un
 * compte qui rouvre. **Ce que la purge a déjà effacé ne revient pas** : seules
 * les dates partent, et le compte se rouvre sur ce qui est gardé.
 */
export async function retirerLaFermeture(ctx: Ctx, maintenant: Date = new Date()): Promise<void> {
  await withEntreprise(
    ctx.utilisateurId,
    ctx.entrepriseId,
    async (tx) => {
      await tx
        .update(entreprises)
        .set({ fermetureDemandeeLe: null, fermetureLe: null, resteEffaceLe: null, prevenuLe: null, ...REPONSE_OUBLIEE, updatedAt: maintenant })
        .where(eq(entreprises.id, ctx.entrepriseId));
    },
    { pourRouvrirLeCompte: true }
  );
}

/**
 * CE QU'AUCUN CLIENT NE PORTE, et qui part aussi (6 novembre 2026, sa
 * demande « tu peux faire ces 5 là ») :
 *
 * | | |
 * |---|---|
 * | les chantiers sans client | par la même règle que ceux d'un client (`effacerChantiersSansClientDans`) : une facture ou un devis accepté les retient |
 * | la liaison bancaire | l'accès à son compte en banque : plus personne ne s'en sert, et c'est un secret |
 * | les messages de l'assistant posés hors d'un chantier | ce qu'il a demandé, et qui peut nommer quelqu'un ; ceux d'un chantier sont partis avec lui |
 * | les photos de diagnostic | le fichier part, la fiche reste sans image, comme à la purge des quatre-vingt-dix jours (`purgerPhotosDiagnostic`) |
 * | les dossiers d'arrosage | oubliés : nom, photo et PDF partent, le calcul reste cinq ans (`oublierDesDossiersDans`, migration 0193) |
 *
 * **Ce qui reste, et c'est délibéré** : les mouvements et virements de la
 * banque. Ils sont reliés aux pièces de son comptable (migration 0145, en
 * cascade) et aux paiements de ses factures : les effacer emporterait des
 * pièces comptables. Ils sont dans `TODO.md`.
 */
async function effacerCeQuiNAppartientAAucunClient(
  tx: Parameters<Parameters<typeof withEntreprise>[2]>[0],
  entrepriseId: string,
  maintenant: Date
): Promise<void> {
  await effacerChantiersSansClientDans(tx, { entrepriseId }, maintenant);
  // Les dossiers d'arrosage qu'aucun client ne porte (ceux d'un client sont
  // partis avec lui) : oubliés, par la même règle qu'une suppression (0193).
  await oublierDesDossiersDans(tx, entrepriseId, await tousLesDossiersDans(tx), maintenant);
  await tx.delete(liaisonsBancaires).where(eq(liaisonsBancaires.entrepriseId, entrepriseId));
  await tx
    .delete(messagesAssistant)
    .where(and(eq(messagesAssistant.entrepriseId, entrepriseId), isNull(messagesAssistant.chantierId)));
  const images = await tx
    .select({ id: photosDiagnostic.id, cle: photosDiagnostic.storageKey })
    .from(photosDiagnostic)
    .where(and(eq(photosDiagnostic.entrepriseId, entrepriseId), isNotNull(photosDiagnostic.storageKey)));
  for (const { id, cle } of images) {
    if (!cle) continue;
    await tx.insert(fichiersAPurger).values({ storageKey: cle });
    await tx.update(photosDiagnostic).set({ storageKey: null, purgeeLe: maintenant }).where(eq(photosDiagnostic.id, id));
  }
}

/**
 * « LES EFFACER » : CE QUI RESTE APRÈS, ET RIEN D'AUTRE (migration 0209).
 *
 * Il a demandé que tout parte : ses factures, avoirs, devis et contrats,
 * ses chantiers et ses clients, ses réglages. **La liste écrite est celle de
 * ce qui RESTE**, et toute autre table qui porte `entreprise_id` s'efface. Une
 * table ajoutée demain avec des données de ses clients partira donc toute
 * seule ; écrire l'inverse (la liste de ce qui part) aurait oublié la première
 * table neuve sans que rien ne le dise. `test-garder-ses-factures-db.ts`
 * confronte cette liste à la base.
 *
 * Ce qui reste, et pourquoi :
 *
 * | | |
 * |---|---|
 * | `entreprises` (la ligne) | sa réponse, et le cocontractant de Cause : ses factures d'abonnement le nomment |
 * | `abonnements`, `factures_atlas`, `evenements_paiement` | la relation de Cause avec lui ; ses factures d'abonnement, Cause les garde dix ans pour son propre compte |
 * | `essais_par_siren`, `offres_prises` | un essai et une offre par entreprise : effacés, il en reprendrait un |
 * | `consommation_ia` | ce que Cause a payé pour lui chez les fournisseurs d'IA |
 * | `membres_entreprise` | se connecter encore, lire ses factures Cause, se réabonner |
 * | `idees` | adressées à l'éditeur, qui les garde tant que le compte existe |
 * | `entreprise_compteurs` | la suite des numéros : une facture future ne reprend jamais un numéro déjà donné |
 * | les trois files `…_a_purger` | ce sont elles qui effacent les fichiers ; les vider les laisserait sur le disque |
 */
export const TABLES_QUI_RESTENT = [
  "abonnements",
  "factures_atlas",
  "evenements_paiement",
  "essais_par_siren",
  "offres_prises",
  "consommation_ia",
  "membres_entreprise",
  "idees",
  "entreprise_compteurs",
  "audios_a_purger",
  "photos_diagnostic_a_purger",
  "dossiers_arrosage_a_purger",
] as const;

/**
 * Les colonnes qui désignent un FICHIER rangé, par table : la ligne effacée,
 * son fichier entre dans `fichiers_a_purger`, sinon il resterait sur le disque
 * sans plus rien qui le nomme. **Pas les copies d'attestation décennale** des
 * devis et factures : elles désignent souvent le fichier que l'entreprise porte
 * encore, et la purge l'enlèverait sous elle.
 */
export const FICHIERS_PAR_TABLE: Record<string, readonly string[]> = {
  achats_tva: ["photo_cle", "photo_nette_cle"],
  attestations_comptable: ["fichier_cle"],
  avoirs: ["pdf_storage_key"],
  bilans_comptables: ["fichier_cle"],
  devis: ["pdf_storage_key"],
  devis_recus: ["fichier_cle"],
  dossiers_comptables: ["fichier_cle", "excel_cle", "fec_cle"],
  envois_devis: ["pdf_signe_cle"],
  envois_factures: ["pdf_storage_key"],
  equipes: ["photo_storage_key"],
  factures: ["pdf_storage_key"],
  factures_d_acompte: ["pdf_storage_key"],
  logos_documents: ["storage_key"],
  mouvements_bancaires: ["piece_cle"],
  notes_vocales: ["storage_key"],
  photos: ["storage_key"],
  photos_diagnostic: ["storage_key"],
  pieces_importees: ["fichier_cle"],
  plans_arrosage: ["photo_cle", "pdf_cle"],
  vehicules: ["controle_cle", "carte_grise_cle", "assurance_cle"],
};

type Transaction = Parameters<Parameters<typeof withEntreprise>[2]>[0];

/** Les tables de ce compte qui s'effacent : toutes, sauf celles qui restent. */
async function tablesAEffacer(tx: Transaction): Promise<string[]> {
  const r = (await tx.execute(sql`
    SELECT c.relname AS table_name FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
      JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'entreprise_id' AND NOT a.attisdropped
     WHERE c.relkind = 'r' AND c.relname <> 'entreprises'
     ORDER BY c.relname`)) as unknown as { rows: { table_name: string }[] };
  const restent = new Set<string>(TABLES_QUI_RESTENT);
  return r.rows.map((l) => l.table_name).filter((t) => !restent.has(t));
}

/**
 * Efface tout ce qui reste d'un compte qui a répondu « Les effacer », dans une
 * transaction déjà sous son contexte (`app.entreprise_id`), et rend le nombre
 * de lignes parties par table : une purge qui ne compte rien ne sait pas si
 * elle a travaillé (`.claude/rules/migrations.md`).
 *
 * **L'ordre ne s'écrit pas** : une facture retient son chantier, un avoir sa
 * facture, et la liste changera. Chaque table est tentée dans un point de
 * reprise ; celle qu'une autre retient encore attend le tour suivant. Un tour
 * sans progrès, c'est une clé qu'on n'a pas comprise : on lève, la transaction
 * entière s'annule, le compte n'est pas marqué effacé et repasse demain.
 */
async function effacerToutLeCompteDans(tx: Transaction, entrepriseId: string): Promise<Record<string, number>> {
  // La porte de 0209, posée pour CETTE transaction seulement (troisième
  // argument). La base vérifie en plus que ce compte a répondu « effacer ».
  await tx.execute(sql`SELECT set_config('atlas.effacement_compte', 'oui', true)`);
  const parties: Record<string, number> = {};
  let restantes = await tablesAEffacer(tx);
  while (restantes.length > 0) {
    const retenues: string[] = [];
    for (const table of restantes) {
      try {
        parties[table] = (parties[table] ?? 0) + (await tx.transaction((pt) => effacerUneTable(pt, table, entrepriseId)));
      } catch (e) {
        // Une autre table la retient encore : on la reprend au tour suivant.
        // Toute autre erreur est un vrai défaut, et remonte telle quelle.
        if (!RETENUE_PAR_UNE_AUTRE.has(codeDeLErreur(e) ?? "")) throw e;
        retenues.push(table);
      }
    }
    if (retenues.length === restantes.length) {
      throw new Error(`Effacement du compte bloqué par une clé étrangère : ${retenues.join(", ")}`);
    }
    restantes = retenues;
  }
  // **Puis on RECOMPTE.** Sous FORCE RLS, une table sans règle de suppression
  // n'y voit aucune ligne et ne dit rien : la purge se croirait finie. Le
  // journal des paiements l'a fait, et c'est ce recomptage, dans le contrôle,
  // qui l'a vu (`.claude/rules/migrations.md`). Une ligne restée annule tout.
  const encore: string[] = [];
  for (const table of await tablesAEffacer(tx)) {
    const r = (await tx.execute(
      sql`SELECT count(*)::int AS n FROM ${sql.identifier(table)} WHERE entreprise_id = ${entrepriseId}`
    )) as unknown as { rows: { n: number }[] };
    if ((r.rows[0]?.n ?? 0) > 0) encore.push(table);
  }
  if (encore.length > 0) throw new Error(`Effacement du compte incomplet : ${encore.join(", ")}`);
  return parties;
}

/**
 * Les deux façons dont PostgreSQL dit « une autre ligne te tient encore » :
 * 23503, la clé qui refuse ; et 23502, une clé composée en `ON DELETE SET NULL`
 * (celle de `chantiers` vers `clients`, sur l'entreprise ET le client) qui
 * voudrait vider `entreprise_id`, interdit. Les deux se résolvent en effaçant
 * d'abord celle qui tient.
 */
const RETENUE_PAR_UNE_AUTRE = new Set(["23503", "23502"]);

/** Drizzle enveloppe l'erreur du pilote : le code est sur elle, ou sur sa cause. */
function codeDeLErreur(e: unknown): string | undefined {
  const err = e as { code?: string; cause?: { code?: string } } | null;
  return err?.code ?? err?.cause?.code;
}

async function effacerUneTable(tx: Transaction, table: string, entrepriseId: string): Promise<number> {
  const t = sql.identifier(table);
  for (const colonne of FICHIERS_PAR_TABLE[table] ?? []) {
    const c = sql.identifier(colonne);
    await tx.execute(sql`
      INSERT INTO fichiers_a_purger (storage_key)
      SELECT ${c} FROM ${t} WHERE entreprise_id = ${entrepriseId} AND ${c} IS NOT NULL`);
  }
  // Les images de la facture et des brouillons vivent dans un `jsonb`, hors
  // d'atteinte d'une colonne. Celles que l'entreprise porte encore restent.
  if (table === "allures_documents") {
    const [e] = await tx
      .select({ logo: entreprises.logoStorageKey, fond: entreprises.fondStorageKey })
      .from(entreprises)
      .where(eq(entreprises.id, entrepriseId));
    const cles = (await imagesDesAllures(tx, entrepriseId)).filter((c) => c !== e?.logo && c !== e?.fond);
    if (cles.length > 0) await tx.insert(fichiersAPurger).values(cles.map((storageKey) => ({ storageKey })));
  }
  // Par la fonction de 0209, et non par un DELETE d'ici : sept de ces tables
  // refusent la suppression au rôle de l'application, et c'est voulu.
  const r = (await tx.execute(
    sql`SELECT effacer_une_table_du_compte(${table}, ${entrepriseId}) AS n`
  )) as unknown as { rows: { n: string | number }[] };
  return Number(r.rows[0]?.n ?? 0);
}

export type RapportFermetures = { comptesEffaces: number; clientsEffaces: number; comptesEntierementEffaces: number };

/**
 * TRENTE JOURS APRÈS LA FERMETURE, CE QUI NE SE GARDE PAS S'EFFACE.
 *
 * Opération planifiée, sans session (`api/cron/purge-fichiers`). Pour chaque
 * compte échu, **chaque client passe par l'effacement d'un client**, la règle
 * qui existe déjà et qu'il a tranchée le 27 août 2026 : ses factures, ses
 * devis et contrats acceptés restent avec son nom, tout le reste part
 * (chantiers sans pièce, devis jamais acceptés, photos, notes, dictées). Une
 * seconde règle écrite ici finirait par diverger d'elle.
 *
 * **Une transaction par compte** : un compte qui échoue n'empêche pas les
 * autres, et le sien ne reçoit pas sa date d'effacement, donc il sera repris
 * au passage suivant. Rien n'est marqué effacé qui ne l'a pas été.
 *
 * Le contexte d'entreprise est posé ici, depuis la ligne lue, jamais depuis
 * une entrée d'utilisateur : la RLS reste entière, on adopte celle de chaque
 * compte l'un après l'autre (le modèle de `purgerAudiosTranscrits`).
 */
export async function effacerLeResteDesComptesFermes(maintenant: Date = new Date()): Promise<RapportFermetures> {
  // `entreprises` n'est pas sous RLS : la liste des comptes échus se lit sans
  // contexte. Le filtre SQL n'est qu'un premier tri ; c'est `resteAEffacer`,
  // la règle pure, qui décide pour chaque ligne.
  const seuil = new Date(maintenant.getTime() - JOURS_AVANT_EFFACEMENT * 24 * 60 * 60 * 1000);
  const candidats = await db
    .select({
      id: entreprises.id,
      demandeeLe: entreprises.fermetureDemandeeLe,
      effectiveLe: entreprises.fermetureLe,
      resteEffaceLe: entreprises.resteEffaceLe,
      choixFactures: entreprises.facturesAuDepart,
    })
    .from(entreprises)
    .where(and(isNotNull(entreprises.fermetureLe), isNull(entreprises.resteEffaceLe), lte(entreprises.fermetureLe, seuil)));

  let comptesEffaces = 0;
  let clientsEffaces = 0;
  let comptesEntierementEffaces = 0;
  for (const c of candidats) {
    if (!resteAEffacer(c, maintenant)) continue;
    try {
      const n = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT set_config('app.entreprise_id', ${c.id}, true)`);
        // La même porte que l'effacement d'un client : sans elle, le
        // déclencheur d'immuabilité refuserait les devis envoyés jamais acceptés.
        await tx.execute(sql`SELECT set_config('atlas.effacement_client', 'oui', true)`);
        const aEffacer = await tx
          .select({ id: clients.id })
          .from(clients)
          .where(and(eq(clients.entrepriseId, c.id), isNull(clients.effaceLe)));
        for (const { id } of aEffacer) {
          await effacerClientDans(tx, { entrepriseId: c.id }, id, maintenant);
        }
        await effacerCeQuiNAppartientAAucunClient(tx, c.id, maintenant);
        // « Les effacer » : ce que la règle d'un client garde dix ans part
        // aussi. APRÈS elle, et pas à sa place : ce qu'elle efface passe par
        // les règles déjà éprouvées (fichiers, dossiers d'arrosage oubliés),
        // et ce chemin-ci ne fait que finir le travail.
        if (effacerAussiLesPieces(c.choixFactures)) {
          const parties = await effacerToutLeCompteDans(tx, c.id);
          logger.info("Compte entièrement effacé, sur sa demande", { entrepriseId: c.id, parties });
          comptesEntierementEffaces++;
        }
        await tx.update(entreprises).set({ resteEffaceLe: maintenant, updatedAt: maintenant }).where(eq(entreprises.id, c.id));
        return aEffacer.length;
      });
      comptesEffaces++;
      clientsEffaces += n;
    } catch (e) {
      // Bavard, et sans arrêter les autres comptes : celui-ci n'a pas reçu sa
      // date, il repassera demain.
      logger.error("Échec de l'effacement d'un compte fermé", { entrepriseId: c.id, erreur: e });
    }
  }
  return { comptesEffaces, clientsEffaces, comptesEntierementEffaces };
}

export type RapportArchives = { archivesEffacees: number; archivesSansDate: number };

/**
 * DIX ANS APRÈS, L'ARCHIVE GARDÉE S'EFFACE (article 13 de la version 5 des
 * conditions, migration 0210).
 *
 * Opération planifiée, dans le même passage que les autres purges. Pour chaque
 * compte dont le reste est parti, qui a répondu « garder » ou rien : la base
 * dit la dernière échéance de ses pièces (`derniere_echeance_de_l_archive`), la
 * règle pure décide (`archiveAEffacer`), et l'archive part d'un bloc par le
 * chemin déjà éprouvé de « effacer » (`effacerToutLeCompteDans`), qui recompte.
 *
 * **Deux serrures, comme en 0209.** Poser `archive_effacee_le` est refusé par
 * la base tant qu'une pièce est dans ses dix ans ; et sans cette marque, aucun
 * déclencheur d'immuabilité ne cède. Une erreur ici annule tout le compte : il
 * n'est pas marqué, et repasse demain.
 *
 * **Une pièce sans date sûre retient l'archive, et cela se dit** : la base rend
 * NULL, rien ne part, et le journal le nomme (une facture numérotée jamais
 * émise, un devis accepté sans date de réponse).
 */
export async function effacerLesArchivesEchues(maintenant: Date = new Date()): Promise<RapportArchives> {
  // `entreprises` n'est pas sous RLS : la liste se lit sans contexte. Une
  // marque plus ancienne que la fermeture vient d'un compte rouvert puis
  // refermé : ses pièces neuves ont leurs dix ans à elles.
  const candidats = await db
    .select({
      id: entreprises.id,
      demandeeLe: entreprises.fermetureDemandeeLe,
      effectiveLe: entreprises.fermetureLe,
      resteEffaceLe: entreprises.resteEffaceLe,
      choixFactures: entreprises.facturesAuDepart,
    })
    .from(entreprises)
    .where(
      and(
        isNotNull(entreprises.resteEffaceLe),
        isNotNull(entreprises.fermetureLe),
        sql`${entreprises.facturesAuDepart} IS DISTINCT FROM 'effacer'`,
        sql`(${entreprises.archiveEffaceeLe} IS NULL OR ${entreprises.archiveEffaceeLe} <= ${entreprises.fermetureLe})`
      )
    );

  let archivesEffacees = 0;
  let archivesSansDate = 0;
  for (const c of candidats) {
    try {
      const effacee = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT set_config('app.entreprise_id', ${c.id}, true)`);
        const r = (await tx.execute(
          sql`SELECT derniere_echeance_de_l_archive(${c.id}::uuid)::text AS echeance,
                     EXISTS (SELECT 1 FROM factures WHERE entreprise_id = ${c.id} AND emise_le IS NULL) AS sans_date`
        )) as unknown as { rows: { echeance: string | null; sans_date: boolean }[] };
        const { echeance, sans_date } = r.rows[0] ?? { echeance: null, sans_date: false };
        if (echeance === null && sans_date) {
          archivesSansDate++;
          logger.info("Archive retenue : une facture numérotée n'a jamais été émise, sa date n'est pas sûre", { entrepriseId: c.id });
        }
        const echeances = echeance ? [new Date(`${echeance}T00:00:00Z`)] : [];
        if (!archiveAEffacer(c, c.choixFactures, echeances, maintenant)) return false;
        // La marque d'abord : la base la refuse si une pièce est encore dans
        // ses dix ans, et c'est elle qui ouvre la porte pour la suite.
        await tx.update(entreprises).set({ archiveEffaceeLe: maintenant, updatedAt: maintenant }).where(eq(entreprises.id, c.id));
        const parties = await effacerToutLeCompteDans(tx, c.id);
        logger.info("Archive gardée dix ans effacée à son terme", { entrepriseId: c.id, parties });
        return true;
      });
      if (effacee) archivesEffacees++;
    } catch (e) {
      logger.error("Échec de l'effacement d'une archive échue", { entrepriseId: c.id, erreur: e });
    }
  }
  return { archivesEffacees, archivesSansDate };
}

/**
 * SEPT JOURS AVANT L'EFFACEMENT, LE PATRON EST PRÉVENU PAR E-MAIL.
 *
 * Opération planifiée, comme l'effacement, et dans le même passage (avant
 * lui : le jour où les deux tombent ensemble, l'e-mail part d'abord).
 *
 * **La date ne se pose que sur un envoi réussi** : un service d'e-mail coupé
 * ne doit pas faire croire qu'il a été prévenu, et l'envoi repart demain.
 * Le texte vient de `courrielAvantEffacement`, la date de la même règle que
 * l'effacement.
 */
export async function prevenirAvantLEffacement(maintenant: Date = new Date()): Promise<number> {
  const seuil = new Date(maintenant.getTime() - (JOURS_AVANT_EFFACEMENT - JOURS_AVANT_PREVENIR) * 24 * 60 * 60 * 1000);
  const candidats = await db
    .select({
      id: entreprises.id,
      demandeeLe: entreprises.fermetureDemandeeLe,
      effectiveLe: entreprises.fermetureLe,
      resteEffaceLe: entreprises.resteEffaceLe,
      prevenuLe: entreprises.prevenuLe,
      choixFactures: entreprises.facturesAuDepart,
    })
    .from(entreprises)
    .where(
      and(
        isNotNull(entreprises.fermetureLe),
        isNull(entreprises.resteEffaceLe),
        isNull(entreprises.prevenuLe),
        lte(entreprises.fermetureLe, seuil)
      )
    );

  let prevenus = 0;
  for (const c of candidats) {
    if (!aPrevenir(c, c.prevenuLe, maintenant) || !c.effectiveLe) continue;
    // `membres_entreprise` est sous RLS : le contexte se pose depuis la ligne
    // lue, comme pour l'effacement. « Qui est le patron » ne se lit qu'à un
    // endroit, celui de la facture d'abonnement d'Atlas (`adressesDesPatronsDans`,
    // réuni à la batterie commune du 6 novembre au soir).
    const patrons = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('app.entreprise_id', ${c.id}, true)`);
      return adressesDesPatronsDans(tx, c.id);
    });
    const courriel = courrielAvantEffacement(dateDEffacement(c.effectiveLe), c.choixFactures);
    let parti = false;
    for (const email of patrons) {
      const r = await envoyerCourriel({ a: email, ...courriel });
      if (r.ok) parti = true;
      else logger.warn("E-mail d'avant l'effacement non parti", { entrepriseId: c.id, raison: r.raison });
    }
    if (!parti) continue;
    await db.update(entreprises).set({ prevenuLe: maintenant }).where(eq(entreprises.id, c.id));
    prevenus++;
  }
  return prevenus;
}
