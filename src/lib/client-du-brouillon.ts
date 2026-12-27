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
// **« À l'étranger », depuis le 27 décembre 2026** : la case n'existe que sur
// la fiche, la facture n'en a pas. Le brouillon suit donc la fiche, cochée ou
// décochée, et la valeur se fige à l'émission : c'est ce jour-là que la pièce
// part en PDF plutôt qu'en facture électronique (`recoitLaFactureElectronique`).
//
// **Règle pure** : le dépôt l'écrit dans le brouillon, et tout ce qui lit la
// facture (son écran, son aperçu, l'émission, la case des services à la
// personne) lit la même chose.

import { siretDuClient, type CiviliteClient } from "./civilite";

/** Ce qu'une facture porte de son client. */
export type ClientDeLaFacture = {
  /**
   * Le brouillon ne le reprend pas : c'est celui du devis, ou de la fiche le
   * jour de sa création. Sans civilité, il dit si son SIRET vaut
   * (`siretDuClient`), comme il dit partout ailleurs ce qu'est ce client.
   */
  clientNom: string | null;
  clientAdresse: string | null;
  adresseChantier: string | null;
  clientCivilite: CiviliteClient | null;
  clientSiret: string | null;
  clientALEtranger: boolean | null;
};

/** Ce que sa fiche (et celle de son chantier) en dit aujourd'hui. */
export type FicheDuClient = {
  /** Lu seulement : sans civilité, c'est lui qui dit si le SIRET vaut (`siretDuClient`). */
  nom: string | null;
  adresse: string | null;
  adresseChantier: string | null;
  civilite: CiviliteClient | null;
  siret: string | null;
  aLEtranger: boolean | null;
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
  const siretDeLaFiche = fiche === null ? null : siretDuClient(fiche);
  const sonSiret = !rempli(brouillon.clientSiret) && fiche !== null && rempli(siretDeLaFiche);
  const clientCivilite = sonSiret ? (fiche.civilite ?? brouillon.clientCivilite) : (brouillon.clientCivilite ?? fiche?.civilite ?? null);
  const clientALEtranger = fiche !== null ? fiche.aLEtranger : brouillon.clientALEtranger;
  return {
    clientNom: brouillon.clientNom,
    clientAdresse: rempli(brouillon.clientAdresse) ? brouillon.clientAdresse : (fiche?.adresse ?? null),
    adresseChantier: rempli(brouillon.adresseChantier) ? brouillon.adresseChantier : (fiche?.adresseChantier ?? null),
    clientCivilite,
    // La pièce ne porte jamais un SIRET que ce qu'elle dit du client cache (sa
    // civilité, sinon son nom) : celui du devis part quand la fiche passe « À
    // l'étranger », et revient de la fiche, décochée (`siretDuClient`).
    clientSiret: siretDuClient({
      nom: brouillon.clientNom,
      civilite: clientCivilite,
      aLEtranger: clientALEtranger,
      siret: sonSiret ? siretDeLaFiche : brouillon.clientSiret,
    }),
    clientALEtranger,
  };
}

/** Le brouillon change-t-il ? Rien à écrire sinon. */
export function clientChange(avant: ClientDeLaFacture, apres: ClientDeLaFacture): boolean {
  return (
    avant.clientAdresse !== apres.clientAdresse ||
    avant.adresseChantier !== apres.adresseChantier ||
    avant.clientCivilite !== apres.clientCivilite ||
    avant.clientSiret !== apres.clientSiret ||
    avant.clientALEtranger !== apres.clientALEtranger
  );
}
