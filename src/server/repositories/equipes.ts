// Les équipes d'une entreprise, et leurs noms.
//
// **Tout passe par `withEntreprise`** (`CLAUDE.md` §3) : une requête hors de ce
// cadre ne renvoie rien, *silencieusement*. Aucune fonction d'ici n'appelle
// `db` en direct.
//
// **Ce dépôt ne décide JAMAIS d'un libellé.** Il rend ce que la base porte —
// `nom` compris, `null` inclus. Le repli « Équipe A » est un affichage, et il
// vit dans la seule fonction qui en décide (`src/lib/equipes.ts`).

import { and, asc, eq, gte, isNull } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { absencesEquipe, entreprises, equipes, equipesDuChantier } from "../db/schema";
import type { Ctx } from "./context";
import { MAX_EQUIPES } from "@/lib/equipes";
import { couleurDejaPrise, couleursDesApprentis } from "@/lib/jours-d-ecole";
import { couleurNettoyee } from "@/lib/allure-documents";
import type { JourIso } from "@/lib/disponibilites";

export type EquipeEnregistree = {
  id: string;
  rang: number;
  nom: string | null;
  /** La clef de sa photo dans le stockage, ou `null` : l'état normal. */
  photo: string | null;
  /** En apprentissage (migration 0224). */
  enApprentissage: boolean;
  /** La couleur de ses jours d'école, ou `null` : pas choisie. */
  couleurEcole: string | null;
};

/** Ce qu'on lit d'une ligne, écrit une fois pour toutes les lectures d'ici. */
const COLONNES = {
  id: equipes.id,
  rang: equipes.rang,
  nom: equipes.nom,
  photo: equipes.photoStorageKey,
  enApprentissage: equipes.enApprentissage,
  couleurEcole: equipes.couleurEcole,
};

/**
 * Toutes les équipes nommées de l'entreprise, par rang croissant.
 *
 * **Rend AUSSI les rangs au-delà du compteur**, et c'est délibéré : ces lignes
 * sont conservées pour qu'un aller-retour sur le compteur ne perde pas un nom
 * saisi à la main. C'est `equipesAffichees` qui décide de ce qui se montre.
 */
export async function listerEquipes(ctx: Ctx): Promise<EquipeEnregistree[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select(COLONNES)
      .from(equipes)
      .where(eq(equipes.entrepriseId, ctx.entrepriseId))
      .orderBy(asc(equipes.rang));
    return lignes;
  });
}

/**
 * Écrit — ou efface — le nom d'une équipe, désignée par son RANG.
 *
 * Par le rang et non par un identifiant : l'écran affiche des lignes qui
 * n'existent pas encore en base (le patron peut nommer la troisième sans avoir
 * touché la deuxième). Exiger un identifiant obligerait à créer vingt lignes
 * vides d'avance — c'est-à-dire à écrire en base ce que personne n'a saisi.
 *
 * **Un champ vidé remet `null`, il n'écrit pas une chaîne vide.** Sans cela, la
 * base porterait deux façons de dire « pas de nom » et `libelleEquipe` devrait
 * connaître les deux. Effacer un nom, c'est revenir au repli — un état normal,
 * pas une donnée manquante.
 */
export async function nommerEquipe(ctx: Ctx, rang: number, nom: string | null): Promise<EquipeEnregistree> {
  const rangBorne = Math.min(MAX_EQUIPES, Math.max(1, Math.trunc(rang)));
  const propre = nom?.trim() ? nom.trim() : null;

  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [existante] = await tx
      .select({ id: equipes.id })
      .from(equipes)
      .where(and(eq(equipes.entrepriseId, ctx.entrepriseId), eq(equipes.rang, rangBorne)))
      .limit(1);

    if (existante) {
      const [maj] = await tx
        .update(equipes)
        .set({ nom: propre, updatedAt: new Date() })
        .where(and(eq(equipes.entrepriseId, ctx.entrepriseId), eq(equipes.rang, rangBorne)))
        .returning(COLONNES);
      return maj;
    }

    const [creee] = await tx
      .insert(equipes)
      .values({ entrepriseId: ctx.entrepriseId, rang: rangBorne, nom: propre })
      .returning(COLONNES);
    return creee;
  });
}

/**
 * L'équipe d'un rang donné, ou `null` si elle n'a jamais été nommée.
 *
 * Sert à la revalidation serveur : poser un chantier sur « l'équipe B » exige
 * de savoir laquelle c'est, et une ligne absente est un cas ordinaire — pas
 * une erreur.
 */
export async function equipeParRang(ctx: Ctx, rang: number): Promise<EquipeEnregistree | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select(COLONNES)
      .from(equipes)
      .where(and(eq(equipes.entrepriseId, ctx.entrepriseId), eq(equipes.rang, Math.trunc(rang))))
      .limit(1);
    return ligne ?? null;
  });
}

/**
 * L'identifiant de l'équipe d'un rang, en la créant si elle n'existe pas.
 *
 * Appelée au moment de POSER un chantier, jamais à l'affichage : c'est le seul
 * instant où l'on a besoin d'une clé étrangère, et donc le seul où créer la
 * ligne se justifie. La créer plus tôt reviendrait à écrire en base une équipe
 * que personne n'a nommée ni employée.
 *
 * Le `nom` reste `null` : on enregistre qu'une équipe de rang N existe, pas
 * qu'elle s'appelle « Équipe B ».
 */
export async function assurerEquipeDeRang(ctx: Ctx, rang: number): Promise<string> {
  const existante = await equipeParRang(ctx, rang);
  if (existante) return existante.id;
  const creee = await nommerEquipe(ctx, rang, null);
  return creee.id;
}

/**
 * Pose, ou retire, la photo d'un salarié désigné par son RANG.
 *
 * Par le rang, comme le nom : on photographie le troisième sans avoir nommé le
 * deuxième, et la ligne se crée à ce moment-là seulement.
 *
 * **Rend la clef d'AVANT**, pour que l'appelant supprime l'ancien fichier une
 * fois la nouvelle clef écrite. Effacer d'abord laisserait, si l'écriture
 * tombe, une ligne qui pointe vers une image disparue (le même ordre que le
 * logo, `reglages/documents/actions.ts`).
 */
export async function poserPhotoSalarie(
  ctx: Ctx,
  rang: number,
  cle: string | null
): Promise<{ avant: string | null }> {
  const rangBorne = Math.min(MAX_EQUIPES, Math.max(1, Math.trunc(rang)));

  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [existante] = await tx
      .select({ photo: equipes.photoStorageKey })
      .from(equipes)
      .where(and(eq(equipes.entrepriseId, ctx.entrepriseId), eq(equipes.rang, rangBorne)))
      .limit(1);

    if (existante) {
      await tx
        .update(equipes)
        .set({ photoStorageKey: cle, updatedAt: new Date() })
        .where(and(eq(equipes.entrepriseId, ctx.entrepriseId), eq(equipes.rang, rangBorne)));
      return { avant: existante.photo };
    }

    // Retirer la photo d'un salarié qui n'a pas de ligne : il n'y a rien à
    // faire, et créer une ligne vide écrirait en base ce que personne n'a saisi.
    if (cle === null) return { avant: null };
    await tx.insert(equipes).values({ entrepriseId: ctx.entrepriseId, rang: rangBorne, photoStorageKey: cle });
    return { avant: null };
  });
}

/**
 * « Vous, sur les chantiers » : allumer ou éteindre (migration 0216).
 *
 * **Éteindre retire ses coches, dans la même transaction.** C'est ce que la
 * planche choisie le 7 décembre 2026 fait au même geste : hors des chantiers,
 * « Vous » quitte la liste et n'est plus coché nulle part. Les garder
 * obligerait chaque lecture du planning, de l'occupation et des heures à
 * relire le réglage pour les écarter : quatre lectures qui finiraient par
 * diverger (`CLAUDE.md` §3), et un jour fermé par une coche qu'il ne voit plus.
 *
 * Rend ce que la base porte après coup, jamais ce qu'on a demandé.
 */
export async function poserPatronSurLesChantiers(ctx: Ctx, oui: boolean): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [pose] = await tx
      .update(entreprises)
      .set({ patronSurLesChantiers: oui, updatedAt: new Date() })
      .where(eq(entreprises.id, ctx.entrepriseId))
      .returning({ patronSurLesChantiers: entreprises.patronSurLesChantiers });
    if (!oui) {
      await tx
        .delete(equipesDuChantier)
        .where(and(eq(equipesDuChantier.entrepriseId, ctx.entrepriseId), isNull(equipesDuChantier.equipeId)));
    }
    return pose?.patronSurLesChantiers ?? false;
  });
}

/**
 * Le nom qu'il se donne sur la ligne « Vous » (migration 0217) : son prénom,
 * un surnom, ce qu'il veut lire sur ses demi-journées à la place de « Vous ».
 *
 * **Même règle que le nom d'un salarié** (`nommerEquipe`) : rogné, et un champ
 * vidé rend `null`, donc « Vous » revient. Le prénom du compte n'est pas
 * touché : il signe ses attestations.
 *
 * Rend ce que la base porte après coup, jamais ce qu'on a demandé.
 */
export async function nommerLePatron(ctx: Ctx, nom: string | null): Promise<string | null> {
  const propre = nom?.trim() ? nom.trim() : null;
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [pose] = await tx
      .update(entreprises)
      .set({ nomDuPatronAuPlanning: propre, updatedAt: new Date() })
      .where(eq(entreprises.id, ctx.entrepriseId))
      .returning({ nom: entreprises.nomDuPatronAuPlanning });
    return pose?.nom ?? null;
  });
}

/**
 * Allumer ou éteindre « En apprentissage » sur la ligne d'un salarié
 * (migration 0224, sa planche du 9 décembre 2026).
 *
 * **Allumé, il reçoit sa couleur tout de suite** : la première de la palette
 * qu'aucun autre apprenti ne porte. La laisser vide et la calculer à
 * l'affichage ferait changer de couleur un apprenti le jour où un autre,
 * de rang plus petit, s'allume.
 *
 * **Éteint, ses jours d'école à venir s'en vont, dans la même transaction.**
 * Ce sont des absences : les garder le laisserait absent ces jours-là sans
 * que rien ne le dise plus, puisque seul un apprenti les montre. Retirés en
 * douceur (`deleted_at`), jamais effacés. Les jours passés restent : ils
 * comptent dans ses jours travaillés.
 */
export async function poserEnApprentissage(
  ctx: Ctx,
  rang: number,
  oui: boolean,
  aujourdHui: JourIso
): Promise<{ enApprentissage: boolean; couleurEcole: string | null }> {
  const rangBorne = Math.min(MAX_EQUIPES, Math.max(1, Math.trunc(rang)));

  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const toutes = await tx
      .select({ id: equipes.id, rang: equipes.rang, enApprentissage: equipes.enApprentissage, couleurEcole: equipes.couleurEcole })
      .from(equipes)
      .where(eq(equipes.entrepriseId, ctx.entrepriseId));
    let ligne = toutes.find((e) => e.rang === rangBorne);

    // Éteindre une ligne qui n'existe pas : il n'y a rien à faire, et la créer
    // écrirait en base ce que personne n'a saisi.
    if (!ligne && !oui) return { enApprentissage: false, couleurEcole: null };
    if (!ligne) {
      [ligne] = await tx
        .insert(equipes)
        .values({ entrepriseId: ctx.entrepriseId, rang: rangBorne })
        .returning({ id: equipes.id, rang: equipes.rang, enApprentissage: equipes.enApprentissage, couleurEcole: equipes.couleurEcole });
    }

    let couleurEcole = ligne.couleurEcole;
    if (oui && !couleurEcole) {
      const autres = toutes.filter((e) => e.enApprentissage && e.rang !== rangBorne).map((e) => ({ rang: e.rang, couleur: e.couleurEcole }));
      couleurEcole = couleursDesApprentis([...autres, { rang: rangBorne, couleur: null }]).get(rangBorne) ?? null;
    }

    const [maj] = await tx
      .update(equipes)
      .set({ enApprentissage: oui, couleurEcole, updatedAt: new Date() })
      .where(and(eq(equipes.entrepriseId, ctx.entrepriseId), eq(equipes.id, ligne.id)))
      .returning({ enApprentissage: equipes.enApprentissage, couleurEcole: equipes.couleurEcole });

    if (!oui) {
      await tx
        .update(absencesEquipe)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(absencesEquipe.entrepriseId, ctx.entrepriseId),
            eq(absencesEquipe.equipeId, ligne.id),
            eq(absencesEquipe.nature, "ecole"),
            isNull(absencesEquipe.deletedAt),
            gte(absencesEquipe.dernierJour, aujourdHui)
          )
        );
    }
    return maj;
  });
}

/**
 * La couleur des jours d'école d'un apprenti (« Couleurs », au planning).
 *
 * **Une couleur déjà portée par un autre apprenti se refuse** : deux bandes
 * de la même couleur ne se distingueraient plus. Le refus se RENVOIE : le
 * message d'une exception n'atteindrait jamais l'écran (`AGENTS.md`).
 */
export async function poserCouleurEcole(
  ctx: Ctx,
  rang: number,
  couleur: string
): Promise<{ ok: true; couleur: string } | { ok: false; raison: string }> {
  const propre = couleurNettoyee(couleur);
  if (!propre) return { ok: false, raison: "Cette couleur ne se lit pas." };
  const rangBorne = Math.trunc(rang);

  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const toutes = await tx
      .select({ id: equipes.id, rang: equipes.rang, nom: equipes.nom, enApprentissage: equipes.enApprentissage, couleurEcole: equipes.couleurEcole })
      .from(equipes)
      .where(eq(equipes.entrepriseId, ctx.entrepriseId));
    const ligne = toutes.find((e) => e.rang === rangBorne && e.enApprentissage);
    if (!ligne) return { ok: false as const, raison: "Ce salarié n'est pas en apprentissage." };
    const apprentis = toutes.filter((e) => e.enApprentissage).map((e) => ({ rang: e.rang, couleur: e.couleurEcole }));
    const autre = couleurDejaPrise(apprentis, rangBorne, propre);
    if (autre !== null) {
      const nom = toutes.find((e) => e.rang === autre)?.nom?.trim() || `Salarié ${autre}`;
      return { ok: false as const, raison: `C'est déjà la couleur de ${nom}.` };
    }
    await tx
      .update(equipes)
      .set({ couleurEcole: propre, updatedAt: new Date() })
      .where(and(eq(equipes.entrepriseId, ctx.entrepriseId), eq(equipes.id, ligne.id)));
    return { ok: true as const, couleur: propre };
  });
}
