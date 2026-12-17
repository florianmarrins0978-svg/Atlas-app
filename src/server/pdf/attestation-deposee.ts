import { PDFDocument, PDFName } from "pdf-lib";

const NE_S_OUVRE_PAS = "Ce PDF ne s'ouvre pas. Déposez-en une autre copie, ou une photo.";

/**
 * L'ATTESTATION DÉPOSÉE EN PDF : la vérifier avant de la ranger, et la
 * NETTOYER avant de la joindre.
 *
 * Elle part chez chaque client, dans chaque devis et chaque facture (son choix
 * A du 5 octobre 2026). Trois refus, dits pendant qu'il peut encore choisir un
 * autre fichier, plutôt que découverts au moment d'envoyer :
 *
 * | | |
 * |---|---|
 * | ce n'est pas un PDF | le type annoncé par le navigateur ne prouve rien : on lit l'en-tête |
 * | il est coupé en route | ce qui en reste passerait pour lui (voir `refusDuPdfDepose`) |
 * | il est protégé par un mot de passe | ses pages ne se recopient pas |
 * | il a plus de quatre pages | ce n'est plus une attestation, et chaque devis gonflerait d'autant |
 */
/**
 * `pagesMax` : le plafond de pages, **que chaque dépôt donne lui-même**.
 * `ATTESTATION_MAX_PAGES` pour l'attestation ; **`null` pour un document qui
 * ne se mesure pas en pages** : le bilan du comptable en compte vingt à
 * soixante (24 octobre 2026), un devis de fournisseur cinq (16 décembre 2026).
 * Le plafond de l'attestation était la valeur d'office, et les deux étaient
 * refusés comme des attestations : sans valeur d'office, un dépôt neuf ne
 * l'hérite plus sans le dire. La taille du fichier, elle, reste bornée à
 * l'entrée (`verifierTailleFichier`).
 */
export async function refusDuPdfDepose(octets: Uint8Array, pagesMax: number | null): Promise<string | null> {
  const entete = new TextDecoder().decode(octets.slice(0, 5));
  if (entete !== "%PDF-") return "Ce fichier n'est pas un PDF lisible.";
  // **Un PDF entier finit par `%%EOF`**, et les lecteurs le cherchent dans son
  // dernier kilo-octet. Un fichier coupé en route (un envoi interrompu, une
  // copie abîmée) l'a perdu. pdf-lib, depuis sa reprise (`ARCHITECTURE.md`
  // §723), répare ce qu'il peut et rend ce qui reste : une attestation de deux
  // pages coupée à moitié passait avec une seule, et partait ainsi chez chaque
  // client. L'ancienne version la refusait par hasard, deux fois sur trois ;
  // ici, c'est la règle.
  if (!new TextDecoder("latin1").decode(octets.subarray(-1024)).includes("%%EOF")) return NE_S_OUVRE_PAS;
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(octets, { updateMetadata: false });
  } catch (err) {
    const chiffre = err instanceof Error && /encrypt/i.test(err.message);
    return chiffre
      ? "Ce PDF est protégé par un mot de passe. Déposez-en une copie sans protection, ou une photo."
      : NE_S_OUVRE_PAS;
  }
  const pages = doc.getPageCount();
  if (pages === 0) return "Ce PDF n'a aucune page.";
  if (pagesMax !== null && pages > pagesMax) {
    return `Ce PDF a ${pages} pages : une attestation en tient une ou deux. Déposez-la seule.`;
  }
  return null;
}

/**
 * Ce qui est recopié d'une page déposée : son dessin, rien d'autre.
 *
 * **Les annotations partent**, et c'est délibéré : liens, champs, actions
 * qu'un lecteur de PDF exécute au clic. Un fichier venu d'ailleurs ne doit pas
 * faire porter à un devis d'Atlas un lien ou une action que personne n'a vus
 * en le déposant.
 */
export function sansAnnotations(page: { node: { delete(nom: PDFName): void } }): void {
  page.node.delete(PDFName.of("Annots"));
}
