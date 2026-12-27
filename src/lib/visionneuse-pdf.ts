/**
 * ─── UN PDF SE REGARDE DANS L'APPLICATION, PAS DANS UN ONGLET DU NAVIGATEUR ──
 *
 * **Sa capture du 11 septembre 2026 :** *« quand j'ouvre le pdf pour voir la
 * facture j'ai pas de touche retour »*. « Voir la facture en PDF » remettait
 * le document à Safari dans un onglet neuf : l'application n'y était plus,
 * donc ni en-tête, ni flèche — et un onglet ouvert par un lien n'a rien
 * derrière lui.
 *
 * La visionneuse (`/documents/pdf`) est un écran de l'application comme les
 * autres : elle porte l'en-tête, la flèche lit le journal de navigation
 * (`journal-de-navigation.ts`) et ramène d'où il vient. Le document, lui, est
 * peint page par page par pdf.js — et non par un `<iframe>`, qui sur iOS ne
 * montre que la première page et ne défile pas.
 *
 * Ce fichier ne tient que l'ADRESSE, dans les deux sens : comment un écran
 * demande la visionneuse, et ce que la visionneuse accepte de lui.
 */

import { NOM_DOCUMENT_VEHICULE, type NatureDocumentVehicule } from "./vehicules";

/** L'adresse de l'écran qui peint un PDF. */
export const CHEMIN_VISIONNEUSE = "/documents/pdf";

/**
 * L'adresse de la visionneuse pour ce fichier.
 *
 * `fichier` est l'adresse « ouvrir » du document — celle qui répond `inline`,
 * jamais celle qui porte `?telecharger=1` : ce que la visionneuse peint n'a pas
 * à descendre dans le dossier du téléphone.
 */
export function adresseDeLaVisionneuse(
  fichier: string,
  entete: { surtitre: string; titre: string },
  options: { couper?: boolean; surligner?: Surlignage } = {}
): string {
  // Le surtitre porte la nature (« Facture »), le titre le numéro : en un seul
  // titre, « Devis 2026-000002 » passait à la ligne en 36 px sur son téléphone.
  const params = new URLSearchParams({ fichier, de: entete.surtitre, titre: entete.titre });
  // **« couper » ouvre la mise en page** (sa planche du 3 novembre 2026) : posé
  // par l'écran d'un devis brouillon, et lu seulement sur l'aperçu d'un devis
  // (`devisAMettreEnPage`). Ce n'est pas un droit : la route et l'action le
  // vérifient chacune, le rôle comme le statut.
  if (options.couper) params.set("couper", "1");
  for (const libelle of options.surligner?.libelles ?? []) params.append("surligner", libelle);
  if (options.surligner?.note) params.set("note", options.surligner.note);
  return `${CHEMIN_VISIONNEUSE}?${params.toString()}`;
}

/**
 * Ce que la visionneuse surligne sur le papier, et la phrase qu'elle met
 * au-dessus (sa demande du 26 décembre 2026, depuis la page « TVA collectée »).
 * Les libellés sont ceux que le papier imprime (`libelleDeLaTva`,
 * `LIBELLE_TOTAL_TTC`) : leur place se lit dans le PDF servi, jamais ici.
 */
export type Surlignage = { libelles: readonly string[]; note: string | null };

/** Le surlignage que l'adresse porte, ou rien : une valeur inattendue ne surligne pas. */
export function surlignageDeLAdresse(surligner: unknown, note: unknown): Surlignage | null {
  const libelles = (Array.isArray(surligner) ? surligner : [surligner]).filter((l): l is string => typeof l === "string" && l.trim() !== "");
  if (libelles.length === 0) return null;
  return { libelles, note: typeof note === "string" && note.trim() !== "" ? note.trim() : null };
}

const APERCU_DU_DEVIS = /^\/api\/devis\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/pdf$/;

/**
 * Le devis dont l'aperçu se met en page, ou `null` : seulement l'aperçu d'un
 * devis, et seulement quand l'écran du devis l'a demandé.
 */
export function devisAMettreEnPage(fichier: string, couper: unknown): string | null {
  if (couper !== "1") return null;
  return APERCU_DU_DEVIS.exec(fichier)?.[1] ?? null;
}

const PAPIER_DE_LA_PIECE = /^\/api\/(devis|factures|avoirs)\/[^/]+\/pdf$/;

/**
 * Le fichier est-il le papier d'un devis, d'une facture ou d'un avoir de
 * l'artisan ? L'aperçu prend alors la règle de la pièce et s'écrit à l'encre
 * (`PieceALEncre`, `ARCHITECTURE.md` §728). Un devis REÇU d'un fournisseur
 * vit à une autre adresse (`visionneuseDuDocumentRecu`) et n'en est pas.
 */
export function estLePapierDeLaPiece(fichier: string): boolean {
  return PAPIER_DE_LA_PIECE.test(fichier.split("?")[0]);
}

/** Où l'aperçu lit la place de chaque ligne du devis. */
export function adresseDeLaMiseEnPage(devisId: string): string {
  return `/api/devis/${devisId}/mise-en-page`;
}

/**
 * La facture telle que le client l'a reçue, dans la visionneuse.
 *
 * **Une seule adresse pour tous les écrans qui l'ouvrent** : la fiche de la
 * facture, et depuis le 24 septembre 2026 les deux listes de Ma TVA, où il
 * voulait « voir le pdf de la facture envoyée en cliquant sur le client ».
 * Trois copies de la même chaîne finiraient par viser trois routes.
 */
export function visionneuseDeLaFacture(facture: { id: string; numeroCommercial: string }, surligner?: Surlignage): string {
  return adresseDeLaVisionneuse(
    `/api/factures/${facture.id}/pdf`,
    { surtitre: "Facture", titre: facture.numeroCommercial },
    { surligner }
  );
}

/**
 * Un devis ou une facture REÇUS d'un fournisseur, dans la visionneuse : son
 * PDF comme sa photo.
 *
 * **Sa capture du 16 décembre 2026** : la photo d'un devis s'ouvrait sous la
 * liste, dans un cadre de 340 px qu'on ne pouvait pas agrandir, et le PDF
 * partait dans un onglet du navigateur. La visionneuse est l'écran des
 * documents de l'application : on y agrandit à deux doigts, et la flèche
 * ramène sur la fiche du fournisseur.
 *
 * Une seule adresse pour l'écran des fournisseurs et l'assistant, qui joint
 * ces mêmes pièces : deux copies de la chaîne finiraient par viser deux routes.
 */
export function visionneuseDuDocumentRecu(recu: {
  id: string;
  genre: "devis" | "facture";
  nom: string;
  societe: string;
}): string {
  const nom = recu.genre === "facture" ? `Facture de ${recu.societe}` : `Devis de ${recu.societe}`;
  return adresseDeLaVisionneuse(`/reglages/fournisseurs/devis/${recu.id}/pdf`, { surtitre: nom, titre: recu.nom || nom });
}

/**
 * Une facture reçue en PDF (celle d'un ticket, la pièce d'une ligne du
 * relevé), dans la visionneuse, par la route `…/pdf` voisine de la sienne, qui
 * sert le même fichier. Une seule adresse pour la feuille de la pièce et
 * l'assistant (sa règle du 24 décembre 2026 : *« Il faut pouvoir faire marche
 * arrière à chaque fois »*).
 */
export function visionneuseDeLaFactureRecue(fichier: string, titre: string): string {
  return adresseDeLaVisionneuse(`${fichier}/pdf`, { surtitre: "Facture", titre });
}

/**
 * Un papier d'un véhicule (carte grise, assurance, contrôle), dans la
 * visionneuse : son PDF comme sa photo, par la route `…/pdf` qui sert le même
 * fichier que sa voisine. Ouvert dans Safari, il n'avait pas la flèche de
 * l'appli (sa règle du 24 décembre 2026 : *« Il faut pouvoir faire marche
 * arrière à chaque fois »*). Une seule adresse pour la liste, la fiche du
 * véhicule et l'assistant.
 */
export function visionneuseDuPapierDuVehicule(papier: { vehiculeId: string; nature: NatureDocumentVehicule; vehicule: string }): string {
  return adresseDeLaVisionneuse(`/reglages/vehicules/${papier.vehiculeId}/document/${papier.nature}/pdf`, {
    surtitre: NOM_DOCUMENT_VEHICULE[papier.nature],
    titre: papier.vehicule,
  });
}

/**
 * Ce que la visionneuse accepte de peindre, ou `null`.
 *
 * **Uniquement une adresse de CE site, qui sert un PDF** (ou la photo d'un
 * document reçu, que la route du devis fournisseur sert au même chemin `/pdf`
 * et que la visionneuse peint seule, `VisionneusePdf.tsx`). Le paramètre arrive
 * de l'adresse, donc de n'importe qui : une adresse absolue (`https://…`) ou
 * protocolaire (`//…`) ferait charger un document étranger dans un écran qui
 * porte le nom de l'application ; une page HTML ferait rougir pdf.js sans
 * dire pourquoi. Les routes PDF du dépôt se terminent toutes par `/pdf`
 * (`api/devis/[id]/pdf`, `api/factures/[id]/pdf`, `api/chantiers/[id]/fiche/pdf`…),
 * et c'est ce trait qu'on exige.
 */
export function fichierAccepteParLaVisionneuse(fichier: string | undefined): string | null {
  if (!fichier || !fichier.startsWith("/") || fichier.startsWith("//")) return null;
  const [chemin] = fichier.split("?");
  if (!chemin.endsWith("/pdf")) return null;
  // Aucun retour arrière dans le chemin : `/api/../x/pdf` remonterait ailleurs.
  if (chemin.split("/").includes("..")) return null;
  return fichier;
}

/**
 * L'inverse : le fichier qu'une adresse de visionneuse demande, ou `null` si
 * ce n'en est pas une. Les suites s'en servent pour aller chercher le PDF
 * derrière « Aperçu du PDF » sans recopier la forme de l'adresse.
 */
export function fichierDemandeALaVisionneuse(adresse: string): string | null {
  const [chemin, requete = ""] = adresse.split("?");
  if (chemin !== CHEMIN_VISIONNEUSE) return null;
  return fichierAccepteParLaVisionneuse(new URLSearchParams(requete).get("fichier") ?? undefined);
}
