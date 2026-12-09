// LA DESCRIPTION D'UNE LIGNE, EN LIGNES DE PAPIER — avec sa mise en forme
// (sa variante A du 8 décembre 2026, `src/lib/mise-en-forme.ts`).
//
// Une ligne de papier mêle désormais des morceaux de polices, de tailles et de
// couleurs différentes : elle se mesure morceau par morceau, et sa hauteur est
// celle de son plus grand morceau. Une description sans forme passe par ici
// aussi, en un seul morceau de 9 points : elle sort au point près comme avant
// (`test-fiche-chantier-pdf.ts` en garde l'empreinte).
//
// Rien ici ne pose d'encre : la page se dessine dans `document-commun.ts`, qui
// seul tient le contexte et la trace. Ce module découpe, et c'est tout.

import type { PDFFont } from "pdf-lib";
import { TAILLE_PAR_DEFAUT, type MiseEnForme } from "@/lib/mise-en-forme";

/** Les deux graisses d'une famille, embarquées dans CE document. */
export type Graisses = { normal: PDFFont; gras: PDFFont };

export type PolicesDeLaDescription = {
  /** Celle du document (son allure) : un morceau sans police, et le repli. */
  document: Graisses;
  /** Les familles qu'une forme de ce document emploie, et elles seules. */
  familles: ReadonlyMap<string, Graisses>;
};

export type StylePose = {
  police: PDFFont;
  taille: number;
  /** `#rrggbb`, ou l'encre du document. */
  couleur: string | null;
  gras: boolean;
  italique: boolean;
  souligne: boolean;
  barre: boolean;
  surligne: boolean;
};
export type MorceauPose = { texte: string; style: StylePose; largeur: number };
export type LignePosee = {
  morceaux: MorceauPose[];
  /** L'avance de la ligne : 11 pour 9 points, comme avant. */
  hauteur: number;
  /** La taille de son plus grand morceau. */
  taille: number;
  /** Le retrait d'une liste ; 0 hors liste. */
  retrait: number;
  /** La puce ou le numéro, sur la première ligne d'un élément de liste. */
  marque: MorceauPose | null;
};

/** 11 points d'avance pour 9 points de texte : l'interligne d'avant. */
const INTERLIGNE = 11 / TAILLE_PAR_DEFAUT;
/** La place d'une puce ou d'un numéro, devant le texte de la liste. */
export const RETRAIT_DE_LISTE = 14;

export function hauteurDe(taille: number): number {
  return Math.round(taille * INTERLIGNE * 10) / 10;
}

/**
 * Le texte d'un morceau, en sous-morceaux qu'une police sait écrire : un signe
 * qu'elle n'a pas (Arvo n'a pas l'euro) s'écrit dans la police du document,
 * plutôt que de sortir en carré vide sur le devis du client.
 */
function enMorceauxEcrivables(texte: string, style: StylePose, polices: PolicesDeLaDescription): MorceauPose[] {
  const sait = new Set(style.police.getCharacterSet());
  const repli = style.gras ? polices.document.gras : polices.document.normal;
  const morceaux: MorceauPose[] = [];
  for (const lettre of texte) {
    const police = style.police === repli || sait.has(lettre.codePointAt(0)!) ? style.police : repli;
    const dernier = morceaux.at(-1);
    if (dernier && dernier.style.police === police) dernier.texte += lettre;
    else morceaux.push({ texte: lettre, style: { ...style, police }, largeur: 0 });
  }
  for (const m of morceaux) m.largeur = m.style.police.widthOfTextAtSize(m.texte, m.style.taille);
  return morceaux;
}

type Mot = { morceaux: MorceauPose[]; largeur: number; espace: MorceauPose | null };

function largeurDe(morceaux: MorceauPose[]): number {
  return morceaux.reduce((s, m) => s + m.largeur, 0);
}

/** Un mot plus large que la colonne, en bouts qui y tiennent (8 décembre). */
function enBoutsQuiTiennent(mot: Mot, largeur: number): Mot[] {
  if (mot.largeur <= largeur) return [mot];
  const bouts: Mot[] = [];
  let courant: MorceauPose[] = [];
  let l = 0;
  for (const m of mot.morceaux) {
    for (const lettre of m.texte) {
      const w = m.style.police.widthOfTextAtSize(lettre, m.style.taille);
      if (courant.length && l + w > largeur) {
        bouts.push({ morceaux: courant, largeur: l, espace: null });
        courant = [];
        l = 0;
      }
      const dernier = courant.at(-1);
      if (dernier && dernier.style === m.style) {
        dernier.texte += lettre;
        dernier.largeur += w;
      } else courant.push({ texte: lettre, style: m.style, largeur: w });
      l += w;
    }
  }
  if (courant.length) bouts.push({ morceaux: courant, largeur: l, espace: null });
  bouts[0].espace = mot.espace;
  return bouts;
}

/**
 * La description, en lignes qui tiennent dans `largeur`.
 *
 * Les espaces se replient comme avant (`enLignes`) : plusieurs n'en font
 * qu'un, et une ligne ne commence ni ne finit par un blanc.
 */
export function descriptionEnLignes(
  forme: MiseEnForme,
  polices: PolicesDeLaDescription,
  largeur: number,
  nettoyer: (texte: string) => string
): LignePosee[] {
  const lignes: LignePosee[] = [];
  let numero = 0;
  let listePrecedente: string | undefined;
  for (const bloc of forme.blocs) {
    numero = bloc.liste === "numeros" ? (listePrecedente === "numeros" ? numero + 1 : 1) : 0;
    listePrecedente = bloc.liste;
    const retrait = bloc.liste ? RETRAIT_DE_LISTE : 0;
    const place = largeur - retrait;

    // Les mots du bloc, chacun pouvant traverser plusieurs morceaux de forme.
    const mots: Mot[] = [];
    let mot: MorceauPose[] = [];
    let espace: MorceauPose | null = null;
    const fermer = () => {
      if (!mot.length) return;
      mots.push({ morceaux: mot, largeur: largeurDe(mot), espace });
      mot = [];
      espace = null;
    };
    for (const bout of bloc.bouts) {
      const famille = bout.police ? polices.familles.get(bout.police) : undefined;
      const graisses = famille ?? polices.document;
      const style: StylePose = {
        police: bout.gras ? graisses.gras : graisses.normal,
        taille: bout.taille ?? TAILLE_PAR_DEFAUT,
        couleur: bout.couleur ?? null,
        gras: !!bout.gras,
        italique: !!bout.italique,
        souligne: !!bout.souligne,
        barre: !!bout.barre,
        surligne: !!bout.surligne,
      };
      for (const bribe of nettoyer(bout.texte).split(/(\s+)/)) {
        if (!bribe) continue;
        if (/^\s+$/.test(bribe)) {
          fermer();
          // Le blanc garde la forme de son morceau : un souligné continue
          // sous l'espace entre deux mots soulignés.
          if (!espace && mots.length) espace = enMorceauxEcrivables(" ", style, polices)[0];
          continue;
        }
        mot.push(...enMorceauxEcrivables(bribe, style, polices));
      }
    }
    fermer();

    const tailleDuBloc = bloc.bouts.reduce((t, b) => Math.max(t, b.taille ?? TAILLE_PAR_DEFAUT), 0) || TAILLE_PAR_DEFAUT;
    const marqueDuBloc = (): MorceauPose | null => {
      if (!bloc.liste) return null;
      const texte = bloc.liste === "puces" ? "•" : `${numero}.`;
      const taille = bloc.bouts[0]?.taille ?? TAILLE_PAR_DEFAUT;
      const police = polices.document.normal;
      return {
        texte,
        style: { police, taille, couleur: bloc.bouts[0]?.couleur ?? null, gras: false, italique: false, souligne: false, barre: false, surligne: false },
        largeur: police.widthOfTextAtSize(texte, taille),
      };
    };
    const pousser = (morceaux: MorceauPose[], premiere: boolean) => {
      const taille = morceaux.length ? Math.max(...morceaux.map((m) => m.style.taille)) : tailleDuBloc;
      lignes.push({ morceaux, hauteur: hauteurDe(taille), taille, retrait, marque: premiere ? marqueDuBloc() : null });
    };

    let courante: MorceauPose[] = [];
    let l = 0;
    let premiere = true;
    for (const entier of mots) {
      for (const m of enBoutsQuiTiennent(entier, place)) {
        const blanc = courante.length && m.espace ? m.espace.largeur : 0;
        if (courante.length && l + blanc + m.largeur > place) {
          pousser(courante, premiere);
          premiere = false;
          courante = [];
          l = 0;
        }
        if (courante.length && m.espace) {
          courante.push({ ...m.espace });
          l += m.espace.largeur;
        }
        courante.push(...m.morceaux);
        l += m.largeur;
      }
    }
    pousser(courante, premiere);
  }
  return lignes;
}
