import type { Outil } from "./types";
import { lireInformationsChantier } from "./lire-informations-chantier";
import { lirePrestations } from "./lire-prestations";
import { lireMateriels } from "./lire-materiels";
import { lireTranscription } from "./lire-transcription";
import { lireNotes } from "./lire-notes";
import { lireDevis } from "./lire-devis";
import { lireTarifs } from "./lire-tarifs";
import { rechercherTarifsCompatibles } from "./rechercher-tarifs-compatibles";
import { rechercherChantier } from "./rechercher-chantier";
import { rechercherPrestation } from "./rechercher-prestation";
import { rechercherMaterielCatalogueOutil } from "./rechercher-materiel-catalogue";
import { rechercherHistoriquePrix } from "./rechercher-historique-prix";
import { rechercheSynonymes } from "./rechercher-synonymes";
import { calculerChiffrage } from "./calculer-chiffrage";
import { rechercherDocuments } from "./rechercher-documents";
import { executerWorkflow } from "./executer-workflow";
import { rechercherModeEmploi } from "./rechercher-mode-emploi";
import { lireReglagesDocuments } from "./lire-reglages-documents";
import { lirePrestationsEntretien } from "./lire-prestations-entretien";
import { rechercherLignesDevis } from "./rechercher-lignes-devis";
import { lireClients } from "./lire-clients";
import { lirePlanning } from "./lire-planning";
import { lireFactures } from "./lire-factures";
import { lireEquipes } from "./lire-equipes";
import { lireRappels } from "./lire-rappels";
import { lireDiagnostics } from "./lire-diagnostics";
import { rechercherTickets } from "./rechercher-tickets";
import { lireBilans } from "./lire-bilans";
import { lireReleve } from "./lire-releve";
import { lirePhotos } from "./lire-photos";
import { lireDossierClient } from "./lire-dossier-client";
import { lireDocumentsChantier } from "./lire-documents-chantier";
import { rechercherPiecesFournisseurs } from "./rechercher-pieces-fournisseurs";
import { lirePapiersVehicules } from "./lire-papiers-vehicules";

export const outilsDisponibles: Outil[] = [
  // **En tête, et ce n'est pas un rangement.** C'est par lui qu'on entre quand
  // le patron nomme un client depuis la liste (`rechercher-chantier.ts`).
  //
  // **`CreerChantier` a quitté cette liste le 26 août 2026.** C'était le seul
  // outil qui écrivait de lui-même — une exception ouverte la veille sur sa
  // demande *« ça aussi il doit pouvoir le faire »*. Il le peut toujours : le
  // geste est devenu une PROPOSITION (`creer_chantier`), parce qu'à la question
  // « y a-t-il des gestes sans risque qu'il fasse directement ? » il a répondu
  // le lendemain : *« je pense qu'il ne doit pas pouvoir le faire, très
  // important que ça reste le doigt du patron »*. Les deux demandes tiennent
  // ensemble — il SAIT le faire, et c'est le patron qui appuie.
  rechercherChantier,
  lireInformationsChantier,
  lirePrestations,
  lireMateriels,
  lireTranscription,
  lireNotes,
  lireDevis,
  lireTarifs,
  rechercherTarifsCompatibles,
  rechercherPrestation,
  rechercherMaterielCatalogueOutil,
  rechercherHistoriquePrix,
  rechercheSynonymes,
  calculerChiffrage,
  rechercherDocuments,
  executerWorkflow,
  rechercherModeEmploi,
  lireReglagesDocuments,
  lirePrestationsEntretien,
  rechercherLignesDevis,
  lireClients,
  lirePlanning,
  lireFactures,
  lireEquipes,
  lireRappels,
  lireDiagnostics,
  rechercherTickets,
  lireBilans,
  lireReleve,
  lirePhotos,
  lireDossierClient,
  lireDocumentsChantier,
  rechercherPiecesFournisseurs,
  lirePapiersVehicules,
];

export function getOutil(nom: string): Outil | undefined {
  return outilsDisponibles.find((o) => o.nom === nom);
}

/**
 * Ce que le patron lit sous « Sources » : le libellé de chaque outil servi, une
 * fois. La réponse garde les noms (les suites les lisent) ; l'écran reçoit ceci.
 * Un nom hors du registre ne peut pas venir de l'assistant, qui n'appelle que lui.
 */
export function libellesDesSources(noms: string[]): string[] {
  return [
    ...new Set(
      noms.map((nom) => {
        const outil = getOutil(nom);
        if (!outil) throw new Error(`Source hors du registre des outils : ${nom}`);
        return outil.libelle;
      })
    ),
  ];
}
