// LA CLÉ D'UN FICHIER RANGÉ : sa forme, et à qui elle appartient. Une règle,
// pour les deux stockages et pour tous ceux qui la vérifient.
//
// ─────────────────────────────────────────────────────────────────────────────
// **CE QUI L'A RENDUE NÉCESSAIRE, le 16 décembre 2026.** Sa plainte : *« j'ai
// essayé de scanner un ticket de gasoil, ça ne fonctionne plus »*, depuis le
// passage sur Scaleway.
//
// Chaque stockage fabriquait sa clé à sa façon. Le local rendait
// `entreprises/<id>/tickets/<uuid>.jpg` ; le S3, qui ne sert qu'en production,
// remplaçait les `/` du dossier par des `_` et rendait
// `entreprises_<id>_tickets/<uuid>.jpg`. Quatre écrans vérifiaient ensuite à
// la main que la clé reçue était bien de leur entreprise, chacun avec son
// `startsWith`, sur la forme du local : le ticket lu par l'IA, le papier de
// véhicule, la facture faite ailleurs étaient rangés, puis refusés à
// l'enregistrement. Et l'un des quatre oubliait le `..` que les trois autres
// refusaient.
//
// Ici vit donc la forme de la clé, une fois, et la question « cette clé
// est-elle dans ce dossier ? », une fois. Les stockages fabriquent avec la
// première ; les écrans vérifient avec la seconde, sur le MÊME dossier que
// celui où ils ont rangé.
//
// **Un dossier qui sort du rangement est refusé, jamais assaini.** L'ancien
// S3 réécrivait en silence `../..` en `__/__` : la clé partait ailleurs que là
// où l'appelant la croyait, et rien ne le disait. Le local refusait déjà.
// ─────────────────────────────────────────────────────────────────────────────

/** Un morceau de dossier : lettres, chiffres, `.`, `_`, `-`, jamais `.` ni `..` seuls. */
const SEGMENT = /^[A-Za-z0-9_.-]{1,100}$/;

/** Le nom du fichier au bout de la clé : un mot sûr, puis son extension. */
const NOM = /^[A-Za-z0-9_-]{1,100}(\.[A-Za-z0-9]{1,8})?$/;

const EXTENSION = /^(\.[A-Za-z0-9]{1,8})?$/;

/** Le message que les deux stockages lèvent, et que leurs suites attendent. */
export const HORS_DU_RANGEMENT = "Clé de stockage hors du dossier de stockage, refusée.";

function dossierSur(dossier: string): boolean {
  return dossier.split("/").every((s) => SEGMENT.test(s) && s !== "." && s !== "..");
}

/**
 * La clé d'un objet neuf : `<dossier>/<nom><extension>`. Le nom vient de
 * l'appelant (un identifiant tiré au sort), pour que la règle reste pure.
 * Lève sur un dossier, un nom ou une extension qui pourrait sortir du
 * rangement : ils sont tous fabriqués par le serveur, un refus dit un défaut.
 */
export function cleDeStockage(dossier: string, nom: string, extension: string): string {
  if (!dossierSur(dossier) || !EXTENSION.test(extension) || !NOM.test(nom + extension)) {
    throw new Error(HORS_DU_RANGEMENT);
  }
  return `${dossier}/${nom}${extension}`;
}

/**
 * **Cette clé a-t-elle été rangée dans CE dossier ?** C'est la seule question
 * qu'un écran pose à une clé revenue du navigateur, et la seule réponse qui
 * fasse foi : le dossier porte l'entreprise, donc il tranche.
 *
 * Directement dedans, pas plus bas : `entreprises/A/tickets/x/y.jpg` n'est pas
 * un ticket de A.
 */
export function cleDuDossier(cle: unknown, dossier: string): cle is string {
  if (typeof cle !== "string" || !dossierSur(dossier)) return false;
  if (!cle.startsWith(`${dossier}/`)) return false;
  return NOM.test(cle.slice(dossier.length + 1));
}
