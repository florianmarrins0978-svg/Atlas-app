"use server";

import { estCeQueLOnFacture } from "@/lib/cadre-de-facturation";
import { exigerFacturation } from "@/server/garde-action";
import { getCurrentCtx } from "@/server/session-ctx";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import {
  emettreFacture,
  majEcheanceFacture,
  reprendreLeDevisSurLaFacture,
  terminerChantier,
  ajouterLigneDeFacture,
  majLigneDeFacture,
  majReductionDeFacture,
  retirerLignesDeFacture,
  lierEnForfaitSurLaFacture,
  delierLeForfaitDeLaFacture,
  glisserLigneSurLaFacture,
  type LignesDeFactureApresLeForfait,
  majTitreDeFacture,
  majReferencesChorusFacture,
  majMainDoeuvreDeFacture,
  ajouterMainDoeuvreDeFacture,
  majDateTravauxFacture,
  majAutoliquidationFacture,
  majServicesALaPersonneFacture,
  majCategorieDeLaFacture,
  majTvaClientFacture,
  manquesDeLaFactureAEmettre,
  FactureDejaEmiseError,
  FactureEnRetardSurLeDevisError,
  FactureReglementsAuDelaDuTotalError,
  FacturePasPriseParLaPlateformeError,
  FacturePasPriseParLUrssafError,
  FacturePasseLePlafondError,
  FactureAvecTvaEnFranchiseError,
  FinChantierImpossibleError,
} from "@/server/repositories/factures";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { tauxTvaValide } from "@/lib/reduction-devis";
import type { ArretDuPlafond } from "@/lib/franchise-plafond";
import {
  cocherAcompte,
  poserReglementRecu,
  majReglementRecu,
  retirerReglementRecu,
  basculerAcquittee,
  type ReglementEnregistre,
  type CorrectionReglement,
  type SaisieReglement,
  noterPaiement,
  reglementsRecus,
} from "@/server/repositories/paiements-facture";
import { faireUnAvoir } from "@/server/repositories/avoirs";
import { faireLaFactureDAcompte, noterLAcompteEtFaireSaFacture, preparerLienFactureDAcompte } from "@/server/repositories/factures-d-acompte";
import { declarerNonPayee } from "@/server/repositories/factures-non-payees";
import type { MoyenDePaiement, MoyenPropose } from "@/lib/acomptes-facture";
import { mainDoeuvreAdditionnee, type ChoixDeMainOeuvre } from "@/lib/feuille-main-oeuvre";
import { lignesDesChoix } from "@/server/chiffrage/main-oeuvre-choisie";
import { jourIso } from "@/lib/jour";
import { logger } from "@/server/logger";
import { phraseDesManques, type Manque } from "@/lib/mentions-manquantes";
import {
  creerEnvoiFacture,
  dernierEnvoiFacture,
  corrigerCanalEnvoiFacture,
  preparerEnvoiAcquitte,
  situationDeLEnvoi,
} from "@/server/repositories/envois-factures";
import { coordonneeDeCetEnvoi } from "@/lib/coordonnee-de-cet-envoi";
import { CANAL_INCONNU, estUnCanal, type CanalClient } from "@/lib/canal-client";

// Arrêt 3 du parcours (docs/AGENT.md §2.3) : le patron confirme le départ de
// la facture. Décidé, pas optionnel — un chantier finit rarement exactement
// comme il a été devisé, et une facture fausse se corrige par un avoir.

const MOTIFS: Record<FinChantierImpossibleError["motif"], string> = {
  devis_absent: "Ce chantier n'a pas de devis : il n'y a rien à facturer.",
  devis_non_envoye:
    "Le devis de ce chantier n'a jamais été envoyé. Facturer un prix que le client n'a pas vu n'a pas de sens.",
  deja_facture: "La facture de ce chantier est déjà émise.",
};

export type ResultatFinChantier =
  | { succes: true; factureId: string }
  | { succes: false; erreur: string };

/**
 * `realise` : vient-il de répondre « Le chantier est réalisé ? » ? Alors la
 * facture le termine, quel que soit le jour ; ouverte par « Créer une facture »
 * et son nom, elle ne le termine qu'une fois ses jours passés (sa 2 du
 * 28 décembre 2026, `laFactureOuverteLeTermine`). Chaque porte le dit : le
 * compilateur ne laisse pas l'une hériter du choix de l'autre.
 */
export async function terminerChantierAction(chantierId: string, realise: boolean): Promise<ResultatFinChantier> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "terminer le chantier et préparer la facture");
  try {
    const facture = await terminerChantier(ctx, chantierId, new Date(), { realise });
    declarerLEcriture();
    return { succes: true, factureId: facture.id };
  } catch (err) {
    if (err instanceof FinChantierImpossibleError) {
      return { succes: false, erreur: MOTIFS[err.motif] };
    }
    throw err;
  }
}

export type ResultatEmission =
  | {
      succes: true;
      numero: string;
      /** Partie par « Envoyer en PDF » : son jour, que l'écran dit sans attendre le serveur. */
      envoyeeEnPdfLe?: string;
    }
  | {
      succes: false;
      erreur: string;
      manques?: Manque[];
      /** La facture passerait le plafond majoré de la franchise : l'écran demande, il ne refuse pas. */
      plafond?: ArretDuPlafond;
    };

/**
 * Fige la facture et la porte au relevé de TVA.
 *
 * Le relevé n'est pas écrit ici : il se calcule à partir des factures émises
 * (voir `releveTvaCollectee`). Émettre, c'est donc l'y inscrire — sans qu'une
 * seconde écriture puisse un jour diverger de la première.
 */
export async function emettreFactureAction(
  factureId: string,
  /**
   * Ce qu'il a tapé pour l'envoi qui suit, quand son client est supprimé (sa
   * demande du 3 novembre 2026). Nul : le chemin habituel.
   */
  coordonneeTapee: { canal: CanalClient; saisie: string } | null = null,
  /** Son « L'envoyer sans TVA » sur l'arrêt du plafond (sa planche du 5 novembre 2026). */
  malgreLePlafond = false,
  /**
   * « Envoyer en PDF » (sa planche du 15 décembre 2026) : arrêtée pour que son
   * PDF parte par la feuille de partage. Elle est alors PARTIE, sans canal.
   */
  enPdf = false
): Promise<ResultatEmission> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "émettre la facture");
  // **La coordonnée tapée se juge AVANT l'arrêt**, par la règle de l'écran :
  // l'arrêt est sans retour, et une adresse refusée ensuite par le lien
  // laisserait une facture arrêtée qui n'est partie nulle part.
  if (coordonneeTapee) {
    if (!estUnCanal(coordonneeTapee.canal)) return { succes: false, erreur: CANAL_INCONNU };
    const situation = await situationDeLEnvoi(ctx, factureId);
    if (!situation) return { succes: false, erreur: "Cette facture est introuvable." };
    const lue = coordonneeDeCetEnvoi(situation, coordonneeTapee.canal, coordonneeTapee.saisie);
    if (!lue.ok) return { succes: false, erreur: lue.raison };
  }
  // **Une mention obligatoire absente arrête la pièce** (son choix 1A) : une
  // facture émise ne se corrige plus que par un avoir.
  const manques = await manquesDeLaFactureAEmettre(ctx, factureId);
  if (manques.length > 0) return { succes: false, erreur: phraseDesManques(manques), manques };
  try {
    const facture = await emettreFacture(ctx, factureId, new Date(), { malgreLePlafond, enPdf });
    declarerLEcriture();
    return {
      succes: true,
      numero: facture.numeroCommercial,
      ...(facture.envoyeeEnPdfLe ? { envoyeeEnPdfLe: jourIso(facture.envoyeeEnPdfLe) } : {}),
    };
  } catch (err) {
    if (
      err instanceof FactureDejaEmiseError ||
      err instanceof FactureEnRetardSurLeDevisError ||
      err instanceof FactureReglementsAuDelaDuTotalError ||
      err instanceof FacturePasPriseParLaPlateformeError ||
      err instanceof FactureAvecTvaEnFranchiseError
    ) {
      return { succes: false, erreur: err.message };
    }
    if (err instanceof FacturePasseLePlafondError) {
      return { succes: false, erreur: err.message, plafond: err.arret };
    }
    throw err;
  }
}

/**
 * « Envoyer à l'Urssaf » (lot 3, sa planche du 8 novembre 2026) : la facture
 * s'arrête par la MÊME porte que l'envoi ordinaire (`emettreFacture`), et la
 * demande de paiement part dans sa transaction. Les droits sont ceux de
 * l'envoi d'une facture ; l'appel à l'Urssaf compte dans sa limite.
 *
 * **Un refus revient en valeur, avec sa phrase** : celui de la règle (« Une
 * facture par mois du calendrier »), celui de l'Urssaf, ou une mention
 * obligatoire qui manque. La facture reste alors un brouillon.
 */
export async function envoyerALUrssafAction(factureId: string): Promise<ResultatEmission> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "envoyer la facture à l'Urssaf");
  const limite = await verifierLimite(`urssaf:${ctx.entrepriseId}`, LIMITES.urssaf);
  if (!limite.autorise) return { succes: false, erreur: limite.message };
  const manques = await manquesDeLaFactureAEmettre(ctx, factureId);
  if (manques.length > 0) return { succes: false, erreur: phraseDesManques(manques), manques };
  try {
    const facture = await emettreFacture(ctx, factureId, new Date(), { versLUrssaf: true });
    declarerLEcriture();
    return { succes: true, numero: facture.numeroCommercial };
  } catch (err) {
    if (
      err instanceof FactureDejaEmiseError ||
      err instanceof FactureEnRetardSurLeDevisError ||
      err instanceof FactureReglementsAuDelaDuTotalError ||
      err instanceof FacturePasPriseParLUrssafError ||
      err instanceof FacturePasseLePlafondError ||
      err instanceof FactureAvecTvaEnFranchiseError
    ) {
      return { succes: false, erreur: err.message };
    }
    logger.error("Facture non partie à l'Urssaf", { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "La facture n'a pas pu partir à l'Urssaf. Réessayez." };
  }
}

/**
 * Reprend le dernier devis envoyé sur une facture encore en brouillon.
 *
 * **Le geste que le refus de l'écran désigne.** Une facture bâtie avant qu'un
 * devis soit corrigé garde les montants d'avant, et rien ne le disait : le
 * second arrêt se franchissait sur l'ancien prix. L'écran nomme désormais le
 * devis manquant ET porte ce bouton — un refus qui ne nomme pas son geste est
 * un cul-de-sac (`CLAUDE.md`, ce que « impeccable » veut dire, point 5).
 *
 * **Le refus se rend en valeur** (`AGENTS.md`) : le message d'une exception
 * d'action serveur n'atteint jamais le patron.
 */
export type ResultatReprise =
  | { succes: true; numeroDevis: string }
  | { succes: false; erreur: string };

export async function reprendreLeDevisAction(factureId: string): Promise<ResultatReprise> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "reprendre le devis sur la facture");
  try {
    const r = await reprendreLeDevisSurLaFacture(ctx, factureId);
    declarerLEcriture();
    return r.ok ? { succes: true, numeroDevis: r.numeroDevis } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Devis non repris sur la facture", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { succes: false, erreur: "Le devis n'a pas pu être repris. Réessayez dans un instant." };
  }
}

/**
 * Corrige l'échéance de la facture avant qu'elle parte — sa demande du 25 août.
 *
 * **Le refus se rend en valeur** (`AGENTS.md`) : le message d'une exception
 * d'action serveur n'atteint jamais le patron. Le contrôle vit dans le dépôt
 * (`majEcheanceFacture`, `validerEcheance`), pas ici.
 */
export type ResultatEcheanceFacture =
  | { succes: true; dateEcheance: string }
  | { succes: false; erreur: string };

export async function majEcheanceFactureAction(
  factureId: string,
  dateEcheance: string
): Promise<ResultatEcheanceFacture> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "changer l'échéance de la facture");
  try {
    const r = await majEcheanceFacture(ctx, factureId, dateEcheance);
    declarerLEcriture();
    return r.ok ? { succes: true, dateEcheance: r.dateEcheance } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Échéance de facture non modifiée", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { succes: false, erreur: "L'échéance n'a pas pu être modifiée. Réessayez dans un instant." };
  }
}

/**
 * Prépare le lien de la facture, que le patron collera lui-même dans son SMS
 * ou son e-mail.
 *
 * Aucun prestataire n'envoie à sa place (`docs/A-FAIRE.md` §5) : Atlas prépare,
 * le patron expédie. Cette action est donc le seul « départ » réel de la
 * facture — c'est elle, et non l'arrêt comptable, qui pose le jalon
 * `facture_envoyee_at`.
 */
export type ResultatLienFacture = { succes: true; jeton: string } | { succes: false; erreur: string };

export async function preparerLienFactureAction(
  factureId: string,
  canal: CanalClient,
  /**
   * Ce qu'il a tapé pour cet envoi, quand son client est supprimé. Le dépôt
   * rejoue la règle de l'écran dans la transaction qui écrit le lien, et la
   * trace de l'envoi porte ce qui a servi (migration 0160).
   */
  coordonneeTapee: string | null = null
): Promise<ResultatLienFacture> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "préparer le lien de la facture");
  if (!estUnCanal(canal)) return { succes: false, erreur: CANAL_INCONNU };
  try {
    // **Une coordonnée tapée ne reprend jamais un lien existant** : un lien
    // préparé veut dire une facture partie, et la règle la refuse alors
    // (`coordonneeDeCetEnvoi`). La reprendre en silence ferait partir le
    // message vers une adresse que la trace ne porte pas.
    const existant = coordonneeTapee === null ? await dernierEnvoiFacture(ctx, factureId) : null;
    // Un second appui ne fabrique pas un second lien : le client aurait alors
    // deux adresses pour la même facture, et l'artisan ne saurait plus laquelle
    // il a envoyée.
    if (existant && existant.expireAt.getTime() > Date.now()) {
      // En revanche, le CANAL peut avoir changé depuis : le patron bascule de
      // SMS vers e-mail après avoir préparé le lien. Le jeton reste le même,
      // seul le registre se met d'accord avec ce qui va réellement partir.
      if (existant.canal !== canal) await corrigerCanalEnvoiFacture(ctx, existant.id, canal);
      declarerLEcriture();
      return { succes: true, jeton: existant.jeton };
    }
    const envoi = await creerEnvoiFacture(ctx, factureId, canal, new Date(), coordonneeTapee);
    declarerLEcriture();
    return { succes: true, jeton: envoi.jeton };
  } catch (e) {
    return { succes: false, erreur: e instanceof Error ? e.message : "Le lien n'a pas pu être préparé." };
  }
}

/**
 * Le lien de la facture d'acompte (migration 0256) : le geste de la facture,
 * sur la porte de sa facture d'acompte.
 */
export async function preparerLienFactureDAcompteAction(factureDAcompteId: string, canal: CanalClient): Promise<ResultatLienFacture> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "envoyer la facture d'acompte");
  if (!estUnCanal(canal)) return { succes: false, erreur: CANAL_INCONNU };
  try {
    const r = await preparerLienFactureDAcompte(ctx, factureDAcompteId, canal);
    declarerLEcriture();
    return r.ok ? { succes: true, jeton: r.jeton } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Lien de facture d'acompte non préparé", { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "La facture d'acompte n'a pas pu être préparée. Réessayez." };
  }
}

/**
 * Le lien de l'exemplaire acquitté (sa demande du 23 octobre 2026). Le refus
 * revient en valeur, avec ses mots : une exception deviendrait un identifiant
 * opaque chez lui (`AGENTS.md`).
 */
export async function preparerLienAcquitteAction(factureId: string, canal: CanalClient): Promise<ResultatLienFacture> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "envoyer la facture acquittée");
  if (!estUnCanal(canal)) return { succes: false, erreur: CANAL_INCONNU };
  try {
    const r = await preparerEnvoiAcquitte(ctx, factureId, canal);
    declarerLEcriture();
    return r.ok ? { succes: true, jeton: r.jeton } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Exemplaire acquitté non préparé", { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "La facture acquittée n'a pas pu être préparée. Réessayez." };
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// LES TRAVAUX SUPPLÉMENTAIRES — sa demande du 31 août, tranchée le 9 septembre
// ═══════════════════════════════════════════════════════════════════════════
//
// *« Si on effectue des travaux en plus chez un client, on n'a aucun moyen de
// rajouter les TS sur la facture. »* Et sa règle du 9 : *« le devis ne se
// réécrit pas, seulement la case travaux supplémentaires ».* Sa demande du
// 17 décembre 2026 l'a élargie pour la facture en brouillon : toute ligne s'y
// retire et son prix s'y change, le devis parti restant intact (§726).
//
// **Le refus se rend en VALEUR, jamais en exception** (`AGENTS.md`) : le
// message d'une exception d'action serveur n'arrive pas jusqu'à lui — Next.js
// le remplace en production par un identifiant opaque, et son banc sert une
// version bâtie. Il lirait « une erreur est survenue » et ne saurait pas que
// sa facture est simplement déjà partie.

export type ResultatTravaux =
  | { succes: true }
  | { succes: false; erreur: string };

/**
 * Ce que rend un geste sur une ligne qui change le total : « dont main d'œuvre
 * HT » tel que la base l'a tenu sous le nouveau total (`mainDoeuvreTenueSousLeTotal`),
 * pour que l'écran montre ce qui s'imprimera.
 */
export type ResultatLigneTouchee =
  | { succes: true; mainDoeuvreHt: string | null }
  | { succes: false; erreur: string };

/**
 * Ce que rend une ligne CORRIGÉE : un refus porte aussi la quantité et le prix
 * que la base garde (`null` quand elle n'en garde rien de lisible pour
 * l'écran : facture partie, ligne disparue, panne). L'écran remet la ligne sur
 * ces chiffres, et son total redit celui de la base (`persisterLigne`).
 */
export type ResultatLigneCorrigee =
  | { succes: true; mainDoeuvreHt: string | null }
  | { succes: false; erreur: string; enBase: { quantite: string; prixUnitaire: string } | null };

/**
 * CE QUE REND UNE LIGNE AJOUTÉE — et pourquoi ce n'est plus `ResultatTravaux`.
 *
 * Les trois gestes ne rapportent pas la même chose : l'ajout rend une ligne, la
 * correction un montant, le retrait rien. Un type commun les rendait tous
 * FACULTATIFS — si bien que l'écran devait se débrouiller quand ils manquaient,
 * et « se débrouiller » voulait dire redéduire de son côté la règle du dépôt
 * (`CLAUDE.md` §3). Trois gestes, deux formes : chacune promet ce qu'elle porte
 * vraiment, et l'écran n'a plus rien à supposer.
 */
export type ResultatLigneAjoutee =
  | {
      succes: true;
      ligneId: string;
      /**
       * **Dans quel bloc le SERVEUR vient de ranger la ligne** (migration
       * 0085) : ordinaire sur une facture directe, supplément sur une facture
       * née d'un devis. C'est lui qui l'a écrite en base — c'est à lui de dire
       * où elle est.
       */
      supplement: boolean;
    }
  | { succes: false; erreur: string };

/**
 * Le prix accordé au client, posé ou retiré depuis l'écran de saisie.
 *
 * **Une chaîne vide vaut RETIRER**, et c'est délibéré : le « − » et la case
 * qu'on vide sont le même geste pour le patron, et deux chemins d'annulation
 * finiraient par se comporter différemment (`CLAUDE.md` §3). Le dépôt relit la
 * valeur avec `pourcentValide` — ce qui n'est pas un pourcentage utile efface
 * la remise plutôt que d'en garder une à zéro.
 */
export async function majReductionFactureAction(
  factureId: string,
  pourcent: string | null
): Promise<ResultatTravaux & { reductionPourcent?: string | null }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "changer le prix accordé au client");
  try {
    const r = await majReductionDeFacture(ctx, factureId, pourcent);
    declarerLEcriture();
    return r.ok
      ? { succes: true, reductionPourcent: r.reductionPourcent }
      : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Prix accordé au client non enregistré", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { succes: false, erreur: "Le prix accordé n'a pas pu être enregistré. Réessayez." };
  }
}

export async function ajouterLigneDeFactureAction(
  factureId: string,
  taux?: string | null
): Promise<ResultatLigneAjoutee> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "ajouter une ligne de facture");
  try {
    const r = await ajouterLigneDeFacture(ctx, factureId, taux);
    declarerLEcriture();
    return r.ok
      ? { succes: true, ligneId: r.ligne.id, supplement: r.ligne.supplement }
      : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Ligne de facture non ajoutée", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { succes: false, erreur: "La ligne n'a pas pu être ajoutée. Réessayez dans un instant." };
  }
}

export async function majLigneDeFactureAction(
  factureId: string,
  ligneId: string,
  champs: {
    libelle?: string;
    quantite?: string;
    prixUnitaire?: string;
    unite?: string | null;
    reference?: string | null;
    tauxTva?: string | null;
    miseEnForme?: unknown;
  }
): Promise<ResultatLigneCorrigee> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "corriger une ligne de facture");
  try {
    const r = await majLigneDeFacture(ctx, factureId, ligneId, champs);
    declarerLEcriture();
    return r.ok
      ? { succes: true, mainDoeuvreHt: r.mainDoeuvreHt }
      : { succes: false, erreur: r.raison, enBase: r.enBase };
  } catch (err) {
    logger.error("Ligne de facture non corrigée", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { succes: false, erreur: "La correction n'a pas pu être enregistrée. Réessayez.", enBase: null };
  }
}

export async function retirerLignesDeFactureAction(
  factureId: string,
  ligneId: string
): Promise<ResultatLigneTouchee> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "retirer des lignes de facture");
  // Une action serveur s'appelle avec ce qu'on veut : sans identifiant, il n'y
  // a pas de ligne à retirer, et le dépôt n'en devine aucune.
  if (typeof ligneId !== "string" || ligneId === "") {
    return { succes: false, erreur: "Aucune ligne à retirer : rechargez la page." };
  }
  try {
    const r = await retirerLignesDeFacture(ctx, factureId, ligneId);
    declarerLEcriture();
    return r.ok ? { succes: true, mainDoeuvreHt: r.mainDoeuvreHt } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Lignes de facture non retirées", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { succes: false, erreur: "Le retrait n'a pas pu être enregistré. Réessayez." };
  }
}

// ─── LIER DES TRAVAUX EN PLUS EN UN FORFAIT — sa planche du 11 décembre 2026
// L'écran n'envoie que des identifiants ; le dépôt relit les lignes et rejoue
// la règle du devis (`lierEnForfaitSurLaFacture`). Une panne imprévue se
// journalise et revient en mots : son message ne lui parviendrait pas.

export async function lierEnForfaitFactureAction(
  factureId: string,
  ids: readonly string[]
): Promise<LignesDeFactureApresLeForfait> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "lier des travaux en plus en un forfait");
  const voulus = Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string").slice(0, 500) : [];
  try {
    const r = await lierEnForfaitSurLaFacture(ctx, factureId, voulus);
    declarerLEcriture();
    return r;
  } catch (err) {
    logger.error("Forfait de facture non lié", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "Le forfait n'a pas pu être enregistré. Réessayez." };
  }
}

/**
 * Glisser une ligne de la facture en brouillon (sa demande du 17 décembre
 * 2026, le geste du devis). Le taux se relit ici, comme sur le devis
 * (`glisserLigneAction`) ; la règle se rejoue en base
 * (`glisserLigneSurLaFacture`). Un refus revient en mots.
 */
export async function glisserLigneDeFactureAction(
  factureId: string,
  ligneId: string,
  taux: string,
  avant: string | null
): Promise<{ succes: true } | { succes: false; erreur: string }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "déplacer une ligne de la facture");
  const propre = tauxTvaValide(taux);
  if (typeof ligneId !== "string" || propre === null || (avant !== null && typeof avant !== "string")) {
    return { succes: false, erreur: "La ligne n'a pas pu être déplacée : rechargez la page." };
  }
  try {
    const r = await glisserLigneSurLaFacture(ctx, factureId, ligneId, { taux: propre, avant });
    declarerLEcriture();
    return r.ok ? { succes: true } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Ligne de facture non déplacée", { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "La ligne n'a pas pu être déplacée. Réessayez." };
  }
}

export async function delierLeForfaitFactureAction(
  factureId: string,
  forfaitId: string
): Promise<LignesDeFactureApresLeForfait> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "délier un forfait de la facture");
  try {
    const r = await delierLeForfaitDeLaFacture(ctx, factureId, forfaitId);
    declarerLEcriture();
    return r;
  } catch (err) {
    logger.error("Forfait de facture non délié", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "Le forfait n'a pas pu être délié. Réessayez." };
  }
}

// ─── LE MÊME PAPIER QUE LE DEVIS — sa planche du 14 septembre 2026 ─────────
// Le titre, la main d'œuvre nommée, et les acomptes reçus sur la facture en
// brouillon. Chaque refus revient en VALEUR avec ses mots : une exception
// levée par une action serveur n'arrive jamais jusqu'à lui (`AGENTS.md`).

export async function majTitreFactureAction(
  factureId: string,
  titre: string | null
): Promise<ResultatTravaux & { titre?: string | null }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "donner un titre à la facture");
  try {
    const r = await majTitreDeFacture(ctx, factureId, titre);
    declarerLEcriture();
    return r.ok ? { succes: true, titre: r.titre } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Titre de la facture non enregistré", { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "Le titre n'a pas pu être enregistré. Réessayez." };
  }
}

/** Le numéro d'engagement et le code service d'une facture à une mairie (22 octobre 2026). */
export async function majReferencesChorusFactureAction(
  factureId: string,
  saisie: { numeroEngagement: string; codeService: string }
): Promise<ResultatTravaux & { numeroEngagement?: string | null; codeService?: string | null }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "noter le numéro d'engagement de la facture");
  try {
    const r = await majReferencesChorusFacture(ctx, factureId, saisie);
    declarerLEcriture();
    return r.ok
      ? { succes: true, numeroEngagement: r.numeroEngagement, codeService: r.codeService }
      : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Numéros Chorus Pro non enregistrés", { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "Ces numéros n'ont pas pu être enregistrés. Réessayez." };
  }
}

export async function majMainDoeuvreFactureAction(
  factureId: string,
  valeur: string | null
): Promise<ResultatTravaux & { mainDoeuvreHt?: string | null }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "nommer la main d'œuvre sur la facture");
  try {
    const r = await majMainDoeuvreDeFacture(ctx, factureId, valeur);
    declarerLEcriture();
    if (r.ok) return { succes: true, mainDoeuvreHt: r.mainDoeuvreHt };
    // Un montant refusé rend ce que la facture garde : la case s'y remet.
    return r.mainDoeuvreHt === undefined ? { succes: false, erreur: r.raison } : { succes: false, erreur: r.raison, mainDoeuvreHt: r.mainDoeuvreHt };
  } catch (err) {
    logger.error("Main d'œuvre de la facture non enregistrée", { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "La main d'œuvre n'a pas pu être enregistrée. Réessayez." };
  }
}

/**
 * La main d'œuvre de sa feuille, posée sur la facture — la feuille du devis,
 * montée sur « Remplir la facture » et « Travaux en plus » le 4 novembre 2026.
 *
 * **Elle reçoit des CHOIX, jamais un prix** : `ligneDuChoix` les recalcule sur
 * ses prix et ses marges lus en base, la fonction même du devis. Ce que
 * l'écran reçoit, c'est la ligne posée et « dont » tel que la base l'a
 * retenu : il ne déduit rien de son côté.
 */
export type ResultatMainDoeuvreAjoutee =
  | {
      succes: true;
      ligne: {
        id: string;
        libelle: string;
        quantite: string;
        unite: string | null;
        prixUnitaire: string;
        montant: string;
        tauxTva: string | null;
        supplement: boolean;
      };
      mainDoeuvreHt: string | null;
    }
  | { succes: false; erreur: string };

export async function ajouterMainDoeuvreDeFactureAction(
  factureId: string,
  taux: string | null,
  /** Son équipe et ses partenaires, additionnés sur une ligne (sa demande du 25 décembre 2026). */
  choix: readonly ChoixDeMainOeuvre[],
  /** La ligne vide de cette TVA, que la main d'œuvre remplit (`laLigneVide`) ; `null` : elle s'ajoute. */
  aRemplir: string | null = null
): Promise<ResultatMainDoeuvreAjoutee> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "ajouter une main d'œuvre à la facture");
  try {
    const lignes = await lignesDesChoix(ctx, Array.isArray(choix) ? choix : []);
    if ("raison" in lignes) return { succes: false, erreur: lignes.raison };
    const somme = mainDoeuvreAdditionnee(lignes);
    if (!somme.ok) return { succes: false, erreur: somme.raison };
    const r = await ajouterMainDoeuvreDeFacture(ctx, factureId, taux, somme.ligne, typeof aRemplir === "string" ? aRemplir : null);
    declarerLEcriture();
    if (!r.ok) return { succes: false, erreur: r.raison };
    const { id, libelle, quantite, unite, prixUnitaire, montant, tauxTva, supplement } = r.ligne;
    return {
      succes: true,
      ligne: { id, libelle, quantite, unite, prixUnitaire, montant, tauxTva, supplement },
      mainDoeuvreHt: r.mainDoeuvreHt,
    };
  } catch (err) {
    logger.error("Main d'œuvre de la facture non ajoutée", { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "La main d'œuvre n'a pas pu être ajoutée. Réessayez." };
  }
}

export type ResultatReglements =
  | { succes: true; reglements: ReglementEnregistre[] }
  | { succes: false; erreur: string };

async function enReglements(
  geste: string,
  fn: () => Promise<{ ok: true; reglements: ReglementEnregistre[] } | { ok: false; raison: string }>
): Promise<ResultatReglements> {
  try {
    const r = await fn();
    declarerLEcriture();
    return r.ok ? { succes: true, reglements: r.reglements } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error(`${geste} : impossible`, { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "Ce règlement n'a pas pu être enregistré. Réessayez." };
  }
}

export async function poserReglementRecuAction(factureId: string, saisie: SaisieReglement): Promise<ResultatReglements> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "noter un acompte reçu");
  return enReglements("Acompte reçu", () => poserReglementRecu(ctx, factureId, saisie));
}

/** Le rond d'un acompte du devis, décoché : il le note reçu, avec le moyen touché. */
export async function cocherAcompteAction(factureId: string, rang: number, moyen: MoyenDePaiement): Promise<ResultatReglements> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "noter un acompte reçu");
  return enReglements("Acompte coché", () => cocherAcompte(ctx, factureId, rang, moyen, jourIso(new Date())));
}

export async function majReglementRecuAction(reglementId: string, correction: CorrectionReglement): Promise<ResultatReglements> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "corriger un acompte reçu");
  return enReglements("Acompte corrigé", () => majReglementRecu(ctx, reglementId, correction));
}

/** « La faire » sous un acompte de la facture des travaux, tant qu'elle n'est pas partie. */
export async function faireLaFactureDAcompteSurLaFactureAction(factureId: string, paiementId: string): Promise<ResultatReglements> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "faire une facture d'acompte");
  return enReglements("Facture d'acompte faite", async () => {
    const r = await faireLaFactureDAcompte(ctx, paiementId);
    return r.ok ? { ok: true as const, reglements: await reglementsRecus(ctx, factureId) } : r;
  });
}

/**
 * « Facture d'acompte » sur la facture (son « La A » du 28 décembre 2026) :
 * l'acompte reçu aujourd'hui, et sa facture d'acompte, d'un seul geste.
 */
export async function noterLAcompteEtFaireSaFactureAction(factureId: string, saisie: { montant: string; moyen: MoyenDePaiement }): Promise<ResultatReglements> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "faire une facture d'acompte");
  return enReglements("Facture d'acompte faite", async () => {
    const r = await noterLAcompteEtFaireSaFacture(ctx, factureId, saisie);
    return r.ok ? { ok: true as const, reglements: await reglementsRecus(ctx, factureId) } : r;
  });
}

export async function retirerReglementRecuAction(reglementId: string): Promise<ResultatReglements> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "retirer un acompte reçu");
  return enReglements("Acompte retiré", () => retirerReglementRecu(ctx, reglementId));
}

export async function basculerAcquitteeAction(
  factureId: string,
  allumee: boolean,
  moyen?: MoyenDePaiement
): Promise<ResultatReglements> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "marquer la facture acquittée");
  return enReglements("Facture acquittée", () => basculerAcquittee(ctx, factureId, allumee, jourIso(new Date()), moyen));
}

// ─── L'avoir, « Il ne me paiera pas », le paiement qui arrive quand même ─────
//
// Ses planches du 24 septembre 2026 (`appli/avoir.html`,
// `appli/il-ne-paiera-pas.html`). Le refus se rend en VALEUR, jamais en
// exception : elle deviendrait un identifiant opaque chez lui (`AGENTS.md`).
// Les écrans sont `force-dynamic` : ils relisent la base à chaque ouverture.

export type ResultatAvoirAction = { succes: true; avoirId: string } | { succes: false; erreur: string };

export async function faireUnAvoirAction(
  factureId: string,
  demande: { portee: string | null; montantTtc: string; motif: string }
): Promise<ResultatAvoirAction> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "faire un avoir");
  const r = await faireUnAvoir(ctx, factureId, demande);
  declarerLEcriture();
  if (!r.ok) return { succes: false, erreur: r.refus };
  return { succes: true, avoirId: r.avoir.id };
}

export async function declarerNonPayeeAction(factureId: string): Promise<{ succes: true } | { succes: false; erreur: string }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "ranger la facture dans les non payées");
  const r = await declarerNonPayee(ctx, factureId);
  declarerLEcriture();
  if (!r.ok) return { succes: false, erreur: r.refus };
  return { succes: true };
}

export async function recuLePaiementAction(
  factureId: string,
  demande: { date: string; montant: string; moyen: MoyenPropose; numero: string | null }
): Promise<{ succes: true } | { succes: false; erreur: string }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "noter le paiement");
  const r = await noterPaiement(ctx, factureId, demande);
  declarerLEcriture();
  if (!r.ok) return { succes: false, erreur: r.raison };
  return { succes: true };
}

// ─── LES MENTIONS DE LA FACTURE — ses choix du 3 octobre 2026 ──────────────
// La date des travaux (6A) et la sous-traitance sans TVA (5B). Chaque refus
// revient en VALEUR, avec ses mots (`AGENTS.md`).

export async function majDateTravauxFactureAction(
  factureId: string,
  date: string
): Promise<{ succes: true; dateTravaux: string } | { succes: false; erreur: string }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "corriger la date des travaux");
  try {
    const r = await majDateTravauxFacture(ctx, factureId, date);
    declarerLEcriture();
    return r.ok ? { succes: true, dateTravaux: r.dateTravaux } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Date des travaux non enregistrée", { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "La date n'a pas pu être enregistrée. Réessayez." };
  }
}

export async function majAutoliquidationFactureAction(
  factureId: string,
  active: boolean
): Promise<
  { succes: true; autoliquidation: boolean; clientNumeroTva: string | null } | { succes: false; erreur: string }
> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "facturer en sous-traitance");
  try {
    const r = await majAutoliquidationFacture(ctx, factureId, active);
    declarerLEcriture();
    return r.ok
      ? { succes: true, autoliquidation: r.autoliquidation, clientNumeroTva: r.clientNumeroTva }
      : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Sous-traitance non enregistrée", { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "Le changement n'a pas pu être enregistré. Réessayez." };
  }
}

/** « Cette facture » (son choix A du 27 décembre 2026). Un refus revient en valeur, avec sa phrase. */
export async function majCategorieDeLaFactureAction(
  factureId: string,
  categorie: unknown
): Promise<{ succes: true } | { succes: false; erreur: string }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "dire ce que la facture porte");
  if (!estCeQueLOnFacture(categorie)) return { succes: false, erreur: "Ce choix ne se lit pas." };
  try {
    const r = await majCategorieDeLaFacture(ctx, factureId, categorie);
    declarerLEcriture();
    return r.ok ? { succes: true } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Ce que la facture porte non enregistré", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { succes: false, erreur: "Le changement n'a pas pu être enregistré. Réessayez." };
  }
}

/**
 * La case « Services à la personne » de la facture (migration 0178), tant
 * qu'elle est un brouillon. Le refus revient en valeur, jamais en exception.
 */
export async function majServicesALaPersonneFactureAction(
  factureId: string,
  coche: boolean
): Promise<{ succes: true; servicesALaPersonne: boolean } | { succes: false; erreur: string }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "cocher les services à la personne");
  try {
    const r = await majServicesALaPersonneFacture(ctx, factureId, coche === true);
    declarerLEcriture();
    return r.ok ? { succes: true, servicesALaPersonne: r.servicesALaPersonne } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Case services à la personne de la facture non enregistrée", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { succes: false, erreur: "Le changement n'a pas pu être enregistré. Réessayez." };
  }
}

export async function majTvaClientFactureAction(
  factureId: string,
  numero: string
): Promise<{ succes: true; clientNumeroTva: string } | { succes: false; erreur: string }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "noter le numéro de TVA du client");
  try {
    const r = await majTvaClientFacture(ctx, factureId, numero);
    declarerLEcriture();
    return r.ok ? { succes: true, clientNumeroTva: r.clientNumeroTva } : { succes: false, erreur: r.raison };
  } catch (err) {
    logger.error("Numéro de TVA du client non enregistré", { erreur: err instanceof Error ? err.message : String(err) });
    return { succes: false, erreur: "Le numéro n'a pas pu être enregistré. Réessayez." };
  }
}
