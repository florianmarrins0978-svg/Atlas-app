/**
 * LE DOCUMENT DE RETOUR D'UN LOT : SA FORME, ET RIEN QUE SA FORME.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * **Sa demande du 17 décembre 2026 :** *« J'ai l'impression qu'à chaque fois,
 * il y a beaucoup d'oublis. Comment on peut faire pour être sûr que lorsque je
 * demande une correction puis une vérification, qu'il n'y ait aucun oubli ? »*
 *
 * Les oublis du 17 décembre avaient trois causes, et chacune a sa section :
 *
 *   · les listes faites de mémoire (8 PDF, puis 24, quand le code en sortait
 *     davantage) : « Les inventaires », chaque liste avec la commande qui l'a
 *     tirée du code, et son nombre ;
 *   · on vérifiait ce qu'on avait corrigé, pas ce qui l'emploie : « Ce que
 *     chaque modification peut casser ailleurs », deux réponses par
 *     modification, chacune avec sa commande ;
 *   · la relecture n'arrivait que quand il demandait « t'es sûr ? » : « La
 *     revue indépendante », faite par un second agent
 *     (`.claude/skills/revue-des-oublis`), chaque trouvaille vérifiée puis
 *     corrigée ou écartée.
 *
 * Et « La mesure » dit si la méthode marche : ce que la revue a trouvé, et ce
 * que LUI a trouvé après la livraison. Si la seconde ligne ne tombe pas à zéro
 * en trois lots, la parade ne marche pas, et on le lui dit.
 *
 * **CE QUE CE CONTRÔLE NE FAIT PAS, et le document le dit lui-même.** Il voit
 * des sections, des commandes et des nombres ; il ne sait pas si la commande
 * était la bonne, si la liste est complète, ni si la demande est recopiée mot
 * pour mot. Une revue qui écrit « rien » sans dire ce qu'elle a cherché est
 * refusée ; une revue bâclée qui le dit passe. La qualité reste au jugement.
 *
 * **Il ne lit que le document DU LOT** : un `docs/lot-*.md` que le lot ajoute
 * ou modifie. Les anciens, écrits avant cette règle, ne sont jamais lus : on
 * ne réécrit pas cent dix-sept documents pour une règle née après eux.
 * ═══════════════════════════════════════════════════════════════════════════
 */

/** Où vit le document de retour d'un lot (`CLAUDE.md` §2 bis). */
export const MOTIF_DOCUMENT = /^docs\/lot-[^/]+\.md$/;

/**
 * Les sections exigées, dans l'ordre où le gabarit les pose.
 *
 * Le skill de la revue lit les trois premières, et elles seules : c'est ce qui
 * la garde des conclusions de la session (`test-garde-fusion-main.ts` vérifie
 * qu'il les nomme).
 */
export const SECTIONS = {
  demande: "## La demande",
  inventaires: "## Les inventaires",
  ailleurs: "## Ce que chaque modification peut casser ailleurs",
  revue: "## La revue indépendante",
  mesure: "## La mesure",
};

/**
 * Ce que le refus montre à remplir. **Recopié tel quel, il est refusé** : ses
 * cases à remplir (« … », « N ») sont exactement ce que le contrôle refuse. Un
 * gabarit qui passerait sans qu'on y touche ferait de ce contrôle une formalité.
 */
export const GABARIT = [
  SECTIONS.demande,
  "",
  "> …  (sa demande, telle qu'il l'a écrite, mot pour mot)",
  "",
  SECTIONS.inventaires,
  "",
  "| Liste | Commande qui l'a tirée du code | Nombre |",
  "|---|---|---|",
  "| fichiers du lot | `git diff --name-only origin/main...HEAD` | N |",
  "| écrans atteints | `npm run niveau` | N |",
  "",
  SECTIONS.ailleurs,
  "",
  "| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |",
  "|---|---|---|---|",
  "| … | `grep -rn \"<la forme>\" src/` : N | `npm run niveau` : N écran(s) | … |",
  "",
  SECTIONS.revue,
  "",
  "| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait |",
  "|---|---|---|",
  "| … | … | … |",
  "",
  SECTIONS.mesure,
  "",
  "- trouvé par la revue : N",
  "- trouvé par le patron après livraison : N",
].join("\n");

/** Les documents de retour que ce lot ajoute ou modifie. */
export function documentsDuLot(chemins) {
  const propres = chemins.map((c) => String(c).trim().replace(/\\/g, "/"));
  return [...new Set(propres.filter((c) => MOTIF_DOCUMENT.test(c)))].sort();
}

/**
 * Les lignes d'une section : de son titre au titre de niveau 2 suivant.
 * `null` si le titre n'y est pas. Le titre peut se prolonger (« ## Les
 * inventaires, tirés du code ») ; il ne peut pas changer de mots.
 */
function lignesDeLaSection(lignes, titre) {
  const debut = lignes.findIndex((l) => {
    const t = l.trim();
    return t === titre || (t.startsWith(titre) && /^[\s,:(]/.test(t.slice(titre.length)));
  });
  if (debut === -1) return null;
  const fin = lignes.findIndex((l, i) => i > debut && /^##\s/.test(l));
  return lignes.slice(debut + 1, fin === -1 ? lignes.length : fin);
}

/**
 * Les cases d'une ligne de tableau, coupées comme les coupe le rendu : sur
 * chaque barre qui n'est pas précédée d'une barre oblique. Une barre dans une
 * commande s'écrit donc `\|`, sans quoi le tableau rendu se décale aussi.
 */
function cases(ligne) {
  const t = ligne.trim().replace(/^\|/, "").replace(/\|$/, "");
  return t.split(/(?<!\\)\|/).map((c) => c.trim());
}

/** Les lignes de données des tableaux d'une section, sans en-têtes ni séparateurs. */
function lignesDeTableau(section) {
  const rangees = [];
  let enTete = true;
  for (const l of section) {
    if (!l.trim().startsWith("|")) {
      enTete = true; // une ligne hors tableau : le prochain tableau a son en-tête.
      continue;
    }
    if (/^\|?\s*:?-{3,}/.test(l.trim())) continue;
    if (enTete) {
      enTete = false;
      continue;
    }
    rangees.push(cases(l));
  }
  return rangees;
}

const UNE_COMMANDE = /`[^`]+`/;
const VIDE = (c) => !c || /^[\s.…\-–—]*$/.test(c);
// Ce qui ne dit pas ce qu'on a cherché : un mot qui couvre tout, ou rien.
const VAGUE = (c) => VIDE(c) || /^(rien|tout|le lot|tout le lot|ras|n\/a|néant)\.?$/i.test(c.trim());

/**
 * Ce qui manque à ce document pour être un document de retour complet.
 * Une liste vide veut dire : la forme y est.
 *
 * @param {string} texte
 * @returns {string[]}
 */
export function manquesDuDocument(texte) {
  const lignes = String(texte ?? "").split(/\r?\n/);
  const manques = [];
  const section = (titre) => {
    const s = lignesDeLaSection(lignes, titre);
    if (s === null) manques.push(`il manque « ${titre} »`);
    return s;
  };

  const demande = section(SECTIONS.demande);
  if (demande && demande.join(" ").replace(/\(sa demande[^)]*\)/, "").replace(/[>\s…]+/g, " ").trim().length < 20) {
    manques.push(`« ${SECTIONS.demande} » est vide : sa demande s'y recopie, mot pour mot`);
  }

  const inventaires = section(SECTIONS.inventaires);
  if (inventaires) {
    const rangees = lignesDeTableau(inventaires);
    if (rangees.length === 0) manques.push(`« ${SECTIONS.inventaires} » n'a aucune liste (Liste | Commande | Nombre)`);
    for (const r of rangees) {
      if (!UNE_COMMANDE.test(r[1] ?? "")) manques.push(`la liste « ${r[0]} » n'a pas la commande qui l'a tirée du code`);
      if (!/^\d+\b/.test(r[2] ?? "")) manques.push(`la liste « ${r[0]} » n'a pas son nombre`);
    }
  }

  const ailleurs = section(SECTIONS.ailleurs);
  if (ailleurs) {
    const rangees = lignesDeTableau(ailleurs);
    if (rangees.length === 0) manques.push(`« ${SECTIONS.ailleurs} » n'a aucune modification`);
    for (const r of rangees) {
      if (!UNE_COMMANDE.test(r[1] ?? "")) manques.push(`« ${r[0]} » : où ailleurs le même défaut, sans la commande qui l'a cherché`);
      if (!UNE_COMMANDE.test(r[2] ?? "")) manques.push(`« ${r[0]} » : qui emploie ce qui a été touché, sans la commande qui l'a sorti`);
      if (VIDE(r[3])) manques.push(`« ${r[0]} » : ce qui y a été joué n'est pas dit (« pas vérifié » se dit aussi)`);
    }
  }

  const revue = section(SECTIONS.revue);
  if (revue) {
    const rangees = lignesDeTableau(revue);
    if (rangees.length === 0) manques.push(`« ${SECTIONS.revue} » n'a aucune ligne (cherché | trouvé | ce que la session en a fait)`);
    for (const r of rangees) {
      if (VAGUE(r[0])) manques.push(`une ligne de la revue ne dit pas ce qu'elle a cherché (« ${r[1] || "rien"} » sans ce qui a été cherché ne prouve rien)`);
      if (VIDE(r[1])) manques.push(`« ${r[0]} » : la revue ne dit pas ce qu'elle a trouvé (« rien » se dit aussi)`);
      else if (!/^rien\b/i.test(r[1]) && VIDE(r[2])) {
        manques.push(`« ${r[0]} » : la trouvaille n'est ni corrigée ni écartée avec sa raison`);
      }
    }
  }

  const mesure = section(SECTIONS.mesure);
  if (mesure) {
    const texteMesure = mesure.join("\n");
    if (!/trouv[ée] par la revue\s*:\s*\d+/i.test(texteMesure)) {
      manques.push("« trouvé par la revue : N » manque dans la mesure");
    }
    if (!/trouv[ée] par le patron apr[èe]s livraison\s*:\s*\d+/i.test(texteMesure)) {
      manques.push("« trouvé par le patron après livraison : N » manque dans la mesure");
    }
  }
  return manques;
}

/**
 * Le lot a-t-il son document de retour ?
 *
 * Il suffit qu'UN des documents du lot soit complet : un lot qui corrige une
 * faute dans un ancien document, en plus du sien, ne doit pas réécrire
 * l'ancien. Un ancien document touché seul, lui, ne tient pas lieu du sien.
 *
 * @param {string[]} chemins  les chemins du lot (`cheminsDuLot`)
 * @param {(chemin: string) => string | null} lire  le contenu d'un chemin, `null` s'il n'existe plus
 */
export function retourDuLot(chemins, lire) {
  const documents = documentsDuLot(chemins)
    .map((chemin) => ({ chemin, texte: lire(chemin) }))
    .filter((d) => d.texte !== null)
    .map(({ chemin, texte }) => ({ chemin, manques: manquesDuDocument(texte) }));
  return { complet: documents.some((d) => d.manques.length === 0), documents };
}

/** Ce que dit le refus : quel document a été lu, ce qui lui manque, et quoi écrire. */
export function messageDuRetour({ documents }) {
  const lignes = [];
  if (documents.length === 0) {
    lignes.push(
      "Ce lot n'a pas de document de retour. Il s'écrit dans docs/lot-<nom>.md,",
      "se commite avec le lot, et porte au moins ces sections :"
    );
  } else {
    lignes.push("Le document de retour du lot n'est pas complet :");
    for (const d of documents) {
      lignes.push("", `   ${d.chemin}`, ...d.manques.slice(0, 12).map((m) => `     • ${m}`));
      if (d.manques.length > 12) lignes.push(`     • et ${d.manques.length - 12} autre(s)`);
    }
    lignes.push("", "Ce qu'il porte au moins, à compléter :");
  }
  lignes.push(
    "",
    ...GABARIT.split("\n").map((l) => `    ${l}`),
    "",
    "La revue indépendante se joue avec le skill revue-des-oublis, à la fin du lot.",
    "Un lot de documents seuls n'en a pas besoin (CLAUDE.md, la première règle)."
  );
  return lignes;
}
