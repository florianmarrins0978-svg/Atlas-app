// Les gestes de la facture d'acompte de Mme Garnier, sur les écrans figés par
// `figer.mts` : les mêmes dans « Chantier fini, le chemin complet » (son
// matin) et dans « Envoyer la facture d’acompte ». Un repère de l'appli qui
// change se corrige ici, une fois.
/** @param {{ acompte: string }} montants lus sur sa facture au figeage */
export const gestesDeLAcompte = ({ acompte }) => ({
  ACOMPTE: { sel: '[data-atlas="faire-une-facture-d-acompte"]' },
  MONTANT: { sel: 'input[aria-label="Montant reçu"]', dit: `Vous tapez ${acompte.replace(" €", "")}.` },
  VIREMENT: { sel: '[data-atlas="tuile-moyen"][data-moyen="virement"]' },
  // Son numéro, sous « Acompte » : sur sa facture, seule porte de sa pièce.
  NUMERO: { sel: '[data-atlas="facture-d-acompte-du-reglement"]' },
  // Le premier appui de sa pièce ne fait que préparer le message
  // (`TransmettreLaFacture.tsx`) ; le second ouvre la messagerie.
  PREPARER: { texte: "Envoyer la facture d’acompte au client" },
  SMS: { sel: '[data-atlas^="transmission-"]' },
});

export const MESSAGERIE = "Dans l’appli : votre messagerie s’ouvre, le message prêt, et vous l’envoyez.";
