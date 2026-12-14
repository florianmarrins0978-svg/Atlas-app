import { adresseEnvoyable, adresseNormalisee } from "@/lib/donner-un-acces";
import { jourComplet, jourEnMots } from "@/lib/pour-mon-comptable";

/**
 * L'ACCÈS PERMANENT DU COMPTABLE — les règles, sans base ni écran.
 *
 * Sa demande du 14 décembre 2026, *« Tu peux coder la planche aussi »*
 * (`appli/soignee/comptable-acces.html`). Le patron invite son comptable par
 * son e-mail ; elle entre avec un code reçu par e-mail, à chaque connexion, et
 * trouve tous ses clients au même endroit. Elle lit et télécharge, rien ne se
 * modifie.
 *
 * Le code lui-même suit les règles de `code-verification.ts` (six chiffres, un
 * quart d'heure, cinq essais, trois envois) : elles ne sont pas redites ici.
 */

/**
 * Trois personnes au plus par entreprise : la comptable, l'expert-comptable, et
 * une de plus pour un changement de cabinet. Au-delà, chaque invitation est un
 * e-mail qui part vers une adresse qu'on ne connaît pas : une borne, pas un tarif.
 */
export const ACCES_COMPTABLES_MAX = 3;

/**
 * **Sa décision du 14 décembre 2026 : elle reste connectée « tout le temps,
 * sans limite ».** La session n'a pas d'échéance en base ; c'est le navigateur
 * qui en pose une, 400 jours au plus pour un cookie. Il se renouvelle à chaque
 * fichier qu'elle télécharge : tant qu'elle vient, elle ne retape rien.
 * Retirer l'accès coupe à l'instant, et c'est cela qui protège.
 */
export const DUREE_DU_COOKIE_COMPTABLE_S = 400 * 24 * 60 * 60;

export const NOM_COMPTABLE_MAX = 120;

/** Ce qui se télécharge d'un dossier arrêté, et rien d'autre. */
export const FORMES_DU_DOSSIER = ["pdf", "excel", "fec"] as const;
export type FormeDuDossier = (typeof FORMES_DU_DOSSIER)[number];

export function estFormeDuDossier(valeur: string): valeur is FormeDuDossier {
  return (FORMES_DU_DOSSIER as readonly string[]).includes(valeur);
}

/** L'adresse tapée à la connexion, telle qu'elle se cherche en base ; `null` si elle ne peut pas en être une. */
export function adresseDeConnexion(saisie: unknown): string | null {
  if (typeof saisie !== "string" || !adresseEnvoyable(saisie)) return null;
  return adresseNormalisee(saisie);
}

export type Invitation = { email: string; nom: string };

/**
 * L'invitation tapée par le patron, relue. `vivants` : les adresses qui ont
 * déjà un accès dans son entreprise (retirées exclues).
 */
export function lireLInvitation(
  brut: { email: unknown; nom: unknown },
  vivants: readonly string[]
): { ok: true; valeur: Invitation } | { ok: false; raison: string } {
  const email = adresseDeConnexion(brut.email);
  if (!email) return { ok: false, raison: "Cette adresse e-mail ne semble pas complète." };
  const nom = typeof brut.nom === "string" ? brut.nom.trim().replace(/\s+/g, " ") : "";
  if (!nom) return { ok: false, raison: "Son nom manque." };
  if (nom.length > NOM_COMPTABLE_MAX) return { ok: false, raison: "Ce nom est trop long." };
  if (vivants.includes(email)) return { ok: false, raison: "Cette personne est déjà invitée." };
  if (vivants.length >= ACCES_COMPTABLES_MAX) return { ok: false, raison: "Trois personnes ont déjà accès. Retirez-en une d’abord." };
  return { ok: true, valeur: { email, nom } };
}

export type PersonneInvitee = { nom: string; email: string; inviteLe: Date; premiereConnexion: Date | null };

/** La ligne sous le titre de l'écran « Votre comptable ». */
export function situationDesAcces(personnes: readonly Pick<PersonneInvitee, "premiereConnexion">[]): string {
  if (!personnes.length) return "Aucun accès pour l’instant.";
  const ouverts = personnes.filter((p) => p.premiereConnexion).length;
  if (!ouverts) return "En attente de sa première connexion.";
  return ouverts > 1 ? `${ouverts} personnes ont accès.` : "Une personne a accès.";
}

/** La ligne de la porte, sous « Votre comptable », sur l'écran Pour mon comptable. */
export function porteDuComptable(personnes: readonly Pick<PersonneInvitee, "nom" | "premiereConnexion">[]): string {
  if (!personnes.length) return "Aucun accès";
  const ouverts = personnes.filter((p) => p.premiereConnexion);
  if (!ouverts.length) return "Invitation envoyée";
  return ouverts.length > 1 ? `${ouverts.length} personnes ont accès` : `${ouverts[0].nom} a accès`;
}

/** L'étiquette d'une personne : verte une fois entrée, ambre tant qu'elle ne l'est pas. */
export function etatDeLaPersonne(p: Pick<PersonneInvitee, "inviteLe" | "premiereConnexion">, jour: (d: Date) => string): { ton: "vert" | "ambre"; texte: string; ouvert: boolean } {
  return p.premiereConnexion
    ? { ton: "vert", texte: `Accès ouvert le ${jourEnMots(jour(p.premiereConnexion))}`, ouvert: true }
    : { ton: "ambre", texte: `Invitation envoyée le ${jourEnMots(jour(p.inviteLe))}`, ouvert: false };
}

/**
 * L'e-mail d'invitation. **Aucun lien qui ouvre quoi que ce soit** : il mène à
 * la page de connexion, où il faut encore le code. Un e-mail transféré ou lu
 * par-dessus l'épaule ne donne donc rien.
 *
 * Une espace insécable avant « : » et « ? » : sa capture du 14 décembre
 * montrait « : rien » seul en début de ligne. Et rien à taper : le lien porte
 * déjà son adresse jusque dans la case de la page.
 */
export function courrielDInvitation(d: { entreprise: string; adresse: string }): { objet: string; texte: string } {
  return {
    objet: `${d.entreprise} vous donne accès à ses dossiers sur Cause`,
    texte:
      `${d.entreprise} vous invite à lire ses dossiers comptables sur Cause\u00a0: ses dossiers arrêtés, en PDF, Excel et FEC.\n\n` +
      `Pour entrer\u00a0: ${d.adresse}\n` +
      `Appuyez sur «\u00a0Recevoir un code\u00a0», il arrive par e-mail. Aucun mot de passe.\n\n` +
      `Vous ne connaissez pas ${d.entreprise}\u00a0? Ignorez ce message\u00a0: rien ne s'ouvre sans le code.`,
  };
}

export function courrielDuCodeComptable(code: string): { objet: string; texte: string } {
  return {
    objet: `Votre code Cause\u00a0: ${code}`,
    texte: `Votre code\u00a0: ${code}\n\nIl vaut un quart d'heure. Si vous n'avez pas demandé à entrer sur Cause, ignorez ce message.`,
  };
}

/** « Du 1ᵉʳ novembre 2026 au 30 novembre 2026 » : le nom d'un dossier, comme dans Mes dossiers justifiés. */
export function periodeDuDossier(d: { du: string; au: string }): string {
  return `Du ${jourComplet(d.du)} au ${jourComplet(d.au)}`;
}

/** La ligne sous le nom d'un client, dans la liste du comptable. */
export function situationDuClient(c: { dossiers: number; dernierAu: string | null }): string {
  if (!c.dossiers || !c.dernierAu) return "Aucun dossier arrêté pour l’instant.";
  const combien = c.dossiers > 1 ? `${c.dossiers} dossiers` : "Un dossier";
  return `${combien}, le dernier jusqu’au ${jourComplet(c.dernierAu)}.`;
}

/** À partir de combien de clients la recherche paraît : en dessous, elle n'aide pas à trouver. */
export const CLIENTS_AVANT_RECHERCHE = 6;

function pourChercher(texte: string): string {
  return texte.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("fr-FR").trim();
}

/** Les clients dont le nom contient la saisie, accents et capitales ignorés. */
export function clientsTrouves<T extends { entreprise: string }>(clients: readonly T[], saisie: string): T[] {
  const q = pourChercher(saisie);
  return q ? clients.filter((c) => pourChercher(c.entreprise).includes(q)) : [...clients];
}
