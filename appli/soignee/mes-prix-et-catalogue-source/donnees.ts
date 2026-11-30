/**
 * Les données de la planche, et d'où chacune vient. Rien n'est inventé au-delà
 * de ce que le dépôt porte déjà (`CLAUDE.md` §4, `docs/AGENT.md` §3).
 *
 *   les grilles      `GRILLES_PAR_DEFAUT`, celles d'une entreprise qui n'a rien
 *                    réglé (`src/lib/grille-prix.ts`) ;
 *   les trois prix   d'abattage : SON chêne de 70 cm, 600 € au pied, 1 000 € en
 *                    démontage, 1 400 € avec rétention (en tête du même fichier) ;
 *                    70 cm tombe dans « 60 à 70 cm », la borne haute est incluse ;
 *   la haie          son devis du 5 août, 350 € pour 20 ml, soit 17,50 € le mètre,
 *                    rangé depuis un devis ;
 *   le catalogue     `seedCatalogue()` (`src/server/db/seed.ts`) : Élagage et Nacelle ;
 *   le mot entendu   « écime », l'exemple du code (`MesMots.tsx`, `MotsProposes.tsx`).
 */
import { GRILLES_PAR_DEFAUT } from "@/lib/grille-prix";
import type { CarteCatalogue } from "@/lib/mots-catalogue";
import type { MotPropose } from "@/lib/mots-a-retenir";

export const GRILLES = GRILLES_PAR_DEFAUT;

export type CasePrix = { nature: string; cle: string; prix: string; origine: "saisi" | "devis" };

export const CASES: CasePrix[] = [
  { nature: "abattage", cle: "au_pied|d60", prix: "600.00", origine: "saisi" },
  { nature: "abattage", cle: "demontage|d60", prix: "1000.00", origine: "saisi" },
  { nature: "abattage", cle: "demontage_retention|d60", prix: "1400.00", origine: "saisi" },
  { nature: "haie", cle: "ml", prix: "17.50", origine: "devis" },
];

export const PRESTATIONS: CarteCatalogue[] = [
  {
    id: "elagage",
    nom: "Élagage",
    motsCommuns: ["sapin", "arbre", "conifère", "abattage", "démontage", "dessouchage"],
    mesMots: [],
    aMoi: false,
  },
];

export const MATERIELS: CarteCatalogue[] = [
  { id: "nacelle", nom: "Nacelle", motsCommuns: ["plateforme élévatrice"], mesMots: [], aMoi: false },
];

export const PROPOSES: MotPropose[] = [
  { mot: "écime", entreeId: "elagage", entreeNom: "Élagage", extrait: "faut m'écimer le tilleul du fond" },
];
