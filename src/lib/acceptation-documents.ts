/**
 * La phrase qui dit ce que vaut le bouton « Accepter » — planche du 17 octobre
 * 2026 (`appli/documents-legaux-un-geste.html`), sur le modèle d'Apple.
 *
 * **Une seule fonction pour l'écran et pour la preuve** : l'écran l'affiche,
 * l'action la recalcule depuis la liste du SERVEUR et l'enregistre avec chaque
 * acceptation. Deux rédactions finiraient par diverger, et la preuve dirait
 * une autre phrase que celle qu'il a lue (`CLAUDE.md` §3).
 */
export function phraseDAcceptation(nombreDeDocuments: number): string {
  const lesquels =
    nombreDeDocuments === 1
      ? "le document ci-dessous"
      : nombreDeDocuments === 2
        ? "les deux documents ci-dessous"
        : `les ${nombreDeDocuments} documents ci-dessous`;
  return `En touchant « Accepter », vous acceptez ${lesquels}.`;
}

/**
 * Ce qu'il a lu est-il exactement ce qu'on lui fait accepter ?
 *
 * Entre l'affichage et le geste, une version peut être publiée. Accepter alors
 * la liste du serveur engagerait un texte qu'il n'a jamais vu ; accepter celle
 * du navigateur laisserait le formulaire décider du périmètre. On refuse, et il
 * relit.
 */
export function memesDocuments(affiches: readonly string[], attendus: readonly string[]): boolean {
  if (affiches.length !== attendus.length) return false;
  const a = new Set(affiches);
  return a.size === attendus.length && attendus.every((id) => a.has(id));
}

/**
 * LE PRÉAVIS DE L'ARTICLE 15 — une nouvelle version est notifiée au moins
 * trente jours avant de s'imposer, et il peut résilier sans frais d'ici là.
 *
 * Avant le 18 octobre 2026, la version publiée bloquait l'application le jour
 * même : la promesse du contrat n'était tenue par rien. Pendant le préavis, la
 * version qu'il a acceptée reste celle qui vaut ; le jour venu, la nouvelle
 * est exigée. Un nouvel inscrit, lui, n'a rien accepté avant : il accepte la
 * dernière tout de suite.
 *
 * `enVigueurLe` absent : la version s'impose dès sa publication, comme celles
 * publiées avant cette règle.
 */
export function exigeeMaintenant(enVigueurLe: Date | null, aAccepteUnePrecedente: boolean, maintenant: Date): boolean {
  if (!aAccepteUnePrecedente || !enVigueurLe) return true;
  return maintenant.getTime() >= enVigueurLe.getTime();
}

/** Le préavis de l'article 15 : trente jours entre la notification et l'entrée en vigueur. */
export const JOURS_DE_PREAVIS = 30;

/**
 * LE PRÉAVIS NOTIFIÉ — l'article 15 promet une notification « par un moyen
 * durable » au moins trente jours avant (contre-audit des CGU, 1er décembre
 * 2026). Jusque-là rien ne partait : `exigeeMaintenant` tenait le délai, mais
 * le patron ne découvrait la version que le jour où elle s'imposait.
 *
 * Le prévenu est celui que la version attend : il a accepté une précédente, pas
 * celle-ci, et elle n'est pas encore en vigueur. Une seule fois.
 */
export function aPrevenirDuPreavis(
  p: { enVigueurLe: Date | null; aAccepteUnePrecedente: boolean; aAccepteCelleCi: boolean; dejaPrevenu: boolean },
  maintenant: Date
): boolean {
  if (!p.enVigueurLe || !p.aAccepteUnePrecedente || p.aAccepteCelleCi || p.dejaPrevenu) return false;
  return maintenant.getTime() < p.enVigueurLe.getTime();
}

/**
 * Le préavis tient-il ses trente jours ? Une version publiée tard (déployée
 * après la date prévue) laisse moins de temps que le contrat ne le promet : on
 * prévient quand même, et cela se DIT au journal, pour que la date d'entrée en
 * vigueur soit repoussée plutôt que le contrat enfreint en silence.
 */
export function preavisTropCourt(prevenuLe: Date, enVigueurLe: Date): boolean {
  return enVigueurLe.getTime() - prevenuLe.getTime() < JOURS_DE_PREAVIS * 24 * 60 * 60 * 1000;
}

/** « 4 janvier 2027 », à l'heure de Paris. */
function jourEnMots(d: Date): string {
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
}

/** L'E-MAIL DU PRÉAVIS — le document, la date, et ce qu'il peut faire d'ici là. */
export function courrielDePreavis(p: { titre: string; enVigueurLe: Date }): { objet: string; texte: string } {
  const jour = jourEnMots(p.enVigueurLe);
  return {
    objet: `Une nouvelle version de vos ${p.titre.toLowerCase()} le ${jour}`,
    texte:
      `Une nouvelle version des ${p.titre} de Cause entre en vigueur le ${jour}.\n\n` +
      "Elle vous sera présentée à votre connexion ce jour-là. En cas de refus, votre abonnement est résilié " +
      "et la part non utilisée de la période en cours vous est remboursée.",
  };
}

