// Formatage et calculs sur un JOUR (« AAAA-MM-JJ »), partagés par la page du
// client et son formulaire.
//
// Volontairement sans `new Date(iso)` : une date de ce format désigne un jour,
// pas un instant. La passer par le constructeur la décalerait selon le fuseau
// du visiteur — un chantier calé le lundi 23 s'afficherait « dimanche 22 » chez
// une partie des clients, ce qui est pire qu'inutile sur un devis.

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
/**
 * **La seule table des mois du dépôt** (`scripts/test-premier-du-mois.ts`).
 * Sept autres s'écrivaient à la main jusqu'au 19 décembre 2026, et celle du
 * titre d'une période composait « 1 septembre 2026 » sans l'ordinal.
 */
export const MOIS_LONGS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

/**
 * « 1er », « 12 » : le quantième. Le premier du mois est le seul ordinal en
 * français : « 1er août », jamais « 1 août ». Sur un devis, cette faute se
 * remarque.
 *
 * `toLocaleDateString` ne connaît pas l'ordinal : dix-neuf écrans l'employaient
 * (« samedi 1 août 2026 »), cinq autres recomposaient la date sans lui. Une date
 * en lettres passe par ce fichier, et `scripts/test-premier-du-mois.ts` refuse
 * qu'elle s'écrive à côté. Seules deux copies restent, celles qui écrivent
 * « 1ᵉʳ » : laquelle des deux écritures garder est sa décision (`TODO.md`).
 */
function quantieme(j: number): string {
  return j === 1 ? "1er" : String(j);
}

/**
 * « lundi 23 mars », « samedi 1er août » — et « lundi 8 février 2027 ».
 *
 * **L'année n'apparaît que si ce n'est pas la nôtre**, et cette exception est
 * arrivée avec les dates lointaines (8 août 2026). Depuis que le patron peut
 * proposer un chantier à dix-huit mois, « lundi 8 février » ne désigne plus rien
 * : février prochain, ou celui d'après ? Il enverrait une date à un an d'écart
 * de ce qu'il croit, et son client la lirait de même.
 *
 * L'ajouter partout aurait alourdi les quatre-vingt-dix-neuf cas sur cent où
 * elle ne sert à rien — un devis pour jeudi prochain n'a pas besoin de son
 * millésime.
 */
export function jourLisible(iso: string, aujourdHui: Date = new Date()): string {
  const [a, m, j] = iso.split("-").map(Number);
  if (!a || !m || !j) return iso;
  const annee = a === aujourdHui.getUTCFullYear() ? "" : ` ${a}`;
  return `${jourEtMoisEnLettres(a, m, j)}${annee}`;
}

/**
 * « Mardi 22 septembre 2026 » — le jour écrit comme le titre d'un mois
 * (« Septembre 2026 », `titreDeLaPeriode`), le nom du jour en plus.
 *
 * Sa demande du 22 septembre 2026, pour le jour du passage de la fiche de
 * chantier. **L'année y est toujours**, contrairement à `jourLisible` : c'est un
 * titre, et le titre du mois la porte.
 */
export function jourEnTitre(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  if (!a || !m || !j) return iso;
  const texte = `${jourEtMoisEnLettres(a, m, j)} ${a}`;
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/**
 * « 9 octobre 2026 », « 1er août 2026 » — la date d'une lettre : ni le nom du
 * jour, ni l'année qu'on sous-entend. Une mise en demeure se relit devant un
 * juge, parfois l'année suivante.
 */
export function jourDeLettre(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  if (!a || !m || !j) return iso;
  return `${quantieme(j)} ${MOIS_LONGS[m - 1]} ${a}`;
}

/** « mardi 22 septembre », « samedi 1er août » : ce que les deux écritures partagent. */
function jourEtMoisEnLettres(a: number, m: number, j: number): string {
  const jourSemaine = JOURS[new Date(Date.UTC(a, m - 1, j)).getUTCDay()];
  return `${jourSemaine} ${quantieme(j)} ${MOIS_LONGS[m - 1]}`;
}

/**
 * « samedi 1er août » : le jour de semaine, sans l'année ni la majuscule. Pour
 * un repère où l'année va de soi (la case d'un calendrier, la journée du
 * planning) ; `jourLisible` l'ajoute quand elle n'est pas la nôtre.
 */
export function jourSansAnnee(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  if (!a || !m || !j) return iso;
  return jourEtMoisEnLettres(a, m, j);
}

/**
 * « 04/08/2026 » — le format des documents français.
 *
 * Le patron, sur son devis : « la date est à l'envers ! C'est jour/mois/année ».
 * Le PDF imprimait la date telle qu'elle est stockée, `2026-08-04`. Ce format
 * est parfait en base — il se trie tout seul — et illisible sur une pièce que
 * l'on présente à un client : personne, en France, n'écrit une date ainsi.
 *
 * Même précaution que `jourLisible` : aucun `new Date(iso)`, qui décalerait le
 * jour selon le fuseau du lecteur.
 */
/**
 * LES JOURS D'UN CHANTIER EN TOUTES LETTRES, pour la cliente — sa règle du
 * 18 septembre 2026 : *« si tous les jours sont en septembre, conserve le mot
 * septembre pour le premier et le dernier jour, ça suffira pour qu'il
 * comprenne ; si certains jours sont à cheval sur deux mois, c'est mieux de le
 * préciser pour chaque jour »*.
 *
 *   « le vendredi 18 septembre, le lundi 21, le mardi 22 et le mercredi 23 septembre »
 *   « le mardi 29 septembre et le jeudi 1er octobre »
 */
export function joursEnToutesLettres(jours: readonly string[], aujourdHui: Date = new Date()): string {
  const tries = [...new Set(jours)].sort();
  if (tries.length === 0) return "";
  const memeMois = tries.every((j) => j.slice(0, 7) === tries[0].slice(0, 7));
  const lisibles = tries.map((j, i) => {
    const entier = jourLisible(j, aujourdHui);
    const extremite = i === 0 || i === tries.length - 1;
    return "le " + (memeMois && !extremite ? entier.split(" ").slice(0, 2).join(" ") : entier);
  });
  if (lisibles.length === 1) return lisibles[0];
  return lisibles.slice(0, -1).join(", ") + " et " + lisibles[lisibles.length - 1];
}

export const MOIS_ABREGES = [
  "janv.", "févr.", "mars", "avr.", "mai", "juin",
  "juil.", "août", "sept.", "oct.", "nov.", "déc.",
] as const;

/**
 * Le mois abrégé d'un jour, « nov. », pour le carré d'une rangée : le jour en
 * grand, son mois dessous. `null` sur une date illisible : on n'invente pas.
 */
export function moisAbrege(iso: string): string | null {
  return MOIS_ABREGES[Number(iso.slice(5, 7)) - 1] ?? null;
}

/**
 * LES JOURS D'UNE PROPOSITION, SUR DEUX LIGNES — la planche du 31 octobre 2026
 * (`appli/soignee/client-recoit.html`), codée sur sa réponse du 1er novembre :
 * deux dates côte à côte, le jour de la semaine dessus, la date dessous.
 *
 * Les mêmes mots que `joursEnToutesLettres`, et la même règle du mois : un
 * seul mois s'écrit une fois, à la fin ; deux mois s'écrivent chacun.
 *
 *   ["2026-11-18"]               → « Mercredi » / « 18 novembre »
 *   ["2026-11-18", "2026-11-19"] → « Mercredi et jeudi » / « 18 et 19 novembre »
 *   ["2026-09-29", "2026-10-01"] → « Mardi et jeudi » / « 29 septembre et 1er octobre »
 */
export function joursSurDeuxLignes(
  jours: readonly string[],
  aujourdHui: Date = new Date()
): { jours: string; dates: string } {
  const tries = [...new Set(jours)].sort().filter((j) => /^\d{4}-\d{2}-\d{2}$/.test(j));
  if (tries.length === 0) return { jours: "", dates: "" };
  const enListe = (mots: string[]) =>
    mots.length === 1 ? mots[0] : mots.slice(0, -1).join(", ") + " et " + mots[mots.length - 1];
  const parties = tries.map((j) => j.split("-").map(Number));
  const semaine = enListe(parties.map(([a, m, d]) => JOURS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]));
  const memeMois = tries.every((j) => j.slice(0, 7) === tries[0].slice(0, 7));
  const dernier = parties[parties.length - 1];
  const annee = dernier[0] === aujourdHui.getUTCFullYear() ? "" : ` ${dernier[0]}`;
  const dates = memeMois
    ? `${enListe(parties.map(([, , d]) => quantieme(d)))} ${MOIS_LONGS[dernier[1] - 1]}${annee}`
    : `${enListe(parties.map(([, m, d]) => `${quantieme(d)} ${MOIS_LONGS[m - 1]}`))}${annee}`;
  return { jours: semaine.charAt(0).toUpperCase() + semaine.slice(1), dates };
}

export function jourNumerique(iso: string): string {
  const [a, m, j] = iso.split("-");
  if (!a || !m || !j) return iso;
  return `${j}/${m}/${a}`;
}

/**
 * Le mois d'un jour, en toutes lettres : « septembre », « août ». Le jour ou
 * son mois (« AAAA-MM ») ; rien sur un mois illisible, comme `moisEtAnnee`.
 *
 * **La seule lecture de la table par une date** (`CLAUDE.md` §3). Les
 * terminés, l'envoi des dates et l'écran des dates du mois la refaisaient
 * chacun jusqu'au 19 décembre 2026 ; celle des terminés composait « Facturé le
 * 1 août ».
 */
export function moisDuJour(iso: string): string {
  return MOIS_LONGS[Number(iso.split("-")[1]) - 1] ?? "";
}

/**
 * « septembre 2026 » : un mois et son année, pour une phrase. Le mois se donne
 * comme on l'a : « AAAA-MM », un jour de ce mois, ou le mois d'une grille
 * (`{ annee, mois }`, de 0 à 11, `src/lib/mois.ts`). Neuf écrans et règles le
 * composaient chacun jusqu'au 19 décembre 2026, deux par le navigateur. Rien
 * sur un mois illisible : on n'invente pas.
 */
export function moisEtAnnee(mois: string | { annee: number; mois: number }): string {
  const [a, m] = typeof mois === "string" ? mois.split("-").map(Number) : [mois.annee, mois.mois + 1];
  const nom = MOIS_LONGS[m - 1];
  return a && nom ? `${nom} ${a}` : "";
}

/** « Septembre 2026 » : le titre d'un mois, capitale en tête (`moisEtAnnee`). */
export function moisEnTitre(mois: string | { annee: number; mois: number }): string {
  const texte = moisEtAnnee(mois);
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/**
 * « 6 août », « 1er août » — le jour sans son jour de semaine ni son année.
 *
 * Pour les listes où la date n'est qu'un repère de second rang : la ligne d'un
 * achat de TVA en est l'exemple, sous le nom du fournisseur. « jeudi 6 août »
 * y prendrait la moitié de la largeur pour un mot que personne ne lit.
 *
 * **Elle existe pour qu'il n'y ait pas de seconde table de mois.** La ligne
 * d'achat en fabriquait une par `toLocaleDateString`, avec son propre fuseau à
 * midi pour ne pas décaler le jour — deux façons d'écrire « août » dans le même
 * dépôt, et une seule qui se corrigerait le jour venu (`CLAUDE.md` §3). Le
 * premier du mois garde son ordinal, comme dans `jourLisible`.
 */
export function jourEtMois(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  if (!a || !m || !j) return iso;
  return `${quantieme(j)} ${MOIS_LONGS[m - 1]}`;
}

/**
 * « 1er », « 5 » : le jour seul, quand le mois s'écrit plus loin, une seule
 * fois (« du 1er au 5 mars »).
 */
export function numeroDuJour(iso: string): string {
  const j = Number(iso.split("-")[2]);
  return j ? quantieme(j) : iso;
}

/**
 * « du 8 au 12 septembre », « du 26 octobre au 1er novembre », ou « le 8
 * septembre » quand c'est un seul jour. Une absence, la semaine du planning.
 *
 * **Ce n'est pas une coquetterie.** « du 8 septembre au 8 septembre » se lit
 * comme une erreur de l'application, et le patron chercherait ce qu'il a mal
 * saisi. Le mois n'est écrit qu'une fois quand les deux jours le partagent :
 * « du 8 septembre au 12 septembre » est plus long à lire pour rien. Le titre
 * de la semaine du planning l'écrivait avec son propre quantième jusqu'au
 * 19 décembre 2026.
 */
export function duJourAuJour(premierJour: string, dernierJour: string): string {
  if (premierJour === dernierJour) return `le ${jourEtMois(premierJour)}`;
  const memeMois = premierJour.slice(0, 7) === dernierJour.slice(0, 7);
  return `du ${memeMois ? numeroDuJour(premierJour) : jourEtMois(premierJour)} au ${jourEtMois(dernierJour)}`;
}

/**
 * « 11/09 » — le jour et le mois en chiffres, pour une trace qu'on lit d'un
 * coup d'œil.
 *
 * **Sa demande du 11 septembre 2026**, devant la ligne de réception d'une
 * facture : *« les phrases sont trop longues, il faut marquer Ouverte 11/09 »*.
 * « le 11 septembre à 17 h 57 » prenait la largeur d'une ligne entière pour un
 * repère qu'il ne fait que survoler.
 *
 * **L'année ne s'écrit que si ce n'est pas la nôtre** — la règle de
 * `jourLisible`, et pour la même raison : « 11/09 » sur une facture de l'an
 * dernier désignerait deux jours à un an d'écart, et c'est précisément une
 * vieille facture impayée qu'on vient regarder.
 *
 * **L'aujourd'hui se donne en JOUR, pas en instant** : celui que le serveur a
 * calculé dans le fuseau de l'atelier. Le prendre de l'horloge du téléphone
 * ferait dépendre l'affichage de l'appareil, le 31 décembre au soir.
 */
export function jourCourt(iso: string, aujourdHui: string = jourIso(new Date())): string {
  const [a, m, j] = iso.split("-");
  if (!a || !m || !j) return iso;
  return a === aujourdHui.slice(0, 4) ? `${j}/${m}` : `${j}/${m}/${a}`;
}

/** Le fuseau du patron. Ses journées se comptent chez lui, pas à Greenwich. */
export const FUSEAU_DU_PATRON = "Europe/Paris";

/**
 * Le jour d'un instant, au format « AAAA-MM-JJ », **à l'heure de son atelier**.
 *
 * Une seule définition pour tout le dépôt : les dates d'émission, d'échéance et
 * de création doivent toutes désigner le même jour, sans quoi une facture
 * pourrait porter une date et le relevé de TVA en compter une autre.
 *
 * **ELLE COMPTAIT LES JOURS EN UTC, et il l'a vu** (25 août 2026) : *« ce soir
 * à 00 h 00 il passe dans terminé ? »*. Non — il passait à **2 h du matin**,
 * l'été. Entre minuit et deux heures, Atlas croyait qu'on était encore la
 * veille : un chantier de la journée restait au planning, et une facture faite
 * en rentrant portait la date d'hier. Deux heures suffisent pour cela, et cette
 * fenêtre-là est précisément celle où un artisan finit sa journée.
 *
 * `Intl` est la seule source qui connaisse les vraies règles du fuseau —
 * l'heure d'été comprise. Un `+1` ou un `+2` figé se trompe la moitié de
 * l'année, et l'erreur ne se voit qu'un jour sur trente.
 *
 * Le fuseau d'un autre se donne : un accusé de réception se lit dans celui du
 * client qui l'a confirmé.
 */
export function jourIso(instant: Date, fuseau: string = FUSEAU_DU_PATRON): string {
  // « en-CA » rend « AAAA-MM-JJ », l'ordre dont on a besoin. Le composer à la
  // main depuis les parties reviendrait au même au prix de trois lignes.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: fuseau,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

/** Délai légal de rétractation pour une acceptation à distance. */
export const DELAI_RETRACTATION_JOURS = 14;

/**
 * Le jour retenu tombe-t-il avant la fin du délai de rétractation ?
 *
 * Seule condition d'affichage de la case de démarrage anticipé : montrée en
 * permanence, elle deviendrait du décor — et une case qu'on coche sans la lire
 * ne prouve rien.
 */
export function dansDelaiRetractation(iso: string, aujourdHui: string): boolean {
  const cible = Date.parse(`${iso}T00:00:00Z`);
  const base = Date.parse(`${aujourdHui}T00:00:00Z`);
  if (Number.isNaN(cible) || Number.isNaN(base)) return false;
  // **`<=`, et le jour compte — corrigé le 3 octobre 2026.** Le délai court à
  // partir du lendemain de l'accord (L221-19) : accepté le 3, il s'achève le
  // 17 au soir. Le `<` d'avant laissait le 17 hors du délai, donc sans la case
  // (`scripts/test-retractation.ts`).
  return cible - base <= DELAI_RETRACTATION_JOURS * 86400_000;
}
