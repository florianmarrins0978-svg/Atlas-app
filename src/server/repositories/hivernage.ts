import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import {
  chantiers,
  clients,
  contratsEntretien,
  devis,
  envoisDevis,
  factures,
  lignesDevis,
  lignesFacture,
  piecesImportees,
} from "../db/schema";
import type { Ctx } from "./context";
import type { JourIso } from "@/lib/disponibilites";
import { jourIso } from "@/lib/jour";
import {
  ceQueDitLeTexte,
  ceQueSesReponsesEcrivent,
  momentDuChantierPose,
  PIECES_QUI_REPONDENT,
  type CeQueSesReponsesEcrivent,
  type CeQuOnSait,
  type HivernagePose,
  type PieceQuiParle,
} from "@/lib/hivernage";

/**
 * L'HIVERNAGE DE L'ARROSAGE D'UN CLIENT — ce que la base sait, rien de plus.
 *
 * Sa planche du 5 novembre 2026 (`appli/soignee/hiverner-l-arrosage.html`,
 * « la B »). Ce fichier LIT et ÉCRIT ; ce qui se montre se décide dans
 * `src/lib/hivernage.ts` (`ceQueLaFicheDit`, `aHiverner`), qui ne voit jamais
 * la base.
 */
export type EtatHivernage = CeQuOnSait & {
  /** Un contrat d'entretien qu'il a accepté : la source la plus sûre qu'il en a un. */
  aUnContrat: boolean;
  poses: HivernagePose[];
};

/**
 * SES RÉPONSES, telles que la ligne du client les porte. La fiche et Vos
 * clients les lisent par ces mêmes colonnes, sur la ligne qu'ils lisent déjà.
 */
export const SES_REPONSES = {
  arrosageAutomatique: clients.arrosageAutomatique,
  arrosageReponduLe: clients.arrosageReponduLe,
  hivernageParNous: clients.hivernageParNous,
  hiverneLe: clients.hiverneLe,
};

/**
 * LES PIÈCES QUI PARLENT D'ARROSAGE, par client, des seuls genres demandés :
 * la fiche les veut toutes (une facture pose la question), Vos clients celles
 * qui répondent à sa place (`PIECES_QUI_REPONDENT`). Un client sans pièce n'a
 * pas d'entrée.
 *
 * Les pièces lues sont celles qui ont été DITES au client :
 *   - **un devis ACCEPTÉ** (sa demande du 26 décembre 2026), par son lien ou
 *     sur papier : les deux écrivent `envois_devis.reponse`, et une acceptation
 *     défaite l'efface, donc la retire d'ici sans rien d'autre à défaire. Un
 *     devis envoyé sans réponse n'a rien engagé. Il parle par les lignes du
 *     devis envoyé, figé, et par son titre (« Arrosage automatique », sur des
 *     lignes qui ne nomment que le matériel), lus en un seul aller ;
 *   - **une facture ÉMISE**, et une facture importée rangée : un brouillon
 *     n'a rien dit au client.
 */
export async function lireLesPiecesQuiParlent(
  tx: DbOrTx,
  entrepriseId: string,
  genres: readonly PieceQuiParle["piece"][],
  seulement?: readonly string[]
): Promise<Map<string, PieceQuiParle[]>> {
  const pieces = new Map<string, PieceQuiParle[]>();
  if (seulement && seulement.length === 0) return pieces;
  // Les pièces passent par leur chantier : c'est lui qui porte le client.
  const ceux = (colonne: typeof chantiers.clientId) => (seulement ? inArray(colonne, [...seulement]) : undefined);
  const veut = (genre: PieceQuiParle["piece"]) => genres.includes(genre);

  const [accordes, lignes, importees] = await Promise.all([
    veut("devis")
      ? tx
          .select({
            envoiId: envoisDevis.id,
            clientId: chantiers.clientId,
            titre: devis.titre,
            libelle: lignesDevis.libelle,
            le: envoisDevis.responduAt,
          })
          .from(envoisDevis)
          .innerJoin(devis, eq(devis.id, envoisDevis.devisId))
          .innerJoin(chantiers, eq(chantiers.id, envoisDevis.chantierId))
          // Un devis sans ligne parle encore par son titre.
          .leftJoin(lignesDevis, eq(lignesDevis.devisId, envoisDevis.devisId))
          .where(
            and(
              eq(envoisDevis.entrepriseId, entrepriseId),
              eq(envoisDevis.reponse, "acceptee"),
              isNull(chantiers.deletedAt),
              ceux(chantiers.clientId)
            )
          )
      : [],
    veut("facture")
      ? tx
          .select({ clientId: chantiers.clientId, libelle: lignesFacture.libelle, jour: factures.dateEmission })
          .from(lignesFacture)
          .innerJoin(factures, eq(factures.id, lignesFacture.factureId))
          .innerJoin(chantiers, eq(chantiers.id, factures.chantierId))
          .where(and(eq(chantiers.entrepriseId, entrepriseId), eq(factures.statut, "emise"), ceux(chantiers.clientId)))
      : [],
    veut("facture")
      ? tx
          .select({ clientId: piecesImportees.clientId, objet: piecesImportees.objet, jour: piecesImportees.jour })
          .from(piecesImportees)
          .where(
            and(
              eq(piecesImportees.entrepriseId, entrepriseId),
              eq(piecesImportees.genre, "facture"),
              eq(piecesImportees.statut, "rangee"),
              seulement ? inArray(piecesImportees.clientId, [...seulement]) : undefined
            )
          )
      : [],
  ]);

  // **La règle du texte vit dans `lib`** (`ceQueDitLeTexte`) : la redire en SQL
  // (`ILIKE`) en ferait deux, et l'une oublierait les accents.
  const retenir = (clientId: string | null, piece: PieceQuiParle["piece"], texte: string | null, jour: string | null) => {
    const dit = texte ? ceQueDitLeTexte(texte) : null;
    if (!clientId || !dit || !jour) return;
    const siennes = pieces.get(clientId);
    if (siennes) siennes.push({ piece, jour, dit });
    else pieces.set(clientId, [{ piece, jour, dit }]);
  };
  // Le titre revient sur chaque ligne de son devis : il ne parle qu'une fois.
  const titresLus = new Set<string>();
  for (const a of accordes) {
    // Le jour de l'accord se compte à l'heure de son atelier, comme tout jour ici.
    const jour = a.le ? jourIso(a.le) : null;
    retenir(a.clientId, "devis", a.libelle, jour);
    if (!titresLus.has(a.envoiId)) {
      titresLus.add(a.envoiId);
      retenir(a.clientId, "devis", a.titre, jour);
    }
  }
  for (const l of lignes) retenir(l.clientId, "facture", l.libelle, l.jour);
  for (const p of importees) retenir(p.clientId, "facture", p.objet, p.jour);
  return pieces;
}

/**
 * CE QUE LA BASE SAIT DE L'ARROSAGE DE CES CLIENTS, pour leur fiche : ses
 * réponses, toutes ses pièces, son contrat, ses hivernages posés. Vos clients
 * lit les mêmes réponses et les mêmes pièces par les mêmes deux morceaux
 * (`SES_REPONSES`, `lireLesPiecesQuiParlent`), et la même règle les pèse
 * (`sonArrosage`) : la goutte et la fiche ne peuvent pas se contredire.
 *
 * **Le contrat compte quand il est ACCEPTÉ** : un brouillon ou un envoi sans
 * réponse ne disent pas qu'il y a un jardin entretenu chez lui.
 */
export async function lireLesEtatsHivernage(
  tx: DbOrTx,
  entrepriseId: string,
  seulement?: readonly string[]
): Promise<Map<string, EtatHivernage>> {
  if (seulement && seulement.length === 0) return new Map();
  const ceux = (colonne: typeof chantiers.clientId) => (seulement ? inArray(colonne, [...seulement]) : undefined);

  const [sesClients, pieces, contrats, sesHivernages] = await Promise.all([
    tx
      .select({ id: clients.id, faits: SES_REPONSES })
      .from(clients)
      .where(and(eq(clients.entrepriseId, entrepriseId), isNull(clients.deletedAt), seulement ? inArray(clients.id, [...seulement]) : undefined)),
    lireLesPiecesQuiParlent(tx, entrepriseId, ["devis", "facture"], seulement),
    tx
      .selectDistinct({ clientId: contratsEntretien.clientId })
      .from(contratsEntretien)
      .where(
        and(
          eq(contratsEntretien.entrepriseId, entrepriseId),
          eq(contratsEntretien.statut, "accepte"),
          seulement ? inArray(contratsEntretien.clientId, [...seulement]) : undefined
        )
      ),
    tx
      .select({
        clientId: chantiers.clientId,
        id: chantiers.id,
        jour: chantiers.datePlanifiee,
        creneauDebut: chantiers.creneauDebut,
        dureeDemiJournees: chantiers.dureeDemiJournees,
      })
      .from(chantiers)
      .where(
        and(
          eq(chantiers.entrepriseId, entrepriseId),
          eq(chantiers.nature, "hivernage"),
          isNull(chantiers.deletedAt),
          isNotNull(chantiers.datePlanifiee),
          ceux(chantiers.clientId)
        )
      ),
  ]);

  const etats = new Map<string, EtatHivernage>();
  for (const { id, faits } of sesClients) {
    etats.set(id, { faits, pieces: pieces.get(id) ?? [], aUnContrat: false, poses: [] });
  }
  for (const c of contrats) {
    const etat = etats.get(c.clientId);
    if (etat) etat.aUnContrat = true;
  }
  for (const h of sesHivernages) {
    const etat = h.clientId ? etats.get(h.clientId) : undefined;
    if (etat) {
      etat.poses.push({
        chantierId: h.id,
        jour: h.jour as string,
        moment: momentDuChantierPose(h.creneauDebut, h.dureeDemiJournees),
      });
    }
  }
  return etats;
}

/**
 * Ce que la fiche d'un client doit savoir de son arrosage. `null` : ce client
 * n'est pas à vous, ou il a été supprimé.
 */
export async function etatHivernageDuClient(ctx: Ctx, clientId: string): Promise<EtatHivernage | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const etats = await lireLesEtatsHivernage(tx, ctx.entrepriseId, [clientId]);
    return etats.get(clientId) ?? null;
  });
}

/**
 * SES RÉPONSES, PESÉES CONTRE CE QUE LA BASE SAIT : ses réponses sur
 * l'arrosage et ses pièces qui répondent à sa place, lues dans la même
 * transaction que l'écriture, puis `ceQueSesReponsesEcrivent`. Sa fiche et
 * ses coordonnées (`mettreAJourClient`) passent par ici. `null` : ce client
 * n'est pas à vous.
 */
export async function sesReponsesPesees(
  tx: DbOrTx,
  entrepriseId: string,
  clientId: string,
  reponses: Parameters<typeof ceQueSesReponsesEcrivent>[0]
): Promise<CeQueSesReponsesEcrivent | null> {
  const [[client], pieces] = await Promise.all([
    tx
      .select({ faits: SES_REPONSES })
      .from(clients)
      .where(and(eq(clients.id, clientId), eq(clients.entrepriseId, entrepriseId), isNull(clients.deletedAt)))
      .limit(1),
    lireLesPiecesQuiParlent(tx, entrepriseId, PIECES_QUI_REPONDENT, [clientId]),
  ]);
  if (!client) return null;
  return ceQueSesReponsesEcrivent(reponses, { faits: client.faits, pieces: pieces.get(clientId) ?? [] }, jourIso(new Date()));
}

/**
 * SA RÉPONSE À L'UNE DES DEUX QUESTIONS. Rend `false` quand le client n'est
 * pas à vous : zéro ligne touchée ne doit jamais s'annoncer « noté ». Une
 * réponse qui n'a rien à noter (son « Non » quand rien ne dit son arrosage)
 * n'écrit rien, pas même le jour de la modification.
 */
export async function repondreSurLArrosage(
  ctx: Ctx,
  clientId: string,
  question: "arrosage" | "hivernage",
  oui: boolean
): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const aEcrire = await sesReponsesPesees(tx, ctx.entrepriseId, clientId, question === "arrosage" ? { arrosage: oui } : { hivernage: oui });
    if (!aEcrire) return false;
    if (Object.keys(aEcrire).length === 0) return true;
    const lignes = await tx
      .update(clients)
      .set({ ...aEcrire, updatedAt: new Date() })
      .where(and(eq(clients.id, clientId), eq(clients.entrepriseId, ctx.entrepriseId), isNull(clients.deletedAt)))
      .returning({ id: clients.id });
    return lignes.length > 0;
  });
}

/**
 * « C'EST FAIT » : l'hivernage est noté à ce jour, et la goutte part.
 *
 * Rend le jour d'AVANT, pour que « Annuler » le remette tel qu'il était — un
 * hivernage de la saison passée ne doit pas devenir « jamais » sous un doigt
 * qui s'est trompé. `null` dans `precedent` : rien n'avait jamais été noté.
 */
export async function noterHivernageFait(
  ctx: Ctx,
  clientId: string,
  jour: JourIso
): Promise<{ precedent: JourIso | null } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const filtre = and(eq(clients.id, clientId), eq(clients.entrepriseId, ctx.entrepriseId), isNull(clients.deletedAt));
    const [avant] = await tx.select({ hiverneLe: clients.hiverneLe }).from(clients).where(filtre).limit(1);
    if (!avant) return null;
    await tx.update(clients).set({ hiverneLe: jour, updatedAt: new Date() }).where(filtre);
    return { precedent: avant.hiverneLe };
  });
}

/** « Annuler » après « C'est fait » : le jour d'avant revient. */
export async function annulerHivernageFait(ctx: Ctx, clientId: string, precedent: JourIso | null): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .update(clients)
      .set({ hiverneLe: precedent, updatedAt: new Date() })
      .where(and(eq(clients.id, clientId), eq(clients.entrepriseId, ctx.entrepriseId), isNull(clients.deletedAt)))
      .returning({ id: clients.id });
    return lignes.length > 0;
  });
}
