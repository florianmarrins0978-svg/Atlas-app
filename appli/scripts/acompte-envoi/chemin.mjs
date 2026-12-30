// Compose la planche « Envoyer la facture d’acompte »
// (`appli/soignee/envoyer-la-facture-d-acompte.html`), qui se joue, sur les
// VRAIS écrans figés par `appli/scripts/chantier-fini/figer.mts`.
//
// Son constat du 30 décembre 2026, en jouant le chemin complet : *« Là, si je
// clique sur envoyer la facture, ça envoie pas la facture d'acompte. Il faut
// absolument que je clique sur ce que tu m'as encadré »*. Aujourd'hui, sur sa
// facture, sa facture d'acompte ne s'ouvre que par son numéro, sous
// « Acompte » (`ReglementsRecus.tsx`, `facture-d-acompte-du-reglement`), puis
// part en deux appuis (`TransmettreLaFacture.tsx`, `envoyer`) ; et deux
// boutons sous ses yeux, « Envoyer en PDF » et le vert, arrêtent la facture
// des travaux pour de bon et disent le chantier fini (`emettreFacture`,
// `src/server/repositories/factures.ts`). Puis sa demande : *« fais-moi la
// planche A et B avec les vrais écrans »*. A : dès « Virement », sa facture
// d'acompte s'ouvre toute seule, un seul bouton. B : il reste sur sa facture,
// un bouton sous la ligne de l'acompte. Les deux partent d'un appui, comme
// l'exemplaire acquitté le fait déjà (`envoyer`, `TransmettreLaFacture.tsx`).
// Seuls ces deux boutons sont posés à la main ; le reste est l'appli, ses
// montants compris, lus sur sa facture au figeage.
// Usage :
//   node appli/scripts/acompte-envoi/chemin.mjs <figé (chantier-fini/figer.mts)> <sortie.html>
import { avec, composerLeChemin, figeLu, FIN, pour } from "../../../scripts/planche-figee/chemin.mjs";
import { gestesDeLAcompte, MESSAGERIE } from "../chantier-fini/gestes-de-l-acompte.mjs";

const [S, SORTIE] = process.argv.slice(2);
const { montants } = figeLu(S)("donnees");
const { acompte, total, reste } = montants;
const { ACOMPTE, MONTANT, VIREMENT, NUMERO, PREPARER, SMS } = gestesDeLAcompte(montants);

// Les deux boutons de sa facture qui l'arrêtent (`FactureClient.tsx` :
// `envoyerLaFacture` et `arreterAvantLePdf`, l'un et l'autre `emettreFacture`).
const PIEGES = [
  { sel: '[data-atlas="envoyer-la-facture"]', dit: `Ce bouton envoie la facture des travaux, ${reste} à payer : elle s’arrête pour de bon, et le chantier est dit fini.` },
  { sel: '[data-atlas="telecharger-facture"]', dit: `Ce bouton arrête aussi la facture des travaux pour en faire le PDF : ${reste} à payer, et le chantier est dit fini.` },
];
// Le bouton que A et B proposent ; la pose le marque de ce repère.
const UN_APPUI = { sel: '[data-chemin="envoyer-l-acompte"]' };
// Dans A, sa pièce garde ses deux autres canaux, qui changent le bouton sans
// envoyer (`basculer`) ; son retour mène à sa facture, comme dans l'appli.
const A_AUTRES = [
  { tous: "[data-bascule-canal]", dit: "Dans l’appli : le bouton du haut passe à ce canal, et part toujours d’un appui." },
  { sel: '[aria-label="Retour"]', va: "a-facture", dit: "Dans l’appli : sa pièce ramène à sa facture des travaux." },
];

/** Les trois gestes qui mènent à « Virement », les mêmes dans les trois chemins. */
const jusquAuVirement = (x, lettre, apres) => [
  { nom: `${x}1`, etape: `${x}1`, corps: "facture-brouillon", cible: avec(ACOMPTE, `${x}2`), rappel: pour("touchez « Facture d’acompte »"),
    consigne: `${lettre}Mme Garnier vous a versé ${acompte} sur ${total}, par virement, et veut sa facture d’acompte. Sa facture est ouverte : touchez « Facture d’acompte ».` },
  { nom: `${x}2`, etape: `${x}1`, corps: "acompte-ouvert", cible: avec(MONTANT, `${x}3`), rappel: pour("touchez la case du montant"),
    consigne: "Tapez ce qu’elle a versé : touchez la case du montant." },
  { nom: `${x}3`, etape: `${x}1`, corps: "acompte-montant", cible: avec(VIREMENT, apres), rappel: pour("touchez « Virement »"),
    consigne: "Touchez « Virement »." },
];

const pas = [
  // ── Aujourd'hui : son numéro, puis deux appuis. ──────────────────────────
  ...jusquAuVirement("j", "Aujourd’hui. ", "j4"),
  { nom: "j4", etape: "j1", corps: "acompte-faite", cible: avec(NUMERO, "j5"), rappel: pour("touchez son numéro, sous « Acompte »"),
    autres: PIEGES,
    consigne: "Sa facture d’acompte est faite, mais ici seul son numéro l’ouvre, sous « Acompte ». « Envoyer en PDF », plus haut, et le bouton vert, plus bas, envoient la facture des travaux. Touchez le numéro." },
  { nom: "j5", etape: "j1", corps: "piece-acompte", rappel: pour("touchez « Envoyer la facture d’acompte au client »"),
    cible: avec(PREPARER, "j6", { dit: "Rien n’est parti : le message se prépare." }),
    consigne: "Premier appui : touchez « Envoyer la facture d’acompte au client ». Il ne fait que préparer le message." },
  { nom: "j6", etape: "j1", corps: "piece-acompte-prete", rappel: pour("touchez « Lui envoyer par SMS »"),
    cible: avec(SMS, "j-fin", { dit: MESSAGERIE }),
    consigne: "Second appui : touchez « Lui envoyer par SMS »." },
  { nom: "j-fin", etape: "j1", corps: "piece-acompte-prete", rappel: FIN,
    consigne: "Aujourd’hui : après « Virement », un numéro à chercher, puis deux appuis. Et sur sa facture, deux boutons envoient celle des travaux.",
    choix: [{ mot: "A", va: "a1" }, { mot: "B", va: "b1" }, { mot: "Recommencer", va: "j1" }] },

  // ── A : sa facture d'acompte s'ouvre toute seule. ────────────────────────
  ...jusquAuVirement("a", "A. ", "a4"),
  { nom: "a4", etape: "a1", corps: "piece-acompte", pose: "a-elle-s-ouvre", cible: avec(UN_APPUI, "a-fin", { dit: MESSAGERIE }),
    rappel: pour("touchez « Envoyer la facture d’acompte »"), autres: A_AUTRES,
    consigne: "Sa facture d’acompte s’est ouverte toute seule. Touchez « Envoyer la facture d’acompte » : un seul appui." },
  { nom: "a-facture", etape: "a1", corps: "acompte-faite", cible: avec(NUMERO, "a4"), rappel: pour("touchez son numéro, sous « Acompte »"),
    autres: PIEGES,
    consigne: "Sa facture des travaux, l’acompte déduit. Sa facture d’acompte s’y rouvre par son numéro : touchez son numéro." },
  { nom: "a-fin", etape: "a1", corps: "piece-acompte", pose: "a-elle-s-ouvre", rappel: FIN, autres: A_AUTRES,
    consigne: "Fin de A : un seul appui après « Virement », sur sa facture d’acompte. Celle des travaux n’est plus sous votre doigt.",
    choix: [{ mot: "B", va: "b1" }, { mot: "Aujourd’hui", va: "j1" }, { mot: "Recommencer", va: "a1" }] },

  // ── B : un bouton sous la ligne de l'acompte. ────────────────────────────
  ...jusquAuVirement("b", "B. ", "b4"),
  { nom: "b4", etape: "b1", corps: "acompte-faite", pose: "b-sous-l-acompte",
    cible: avec(UN_APPUI, "b-fin", { dit: "Dans l’appli : elle part par le canal choisi en bas de sa facture ; votre messagerie s’ouvre, le message prêt." }),
    rappel: pour("touchez « Envoyer la facture d’acompte », sous l’acompte"),
    autres: [...PIEGES, { tous: '[data-atlas^="canal-"]', dit: "Dans l’appli : le bouton sous l’acompte part lui aussi par ce canal." }],
    consigne: "Vous restez sur sa facture. Sous la ligne de l’acompte : touchez « Envoyer la facture d’acompte », un seul appui." },
  { nom: "b-fin", etape: "b1", corps: "acompte-faite", pose: "b-sous-l-acompte", rappel: FIN, autres: PIEGES,
    consigne: "Fin de B : un seul appui après « Virement ». « Envoyer en PDF » et le bouton vert restent ceux de la facture des travaux.",
    choix: [{ mot: "A", va: "a1" }, { mot: "Aujourd’hui", va: "j1" }, { mot: "Recommencer", va: "b1" }] },
];

await composerLeChemin({
  sortie: SORTIE,
  fige: S,
  titre: "Envoyer la facture d’acompte",
  surtitre: "Aujourd’hui, A ou B",
  etapes: [
    { va: "j1", mot: "Aujourd’hui" },
    { va: "a1", mot: "A : elle s’ouvre" },
    { va: "b1", mot: "B : sous l’acompte" },
  ],
  pas,
  // La pose vit dans la page : les repères de l'acompte lui arrivent ici.
  donnees: { numero: NUMERO.sel, acompte: ACOMPTE.sel },
  propres: ({ etat, un }, d) => {
    const marquer = (b) => { b.dataset.chemin = "envoyer-l-acompte"; return b; };
    return {
      poses: {
        // A : le bouton de sa pièce part d'un appui ; il dit ce qu'il envoie.
        "a-elle-s-ouvre": (nom) => {
          const b = [...etat(nom).querySelectorAll("button")].find((x) => x.textContent.trim() === "Envoyer la facture d’acompte au client");
          if (!b) throw new Error(`Le bouton d’envoi de sa pièce est absent de ${nom}`);
          marquer(b).textContent = "Envoyer la facture d’acompte";
        },
        // B : sous la ligne de son acompte, le bouton de l'appli (« Facture
        // d'acompte ») à l'encre plutôt qu'à l'or, pour ne pas le confondre.
        "b-sous-l-acompte": (nom) => {
          const racine = etat(nom);
          const ligne = un(racine, d.numero).closest('[data-atlas="reglement-recu"]');
          const modele = un(racine, d.acompte);
          const b = marquer(modele.cloneNode(false));
          b.removeAttribute("data-atlas");
          b.className = modele.className.replace("pl-3 pr-4", "px-4");
          b.style.color = "var(--atlas-ink, #1c1c1a)";
          b.style.boxShadow = "inset 0 0 0 1.5px var(--atlas-ink, #1c1c1a)";
          b.textContent = "Envoyer la facture d’acompte";
          const boite = document.createElement("div");
          boite.className = "py-3 text-center";
          boite.append(b);
          ligne.after(boite);
        },
      },
    };
  },
});
console.log(`Composé : ${SORTIE} (${pas.length} pas)`);
