import { sirenDe } from "./facture-x";

/**
 * L'ADRESSE ÉLECTRONIQUE DU CLIENT (BT-49), CHOISIE DANS L'ANNUAIRE.
 *
 * **Sa décision du 26 décembre 2026 (A)** : l'adresse où la facture
 * électronique arrive chez le client se lit dans l'annuaire de la réforme, à
 * partir de son SIRET, sans case à l'écran. La règle BR-FR-12 de la norme
 * XP Z12-012 l'exige sur toute facture qui passe par une plateforme.
 *
 * **Quelle ligne** : l'annuaire range une entreprise par SIREN, par
 * établissement (SIRET), par code de routage ou par suffixe. Une facture qui ne
 * porte ni code de routage ni suffixe va à la ligne de l'établissement facturé
 * s'il en a une, sinon à celle de l'entreprise. Un suffixe ou un code de
 * routage, c'est le client qui le donne pour un usage à lui : on ne le devine
 * pas. Seule une ligne active (« Enabled ») reçoit ; une ligne « Upcoming »
 * n'est pas encore reliée à sa plateforme.
 *
 * **Rien ne s'invente** (`docs/AGENT.md` §3) : sans ligne active, la réponse
 * est `null`, et c'est l'appelant qui le dit au patron.
 */

export type LigneDeLAnnuaire = {
  adresse: string | null;
  siren: string | null;
  siret: string | null;
  suffixe: string | null;
  codeDeRoutage: string | null;
  statut: string | null;
};

const vide = (v: string | null) => !(v ?? "").trim();

export function adresseDuClientDansLAnnuaire(lignes: readonly LigneDeLAnnuaire[], siretDuClient: string | null): string | null {
  const siren = sirenDe(siretDuClient);
  if (!siren) return null;
  const siret = (siretDuClient ?? "").replace(/\D/g, "");
  const recevables = lignes.filter(
    (l) => l.statut === "Enabled" && l.siren === siren && vide(l.suffixe) && vide(l.codeDeRoutage) && !vide(l.adresse)
  );
  const etablissement = siret.length === 14 ? recevables.find((l) => l.siret === siret) : undefined;
  const entreprise = recevables.find((l) => vide(l.siret));
  return (etablissement ?? entreprise)?.adresse?.trim() ?? null;
}
