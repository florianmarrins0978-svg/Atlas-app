"use server";

import { exigerGestionDevis } from "@/server/garde-action";
import { getCurrentCtx } from "@/server/session-ctx";
import { devisSansAcompte } from "@/server/repositories/avance-immediate";
import { retenirLecon } from "@/server/repositories/lecons-prix";
import { SiretMalFormeError, mettreAJourEntreprise, reconfirmerLeSiret } from "@/server/repositories/entreprises";
import { PreuveRecenteExigeeError } from "@/server/preuve-recente";
import { exigerProprietaire } from "@/server/autorisation";
import { lireMarges, prixAchatCandidats } from "@/server/repositories/fournisseurs-partenaires";
import { ceQueLAchatLaisse, prixDepuisAchat } from "@/lib/prix-achat";
import { seulement } from "@/lib/champs-permis";
// La ligne ajoutée à la dictée se compte par la règle de toutes les lignes : sa
// copie d'ici multipliait en nombres à virgule, et ENREGISTRAIT 216,62 € pour
// 12,50 × 17,33 € quand la même ligne tapée en valait 216,63.
import { montantDeLaLigne } from "@/lib/montant-de-ligne";
import { mettreAJourClient } from "@/server/repositories/clients";
import {
  modifierLignePrix,
  supprimerLignePrix,
  ajouterLignePrix,
  poserLesPartsDeMainDoeuvre,
  listerLignesPrix,
  changerTauxCategorie,
  retirerCategorieTva,
  deplacerLigneVersCategorie,
  glisserLigneDuDevis,
  liensDesLignesDuChantier,
  lierEnForfait,
  delierLeForfait,
  type LignesApresLeForfait,
  NombreDeLigneRefuseError,
} from "@/server/repositories/lignes-prix";
import { seDelie } from "@/lib/lier-en-forfait";
import { reponsesSousLesLignes } from "@/lib/reponses-sous-le-travail";
import { listerPrestationsDuDevis } from "@/server/repositories/prestations";
import { noterRetenu } from "@/server/repositories/termes-metier";
import { apprendreDeLaLigne } from "@/server/services/apprendre-de-la-ligne";
import { mettreAJourAdresseChantier } from "@/server/repositories/chantiers";
import {
  mettreAJourEnTeteDevis,
  getDevisPourChantier,
  poserAcompteSuivant,
  changerTauxAcompte,
  retirerAcompte,
  majAutoliquidationDevis,
  majServicesALaPersonneDevis,
} from "@/server/repositories/devis";
import { logger } from "@/server/logger";
import { marquerAideNoteDevisVue } from "@/server/repositories/aide-note-devis";
import { mainDoeuvreAdditionnee, montantDeLaMainOeuvre, type ChoixDeMainOeuvre } from "@/lib/feuille-main-oeuvre";
import { repartirMainOeuvre } from "@/lib/main-oeuvre-dictee";
import { lignesDesChoix, poserLaMainDoeuvreDeLaFeuille } from "@/server/chiffrage/main-oeuvre-choisie";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { preparerAudioEntrant } from "@/server/audio-entrant";
import { lireRetouchesDictees } from "@/server/ai/services/retouches-devis-service";
import { indicePourDictee } from "@/server/ai/indice-dictee";
import { achatQuiChiffreLAjout, chiffrerLesAjouts } from "@/server/chiffrage/ajouts-dictes";
import type { Changement } from "@/lib/retouches-devis";
import type { CiviliteClient } from "@/lib/civilite";
import { tauxTvaValide } from "@/lib/reduction-devis";
import { lireTauxDeHausse, type ReponseGrille } from "@/lib/hausse-du-devis";
import { appliquerLaReprise } from "@/server/repositories/reprise-du-devis";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";

// Le devis écrit à la main : chaque champ du document part vers SA source.
//
// **Pourquoi il n'existe pas de « table du devis à la main ».** Le devis est un
// instantané, régénéré depuis l'entreprise, le client, le chantier et les
// lignes de prix (`getOuCreerDevisBrouillon`). Écrire ailleurs créerait une
// seconde vérité, et le document imprimé finirait par contredire l'écran.
// Chaque champ modifie donc la donnée dont il est l'image.

export async function majEmetteurAction(data: {
  nom?: string;
  adresse?: string;
  siret?: string;
  telephone?: string;
  email?: string;
  iban?: string;
}): Promise<{ ok: true } | { ok: false; raison: string; preuveExigee?: true }> {
  const ctx = await getCurrentCtx();
  // **L'en-tête du devis EST l'identité de l'entreprise** (audit E2) : chaque
  // champ écrit la ligne `entreprises`, celle que Réglages, Identité réserve au
  // patron (`ceQueLeRoleChange`). La garde du devis laissait passer le
  // commercial et la facturation, qui réécrivaient ainsi le nom, le SIRET et
  // l'IBAN où arrivent les virements.
  await exigerProprietaire(ctx, "modifier l'identité de l'entreprise");
  // Les six champs que cet en-tête montre, et eux seuls : le reste de la ligne
  // (régime de TVA, conditions, logo…) a ses propres écrans et ses propres gardes.
  data = seulement(data, ["nom", "adresse", "siret", "telephone", "email", "iban"]);
  // L'IBAN demande une identité récente, réclamée par l'écriture elle-même :
  // le refus se rend en valeur, sans quoi l'écran ne verrait qu'un identifiant
  // d'erreur opaque (`AGENTS.md`, une exception d'action n'arrive jamais).
  try {
    await mettreAJourEntreprise(ctx, data);
    // Un SIRET neuf se demande au registre tout de suite : connu, il ne
    // retiendra aucun devis (migration 0196).
    if (data.siret !== undefined) await reconfirmerLeSiret(ctx);
    declarerLEcriture();
    return { ok: true };
  } catch (erreur) {
    if (erreur instanceof PreuveRecenteExigeeError) return { ok: false, raison: erreur.message, preuveExigee: true };
    if (erreur instanceof SiretMalFormeError) return { ok: false, raison: erreur.message };
    throw erreur;
  }
}

export async function majClientDuDevisAction(
  clientId: string,
  data: { nom?: string; civilite?: CiviliteClient | null; adresse?: string; telephone?: string; email?: string }
) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "modifier le client du devis");
  await mettreAJourClient(ctx, clientId, data);
  declarerLEcriture();
}

export async function majAdresseChantierAction(chantierId: string, adresse: string) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "modifier l'adresse du chantier");
  await mettreAJourAdresseChantier(ctx, chantierId, adresse);
  declarerLEcriture();
}

export async function majLigneAction(
  id: string,
  data: {
    libelle?: string;
    quantite?: string;
    prixUnitaire?: string;
    /** L'unité de la quantité — ml, m², m³, kg… (migration 0070). Vide : aucune. */
    unite?: string | null;
    tauxTva?: string | null;
    /** La mise en forme de la description, relue par le dépôt (migration 0220). */
    miseEnForme?: unknown;
    /** La référence tapée dans la case « Réf. », relue par le dépôt (`referenceAdmise`). */
    reference?: string | null;
  }
) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "modifier une ligne du devis");
  // **Un nombre refusé se rend en valeur**, avec ce que la ligne garde :
  // levé, son message n'arrive jamais à l'écran (Next le remplace par un
  // identifiant), et l'écran gardait le « -50 » dans sa case et son total
  // (sa demande du 17 décembre 2026 : *« Un prix négatif doit être refusé et
  // pas affiché »*).
  let ligne: Awaited<ReturnType<typeof modifierLignePrix>>;
  try {
    ligne = await modifierLignePrix(ctx, id, data);
  } catch (erreur) {
    if (erreur instanceof NombreDeLigneRefuseError) {
      return { ok: false as const, raison: erreur.raison, enBase: erreur.enBase };
    }
    throw erreur;
  }

  // **C'est ici que l'agent apprend.** Ce que le patron écrit sur son devis est
  // sa décision — pas notre proposition, pas une moyenne, pas un calcul. Rien
  // ne la retenait jusqu'ici : chaque devis repartait de zéro, et il l'avait
  // dit — « si l'appli n'a aucune mémoire, comment l'IA va se souvenir ? »
  //
  // Volontairement APRÈS l'enregistrement, et sans jamais le faire échouer :
  // ne pas savoir tirer une leçon d'une ligne ne doit pas empêcher d'écrire
  // cette ligne. L'apprentissage ne gêne pas le travail.
  //
  // Sa mémoire des prix, sa grille, et la tâche qu'elle ne connaît pas qui
  // devient un tarif (sa demande du 15 décembre 2026 : *« je mets 50 € du mètre
  // carré ; à chaque fois qu'il y a une tâche qu'elle ne connaît pas, elle crée
  // une catégorie avec un prix »*). La même leçon que son prix dicté
  // (`apprendre-de-la-ligne.ts`), sur la ligne que la base vient de rendre et
  // non sur ce que l'écran a envoyé.
  if (ligne) {
    await apprendreDeLaLigne(ctx, ligne);

    // **Et c'est ici qu'il apprend à LIRE une dictée.**
    //
    // La leçon ci-dessus retient un prix ; celle-ci retient une façon de
    // découper. Le patron, le 7 août 2026, expliquant pourquoi il a écrit
    // 850 + 250 plutôt que 1 000 + 100 : « si le client ne veut pas la fente, il
    // va trouver le reste cher ; et s'il nous prend juste pour la fente, 100 €
    // ce n'est pas assez ». Cet écart-là ne se devine pas — il s'observe.
    //
    // Silencieux et non bloquant, pour la même raison que ci-dessus.
    try {
      const lignes = await listerLignesPrix(ctx, ligne.chantierId);
      await noterRetenu(
        ctx,
        ligne.chantierId,
        lignes.map((l) => ({ libelle: l.libelle, montant: l.montant }))
      );
    } catch {
      // Ne jamais faire échouer une saisie parce qu'on n'a pas su l'observer.
    }
  }

  declarerLEcriture();
  return { ok: true as const };
}

/**
 * Un prix d'achat touché sous la ligne : son prix × sa marge, et le
 * fournisseur écrit sous la ligne pour lui seul (sa planche du 20 novembre
 * 2026, `appli/le-prix-d-une-piece.html`).
 *
 * **L'écran n'envoie que l'identifiant du prix** : le prix, la marge et la
 * phrase se relisent ici, sous son entreprise. Une page ouverte depuis la
 * veille ne pose pas un prix qui a changé, et rien d'écrit par le navigateur
 * n'arrive dans la mention.
 *
 * **Qui rédige le devis les voit et les pose** (sa réponse du 20 novembre
 * 2026 : *« le commercial, c'est celui qui va rédiger les devis »*) : la
 * garde est celle du devis, `exigerGestionDevis`.
 */
export async function choisirUnPrixDAchatAction(
  id: string,
  prixAchatId: string
): Promise<
  | {
      ok: true;
      ligne: {
        prixUnitaire: string;
        unite: string | null;
        montant: string;
        aChiffrer: boolean | null;
        achatRetenu: string | null;
        reference: string | null;
      };
    }
  | { ok: false; raison: string }
> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "chiffrer une ligne depuis un prix d'achat");
  const [candidats, marges] = await Promise.all([prixAchatCandidats(ctx), lireMarges(ctx)]);
  const prix = candidats.find((c) => c.id === prixAchatId && c.rubrique === "fournisseur");
  if (!prix) return { ok: false, raison: "Ce prix d’achat n’existe plus. Rechargez l’écran." };
  const calcul = prixDepuisAchat(prix, 1, marges);
  if (calcul.venteHt === null) return { ok: false, raison: "Votre marge sur le matériel est à donner, dans Ce que je paie." };
  const ligne = await modifierLignePrix(
    ctx,
    id,
    { prixUnitaire: calcul.venteHt, unite: prix.unite },
    ceQueLAchatLaisse(prix)
  );
  if (!ligne) return { ok: false, raison: "Cette ligne n’est plus sur le devis. Rechargez l’écran." };
  // Le prix choisi est le sien, comme un prix tapé : l'agent l'apprend pareil.
  await retenirLecon(ctx, id);
  declarerLEcriture();
  return {
    ok: true,
    ligne: {
      prixUnitaire: ligne.prixUnitaire,
      unite: ligne.unite,
      montant: ligne.montant,
      aChiffrer: ligne.aChiffrer,
      achatRetenu: ligne.achatRetenu,
      reference: ligne.reference,
    },
  };
}

export async function ajouterLigneAction(chantierId: string, tauxTva?: string | null) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "ajouter une ligne au devis");
  // Le taux vient de la catégorie sous laquelle il a appuyé : la ligne naît au
  // bon endroit plutôt que de tomber dans la première puis d'être déplacée.
  const ligne = await ajouterLignePrix(ctx, chantierId, "", "0.00", { tauxTva: tauxTva ?? null });
  declarerLEcriture();
  return ligne;
}

/**
 * La feuille « Main d'œuvre » — sa planche du 1er novembre 2026, choisie le
 * soir même. Son équipe (hommes × durée × prix du jour par homme) et les prix
 * de ses partenaires multipliés par sa marge, additionnés depuis le
 * 25 décembre 2026.
 *
 * **Le prix se recalcule au serveur, jamais sur la parole de l'écran**
 * (`ligneDuChoix`, partagée avec la facture depuis le 4 novembre 2026).
 *
 * **Un refus se rend en valeur de retour** : le message d'une exception
 * levée ici n'arriverait jamais jusqu'à lui (`AGENTS.md`).
 */
export async function ajouterMainDoeuvreChoisieAction(
  chantierId: string,
  tauxTva: string | null,
  /** Les morceaux de la feuille : son équipe, ses partenaires (sa demande du 25 décembre 2026). */
  choix: readonly ChoixDeMainOeuvre[],
  /** La ligne de main d'œuvre de cette TVA, où ils s'additionnent ; `null` : la ligne s'ajoute. */
  saLigne: string | null = null
): ReturnType<typeof poserLaMainDoeuvreDeLaFeuille> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "ajouter une main d'œuvre au devis");
  const posee = await poserLaMainDoeuvreDeLaFeuille(
    ctx,
    chantierId,
    tauxTva,
    desChoix(choix),
    typeof saLigne === "string" ? saLigne : null
  );
  declarerLEcriture();
  return posee;
}

/** Ce que l'écran envoie comme morceaux : une liste, chacun relu ensuite par `ligneDuChoix`. */
function desChoix(brut: unknown): ChoixDeMainOeuvre[] {
  return Array.isArray(brut) ? brut.filter((c): c is ChoixDeMainOeuvre => typeof c === "object" && c !== null) : [];
}

/** Ce que l'écran envoie comme liste de lignes : des chaînes, rien d'autre (le dépôt relit chacune). */
function desIdentifiants(brut: unknown): string[] {
  return Array.isArray(brut) ? brut.filter((x): x is string => typeof x === "string").slice(0, 500) : [];
}

/**
 * La même feuille, l'autre choix : « Répartis sur les travaux ». Ses morceaux
 * se recalculent comme pour une ligne (`lignesDesChoix`), s'additionnent par
 * la règle de la feuille (`mainDoeuvreAdditionnee`), puis le total se partage
 * avec la règle de la barre (`repartirMainOeuvre` : des parts qui font le
 * total passent telles quelles, sinon au prorata). **Les parts s'ajoutent à
 * ce que les travaux portent déjà** (sa demande du 25 décembre 2026).
 */
export async function repartirMainDoeuvreAction(
  chantierId: string,
  choix: readonly ChoixDeMainOeuvre[],
  parts: Record<string, number>
): ReturnType<typeof poserLesPartsDeMainDoeuvre> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "répartir une main d'œuvre sur le devis");
  const morceaux = desChoix(choix);
  const lignes = await lignesDesChoix(ctx, morceaux);
  if ("raison" in lignes) return { ok: false, raison: lignes.raison };
  const somme = mainDoeuvreAdditionnee(lignes);
  if (!somme.ok) return somme;
  const total = montantDeLaMainOeuvre(somme.ligne);
  if (total === null) return { ok: false, raison: "Sans prix, il n'y a rien à répartir : donnez le prix du jour, ou la marge." };
  const ids = Object.keys(parts);
  if (ids.length === 0) return { ok: false, raison: "Aucun travail ne reçoit de main d'œuvre." };
  // Son équipe seule : le prix du jour par homme qui a fait ce total, d'où
  // chaque part retient ses jours ; un partenaire n'en a pas.
  const prixJourHomme =
    morceaux.every((c) => c.qui === "equipe") && somme.ligne.unite === "jour/homme" ? somme.ligne.prixUnitaire : null;
  const posees = await poserLesPartsDeMainDoeuvre(ctx, chantierId, repartirMainOeuvre(total, ids, parts), prixJourHomme);
  declarerLEcriture();
  return posees;
}

/**
 * « Ajouter une TVA » — une catégorie s'ouvre, avec sa première ligne.
 *
 * **Pourquoi une ligne tout de suite, et pas une catégorie vide.** Le taux vit
 * sur la ligne : une catégorie que rien ne porte n'existe nulle part, et
 * disparaîtrait au premier rechargement de la page. Créer la ligne dans la
 * foulée, c'est exactement le geste suivant qu'il ferait — et le devis refuse
 * déjà de partir tant qu'une ligne n'est pas chiffrée, donc rien ne peut filer
 * chez un client à moitié rempli.
 */
export async function ajouterCategorieTvaAction(chantierId: string, taux: string) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "ajouter une TVA au devis");
  const propre = tauxTvaValide(taux);
  if (propre === null) return null;
  const ligne = await ajouterLignePrix(ctx, chantierId, "", "0.00", { tauxTva: propre });
  declarerLEcriture();
  return ligne;
}

/** Le taux d'une catégorie change : toutes ses lignes suivent. */
export async function changerTauxCategorieAction(
  chantierId: string,
  ancien: string,
  nouveau: string,
  tauxDuDevis: string
) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "changer un taux de TVA du devis");
  const propre = tauxTvaValide(nouveau);
  if (propre === null) return;
  await changerTauxCategorie(ctx, chantierId, ancien, propre, tauxDuDevis);
  declarerLEcriture();
}

/**
 * Déplacer une ligne vers une autre TVA — ce que fait son appui long.
 *
 * Le taux est validé ici comme partout ailleurs : la feuille propose des taux
 * connus, mais rien n'oblige un appel à passer par elle.
 */
export async function deplacerLigneVersTvaAction(
  ligneId: string,
  taux: string,
  tauxDuDevis: string
) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "déplacer une ligne du devis");
  const propre = tauxTvaValide(taux);
  if (propre === null) return null;
  const ligne = await deplacerLigneVersCategorie(ctx, ligneId, propre, tauxDuDevis);
  declarerLEcriture();
  return ligne;
}

/**
 * Poser une ligne glissée — sa demande du 7 décembre 2026 : rester appuyé,
 * glisser plus haut ou plus bas, jusque dans l'autre TVA.
 *
 * **L'écran ne dit que la ligne, la TVA et sa voisine du dessous** : la place
 * se recalcule sur les lignes de la base (`glisserLigneDuDevis`). Le taux est
 * validé ici, comme pour la feuille : rien n'oblige un appel à venir d'elle.
 */
export async function glisserLigneAction(
  chantierId: string,
  ligneId: string,
  taux: string,
  avant: string | null,
  tauxDuDevis: string
) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "déplacer une ligne du devis");
  const propre = tauxTvaValide(taux);
  const duDevis = tauxTvaValide(tauxDuDevis);
  if (propre === null || duDevis === null) return false;
  const posee = await glisserLigneDuDevis(ctx, chantierId, ligneId, { taux: propre, avant }, duDevis);
  declarerLEcriture();
  return posee;
}

/** La catégorie disparaît, ses lignes reviennent au taux du devis. */
export async function retirerCategorieTvaAction(
  chantierId: string,
  taux: string,
  tauxDuDevis: string
) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "retirer une TVA du devis");
  await retirerCategorieTva(ctx, chantierId, taux, tauxDuDevis);
  declarerLEcriture();
}

/**
 * LIER DES LIGNES EN UN FORFAIT, ET LES DÉLIER — sa planche du 9 décembre
 * 2026 (`appli/soignee/devis-lier-en-forfait.html`).
 *
 * **L'écran n'envoie que des identifiants** : les lignes se relisent en base
 * et la règle s'y rejoue (`lierEnForfait`). Le taux du devis est validé ici,
 * comme pour le glissé. Les lignes écrites reprennent leur leçon de prix,
 * comme un prix tapé : la règle qui juge un prix attribuable reste la seule à
 * décider (`retenirLecon`).
 */
/**
 * Ce que l'écran reçoit après le geste : les lignes du devis relues en base,
 * dans leur ordre. **Ce que le forfait garde ne traverse pas** : seul le fait
 * qu'il se délie (`seDelie`) part vers le navigateur.
 */
export type LignesDuDevisApresLeForfait =
  | {
      ok: true;
      lignes: (Omit<Extract<LignesApresLeForfait, { ok: true }>["lignes"][number], "lignesDuForfait"> & {
        forfait: boolean;
        reponses: string[];
      })[];
    }
  | { ok: false; raison: string };

/**
 * Les réponses à sa grille suivent les prestations, donc le forfait puis les
 * lignes rendues : elles se relisent comme la page les lit
 * (`reponsesSousLesLignes`), jamais devinées par l'écran.
 */
async function versLEcran(
  ctx: Awaited<ReturnType<typeof getCurrentCtx>>,
  chantierId: string,
  fait: LignesApresLeForfait
): Promise<LignesDuDevisApresLeForfait> {
  if (!fait.ok) return fait;
  const [liens, prestationsDuDevis] = await Promise.all([
    liensDesLignesDuChantier(ctx, chantierId),
    listerPrestationsDuDevis(ctx, chantierId),
  ]);
  const reponses = reponsesSousLesLignes(liens, prestationsDuDevis);
  return {
    ok: true,
    lignes: fait.lignes.map(({ lignesDuForfait, ...l }) => ({
      ...l,
      forfait: seDelie(lignesDuForfait),
      reponses: reponses[l.id] ?? [],
    })),
  };
}

export async function lierEnForfaitAction(
  chantierId: string,
  ids: readonly string[],
  tauxDuDevis: string
): Promise<LignesDuDevisApresLeForfait> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "lier des lignes du devis en un forfait");
  const duDevis = tauxTvaValide(tauxDuDevis);
  if (duDevis === null) return { ok: false, raison: "Le taux du devis est illisible : rechargez la page." };
  const fait = await lierEnForfait(ctx, chantierId, desIdentifiants(ids), duDevis);
  if (fait.ok) for (const id of fait.ecrites) await retenirLecon(ctx, id);
  declarerLEcriture();
  return versLEcran(ctx, chantierId, fait);
}

export async function delierLeForfaitAction(chantierId: string, forfaitId: string): Promise<LignesDuDevisApresLeForfait> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "délier un forfait du devis");
  if (typeof forfaitId !== "string") return { ok: false, raison: "Ce forfait n'est plus sur le devis : rechargez la page." };
  const fait = await delierLeForfait(ctx, chantierId, forfaitId);
  if (fait.ok) for (const id of fait.ecrites) await retenirLecon(ctx, id);
  declarerLEcriture();
  return versLEcran(ctx, chantierId, fait);
}

export async function retirerLigneAction(id: string) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "retirer une ligne du devis");
  const retiree = await supprimerLignePrix(ctx, id);
  declarerLEcriture();
  return retiree;
}

/**
 * Dicter des corrections dans le devis — l'écoute, et rien de plus.
 *
 * Le patron, le 15 août 2026 : *« supprime-moi la deuxième ligne, modifie-moi
 * le prix de la taille de haie […] Je vais pouvoir lui parler comme ça et
 * qu'elle comprenne. »*
 *
 * **Cette action ne modifie AUCUNE ligne.** Elle rend ce qu'elle a compris ;
 * l'écran le montre, le patron décoche ce qui ne va pas, puis applique
 * (`appliquerRetouchesAction`). Ces lignes sont le devis que son client
 * recevra : rien n'y entre sans son geste (`CLAUDE.md` §4).
 *
 * **Les lignes sont relues en base, pas reçues du navigateur.** Une dictée
 * interprétée contre une liste que l'écran a envoyée tomberait sur des rangs
 * périmés dès qu'une autre session — ou son propre onglet resté ouvert —
 * aurait bougé le devis entre-temps.
 */
export async function dicterRetouchesDevisAction(chantierId: string, formData: FormData) {
  const fichier = formData.get("fichier");
  if (!(fichier instanceof File)) throw new Error("Aucun enregistrement reçu.");


  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "dicter des retouches sur le devis");
  const limite = await verifierLimite(`televersement:${ctx.entrepriseId}`, LIMITES.televersementFichier);
  if (!limite.autorise) throw new Error(limite.message);

  const lignes = await listerLignesPrix(ctx, chantierId);
  // La réduction en cours fait partie du contexte : sans elle, « enlève la
  // remise » ne veut rien dire pour le modèle.
  // **`getDevisPourChantier` et non `chargerDevisPourEcran`** : celui-ci rend
  // `null` sur un brouillon, par construction — il sert à relire un devis déjà
  // ENVOYÉ. Or c'est le brouillon qu'on corrige. Défaut trouvé par
  // `test-reduction-parcours-db.ts`, jamais par le typage.
  const devisEnCours = await getDevisPourChantier(ctx, chantierId);
  // **LA PORTE COMMUNE** — voir `src/server/audio-entrant.ts`. Comme la dictée
  // des coordonnées, ce chemin ne stocke rien : il transcrit. Le refus arrive
  // donc AVANT le fournisseur d'IA, jamais après.
  const audio = await preparerAudioEntrant(fichier);
  if (!audio.ok) throw new Error(audio.message);
  const lu = await lireRetouchesDictees(
    audio.octets,
    lignes.map((l) => ({ id: l.id, libelle: l.libelle, quantite: l.quantite, prixUnitaire: l.prixUnitaire })),
    devisEnCours?.reductionPourcent ?? null,
    await indicePourDictee(ctx)
  );
  // Une ligne ajoutée sans prix dicté va chercher sa grille et ses tarifs
  // AVANT de lui être montrée (21 octobre 2026) : il coche ce qu'il voit.
  return lu.ok ? { ...lu, retouches: await chiffrerLesAjouts(ctx, chantierId, lu.retouches) } : lu;
}

/**
 * Appliquer les changements qu'il a cochés, et eux seuls.
 *
 * Chaque changement repasse par l'action qui lui correspond — `majLigneAction`
 * pour un prix, `retirerLigneAction` pour un retrait : c'est ce qui fait que
 * **l'agent apprend d'une correction dictée comme d'une correction tapée**. Une
 * voie parallèle qui écrirait directement en base priverait la mémoire des prix
 * de tout ce qui passe par la voix.
 *
 * Rend les lignes telles qu'elles sont après coup, pour que l'écran affiche la
 * vérité de la base plutôt que celle qu'il espérait.
 */
export async function appliquerRetouchesAction(chantierId: string, changements: Changement[]) {
  // **La garde AVANT la boucle, pour toutes les branches** (audit E3) : elle ne
  // vivait que dans la branche « ajouter », et la remise passait sans aucune,
  // salarié compris. Les autres branches repassent par leurs actions gardées.
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "appliquer des retouches au devis");
  for (const c of changements) {
    switch (c.type) {
      case "reduction": {
        // **Elle ne touche aucune ligne** : c'est l'en-tête du devis qui la
        // porte, et `mettreAJourEnTeteDevis` recalcule les totaux au passage.
        const devisEnCours = await getDevisPourChantier(ctx, chantierId);
        if (devisEnCours) {
          await mettreAJourEnTeteDevis(ctx, devisEnCours.id, { reductionPourcent: c.pourcent });
        }
        break;
      }
      case "prix":
      case "quantite": {
        const fait = await majLigneAction(c.ligneId, c.type === "prix" ? { prixUnitaire: c.prixUnitaire } : { quantite: c.quantite });
        // **Un nombre refusé arrête les retouches, comme l'ajout** dont
        // `insererLigne` lève le même refus. La dictée n'en rend jamais
        // (`montantDicte`) : il vient d'un appel fabriqué, et passer en silence
        // à la retouche suivante appliquerait la moitié de ce qui a été coché.
        if (!fait.ok) throw new NombreDeLigneRefuseError(fait.raison, fait.enBase);
        break;
      }
      case "libelle":
        // Sa forme part avec son texte, et `null` efface l'ancienne : un
        // libellé redicté ne garde pas l'habit de celui qu'il remplace.
        await majLigneAction(c.ligneId, { libelle: c.libelle, miseEnForme: c.miseEnForme ?? null });
        break;
      case "retirer":
        await retirerLigneAction(c.ligneId);
        break;
      case "ajouter": {
        // **Un ajout sans prix arrive à zéro, et l'écran le dit.** Poser un
        // montant « probable » ici serait inventer un prix sur un document qui
        // part chez un client — le refus le plus ancien du produit.
        const prix = c.prixUnitaire ?? "0";
        const quantite = c.quantite ?? "1";
        const ajoutee = await ajouterLignePrix(ctx, chantierId, c.libelle, montantDeLaLigne(quantite, prix), {
          quantite,
          prixUnitaire: prix,
          // **L'unité dictée suit la quantité jusqu'au document.** « vingt
          // mètres linéaires » écrit sans elle donnerait une ligne « 20 × … »
          // qui ne dit pas vingt de quoi — et c'est le client qui la lit.
          unite: c.unite ?? undefined,
          // Ce qu'il a dicté de gras ou de taille, relu par le dépôt contre
          // son texte (`formeDuLibelle`) : l'écran ne fait que le transmettre.
          miseEnForme: c.miseEnForme ?? undefined,
          // Le fournisseur sous la ligne, pour lui seul, et la référence de
          // l'article : relus par le serveur, jamais pris de l'écran
          // (`achatQuiChiffreLAjout`).
          ...(c.prixUnitaire === null ? {} : await achatQuiChiffreLAjout(ctx, { libelle: c.libelle, quantite, unite: c.unite, prixUnitaire: prix })),
        });
        // **Une ligne ajoutée au micro enseigne comme une ligne tapée** : il a
        // dit ce travail et vu son prix avant de cocher. « Rajoute la pose de
        // pavé, 30 m² à 50 € le m² » crée sa catégorie comme s'il l'avait écrite.
        await apprendreDeLaLigne(ctx, ajoutee);
        break;
      }
    }
  }

  const lignes = await listerLignesPrix(ctx, chantierId);
  // **Le prix accordé repart avec les lignes, et ce n'est pas une commodité.**
  // Il ne vit sur AUCUNE ligne : c'est l'en-tête du devis qui le porte. Rendre
  // les seules lignes laissait donc l'écran avec l'ancien pourcentage sous les
  // yeux alors que la base l'avait bien retiré — et le premier passage suivant
  // dans la case le RÉÉCRIVAIT en base. « Retire-moi les cinq pour cent » était
  // annoncé, accepté, enregistré… puis défait. Signalé par le patron le
  // 17 août 2026.
  const devis = await getDevisPourChantier(ctx, chantierId);
  declarerLEcriture();
  return {
    lignes: lignes.map((l) => ({
      id: l.id,
      libelle: l.libelle,
      quantite: l.quantite,
      prixUnitaire: l.prixUnitaire,
      montant: l.montant,
      // L'écran se recale sur ce que rend cette action : sans la mention, le
      // fournisseur choisi disparaîtrait de sous sa ligne. L'action est gardée
      // par `exigerGestionDevis` : qui la joue rédige le devis.
      achatRetenu: l.achatRetenu,
      // **« À CHIFFRER » REPARTAIT AVEC LES LIGNES, ET IL NE PARTAIT PAS.**
      // Trouvé le 11 septembre 2026 en branchant le champ du prix sur ce
      // drapeau : l'écran se recale ENTIÈREMENT sur ce que rend cette action,
      // et comme elle ne rendait pas le drapeau, toutes les lignes le
      // perdaient après la moindre dictée. « À chiffrer » devenait alors
      // « 0,00 € » sous ses yeux — une ligne non chiffrée présentée comme
      // GRATUITE, sur le document qui part chez son client. Le garde-fou de
      // l'envoi tenait encore, lui : il relit la base, pas l'écran.
      aChiffrer: l.aChiffrer,
      // Et sa mise en forme : sans elle, l'écran recalé montrerait la ligne
      // nue, et le premier passage dans la case l'effacerait en base.
      miseEnForme: l.miseEnForme,
    })),
    reductionPourcent: devis?.reductionPourcent ?? null,
  };
}

// Le taux de TVA et les conditions vivent sur le devis lui-même : ce ne sont
// pas des caractéristiques de l'entreprise ni du chantier, mais de CE document.
// ─── Les acomptes du devis (migration 0088) ────────────────────────────────
//
// Trois gestes, un seul écrivain : le dépôt réécrit l'échéancier entier par la
// règle commune (`tauxCumulesBornes`), et rend ce qu'il a écrit — c'est ce que
// l'écran affiche, jamais ce qu'il a supposé.

export async function ajouterAcompteAction(devisId: string, taux?: string, mot?: string) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "ajouter un acompte au devis");
  // **Un client inscrit à l'avance immédiate n'a pas d'acompte** (lot 3), par
  // la règle que l'écran suit pour cacher le geste (`sansAcompteAuDevis`) : un
  // acompte encaissé puis déclaré à l'Urssaf oblige à une garantie financière.
  if (await devisSansAcompte(ctx, devisId)) {
    return { ok: false as const, raison: "Pas d'acompte : il est inscrit à l'avance immédiate." };
  }
  const pose = await poserAcompteSuivant(ctx, devisId, taux, mot);
  declarerLEcriture();
  return pose;
}

export async function changerTauxAcompteAction(devisId: string, rang: number, taux: string) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "changer un acompte du devis");
  const change = await changerTauxAcompte(ctx, devisId, rang, taux);
  declarerLEcriture();
  return change;
}

export async function retirerAcompteAction(devisId: string, rang: number) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "retirer un acompte du devis");
  const retire = await retirerAcompte(ctx, devisId, rang);
  declarerLEcriture();
  return retire;
}

/**
 * La fenêtre « Ta note : ton client la lira ici » vient d'être montrée : elle
 * ne reviendra plus pour ce compte (sa décision du 4 novembre 2026, 0163).
 * La personne vient de la session, jamais de l'écran.
 */
export async function aideNoteDevisVueAction(): Promise<void> {
  const ctx = await getCurrentCtx();
  await marquerAideNoteDevisVue(ctx.utilisateurId);
  declarerLEcriture();
}

export async function majEnTeteDevisAction(
  devisId: string,
  data: { tauxTva?: string; conditionsPaiement?: string; reductionPourcent?: string | null; titre?: string | null }
) {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "modifier l'en-tête du devis");
  const devisModifie = await mettreAJourEnTeteDevis(ctx, devisId, data);
  declarerLEcriture();
  return devisModifie;
}

/**
 * Le devis repris par « Dernier devis » : « Mettre à jour » / « Garder les
 * anciens », et « Augmenter les prix » (ses décisions du 26 septembre 2026).
 *
 * **Un refus se rend en valeur**, jamais en exception : le message d'une
 * exception levée ici ne lui parviendrait pas (`AGENTS.md`).
 */
export async function repriseDuDevisAction(
  chantierId: string,
  choix: { reponse?: ReponseGrille; hausse?: string }
): Promise<
  | {
      ok: true;
      reponse: ReponseGrille;
      hausse: number;
      lignes: { id: string; prixUnitaire: string; montant: string; partMainDoeuvre: string | null }[];
    }
  | { ok: false; raison: string }
> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "reprendre les prix du devis");

  // Un devis parti ne se réécrit pas : c'est ce que son client a reçu.
  const devisCourant = await getDevisPourChantier(ctx, chantierId);
  if (devisCourant?.statut === "envoye") {
    return { ok: false, raison: "Ce devis est parti : ses prix ne bougent plus." };
  }

  let hausse: number | undefined;
  if (choix.hausse !== undefined) {
    const lu = lireTauxDeHausse(choix.hausse);
    if (lu === null) return { ok: false, raison: "Entre 0,1 et 100 %." };
    hausse = lu;
  }
  if (choix.reponse !== undefined && choix.reponse !== null && choix.reponse !== "oui" && choix.reponse !== "non") {
    return { ok: false, raison: "Réponse inconnue." };
  }

  const r = await appliquerLaReprise(ctx, chantierId, { reponse: choix.reponse, hausse });
  declarerLEcriture();
  return { ok: true, ...r };
}

/**
 * Sous-traitance, sans TVA, sur le devis — son choix B du 4 octobre 2026.
 * Le refus revient en VALEUR, avec ses mots (`AGENTS.md`).
 */
export async function majAutoliquidationDevisAction(
  chantierId: string,
  active: boolean
): Promise<{ ok: true; autoliquidation: boolean } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "facturer en sous-traitance");
  try {
    const r = await majAutoliquidationDevis(ctx, chantierId, active);
    if (r.ok) declarerLEcriture();
    return r;
  } catch (err) {
    logger.error("Sous-traitance du devis non enregistrée", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "Le changement n'a pas pu être enregistré. Réessayez." };
  }
}

/**
 * La case « Services à la personne » du devis (migration 0178). Le refus
 * revient en valeur : l'écran remet la case où elle était et dit pourquoi.
 */
export async function majServicesALaPersonneDevisAction(
  chantierId: string,
  coche: boolean
): Promise<{ ok: true; servicesALaPersonne: boolean } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "cocher les services à la personne");
  try {
    const r = await majServicesALaPersonneDevis(ctx, chantierId, coche === true);
    if (r.ok) declarerLEcriture();
    return r;
  } catch (err) {
    logger.error("Case services à la personne du devis non enregistrée", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Le changement n'a pas pu être enregistré. Réessayez." };
  }
}
