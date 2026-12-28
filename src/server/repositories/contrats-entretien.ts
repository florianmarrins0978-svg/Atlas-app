import type { CanalClient } from "@/lib/canal-client";
import { nomAvecForme } from "@/lib/formes-juridiques";
import { avecCivilite, type CiviliteClient } from "../../lib/civilite";
import { signatureAuDoigtValable } from "../../lib/signature-au-doigt";
import { jourIso } from "../../lib/jour";
import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "../db/client";
import { withEntreprise } from "../db/with-entreprise";
import { chantiers, clients, contratsEntretien, entreprises, factures } from "../db/schema";
import { TAUX_SANS_TVA } from "../../lib/autoliquidation";
import { sansTva } from "../../lib/franchise-tva";
import { tauxRegle } from "./pieces-sans-tva";
import type { Ctx } from "./context";
import {
  emettreFacture,
  FacturePasseLePlafondError,
  type identiteDeLEmetteur,
  identiteDuJour,
  manquesDeLaFactureAEmettre,
  terminerChantier,
} from "./factures";
import { creerEnvoiFacture, dernierEnvoiFacture } from "./envois-factures";
import { lirePassage } from "./passages-entretien";
import { allureDesDocuments } from "./entreprises";
import { composerContratPdf } from "../pdf/contrat-pdf";
import { nomDuChantier } from "@/lib/nom-chantier";
import {
  ceQuiManque,
  clePassage,
  jourDuContrat,
  passagesArrives,
  relireContrat,
  type ContratSaisi,
  type FacturationContrat,
  type PeriodeContrat,
  type PrestationContrat,
} from "@/lib/contrats-entretien";

/**
 * LE DÉPÔT DES CONTRATS D'ENTRETIEN.
 *
 * **Toutes les règles sont dans `src/lib/contrats-entretien.ts`** : ce fichier
 * lit, écrit, et revalide par `relireContrat` ce que l'écran envoie. Les refus
 * attendus se RENDENT en valeur, ils ne lèvent pas : le message d'une
 * exception d'action serveur n'arrive jamais jusqu'au patron (`AGENTS.md`).
 */

export type StatutContrat = "brouillon" | "envoye" | "accepte" | "refuse";

export type ContratEntretien = {
  id: string;
  clientId: string;
  statut: StatutContrat;
  prestations: PrestationContrat[];
  periode: PeriodeContrat;
  reconduit: boolean;
  facturation: FacturationContrat;
  avecCompteRendu: boolean;
  tauxTva: string;
  jeton: string | null;
  envoyeLe: Date | null;
  reponduLe: Date | null;
};

type Ligne = typeof contratsEntretien.$inferSelect;

/**
 * L'en-tête d'un contrat : l'entreprise et le client tels que son papier et sa
 * page les nomment. **Figé à l'envoi** (migration 0264), comme le devis et la
 * facture figent le leur : le client signe ce qui est parti, et une entreprise
 * renommée, un SIRET, une décennale ou une adresse de client changés depuis ne
 * réécrivent pas un contrat qu'il a lu ou signé (sa règle du 26 décembre 2026 :
 * *« une fiche qui est signée, arrêtée, on ne peut pas modifier les
 * informations »* ; sa réponse du 27 décembre 2026 pour le retour
 * d'intervention).
 */
export type EnTeteDuContrat = ReturnType<typeof identiteDeLEmetteur> & {
  clientNom: string | null;
  clientCivilite: CiviliteClient | null;
  clientAdresse: string | null;
  clientTelephone: string | null;
};

/** L'en-tête du jour : ce qu'un brouillon montre, et donc ce que son envoi fige. */
async function enTeteDuJour(
  tx: Parameters<Parameters<typeof withEntreprise>[2]>[0],
  l: Pick<Ligne, "entrepriseId" | "clientId">
): Promise<EnTeteDuContrat> {
  const emetteur = await identiteDuJour(tx, l.entrepriseId);
  const [client] = await tx
    .select({ nom: clients.nom, civilite: clients.civilite, adresse: clients.adresse, telephone: clients.telephone })
    .from(clients)
    .where(eq(clients.id, l.clientId))
    .limit(1);
  return {
    ...emetteur,
    clientNom: client?.nom ?? null,
    clientCivilite: client?.civilite ?? null,
    clientAdresse: client?.adresse ?? null,
    clientTelephone: client?.telephone ?? null,
  };
}

/**
 * Ce que le contrat imprime. Parti, l'en-tête de son envoi. Sans en-tête figé :
 * un brouillon, qui montre ce qui partira ; ou un contrat envoyé par le code
 * d'avant la 0264 pendant sa mise en ligne, qui se lit sur le jour comme ce
 * code l'imprimait (`TODO.md`, la contraction).
 */
async function enTeteDuContrat(tx: Parameters<Parameters<typeof withEntreprise>[2]>[0], l: Ligne): Promise<EnTeteDuContrat> {
  if (l.enTeteFige) return l.enTeteFige;
  return enTeteDuJour(tx, l);
}

function versContrat(l: Ligne): ContratEntretien {
  return {
    id: l.id,
    clientId: l.clientId,
    statut: l.statut,
    prestations: l.prestations,
    periode: { debut: l.debut, dureeMois: l.dureeMois },
    reconduit: l.reconduit,
    facturation: l.facturation,
    avecCompteRendu: l.avecCompteRendu,
    tauxTva: l.tauxTva,
    jeton: l.jeton,
    envoyeLe: l.envoyeLe,
    reponduLe: l.reponduLe,
  };
}

/** Le dernier contrat du client, quel que soit son état. NULL : il n'en a pas. */
export async function dernierContratDuClient(ctx: Ctx, clientId: string): Promise<ContratEntretien | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [l] = await tx
      .select()
      .from(contratsEntretien)
      .where(and(eq(contratsEntretien.entrepriseId, ctx.entrepriseId), eq(contratsEntretien.clientId, clientId)))
      .orderBy(desc(contratsEntretien.createdAt))
      .limit(1);
    return l ? versContrat(l) : null;
  });
}

/**
 * Les contrats qui attendent encore quelque chose, pour « Vos chantiers » :
 * un brouillon à finir, un envoi sans réponse, un refus à reprendre. Sa règle
 * du 29 septembre 2026 : *« tout ce qui est devis, contrat d'entretien,
 * dernier devis ou autre doivent arriver là »*.
 *
 * **Le DERNIER contrat de chaque client, et lui seul** : c'est celui que
 * l'écran du contrat rouvre (`dernierContratDuClient`). Un ancien contrat
 * refusé, repris depuis en brouillon, aurait sinon une ligne qui mène au
 * brouillon. Le plus récemment touché d'abord.
 */
export async function contratsEnCours(ctx: Ctx) {
  const derniers = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .selectDistinctOn([contratsEntretien.clientId], {
        id: contratsEntretien.id,
        clientId: contratsEntretien.clientId,
        clientNom: clients.nom,
        clientCivilite: clients.civilite,
        statut: contratsEntretien.statut,
        prestations: contratsEntretien.prestations,
        debut: contratsEntretien.debut,
        dureeMois: contratsEntretien.dureeMois,
        envoyeLe: contratsEntretien.envoyeLe,
        retireDeLaListeAt: contratsEntretien.retireDeLaListeAt,
        reponduLe: contratsEntretien.reponduLe,
        majAt: contratsEntretien.updatedAt,
      })
      .from(contratsEntretien)
      .innerJoin(clients, eq(contratsEntretien.clientId, clients.id))
      .where(and(eq(contratsEntretien.entrepriseId, ctx.entrepriseId), isNull(clients.deletedAt)))
      .orderBy(contratsEntretien.clientId, desc(contratsEntretien.createdAt))
  );
  return derniers
    .filter((c) => c.statut !== "accepte")
    .sort((a, b) => b.majAt.getTime() - a.majAt.getTime());
}

/**
 * Retire un contrat de « Vos chantiers ». Sa règle du 29 septembre 2026 : *« il
 * faut qu'il puisse l'utiliser, peu importe ce qu'on fera dans l'appli »*. Un
 * contrat qui est parti chez le client ne s'efface donc JAMAIS par ce geste.
 *
 * | l'état | ce que fait le retrait |
 * |---|---|
 * | envoyé, refusé | **rien ne s'efface** : l'heure du retrait est posée, le lien reste ouvert |
 * | brouillon | effacé : personne ne l'a reçu, il n'a pas de lien |
 * | accepté | rien : il porte des passages, et n'a pas de ligne ici |
 */
export async function retirerContratDeLaListe(ctx: Ctx, id: string): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const masques = await tx
      .update(contratsEntretien)
      .set({ retireDeLaListeAt: new Date() })
      .where(and(eq(contratsEntretien.id, id), inArray(contratsEntretien.statut, ["envoye", "refuse"])))
      .returning({ id: contratsEntretien.id });
    if (masques.length === 1) return true;
    const effaces = await tx
      .delete(contratsEntretien)
      .where(and(eq(contratsEntretien.id, id), eq(contratsEntretien.statut, "brouillon")))
      .returning({ id: contratsEntretien.id });
    return effaces.length === 1;
  });
}

/** `fige` : le contrat est déjà parti, et c'est la seule raison du refus. */
export type RefusContrat = { ok: false; refus: string; fige?: true };

/**
 * Enregistre le brouillon : le crée s'il n'existe pas, le remplace sinon.
 *
 * **Un contrat parti ne se modifie plus** : le client a lu ce qui est parti,
 * et l'empreinte le prouve. Le modifier demanderait un nouveau contrat.
 */
export async function enregistrerContrat(
  ctx: Ctx,
  params: { id: string | null; clientId: string; saisi: ContratSaisi }
): Promise<{ ok: true; contrat: ContratEntretien } | RefusContrat> {
  const relu = relireContrat(params.saisi);
  if (!relu.ok) return relu;
  const c = relu.contrat;

  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [client] = await tx
      .select({ id: clients.id })
      .from(clients)
      .where(and(eq(clients.id, params.clientId), eq(clients.entrepriseId, ctx.entrepriseId), isNull(clients.deletedAt)))
      .limit(1);
    if (!client) return { ok: false as const, refus: "Ce client n'existe plus." };

    const champs = {
      prestations: c.prestations,
      debut: c.periode.debut,
      dureeMois: c.periode.dureeMois,
      reconduit: c.reconduit,
      facturation: c.facturation,
      avecCompteRendu: c.avecCompteRendu,
      updatedAt: new Date(),
    };

    if (params.id) {
      const [avant] = await tx
        .select({ statut: contratsEntretien.statut, clientId: contratsEntretien.clientId })
        .from(contratsEntretien)
        .where(eq(contratsEntretien.id, params.id))
        .limit(1);
      if (!avant || avant.clientId !== params.clientId) return { ok: false as const, refus: "Ce contrat n'existe plus." };
      if (avant.statut !== "brouillon") {
        return { ok: false as const, refus: "Ce contrat est parti chez le client : il ne se modifie plus.", fige: true as const };
      }
      const [l] = await tx
        .update(contratsEntretien)
        .set(champs)
        .where(and(eq(contratsEntretien.id, params.id), eq(contratsEntretien.statut, "brouillon")))
        .returning();
      return { ok: true as const, contrat: versContrat(l) };
    }

    // **En franchise, un contrat naît sans TVA** (6 décembre 2026, `sansTva`) ;
    // le régime qui change le fait suivre tant qu'il n'est pas parti
    // (`suivreLeRegime`).
    const [e] = await tx
      .select({ regimeTva: entreprises.regimeTva })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    const [l] = await tx
      .insert(contratsEntretien)
      .values({
        ...champs,
        entrepriseId: ctx.entrepriseId,
        clientId: params.clientId,
        tauxTva: sansTva({ autoliquidation: false, regimeTva: e?.regimeTva })
          ? TAUX_SANS_TVA
          : await tauxRegle(tx, ctx.entrepriseId),
        createdBy: ctx.utilisateurId,
      })
      .returning();
    return { ok: true as const, contrat: versContrat(l) };
  });
}

/** Ce qui part chez le client, sérialisé dans un ordre fixe : c'est ce que l'empreinte prouve. */
function empreinteDuContrat(l: Ligne): string {
  const contenu = JSON.stringify({
    client: l.clientId,
    prestations: l.prestations,
    debut: l.debut,
    dureeMois: l.dureeMois,
    reconduit: l.reconduit,
    facturation: l.facturation,
    avecCompteRendu: l.avecCompteRendu,
    tauxTva: l.tauxTva,
  });
  return createHash("sha256").update(contenu).digest("hex");
}

/**
 * Fige le contrat et lui donne son lien. **Idempotent** : un second appui
 * (réseau lent, double toucher) rend le MÊME jeton, jamais un second lien.
 */
export async function envoyerContrat(
  ctx: Ctx,
  id: string,
  maintenant: Date = new Date()
): Promise<{ ok: true; jeton: string } | RefusContrat> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [l] = await tx.select().from(contratsEntretien).where(eq(contratsEntretien.id, id)).limit(1);
    if (!l) return { ok: false as const, refus: "Ce contrat n'existe plus." };
    if (l.statut !== "brouillon") {
      return l.jeton ? { ok: true as const, jeton: l.jeton } : { ok: false as const, refus: "Ce contrat est déjà parti." };
    }
    const manque = ceQuiManque(l.prestations, { debut: l.debut, dureeMois: l.dureeMois });
    if (manque) return { ok: false as const, refus: manque };

    const jeton = randomBytes(32).toString("base64url");
    // Lu dans la même transaction que l'envoi : ce qui part est ce qu'il voyait.
    const enTeteFige = await enTeteDuJour(tx, l);
    await tx
      .update(contratsEntretien)
      .set({ statut: "envoye", jeton, empreinte: empreinteDuContrat(l), envoyeLe: maintenant, enTeteFige, updatedAt: maintenant })
      .where(and(eq(contratsEntretien.id, id), eq(contratsEntretien.statut, "brouillon")));
    return { ok: true as const, jeton };
  });
}

/** Ce que la page du client montre, et d'où son PDF se compose. */
export type ContratPourClient = {
  contrat: ContratEntretien;
  entrepriseNom: string;
  clientNom: string;
  clientCivilite: CiviliteClient | null;
};

/**
 * Lit un contrat par son lien, SANS compte : le jeton exact ouvre la ligne
 * (`contrats_entretien_lecture_par_jeton`), et seulement elle. Un brouillon
 * n'a pas de jeton, donc ne se lit jamais d'ici.
 */
export async function lireContratParJeton(jeton: string): Promise<ContratPourClient | null> {
  if (!jeton) return null;
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.jeton_contrat', ${jeton}, true)`);
    const [l] = await tx.select().from(contratsEntretien).where(eq(contratsEntretien.jeton, jeton)).limit(1);
    if (!l) return null;
    // Le client vit sous l'isolation de son entreprise : on la pose, comme la
    // réponse d'un devis, d'après la ligne que le jeton vient d'ouvrir.
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${l.entrepriseId}, true)`);
    const enTete = await enTeteDuContrat(tx, l);
    return {
      contrat: versContrat(l),
      // « … EI » pour un entrepreneur individuel (R526-27).
      entrepriseNom: nomAvecForme(enTete.entrepriseNom, enTete.entrepriseFormeJuridique),
      clientNom: enTete.clientNom ?? "",
      clientCivilite: enTete.clientCivilite,
    };
  });
}

/**
 * La réponse du client. **Une seule** : un contrat accepté ne se refuse pas
 * ensuite par le même lien, et l'inverse non plus. Ce qui prouve l'accord :
 * l'empreinte posée à l'envoi, l'heure, l'adresse et le navigateur.
 */
export async function repondreAuContrat(
  jeton: string,
  reponse: {
    decision: "accepte" | "refuse";
    adresseIp?: string | null;
    agent?: string | null;
    /** Le trait et ses points, exigés pour accepter (migration 0184), jugés ici. */
    signature?: { png: unknown; points: unknown } | null;
  },
  maintenant: Date = new Date()
): Promise<{ ok: true } | { ok: false; motif: "introuvable" | "deja_repondu" | "signature_manquante" }> {
  if (!jeton) return { ok: false, motif: "introuvable" };
  // **Accepter, c'est signer**, comme le devis (sa planche B du 18 novembre
  // 2026) : la page est publique et se rejoue, la règle vit ici. Un refus ne
  // s'engage à rien et n'en demande pas.
  const signaturePng =
    reponse.decision === "accepte" && signatureAuDoigtValable(reponse.signature?.png, reponse.signature?.points)
      ? (reponse.signature!.png as string)
      : null;

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.jeton_contrat', ${jeton}, true)`);
    const [l] = await tx
      .select({ id: contratsEntretien.id, statut: contratsEntretien.statut, entrepriseId: contratsEntretien.entrepriseId })
      .from(contratsEntretien)
      .where(eq(contratsEntretien.jeton, jeton))
      .limit(1);
    if (!l) return { ok: false as const, motif: "introuvable" as const };
    if (l.statut !== "envoye") return { ok: false as const, motif: "deja_repondu" as const };
    // Après le lien et la réponse déjà donnée, comme le devis : un lien mort
    // se dit mort, même sans trait.
    if (reponse.decision === "accepte" && !signaturePng) return { ok: false as const, motif: "signature_manquante" as const };
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${l.entrepriseId}, true)`);
    await tx
      .update(contratsEntretien)
      .set({
        statut: reponse.decision,
        reponduLe: maintenant,
        reponseAdresseIp: reponse.adresseIp ?? null,
        reponseAgent: reponse.agent?.slice(0, 500) ?? null,
        signaturePng,
        updatedAt: maintenant,
      })
      .where(and(eq(contratsEntretien.id, l.id), eq(contratsEntretien.statut, "envoye")));
    return { ok: true as const };
  });
}

/**
 * Pose dans « Sans date » les passages ARRIVÉS des contrats acceptés : un
 * chantier par passage, rattaché à son contrat par sa clé.
 *
 * **Rejouable sans crainte** : l'index unique (contrat, passage) refuse le
 * doublon et `ON CONFLICT DO NOTHING` l'ignore. Deux ouvertures du planning au
 * même instant posent donc chaque passage une fois, et une seule.
 *
 * Rend le nombre de passages posés par CET appel.
 */
export async function poserLesPassagesArrives(ctx: Ctx, aujourdhui: string): Promise<number> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // **Un essai terminé met la transaction en lecture seule** (`withEntreprise`).
    // Les passages n'arrivent pas, et le planning s'ouvre quand même : poser
    // n'est pas ce qu'il est venu faire, et le refus ferait tomber l'écran.
    const mode = await tx.execute(sql`SELECT current_setting('transaction_read_only') AS lecture`);
    if (mode.rows[0]?.lecture === "on") return 0;

    const acceptes = await tx
      .select({
        contrat: contratsEntretien,
        clientNom: clients.nom,
        clientCivilite: clients.civilite,
        clientAdresse: clients.adresse,
      })
      .from(contratsEntretien)
      .innerJoin(clients, eq(clients.id, contratsEntretien.clientId))
      .where(
        and(
          eq(contratsEntretien.entrepriseId, ctx.entrepriseId),
          eq(contratsEntretien.statut, "accepte"),
          isNull(clients.deletedAt)
        )
      );

    let poses = 0;
    for (const a of acceptes) {
      const l = a.contrat;
      if (!l.reponduLe) continue;
      const dus = passagesArrives(l.prestations, { debut: l.debut, dureeMois: l.dureeMois }, aujourdhui, jourIso(l.reponduLe));
      if (dus.length === 0) continue;
      const nomClient = nomDuChantier({
        nomClient: a.clientNom,
        civilite: a.clientCivilite ?? undefined,
        adresseChantier: a.clientAdresse,
        jour: aujourdhui,
      });
      const inseres = await tx
        .insert(chantiers)
        .values(
          dus.map((d) => ({
            entrepriseId: ctx.entrepriseId,
            clientId: l.clientId,
            // « Mme Costa, Tonte et ébarbage » : au planning comme dans
            // Terminés, il lit QUI et QUOI sans ouvrir.
            nom: `${nomClient}, ${l.prestations[d.prestation]?.libelle ?? "entretien"}`,
            adresseChantier: a.clientAdresse ?? undefined,
            contratEntretienId: l.id,
            contratPassage: clePassage(d),
            createdBy: ctx.utilisateurId,
            updatedBy: ctx.utilisateurId,
          }))
        )
        .onConflictDoNothing()
        .returning({ id: chantiers.id });
      poses += inseres.length;
    }
    return poses;
  });
}

/** Le PDF du contrat, pour l'aperçu du patron comme pour le client. */
async function pdfDuContrat(
  tx: Parameters<Parameters<typeof withEntreprise>[2]>[0],
  l: Ligne,
  maintenant: Date
): Promise<Uint8Array> {
  const { clientNom, clientCivilite, clientAdresse, clientTelephone, ...emetteur } = await enTeteDuContrat(tx, l);
  const habillage = await allureDesDocuments(tx, l.entrepriseId, "devis");
  const { pdf } = await composerContratPdf(
    {
      ...emetteur,
      clientNom,
      clientCivilite,
      clientAdresse,
      clientTelephone,
      adresseChantier: clientAdresse,
      prestations: l.prestations,
      periode: { debut: l.debut, dureeMois: l.dureeMois },
      reconduit: l.reconduit,
      facturation: l.facturation,
      tauxTva: l.tauxTva,
      dateDuDocument: jourDuContrat(l.envoyeLe, maintenant),
      // Signé sur son lien : le nom tel que l'en-tête l'imprime, le jour de
      // l'accord à l'heure du patron.
      signature:
        l.statut === "accepte" && l.signaturePng && l.reponduLe
          ? {
              png: new Uint8Array(Buffer.from(l.signaturePng.slice(l.signaturePng.indexOf(",") + 1), "base64")),
              nom: avecCivilite(clientNom, clientCivilite),
              jour: jourIso(l.reponduLe),
            }
          : null,
    },
    habillage
  );
  return pdf;
}

export async function pdfDuContratPourLePatron(ctx: Ctx, id: string, maintenant: Date = new Date()): Promise<Uint8Array | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [l] = await tx.select().from(contratsEntretien).where(eq(contratsEntretien.id, id)).limit(1);
    return l ? pdfDuContrat(tx, l, maintenant) : null;
  });
}

export async function pdfDuContratParJeton(jeton: string, maintenant: Date = new Date()): Promise<Uint8Array | null> {
  if (!jeton) return null;
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.jeton_contrat', ${jeton}, true)`);
    const [l] = await tx.select().from(contratsEntretien).where(eq(contratsEntretien.jeton, jeton)).limit(1);
    if (!l) return null;
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${l.entrepriseId}, true)`);
    return pdfDuContrat(tx, l, maintenant);
  });
}

/**
 * L'AUTOMATISME « ENVOYER LA FACTURE AVEC LE COMPTE RENDU » (lot 2, B).
 *
 * Sa question du 26 septembre 2026 : *« il faut qu'il puisse l'automatiser
 * s'il veut, non ? »* Quand le compte rendu d'un passage part chez le client,
 * la facture du passage de CE jour, pour CE client, part avec : elle se bâtit
 * au prix du contrat (`terminerChantier`), s'arrête (`emettreFacture`) et prend
 * son lien (`creerEnvoiFacture`), par les mêmes portes que le geste à la main.
 *
 * **Le déclencheur est le compte rendu, jamais une date** : un passage que la
 * pluie a annulé n'a pas de compte rendu, donc pas de facture. Et c'est le
 * geste du patron que `CLAUDE.md` §4 exige avant de facturer.
 *
 * Rend :
 *   · `null` — ce compte rendu n'est pas celui d'un passage sous automatisme :
 *     rien à faire, et rien à dire ;
 *   · `{ ok: true, jeton }` — la facture est partie avec, voici son lien ;
 *   · `{ ok: false, phrase }` — elle aurait dû partir et ne part pas : le
 *     compte rendu part quand même, et l'écran le DIT, sinon il croirait sa
 *     facture envoyée.
 */
export async function factureDuPassageAvecSonCompteRendu(
  ctx: Ctx,
  passageEntretienId: string,
  canal: CanalClient,
  maintenant: Date = new Date(),
  peutFacturer = true
): Promise<{ ok: true; jeton: string } | { ok: false; phrase: string } | null> {
  const compteRendu = await lirePassage(ctx, passageEntretienId);
  if (!compteRendu?.clientId) return null;
  const clientId = compteRendu.clientId;

  const cible = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [c] = await tx
      .select({ id: chantiers.id, factureStatut: factures.statut })
      .from(chantiers)
      .innerJoin(contratsEntretien, eq(contratsEntretien.id, chantiers.contratEntretienId))
      .leftJoin(factures, eq(factures.chantierId, chantiers.id))
      .where(
        and(
          eq(chantiers.entrepriseId, ctx.entrepriseId),
          eq(chantiers.clientId, clientId),
          eq(chantiers.datePlanifiee, compteRendu.jour),
          isNull(chantiers.deletedAt),
          eq(contratsEntretien.facturation, "passage"),
          eq(contratsEntretien.avecCompteRendu, true)
        )
      )
      .orderBy(chantiers.contratPassage)
      .limit(1);
    return c ?? null;
  });
  if (!cible) return null;

  const refus = {
    ok: false as const,
    phrase: "Le compte rendu part, mais sa facture n'a pas pu partir avec. Envoyez-la depuis Terminés.",
  };
  if (!peutFacturer) return refus;
  try {
    if (cible.factureStatut !== "emise") {
      const facture = await terminerChantier(ctx, cible.id, maintenant);
      // Une facture sans ligne (prix illisible) ne part pas toute seule : il
      // la complète, puis l'envoie à la main.
      if (Number(facture.totalTtc) <= 0) return refus;
      // Une mention obligatoire absente arrête la pièce, ici comme à l'écran
      // (son choix 1A) : elle attend dans Terminés, où l'envoi nomme ce qui
      // manque. pansement assumé : la règle vit chez chaque appelant
      // d'`emettreFacture` et non dans l'émission, que des dizaines de suites
      // appellent sur des entreprises incomplètes (`TODO.md`, « Ce que vous
      // facturez »).
      if ((await manquesDeLaFactureAEmettre(ctx, facture.id, maintenant)).length > 0) return refus;
      await emettreFacture(ctx, facture.id, maintenant);
    }
    const [facture] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.select({ id: factures.id }).from(factures).where(eq(factures.chantierId, cible.id)).limit(1)
    );
    const existant = await dernierEnvoiFacture(ctx, facture.id);
    if (existant && existant.expireAt.getTime() > maintenant.getTime()) return { ok: true, jeton: existant.jeton };
    const envoi = await creerEnvoiFacture(ctx, facture.id, canal, maintenant);
    return { ok: true, jeton: envoi.jeton };
  } catch (err) {
    // **Le plafond de la franchise n'est pas une panne** (sa planche du
    // 5 novembre 2026) : la facture attend son geste, sur l'écran de la facture
    // où l'arrêt lui demande. Elle ne part pas avec le compte rendu sans qu'il
    // l'ait vu, et le journal ne l'écrit pas comme un échec.
    if (err instanceof FacturePasseLePlafondError) {
      return { ok: false, phrase: "Le compte rendu part. Sa facture passe le plafond de la franchise : envoyez-la depuis Terminés." };
    }
    // Rendre la panne bavarde AVANT de rendre sa phrase (`AGENTS.md`).
    console.error("[factureDuPassageAvecSonCompteRendu] échec", { passageEntretienId, chantierId: cible.id, err });
    return refus;
  }
}
