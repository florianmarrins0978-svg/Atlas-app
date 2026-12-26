import type { Ctx } from "../repositories/context";
import { contexteDuChantier, ficheDuChantier } from "../repositories/fiches-securite";
import { listerPhotos } from "../repositories/photos";
import type { CarteImprimee } from "../carte/geoplateforme-tuiles";
import { composerFicheSecuritePdf } from "./fiche-securite-pdf";

/**
 * LE PDF D'UNE FICHE DE SÉCURITÉ, DEPUIS LA BASE — ce que sa route sert, et ce
 * que la suite base éprouve sous la RLS (`test-fiche-securite-croquis-db.ts`).
 *
 * Il vivait dans la route : la suite base devait alors en recopier
 * l'assemblage pour imprimer une fiche, et une copie ne prouve rien de
 * l'original (`CLAUDE.md`, la première règle). Les deux lectures du dehors
 * arrivent en paramètres, le fichier d'une photo et la carte de l'IGN : la
 * route passe les vraies, la suite des fichiers fabriqués et pas de réseau.
 *
 * `null` : aucune fiche pour ce chantier. Une fiche dont le chantier a été
 * supprimé depuis s'imprime (`contexteDuChantier`, `memeSupprime`).
 */
export async function pdfDeLaFicheDeSecurite(
  ctx: Ctx,
  chantierId: string,
  dehors: { lire: (storageKey: string) => Promise<Uint8Array>; carte: (gps: string) => Promise<CarteImprimee | null> }
): Promise<Uint8Array | null> {
  const [fiche, contexte] = await Promise.all([ficheDuChantier(ctx, chantierId), contexteDuChantier(ctx, chantierId, { memeSupprime: true })]);
  if (!fiche || !contexte) return null;
  const photosDuChantier = await listerPhotos(ctx, chantierId);
  const gardees = fiche.contenu.photoIds
    .map((id) => photosDuChantier.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => p !== undefined);
  const [photos, carte] = await Promise.all([
    Promise.all(gardees.map(async (p) => ({ id: p.id, octets: new Uint8Array(await dehors.lire(p.storageKey)), mime: p.mimeType }))),
    dehors.carte(fiche.contenu.gps),
  ]);
  return composerFicheSecuritePdf({
    chantierNom: contexte.chantierNom,
    numeroDevis: contexte.numeroDevis,
    adresse: contexte.adresse,
    jour: contexte.datePlanifiee,
    entrepriseNom: contexte.entreprise.nom,
    clientNom: contexte.client?.nom ?? null,
    contenu: fiche.contenu,
    signataire: fiche.signataire,
    signeeLe: fiche.signeeLe,
    signaturePng: fiche.signaturePng,
    photos,
    carte,
  });
}
