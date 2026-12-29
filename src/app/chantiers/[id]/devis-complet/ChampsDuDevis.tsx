"use client";

import { useLayoutEffect, useRef } from "react";
import { colors, font } from "@/lib/design-tokens";
import ChampChiffre from "@/components/atlas/ChampChiffre";

// **Les pièces de la feuille, sorties de l'écran qui les assemble.**
//
// `DevisCompletClient.tsx` passait 1 657 lignes, dont près de trois cents de
// champs et de mise en forme qui ne connaissent ni le devis, ni le chantier, ni
// le serveur : ils reçoivent une valeur, la rendent, et disent quand elle a
// changé. Les lire au milieu de la logique d'envoi obligeait à faire défiler
// deux cents lignes pour vérifier ce qu'un champ enregistre.
//
// **Rien n'a changé en passant** — même code, mêmes classes, mêmes commentaires.
// Le pourquoi de chacun est resté avec lui : ce sont ces paragraphes-là qui
// empêchent de « simplifier » une hauteur mesurée ou un `16px` qui évite le
// zoom d'iOS.
//
// **Le voile de saisie vient de la charte, il n'est plus écrit en clair.** Ces
// champs n'ont volontairement aucun cadre — la feuille est un document, pas un
// formulaire —, si bien que ce voile est le SEUL signe qu'on écrit dedans. Il
// valait `rgba(0,0,0,0.03)` : sur Nuit et sur Sylve, du noir à 3 % posé sur un
// fond noir ne se voit pas, et le champ en cours de saisie devenait identique
// au champ au repos. Il se lit désormais dans `--voile-champ`, que la feuille
// pose avec `voile(colors.ink, …)` (`design-tokens.ts`) : clair sur une charte
// sombre, sombre sur une charte claire.
/**
 * Ce qu'une case du devis envoie : son défaut quand elle est vide, sinon ce
 * qu'il a tapé, que le dépôt lit et refuse en le disant (`nombreDeLigne`).
 *
 * **Elle ne lit plus le chiffre ici** (le défaut trouvé le 19 décembre 2026) :
 * relu par `nombreSaisi`, ce qui ne se lit pas valait 0, et « abc » ou
 * « 12/03 » tapé dans le prix d'une ligne enregistrée l'écrivait à 0 €, sans
 * un mot. Pour comparer ou afficher, c'est `nombreSaisi` qu'on appelle.
 */
export function normaliser(valeur: string, defaut: string): string {
  return valeur.trim() === "" ? defaut : valeur;
}

/**
 * Une zone de texte HAUTE DE CE QU'ELLE CONTIENT — jamais de ce qu'on estime.
 *
 * **Les trois zones du devis estimaient leur hauteur, et les trois estimaient
 * mal.** L'adresse comptait les caractères (`ceil(longueur / 34)`), la
 * description comptait les retours à la ligne, les conditions ne comptaient
 * rien du tout (`rows={2}`). Or un texte ne se coupe ni au caractère ni au
 * retour à la ligne : il se coupe au mot, quand il touche le bord. Deux lignes
 * estimées en font trois à l'écran, la zone se met à défiler, et le patron
 * relit un devis amputé du bas.
 *
 * C'est très exactement le défaut que la zone d'adresse existait pour
 * corriger — *« le patron lit une adresse amputée sur son propre devis »* —
 * revenu par une autre porte.
 *
 * **Trouvé le 11 août 2026 par le balayage des barres de défilement**, qui
 * cherchait tout autre chose. La barre grise était le symptôme ; le texte caché
 * était le défaut. La masquer aurait rendu la coupure silencieuse — c'eût été
 * le pire des deux.
 *
 * On mesure donc au lieu d'estimer. `scrollHeight` donne la hauteur réelle une
 * fois le texte reporté à la ligne. La remise à `auto` avant de lire est
 * indispensable : sans elle la hauteur ne redescend jamais quand on efface.
 */
export function ZoneQuiGrandit({
  valeur,
  onChange,
  onFini,
  onTouche,
  placeholder,
  aria,
  repere,
  fige,
  className,
  style,
}: {
  valeur: string;
  onChange: (v: string) => void;
  /** Reçoit ce que le CHAMP porte — voir `persisterLigne`, jamais un rendu. */
  onFini: (valeurDuChamp: string) => void;
  /** Le champ prend la main : la note du devis y montre où le client la lira (0163). */
  onTouche?: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
  placeholder: string;
  aria: string;
  /** Le `data-atlas` du champ, quand une suite doit le retrouver. */
  repere?: string;
  fige: boolean;
  className: string;
  style: React.CSSProperties;
}) {
  const zone = useRef<HTMLTextAreaElement>(null);

  // À chaque frappe ET au premier rendu : le contenu vient du serveur, il est
  // déjà long avant qu'on ait touché quoi que ce soit.
  //
  // `useLayoutEffect` et non `useEffect` : la mesure doit être posée avant que
  // le navigateur peigne, sinon la feuille sursaute au chargement.
  useLayoutEffect(() => {
    const el = zone.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [valeur]);

  return (
    <textarea
      ref={zone}
      value={valeur}
      readOnly={fige}
      placeholder={placeholder}
      aria-label={aria}
      data-atlas={repere}
      rows={1}
      onChange={(e) => onChange(e.target.value)}
      onBlur={(e) => onFini(e.currentTarget.value)}
      onFocus={onTouche}
      className={className}
      style={style}
    />
  );
}

/**
 * Un champ sans cadre : le devis reste une feuille, pas un formulaire.
 * Il ne se signale qu'au moment où on écrit dedans.
 */
export function ChampNu({
  valeur,
  onChange,
  onFini,
  placeholder,
  aria,
  fige,
  grand,
  long,
  prefixe,
  dansLaLigne,
}: {
  valeur: string;
  onChange: (v: string) => void;
  /**
   * Appelé à la sortie du champ, **avec ce que le champ porte à cet instant**.
   *
   * **C'est la leçon du 30 août 2026, appliquée ici le 13 septembre.** Sans la
   * valeur, l'appelant lit son propre état React — celui du DERNIER RENDU. Or
   * React ne rend pas à la frappe, il le programme : entre la dernière touche
   * et la sortie du champ, rien ne garantit que l'état porte ce qui vient
   * d'être tapé. Le serveur reçoit alors l'ANCIENNE valeur pendant que l'écran
   * affiche la nouvelle — et c'est au rechargement, ou sur le devis parti chez
   * le client, qu'on l'apprend.
   *
   * `ChampNu` porte le nom de l'entreprise, celui du client, leurs adresses et
   * l'IBAN : ce sont les lignes qu'on lit en premier sur une pièce comptable.
   */
  onFini: (valeurDuChamp: string) => void;
  placeholder: string;
  aria: string;
  fige: boolean;
  grand?: boolean;
  /**
   * Écrit devant la valeur, et **hors du champ** : c'est ce que le document
   * porte sans qu'on l'ait tapé — la civilité, aujourd'hui. Le mettre DANS le
   * champ le rendrait modifiable, et le patron enregistrerait « Mr. Roux »
   * comme nom du client : la civilité s'y retrouverait deux fois au premier
   * document suivant.
   */
  prefixe?: string;
  /**
   * Passe à plusieurs lignes plutôt que de couper. Réservé aux adresses : dans
   * un `<input>`, « 10 rue Denfert-Rochereau 78200 Mantes-la-Jolie » s'arrête
   * au bord de l'écran, et le patron lit une adresse amputée sur son propre
   * devis. Le PDF, lui, la reporte à la ligne depuis toujours — l'écran devait
   * dire la même chose que le papier.
   */
  long?: boolean;
  /**
   * Une case de texte parmi celles de la ligne, à leur mesure
   * (`CASE_DE_LIGNE`) : la référence (sa réponse du 28 décembre 2026, la case
   * « Réf. » que l'écran ne montre que si la page l'imprime,
   * `montreLaReference`). `repere` la nomme aux suites, `auPlus` borne ce que
   * la base garde.
   */
  dansLaLigne?: { repere: string; auPlus: number };
}) {
  if (long) {
    return (
      <ZoneQuiGrandit
        valeur={valeur}
        onChange={onChange}
        onFini={onFini}
        placeholder={placeholder}
        aria={aria}
        fige={fige}
        className="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 py-0.5 outline-none focus:bg-[var(--voile-champ)]"
        style={{ color: colors.ink, fontSize: "16px", lineHeight: 1.4 }}
      />
    );
  }
  const champ = (
    <input
      value={valeur}
      readOnly={fige}
      placeholder={placeholder}
      aria-label={aria}
      onChange={(e) => onChange(e.target.value)}
      onBlur={(e) => onFini(e.currentTarget.value)}
      {...(dansLaLigne
        ? {
            "data-atlas": dansLaLigne.repere,
            maxLength: dansLaLigne.auPlus,
            // Une référence s'écrit en capitales, et le correcteur n'y a rien à corriger.
            autoCapitalize: "characters",
            autoComplete: "off",
            spellCheck: false,
            className: CASE_DE_LIGNE,
            style: { color: colors.ink, fontSize: "16px", minHeight: 44 },
          }
        : {
            className: "block w-full border-0 bg-transparent p-0 py-0.5 outline-none focus:bg-[var(--voile-champ)]",
            style: {
              color: colors.ink,
              // 16 px au minimum : en dessous, iOS agrandit la page au premier appui.
              fontSize: grand ? "22px" : "16px",
              fontFamily: grand ? font.display : undefined,
            },
          })}
    />
  );

  if (!prefixe) return champ;

  // `items-baseline` : le mot et le nom reposent sur la même ligne d'écriture,
  // comme sur le papier. Alignés par le haut, « Mr. » flotterait au-dessus du
  // nom dès que les deux n'ont pas exactement la même taille.
  return (
    <span className="flex items-baseline gap-1.5">
      <span
        style={{
          color: colors.ink,
          fontSize: grand ? "22px" : "16px",
          fontFamily: grand ? font.display : undefined,
        }}
      >
        {prefixe}
      </span>
      {champ}
    </span>
  );
}

export function Intertitre({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em]"
      style={{ color: colors.rust }}
    >
      {children}
    </p>
  );
}

export function Colonne({ children, droite }: { children: React.ReactNode; droite?: boolean }) {
  return (
    <span
      className={`text-[11px] font-semibold uppercase tracking-[0.1em] ${droite ? "text-right" : ""}`}
      style={{ color: colors.muted }}
    >
      {children}
    </span>
  );
}

/** Sur téléphone, chaque cellule porte son libellé — comme le modèle d'origine. */
/**
 * Un chiffre qu'on saisit — et qu'on VOIT qu'on peut saisir.
 *
 * Le 6 août 2026, le patron : « quand j'essaye de cliquer pour mettre un prix,
 * ce n'est pas cliquable ». Il l'était pourtant. Mais le champ était vide, sans
 * repère, sans placeholder, et haut de 24 pixels dans un coin de l'écran —
 * mesuré : 96 × 24. Apple recommande 44 pixels pour une cible tactile, et un
 * champ invisible n'invite personne à le toucher. Un contrôle automatique
 * répondait « éditable : oui » et n'y voyait donc rien.
 *
 * D'où les trois changements, tous nécessaires ensemble : une hauteur de doigt,
 * un trait sous le champ tant qu'il est vide, et un exemple en gris. Le trait
 * disparaît dès qu'un chiffre est écrit — sur le papier, un devis rempli n'a
 * pas de cases.
 */
/** Une case de la ligne hors du prix : ses chiffres et sa référence, à la même mesure. */
const CASE_DE_LIGNE = "w-24 border-0 bg-transparent px-1 text-right outline-none focus:bg-[var(--voile-champ)] sm:w-full";

/**
 * Tout sélectionner dans une case — le geste « B » du 13 septembre 2026 (voir
 * `ChiffreSaisi`), partagé avec `ChampUnite` : un appui remplace, il n'ajoute
 * pas au chiffre ou à l'unité déjà là.
 */
export function toutSelectionner(champ: HTMLInputElement) {
  const fin = champ.value.length;
  if (fin === 0) return;
  if (champ.selectionStart !== 0 || champ.selectionEnd !== fin) {
    champ.setSelectionRange(0, fin);
  }
}

export function ChiffreSaisi({
  valeur,
  onChange,
  onFini,
  placeholder,
  aria,
  fige,
  marqueLigne,
  prix = false,
}: {
  valeur: string;
  onChange: (v: string) => void;
  /** Reçoit ce que le CHAMP porte — voir `persisterLigne`, jamais un rendu. */
  onFini: (valeurDuChamp: string) => void;
  placeholder: string;
  aria: string;
  fige: boolean;
  /**
   * L'identifiant de la ligne dont ce champ porte le PRIX — et rien d'autre.
   *
   * Il sert au refus « à chiffrer » à emmener le doigt sur le bon champ. Une
   * référence React aurait demandé de tenir une table d'identifiants vivante à
   * travers les catégories de TVA, les retraits et les déplacements ; le DOM,
   * lui, porte déjà la réponse au moment où l'on appuie.
   */
  marqueLigne?: string;
  /**
   * La case où il tape le PRIX de la ligne : une case pleine (`.atlas-case`),
   * pour qu'on ne la confonde plus avec le Montant HT à l'encre dessous (sa
   * remarque du 10 décembre 2026, son choix « la B »). La quantité garde son
   * trait : seul le prix était demandé. Figée, elle redevient du texte.
   */
  prix?: boolean;
}) {
  const vide = valeur.trim() === "";
  const enCase = prix && !fige;
  /**
   * ─── ENTRER DANS LA CASE SÉLECTIONNE TOUT : UN APPUI REMPLACE ────────────
   *
   * **Sa décision du 13 septembre 2026 — « fais le B ».** Il a tranché entre
   * deux voies, chiffres en main :
   *
   * | Son geste sur une case qui affiche « 1 » | Avant (le A) | Maintenant (le B) |
   * |---|---|---|
   * | poser le doigt, taper « 2 » | **12** | **2** |
   * | poser le doigt, effacer | 1 → vide | vide d'un coup |
   *
   * **Ce que le A coûtait, et c'est pour ça qu'il l'a changé :** la quantité
   * par défaut est « 1 », le curseur arrivait DERRIÈRE, et taper le bon chiffre
   * l'ajoutait au lieu de le remplacer. Un « 2 » tapé sur un prix de 450 € fait
   * un devis à 5 400 € au lieu de 900 — et rien à l'écran ne dit que le chiffre
   * s'est collé au précédent. C'est exactement ce qui a été mesuré le
   * 13 septembre, en croyant d'abord à une faute de calcul.
   *
   * **Sa demande du 11 septembre est TENUE, pas abandonnée :** *« si la
   * quantité par défaut n'est pas bonne, on a juste à supprimer »*. Tout étant
   * sélectionné, une seule touche efface — c'est moins de gestes qu'avant, pas
   * plus.
   *
   * **Deux temps, parce que le navigateur décide en second.** L'entrée dans le
   * champ pose la sélection ; puis l'appui la défait pour poser le curseur où
   * le doigt s'est posé, et c'est cette remise en place qu'on rattrape — une
   * fois, à la première sélection qui suit l'entrée. Après quoi le champ lui
   * appartient : il peut placer son curseur où il veut, on n'y touche plus.
   *
   * **Et cela vaut pour la quantité COMME pour le prix** : les deux cases sont
   * ce même champ, et le chiffre s'y collait de la même façon.
   */
  const entrant = useRef(false);
  return (
    <ChampChiffre
      valeur={valeur}
      readOnly={fige}
      placeholder={placeholder}
      aria-label={aria}
      data-prix-ligne={marqueLigne}
      onChange={onChange}
      onFocus={(e) => {
        entrant.current = true;
        toutSelectionner(e.currentTarget);
      }}
      onSelect={(e) => {
        if (!entrant.current) return;
        entrant.current = false;
        toutSelectionner(e.currentTarget);
      }}
      onFini={(tape) => {
        entrant.current = false;
        onFini(tape);
      }}
      // La colonne du tableau décide de la largeur ; la case, elle, relit le
      // chiffre de la base (« 45.00 » rendu par une action s'y lit « 45 »).
      largeurMinimum={null}
      className={
        enCase
          ? "atlas-case atlas-case-prix"
          : CASE_DE_LIGNE
      }
      style={
        enCase
          ? undefined
          : {
              color: colors.ink,
              fontSize: "16px",
              minHeight: 44,
              borderBottom: vide && !fige ? `1px solid ${colors.lineSoft}` : "1px solid transparent",
            }
      }
    />
  );
}

export function Cellule({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 sm:block sm:text-right">
      <span
        className="text-[11px] font-semibold uppercase tracking-[0.1em] sm:hidden"
        style={{ color: colors.muted }}
      >
        {libelle}
      </span>
      {children}
    </div>
  );
}

export function Reference({ libelle, valeur }: { libelle: string; valeur: React.ReactNode }) {
  return (
    <div
      className="flex items-baseline justify-between gap-4 py-1"
      style={{ borderBottom: `1px solid ${colors.lineSoft}` }}
    >
      <span className="text-[12px] font-semibold uppercase tracking-[0.08em]" style={{ color: colors.muted }}>
        {libelle}
      </span>
      <span className="text-[14px]">{valeur}</span>
    </div>
  );
}
