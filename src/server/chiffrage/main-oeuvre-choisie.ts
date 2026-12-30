import type { Ctx } from "../repositories/context";
import { lireMarges, prixAchatCandidats } from "../repositories/fournisseurs-partenaires";
import { listerTarifs } from "../repositories/tarifs";
import { ajouterALaLigneDeMainDoeuvre } from "../repositories/lignes-prix";
import { nombreDicte } from "@/lib/prestation-structuree";
import { joursDictes } from "@/lib/disponibilites";
import { tarifJourHomme } from "@/lib/tarif-main-oeuvre";
import { lireMarge } from "@/lib/prix-achat";
import {
  avecLaMarge,
  ligneDeSonEquipe,
  mainOeuvreDUnPartenaire,
  prixDesPartenaires,
  quantiteAdmise,
  type ChoixDeMainOeuvre,
  type DonneesMainOeuvre,
  type LigneDeMainOeuvre,
  type PartenaireChoisi,
  type PrixDePartenaire,
} from "@/lib/feuille-main-oeuvre";

/**
 * ─── LA FEUILLE « MAIN D'ŒUVRE », CÔTÉ SERVEUR — le devis ET la facture ──────
 *
 * Née sur le devis le 1er novembre 2026, montée sur la facture le 4 novembre
 * (*« le bouton ma TVA, main d'œuvre, est le même qu'à l'ancienne »*). Ce qui
 * ouvre la feuille et ce qui relit son choix vivaient dans l'écran et dans
 * les actions du devis : deux pièces les emploient désormais, et une seconde
 * rédaction aurait chiffré autrement au premier ajustement (`CLAUDE.md` §3).
 */

/** Ce que la feuille montre en s'ouvrant : repris de sa dictée, de ses tarifs, de ses partenaires. */
export async function donneesDeLaMainOeuvre(
  ctx: Ctx,
  chantier: { tailleEquipe: string | null; dureePrevue: string | null }
): Promise<DonneesMainOeuvre> {
  const [tarifs, candidats, marges] = await Promise.all([listerTarifs(ctx), prixAchatCandidats(ctx), lireMarges(ctx)]);
  return {
    // Repris de sa dictée quand elle les a dits (`chantiers.taille_equipe`,
    // `duree_prevue`), comme « Avant de chiffrer » les lit.
    hommes: nombreDicte(chantier.tailleEquipe),
    jours: joursDictes(chantier.dureePrevue),
    tarifJour: tarifJourHomme(tarifs)?.prix ?? null,
    partenaires: prixDesPartenaires(candidats, marges),
  };
}

/** La ligne qu'un choix produit, recalculée sur ses prix ; un refus en mots sinon. */
export async function ligneDuChoix(ctx: Ctx, choix: ChoixDeMainOeuvre): Promise<LigneDeMainOeuvre | { raison: string }> {
  if (choix.qui === "equipe") {
    const hommes = Number(choix.hommes);
    const jours = Number(choix.jours);
    if (!(hommes > 0 && hommes <= 99 && jours > 0 && jours <= 365)) {
      return { raison: "Le nombre d'hommes ou la durée ne se lit pas. Rechargez l'écran." };
    }
    // Le tarif est celui que la feuille portait au moment de l'appui : le sien
    // repris, corrigé, ou effacé exprès (la ligne arrive alors à chiffrer).
    // Le reprendre ici d'office contredirait ce qu'elle lui a montré.
    return ligneDeSonEquipe(hommes, jours, choix.tarif);
  }
  const quantite = quantiteAdmise(Number(choix.quantite));
  if (quantite === null) return { raison: "Écrivez une quantité au-dessus de zéro." };
  const relu = await relirePartenaire(ctx, choix);
  if ("refus" in relu) {
    if (relu.refus === "marge") return { raison: relu.raison };
    return {
      raison:
        relu.refus === "hommes"
          ? "Le nombre d'hommes ne se lit pas. Rechargez l'écran."
          : "Ce prix de partenaire n'existe plus. Rechargez l'écran.",
    };
  }
  return mainOeuvreDUnPartenaire(relu.prix, quantite, relu.hommes).ligne;
}

/**
 * Un partenaire choisi, relu sous son entreprise : son prix en base, ses gars,
 * et la marge qu'il a tapée, relue par la règle de Réglages (`lireMarge`).
 *
 * **La feuille du devis et la carte de la dictée passent toutes deux par
 * ici** (`ligneDuChoix`, `partenaireDuChoix`). Avant le 16 décembre 2026, la
 * dictée avait sa propre relecture, sans gars ni marge : 2 hommes et 20 %
 * choisis sur la carte n'auraient rien chiffré de plus (`CLAUDE.md` §3).
 *
 * La quantité n'y est pas : la feuille la relit telle qu'il l'a tapée, la
 * dictée sur les jours dictés (`quantiteDuPartenaire`). Chacune dit le refus
 * avec ses mots, parce qu'elles n'offrent pas le même remède : recharger la
 * feuille, ou chiffrer la ligne sur le devis.
 */
export async function relirePartenaire(
  ctx: Ctx,
  choisi: PartenaireChoisi
): Promise<
  | { prix: PrixDePartenaire; hommes: number }
  | { refus: "introuvable" }
  | { refus: "hommes" }
  | { refus: "marge"; raison: string }
> {
  // Ses gars se relisent comme ceux de son équipe ; absents (une page d'avant), un seul.
  const hommes = choisi.hommes === undefined ? 1 : Number(choisi.hommes);
  if (!(Number.isInteger(hommes) && hommes > 0 && hommes <= 99)) return { refus: "hommes" };
  const [candidats, marges] = await Promise.all([prixAchatCandidats(ctx), lireMarges(ctx)]);
  const enBase = prixDesPartenaires(candidats, marges).find((p) => p.id === choisi.prixId);
  if (!enBase) return { refus: "introuvable" };
  // Son prix vient toujours de la base ; la marge, de l'écran quand il l'y a
  // tapée. Absente (une page d'avant), celle de la base vaut.
  if (choisi.margeTapee === undefined) return { prix: enBase, hommes };
  const lue = lireMarge(String(choisi.margeTapee));
  if (!lue.ok) return { refus: "marge", raison: lue.raison };
  return { prix: avecLaMarge(enBase, lue.marge), hommes };
}

/**
 * Les lignes que les morceaux de la feuille produisent — son équipe, ses
 * partenaires —, chacune recalculée sur ses prix (`ligneDuChoix`) ; le
 * premier refus sinon.
 */
export async function lignesDesChoix(
  ctx: Ctx,
  choix: readonly ChoixDeMainOeuvre[]
): Promise<LigneDeMainOeuvre[] | { raison: string }> {
  if (choix.length === 0 || choix.length > 20) return { raison: "Aucune main d’œuvre à ajouter. Rechargez l'écran." };
  const lignes: LigneDeMainOeuvre[] = [];
  for (const c of choix) {
    const ligne = await ligneDuChoix(ctx, c);
    if ("raison" in ligne) return ligne;
    lignes.push(ligne);
  }
  return lignes;
}

/**
 * Ce que « Ajouter la main d'œuvre » écrit sur le devis : **son équipe et ses
 * partenaires additionnés sur UNE ligne, avec celle que le devis porte déjà
 * dans cette TVA** (sa demande du 25 décembre 2026,
 * `ajouterALaLigneDeMainDoeuvre`). Avant, la feuille changeait la ligne de
 * son équipe, et un partenaire posait la sienne à côté.
 */
export async function poserLaMainDoeuvreDeLaFeuille(
  ctx: Ctx,
  chantierId: string,
  tauxTva: string | null,
  choix: readonly ChoixDeMainOeuvre[],
  saLigne: string | null,
  /** La ligne vide de cette TVA, remplie plutôt qu'une de plus (`ajouterALaLigneDeMainDoeuvre`). */
  aRemplir: string | null = null
): ReturnType<typeof ajouterALaLigneDeMainDoeuvre> {
  const lignes = await lignesDesChoix(ctx, choix);
  if ("raison" in lignes) return { ok: false, raison: lignes.raison };
  return ajouterALaLigneDeMainDoeuvre(ctx, chantierId, lignes, tauxTva, saLigne, aRemplir);
}
