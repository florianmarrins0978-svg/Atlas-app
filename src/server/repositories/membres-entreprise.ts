import { and, asc, eq, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { hash } from "bcryptjs";
import { db } from "../db/client";
import { withEntreprise } from "../db/with-entreprise";
import { equipes, membresEntreprise, users } from "../db/schema";
import type { Ctx } from "./context";
import type { PorteePlanning, Role } from "@/lib/acces-roles";
import { nomAffiche } from "@/lib/identite-personne";
import { photoDUnCompte } from "@/lib/organigramme";
import {
  adresseNormalisee,
  refusDeLAcces,
  refusDeLaPortee,
  refusDuChangementDeRole,
  refusDuRetrait,
  type RefusAcces,
} from "@/lib/donner-un-acces";
import { placePourUnAcces, roleFabrique } from "@/lib/abonnements";
import { abonnementDeLEntreprise, compterLEquipe } from "./abonnements";

/**
 * RESTE-T-IL UNE PLACE POUR UN ACCÈS DE PLUS, DE CE RÔLE ?
 *
 * **Artisan, c'est lui seul** (sa règle du 18 novembre 2026) : tout accès de
 * plus est refusé, salarié compris. **Ailleurs, seul compte qui fabrique** — sa
 * correction du 9 septembre 2026 : un paysagiste avec huit gars sur le terrain
 * n'utilise pas huit fois Atlas, il coche huit cases dans un planning.
 *
 * **Et rien n'est refusé quand il n'y a PAS d'abonnement.** Un plafond est la
 * conséquence d'une formule choisie, jamais un état par défaut : l'appliquer
 * sans abonnement fermerait aujourd'hui l'équipe des artisans qui se servent
 * d'Atlas avant que la moindre offre existe. La règle vit dans
 * `placePourUnAcces`, pas ici.
 *
 * **Aucun verrou, et c'est assumé.** Deux ajouts simultanés pourraient franchir
 * le plafond d'une unité. Cela suppose deux patrons ajoutant un commercial dans
 * la même seconde — un cas qui ne se produit pas sur le téléphone d'un artisan,
 * et dont le pire effet est un commercial de trop, qui se retire d'un geste.
 * C'est le même raisonnement que le compteur de patrons, juste en dessous.
 */
async function refusDePlace(ctx: Ctx, role: Role): Promise<"artisan-seul" | "plafond-atteint" | null> {
  const abonnement = await abonnementDeLEntreprise(ctx);
  if (!abonnement) return null;
  const place = placePourUnAcces(abonnement.formule, await compterLEquipe(ctx), role);
  if (place.ok) return null;
  return place.refus.genre === "seul" ? "artisan-seul" : "plafond-atteint";
}

/** Une personne qui a un accès à cette entreprise, telle que l'écran la lit. */
export type Acces = {
  /** L'id de l'ADHÉSION, pas du compte : c'est elle qu'on change et qu'on retire. */
  id: string;
  utilisateurId: string;
  nom: string | null;
  email: string;
  role: Role;
  porteePlanning: PorteePlanning;
  equipeId: string | null;
  /** Le rang de la file du planning rattachée, pour l'afficher sans second appel. */
  equipeRang: number | null;
  /** Le rang du nom de salarié que ce compte EST, ou `null` (migration 0111). */
  salarieRang: number | null;
  /** Sa photo, lue là où elle vit : sur son nom s'il est relié, sinon sur l'adhésion. */
  photo: string | null;
  createdAt: Date;
};

/** La ligne du nom relié, distincte de la file rattachée : deux jointures sur `equipes`. */
const salarieRelie = alias(equipes, "salarie_relie");

export type ResultatAcces = { ok: true } | { ok: false; refus: RefusAcces };

/**
 * QUI A ACCÈS À CETTE ENTREPRISE.
 *
 * **La jointure sur `users` ne fuit pas**, et il faut le dire parce que `users`
 * ne porte aucune politique d'isolation : cette table précède l'entreprise (on
 * ne sait pas encore de quelle société il s'agit au moment où l'on cherche un
 * compte). Ce qui borne la lecture ici, c'est `membres_entreprise`, qui est
 * scopée par RLS : aucune ligne d'une autre société n'entre dans la jointure,
 * donc aucun compte d'une autre société n'en sort.
 */
export async function listerAcces(ctx: Ctx): Promise<Acces[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select({
        id: membresEntreprise.id,
        utilisateurId: membresEntreprise.utilisateurId,
        prenom: users.prenom,
        nom: users.nom,
        email: users.email,
        role: membresEntreprise.role,
        porteePlanning: membresEntreprise.porteePlanning,
        equipeId: membresEntreprise.equipeId,
        equipeRang: equipes.rang,
        salarieRang: salarieRelie.rang,
        photoDuNom: salarieRelie.photoStorageKey,
        photoDuCompte: membresEntreprise.photoStorageKey,
        createdAt: membresEntreprise.createdAt,
      })
      .from(membresEntreprise)
      .innerJoin(users, eq(users.id, membresEntreprise.utilisateurId))
      .leftJoin(equipes, eq(equipes.id, membresEntreprise.equipeId))
      .leftJoin(
        salarieRelie,
        and(eq(salarieRelie.id, membresEntreprise.salarieId), eq(salarieRelie.entrepriseId, ctx.entrepriseId))
      )
      .where(eq(membresEntreprise.entrepriseId, ctx.entrepriseId))
      // Le patron d'abord — c'est lui qu'on cherche en ouvrant l'écran —, puis
      // par ancienneté : l'ordre d'arrivée est celui qu'on a en tête.
      .orderBy(membresEntreprise.createdAt);

    // **Le nom se compose ICI, par la fonction du dépôt.** Depuis la
    // migration 0077, `users.nom` est le nom de FAMILLE : l'afficher seul
    // amputerait chaque compte neuf de son prénom. `nomAffiche` sait aussi
    // retomber sur les comptes d'avant, dont `nom` porte encore le tout.
    const composees = lignes.map(({ prenom, photoDuNom, photoDuCompte, ...reste }) => ({
      ...reste,
      nom: nomAffiche({ prenom, nom: reste.nom }) || reste.nom,
      photo: photoDUnCompte({ relie: reste.salarieRang !== null, photoDuNom, photoDuCompte }),
    }));

    return composees.sort((a, b) =>
      a.role === b.role ? 0 : a.role === "proprietaire" ? -1 : b.role === "proprietaire" ? 1 : 0
    );
  });
}

/**
 * DONNER UN ACCÈS — c'est-à-dire créer un COMPTE, puis l'attacher.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Deux écritures, deux tables, UNE transaction.** `users` ne porte aucune
 * politique d'isolation et `atlas_app` y a le droit d'insérer (migration
 * 0064) : le compte se crée donc DANS `withEntreprise`, avec son attachement.
 * L'un refusé, l'autre l'est aussi.
 *
 * **Ce commentaire affirmait le contraire jusqu'au 27 septembre 2026**, et le
 * compte se créait hors de la transaction. Au 16ᵉ jour d'un essai,
 * l'attachement était refusé (lecture seule) et le compte, lui, restait :
 * une adresse « déjà prise » que le patron ne pouvait plus redonner, même
 * abonné (`test-essai-lecture-seule-db.ts`, section 6).
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **POURQUOI UN MOT DE PASSE PROVISOIRE, ET PAS UNE INVITATION PAR E-MAIL.**
 *
 * Atlas n'envoie aucun courriel à un utilisateur d'Atlas aujourd'hui (les envois
 * existants vont au CLIENT de l'artisan, par un canal qu'il a choisi). Un
 * parcours d'invitation demanderait une table de jetons, une expiration, une
 * page publique de plus — et surtout un envoi qui, s'il n'arrive pas, laisse le
 * salarié dehors sans que personne le sache. Le patron, lui, est à côté de son
 * salarié : il tape un mot de passe et le lui dit. Le salarié le change ensuite
 * dans « Mon compte », qui lui est ouvert.
 *
 * **Le mot de passe suit la MÊME règle que partout ailleurs** (douze
 * caractères) : un compte de salarié ouvre le planning de l'entreprise, il n'a
 * aucune raison d'être moins tenu que celui du patron. Et il s'écrit DEUX FOIS
 * — sa demande du 26 août 2026 : *« il faut confirmer son mdp donc l'écrire
 * deux fois »*. La seconde saisie est vérifiée ICI, au serveur, et pas
 * seulement à l'écran : le patron tape un mot de passe qu'il devra dicter à
 * son salarié, et une faute de frappe le laisserait dehors sans que personne
 * sache pourquoi.
 */
export async function donnerUnAcces(
  ctx: Ctx,
  saisie: { nom: string; email: string; motDePasse: string; confirmation: string; role: Role }
): Promise<ResultatAcces> {
  const email = adresseNormalisee(saisie.email);

  const [existant] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);

  const refus = refusDeLAcces({
    nom: saisie.nom,
    email: saisie.email,
    role: saisie.role,
    motDePasse: saisie.motDePasse,
    confirmation: saisie.confirmation,
    emailDejaPris: Boolean(existant),
  });
  if (refus) return { ok: false, refus };

  // **Le plafond de la formule, vérifié AVANT de créer le compte.** Le créer
  // puis refuser l'adhésion laisserait un compte orphelin, avec une adresse
  // désormais « déjà prise » que le patron ne pourrait plus réemployer.
  const place = await refusDePlace(ctx, saisie.role);
  if (place) return { ok: false, refus: place };

  // Coût 10 : celui d'`authorize`, du changement de mot de passe et du jeu de
  // démonstration. En changer ici rendrait ce chemin plus lent ou plus faible
  // que les autres, sans que rien ne le dise.
  const passwordHash = await hash(saisie.motDePasse, 10);

  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [compte] = await tx
      .insert(users)
      .values({ email, nom: saisie.nom.trim(), passwordHash })
      .returning({ id: users.id });
    await tx.insert(membresEntreprise).values({
      entrepriseId: ctx.entrepriseId,
      utilisateurId: compte.id,
      role: saisie.role,
      // **Le défaut est « tout », et c'est sa décision du 13 août 2026** : un
      // salarié invité ce matin voit le planning entier tant que son patron n'a
      // rien resserré. Restreindre est un geste, pas un état de départ.
      porteePlanning: "tout",
    });
  });

  return { ok: true };
}

/**
 * CHANGER LE RÔLE D'UNE PERSONNE.
 *
 * **Le compteur de patrons se lit AVANT, dans la même seconde**, et il n'y a
 * pas de course à craindre ici : deux patrons qui se rétrograderaient
 * simultanément est un cas qui ne se produit pas sur le téléphone d'un artisan,
 * et le pire qu'il produirait — une entreprise sans patron — se répare en base.
 * Poser un verrou pour cela coûterait plus cher que le défaut.
 */
export async function changerLeRole(ctx: Ctx, accesId: string, roleVoulu: string): Promise<ResultatAcces> {
  const liste = await listerAcces(ctx);
  const cible = liste.find((l) => l.id === accesId);
  // Une adhésion qui n'est pas dans cette entreprise n'existe pas pour nous.
  if (!cible) return { ok: false, refus: "role-inconnu" };

  const refus = refusDuChangementDeRole({
    roleActuel: cible.role,
    roleVoulu,
    nombreDePatrons: liste.filter((l) => l.role === "proprietaire").length,
  });
  if (refus) return { ok: false, refus };

  // **Promouvoir un salarié en commercial le fait ENTRER dans le plafond**, et
  // c'est exactement le chemin par lequel on le franchirait sans s'en
  // apercevoir : personne ne s'ajoute, un rôle change. Ne garder que
  // `donnerUnAcces` aurait laissé cette porte grande ouverte.
  if (roleFabrique(roleVoulu as Role) && !roleFabrique(cible.role)) {
    // Le compte existe déjà : il ne s'ajoute pas aux accès, seulement à ceux
    // qui fabriquent. On le retire donc des accès comptés, sans quoi Artisan
    // refuserait une promotion qui ne change pas le nombre de comptes.
    const abonnement = await abonnementDeLEntreprise(ctx);
    if (abonnement) {
      const equipe = await compterLEquipe(ctx);
      const place = placePourUnAcces(abonnement.formule, { ...equipe, comptes: equipe.comptes - 1 }, roleVoulu as Role);
      if (!place.ok) return { ok: false, refus: place.refus.genre === "seul" ? "artisan-seul" : "plafond-atteint" };
    }
  }

  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(membresEntreprise)
      .set({
        role: roleVoulu as Role,
        // **Un rôle qui n'est plus salarié perd sa portée resserrée.** Un
        // commercial voit le planning entier : lui laisser une restriction de
        // salarié lui cacherait des chantiers sans que rien ne l'explique, et
        // le patron n'aurait aucune raison d'aller la chercher.
        ...(roleVoulu === "salarie" ? {} : { porteePlanning: "tout" as const, equipeId: null }),
      })
      .where(and(eq(membresEntreprise.id, accesId), eq(membresEntreprise.entrepriseId, ctx.entrepriseId)));
  });

  return { ok: true };
}

/**
 * CE QU'IL VOIT DU PLANNING — tout, ou les chantiers de son équipe.
 *
 * Sa règle du 13 août 2026 : *« Accès à tout, mais le patron choisira s'il a
 * accès qu'à ses chantiers ou à tout. »* Un réglage par PERSONNE : deux salariés
 * peuvent ne pas voir la même chose.
 */
export async function changerLaPortee(
  ctx: Ctx,
  accesId: string,
  portee: string,
  equipeId: string | null
): Promise<ResultatAcces> {
  const refus = refusDeLaPortee({ portee, equipeId });
  if (refus) return { ok: false, refus };

  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(membresEntreprise)
      .set({
        porteePlanning: portee as PorteePlanning,
        // « Tout » efface l'équipe rattachée : la garder ferait resurgir une
        // restriction que personne n'a redemandée le jour où l'on resserre à
        // nouveau.
        equipeId: portee === "ses_equipes" ? equipeId : null,
      })
      .where(and(eq(membresEntreprise.id, accesId), eq(membresEntreprise.entrepriseId, ctx.entrepriseId)));
  });

  return { ok: true };
}

/**
 * RETIRER UN ACCÈS.
 *
 * **Le COMPTE n'est pas supprimé, seulement l'adhésion.** Trois raisons, et la
 * troisième suffit : les chantiers, devis et clients qu'il a créés le
 * référencent (`created_by`), et l'effacer les emporterait ou les casserait.
 * Ensuite, un même compte peut appartenir à deux entreprises. Enfin, un accès
 * retiré par erreur se redonne ; un compte effacé ne revient pas.
 *
 * **Et le retrait prend effet à la requête suivante, sans rien de plus.** Sans
 * adhésion, `getCurrentCtx` ne trouve plus d'entreprise et la session ne mène
 * plus nulle part — pas besoin d'invalider un jeton, l'adhésion est revalidée à
 * chaque appel (`with-entreprise.ts`).
 */
export async function retirerUnAcces(
  ctx: Ctx,
  accesId: string
): Promise<{ ok: true; /** Sa photo à lui, à supprimer : il n'est plus là. */ photoOrpheline: string | null } | { ok: false; refus: RefusAcces }> {
  const liste = await listerAcces(ctx);
  const cible = liste.find((l) => l.id === accesId);
  if (!cible) return { ok: false, refus: "role-inconnu" };

  const refus = refusDuRetrait({
    cible: cible.utilisateurId,
    soi: ctx.utilisateurId,
    roleCible: cible.role,
    nombreDePatrons: liste.filter((l) => l.role === "proprietaire").length,
  });
  if (refus) return { ok: false, refus };

  // **Sa photo part avec son accès** quand elle vivait sur l'adhésion. Celle
  // d'un compte relié vit sur son NOM, qui reste dans la liste des salariés :
  // le patron décide seul de la retirer.
  const [retire] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .delete(membresEntreprise)
      .where(and(eq(membresEntreprise.id, accesId), eq(membresEntreprise.entrepriseId, ctx.entrepriseId)))
      .returning({ photo: membresEntreprise.photoStorageKey })
  );

  return { ok: true, photoOrpheline: retire?.photo ?? null };
}

/**
 * Attacher un compte DÉJÀ EXISTANT — le seul chemin de la création d'entreprise
 * et du jeu de démonstration, jamais un geste d'écran.
 */
export async function ajouterMembre(ctx: Ctx, utilisateurId: string, role: Role = "salarie") {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [row] = await tx
      .insert(membresEntreprise)
      .values({ entrepriseId: ctx.entrepriseId, utilisateurId, role })
      .returning();
    return row;
  });
}

export async function listerMembres(ctx: Ctx) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.select().from(membresEntreprise).where(eq(membresEntreprise.entrepriseId, ctx.entrepriseId))
  );
}

export async function retirerMembre(ctx: Ctx, utilisateurId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .delete(membresEntreprise)
      .where(
        and(
          eq(membresEntreprise.utilisateurId, utilisateurId),
          // **Le retrait était scopé au SEUL utilisateur, sans l'entreprise.**
          // La RLS le rattrapait — la politique d'isolation borne le DELETE —,
          // mais rien ne le disait dans la requête, et une lecture rapide
          // laissait croire qu'on effaçait toutes les adhésions de la personne.
          eq(membresEntreprise.entrepriseId, ctx.entrepriseId)
        )
      );
  });
}

/** Les files du planning, pour le choix d'équipe de la portée resserrée. */
export async function equipesPourRattachement(ctx: Ctx): Promise<{ id: string; rang: number; nom: string | null }[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ id: equipes.id, rang: equipes.rang, nom: equipes.nom })
      .from(equipes)
      .where(and(eq(equipes.entrepriseId, ctx.entrepriseId), ne(equipes.rang, -1)))
      .orderBy(equipes.rang)
  );
}

/**
 * LES ADRESSES DES PATRONS d'une entreprise, dans une transaction SANS session
 * qui a déjà posé `app.entreprise_id` (`membres_entreprise` est sous RLS).
 *
 * Pour ce qu'Atlas envoie de lui-même au patron : sa facture d'abonnement,
 * l'e-mail d'avant l'effacement d'un compte fermé. Une seule lecture de « qui
 * est le patron », pour tous ces envois.
 */
export async function adressesDesPatronsDans(
  tx: Parameters<Parameters<typeof withEntreprise>[2]>[0],
  entrepriseId: string
): Promise<string[]> {
  return (await patronsDans(tx, entrepriseId)).map((p) => p.email);
}

/**
 * Les patrons avec leur compte, pour ce qui se rattache à la PERSONNE : le
 * préavis d'une nouvelle version des conditions, que chacun a acceptées pour
 * lui (`preavis-documents.ts`), la relance de la facture Cause qui le salue
 * par son prénom (`relances-facture-cause.ts`). La même lecture que les
 * adresses, pas une seconde.
 */
export async function patronsDans(
  tx: Parameters<Parameters<typeof withEntreprise>[2]>[0],
  entrepriseId: string
): Promise<{ utilisateurId: string; email: string; prenom: string | null }[]> {
  return tx
    .select({ utilisateurId: users.id, email: users.email, prenom: users.prenom })
    .from(membresEntreprise)
    .innerJoin(users, eq(users.id, membresEntreprise.utilisateurId))
    .where(and(eq(membresEntreprise.entrepriseId, entrepriseId), eq(membresEntreprise.role, "proprietaire")));
}

/**
 * LE PATRON d'une entreprise, tel qu'il signe : son nom écrit et sa civilité,
 * ou `null` quand son compte n'en porte pas. Le premier compte propriétaire,
 * s'il y en a plusieurs : c'est celui qui a ouvert l'entreprise.
 *
 * Pour les heures du retour du jour (le patron seul, n° 0) et l'attestation
 * fiscale (« Je soussigné… »). Dans la transaction de l'appelant, qui a posé
 * `app.entreprise_id` (`membres_entreprise` est sous RLS).
 */
export async function patronDans(
  tx: Parameters<Parameters<typeof withEntreprise>[2]>[0],
  entrepriseId: string
): Promise<{ nom: string; civilite: "mr" | "mme" | null } | null> {
  const [l] = await tx
    .select({ prenom: users.prenom, nom: users.nom, civilite: users.civilite })
    .from(membresEntreprise)
    .innerJoin(users, eq(users.id, membresEntreprise.utilisateurId))
    .where(and(eq(membresEntreprise.entrepriseId, entrepriseId), eq(membresEntreprise.role, "proprietaire")))
    .orderBy(asc(membresEntreprise.createdAt))
    .limit(1);
  const nom = l ? nomAffiche(l) : "";
  return l && nom ? { nom, civilite: l.civilite } : null;
}
