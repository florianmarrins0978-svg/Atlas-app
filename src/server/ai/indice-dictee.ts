import { construireIndiceDictee } from "@/lib/vocabulaire-dictee";
import { termesPourConsigne } from "../repositories/termes-metier";
import { listerCartes } from "../repositories/mots-catalogue";
import { lireGrillePrix } from "../repositories/grille-prix";
import { essenceDeCase } from "@/lib/grille-prix";
import { articleDuPrix } from "@/lib/prix-achat";
import { prixAchatCandidats } from "../repositories/fournisseurs-partenaires";
import type { Ctx } from "../repositories/context";
import { logger } from "../logger";

/**
 * Ce qu'on souffle au transcripteur avant qu'il écoute.
 *
 * **Sa colère du 28 août 2026 : « je lui ai dit désherbage mais il comprend
 * mal ».** Quatre sources, et l'ordre compte — SES mots passent devant, parce
 * que ce sont eux qu'il faut sauver quand la place manque :
 *
 * 1. les essences de SA grille de haie (« Photinia », « Thuya ») : un nom
 *    mal entendu y créerait une case fausse (« Fautigna », le 16 décembre
 *    2026, en voix de synthèse) ;
 * 2. les mots qu'il a ajoutés au catalogue (`mots_catalogue`) ;
 * 3. le vocabulaire du métier tenu par Cause (`termes_metier`) ;
 * 4. le fond de langue d'un paysagiste (`vocabulaire-dictee.ts`).
 *
 * **Un échec ici ne doit JAMAIS empêcher une dictée.** Sans indice, la
 * transcription retombe sur ce qu'elle faisait avant — c'est-à-dire ce qui
 * marchait à peu près. Perdre la dictée pour un vocabulaire manquant serait
 * échanger un mot mal entendu contre une panne.
 */
export async function indicePourDictee(ctx: Ctx): Promise<string> {
  try {
    const [termes, prestations, materiels, cases, achats] = await Promise.all([
      termesPourConsigne(),
      listerCartes(ctx, "prestation"),
      listerCartes(ctx, "materiel"),
      lireGrillePrix(ctx),
      prixAchatCandidats(ctx),
    ]);

    const siens: string[] = cases.map((c) => essenceDeCase(c.cellule.cle)).filter((e): e is string => e !== null);
    for (const carte of [...prestations, ...materiels]) {
      // Le nom de l'entrée d'abord, puis les mots qu'il y a posés : ce sont
      // exactement les tournures qu'il emploie en parlant.
      siens.push(carte.nom, ...carte.mesMots.map((m) => m.mot));
    }
    // **Ce qu'il achète chez ses fournisseurs** (sa capture du 28 décembre
    // 2026) : « Plantation de Nordman » s'écrivait « Norman », et la ligne ne
    // retrouvait plus ses sapins « NORDMAN COUPE ». Le mot de l'article seul,
    // celui que la ligne doit dire pour recevoir le prix (`articleDuPrix`) :
    // ses tailles et ses références prendraient la place de ses propres mots.
    for (const a of achats) {
      const article = a.rubrique === "fournisseur" ? articleDuPrix(a.nom) : null;
      if (article) siens.push(article);
    }
    // Les termes du métier ensuite : ils cadrent le domaine sans être les siens.
    // Seuls les INTITULÉS partent — une consigne de rédaction (« le détail va
    // sous le titre ») n'est pas un mot à entendre, et mangerait la place.
    const duMetier = termes.filter((t) => t.nature !== "regle").map((t) => t.intitule);

    return construireIndiceDictee([...siens, ...duMetier]);
  } catch (erreur) {
    logger.warn("indice_dictee_indisponible", { erreur });
    return construireIndiceDictee();
  }
}
