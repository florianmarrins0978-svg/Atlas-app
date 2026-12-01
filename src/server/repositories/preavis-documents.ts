import { eq, sql } from "drizzle-orm";
import { db } from "../db/client";
import { acceptationsDocuments, documentsLegaux, entreprises, preavisDocuments } from "../db/schema";
import { VERSIONS_DOCUMENTS } from "../documents-legaux/versions";
import { aPrevenirDuPreavis, courrielDePreavis, preavisTropCourt } from "@/lib/acceptation-documents";
import { envoyerCourriel } from "../courriel";
import { getEnv } from "../env";
import { logger } from "../logger";
import { documentsEnVigueur } from "./documents-legaux";
import { patronsDans } from "./membres-entreprise";

/**
 * LE PRÉAVIS D'UNE NOUVELLE VERSION, PAR E-MAIL — l'article 15 des conditions
 * générales (version 5) : *« Toute modification substantielle vous est notifiée
 * par un moyen durable, au moins trente jours avant son entrée en vigueur. »*
 * Jusqu'au 1er décembre 2026, rien ne partait (contre-audit des CGU).
 *
 * Opération planifiée, sans session, du modèle de `prevenirAvantLEffacement` :
 * la date ne se pose que sur un envoi réel, et l'envoi repart au passage suivant
 * sinon. Le service `dev` journalise sans rien envoyer : il ne compte pas.
 *
 * **Les patrons seulement** : le contrat lie l'entreprise, et c'est son patron
 * qui peut le refuser (`exigerProprietaire` sur le refus). Ses collaborateurs
 * accepteront la version à leur connexion, comme aujourd'hui.
 *
 * **La hausse de prix (article 14.7) n'est pas ici** : aucun mécanisme de hausse
 * n'existe dans le code, et l'inventer ferait annoncer des prix que rien ne
 * débite (`TODO.md`).
 *
 * @returns le nombre d'e-mails de préavis partis.
 */
export async function prevenirDesNouvellesVersions(maintenant: Date = new Date()): Promise<number> {
  const aVenir = (await documentsEnVigueur())
    .filter((d) => d.acceptationRequise)
    .map((d) => {
      const declaree = VERSIONS_DOCUMENTS.find((v) => v.type === d.type && v.version === d.version);
      const enVigueurLe = declaree?.enVigueurLe ? new Date(`${declaree.enVigueurLe}T00:00:00Z`) : null;
      return { ...d, enVigueurLe };
    })
    .filter((d): d is typeof d & { enVigueurLe: Date } => d.enVigueurLe !== null && d.enVigueurLe.getTime() > maintenant.getTime());
  if (aVenir.length === 0) return 0;

  if (getEnv().courrielProvider !== "brevo") {
    logger.error("Préavis NON envoyés : aucun service d'e-mail branché, l'article 15 n'est pas tenu", {
      versions: aVenir.map((d) => `${d.type} ${d.version}`),
    });
    return 0;
  }

  // `entreprises` n'est pas sous RLS ; `membres_entreprise` l'est : les patrons
  // se lisent compte par compte, sous le contexte de chacun.
  const comptes = await db.select({ id: entreprises.id }).from(entreprises);
  const patrons = new Map<string, string>();
  for (const { id } of comptes) {
    const lus = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('app.entreprise_id', ${id}, true)`);
      return patronsDans(tx, id);
    });
    for (const p of lus) patrons.set(p.utilisateurId, p.email);
  }

  let partis = 0;
  for (const [utilisateurId, email] of patrons) {
    const deLui = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('app.utilisateur_id', ${utilisateurId}, true)`);
      const acceptes = await tx
        .select({ documentId: acceptationsDocuments.documentId, type: documentsLegaux.type })
        .from(acceptationsDocuments)
        .innerJoin(documentsLegaux, eq(documentsLegaux.id, acceptationsDocuments.documentId))
        .where(eq(acceptationsDocuments.utilisateurId, utilisateurId));
      const prevenus = await tx
        .select({ documentId: preavisDocuments.documentId })
        .from(preavisDocuments)
        .where(eq(preavisDocuments.utilisateurId, utilisateurId));
      return { acceptes, prevenus: new Set(prevenus.map((p) => p.documentId)) };
    });

    for (const d of aVenir) {
      const attendu = aPrevenirDuPreavis(
        {
          enVigueurLe: d.enVigueurLe,
          aAccepteUnePrecedente: deLui.acceptes.some((a) => a.type === d.type && a.documentId !== d.id),
          aAccepteCelleCi: deLui.acceptes.some((a) => a.documentId === d.id),
          dejaPrevenu: deLui.prevenus.has(d.id),
        },
        maintenant
      );
      if (!attendu) continue;
      const r = await envoyerCourriel({ a: email, ...courrielDePreavis({ titre: d.titre, enVigueurLe: d.enVigueurLe }) });
      if (!r.ok) {
        logger.warn("Préavis non parti", { utilisateurId, version: `${d.type} ${d.version}`, raison: r.raison });
        continue;
      }
      if (preavisTropCourt(maintenant, d.enVigueurLe)) {
        // Dit, jamais tu : la date d'entrée en vigueur est à repousser dans
        // `versions.ts`, sans quoi la version s'imposerait avant ses trente jours.
        logger.error("Préavis de moins de trente jours : repousser l'entrée en vigueur", {
          version: `${d.type} ${d.version}`,
          enVigueurLe: d.enVigueurLe.toISOString(),
        });
      }
      await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT set_config('app.utilisateur_id', ${utilisateurId}, true)`);
        await tx
          .insert(preavisDocuments)
          .values({ utilisateurId, documentId: d.id, envoyeLe: maintenant })
          .onConflictDoNothing();
      });
      partis++;
    }
  }
  return partis;
}
