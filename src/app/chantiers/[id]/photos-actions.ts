"use server";

import { getCurrentCtx } from "@/server/session-ctx";
import { exigerEcran } from "@/server/garde-action";
import { ajouterPhoto, supprimerPhoto } from "@/server/repositories/photos";
import { enregistrerObjet } from "@/server/storage";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { preparerPhotoEntrante } from "@/server/photo-entrante";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";

/**
 * **LA SECONDE PORTE D'ÉCRITURE, TROUVÉE LE 30 AOÛT 2026.**
 *
 * Ce fichier n'a jamais porté de garde de rôle, et le contrôle du lot précédent
 * ne le voyait pas : il énumérait deux listes de fichiers écrites **à la main**,
 * et toutes deux ne nommaient que des `actions.ts`. Celui-ci s'appelle
 * `photos-actions.ts`. Un salarié pouvait donc ajouter une photo à n'importe
 * quel chantier de l'entreprise, et **supprimer** n'importe laquelle — un
 * `DELETE` en base que rien ne défait.
 *
 * La leçon vaut plus que le correctif : une liste tenue à la main se tait sur ce
 * qu'on a oublié d'y écrire. `scripts/test-actions-gardees-db.ts` énumère
 * désormais **tout** fichier « use server » du dépôt.
 */
/**
 * **Un refus se REND, il ne se lève pas** (`HANDOVER.md`, piège 0 ter). Jusqu'au
 * 20 septembre 2026 cette action levait — et la pellicule, qui ajoute plusieurs
 * photos d'affilée, avalait l'exception pour ne pas interrompre les autres : un
 * plafond de téléversement atteint, une photo trop lourde, se perdaient sans un
 * mot. Le plafond du chantier arrivant par le même chemin, il fallait que le
 * chemin parle.
 */
export async function ajouterPhotoAction(
  chantierId: string,
  formData: FormData
): Promise<{ ok: true; id: string; storageKey: string } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerEcran(ctx, "/chantiers", "ajouter une photo de chantier");

  const limite = await verifierLimite(`televersement:${ctx.entrepriseId}`, LIMITES.televersementFichier);
  if (!limite.autorise) return { ok: false, raison: limite.message };

  /**
   * **TOUT passe par `preparerPhotoEntrante`, et rien ne se refait ici.**
   *
   * Elle vérifie la taille, le format, retire les métadonnées — et **refuse si
   * elle n'a pas pu les retirer**. L'original ne descend jamais jusqu'au
   * rangement (`src/server/photo-entrante.ts`).
   *
   * La version d'avant faisait ces trois gestes à la main, dans cet écran, et
   * concluait par « on range quand même ». C'est ce « quand même » qui rangeait
   * les coordonnées GPS du domicile d'un client.
   */
  const prete = await preparerPhotoEntrante(formData.get("fichier"), "photo de chantier");
  if (!prete.ok) return { ok: false, raison: prete.raison };

  const objet = await enregistrerObjet(
    `chantiers/${chantierId}/photos`,
    prete.photo.octets,
    prete.photo.extension
  );

  const ajout = await ajouterPhoto(ctx, chantierId, {
    storageKey: objet.storageKey,
    // Le type RETENU par la préparation, jamais celui que le navigateur
    // annonçait : les deux ne coïncident que si le contenu correspondait.
    mimeType: prete.photo.mimeType,
    tailleOctets: objet.tailleOctets,
    nomOriginal: prete.photo.nomOriginal,
    checksum: objet.checksum,
  });
  if (!ajout.ok) return ajout;
  declarerLEcriture();
  return { ok: true, id: ajout.photo.id, storageKey: ajout.photo.storageKey };
}

export async function supprimerPhotoAction(photoId: string) {
  const ctx = await getCurrentCtx();
  await exigerEcran(ctx, "/chantiers", "supprimer une photo de chantier");
  const retiree = await supprimerPhoto(ctx, photoId);
  if (retiree.ok) declarerLEcriture();
  return retiree;
}
