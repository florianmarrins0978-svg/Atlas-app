import type { ErreurIA } from "../../errors";
import type { ZodTypeAny } from "zod";

/**
 * Comment le modèle a ARRÊTÉ d'écrire.
 *
 * **L'information existait, arrivait jusqu'ici, et était jetée.** L'API
 * Anthropic renvoie `stop_reason: "max_tokens"` quand elle a coupé la réponse
 * en plein milieu ; le fournisseur ne lisait que `content`. Une réponse tronquée
 * devenait donc indiscernable d'une réponse hors sujet, et les deux tombaient
 * dans le même repli sans que rien ne dise laquelle.
 *
 * Absente, on ne sait pas : c'est le cas des fournisseurs qui ne le disent pas,
 * et rien ne prétend le contraire.
 */
export type FinDeReponse = "complet" | "tronque";

export type ResultatLLM =
  | { succes: true; texte: string; fin?: FinDeReponse }
  // `debut` : ce qu'une lecture d'image avait écrit quand son plafond l'a
  // arrêtée. **Un échec, et non une réussite à vérifier** : onze lecteurs
  // devaient penser à regarder `fin`, et sept l'oubliaient, en accusant la
  // photo. Seul celui qui sait se servir d'un début (le ticket, dont le total
  // précède les lignes) le réclame.
  | { succes: false; erreur: ErreurIA; debut?: string };

// --- Extension additive (Lot IA-02) : usage d'outils --------------------
// N'affecte pas genererTexte() ni ses appelants existants (extraction).

/**
 * Un appel d'outil, tel que le modèle l'a formulé.
 *
 * **L'identifiant et les paramètres voyagent avec le résultat** (26 septembre
 * 2026). L'historique renvoyé au fournisseur les recopiait en `outil_<Nom>` et
 * `{}` : un outil appelé deux fois dans la même question (ce que fait
 * justement la boucle de correction) portait deux fois le même identifiant,
 * qu'Anthropic refuse, et le modèle relisait ses propres recherches sans
 * savoir ce qu'il avait demandé.
 */
export type AppelOutil = { id: string; outil: string; parametres: unknown };

export type MessageConversation =
  | { role: "user" | "assistant"; contenu: string }
  | { role: "outil"; outil: string; resultat: unknown; id?: string; parametres?: unknown };

export type DefinitionOutil = {
  nom: string;
  description: string;
  schema: ZodTypeAny;
};

export type ResultatLLMAvecOutils =
  | { succes: true; type: "texte"; texte: string; fin?: FinDeReponse }
  // **Plusieurs appels d'un coup** : « Huguette Groupiron » demande à la fois
  // le client, ses chantiers et ses devis. Les servir un par un coûtait un
  // aller-retour chacun sur un budget de huit.
  | { succes: true; type: "appel_outil"; appels: AppelOutil[] }
  | { succes: false; erreur: ErreurIA };

/**
 * Un seul appel, pour les fournisseurs de test et d'essai qui n'en formulent
 * jamais plusieurs. L'identifiant n'a besoin que d'être unique dans la
 * conversation.
 */
let compteurAppels = 0;
export function unAppel(outil: string, parametres: unknown): ResultatLLMAvecOutils {
  compteurAppels++;
  return { succes: true, type: "appel_outil", appels: [{ id: `appel_${compteurAppels}`, outil, parametres }] };
}

export interface FournisseurLLM extends FournisseurVision {
  nom: string;
  /**
   * Rédiger, à partir d'une consigne et d'un message.
   *
   * **TROIS emplacements, et la distinction est une frontière de sécurité** —
   * lot de clôture, 29 août 2026 :
   *
   * | | |
   * |---|---|
   * | `systeme` | les RÈGLES. Écrites par nous, jamais par un utilisateur |
   * | `message` | la DONNÉE à traiter — une dictée, un texte collé |
   * | `contexte` | des EXEMPTLES appris, écrits par des humains. Données, jamais instructions |
   *
   * **Pourquoi `contexte` ne peut pas être collé dans `message`.** Le repli de
   * lecture littérale (`lireLitteralement`) analyse `message` mot à mot pour en
   * tirer des prestations. Y mêler des exemples lui ferait lire les exemples
   * comme la dictée — et ce repli sert AUSSI quand un vrai fournisseur répond à
   * côté, donc en production.
   *
   * **Ni dans `systeme`.** C'est la position de plus haute autorité : un libellé
   * rédigé comme un ordre y devient une règle pour toutes les extractions
   * suivantes. C'était le cas avant ce lot.
   */
  genererTexte(systeme: string, message: string, contexte?: string): Promise<ResultatLLM>;
  // Optionnel : un fournisseur qui ne le supporte pas (stub) reste valide.
  genererAvecOutils?(
    systeme: string,
    historique: MessageConversation[],
    outils: DefinitionOutil[]
  ): Promise<ResultatLLMAvecOutils>;
}

// --- Extension additive (13 août 2026) : lire une IMAGE ------------------
//
// **Pourquoi elle est arrivée après coup.** L'interface ne savait manipuler que
// du texte : `genererTexte(systeme, message)`. Le patron a demandé de scanner
// ses tickets de gazole — *« on passe les tickets devant, il les scanne et les
// intègre automatiquement »* — et la vision n'existait nulle part dans ce
// dépôt.
//
// **Optionnelle, comme `genererAvecOutils`.** Un fournisseur qui ne la porte
// pas reste valide : l'écran retombe alors sur la saisie à la main plutôt que
// de refuser le geste. Faire semblant d'avoir lu serait pire que de ne rien
// lire — un chiffre faux entré tout seul coûte plus cher que pas de chiffre.

export type ImagePourLecture = {
  /** Les octets de l'image, en base64 — sans le préfixe `data:`. */
  base64: string;
  /**
   * « image/jpeg », « image/png », « image/webp », ou « application/pdf » :
   * une attestation d'assureur arrive presque toujours en PDF (7 octobre 2026).
   */
  mimeType: string;
};

/**
 * Ce qu'on peut régler sur une lecture d'image — et pourquoi ça se règle.
 *
 * **`modele` existe parce qu'il était écrit EN DUR.** `claude-sonnet-4-6`
 * vivait dans le fournisseur Anthropic, ce qui obligeait à rebâtir
 * l'application pour changer de modèle. Absent, le fournisseur garde son
 * défaut : rien ne change pour la lecture des tickets.
 *
 * **`maxTokens` est obligatoire : chaque lecture dit la place de SA réponse.**
 * Un raccourci (`lireImage`) la fixait à 512 pour tout le monde, du temps où un
 * ticket rendait cinq champs. Le croquis y a été coupé (21 octobre 2026), puis
 * le ticket lui-même le jour où il a recopié ses lignes (22 décembre), chaque
 * fois sans que l'appelant voie ce plafond. Il n'y a plus de raccourci, ni de
 * valeur par défaut.
 */
export type OptionsVision = {
  maxTokens: number;
  modele?: string;
};

export interface FournisseurVision {
  // **Une ou plusieurs images** (20 août 2026) : le diagnostic végétal peut
  // demander UNE photo complémentaire — « photographiez le dessous de la
  // feuille » — et doit alors présenter les deux ensemble : séparées, la
  // seconde perdrait le contexte de la première, et c'est justement leur
  // rapprochement qui départage deux hypothèses.
  //
  // Optionnelle, comme les autres : un fournisseur qui ne la porte pas reste
  // valide, et l'écran annonce que l'analyse automatique n'est pas disponible
  // plutôt que de faire semblant.
  lireImages?(
    systeme: string,
    consigne: string,
    images: ImagePourLecture[],
    options: OptionsVision
  ): Promise<ResultatLLM>;
}
