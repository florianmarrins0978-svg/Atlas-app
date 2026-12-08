// Comment un salarié s'appelle à l'écran — et quand il ne s'écrit rien.
//
// **Sa demande du 10 août 2026, qui a créé ce fichier :** *« soit équipe A
// équipe B, soit l'utilisateur pourra mettre des noms et prénoms. Mais s'il n'a
// pas d'équipe et qu'il ne met rien, il ne faut pas qu'il y ait quand même
// écrit équipe A équipe B. »*
//
// **Sa demande du 26 août 2026, qui l'a coupé en deux** (planche 97, réponse
// **A**) : *« un curseur + ou − qui définit le nombre de salariés que possède
// l'entreprise et pouvoir affilier des noms. Ceux-là permettront d'ajouter ces
// noms au chantier, et plus les équipes A ou B. Néanmoins les équipes doivent
// toujours servir à définir le niveau de remplissage du planning : 2 équipes =
// 2 chantiers par jour, comme avant, ça ne bouge pas. »*
//
// ─────────────────────────────────────────────────────────────────────────────
// **DEUX NOMBRES, DEUX MÉTIERS — et c'est tout l'objet de la coupure.**
//
//   · `entreprises.nombre_equipes`   → la CAPACITÉ du planning. Elle ne nomme
//                                      personne, et plus une seule fonction
//                                      d'ici ne la lit pour écrire un libellé.
//   · `entreprises.nombre_salaries`  → combien de GENS, donc combien de noms se
//                                      règlent et s'affilient à une
//                                      demi-journée de chantier.
//
// Tant qu'un seul chiffre portait les deux, régler l'un déréglait l'autre en
// silence : monter la capacité à trois faisait apparaître une « Équipe C » que
// personne n'employait, et un artisan à quatre salariés mais un seul chantier à
// la fois n'avait aucun moyen de le dire.
//
// **« Équipe A / B » a donc disparu du vocabulaire**, à sa demande expresse. Le
// repli d'un salarié sans nom est son RANG — « Salarié 3 ».
// ─────────────────────────────────────────────────────────────────────────────
//
// **UNE SEULE FONCTION décide d'un libellé.** Elle sert au planning, à la
// revalidation serveur et aux documents. Deux implémentations divergeraient, et
// le jour où elles divergent l'écran promet quelqu'un que le serveur ne connaît
// pas. C'est la règle de `CLAUDE.md` §3, et elle a déjà été payée ailleurs
// (`ARCHITECTURE.md` §50).

/**
 * Le maximum de salariés réglables — et la borne du `rang` en base
 * (`CHECK ("rang" >= 1 AND "rang" <= 20)`, migration 0034).
 *
 * Les deux doivent rester d'accord : un écran qui proposerait un vingt et
 * unième rang ferait échouer l'écriture sans rien expliquer.
 */
export const MAX_SALARIES = 20;

/**
 * Le maximum d'équipes — la capacité du planning
 * (`CHECK ("nombre_equipes" >= 1)`, migration 0019, plafonnée ici).
 */
export const MAX_EQUIPES = 20;

/** Un salarié tel que la base le porte — `nom` absent est un état normal. */
export type SalarieNommable = {
  /** 1 à 20. Décide du repli et de l'ordre. */
  rang: number;
  nom?: string | null;
};

/**
 * Comment ce salarié s'écrit — ou `null` quand il ne faut RIEN écrire.
 *
 * Trois cas, et le premier est celui que le patron a nommé le 10 août :
 *
 * 1. **Aucun salarié → `null`.** Un artisan seul n'a personne à distinguer.
 *    Écrire un nom d'organisation à quelqu'un qui travaille seul serait lui
 *    inventer une entreprise qu'il n'a pas.
 * 2. **Un nom écrit → ce nom**, débarrassé de ses espaces. Un champ contenant
 *    trois espaces n'est pas un nom : le traiter comme tel afficherait une
 *    ligne vide, indiscernable de sa voisine.
 * 3. **Rien d'écrit → « Salarié N ».** C'est un repli assumé, pas une
 *    invention : il ne prétend rien savoir de personne, mais on ne laisse
 *    jamais deux lignes indiscernables sur un écran où l'on coche.
 *
 * **Le repli EXISTE, et ce n'est pas un détail de confort.** Le laisser tomber
 * ferait disparaître des cases à cocher pour tous ceux qui n'ont pas encore
 * tapé les prénoms de leurs gars : leurs chantiers deviendraient du jour au
 * lendemain impossibles à attribuer, sans un mot pour le dire.
 *
 * `null` veut dire « n'écris rien », jamais « écris une chaîne vide ».
 * L'appelant doit alors omettre l'élément, pas afficher du blanc.
 */
export function libelleSalarie(
  salarie: SalarieNommable | null | undefined,
  nombreSalaries: number
): string | null {
  // Zéro salarié : rien à distinguer, donc rien à écrire. Le compteur est borné
  // à 0 côté écran comme côté serveur, mais une valeur aberrante en base ne doit
  // pas se traduire par un nom inventé.
  if (!Number.isFinite(nombreSalaries) || nombreSalaries <= 0) return null;

  const ecrit = salarie?.nom?.trim();
  if (ecrit) return ecrit;

  if (!salarie) return null;
  const rang = Math.trunc(salarie.rang);
  if (rang < 1 || rang > MAX_SALARIES) return null;
  return `Salarié ${rang}`;
}

/**
 * Les salariés à montrer, dans l'ordre, pour un nombre donné.
 *
 * Complète les rangs manquants : le patron peut avoir nommé le troisième sans
 * jamais avoir touché le deuxième, et le deuxième doit quand même exister à
 * l'écran. Écarte ce qui dépasse le compteur — ces lignes sont conservées en
 * base à dessein (redescendre puis remonter ne perd pas un nom), mais elles ne
 * se montrent pas.
 *
 * **Le plancher est ZÉRO, et non un.** C'est ce qui distingue ce compteur de
 * celui des équipes : un artisan seul n'a aucun salarié, et lui montrer une
 * ligne « Salarié 1 » l'inviterait à se nommer lui-même.
 */
export function salariesAffiches<T extends SalarieNommable>(
  salaries: readonly T[],
  nombreSalaries: number
): (T | SalarieNommable)[] {
  const brut = Math.trunc(nombreSalaries);
  const borne = Math.min(MAX_SALARIES, Math.max(0, Number.isFinite(brut) ? brut : 0));
  const parRang = new Map(salaries.map((e) => [e.rang, e]));
  return Array.from({ length: borne }, (_, i) => parRang.get(i + 1) ?? { rang: i + 1, nom: null });
}

/**
 * Le rang du patron sur une demi-journée (migration 0216). Les salariés vont
 * de 1 à `MAX_SALARIES` ; 0 n'en désigne aucun, et `libelleSalarie` n'en tire
 * jamais un nom : « Vous » s'écrit là où il se coche.
 */
export const RANG_DU_PATRON = 0;

/**
 * Ce qu'il faut savoir du patron pour écrire sa coche : le nom qu'il s'est
 * donné sur la ligne « Vous » (migration 0217), et qui lit.
 */
export type PatronAuPlanning = {
  /** Le nom tapé sur sa ligne, ou `null` : jamais nommé, ou effacé. */
  nom: string | null;
  /** Le patron lit-il son propre planning, ou l'un de ses salariés ? */
  vuParLuiMeme: boolean;
};

/** Le patron qui lit, sans nom choisi : sa coche se lit « Vous ». */
export const PATRON_SANS_NOM: PatronAuPlanning = { nom: null, vuParLuiMeme: true };

/**
 * Le nom d'une coche sur une demi-journée : le patron, puis le nom du salarié,
 * son rang en repli. Le planning et l'écran d'envoi l'écrivent sous la même
 * pastille : une seule lecture.
 *
 * **Le nom qu'il s'est donné d'abord** (sa demande du 7 décembre 2026 : *« si
 * l'utilisateur a envie de mettre son prénom plutôt que vous, c'est possible ?
 * Il faut que ça le soit »*), et pour tout le monde : c'est le même homme, que
 * ce soit lui ou un salarié qui lise.
 *
 * **Sans nom, « Vous » pour le patron qui lit, « Le patron » pour les autres** :
 * un salarié qui ouvre le planning lirait sinon « Vous » sur un chantier où il
 * n'est pas.
 */
export function nomDeLaCoche(
  rang: number,
  salaries: readonly SalarieNommable[],
  nombreSalaries: number,
  patron: PatronAuPlanning
): string {
  if (rang === RANG_DU_PATRON) return patron.nom?.trim() || (patron.vuParLuiMeme ? "Vous" : "Le patron");
  return libelleSalarie(salaries.find((e) => e.rang === rang) ?? null, nombreSalaries) ?? `Salarié ${rang}`;
}

/**
 * Son nom sur un papier : la fiche de sécurité, la fiche du chantier (sa
 * réponse du 7 décembre 2026, *« oui je veux y figurer »*).
 *
 * **Jamais « Vous »** : un papier n'a pas de lecteur, il se lit sur le chantier
 * ou chez le client. Le nom qu'il s'est donné sur la ligne « Vous » d'abord,
 * comme au planning ; sinon celui de son compte, plutôt que « Le patron » sur
 * un document qui doit dire qui était là. La coche le lit par la même règle.
 */
export function nomDuPatronSurUnPapier(choisi: string | null, duCompte: string | null): string {
  return nomDeLaCoche(RANG_DU_PATRON, [], 0, { nom: choisi?.trim() || duCompte, vuParLuiMeme: false });
}

/**
 * Ce qui se coche sur une demi-journée : « Vous » d'abord quand il part sur
 * les chantiers (`patronSeCoche`), puis les salariés. **La liste des absents
 * n'en passe pas par ici** : un congé se note par salarié, le patron n'en a pas.
 */
export function lignesACocher<T extends SalarieNommable>(
  salaries: readonly T[],
  patron: boolean
): (T | SalarieNommable)[] {
  return patron ? [{ rang: RANG_DU_PATRON, nom: null }, ...salaries] : [...salaries];
}

/** Ce qui décide du remplissage : combien de chantiers par jour, et combien de gens. */
export type Effectif = {
  /** `entreprises.nombre_equipes` : combien de chantiers tiennent dans une demi-journée. */
  capacite: number;
  /** Combien de gens on coche sur les chantiers : `effectifDe` le compte. */
  personnes: number;
};

/** Ce que l'entreprise a réglé, tel que la base le porte. */
export type ReglageDeLEquipe = {
  nombreEquipes: number;
  nombreSalaries: number;
  patronSurLesChantiers: boolean;
};

/**
 * « Vous » se coche-t-il sur une demi-journée ?
 *
 * **Seulement s'il part sur les chantiers ET qu'il a des salariés** : la
 * planche choisie le 7 décembre 2026 fait partir la ligne avec eux, *« seul,
 * il n'y a rien à cocher »*. Les réglages, le planning et le serveur qui
 * accepte la coche lisent tous cette fonction (`CLAUDE.md` §3).
 */
export function patronSeCoche(reglage: Omit<ReglageDeLEquipe, "nombreEquipes">): boolean {
  return reglage.patronSurLesChantiers && entier(reglage.nombreSalaries) > 0;
}

/**
 * L'effectif du planning : la capacité, et les gens, patron compris quand il
 * se coche. **Chaque chemin d'occupation le construit ici** (le planning,
 * l'écran d'envoi, la réponse du client) : un chemin qui oublierait le patron
 * fermerait un jour que les autres laissent ouvert.
 */
export function effectifDe(reglage: ReglageDeLEquipe): Effectif {
  return {
    capacite: reglage.nombreEquipes,
    personnes: entier(reglage.nombreSalaries) + (patronSeCoche(reglage) ? 1 : 0),
  };
}

/** Ce qu'une demi-journée porte, compté par l'appelant. */
export type DemiACompter = {
  chantiers: number;
  /** Les gens cochés, chantier par chantier, un chantier sans personne en comptant un. */
  gensSurLesChantiers: number;
  /** Les salariés absents ce jour-là. */
  absents: number;
};

const entier = (n: number) => Math.max(0, Math.trunc(n) || 0);

/**
 * La capacité, jamais moins d'un : `nombre_equipes` vaut au moins 1 en base,
 * mais une entreprise absente rendrait 0, et la charge deviendrait l'infini.
 * Le planning divise par elle ; `placesPrises` la compare. Une seule lecture.
 */
export function capaciteDe(effectif: Effectif): number {
  return Math.max(1, entier(effectif.capacite));
}

/**
 * Combien de places de chantier une demi-journée a prises, sur `capacite`.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **C'EST LA SEULE PIÈCE OÙ LES DEUX NOMBRES SE RENCONTRENT**, et la règle est
 * la sienne, validée le 7 décembre 2026 sur quatre cas (`TODO.md`) : complet
 * quand les chantiers atteignent la capacité ; ou quand tout le monde est pris,
 * mais seulement s'il y a au moins autant de personnes que de chantiers par
 * jour.
 *
 * **Ce qu'elle remplace, et pourquoi.** Chaque personne cochée valait une place
 * de chantier, plafonnée à la capacité, sans que la fonction sache combien de
 * gens l'entreprise compte. Juste quand gens et capacité coïncident (son
 * entreprise : Julien et Antoine, 2 chantiers par jour), faux dès qu'ils
 * diffèrent : son collègue, 3 personnes à 2 chantiers, voyait « complet » avec
 * deux d'entre elles sur un seul chantier, alors qu'il restait la troisième.
 *
 * **Autant de gens que de chantiers ou plus** : une personne mène un chantier
 * au plus. Il reste donc le moins des deux, chantiers possibles et personnes
 * libres, et un absent est une personne prise. À gens égal à la capacité, le
 * résultat est celui d'avant, au chiffre près.
 *
 * **Moins de gens que de chantiers** : une personne en fait plusieurs, *« même
 * seul, il peut peut-être faire 2 chantiers dans la même journée »*. Seuls les
 * chantiers comptent ; un absent retire une place, comme avant.
 *
 * **Au-delà, ce sont les chantiers qui débordent, jamais les gens** : des gars
 * cochés sur deux chantiers à la fois ne font pas passer un jour « au-delà ».
 *
 * **Zéro coché vaut un** se compte chez l'appelant, chantier par chantier : un
 * chantier posé occupe du monde même quand personne n'y est encore nommé.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export function placesPrises(demi: DemiACompter, effectif: Effectif): number {
  const capacite = capaciteDe(effectif);
  const personnes = entier(effectif.personnes);
  const chantiers = entier(demi.chantiers);
  if (chantiers >= capacite) return chantiers;
  const absents = entier(demi.absents);
  if (personnes < capacite) return Math.min(capacite, chantiers + absents);
  const libres = Math.max(0, personnes - entier(demi.gensSurLesChantiers) - absents);
  return Math.max(chantiers, capacite - libres);
}

/**
 * La phrase qui accompagne le compteur d'ÉQUIPES, dans Réglages.
 *
 * **Sa dictée du 26 août 2026, mot pour mot :** *« marque chantiers menés en
 * même temps, et en dessous en gris marque "2 chantiers par jour, c'est ce qui
 * remplit votre planning" — le chiffre bouge en fonction du nombre d'équipes »*.
 *
 * **Le chiffre est DANS la phrase, et c'est tout le point.** L'ancienne version
 * décrivait la règle sans jamais la chiffrer — « un jour reste proposé tant
 * qu'une équipe est libre » — si bien que le compteur et sa légende se lisaient
 * séparément. Le nombre écrit deux fois, une fois gros et une fois dans la
 * phrase, dit ce que le réglage PRODUIT et non ce qu'il est.
 *
 * **Aucun mot de métier ici**, et c'est une consigne explicite : « chantiers de
 * front » a été soumis au patron et rejeté — *« pour moi rien »*.
 *
 * ─── ELLE DIT MAINTENANT LA COULEUR, et rend donc DEUX morceaux ───────────
 *
 * **Sa demande du 31 août 2026, planche 99, réponse A :** *« écrit deux
 * chantiers par jour, planning complet, et met le petit carré vert foncé avec
 * écrit "complet" du planning »*, sur l'écran Réglages — *« c'est sur cette
 * page que doit se faire la modification »*.
 *
 * *« C'est ce qui remplit votre planning »* disait que le réglage remplissait
 * le planning ; il ne montrait pas CE QU'ON Y VERRA — et ce qu'on y voit est
 * une couleur. Le réglage vivait sur un écran, sa conséquence sur un autre.
 *
 * **Pourquoi deux morceaux plutôt qu'une phrase.** Entre les deux se glissent
 * le carré du planning et son mot, qui ne sont pas du texte : le carré se peint
 * avec `fondDeLEtat` et le mot se lit dans `MOT_ETAT` (`planning-jour.ts`).
 * Les écrire ici en clair ferait deux sources pour une seule couleur et deux
 * rédactions pour un seul mot — et un `#2f3b2f` posé dans un écran serait faux
 * sur les deux chartes sombres (`CLAUDE.md` §3).
 */
export function phraseDuCompteur(nombreEquipes: number): { avant: string; apres: string } {
  const n = Math.max(1, Math.trunc(nombreEquipes) || 1);
  const combien = n <= 1 ? "Un chantier" : `${n} chantiers`;
  // **UNE SEULE PHRASE, ET PLUS DEUX — sa correction du 8 septembre 2026 :**
  // *« deux chantiers par jour pour un planning complet »*, et le carré vert
  // foncé à la fin.
  //
  // Elle disait « 2 chantiers par jour. Planning ▪ complet. » — deux phrases
  // courtes collées, dont la seconde n'avait pas de verbe. Le lien entre les
  // deux — c'est CE nombre qui remplit la journée — se devinait ; il s'écrit
  // maintenant, avec le mot « pour ».
  return { avant: `${combien} par jour pour un planning`, apres: "." };
}

/**
 * La phrase qui accompagne le compteur de SALARIÉS.
 *
 * Elle dit ce que le réglage change — quels noms se cocheront sur une
 * demi-journée —, jamais ce qu'il est. Et elle ne parle pas d'équipes : les deux
 * compteurs sont côte à côte, et les mélanger dans une phrase remettrait dans
 * la tête du patron la confusion qu'on vient de retirer du code.
 */
export function phraseDesSalaries(nombreSalaries: number): string {
  return nombreSalaries <= 0
    ? "Seul : rien à cocher sur un chantier."
    : "Leurs noms se cochent sur chaque demi-journée.";
}
