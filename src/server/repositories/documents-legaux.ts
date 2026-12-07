import { desc, eq, sql } from "drizzle-orm";
import { db } from "../db/client";
import { acceptationsDocuments, documentsLegaux } from "../db/schema";
import { VERSIONS_DOCUMENTS } from "../documents-legaux/versions";
import { exigeeMaintenant } from "@/lib/acceptation-documents";
import { lirePersonne, type Personne } from "./personne";

// Accès aux documents légaux et à la preuve de leur acceptation
// (voir docs/RGPD.md §8).
//
// Particularité de ce dépôt : il ne passe PAS par withEntreprise(). Une
// acceptation lie une personne, pas une entreprise — et elle doit pouvoir être
// recueillie avant même qu'une entreprise soit rattachée au compte, c'est-à-dire
// à un moment où aucun entrepriseId n'existe. Le contexte RLS employé est donc
// app.utilisateur_id, comme pour la lecture d'adhésion propre (migration 0012).

export type DocumentAAccepter = {
  id: string;
  type: string;
  version: string;
  titre: string;
  contenu: string;
  empreinte: string;
  acceptationRequise: boolean;
};

export type PreuveAcceptation = {
  adresseIp: string | null;
  agentUtilisateur: string | null;
  /** La phrase qu'il avait sous les yeux en touchant « Accepter » ; NULL hors écran. */
  formuleAcceptee: string | null;
};

// La PUBLICATION d'une version n'a délibérément pas sa place ici : elle exige
// le rôle propriétaire et vit dans scripts/run-migrations.ts. L'application
// n'a que SELECT sur documents_legaux — c'est ce qui garantit qu'une version
// publiée ne puisse jamais être réécrite depuis une requête applicative, et
// donc qu'une acceptation désigne toujours un texte inchangé.

/**
 * La version en vigueur de chaque type : la plus récemment publiée.
 *
 * Volontairement calculé à la lecture plutôt que porté par un drapeau
 * « en_vigueur » : un drapeau se désynchronise, une date de publication non.
 */
export async function documentsEnVigueur(): Promise<DocumentAAccepter[]> {
  const tous = await db
    .select({
      id: documentsLegaux.id,
      type: documentsLegaux.type,
      version: documentsLegaux.version,
      titre: documentsLegaux.titre,
      contenu: documentsLegaux.contenu,
      empreinte: documentsLegaux.empreinte,
      acceptationRequise: documentsLegaux.acceptationRequise,
      publieAt: documentsLegaux.publieAt,
    })
    .from(documentsLegaux)
    .orderBy(desc(documentsLegaux.publieAt));
  return laPlusRecenteDeChaqueType(tous);
}

/** Ce qu'il faut d'un document pour savoir s'il reste à accepter. */
export type VersionEnVigueur = Pick<DocumentAAccepter, "id" | "type" | "version" | "acceptationRequise">;

/**
 * **La même question que `documentsEnVigueur`, sans le texte — 7 décembre
 * 2026.** La garde la pose avant CHAQUE écran, et ne regarde que l'identifiant,
 * le type et la version. Elle lisait pourtant le texte entier de chaque version
 * publiée (cent vingt mille signes pour les seules conditions générales), à
 * chaque toucher. Le choix de la version, lui, reste unique :
 * `laPlusRecenteDeChaqueType`.
 */
export async function versionsEnVigueur(): Promise<VersionEnVigueur[]> {
  const tous = await db
    .select({
      id: documentsLegaux.id,
      type: documentsLegaux.type,
      version: documentsLegaux.version,
      acceptationRequise: documentsLegaux.acceptationRequise,
    })
    .from(documentsLegaux)
    .orderBy(desc(documentsLegaux.publieAt));
  return laPlusRecenteDeChaqueType(tous);
}

/** `tous` arrive du plus récent au plus ancien. */
function laPlusRecenteDeChaqueType<D extends { type: string }>(tous: D[]): D[] {
  const parType = new Map<string, D>();
  for (const d of tous) {
    if (!parType.has(d.type)) parType.set(d.type, d);
  }

  // Ordre d'affichage : celui déclaré dans versions.ts, pas celui de la base.
  //
  // **Les types DISTINCTS, et c'est une correction du 9 septembre 2026.** Cette
  // ligne prenait le type de CHAQUE version déclarée. Tant qu'il n'existait
  // qu'une version par document, cela revenait au même — le défaut dormait
  // depuis le premier jour. À la seconde version des CGU, l'écran a affiché
  // **deux fois la même carte**, deux cases pour un seul document.
  //
  // Aucun test ne le voyait, et il ne pouvait pas se voir avant qu'une seconde
  // version existe : c'est la capture de l'écran qui l'a montré
  // (`CLAUDE.md` §5, et c'est la sixième fois dans ce dépôt).
  const ordre = [...new Set(VERSIONS_DOCUMENTS.map((v) => v.type))];
  return ordre.map((t) => parType.get(t)).filter((d): d is D => d !== undefined);
}

/**
 * Les documents que cet utilisateur doit encore accepter.
 *
 * Un document dont l'acceptation n'est pas requise n'y figure jamais : il reste
 * consultable sans bloquer l'accès à l'application.
 */
export async function documentsAAccepter(utilisateurId: string): Promise<DocumentAAccepter[]> {
  const enVigueur = await documentsEnVigueur();
  if (!enVigueur.some((d) => d.acceptationRequise)) return [];
  return resteAAccepter(enVigueur, await lirePersonne(utilisateurId), new Date());
}

/**
 * **La règle, une seule fois**, pour l'écran des conditions comme pour la
 * garde qui y renvoie (`garderLesDocumentsLegaux`, avec les seules versions).
 *
 * Ses acceptations portent leur type : il faut savoir s'il a déjà accepté une
 * version PRÉCÉDENTE du même document (le préavis de l'article 15 ne vaut que
 * pour lui). Elles se lisent avec le reste de la personne (`lirePersonne`).
 */
export function resteAAccepter<D extends VersionEnVigueur>(
  enVigueur: D[],
  personne: Pick<Personne, "acceptations">,
  maintenant: Date
): D[] {
  const acceptes = new Set(personne.acceptations.map((a) => a.documentId));
  const typesDejaAcceptes = new Set<string>(personne.acceptations.map((a) => a.type));
  return enVigueur.filter((d) => {
    if (!d.acceptationRequise) return false;
    if (acceptes.has(d.id)) return false;
    const declaree = VERSIONS_DOCUMENTS.find((v) => v.type === d.type && v.version === d.version);
    const enVigueurLe = declaree?.enVigueurLe ? new Date(`${declaree.enVigueurLe}T00:00:00Z`) : null;
    return exigeeMaintenant(enVigueurLe, typesDejaAcceptes.has(d.type), maintenant);
  });
}

/**
 * Consigne l'acceptation de plusieurs documents en une seule transaction.
 *
 * Tout ou rien : accepter « les conditions et le contrat » est un geste unique
 * du point de vue de l'utilisateur, il doit l'être aussi en base. Une
 * acceptation partiellement enregistrée serait une preuve fausse.
 *
 * Réaccepter un document déjà accepté est sans effet (la première acceptation
 * fait foi et n'est jamais écrasée).
 */
export async function enregistrerAcceptations(
  utilisateurId: string,
  documentIds: string[],
  preuve: PreuveAcceptation
): Promise<{ enregistrees: number }> {
  if (documentIds.length === 0) return { enregistrees: 0 };

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.utilisateur_id', ${utilisateurId}, true)`);

    const inserees = await tx
      .insert(acceptationsDocuments)
      .values(
        documentIds.map((documentId) => ({
          utilisateurId,
          documentId,
          adresseIp: preuve.adresseIp,
          agentUtilisateur: preuve.agentUtilisateur,
          formuleAcceptee: preuve.formuleAcceptee,
        }))
      )
      .onConflictDoNothing({
        target: [acceptationsDocuments.utilisateurId, acceptationsDocuments.documentId],
      })
      .returning({ id: acceptationsDocuments.id });

    return { enregistrees: inserees.length };
  });
}

/** Les acceptations d'un utilisateur, la plus récente d'abord. */
export async function acceptationsDe(utilisateurId: string) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.utilisateur_id', ${utilisateurId}, true)`);
    return tx
      .select({
        documentId: acceptationsDocuments.documentId,
        accepteAt: acceptationsDocuments.accepteAt,
        adresseIp: acceptationsDocuments.adresseIp,
        agentUtilisateur: acceptationsDocuments.agentUtilisateur,
        formuleAcceptee: acceptationsDocuments.formuleAcceptee,
        type: documentsLegaux.type,
        version: documentsLegaux.version,
        empreinte: documentsLegaux.empreinte,
      })
      .from(acceptationsDocuments)
      .innerJoin(documentsLegaux, eq(documentsLegaux.id, acceptationsDocuments.documentId))
      .where(eq(acceptationsDocuments.utilisateurId, utilisateurId))
      .orderBy(desc(acceptationsDocuments.accepteAt));
  });
}

/**
 * Le compte de cette session existe-t-il encore ?
 *
 * Interrogé sous le rôle applicatif, comme le reste : un contrôle fait sous un
 * rôle privilégié pourrait répondre « oui » là où l'application voit « non ».
 * Aucune politique d'isolation ne s'applique à `users` pour cette lecture — on
 * ne demande qu'une existence, jamais un contenu.
 */
export async function utilisateurExiste(utilisateurId: string): Promise<boolean> {
  return (await lirePersonne(utilisateurId)).existe;
}
