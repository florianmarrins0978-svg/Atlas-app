import { jourIso } from "./jour";

/**
 * Le nom sous lequel la sauvegarde arrive sur le téléphone du patron.
 *
 * **Une seule fonction, pour l'écran ET pour le serveur.** Le serveur l'annonce
 * dans `Content-Disposition`, et le bouton le garde en repli
 * (`BoutonTelecharger.tsx`).
 * Deux implémentations finiraient par diverger, et un fichier qui ne porte pas
 * le nom annoncé est pire qu'un fichier sans nom (`CLAUDE.md` §3).
 *
 * **Pourquoi l'écran doit le connaître.** Le 7 août 2026, le patron a touché
 * « Télécharger mes données » depuis un iPhone : Safari lui a proposé un fichier
 * nommé **`reglages`**, sans extension — le nom de la PAGE. L'archive était
 * pourtant complète et l'en-tête du serveur correct. Un attribut `download` vide
 * laisse Safari se rabattre sur le document courant ; le fichier arrive alors
 * dans Fichiers sans extension, donc impossible à ouvrir. Une sauvegarde qui ne
 * s'ouvre pas ne sauvegarde rien.
 */
export function nomFichierSauvegarde(nomEntreprise: string, quand: Date): string {
  // Le jour chez lui : à minuit et demie, Greenwich dit encore la veille.
  const jour = jourIso(quand);
  // **La marque une fois** (sa capture du 7 décembre 2026 : « atlas-cause-… »,
  // *« c'est Cause, la marque »*). Une entreprise qui porte déjà le nom de
  // l'appli, la sienne d'abord, recevrait sinon « cause-cause-… ».
  const nom = partieDeNom(nomEntreprise);
  const debut = nom === "cause" || nom.startsWith("cause-") ? nom : `cause-${nom}`;
  return `${debut}-${jour}.zip`;
}

/**
 * Nom de fichier lisible, et sûr partout — un accent ou une apostrophe dans le
 * nom de la société suffirait à faire arriver l'archive sous un nom illisible.
 * Vide quand le texte n'a ni lettre ni chiffre : à l'appelant de dire quoi
 * mettre. Les pièces du .zip du comptable se nomment par lui
 * (« ticket-2026-11-03-leroy-merlin.jpg », `zip-du-dossier.ts`).
 */
export function enTirets(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .toLowerCase()
    .slice(0, 40)
    // Coupé à quarante, il finirait parfois sur un tiret : « leroy-.jpg ».
    .replace(/^-+|-+$/g, "");
}

function partieDeNom(texte: string): string {
  return enTirets(texte) || "entreprise";
}
