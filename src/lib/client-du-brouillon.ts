// LE CLIENT QU'UNE FACTURE EN BROUILLON EMPORTERA : ce qu'elle porte, complété
// par ce que la fiche du client dit aujourd'hui.
//
// **L'adresse, depuis le 3 octobre 2026** (`ARCHITECTURE.md` §443) : c'est une
// mention obligatoire (242 nonies A, I-1°), et le refus d'émettre l'envoie la
// compléter sur la fiche. Sans reprise, la facture gardait le vide figé à sa
// création et le refus ne se levait jamais. Ce qui était rempli ne bouge pas :
// c'est ce que le devis portait.
//
// **« Entreprise » et le SIRET, depuis le 26 décembre 2026** : la case du SIRET
// n'apparaît sur la fiche qu'une fois « Entreprise » touché (`casesDuClient`),
// souvent après la facture créée. La pièce partait sans, et sa Factur-X sans
// l'identifiant de l'acheteur (`scripts/test-facture-x-de-l-ecran-e2e.ts`).
//
// **Règle pure** : le dépôt l'écrit dans le brouillon, et tout ce qui lit la
// facture (son écran, son aperçu, l'émission, la case des services à la
// personne) lit la même chose.

import type { CiviliteClient } from "./civilite";

/** Ce qu'une facture porte de son client. */
export type ClientDeLaFacture = {
  clientAdresse: string | null;
  adresseChantier: string | null;
  clientCivilite: CiviliteClient | null;
  clientSiret: string | null;
};

/** Ce que sa fiche (et celle de son chantier) en dit aujourd'hui. */
export type FicheDuClient = {
  adresse: string | null;
  adresseChantier: string | null;
  civilite: CiviliteClient | null;
  siret: string | null;
};

const rempli = (v: string | null): v is string => Boolean(v?.trim());

/**
 * Ce que le brouillon portera : **seulement ce qui est vide** se reprend.
 *
 * **Le SIRET et la civilité vont ensemble.** Un SIRET ne se tape que sous
 * « Entreprise » ou « Mairie » : quand le brouillon le reprend, il reprend la
 * civilité sous laquelle il a été tapé. Sans cela, un brouillon parti en
 * « Mr. » recevait le SIRET de la fiche passée à « Entreprise », et la pièce se
 * contredisait : le nom d'un particulier, sa mention de retard sans les 40 €,
 * sous le SIRET d'une société.
 */
export function clientDuBrouillon(brouillon: ClientDeLaFacture, fiche: FicheDuClient | null): ClientDeLaFacture {
  const sonSiret = !rempli(brouillon.clientSiret) && fiche !== null && rempli(fiche.siret);
  return {
    clientAdresse: rempli(brouillon.clientAdresse) ? brouillon.clientAdresse : (fiche?.adresse ?? null),
    adresseChantier: rempli(brouillon.adresseChantier) ? brouillon.adresseChantier : (fiche?.adresseChantier ?? null),
    clientCivilite: sonSiret
      ? (fiche.civilite ?? brouillon.clientCivilite)
      : (brouillon.clientCivilite ?? fiche?.civilite ?? null),
    clientSiret: sonSiret ? fiche.siret : brouillon.clientSiret,
  };
}

/** Le brouillon change-t-il ? Rien à écrire sinon. */
export function clientChange(avant: ClientDeLaFacture, apres: ClientDeLaFacture): boolean {
  return (
    avant.clientAdresse !== apres.clientAdresse ||
    avant.adresseChantier !== apres.adresseChantier ||
    avant.clientCivilite !== apres.clientCivilite ||
    avant.clientSiret !== apres.clientSiret
  );
}
