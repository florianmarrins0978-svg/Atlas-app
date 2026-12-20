import type { MoyenPropose } from "@/lib/acomptes-facture";

/**
 * LES ICÔNES AU TRAIT — les tracés des planches du 25 octobre 2026
 * (`appli/soignee/kit.js`, ICONES) : un trait, sans remplissage, de la couleur
 * du texte. Elles disent la nature d'un geste ; aucune ne décore. Une seule
 * source pour Pour mon comptable et la page du comptable : elles remplacent
 * les caractères ✓ et ✕, dont le dessin changeait d'une police à l'autre.
 */
const TRACES = {
  alerte: <><path d="M12 4l9 15.5H3z" /><path d="M12 10v4.5M12 17v.4" /></>,
  coche: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  croix: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  facture: <><path d="M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3z" /><path d="M9 8.5h6M9 12h6M9 15.5h3.5" /></>,
  photo: <><rect x="3.5" y="6.5" width="17" height="13" rx="2" /><path d="M8.5 6.5L10 4h4l1.5 2.5" /><circle cx="12" cy="13" r="3.5" /></>,
  cadenas: <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  banque: <path d="M3.5 9.5L12 4.5l8.5 5M5.5 9.5v8M9.8 9.5v8M14.2 9.5v8M18.5 9.5v8M3.5 19.5h17" />,
  document: <><path d="M6.5 3.5H14l4 4v13H6.5z" /><path d="M14 3.5v4h4M9.5 12.5h5M9.5 16h5" /></>,
  suivant: <path d="M9 5l7 7-7 7" />,
  // Redessiné le 6 novembre 2026 (« on dirait pas du tout un sablier ») : le
  // tracé d'avant n'avait que la moitié haute de son côté droit et se lisait
  // comme un Z, jusque sur « Ce lien n'est plus valable » chez ses clients. Le
  // même que `horloge-sable` du kit des planches (`scripts/test-sablier.ts`).
  sablier: <><path d="M5.5 3.5h13M5.5 20.5h13" /><path d="M7 3.5v1.8c0 3 4.2 4.4 4.2 6.7s-4.2 3.7-4.2 6.7v1.8M17 3.5v1.8c0 3-4.2 4.4-4.2 6.7s4.2 3.7 4.2 6.7v1.8" /><path d="M9.3 7.3h5.4M12 13.3v2M8.7 18.9c.9-1.6 2-2.4 3.3-2.4s2.4.8 3.3 2.4" /></>,
  scanner: <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M7 12h10" />,
  retour: <path d="M15 5l-7 7 7 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  moins: <path d="M5 12h14" />,
  envoyer: <><path d="M20.5 3.5l-17 7 7 3 3 7z" /><path d="M10.5 13.5l10-10" /></>,
  telecharger: <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5M12 7.8v.4" /></>,
  annuler: <><path d="M9 6.5L4.5 11 9 15.5" /><path d="M4.5 11H15a5 5 0 0 1 0 10h-2.5" /></>,
  copier: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" /></>,
  email: <><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="M4 7l8 6 8-6" /></>,
  oeil: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  // La zone de signature et « Modifier » ses coordonnées (l'attestation du comptable, 27 octobre 2026).
  crayon: <><path d="M4.5 19.5l1-4.3L15.6 5.1a2.1 2.1 0 0 1 3 3L8.5 18.5z" /><path d="M13.5 7.2l3 3" /></>,
  // Le temps passé du retour d'intervention (planche du 31 octobre 2026).
  horloge: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  // Les pastilles des ajouts du devis (planche du chantier, 1er novembre 2026) :
  // la main d'œuvre, l'acompte, la remise. Mêmes traits que la planche. La
  // facture (planche du 2 novembre 2026) reprend l'euro et l'étiquette pour les
  // espèces du ruban « Comment » et le geste commercial de l'avoir.
  equipe: <><circle cx="9" cy="8.5" r="3" /><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0M15.8 5.8a3 3 0 0 1 0 5.4M17.5 19.5a5.6 5.6 0 0 0-2.4-4.6" /></>,
  euro: <path d="M16.5 7.2A6 6 0 1 0 16.5 16.8M5.5 10.5h8M5.5 13.5h8" />,
  etiquette: <><path d="M3.5 12.5V4.5h8l9 9-8 8z" /><circle cx="8" cy="8.5" r="1.5" /></>,
  // La carte du ruban « Comment », et « Une ligne » de l'avoir (planche de la facture).
  carte: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18M7 14.5h3" /></>,
  // Le chèque et le billet de chaque moyen touché, avec `banque` et `carte`
  // (`ICONE_DU_MOYEN` ; sa planche du 19 décembre 2026,
  // `appli/soignee/facture-acompte-a-cocher.html`) : la ligne du montant et la
  // signature, puis le billet et son rond.
  cheque: <><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h7M6 14.6c1-1.5 1.9-1.6 2.4-.5s1.4 1.1 2.3-.2c.5-.7 1-.8 1.5-.1M15.5 14.5h3" /></>,
  billet: <><rect x="2.5" y="6.5" width="19" height="11" rx="1.5" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9.5h.01M18 14.5h.01" /></>,
  // Les zones de déplacement (planche du 5 novembre 2026), le tracé de `kit.js`.
  lieu: <><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  liste: <path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4 6.5h.6M4 12h.6M4 17.5h.6" />,
  // Les pastilles « Trier par » de Terminés (sa planche du 3 novembre 2026, B).
  calendrier: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  personne: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></>,
  // La note du devis, « À savoir » (planche du 3 novembre 2026) : trois lignes
  // d'écriture, la dernière plus courte, comme `note` dans le kit des planches.
  note: <path d="M5 5.5h14M5 10h14M5 14.5h9" />,
  // « Forfait » sur le devis : deux maillons qui se tiennent (sa planche du 9 décembre 2026).
  lien: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
} as const;

export type NomIcone = keyof typeof TRACES;

/**
 * LE DESSIN DE CHAQUE MOYEN, le même partout où il se touche : le ruban
 * « Comment » de « Il m'a payé » et la feuille du moyen de la facture (sa
 * planche du 19 décembre 2026). Deux tables le disaient, l'une avec le crayon
 * et l'euro, l'autre avec le chèque et le billet : le même chèque se dessinait
 * de deux façons d'un écran à l'autre.
 */
export const ICONE_DU_MOYEN: Record<MoyenPropose, NomIcone> = {
  cheque: "cheque",
  virement: "banque",
  especes: "billet",
  carte: "carte",
};

export default function IconeTrait({ nom, taille = 20, epaisseur = 1.75, className }: { nom: NomIcone; taille?: number; epaisseur?: number; className?: string }) {
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={epaisseur}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`flex-none ${className ?? ""}`}
    >
      {TRACES[nom]}
    </svg>
  );
}
