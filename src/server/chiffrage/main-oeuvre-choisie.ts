import type { Ctx } from "../repositories/context";
import { lireMarges, prixAchatCandidats } from "../repositories/fournisseurs-partenaires";
import { listerTarifs } from "../repositories/tarifs";
import { ajouterLignePrix, poserLaLigneDeSonEquipe, type TravailSansSaPart } from "../repositories/lignes-prix";
import { nombreDicte } from "@/lib/prestation-structuree";
import { joursDictes } from "@/lib/disponibilites";
import { tarifJourHomme } from "@/lib/tarif-main-oeuvre";
import { lireMarge } from "@/lib/prix-achat";
import {
  avecLaMarge,
  ligneDeSonEquipe,
  mainOeuvreDUnPartenaire,
  montantDeLaMainOeuvre,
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
 * Ce que « Valider » de la feuille écrit sur le devis — sa planche du
 * 18 novembre 2026, *« changer ma ligne »*.
 *
 * **Son équipe a UNE main d'œuvre par TVA**, sur sa ligne ou dans le prix des
 * travaux (`ARCHITECTURE.md` §596). Quand l'écran a trouvé sa ligne
 * (`saLigne`), la feuille la CHANGE : 3 hommes × 2 jours font 6 jour/homme et
 * 2 400 €, pas une seconde ligne à côté des 1 600 €. Sans elle, la ligne
 * s'ajoute. Et la part que son équipe avait dans les travaux de cette TVA
 * (`sesTravaux`) en sort dans le même geste, ou elle compterait deux fois.
 * **Un partenaire garde toujours sa propre ligne**, à son nom : sa réponse du
 * même jour, *« il faudrait qu'elle se mette sur une autre ligne »*.
 *
 * Ce que l'écran désigne se revérifie en base (`poserLaLigneDeSonEquipe`) :
 * l'écran a pu vieillir. Le refus se dit en mots.
 */
export async function poserLaMainDoeuvreDeLaFeuille(
  ctx: Ctx,
  chantierId: string,
  tauxTva: string | null,
  choix: ChoixDeMainOeuvre,
  saLigne: string | null,
  sesTravaux: readonly string[] = []
): Promise<
  | { ok: true; ligne: Awaited<ReturnType<typeof ajouterLignePrix>>; changee: boolean; sorties: TravailSansSaPart[] }
  | { ok: false; raison: string }
> {
  const ligne = await ligneDuChoix(ctx, choix);
  if ("raison" in ligne) return { ok: false, raison: ligne.raison };
  const montant = montantDeLaMainOeuvre(ligne);
  // Sans prix, la ligne retient le devis tant qu'il n'a pas posé le sien —
  // le même drapeau que « + Main d'œuvre » d'avant (`ligneAttendSonPrix`).
  const aChiffrer = ligne.prixUnitaire === null;

  if (choix.qui === "equipe") {
    return poserLaLigneDeSonEquipe(
      ctx,
      chantierId,
      {
        libelle: ligne.libelle,
        montant: montant ?? "0.00",
        quantite: ligne.quantite,
        prixUnitaire: ligne.prixUnitaire ?? "0.00",
        unite: ligne.unite,
        aChiffrer,
        tauxTva,
        hommes: ligne.hommes ?? null,
      },
      saLigne,
      sesTravaux
    );
  }

  const creee = await ajouterLignePrix(ctx, chantierId, ligne.libelle, montant ?? "0.00", {
    quantite: ligne.quantite,
    prixUnitaire: ligne.prixUnitaire ?? "0.00",
    unite: ligne.unite,
    aChiffrer,
    tauxTva,
    mainDoeuvre: true,
  });
  return { ok: true, ligne: creee, changee: false, sorties: [] };
}
