import type { Ctx } from "../repositories/context";
import { carteGardeeDeLaFiche, contexteDuChantier, ficheDuChantier, garderLaCarteDeLaFiche } from "../repositories/fiches-securite";
import { listerPhotos } from "../repositories/photos";
import { depuisLaCarteGardee, versLaCarteGardee, type CarteImprimee } from "../carte/geoplateforme-tuiles";
import { composerFicheSecuritePdf } from "./fiche-securite-pdf";
import { arretDeLaSignature, ceQueDitLaFiche, ceQueLaFicheDitDuChantier } from "../../lib/fiche-securite";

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
  const fiche = await ficheDuChantier(ctx, chantierId);
  if (!fiche) return null;
  const vivant = await contexteDuChantier(ctx, chantierId, { memeSupprime: true });
  if (!vivant) return null;
  // Signée, elle imprime le chantier qu'elle a signé (sa règle du 26 décembre 2026).
  const chantier = ceQueDitLaFiche(fiche, ceQueLaFicheDitDuChantier(vivant));
  const photosDuChantier = await listerPhotos(ctx, chantierId);
  const gardees = fiche.contenu.photoIds
    .map((id) => photosDuChantier.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => p !== undefined);
  const [photos, carte] = await Promise.all([
    Promise.all(gardees.map(async (p) => ({ id: p.id, octets: new Uint8Array(await dehors.lire(p.storageKey)), mime: p.mimeType }))),
    fiche.signeeLe ? laCarteDeLaFicheSignee(ctx, chantierId, fiche.contenu.gps, dehors.carte) : dehors.carte(fiche.contenu.gps),
  ]);
  return composerFicheSecuritePdf({
    chantierNom: chantier.chantierNom,
    numeroDevis: chantier.numeroDevis,
    adresse: chantier.adresse,
    jour: chantier.datePlanifiee,
    entrepriseNom: chantier.entrepriseNom,
    clientNom: chantier.clientNom,
    contenu: fiche.contenu,
    signataire: fiche.signataire,
    signeeLe: fiche.signeeLe,
    signaturePng: fiche.signaturePng,
    photos,
    carte,
  });
}

/**
 * LA CARTE D'UNE FICHE SIGNÉE : celle de sa signature (sa réponse du 27 décembre
 * 2026 : *« il faut [la] garde[r] au moment de la signature »*). Faite une fois,
 * puis gardée : juste après la signature (`signerLaFicheAction`), ou, pour une
 * fiche signée avant que la carte se garde, à sa première impression. **Seule
 * une carte entière se garde** : l'IGN muet ou une tuile illisible ce jour-là ne
 * sont pas une information que la signature arrête, et garder ce manque
 * priverait la fiche signée de sa carte des secours jusqu'à une nouvelle
 * signature. Elle s'imprime alors telle quelle, et l'impression suivante
 * réessaie. `null` : aucune fiche signée, ou aucune carte ce jour-là.
 */
export async function laCarteDeLaFicheSignee(
  ctx: Ctx,
  chantierId: string,
  gps: string,
  faire: (gps: string) => Promise<CarteImprimee | null>
): Promise<CarteImprimee | null> {
  const lue = await carteGardeeDeLaFiche(ctx, chantierId);
  if (!lue?.signeeLe) return null;
  const gardee = arretDeLaSignature(lue.signeeLe, lue.carte);
  if (gardee) return depuisLaCarteGardee(gardee);
  const faite = await faire(gps);
  if (!faite || faite.incomplete) return faite;
  if (await garderLaCarteDeLaFiche(ctx, chantierId, { signeeLe: lue.signeeLe, lue: lue.carte, carte: versLaCarteGardee(faite, new Date()) })) return faite;
  // Une autre impression l'a gardée entre-temps : c'est la sienne qui fait foi.
  const relue = await carteGardeeDeLaFiche(ctx, chantierId);
  const autre = relue && arretDeLaSignature(relue.signeeLe, relue.carte);
  return autre ? depuisLaCarteGardee(autre) : faite;
}
