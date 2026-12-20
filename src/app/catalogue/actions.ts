"use server";

import { getCurrentCtx } from "@/server/session-ctx";
import { exigerProprietaire } from "@/server/autorisation";
import { ajouterMot, creerEntree, ecarterMot, retirerMot, type Famille } from "@/server/repositories/mots-catalogue";
import { phraseDuRefus } from "@/lib/mots-catalogue";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";

/**
 * Les gestes de l'écran « Catalogue » — arrangement B, choisi le 17 août 2026.
 *
 * **Chaque action rend un refus en VALEUR, jamais en exception.** Le message
 * d'une exception levée par une action serveur n'arrive jamais jusqu'au patron :
 * Next.js le remplace en production par un identifiant opaque, et son banc sert
 * une version bâtie (`HANDOVER.md`, piège 0 ter). Un refus attendu — un mot
 * qu'Atlas connaît déjà, un mot déjà posé ailleurs — doit se lire sur l'écran,
 * sans quoi il recommencera à l'identique.
 *
 * **Écrire est réservé au propriétaire**, comme la rubrique d'où l'on vient
 * (« Tarifs & catalogue ») : ces mots commandent ce que la dictée comprend, donc
 * ce qui est chiffré. Lire reste ouvert.
 */
export async function ajouterMotAction(famille: Famille, entreeId: string, mot: string) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "ajouter un mot au catalogue");
  const resultat = await ajouterMot(ctx, { famille, entreeId, mot });
  if (resultat.ok) declarerLEcriture();
  return resultat.ok
    ? { ok: true as const, mot: resultat.mot }
    : { ok: false as const, phrase: phraseDuRefus(resultat.refus) };
}

export async function creerEntreeAction(famille: Famille, nom: string) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "créer une entrée de catalogue");
  const resultat = await creerEntree(ctx, { famille, nom });
  if (resultat.ok) declarerLEcriture();
  return resultat.ok
    ? { ok: true as const, mot: resultat.mot }
    : { ok: false as const, phrase: phraseDuRefus(resultat.refus) };
}

/**
 * Retire un de SES mots.
 *
 * **Ce geste ne figure pas sur la planche 72, et il est pourtant nécessaire :**
 * un mot mal tapé y resterait pour toujours, et il n'aurait aucun moyen de
 * revenir dessus. Rien n'atteint le vocabulaire commun — seuls ses mots à lui
 * sont dans cette table.
 */
export async function retirerMotAction(id: string) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "retirer un mot du catalogue");
  const retire = await retirerMot(ctx, id);
  declarerLEcriture();
  return retire;
}

/**
 * Retient un mot qu'Atlas a proposé.
 *
 * **Il entre dans SES mots, jamais dans le vocabulaire commun** — celui-là
 * appartient à toutes les entreprises, et un mot appris chez lui changerait les
 * devis d'un autre artisan.
 */
export async function retenirMotProposeAction(entreeId: string, mot: string) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "retenir un mot proposé");
  const resultat = await ajouterMot(ctx, { famille: "prestation", entreeId, mot });
  if (resultat.ok) declarerLEcriture();
  return resultat.ok
    ? { ok: true as const, mot: resultat.mot }
    : { ok: false as const, phrase: phraseDuRefus(resultat.refus) };
}

/**
 * Écarte un mot proposé, **pour de bon**.
 *
 * Le « non » est retenu : une proposition qui revient après un refus n'est plus
 * une proposition. Écrire le mot à la main plus tard le relève.
 */
export async function ecarterMotAction(mot: string) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "écarter un mot proposé");
  const ecarte = await ecarterMot(ctx, { famille: "prestation", mot });
  declarerLEcriture();
  return ecarte;
}
