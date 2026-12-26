import type { Ctx } from "./context";
import { creerChantier, planifierChantier } from "./chantiers";
import { trouverOuCreerClient } from "./clients";
import { travauxDeLaSaisie } from "@/lib/taches-du-devis";
import { porterChantierDansAgenda } from "./agenda-apple";
import { nomDuChantier } from "@/lib/nom-chantier";
import type { JourIso } from "@/lib/disponibilites";
import type { QuandPoser } from "@/lib/planning-jour";

/**
 * POSER UN CLIENT SUR UN JOUR, SANS DEVIS — le geste, écrit une seule fois.
 *
 * **Deux portes y mènent, et une seule façon de poser.** « Un client » depuis
 * le planning (`poserUnClientAction`, sa demande du 10 septembre 2026) part du
 * jour et retrouve ou crée la fiche ; « Le prévoir » depuis la fiche d'un
 * client (l'hivernage, sa planche du 5 novembre 2026) part du client et choisit
 * le jour. Ce qui suit ne dépend ni de l'une ni de l'autre : le nom du
 * chantier, sa durée, sa place, l'agenda. Deux rédactions de ces quatre gestes
 * auraient divergé au premier ajout (`CLAUDE.md` §3).
 *
 * **La durée naît AVEC le chantier** : `planifierChantier` la lit pour savoir
 * combien de demi-journées poser, et un chantier sans durée vaudrait la
 * journée entière, donc « Matin » prendrait aussi l'après-midi.
 *
 * **Les gardes restent aux portes** : ce fichier ne sait pas qui appelle, et ne
 * doit pas le savoir. Chaque action vérifie l'écriture sur le planning avant
 * d'arriver ici.
 */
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
  const chantier = await creerChantier(ctx, {
    nom: nomDuChantier({ nomClient: client.nom, adresseChantier: client.adresse, jour }),
    adresseChantier: client.adresse ?? undefined,
    clientId: client.id,
    dureeDemiJournees: quand === "journee" ? 2 : 1,
    nature: avec.nature,
    travauxALaMain: avec.travaux,
  });
  await planifierChantier(ctx, chantier.id, jour, {
    demi: quand === "apres_midi" ? "apres_midi" : "matin",
  });
  await porterChantierDansAgenda(ctx, chantier.id);
  return chantier;
}

/**
 * « UN CLIENT » DU PLANNING, de la saisie jusqu'au jour posé.
 *
 * **Le geste entier vit ici, et non dans l'action** : l'action demande une
 * session, qu'une suite base n'a pas, et la suite recopiait donc la suite des
 * appels à la main (`test-poser-un-client-db.ts`), sans le nom du chantier ni
 * l'agenda. Ici, l'action et la suite appellent la même fonction.
 *
 * **Tout refus revient AVANT la fiche** : un nom trop court ou un travail
 * refusé (`travauxDeLaSaisie`) ne laisse derrière lui aucune fiche client.
 * La reconnaissance est celle de la voie normale (`trouverOuCreerClient`, la
 * règle du 17 août 2026) : un client connu ne se dédouble pas, et ce qu'on
 * saisit complète sa fiche sans rien écraser.
 */
export async function trouverEtPoserLeClient(
  ctx: Ctx,
  saisie: { nom: string; telephone?: string; email?: string; adresse?: string; travaux: string[] },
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
  const nom = saisie.nom.trim();
  if (nom.length < 2) return { refus: "Écrivez le nom du client." };
  const lus = travauxDeLaSaisie(saisie.travaux);
  if ("refus" in lus) return { refus: lus.refus };

  const { client, reutilise } = await trouverOuCreerClient(ctx, {
    nom,
    telephone: saisie.telephone?.trim() || undefined,
    email: saisie.email?.trim() || undefined,
    adresse: saisie.adresse?.trim() || undefined,
  });
  const chantier = await poserLeClientSurLeJour(ctx, client, jour, quand, { travaux: lus.travaux });
  return { client, chantier, reutilise };
}
