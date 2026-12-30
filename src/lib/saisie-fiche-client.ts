import type { CiviliteClient } from "./civilite";
import { canalRetenu, type CanalClient } from "./canal-client";
import { telephoneLu } from "./numero-telephone";

/**
 * La fiche client porte-t-elle une saisie à ENREGISTRER avant d'en sortir ?
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **Sa remarque du 22 septembre 2026 :** *« Je crée un devis, je remplis la
 * fiche client, je fais retour, mais elle n'apparaît plus dans mes clients en
 * cours !! »*
 *
 * Depuis le 17 septembre, seul « Je rédige à la main » enregistrait : la flèche
 * de retour jetait ce qu'il venait de taper, sans un mot. Dans la feuille de
 * l'accueil, aucun chantier ne naissait ; sur la fiche rouverte depuis un devis,
 * le chantier restait « Chantier du … », sans son client.
 *
 * **Ce qui décide, c'est l'écart avec ce que l'écran portait en s'ouvrant** —
 * jamais « un champ est rempli ». Venu de la fiche d'un client, tout est déjà
 * posé : ressortir sans rien toucher ne doit créer aucun chantier. Et une
 * feuille ouverte par erreur puis refermée ne doit pas en laisser un vide.
 *
 * Les espaces ne comptent pas : un nom retouché d'un blanc n'est pas une saisie,
 * et l'enregistrement les retire de toute façon (`reprendreChantierAction`).
 */
export type SaisieFicheClient = {
  nomClient: string;
  civilite: CiviliteClient | null;
  telephone: string;
  email: string;
  canal: CanalClient | null;
  adresseChantier: string;
  adresseClient: string;
  /**
   * Ses numéros : un SIRET tapé seul, puis la flèche, partait sans rien
   * enregistrer (revue du 28 décembre 2026, sur sa remarque « il faut le
   * garder en mémoire »). La case TVA porte « FR » d'office, des deux côtés.
   */
  siret: string;
  numeroTva: string;
  codeService: string;
  /** Photos de la dernière fois qu'il a cochées : elles aussi partent à l'enregistrement. */
  photosCochees: number;
};

export function saisieAEnregistrer(depart: SaisieFicheClient, actuelle: SaisieFicheClient): boolean {
  const texte = (v: string) => v.trim();
  return (
    texte(actuelle.nomClient) !== texte(depart.nomClient) ||
    actuelle.civilite !== depart.civilite ||
    texte(actuelle.telephone) !== texte(depart.telephone) ||
    texte(actuelle.email) !== texte(depart.email) ||
    actuelle.canal !== depart.canal ||
    texte(actuelle.adresseChantier) !== texte(depart.adresseChantier) ||
    texte(actuelle.adresseClient) !== texte(depart.adresseClient) ||
    texte(actuelle.siret) !== texte(depart.siret) ||
    texte(actuelle.numeroTva) !== texte(depart.numeroTva) ||
    texte(actuelle.codeService) !== texte(depart.codeService) ||
    actuelle.photosCochees !== depart.photosCochees
  );
}

/** Ce qu'une porte de la fiche client reçoit de l'écran : la création, « Faire la facture », la reprise. */
export type SaisieDeSaFiche = {
  civilite?: CiviliteClient;
  telephone?: string;
  email?: string;
  canal?: CanalClient;
  adresseChantier?: string;
  adresseClient?: string;
  siret?: string;
  numeroTva?: string;
  codeService?: string;
};

/**
 * Ce que la saisie de la fiche client porte pour SA fiche, lu une seule fois
 * pour la création, pour « Faire la facture » sur le devis qui attend, et pour
 * la reprise d'un chantier né d'une photo ou d'une note : la reprise en tenait
 * sa propre copie (revue de la batterie commune du 28 décembre 2026).
 *
 * Un numéro qui ne joint personne ne s'écrit pas : l'écran l'a déjà refusé
 * sous sa case, par la même lecture (`telephoneLu`). Un canal sans la
 * coordonnée correspondante est un cul-de-sac : l'envoi s'annoncerait possible
 * puis échouerait au dernier moment. « Si différente de l'adresse du
 * chantier » : alors identique par défaut, comme l'écran le promet sous ce
 * champ.
 */
export function ceQuiVaSurSaFiche(data: SaisieDeSaFiche) {
  const telephone = telephoneLu(data.telephone) || undefined;
  const email = data.email?.trim() || undefined;
  return {
    civilite: data.civilite,
    telephone,
    email,
    adresse: data.adresseClient?.trim() || data.adresseChantier?.trim() || undefined,
    canalCommunication: canalRetenu(data.canal, { telephone, email }),
    siret: data.siret,
    numeroTva: data.numeroTva,
    codeService: data.codeService,
  };
}
