import { chargerLesClesDeLEspace } from "./_cles-de-l-espace";

/**
 * **À importer EN PREMIER**, avant tout module de l'application.
 *
 * Les réglages se lisent une fois et se gardent (`getEnv`, `src/server/env.ts`),
 * et certains modules les lisent dès leur chargement : `src/server/db/client.ts`
 * ouvre sa connexion à l'import. Un chargement posé APRÈS les imports arrivait
 * donc trop tard : les cinq outils de mesure répondaient « aucune clé » alors
 * que `.env.local` en portait (relevé le 21 décembre 2026). Les imports
 * s'exécutent dans l'ordre où ils s'écrivent : celui-ci, écrit le premier,
 * pose les clés avant que quiconque les lise.
 */
chargerLesClesDeLEspace();
