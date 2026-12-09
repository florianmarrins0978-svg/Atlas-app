import { dansDelaiRetractation, DELAI_RETRACTATION_JOURS, jourIso, jourLisible } from "./jour";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * COMMENCER AVANT LA FIN DU DÉLAI — sa planche du 8 décembre 2026
 * (`appli/soignee/accord-avant-le-delai.html`), codée sur son « tu peux coder »
 * du 9 décembre.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * **Le trou qu'elle ferme.** Un devis signé SANS date, ou sur une date hors du
 * délai, se pose ensuite au planning par le patron. Rien ne lui demandait alors
 * si le premier jour tombait dans les 14 jours de rétractation de son client :
 * des travaux commencés là sans sa demande expresse ne lui sont pas dus s'il se
 * rétracte (L221-25, L221-28). La case existait sur le lien, et sur le papier ;
 * elle manquait au seul geste qui pose après coup.
 *
 * **Trois issues, et c'est lui qui choisit** :
 *
 * | | ce qui s'écrit | ce que voit le client |
 * |---|---|---|
 * | « Lui demander son accord » | `accord_demande_le`, `accord_demande_pour` | la question sur sa page de devis |
 * | « Ajouter sans son accord » | `pose_sans_accord_le`, `pose_sans_accord_par` | rien |
 * | « Choisir un autre jour » | rien | rien |
 *
 * **Tout se lit sur l'ENVOI accepté**, comme `demarrage_anticipe` : l'accord
 * appartient à l'acceptation, et un devis renvoyé repart d'une page blanche.
 *
 * **Les règles vivent ici, sans base** : le serveur s'en sert pour refuser le
 * geste, le planning pour peindre la ligne rouge, la page du client pour poser
 * la question. Une seule écriture de chacune (`CLAUDE.md` §3).
 */

/** Ce qu'il choisit dans la feuille. « Choisir un autre jour » n'écrit rien. */
export type DecisionDAccord = "demander" | "sans_accord";

/** Ce que la règle lit d'un envoi : ses colonnes, rien de calculé. */
export type EnvoiPourLAccord = {
  reponse: "acceptee" | "refusee" | "correction" | null;
  responduAt: Date | string | null;
  demarrageAnticipe: boolean;
  /** Le devis est en sous-traitance : son client est une entreprise, sans délai de rétractation. */
  sousTraitance: boolean;
  poseSansAccordLe: Date | string | null;
  accordDemandeLe: Date | string | null;
  accordDemandePour: string | null;
  accordReponse: "oui" | "attendre" | null;
};

function enDate(v: Date | string): Date {
  return v instanceof Date ? v : new Date(v);
}

/**
 * Le dernier jour du délai, celui que la feuille écrit : accepté le 8, il
 * s'achève le 22 au soir. **Le même compte que `dansDelaiRetractation`**,
 * jamais un second : un jour lu « dans le délai » par l'un et « après » par
 * l'autre ferait poser la question pour un jour où le texte dirait qu'elle
 * ne se pose plus.
 */
export function finDuDelai(responduAt: Date | string): string {
  const base = Date.parse(`${jourIso(enDate(responduAt))}T00:00:00Z`);
  return new Date(base + DELAI_RETRACTATION_JOURS * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Le délai de CE client court-il encore sur ce jour ? Faux pour tout ce qui
 * n'est pas un particulier qui a accepté : un devis sans réponse ne se pose pas
 * par ce chemin (« Poser à sa place » a sa propre case), et une entreprise n'a
 * pas de délai.
 */
function dansSonDelai(envoi: EnvoiPourLAccord, premierJour: string | null): premierJour is string {
  if (!premierJour || envoi.reponse !== "acceptee" || !envoi.responduAt || envoi.sousTraitance) return false;
  return dansDelaiRetractation(premierJour, jourIso(enDate(envoi.responduAt)));
}

/** Sa demande court encore, pour ce jour-là : envoyée, sans réponse. */
function demandeEnCoursPour(envoi: EnvoiPourLAccord, premierJour: string): boolean {
  return envoi.accordDemandeLe !== null && envoi.accordReponse === null && envoi.accordDemandePour === premierJour;
}

/**
 * LE GESTE QUI POSE DOIT-IL OUVRIR LA FEUILLE ?
 *
 * Vrai quand le premier jour du chantier tombe dans son délai et que rien ne
 * l'autorise encore :
 *
 * - **sa demande expresse** (`demarrageAnticipe`), sur son lien ou sur papier,
 *   et quel que soit le jour : elle demande que les travaux commencent avant la
 *   fin, pas à une date précise ;
 * - **sa décision à lui** de poser sans son accord : une fois prise, rien ne se
 *   redemande, sa planche le dit (« Il se déplace sans rien demander ») ;
 * - **une demande déjà partie pour CE jour** : déplacé ailleurs dans le délai,
 *   le message qu'elle a reçu parle d'un autre jour, et la feuille revient.
 */
export function accordADemander(envoi: EnvoiPourLAccord, premierJour: string | null): boolean {
  if (!dansSonDelai(envoi, premierJour)) return false;
  if (envoi.demarrageAnticipe || envoi.poseSansAccordLe !== null) return false;
  return !demandeEnCoursPour(envoi, premierJour);
}

/**
 * « Attend l'accord de Mme Aubry » — la ligne rouge du planning, ET la question
 * sur sa page : les deux disent la même chose, des deux côtés.
 *
 * **Le jour passé, elle se tait** : une attente n'a de sens que pour des
 * travaux qui n'ont pas commencé. Le chantier retiré se tait aussi (pas de
 * premier jour), et sa page ne pose plus la question.
 */
export function accordAttendu(envoi: EnvoiPourLAccord, premierJour: string | null, aujourdHui: string): boolean {
  if (!dansSonDelai(envoi, premierJour) || premierJour < aujourdHui) return false;
  if (envoi.demarrageAnticipe || envoi.poseSansAccordLe !== null) return false;
  return demandeEnCoursPour(envoi, premierJour);
}

/**
 * « Préfère attendre » : le chantier est revenu dans « Sans date », et la
 * ligne y dit « après le 22 décembre » tant que ce jour n'est pas passé.
 * `null` sinon : la ligne reprend ses mots d'avant.
 */
export function attendreJusquAu(envoi: EnvoiPourLAccord, aujourdHui: string): string | null {
  if (envoi.reponse !== "acceptee" || !envoi.responduAt || envoi.accordReponse !== "attendre") return null;
  const fin = finDuDelai(envoi.responduAt);
  return fin >= aujourdHui ? fin : null;
}

/**
 * Ce que le planning en dit, pour un chantier : la ligne rouge sous son nom,
 * ou « après le 22 décembre » dans « Sans date ». `null` : rien de plus
 * qu'aujourd'hui.
 */
export type AccordAuPlanning = { etat: "attendu" | "attendre"; fin: string; qui: string };

export function accordAuPlanning(
  envoi: EnvoiPourLAccord & { qui: string },
  premierJour: string | null,
  aujourdHui: string
): AccordAuPlanning | null {
  if (accordAttendu(envoi, premierJour, aujourdHui)) {
    return { etat: "attendu", fin: finDuDelai(envoi.responduAt as Date | string), qui: envoi.qui };
  }
  const fin = premierJour ? null : attendreJusquAu(envoi, aujourdHui);
  return fin ? { etat: "attendre", fin, qui: envoi.qui } : null;
}

/**
 * « Votre intervention », sur la page de son devis accepté (sa planche du
 * 8 décembre 2026) :
 *
 * - `question` : la case, et « Je confirme cette date » ou « Je préfère attendre » ;
 * - `confirme` : le jour, et ce qu'elle a demandé ;
 * - `attendre` : « Date à convenir », et le jour après lequel il la rappellera.
 *
 * `null` : la page reste celle d'aujourd'hui. **Elle suit le planning**, jamais
 * une date recopiée : un chantier déplacé hors du délai ne pose plus rien.
 */
export type InterventionPourLeClient =
  | { etat: "question"; jour: string; fin: string }
  | { etat: "confirme"; jour: string }
  | { etat: "attendre"; fin: string };

export function interventionPourLeClient(
  envoi: EnvoiPourLAccord,
  premierJour: string | null,
  aujourdHui: string
): InterventionPourLeClient | null {
  if (accordAttendu(envoi, premierJour, aujourdHui)) {
    return { etat: "question", jour: premierJour as string, fin: finDuDelai(envoi.responduAt as Date | string) };
  }
  if (envoi.reponse === "acceptee" && envoi.accordReponse === "oui" && premierJour) {
    return { etat: "confirme", jour: premierJour };
  }
  const fin = premierJour ? null : attendreJusquAu(envoi, aujourdHui);
  return fin ? { etat: "attendre", fin } : null;
}

/**
 * « jeudi 10 », « mardi 1er » : le jour du titre de la feuille, « Commencer
 * le jeudi 10 ? ». Le mois est déjà sous ses yeux, au-dessus du calendrier.
 */
export function jourDuTitre(jour: string): string {
  return jourLisible(jour).split(" ").slice(0, 2).join(" ");
}
