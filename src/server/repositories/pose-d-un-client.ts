import type { Ctx } from "./context";
import { creerChantier, planifierChantier } from "./chantiers";
import { getClient, trouverOuCreerClient } from "./clients";
import { travauxDeLaSaisie } from "@/lib/taches-du-devis";
import { porterChantierDansAgenda } from "./agenda-apple";
import { nomDuChantier } from "@/lib/nom-chantier";
import type { JourIso } from "@/lib/disponibilites";
import type { QuandPoser } from "@/lib/planning-jour";

/**
 * UN CHANTIER NEUF, POSÉ SUR UN JOUR SANS DEVIS — écrit une seule fois.
 *
 * **Trois portes y mènent, et une seule façon de poser.** « Un client » et
 * « Autre chose » depuis le planning (sa demande du 10 septembre 2026) partent
 * du jour ; « Le prévoir » depuis la fiche d'un client (l'hivernage, sa planche
 * du 5 novembre 2026) part du client et choisit le jour. Ce qui suit ne dépend
 * d'aucune : sa durée, sa place, l'agenda. « Autre chose » en gardait une
 * seconde rédaction dans son action jusqu'au 26 décembre 2026, avec les mêmes
 * calculs : deux rédactions de ces gestes auraient divergé au premier ajout
 * (`CLAUDE.md` §3).
 *
 * **La durée naît AVEC le chantier** : `planifierChantier` la lit pour savoir
 * combien de demi-journées poser, et un chantier sans durée vaudrait la
 * journée entière, donc « Matin » prendrait aussi l'après-midi.
 *
 * **Les gardes restent aux portes** : ce fichier ne sait pas qui appelle, et ne
 * doit pas le savoir. Chaque action vérifie l'écriture sur le planning avant
 * d'arriver ici.
 */
async function poserUnChantierNeuf(
  ctx: Ctx,
  chantier: Omit<Parameters<typeof creerChantier>[1], "dureeDemiJournees">,
  jour: JourIso,
  quand: QuandPoser
) {
  const cree = await creerChantier(ctx, { ...chantier, dureeDemiJournees: quand === "journee" ? 2 : 1 });
  await planifierChantier(ctx, cree.id, jour, {
    demi: quand === "apres_midi" ? "apres_midi" : "matin",
  });
  await porterChantierDansAgenda(ctx, cree.id);
  return cree;
}

/** Un client déjà là, posé sur un jour : « Un client » et « Le prévoir ». */
export async function poserLeClientSurLeJour(
  ctx: Ctx,
  client: { id: string; nom: string; adresse: string | null },
  jour: JourIso,
  quand: QuandPoser,
  /**
   * Ce que le chantier porte en naissant : la marque de l'hivernage et son
   * travail (« Le prévoir »), ou les travaux à faire écrits sous « Un client »
   * (sa demande du 26 décembre 2026), déjà passés par `travauxDeLaSaisie`.
   */
  avec: { nature?: "hivernage"; travaux?: string[] } = {}
) {
  // **Le nom du chantier ne s'invente pas ici** : `nomDuChantier` le fabrique
  // pour toute l'application.
  return poserUnChantierNeuf(
    ctx,
    {
      nom: nomDuChantier({ nomClient: client.nom, adresseChantier: client.adresse, jour }),
      adresseChantier: client.adresse ?? undefined,
      clientId: client.id,
      nature: avec.nature,
      travauxALaMain: avec.travaux,
    },
    jour,
    quand
  );
}

/**
 * « UN CLIENT » DU PLANNING, de la saisie jusqu'au jour posé.
 *
 * **Le geste entier vit ici, et non dans l'action** : l'action demande une
 * session, qu'une suite base n'a pas, et la suite recopiait donc la suite des
 * appels à la main (`test-poser-un-client-db.ts`), sans le nom du chantier ni
 * l'agenda. Ici, l'action et la suite appellent la même fonction.
 *
 * **Le client touché dans la liste se pose PAR SON IDENTIFIANT.** L'écran
 * n'envoyait que son nom, et la reconnaissance par le nom seul prend, entre
 * deux homonymes qu'aucune coordonnée ne sépare, le plus récent
 * (`rapprocherClient`) : choisir le plus ancien des deux « M. Bernard » posait
 * le chantier, et ses travaux, chez l'autre. Un nom tapé sans rien toucher
 * passe, lui, par la reconnaissance de la voie normale (`trouverOuCreerClient`,
 * la règle du 17 août 2026) : un client connu ne se dédouble pas, et ce qu'on
 * saisit complète sa fiche sans rien écraser.
 *
 * **Tout refus revient AVANT la fiche** : un nom trop court ou un travail
 * refusé (`travauxDeLaSaisie`) ne laisse derrière lui aucune fiche client.
 */
export async function trouverEtPoserLeClient(
  ctx: Ctx,
  saisie: { travaux: string[] } & (
    | { clientId: string }
    | { nom: string; telephone?: string; email?: string; adresse?: string }
  ),
  jour: JourIso,
  quand: QuandPoser
): Promise<
  | { refus: string }
  | {
      client: Awaited<ReturnType<typeof trouverOuCreerClient>>["client"];
      chantier: Awaited<ReturnType<typeof poserLeClientSurLeJour>>;
      reutilise: boolean;
    }
> {
  if ("nom" in saisie && saisie.nom.trim().length < 2) return { refus: "Écrivez le nom du client." };
  const lus = travauxDeLaSaisie(saisie.travaux, 0);
  if ("refus" in lus) return { refus: lus.refus };

  let trouve: { client: Awaited<ReturnType<typeof trouverOuCreerClient>>["client"]; reutilise: boolean };
  if ("clientId" in saisie) {
    const client = await getClient(ctx, saisie.clientId);
    if (!client) return { refus: "Ce client n'existe plus." };
    trouve = { client, reutilise: true };
  } else {
    trouve = await trouverOuCreerClient(ctx, {
      nom: saisie.nom.trim(),
      telephone: saisie.telephone?.trim() || undefined,
      email: saisie.email?.trim() || undefined,
      adresse: saisie.adresse?.trim() || undefined,
    });
  }
  const chantier = await poserLeClientSurLeJour(ctx, trouve.client, jour, quand, { travaux: lus.travaux });
  return { ...trouve, chantier };
}

/**
 * « AUTRE CHOSE » DU PLANNING : la banque, une livraison, une formation, ou un
 * client facturé ailleurs, de la saisie jusqu'au jour posé.
 *
 * **Ici pour la même raison que « Un client »** : la suite base l'éprouve tel
 * que l'action l'appelle.
 *
 * **Aucun client, et c'est tout ce qui le distingue.** `nomDuChantier` sait
 * déjà nommer un chantier sans client, mais ici le nom est écrit par lui, et
 * c'est le seul qui dise de quoi il s'agit : « Banque », « Livraison ».
 *
 * **Ni l'adresse ni le téléphone ne créent de fiche** (sa question du
 * 8 novembre 2026 : « est-ce que ça va pas créer de fiches clients ? »). Pour
 * un client facturé ailleurs, ils restent sur le chantier : l'adresse où
 * « Y aller » la lit déjà, le téléphone dans sa colonne (migration 0176). Les
 * travaux passent par la règle de la fiche d'intervention, la même que sous
 * « Un client » et que « Ajouter un travail » une fois posé.
 */
export async function poserDuTempsSurLeJour(
  ctx: Ctx,
  saisie: { quoi: string; adresse?: string; telephone?: string; travaux: string[] },
  jour: JourIso,
  quand: QuandPoser
): Promise<{ refus: string } | { chantier: Awaited<ReturnType<typeof poserUnChantierNeuf>> }> {
  const nom = saisie.quoi.trim();
  if (nom.length < 2) return { refus: "Écrivez ce que c'est." };
  const lus = travauxDeLaSaisie(saisie.travaux, 0);
  if ("refus" in lus) return { refus: lus.refus };

  const chantier = await poserUnChantierNeuf(
    ctx,
    {
      nom: nom.slice(0, 120),
      adresseChantier: saisie.adresse?.trim() || undefined,
      telephone: saisie.telephone?.trim() || undefined,
      travauxALaMain: lus.travaux,
    },
    jour,
    quand
  );
  return { chantier };
}
