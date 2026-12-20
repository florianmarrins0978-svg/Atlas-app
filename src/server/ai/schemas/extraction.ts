import { z } from "zod";
import type { ErreurIA } from "../errors";

// Une prestation ou un matériel détecté dans la dictée. Seul `libelle` est
// obligatoire : tout le reste reste nul tant que le texte ne le mentionne pas
// explicitement. `aConfirmer` signale une donnée présente mais incertaine —
// jamais un moyen de combler un vide par une supposition.
export const LigneExtraiteSchema = z.object({
  libelle: z.string().min(1),
  description: z.string().nullable().default(null),
  quantite: z.string().nullable().default(null),
  unite: z.string().nullable().default(null),
  /**
   * La nature du travail, prise dans une liste FERMÉE (`natures-prestation.ts`).
   *
   * **Une liste, pas un champ libre** : laisser un modèle nommer lui-même les
   * natures fabriquerait une taxonomie qui dérive à chaque dictée, et le
   * regroupement des lignes de devis avec elle. Ce qui n'est pas dans la liste
   * revient `null` — et `null` veut dire « on ne sait pas », jamais « c'est un
   * abattage ». Le travail garde alors sa propre ligne, à chiffrer.
   *
   * `.optional()` : les brouillons enregistrés avant le 27 août 2026 n'ont pas
   * ce champ, et doivent continuer à se relire sans erreur. Un défaut à `null`
   * l'aurait rendu obligatoire à l'écriture, ce qui n'apporte rien ici : les
   * lecteurs écrivent tous `?? null`.
   */
  nature: z.string().nullable().optional(),
  /**
   * L'espèce, **uniquement si elle est prononcée** — « un érable », « du
   * laurier ». Jamais déduite : un chêne et un peuplier ne s'abattent pas
   * pareil, et se tromper d'espèce fait rappeler un prix qui n'a rien à voir.
   */
  espece: z.string().nullable().optional(),
  /**
   * Le prix HT qu'il a PRONONCÉ pour ce travail : « j'estime le prix à
   * 500 € ». Jamais proposé par le modèle, c'est sa parole, recopiée.
   *
   * La case n'existait pas avant le 21 octobre 2026, et la consigne interdisait
   * tout prix : le montant qu'il venait de dicter se perdait ici, et le devis
   * lui redemandait de le remplir. Ce qui n'est pas un nombre est écarté plus
   * loin (`montantDicte`) : un prix flou ne devient jamais un montant.
   *
   * `.optional()` pour les brouillons enregistrés avant cette date.
   */
  prix: z.string().nullable().optional(),
  /**
   * Le prix qu'il a prononcé À L'UNITÉ : « 50 € le mètre carré ». Le total se
   * calcule ici, avec sa quantité (`structureDeLaPrestation`), jamais par le
   * modèle.
   *
   * La case n'existait pas avant le 15 décembre 2026 : « 30 m² à 50 € le m² »
   * n'avait que `prix`, le montant de la ligne entière, et rien ne disait si le
   * modèle y mettrait 50 ou 1 500. Un 50 posé en total vendait l'allée 50 €.
   *
   * `.optional()` pour les brouillons enregistrés avant cette date.
   */
  prixUnitaire: z.string().nullable().optional(),
  /**
   * Ce qu'il dit de la FAÇON de faire ce travail, en une phrase propre :
   * « Suppression du bois mort, allègement, rétention des grosses charpentières
   * qui partent vers le voisin. » Elle s'écrit sous le nom de la ligne du devis
   * (sa planche du 4 novembre 2026, `src/lib/detail-de-la-ligne.ts`).
   *
   * `.optional()` pour les brouillons enregistrés avant cette date.
   */
  detail: z.string().nullable().optional(),
  /**
   * Pour un accessoire (évacuation, broyage, billonnage) : le libellé du
   * travail de cette dictée qu'il sert, recopié tel que le modèle l'a écrit
   * (sa capture du 8 décembre 2026, `accessoire-et-son-travail.ts`). Sans lui,
   * « l'évacuation des déchets de l'arrachage de l'olivier » allait sous le
   * premier travail dicté.
   *
   * `.optional()` pour les brouillons enregistrés avant cette date.
   */
  accompagne: z.string().nullable().optional(),
  /**
   * La forme de son libellé, telle qu'il l'a dictée (« en gras », « police
   * 20 ») : posée par `extraction-service.ts` en relisant les balises du
   * modèle (`forme-dictee.ts`), jamais rendue par le modèle lui-même. Relue
   * contre la liste fermée à chaque usage.
   */
  miseEnForme: z.unknown().optional(),
  aConfirmer: z.boolean().default(false),
});

export type LigneExtraite = z.infer<typeof LigneExtraiteSchema>;

// Modèle du brouillon structuré. Volontairement plat et restreint au strict
// nécessaire du MVP : chaque champ correspond à une information que l'artisan
// dicte réellement sur un chantier. Tout champ non mentionné vaut null ou [] —
// il n'existe aucune valeur par défaut « plausible ».
export const PropositionExtractionSchema = z.object({
  prestations: z.array(LigneExtraiteSchema).default([]),
  materiel: z.array(LigneExtraiteSchema).default([]),
  dureePrevue: z.string().nullable().default(null),
  tailleEquipe: z.string().nullable().default(null),
  gestionDechets: z.string().nullable().default(null),
  contraintesAcces: z.string().nullable().default(null),
  remarques: z.string().nullable().default(null),
  ambiguites: z.array(z.string()).default([]),
  informationsManquantes: z.array(z.string()).default([]),
});

export type PropositionExtraction = z.infer<typeof PropositionExtractionSchema>;

/**
 * D'où vient la proposition.
 *
 * `"modele"` : un modèle de langage a lu la dictée et l'a comprise.
 * `"litterale"` : personne ne l'a comprise — elle a été **recopiée** segment par
 * segment, faute de fournisseur disponible ou exploitable. Le résultat reste
 * fidèle à ce qui a été dit, mais il ignore qu'un chêne mort s'abat et qu'une
 * haie se taille. Les écrans doivent le dire au patron : présenter une
 * recopie comme une analyse serait lui mentir sur ce qu'il relit.
 */
export type LectureDictee = "modele" | "litterale";

export type ResultatExtraction =
  | { succes: true; proposition: PropositionExtraction; lecture: LectureDictee; motifRepli?: string }
  | { succes: false; erreur: ErreurIA };

// Brouillon vide — état de départ explicite, jamais un objet partiellement
// rempli. Utilisé quand aucune analyse n'a encore eu lieu.
export function brouillonVide(): PropositionExtraction {
  return PropositionExtractionSchema.parse({});
}
