import { and, desc, eq, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { attestationsCaisse, cloturesDuJournal, entreprises, users } from "../db/schema";
import { contenuDeLAttestationDeCaisse, nomDuSignataire, VERSION_ATTESTEE, VOLET_1_SIGNE_LE, type ContenuAttestationCaisse } from "@/lib/attestation-caisse";
import { nomAffiche } from "@/lib/identite-personne";
import { jourIso, jourNumerique } from "@/lib/jour";

type Ctx = { utilisateurId: string; entrepriseId: string };

export type EtatDesPaiements = {
  /** Ce que la base a relu de la chaîne, à l'instant (migration 0204). */
  lignes: number;
  rompuAu: number | null;
  /** Ce que l'entreprise a encaissé depuis le premier paiement noté (0205). */
  total: number;
  /** La dernière année close, s'il y en a une. */
  derniereCloture: { annee: number; lignes: number } | null;
};

/**
 * L'état du journal des paiements, tel que Mes données le montre. C'est la
 * base qui relit la chaîne (`controler_journal_des_paiements`) : JavaScript
 * arrondit l'heure à la milliseconde, l'empreinte la lit à la microseconde.
 */
export async function etatDesPaiements(ctx: Ctx): Promise<EtatDesPaiements> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const controle = await tx.execute(sql`SELECT lignes::int AS lignes, rompu_au::int AS "rompuAu" FROM controler_journal_des_paiements()`);
    const total = await tx.execute(sql`SELECT total_du_journal()::text AS total`);
    const [cloture] = await tx
      .select({ annee: cloturesDuJournal.annee, lignes: cloturesDuJournal.lignes })
      .from(cloturesDuJournal)
      .where(eq(cloturesDuJournal.entrepriseId, ctx.entrepriseId))
      .orderBy(desc(cloturesDuJournal.annee))
      .limit(1);
    const c = controle.rows[0] as { lignes: number; rompuAu: number | null } | undefined;
    return {
      lignes: c?.lignes ?? 0,
      rompuAu: c?.rompuAu ?? null,
      total: Number((total.rows[0] as { total: string } | undefined)?.total ?? 0),
      derniereCloture: cloture ? { annee: cloture.annee, lignes: Number(cloture.lignes) } : null,
    };
  });
}

/** L'attestation signée pour la version que le volet 1 couvre aujourd'hui, ou `null`. */
export async function attestationSignee(ctx: Ctx): Promise<{ nomDuSignataire: string; signeLe: Date } | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [a] = await tx
      .select({ nomDuSignataire: attestationsCaisse.nomDuSignataire, signeLe: attestationsCaisse.signeLe })
      .from(attestationsCaisse)
      .where(and(eq(attestationsCaisse.entrepriseId, ctx.entrepriseId), eq(attestationsCaisse.version, VERSION_ATTESTEE.code)));
    return a ?? null;
  });
}

/** L'attestation telle que l'écran la montre et que le PDF l'imprime : un seul texte pour les deux. */
export async function papierDeLAttestationDeCaisse(ctx: Ctx): Promise<{ contenu: ContenuAttestationCaisse; signee: boolean; editeurASigne: boolean }> {
  const [e, signee] = await Promise.all([
    withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
      const [x] = await tx
        .select({ nom: entreprises.nom, siret: entreprises.siret, adresse: entreprises.adresse, creeLe: entreprises.createdAt })
        .from(entreprises)
        .where(eq(entreprises.id, ctx.entrepriseId));
      return x;
    }),
    attestationSignee(ctx),
  ]);
  const contenu = contenuDeLAttestationDeCaisse({
    entreprise: e?.nom ?? "",
    siret: e?.siret ?? null,
    adresse: e?.adresse ?? null,
    depuis: e ? jourNumerique(jourIso(e.creeLe)) : "",
    signataire: signee?.nomDuSignataire ?? null,
    signeLe: signee ? jourNumerique(jourIso(signee.signeLe)) : null,
  });
  return { contenu, signee: signee !== null, editeurASigne: VOLET_1_SIGNE_LE !== null };
}

/**
 * Signer le volet 2. Une seconde signature de la même version ne réécrit rien :
 * la première fait foi (la ligne ne se modifie pas, migration 0205).
 */
export async function signerAttestation(ctx: Ctx): Promise<{ ok: true } | { ok: false; raison: string }> {
  // Le volet 2 répond au volet 1 : tant que l'éditeur n'a pas signé, il n'y a
  // rien à contresigner, et une attestation à moitié vraie ne se fabrique pas.
  if (VOLET_1_SIGNE_LE === null) return { ok: false, raison: "L'éditeur n'a pas encore signé cette version." };
  // Le nom vient de son compte, jamais du navigateur : on signe pour soi.
  const moi = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [u] = await tx.select({ prenom: users.prenom, nom: users.nom }).from(users).where(eq(users.id, ctx.utilisateurId));
    return u;
  });
  const n = nomDuSignataire(moi ? nomAffiche(moi) : null);
  if (!n) return { ok: false, raison: "Votre nom manque à votre compte : écrivez-le dans Mon compte." };
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .insert(attestationsCaisse)
      .values({ entrepriseId: ctx.entrepriseId, version: VERSION_ATTESTEE.code, signePar: ctx.utilisateurId, nomDuSignataire: n })
      .onConflictDoNothing({ target: [attestationsCaisse.entrepriseId, attestationsCaisse.version] })
  );
  return { ok: true };
}
