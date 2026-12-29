import type { ZodTypeAny } from "zod";
import type { Ctx } from "../../repositories/context";

// Contexte d'exécution d'un outil : jamais composé par le client ni par le
// LLM — construit côté serveur à partir de la conversation en cours.
export type ContexteOutil = { ctx: Ctx; chantierId: string | null };

export interface Outil {
  nom: string;
  /**
   * Ce que le patron lit sous « Sources » quand l'assistant s'en est servi. Porté
   * par l'outil, et non par une table de l'écran : la table n'en nommait que 13
   * sur 34, et les autres s'affichaient sous leur nom de code (« RechercherChantier »,
   * vu dans la visite guidée le 28 décembre 2026).
   */
  libelle: string;
  description: string;
  schema: ZodTypeAny;
  executer(contexte: ContexteOutil, parametres: unknown): Promise<unknown>;
}
