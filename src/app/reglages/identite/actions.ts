"use server";

import { getCurrentCtx } from "@/server/session-ctx";
import { exigerProprietaire } from "@/server/autorisation";
import { PreuveRecenteExigeeError } from "@/server/preuve-recente";
import { moisFinValide } from "@/lib/exercice";
import { SiretMalFormeError, mettreAJourEntreprise, reconfirmerLeSiret } from "@/server/repositories/entreprises";

/**
 * L'identité de l'entreprise, écrite depuis les réglages.
 *
 * **Le manque que ça comble, et il était bloquant.** Jusqu'au 13 août 2026,
 * l'identité ne se saisissait QUE depuis « le devis écrit à la main »
 * (`chantiers/[id]/devis-complet/`) — donc au milieu de la rédaction d'un devis.
 * Un artisan qui suivait le parcours normal — dicter, chiffrer, envoyer — n'avait
 * jamais l'occasion de saisir son SIRET, et **son premier devis partait sans
 * SIRET, sans adresse et sans IBAN, sans un mot** (`ARCHITECTURE.md` §87).
 *
 * **Réservé au propriétaire.** Ces champs identifient l'entreprise et portent
 * ses coordonnées bancaires : un salarié ou un commercial n'a rien à y faire
 * (`docs/QUESTIONS.md` §10).
 *
 * **Le retour est une valeur, jamais une exception.** Le message d'une erreur
 * levée par une action serveur n'arrive jamais jusqu'au patron — Next.js le
 * remplace en production par un identifiant opaque, et son banc sert une version
 * bâtie (`HANDOVER.md`, piège 0 ter). Un refus attendu se rend donc en valeur.
 */
export type ResultatIdentite =
  | { ok: true }
  /**
   * `preuveExigee` dit à l'écran d'OUVRIR la demande de mot de passe, au lieu
   * d'afficher un refus sec devant lequel le patron n'a rien à faire. Ce n'est
   * pas une autorisation : le serveur a déjà refusé, et il refusera encore tant
   * qu'aucune preuve ne sera posée.
   */
  | { ok: false; raison: string; preuveExigee?: boolean };

export async function majIdentiteAction(data: {
  nom?: string;
  formeJuridique?: string;
  adresse?: string;
  siret?: string;
  /** Migration 0128 : la mention du répertoire des métiers, libre. */
  numeroRm?: string;
  telephone?: string;
  email?: string;
  iban?: string;
  titulaireCompte?: string;
  numeroTva?: string;
  regimeTva?: "assujettie" | "franchise";
  /** Migration 0071 — voir `src/lib/mentions-legales.ts`. */
  capitalSocial?: string;
  villeRcs?: string;
  mentionsLegalesPosition?: "sous_nom" | "bas";
  /** Migration 0205 : le mois où finit l'année comptable, de 1 à 12. */
  moisFinExercice?: number;
  /** Migration 0094 — voir `src/lib/mentions-obligatoires.ts`. */
  assureurDecennale?: string;
  /** Migration 0121 : ses coordonnées (loi 96-603, art. 22-2). */
  adresseAssureurDecennale?: string;
  contratDecennale?: string;
  couvertureDecennale?: string;
  mediateurNom?: string;
  mediateurCoordonnees?: string;
}): Promise<ResultatIdentite> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "modifier l'identité de l'entreprise");
  } catch {
    return { ok: false, raison: "Seul le patron peut modifier ces informations." };
  }

  // Le nom est le seul champ qui ne peut pas être vidé : il porte l'en-tête de
  // chaque document, et une pièce sans émetteur n'est pas une pièce.
  if (data.nom !== undefined && data.nom.trim() === "") {
    return { ok: false, raison: "Le nom de l'entreprise ne peut pas être vide." };
  }

  if (data.moisFinExercice !== undefined && moisFinValide(data.moisFinExercice) === null) {
    return { ok: false, raison: "Ce mois n'existe pas." };
  }

  // **Les coordonnées bancaires demandent une identité récente** : c'est
  // l'écriture elle-même qui la réclame (`mettreAJourEntreprise`), quelle que
  // soit la porte. Cet écran ne fait que transmettre la demande.
  try {
    await mettreAJourEntreprise(ctx, data);
    // Un SIRET neuf se demande au registre tout de suite : connu, il ne
    // retiendra aucun devis (migration 0196).
    if (data.siret !== undefined) await reconfirmerLeSiret(ctx);
    return { ok: true };
  } catch (erreur) {
    if (erreur instanceof SiretMalFormeError) return { ok: false, raison: erreur.message };
    if (erreur instanceof PreuveRecenteExigeeError) {
      return { ok: false, raison: erreur.message, preuveExigee: true };
    }
    // Journalisé AVANT de rendre : sans cela le défaut serait muet, et c'est le
    // piège que `AGENTS.md` nomme — « devant un défaut muet, la première
    // livraison n'est pas un correctif, c'est de rendre le défaut bavard ».
    console.error("[reglages/identite] écriture refusée", erreur);
    return { ok: false, raison: "L'enregistrement n'a pas abouti. Réessayez." };
  }
}
