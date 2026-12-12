import { DICTER_LA_FORME } from "./forme-dictee";

/**
 * COMMENT UNE DICTÉE DEVIENT UN LIBELLÉ DE DEVIS, dit UNE fois aux deux dictées.
 *
 * Sa demande du 8 décembre 2026 : *« si l'utilisateur fait une phrase pas très
 * jolie, pas très professionnelle, que tu la corriges en lui rédigeant une
 * phrase qui fait professionnelle »*. La règle vivait dans la seule dictée
 * faite depuis le devis (`retouches-devis-service.ts`) ; la dictée d'un
 * chantier neuf (`extraction-service.ts`) n'en avait pas. Les deux lisent
 * désormais ce texte, comme elles lisent `METIER_ATLAS`
 * (`scripts/test-rediger-un-libelle.ts`).
 *
 * **Ce qu'il dicte de ponctuation et de mise en forme** (« deux points », « à
 * la ligne », « en gras », « police 20 ») est un ordre, jamais du texte : sa
 * capture du 12 décembre 2026, « Remise en état de point ». La règle vit dans
 * `forme-dictee.ts`, avec la fonction qui relit ce que le modèle en écrit.
 *
 * **Rédiger n'est pas inventer** (`docs/AGENT.md` §3) : la tournure change, le
 * sens non. Un mot technique qu'il n'a pas dit ne s'ajoute pas.
 */
export const REDIGER_UN_LIBELLE = `Rédiger les libellés, c'est ce qui sépare un devis d'une transcription :
- Un "libelle" est un LIBELLÉ DE DEVIS, pas la phrase qu'il a prononcée : un groupe nominal court,
  en français correct, tel qu'un artisan l'écrit sur un document qui part chez un client.
  « j'aimerais tailler ma haie » → "Taille de haie"
  « couper les inflorescences des hortensias » → "Taille des inflorescences d'hortensias"
  « et tondre la pelouse je crois » → "Tonte de la pelouse"
  « faut virer l'olivier qu'est crevé » → "Arrachage d'un olivier mort"
  Pas de « je », pas de verbe conjugué, pas d'hésitation, pas de familiarité, pas de point final ;
  l'orthographe corrigée, une majuscule au début.
  Ni tiret ni point médian au milieu d'un libellé, rien que des phrases normales :
  « Taille de haie, façade et retour ».
- N'ajoute rien qu'il n'a pas dit : la tournure devient professionnelle, le sens reste le sien.
  Pas de mot technique de plus, pas de précision devinée. « on coupe les branches qui gênent »
  devient "Coupe des branches gênantes", jamais une technique qu'il n'a pas nommée.
${DICTER_LA_FORME}`;
