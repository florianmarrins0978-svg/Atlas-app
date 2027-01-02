// Compose la planche « Chantier fini, le chemin complet »
// (`appli/soignee/chantier-fini-chemin.html`) sur les VRAIS écrans figés par
// `figer.mts`, les mêmes que ceux de `composer.mjs`.
//
// Sa demande du 30 décembre 2026, devant la première planche : *« fais-moi le
// chemin complet, le vrai chemin complet que je puisse essayer, parce que là
// je comprends rien »*. Il ne choisit plus entre des états : il avance, écran
// après écran, en touchant lui-même le vrai bouton, cerclé d'or, que le
// bandeau du haut lui nomme. Le matin, la facture d'acompte de Mme Garnier
// (« Créer une facture », son nom, « Facture d'acompte », le montant,
// Virement, sa pièce et ses deux gestes d'envoi) ; le soir, le chantier fini
// un jour plus tôt, A sur sa facture ou B au planning, jusqu'à Terminés et sa
// facture. « Retour » ramène là d'où il vient, à chaque pas, comme le vrai
// retour de l'écran (sa règle du 24 décembre 2026 : *« Il faut pouvoir faire
// marche arrière à chaque fois »*). Seuls l'interrupteur « Chantier fini » et
// « La facture » de la feuille rouverte sont posés à la main (`aides.mjs`) ;
// le reste est l'appli, ses montants compris, lus sur sa facture au figeage.
// Le bandeau, le cercle et « Retour » sont ceux de toute planche qui se joue
// (`scripts/planche-figee/chemin.mjs`) ; ici ne vivent que les pas.
// Usage :
//   node appli/scripts/chantier-fini/chemin.mjs <figé (figer.mts)> <sortie.html>
import { avec, composerLeChemin, figeLu, FIN, pour } from "../../../scripts/planche-figee/chemin.mjs";
import { aides } from "./aides.mjs";
import { gestesDeLAcompte, MESSAGERIE } from "./gestes-de-l-acompte.mjs";

const [S, SORTIE] = process.argv.slice(2);
const donnees = figeLu(S)("donnees");
const { aujourdhui, dernier } = donnees.mots;
const { acompte, total, reste } = donnees.montants;
const { ACOMPTE, MONTANT, VIREMENT, NUMERO, PREPARER, SMS } = gestesDeLAcompte(donnees.montants);

// Ce qu'un pas fait toucher : un onglet du bas par son adresse, l'interrupteur
// ou les lignes du chantier (leurs repères vivent dans `aides.mjs`), un
// sélecteur de l'écran figé, ou un bouton par ses mots.
const TERMINES = { onglet: "/termines" };
const PLANNING = { onglet: "/planning" };
const FINI = { fini: true };
const CHANTIER = { lignes: true };
const CREER = { sel: '[data-atlas="creer-une-facture"]' };
const NOM = { sel: 'input[placeholder="Bernard"]', dit: `Vous tapez « ${donnees.cliente} » : Cause reprend sa fiche.` };
const FAIRE = { sel: '[data-atlas="action-facture-directe"]' };
const LIGNE = { sel: '[data-atlas="ligne-terminee"]' };
// Rien ne part pour de vrai : l'écran figé reste celui d'avant l'envoi. « Envoyer
// la facture » l'arrête et ouvre la messagerie d'un seul appui
// (`FactureClient.tsx`, `envoyerLaFacture`).
const ENVOYER = { sel: '[data-atlas="envoyer-la-facture"]', dit: "Dans l’appli : elle s’arrête, et votre messagerie s’ouvre, le message prêt." };

/**
 * Chaque pas du chemin : l'écran figé, la phrase du bandeau, le vrai bouton qui
 * avance (`cible`), et ce que disent les autres.
 */
const pas = [
  // ── Le matin : sa facture d'acompte. ─────────────────────────────────────
  { nom: "m1", etape: "m1", corps: "planning-depart", cible: avec(TERMINES, "m2"), rappel: pour("touchez « Terminés », en bas"),
    consigne: `Ce ${aujourdhui.jour}, Mme Garnier vous verse ${acompte} sur ${total}. Elle veut sa facture d’acompte. Touchez « Terminés ».` },
  { nom: "m2", etape: "m1", corps: "termines-depart", cible: avec(CREER, "m3"), rappel: pour("touchez « Créer une facture »"),
    consigne: "Touchez « Créer une facture »." },
  { nom: "m3", etape: "m1", corps: "nouveau-vide", cible: avec(NOM, "m4"), rappel: pour("touchez la case du nom"),
    consigne: "Tapez son nom : touchez la case du nom." },
  { nom: "m4", etape: "m1", corps: "nouveau-nom", cible: avec(FAIRE, "m5"), rappel: pour("touchez « Faire la facture »"),
    consigne: "Cause a repris sa fiche. Touchez « Faire la facture »." },
  { nom: "m5", etape: "m1", corps: "facture-brouillon", rappel: pour("touchez « Facture d’acompte »"),
    cible: avec(ACOMPTE, "m6"),
    consigne: "Sa facture s’ouvre, en brouillon. Touchez « Facture d’acompte »." },
  { nom: "m6", etape: "m1", corps: "acompte-ouvert", rappel: pour("touchez la case du montant"),
    cible: avec(MONTANT, "m7"),
    consigne: "Tapez ce qu’elle a versé : touchez la case du montant." },
  { nom: "m7", etape: "m1", corps: "acompte-montant", rappel: pour("touchez « Virement »"),
    cible: avec(VIREMENT, "m8"),
    consigne: "Elle a payé par virement : touchez « Virement »." },
  { nom: "m8", etape: "m1", corps: "acompte-faite", rappel: pour("touchez son numéro, sous « Acompte »"),
    cible: avec(NUMERO, "m9"),
    consigne: `Sa facture d’acompte est faite : ${acompte} déduits, ${reste} à payer. Touchez son numéro, sous « Acompte ».` },
  { nom: "m9", etape: "m1", corps: "piece-acompte", rappel: pour("touchez « Envoyer la facture d’acompte au client »"),
    cible: avec(PREPARER, "m10"),
    consigne: "Sa facture d’acompte. Touchez « Envoyer la facture d’acompte au client »." },
  { nom: "m10", etape: "m1", corps: "piece-acompte-prete", rappel: pour("touchez « Lui envoyer par SMS »"),
    cible: avec(SMS, "soir", { dit: MESSAGERIE }),
    consigne: "Son message est prêt. Touchez « Lui envoyer par SMS »." },
  { nom: "soir", etape: "m1", corps: "planning-avant", rappel: "Choisissez A ou B, dans le bandeau.",
    consigne: `Le soir, la terrasse est finie, un jour plus tôt. ${dernier.courtCapitale} est encore pris au planning. Où voulez-vous le dire fini ?`,
    choix: [{ mot: "A : sur sa facture", va: "a1" }, { mot: "B : au planning", va: "b1" }] },

  // ── A : le bouton sur sa facture. ────────────────────────────────────────
  { nom: "a1", etape: "a1", corps: "planning-avant", cible: avec(TERMINES, "a2"), rappel: pour("touchez « Terminés », en bas"),
    consigne: "A. Rouvrez sa facture : touchez « Terminés »." },
  { nom: "a2", etape: "a1", corps: "termines-avant", cible: avec(CREER, "a3"), rappel: pour("touchez « Créer une facture »"),
    consigne: "Touchez « Créer une facture »." },
  { nom: "a3", etape: "a1", corps: "nouveau-vide", cible: avec(NOM, "a4"), rappel: pour("touchez la case du nom"),
    consigne: "Tapez son nom : touchez la case du nom." },
  { nom: "a4", etape: "a1", corps: "nouveau-nom-soir", cible: avec(FAIRE, "a5"), rappel: pour("touchez « Faire la facture »"),
    consigne: "Touchez « Faire la facture » : sa facture se rouvre, l’acompte dessus." },
  { nom: "a5", etape: "a1", corps: "facture-soir", pose: "facture-eteint", rappel: pour("touchez « Chantier fini »"),
    cible: avec(FINI, "a6", { dit: `${dernier.capitale} se libère, le chantier passe dans Terminés.` }),
    consigne: `Sa facture dit encore ${dernier.court}. Sous la date des travaux : touchez « Chantier fini ».` },
  { nom: "a6", etape: "a1", corps: "facture-apres", pose: "facture-allume", rappel: pour("touchez « Planning », en bas"),
    cible: avec(PLANNING, "a7"), autres: [{ fini: true, va: "a5", dit: "Touché encore : tout revient." }],
    consigne: `Sa facture dit ${aujourdhui.court}. Touché encore, tout reviendrait. Touchez « Planning ».` },
  { nom: "a7", etape: "a1", corps: "planning-apres", cible: avec(TERMINES, "a8"), rappel: pour("touchez « Terminés », en bas"),
    consigne: `${dernier.courtCapitale} est libre. Touchez « Terminés ».` },
  { nom: "a8", etape: "a1", corps: "termines-apres", cible: avec(LIGNE, "a9"), rappel: pour("touchez sa ligne"),
    consigne: "Terrasse Garnier est dans Terminés, à facturer. Touchez sa ligne." },
  { nom: "a9", etape: "a1", corps: "facture-apres", pose: "facture-allume", rappel: pour("touchez « Envoyer la facture »"),
    cible: avec(ENVOYER, "a-fin"), autres: [{ fini: true, dit: "Il reste allumé : le chantier est fini." }],
    consigne: `Sa facture : ${acompte} déduits, ${reste} à payer. Touchez « Envoyer la facture ».` },
  { nom: "a-fin", etape: "a1", corps: "facture-apres", pose: "facture-allume", rappel: FIN,
    autres: [{ fini: true, dit: "Il reste allumé : le chantier est fini." }],
    consigne: `Fin du chemin A : sa facture à ${reste} part de votre messagerie.`, choix: [{ mot: "Le chemin B", va: "b1" }, { mot: "Recommencer", va: "m1" }] },

  // ── B : le bouton sur sa feuille au planning. ───────────────────────────
  { nom: "b1", etape: "b1", corps: "planning-avant", cible: avec(CHANTIER, "b2"), rappel: pour("touchez Terrasse Garnier"),
    consigne: "B. Au planning, touchez Terrasse Garnier." },
  { nom: "b2", etape: "b1", corps: "portes-avant", pose: "feuille-eteint", rappel: pour("touchez « Chantier fini »"),
    cible: avec(FINI, "b3", { dit: `La feuille se ferme : ${dernier.jour} se libère.` }),
    consigne: "Sa feuille : touchez « Chantier fini »." },
  { nom: "b3", etape: "b1", corps: "planning-apres", cible: avec(TERMINES, "b4"), rappel: pour("touchez « Terminés », en bas"),
    autres: [{ lignes: true, va: "b-rouverte" }],
    consigne: `${dernier.courtCapitale} est libre. Touchez « Terminés ».` },
  { nom: "b-rouverte", etape: "b1", corps: "portes-apres", pose: "feuille-allume", rappel: pour("touchez « La facture »"),
    cible: { sel: '[data-atlas="porte-facture"]', va: "b5" },
    autres: [{ fini: true, va: "b1", dit: `Touché encore : ${dernier.jour} revient au planning.` }],
    consigne: "Rouverte, sa feuille dit « Chantier fini », allumé : le toucher encore remettrait tout. Touchez « La facture »." },
  { nom: "b4", etape: "b1", corps: "termines-apres", cible: avec(LIGNE, "b5"), rappel: pour("touchez sa ligne"),
    consigne: "Terrasse Garnier est dans Terminés, à facturer. Touchez sa ligne." },
  { nom: "b5", etape: "b1", corps: "facture-apres", cible: avec(ENVOYER, "b-fin"), rappel: pour("touchez « Envoyer la facture »"),
    consigne: `Sa facture dit ${aujourdhui.court} : ${acompte} déduits, ${reste} à payer. Touchez « Envoyer la facture ».` },
  { nom: "b-fin", etape: "b1", corps: "facture-apres", rappel: FIN,
    consigne: `Fin du chemin B : sa facture à ${reste} part de votre messagerie.`, choix: [{ mot: "Le chemin A", va: "a1" }, { mot: "Recommencer", va: "m1" }] },
];

await composerLeChemin({
  sortie: SORTIE,
  fige: S,
  titre: "Chantier fini",
  surtitre: "Le chemin complet",
  etapes: [
    { va: "m1", mot: "L’acompte" },
    { va: "a1", mot: "A : sur sa facture" },
    { va: "b1", mot: "B : au planning" },
  ],
  pas,
  donnees: {
    libere: `${dernier.courtCapitale} se libère au planning`,
    aides: aides.toString(),
  },
  // L'interrupteur et « La facture » de la feuille rouverte ne sont pas dans
  // l'appli : ils se posent à la main, et se trouvent par leurs repères.
  propres: (page, d) => {
    const { leFini, lignesDe, finiSurLaFacture, finiSurLaFeuille, laFactureSurLaFeuille } = (0, eval)(`(${d.aides})`)(page, d);
    return {
      poses: {
        "facture-eteint": (nom) => finiSurLaFacture(nom, false),
        "facture-allume": (nom) => finiSurLaFacture(nom, true),
        "feuille-eteint": (nom) => finiSurLaFeuille(nom, false),
        "feuille-allume": (nom) => { finiSurLaFeuille(nom, true); laFactureSurLaFeuille(nom); },
      },
      trouver: { fini: (racine) => [leFini(racine)], lignes: (racine) => lignesDe(racine) },
    };
  },
});
console.log(`Composé : ${SORTIE} (${pas.length} pas)`);
