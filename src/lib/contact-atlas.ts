import { COURRIEL_DE_CAUSE } from "./contact-cause";

/**
 * L'adresse à laquelle un artisan écrit à Cause (assistant, idées, mode
 * d'emploi).
 *
 * **Une seule adresse, depuis le 4 décembre 2026** : elle vivait ici en clair
 * (sa boîte Eden Nature) pendant que `contact-cause.ts` en portait une autre
 * pour les conditions générales. Deux constantes pour une question, et elles
 * avaient divergé. Elle se lit désormais là-bas, et nulle part ailleurs.
 *
 * Pas une variable d'environnement : une adresse de contact n'est pas un
 * secret, et vide sur un espace mal configuré, l'écran dirait « écrivez à »
 * suivi de rien.
 */
export const CONTACT_ATLAS = COURRIEL_DE_CAUSE;
