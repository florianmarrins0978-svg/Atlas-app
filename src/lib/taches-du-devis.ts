import { quantiteLisible } from "./lignes-du-papier";
import { uniteDeLaLigne } from "./unite-de-ligne";
import { CAMION, ENGINS, lettresSimples } from "./camion-hors-du-devis";

/**
 * Ce qu'il y a à faire sur un chantier, lu sur les lignes de son devis, sans un
 * prix : la liste « Travaux à faire » de la fiche d'intervention, et les cases
 * du retour du jour qui en partent.
 */

/**
 * Une ligne sans texte n'est pas une tâche.
 *
 * **Sa capture du 29 septembre 2026** : une case ronde, vide, au-dessus de
 * « Coupe de cheveux homme ». Le devis garde les lignes que « + Ajouter une
 * ligne » écrit en base avant le premier mot, et `peutPreparerLaPiece` laisse
 * délibérément partir une ligne sans libellé. Le devis a donc le droit de la
 * porter ; la fiche, elle, n'a rien à en faire cocher.
 */
export function ligneSansTexte(libelle: string): boolean {
  return libelle.trim() === "";
}

/**
 * Les mêmes lignes, sans celles qui n'ont pas de texte. Vaut pour le devis
 * comme pour un retour déjà parti : *« je ne veux plus avoir de bulle vide »*
 * (29 septembre 2026), et un retour envoyé avant cette règle en porte encore.
 */
export function sansLigneVide<T extends { libelle: string }>(lignes: readonly T[]): T[] {
  return lignes.filter((l) => !ligneSansTexte(l.libelle));
}

/**
 * Les premiers mots d'une ligne qui se paie et ne se fait pas, sur un libellé
 * déjà ramené à des lettres simples (`lettresSimples`).
 *
 * **Sa demande du 6 novembre 2026 :** *« il faut qu'il n'y ait que les
 * travaux ; le camion d'évacuation ne doit pas non plus apparaître »*, puis sa
 * réponse : le déplacement et la location partent aussi, l'évacuation des
 * déchets et une fourniture seule restent.
 *
 * **Le PREMIER mot, jamais un mot quelque part.** « Camion d'évacuation » et
 * « Broyeur » nomment un engin ; « Dessouchage à la rogneuse » nomme un
 * travail qui s'en sert. Chercher le mot partout cacherait le dessouchage, et
 * une case qui disparaît à tort est un travail que l'équipe ne fera pas : le
 * doute laisse la case.
 */
const SE_PAIE_SANS_SE_FAIRE = new RegExp(
  "^(?:forfait (?:de |d )?)?(?:" +
    ["main d ?oeuvre", CAMION, "bennes?", ...ENGINS, "engins?", "deplacements?", "frais", "locations?"].join("|") +
    ")\\b"
);

/**
 * **Ce qui se paie ne se coche pas.** La main d'œuvre d'abord — sa capture du
 * 25 octobre 2026, « Main d'œuvre » à cocher sous la haie : *« la main
 * d'œuvre ne doit pas apparaître »* —, puis l'engin, le camion, le
 * déplacement et la location (6 novembre).
 *
 * **Le drapeau OU le premier mot.** Le drapeau reconnaît une main d'œuvre
 * renommée ; mais une ligne écrite avant lui (migration 0130), ou tapée sur
 * une ligne ordinaire, ne le porte pas, et un camion n'en a aucun. Un devis
 * déjà parti ne se réécrit pas : c'est donc à la lecture que la règle tient.
 */
export function seFaitSurLeChantier(ligne: { libelle: string; mainDoeuvre: boolean }): boolean {
  return !ligne.mainDoeuvre && !SE_PAIE_SANS_SE_FAIRE.test(lettresSimples(ligne.libelle));
}

/** Les travaux d'un devis, une case par ligne qui se fait, quantité comprise. */
export function tachesDuDevis(
  lignes: readonly { libelle: string; quantite: string; unite: string | null; mainDoeuvre: boolean }[]
): string[] {
  return sansLigneVide(lignes.filter(seFaitSurLeChantier)).map((l) => {
      // **La quantité s'écrit quand elle apprend quelque chose.** « 1 » ne dit
      // rien de plus que le libellé ; « 18 ml » dit combien de mètres de haie.
      // Elle s'écrit comme sur le papier du devis, unité comprise : *« le 45
      // c'est la quantité, il faut que ça s'affiche comme une quantité »* (29
      // septembre 2026), devant « — 45 » qui se lisait comme un prix.
      const q = Number(l.quantite);
      return Number.isFinite(q) && q !== 1
        ? `${l.libelle}, ${quantiteLisible(l.quantite)} ${uniteDeLaLigne(l.unite)}`
        : l.libelle;
    });
}

/** Une case de la fiche, coupée pour l'écran : ce qu'on fait, et combien. */
export type DeuxParts = { quoi: string; combien: string | null };

/** « , 25 ml » en fin de case : exactement ce que `tachesDuDevis` y écrit. */
const QUANTITE_EN_FIN = /^(.+), (\d+(?:,\d+)?) ([^,]+)$/;

/**
 * **Le nom en grand, la quantité à droite** — sa planche A du 6 novembre
 * 2026 (`appli/soignee/fiche-travaux.html`).
 *
 * **La case reste UN texte**, et c'est délibéré : c'est lui que le retour du
 * jour enregistre, que Terminés relit et que `casesDuJour` retrouve le
 * lendemain. Lui donner une autre forme ferait perdre leurs coches aux
 * retours déjà partis. L'écran le coupe donc ici, à côté de ce qui l'écrit,
 * et la coupe ne perd rien : réunis, les deux morceaux redonnent la case.
 */
export function enDeuxParts(tache: string): DeuxParts {
  const m = QUANTITE_EN_FIN.exec(tache);
  return m ? { quoi: m[1], combien: `${m[2]} ${m[3]}` } : { quoi: tache, combien: null };
}

// ─── Les travaux écrits à la main ─────────────────────────────────────────

/**
 * D'où vient la liste « Travaux à faire » : du devis, de la main du patron, ou
 * des deux.
 *
 * **Sa réponse du 7 octobre 2026** (`appli/travaux-sans-devis.html`) : un
 * client posé au planning sans devis doit pouvoir porter ses travaux, écrits
 * à la main sur la fiche ; et quand le devis part ensuite, *ses lignes
 * remplacent* ces travaux (son choix 1). La colonne n'est pas vidée pour
 * autant (`drizzle/0126_travaux_a_la_main.sql`) : elle cesse d'être lue.
 *
 * **Sa règle du 26 décembre 2026** : *« quand on ajoute un client, dans tous
 * les cas, que l'on puisse ajouter un travail et que ce travail-là apparaisse
 * dans les travaux à faire sur la fiche du client. Mais en aucun cas que ça ne
 * rajoute un travail sur le devis. Un devis envoyé, on ne doit pas pouvoir le
 * modifier. »* Un travail ajouté quand un devis fait la liste va donc à côté
 * de lui (`enPlus`, migration 0261), jamais dans la liste d'avant le devis :
 * celle-là, le devis l'a remplacée, et la rouvrir ferait revenir des travaux
 * qu'il reprend déjà.
 *
 * | ce que le chantier porte | ce qui s'affiche | où va un travail ajouté |
 * |---|---|---|
 * | un devis ENVOYÉ | ses lignes, puis ceux en plus | en plus |
 * | des travaux écrits à la main | eux, puis ceux en plus | à la main |
 * | un brouillon seul, avec des lignes | ses lignes, puis ceux en plus | en plus |
 * | rien | ceux en plus, s'il en reste | à la main |
 *
 * **Un brouillon ne remplace rien** : il n'est pas parti, il peut être à moitié
 * écrit, et son choix porte sur le devis qui PART. **Ceux en plus restent**
 * quand un devis part ou repart : ils ne sont pas sur le devis, il ne les
 * reprend pas.
 */
export type SourceDesTravaux = {
  envoye: string[] | null;
  brouillon: string[] | null;
  aLaMain: readonly string[];
  enPlus: readonly string[];
};

/**
 * La liste affichée, et combien de ses premières lignes viennent du devis :
 * celles-là ne s'enlèvent pas sur la fiche (un devis envoyé ne se modifie pas,
 * un brouillon se modifie sur le devis).
 */
export type TravauxAffiches = { taches: string[]; duDevis: number };

/** Les lignes d'avant ceux en plus : le devis qui fait la liste, ou la main. */
function laBase(source: SourceDesTravaux): { taches: readonly string[]; duDevis: boolean } {
  if (source.envoye !== null) return { taches: source.envoye, duDevis: true };
  if (source.aLaMain.length === 0 && source.brouillon !== null && source.brouillon.length > 0) {
    return { taches: source.brouillon, duDevis: true };
  }
  return { taches: source.aLaMain, duDevis: false };
}

export function travauxAffiches(source: SourceDesTravaux): TravauxAffiches {
  const base = laBase(source);
  return { taches: [...base.taches, ...source.enPlus], duDevis: base.duDevis ? base.taches.length : 0 };
}

/** Les deux listes que la fiche écrit, colonnes du chantier. */
export type ListeEcrite = "aLaMain" | "enPlus";

/** Où s'écrit un travail ajouté : à la main tant qu'aucun devis ne fait la liste, à côté de lui sinon. */
export function listeOuAjouter(source: SourceDesTravaux): ListeEcrite {
  return laBase(source).duDevis ? "enPlus" : "aLaMain";
}

/**
 * Où vit le travail affiché au rang `rang` : sa liste et son rang dans elle,
 * ou `null` s'il vient du devis. Un rang au delà de la liste tombe au delà de
 * ceux en plus : le libellé, relu par l'appelant, le refuse.
 */
export function travailAuRang(source: SourceDesTravaux, rang: number): { liste: ListeEcrite; rang: number } | null {
  const base = laBase(source);
  if (rang < base.taches.length) return base.duDevis ? null : { liste: "aLaMain", rang };
  return { liste: "enPlus", rang: rang - base.taches.length };
}

/** Un travail tient sur une ligne de fiche ; la colonne en porte cent au plus (migration 0126). */
export const TRAVAIL_MAX = 200;
export const TRAVAUX_MAX = 100;

/** Le refus d'un travail à ajouter, dans ses mots, ou `null` s'il passe. */
/** Une liste de travaux qui n'en est pas une : seule une page faussée l'envoie. */
export const TRAVAUX_ILLISIBLES = "Les travaux à faire ne se lisent pas. Rechargez la page.";

export function refusDuTravail(libelle: string, dejaLa: number): string | null {
  if (ligneSansTexte(libelle)) return "Écrivez le travail avant de l’ajouter.";
  if (libelle.trim().length > TRAVAIL_MAX) return `Un travail tient en ${TRAVAIL_MAX} caractères.`;
  if (dejaLa >= TRAVAUX_MAX) return `Cette fiche porte déjà ${TRAVAUX_MAX} travaux.`;
  return null;
}

/**
 * Des travaux écrits d'un coup (« Poser », ses deux onglets, le chantier qui
 * attend, avec ou sans devis, « Poser à sa place » et la relance d'un devis
 * expiré), passés un à un par `refusDuTravail` derrière les `dejaLa` que la
 * fiche porte déjà : la liste entière, ou le premier refus.
 *
 * **Une seule écriture pour tous ces gestes** : chacun relisait la règle à sa
 * façon, et le dernier aurait fini par laisser passer ce que le premier
 * refuse. Le refus revient AVANT toute écriture, pour qu'une fiche client ne
 * naisse pas d'un geste refusé, ni un jour posé d'un travail refusé.
 */
export function travauxDeLaSaisie(
  bruts: unknown,
  dejaLa: number
): { travaux: string[] } | { refus: string } {
  // **Ce qui arrive du navigateur se relit** : une chaîne à la place de la
  // liste se lirait lettre à lettre, chaque lettre écrite comme un travail.
  if (!Array.isArray(bruts) || !bruts.every((b) => typeof b === "string")) {
    return { refus: TRAVAUX_ILLISIBLES };
  }
  const travaux: string[] = [];
  for (const brut of bruts) {
    const refus = refusDuTravail(brut, dejaLa + travaux.length);
    if (refus) return { refus };
    travaux.push(brut.trim());
  }
  return { travaux };
}
