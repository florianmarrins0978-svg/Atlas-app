import { EDITEUR } from "./attestation-caisse";
import { plusDesMois } from "./changement-de-formule";
import { ajouterJours, versJourIso } from "./disponibilites";
import { enListe } from "./en-liste";
import type { AttenteDeLaFactureCause } from "./facture-atlas";
import { jourEtMois } from "./jour";
import { siretLu } from "./siren";

/**
 * LES RELANCES DE LA FACTURE CAUSE QUI ATTEND — sa réponse du 28 décembre
 * 2026, *« Je choisis à et à »*, la A de `appli/soignee/factures-cause.html` :
 * un e-mail trois jours après le paiement, puis une semaine plus tard, puis le
 * même jour de chaque mois, tant qu'elle attend le SIRET ou l'adresse de
 * l'artisan. Le registre, lui, se redemande chaque heure sans e-mail
 * (`redemanderLeRegistrePourLaFile`) ; et s'il répond qu'il ne connaît pas
 * le SIRET, un seul e-mail le dit.
 *
 * **Le calendrier part du plus ancien paiement qui attend** : une entreprise
 * reçoit une relance, pas une par mois payé, et l'e-mail nomme ce paiement.
 */

/** Ce que l'artisan peut taper dans Mon entreprise pour qu'elle parte. */
export type CeQuiManque = "siret" | "adresse";

/** Le jour, `AAAA-MM-JJ`, plus `n` jours ou `n` mois, pris à midi : un fuseau ne le fait pas glisser (`versJourIso`). */
const aMidi = (jour: string) => new Date(`${jour}T12:00:00Z`);
const plusDesJours = (jour: string, n: number) => versJourIso(ajouterJours(aMidi(jour), n));
const plusLesMois = (jour: string, n: number) => versJourIso(plusDesMois(aMidi(jour), n));

/** Les jours où une relance part, du paiement jusqu'à `jusquAu` compris. */
export function joursDesRelances(payeeLe: string, jusquAu: string): string[] {
  const jours = [plusDesJours(payeeLe, 3), plusDesJours(payeeLe, 10)];
  for (let n = 1; plusLesMois(payeeLe, n) <= jusquAu; n++) jours.push(plusLesMois(payeeLe, n));
  return jours.filter((j) => j <= jusquAu);
}

/**
 * La relance à envoyer aujourd'hui, ou `null`. **Une seule, celle du dernier
 * jour passé** : un réveil manqué n'envoie pas deux e-mails d'un coup, et la
 * relance d'un jour déjà parti (`parties`, ses clés) ne repart pas.
 */
export function relanceDuJour(o: {
  payeeLe: string;
  attend: readonly AttenteDeLaFactureCause[];
  parties: readonly string[];
  aujourdHui: string;
}): { cle: string; manque: CeQuiManque[] } | null {
  const manque = o.attend.filter((a): a is CeQuiManque => a === "siret" || a === "adresse");
  const jour = joursDesRelances(o.payeeLe, o.aujourdHui).at(-1);
  if (manque.length === 0 || !jour) return null;
  const cle = `manque:${jour}`;
  return o.parties.includes(cle) ? null : { cle, manque };
}

/**
 * Ce que le registre a répondu qui la bloque : il ne connaît pas ce SIRET, ou
 * le connaît fermé. Dans les deux cas le drapeau reste levé et la facture
 * attendrait sans fin ; un e-mail le dit, une seule fois par numéro et par
 * réponse.
 */
export type RegistreQuiBloque = "inconnu" | "ferme";

/** La clé de cet e-mail : un par réponse et par numéro, quelle que soit son écriture. */
export const cleDuRegistre = (etat: RegistreQuiBloque, siret: string) => `registre-${etat}:${siret.replace(/\D/g, "")}`;

/**
 * Ce que le registre a dit du SIRET qu'elle porte aujourd'hui, lu dans l'e-mail
 * qui le lui a dit (revue du neuvième temps, trouvaille 6) : l'écran de
 * l'éditeur dit alors ce qu'elle attend vraiment, un autre numéro. Rien quand
 * aucun e-mail n'est parti pour ce numéro : corrigé, le neuf est redemandé.
 */
export function ceQueDitLeRegistre(clesDansLOrdre: readonly string[], siret: string | null): RegistreQuiBloque | null {
  if (!siret) return null;
  // Les clés dans l'ordre de leur envoi : sa dernière réponse sur ce numéro fait foi.
  for (const cle of [...clesDansLOrdre].reverse()) {
    for (const etat of ["inconnu", "ferme"] as const) if (cle === cleDuRegistre(etat, siret)) return etat;
  }
  return null;
}

const bonjour = (prenom: string | null) => (prenom?.trim() ? `Bonjour ${prenom.trim()},` : "Bonjour,");
const SIGNATURE = `${EDITEUR.prenom}, pour ${EDITEUR.logiciel}`;
const MOTS: Record<CeQuiManque, string> = { siret: "votre SIRET", adresse: "votre adresse" };

/** L'e-mail de la relance, tel que la planche l'a dessiné. */
export function courrielDeLaRelance(o: { prenom: string | null; payeeLe: string; manque: readonly CeQuiManque[]; lien: string }): {
  objet: string;
  texte: string;
} {
  const quoi = enListe(o.manque.map((m) => MOTS[m]));
  return {
    objet: `Votre facture Cause attend ${quoi}`,
    texte: [
      bonjour(o.prenom),
      `Votre abonnement Cause du ${jourEtMois(o.payeeLe)} est payé. Sa facture attend ${quoi} pour partir.`,
      `Ouvrir Mon entreprise : ${o.lien}`,
      SIGNATURE,
    ].join("\n\n"),
  };
}

/**
 * L'e-mail du registre qui ne connaît pas le SIRET tapé, ou le dit fermé.
 *
 * Le SIRET s'y écrit par groupes, comme sur la planche choisie et partout où
 * il s'imprime (`siretLu`). Un SIRET tapé a toujours ses quatorze chiffres
 * (`siretBienForme`, à l'enregistrement de Mon entreprise) : un autre ne peut
 * pas arriver ici, et s'il arrive, la panne se dit plutôt qu'un e-mail qui
 * cite un numéro tronqué.
 */
export function courrielDuRegistre(o: { prenom: string | null; etat: RegistreQuiBloque; siret: string; lien: string }): { objet: string; texte: string } {
  const inconnu = o.etat === "inconnu";
  const siret = siretLu(o.siret);
  if (!siret) throw new Error(`Le registre a jugé un SIRET qui n'a pas quatorze chiffres : « ${o.siret} »`);
  return {
    objet: inconnu ? "Le registre ne connaît pas votre SIRET" : "Le registre dit votre SIRET fermé",
    texte: [
      bonjour(o.prenom),
      inconnu
        ? `Le registre des entreprises ne connaît pas le SIRET ${siret}. Votre facture Cause l'attend.`
        : `Le registre des entreprises dit fermé l'établissement du SIRET ${siret}. Votre facture Cause attend celui de votre établissement ouvert.`,
      `Vérifier dans Mon entreprise : ${o.lien}`,
      SIGNATURE,
    ].join("\n\n"),
  };
}
