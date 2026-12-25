"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { PlaceDansLeDevis } from "@/lib/glisser-une-ligne";
import { colors, voile } from "@/lib/design-tokens";

/**
 * RESTER APPUYÉ, GLISSER, POSER — les lignes du devis, et celles de la facture
 * depuis le 17 décembre 2026 (*« exactement la même chose que pour les
 * devis »*, `ARCHITECTURE.md` §727).
 *
 * **Sa demande du 7 décembre 2026 :** *« si on reste appuyé sur les lignes du
 * devis, qu'on puisse les déplacer… je reste appuyé sur la ligne du milieu et
 * hop, je peux la slider en bas ou en haut »*. Il a choisi la B de la planche
 * (`appli/devis-glisser-une-ligne.html`) : la ligne peut aussi passer dans
 * l'autre TVA. Ce geste-ci est celui de la planche, rejoué sur l'écran.
 *
 * L'appui long existait déjà (1er septembre 2026) et ouvrait la feuille
 * « Déplacer cette ligne ». Il la garde : relâchée sans avoir bougé, la ligne
 * l'ouvre comme avant (`onPoser(…, bouge = false)`).
 *
 * ─────────────────────────────────────────────────────────────────────────
 * LES RÉGLAGES NE SONT PAS DÉCORATIFS, ET CHACUN ÉVITE UNE PANNE.
 *
 * **500 ms.** En dessous, un doigt qui hésite sur une ligne la soulève sans
 * l'avoir voulu. Au-dessus, on croit que rien ne répond et l'on relâche avant.
 *
 * **10 px de tolérance AVANT de soulever.** Un doigt qui part tout de suite fait
 * défiler la page, comme avant : le tableau du devis occupe presque tout
 * l'écran, et le confisquer au défilement serait la première chose signalée.
 *
 * **Les champs de saisie sont épargnés.** Un appui long dans une zone de texte
 * appartient au téléphone : sélectionner, copier, coller. Les intitulés, le
 * montant et les marges de la ligne portent le geste.
 *
 * **Des évènements `touch*`, pas `pointer*`, pour le doigt.** Une fois la ligne
 * soulevée, le doigt qui bouge doit déplacer la ligne et non la page. Seul un
 * `touchmove` écouté hors du mode passif peut l'empêcher (`preventDefault`) ;
 * côté `pointer*`, le navigateur prend la main dès qu'il décide de défiler, et
 * la ligne reste en l'air. La souris passe par `mouse*`, que les suites
 * navigateur emploient.
 * ─────────────────────────────────────────────────────────────────────────
 *
 * **Ce que le geste lit, l'écran le pose** : `data-glisser-tva` sur chaque
 * catégorie, `data-glisser-tete` sur sa bande, `data-glisser-pied` sur ses
 * boutons, `data-glisser-ligne` sur la place de chaque ligne et
 * `data-glisser-carte` sur la ligne elle-même, celle qui se soulève. La place
 * reste dans le tableau, teintée ; la carte suit le doigt au-dessus d'elle.
 *
 * **La place se calcule sur le doigt, l'image reste dans le tableau.** La carte
 * s'arrête sous la bande de la première TVA et au-dessus des boutons de la
 * dernière ; la place, elle, suit le doigt jusqu'au bout (trouvé en jouant la
 * planche : bornée elle aussi, la ligne ne pouvait plus passer la première).
 */
/**
 * CE QUE L'ÉCRAN DESSINE AUTOUR DU GESTE, pour le devis et la facture.
 *
 * Sa demande du 17 décembre 2026 sur la facture : *« il faut faire exactement
 * la même chose que pour les devis, tout pareil »*. Le dessin vivait dans
 * l'écran du devis ; recopié sur la facture, la première retouche de l'un
 * aurait laissé l'autre à l'ancienne (`CLAUDE.md`, la première règle).
 *
 * | | |
 * |---|---|
 * | `place` | la place reste dans le tableau, teintée : on voit où la ligne se posera |
 * | `carte` | la ligne en l'air, son ombre ; tenue sous le doigt, rien ne se sélectionne (le téléphone ouvrirait sa loupe au lieu de laisser glisser) |
 * | `ligne` | le retour de l'appui, AVANT qu'elle se soulève : sans lui on ne sait pas que l'appui a été compris, et on relâche trop tôt. Le même retour quand il la coche pour un forfait |
 *
 * `margeDroite` : ce que la carte rend déjà au bord de la feuille (le devis,
 * `-mr-5 pr-5`). En l'air, elle déborde encore de 12 px de chaque côté : le
 * texte reste à sa place, la ligne ne colle pas au bord de son ombre.
 */
export function dessinDuGlisse(
  { enMain, tenue, enLAir, marquee }: { enMain: boolean; tenue: boolean; enLAir: boolean; marquee: boolean },
  margeDroite = 0
): { place: CSSProperties | undefined; carte: CSSProperties; ligne: CSSProperties } {
  return {
    place: enMain ? { backgroundColor: colors.rustTint, borderRadius: 14 } : undefined,
    carte: {
      ...(tenue ? { WebkitUserSelect: "none", userSelect: "none", WebkitTouchCallout: "none" } : {}),
      ...(enMain
        ? {
            overflow: "visible",
            zIndex: 30,
            marginLeft: -12,
            paddingLeft: 12,
            marginRight: -(12 + margeDroite),
            paddingRight: 12 + margeDroite,
            borderRadius: 14,
            backgroundColor: colors.card,
            boxShadow: enLAir
              ? `0 22px 44px -14px ${voile(colors.ink, 0.38)}, 0 2px 8px ${voile(colors.ink, 0.08)}`
              : "none",
          }
        : {}),
    },
    ligne: {
      backgroundColor: marquee ? colors.rustTint : undefined,
      transform: marquee ? "scale(0.99)" : undefined,
      borderRadius: marquee ? 6 : undefined,
      transition: "background-color .18s, transform .18s",
    },
  };
}

export const DELAI_APPUI_LONG_MS = 500;
const TOLERANCE_PX = 10;
/**
 * Près du bord, la page défile d'elle-même : un devis de dix lignes ne tient pas dans l'écran.
 * Les suites du geste la lisent : un trajet qui y entre fait défiler la page exprès.
 */
export const BORD_PX = 90;
const COURBE = "cubic-bezier(0.2, 0.7, 0.2, 1)";

type Rappels = {
  /** Faux : rien ne s'arme (devis parti, choix d'un forfait en cours). */
  actif: boolean;
  /** Le doigt est posé sur cette ligne, ou ne l'est plus : le retour de l'appui. */
  onSaisie: (id: string | null) => void;
  onSoulever: (id: string, place: PlaceDansLeDevis) => void;
  onPlacer: (place: PlaceDansLeDevis) => void;
  /** Le doigt se lève : la carte redescend à sa place. */
  onRelacher: () => void;
  /** Elle est redescendue. `bouge` faux : un appui long sans glisser. */
  onPoser: (id: string, place: PlaceDansLeDevis, bouge: boolean) => void;
  /** Le téléphone a interrompu le geste (un appel) : rien ne s'écrit. */
  onAnnuler: () => void;
};

type Leve = {
  id: string;
  /** « Moins d'animations » sur son téléphone : la ligne suit le doigt, sans grossir ni glisser. */
  calme: boolean;
  place: HTMLElement;
  carte: HTMLElement;
  y0: number;
  y: number;
  haut0: number;
  voulu: number;
  bouge: boolean;
  ou: PlaceDansLeDevis;
  /** Où étaient les voisines avant qu'elle change de place : de quoi les faire glisser. */
  avant: Map<HTMLElement, number> | null;
  raf: number;
};

const memePlace = (a: PlaceDansLeDevis, b: PlaceDansLeDevis) => a.taux === b.taux && a.avant === b.avant;

/** La ligne qu'il glisse, où elle va se poser, et si elle est encore en l'air. */
export type LigneGlissee = { id: string; place: PlaceDansLeDevis; enLAir: boolean };

/**
 * Rend l'état du geste, que l'écran dessine : la ligne en main (`glisse`) et
 * celle sous le doigt avant qu'elle se soulève (`ligneSaisie`).
 *
 * **L'état vit ici, pas dans l'écran** (revue du 17 décembre 2026) : le devis
 * et la facture recopiaient les mêmes six rappels et le même recalage, et la
 * première retouche de l'un aurait laissé l'autre à l'ancienne. L'écran ne
 * dit que deux choses : si le geste s'arme (`actif`), et quoi faire de la
 * ligne posée (`onPoser`, appelé une fois la ligne redescendue, l'état déjà
 * rendu).
 */
export function useGlisserLesLignes(
  conteneur: RefObject<HTMLElement | null>,
  options: Pick<Rappels, "actif" | "onPoser">
): { glisse: LigneGlissee | null; ligneSaisie: string | null } {
  const [glisse, setGlisse] = useState<LigneGlissee | null>(null);
  const [ligneSaisie, setLigneSaisie] = useState<string | null>(null);
  // Les rappels du dernier rendu : ils lisent les lignes de l'écran telles
  // qu'elles sont au moment du geste, pas au moment où il a commencé.
  const courants: Rappels = {
    actif: options.actif,
    onSaisie: setLigneSaisie,
    onSoulever: (id, place) => setGlisse({ id, place, enLAir: true }),
    onPlacer: (place) => setGlisse((g) => (g ? { ...g, place } : g)),
    onRelacher: () => setGlisse((g) => (g ? { ...g, enLAir: false } : g)),
    onPoser: (id, place, bouge) => {
      setGlisse(null);
      options.onPoser(id, place, bouge);
    },
    onAnnuler: () => setGlisse(null),
  };
  const rappels = useRef(courants);
  useLayoutEffect(() => {
    rappels.current = courants;
  });
  const etat = useRef<{ leve: Leve | null; recaler: () => void }>({ leve: null, recaler: () => {} });

  useEffect(() => {
    const racine = conteneur.current;
    if (!racine) return;
    const memoire = etat.current;

    const blocs = () => [...racine.querySelectorAll<HTMLElement>("[data-glisser-tva]")];
    const placesDu = (bloc: HTMLElement, sauf?: HTMLElement) =>
      [...bloc.querySelectorAll<HTMLElement>("[data-glisser-ligne]")].filter((p) => p !== sauf);
    const placeDe = (place: HTMLElement): PlaceDansLeDevis => {
      const bloc = place.closest<HTMLElement>("[data-glisser-tva]")!;
      const suivantes = placesDu(bloc);
      const voisine = suivantes[suivantes.indexOf(place) + 1];
      return { taux: bloc.dataset.glisserTva!, avant: voisine?.dataset.glisserLigne ?? null };
    };

    let presse: { place: HTMLElement; x: number; y: number; minuteur: ReturnType<typeof setTimeout> } | null = null;
    const finPression = () => {
      if (!presse) return;
      clearTimeout(presse.minuteur);
      presse = null;
      rappels.current.onSaisie(null);
    };

    // La bande où la carte peut aller : sous la bande de la première TVA, au-dessus
    // des boutons de la dernière.
    const zone = (leve: Leve) => {
      const tous = blocs();
      const premier = tous[0]!, dernier = tous[tous.length - 1]!;
      const tete = premier.querySelector("[data-glisser-tete]");
      const pied = dernier.querySelector("[data-glisser-pied]");
      const haut = tete ? tete.getBoundingClientRect().bottom : premier.getBoundingClientRect().top;
      const bas = pied ? pied.getBoundingClientRect().top : dernier.getBoundingClientRect().bottom;
      return { haut, bas, max: Math.max(haut, bas - leve.place.offsetHeight) };
    };

    // **Passée dans l'autre TVA, la ligne est un AUTRE nœud.** L'écran range
    // chaque ligne dans le bloc de sa TVA : en changer, c'est quitter un parent
    // pour un autre, et React recrée la ligne au lieu de la déplacer. Gardée en
    // main, l'ancienne ne mesure plus rien (détachée, elle est à zéro partout)
    // et c'est elle qu'on aurait fait suivre, pendant que la vraie restait posée.
    const rattacher = (leve: Leve) => {
      if (leve.place.isConnected) return;
      const place = racine.querySelector<HTMLElement>(`[data-glisser-ligne="${CSS.escape(leve.id)}"]`);
      const carte = place?.querySelector<HTMLElement>("[data-glisser-carte]");
      if (!place || !carte) return;
      leve.place = place;
      leve.carte = carte;
      carte.style.transition = "box-shadow 160ms ease";
    };

    const suivre = (leve: Leve) => {
      rattacher(leve);
      const z = zone(leve);
      leve.voulu = leve.haut0 + (leve.y - leve.y0);
      const haut = Math.min(z.max, Math.max(z.haut, leve.voulu));
      const dy = haut - leve.place.getBoundingClientRect().top;
      leve.carte.style.transform = `translateY(${dy}px)${leve.calme ? "" : " scale(1.025)"}`;
    };

    const placer = (leve: Leve) => {
      rattacher(leve);
      const centre = leve.voulu + leve.place.offsetHeight / 2;
      const tous = blocs();
      let bloc = tous[0]!;
      for (const b of tous) if (centre >= b.getBoundingClientRect().top) bloc = b;
      const voisine = placesDu(bloc, leve.place).find((p) => {
        const r = p.getBoundingClientRect();
        return centre < r.top + r.height / 2;
      });
      const ou = { taux: bloc.dataset.glisserTva!, avant: voisine?.dataset.glisserLigne ?? null };
      if (memePlace(ou, leve.ou)) return;
      // Les voisines glissent au lieu de sauter : on note où elles sont avant que
      // l'écran les range, `recaler` les fait partir de là.
      leve.avant = new Map();
      for (const b of tous) for (const e of b.children) if (e instanceof HTMLElement && e !== leve.place) leve.avant.set(e, e.getBoundingClientRect().top);
      leve.ou = ou;
      rappels.current.onPlacer(ou);
    };

    const defiler = () => {
      const leve = memoire.leve;
      if (!leve) return;
      const z = zone(leve);
      let v = 0;
      if (leve.y < BORD_PX && z.haut < BORD_PX) v = -Math.ceil((BORD_PX - leve.y) / 5);
      else if (leve.y > innerHeight - BORD_PX && z.bas > innerHeight - BORD_PX) v = Math.ceil((leve.y - (innerHeight - BORD_PX)) / 5);
      if (v) {
        scrollBy(0, v);
        suivre(leve);
        placer(leve);
      }
      leve.raf = requestAnimationFrame(defiler);
    };

    const lever = () => {
      if (!presse) return;
      const { place, y } = presse;
      finPression();
      const carte = place.querySelector<HTMLElement>("[data-glisser-carte]");
      if (!carte) return;
      window.getSelection()?.removeAllRanges();
      const ou = placeDe(place);
      const haut0 = place.getBoundingClientRect().top;
      const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const leve: Leve = { id: place.dataset.glisserLigne!, calme, place, carte, y0: y, y, haut0, voulu: haut0, bouge: false, ou, avant: null, raf: 0 };
      memoire.leve = leve;
      // **Pendant le geste, seul le geste fait défiler la page.** Chrome ancre le
      // défilement (`overflow-anchor`) : la ligne passée dans l'autre TVA, il
      // rattrapait le réarrangement en remontant la page d'une hauteur de ligne
      // sous le doigt (mesuré : 239 px), et la ligne se posait une place plus
      // haut que là où il la tenait. Safari n'ancre pas : rien n'y change.
      racine.style.overflowAnchor = "none";
      carte.style.transition = calme ? "" : `transform 160ms ${COURBE}, box-shadow 160ms ease`;
      carte.style.transform = calme ? "translateY(0px)" : "translateY(0px) scale(1.025)";
      setTimeout(() => {
        if (memoire.leve === leve) carte.style.transition = "box-shadow 160ms ease";
      }, 170);
      rappels.current.onSoulever(leve.id, ou);
      navigator.vibrate?.(8);
      leve.raf = requestAnimationFrame(defiler);
    };

    const commencer = (cible: EventTarget | null, x: number, y: number) => {
      if (!rappels.current.actif || memoire.leve || !(cible instanceof Element)) return false;
      // Le geste du téléphone reste au téléphone dans les champs de saisie,
      // et la description en est un : une case mise en forme, sans `<textarea>`
      // (`DescriptionMiseEnForme`). Oubliée, la souris n'y entrait plus (le
      // prix tapé juste avant ne partait jamais) et un appui long pour choisir
      // des mots soulevait la ligne.
      if (cible.closest("input, textarea, select, button, a, [contenteditable]")) return false;
      const place = cible.closest<HTMLElement>("[data-glisser-ligne]");
      if (!place || !racine.contains(place)) return false;
      finPression();
      presse = { place, x, y, minuteur: setTimeout(lever, DELAI_APPUI_LONG_MS) };
      rappels.current.onSaisie(place.dataset.glisserLigne!);
      return true;
    };

    const bouger = (x: number, y: number, ev: Event) => {
      if (presse && Math.hypot(x - presse.x, y - presse.y) > TOLERANCE_PX) finPression();
      const leve = memoire.leve;
      if (!leve) return;
      if (ev.cancelable) ev.preventDefault();
      leve.y = y;
      if (Math.abs(y - leve.y0) > TOLERANCE_PX) leve.bouge = true;
      suivre(leve);
      placer(leve);
    };

    const redescendre = (ecrire: boolean) => {
      const leve = memoire.leve;
      if (!leve) return;
      cancelAnimationFrame(leve.raf);
      memoire.leve = null;
      rattacher(leve);
      const { carte } = leve;
      carte.style.transition = leve.calme ? "" : `transform 200ms ${COURBE}, box-shadow 200ms ease`;
      carte.style.transform = "translateY(0px) scale(1)";
      rappels.current.onRelacher();
      setTimeout(() => {
        carte.style.transition = "";
        carte.style.transform = "";
        if (ecrire) rappels.current.onPoser(leve.id, leve.ou, leve.bouge);
        else rappels.current.onAnnuler();
        if (!memoire.leve) racine.style.overflowAnchor = "";
      }, 210);
    };

    const lacher = () => {
      if (presse) finPression();
      else redescendre(true);
    };

    // Après chaque rendu qui a déplacé la place : la carte reste sous le doigt,
    // et les voisines partent d'où elles étaient.
    memoire.recaler = () => {
      const leve = memoire.leve;
      if (!leve) return;
      suivre(leve);
      const avant = leve.avant;
      leve.avant = null;
      // Sans animation, les voisines prennent leur place d'un coup : c'est déjà fait.
      if (!avant || leve.calme) return;
      for (const e of avant.keys()) {
        e.style.transition = "none";
        e.style.transform = "";
      }
      for (const [e, haut] of avant) {
        if (!e.isConnected) continue;
        const d = haut - e.getBoundingClientRect().top;
        if (!d) continue;
        e.style.transform = `translateY(${d}px)`;
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            e.style.transition = `transform 190ms ${COURBE}`;
            e.style.transform = "";
          })
        );
      }
    };

    // Le doigt. `touchmove` hors du mode passif : c'est lui qui retient la page.
    //
    // **La suite du toucher s'écoute sur l'élément où il a commencé, pas sur le
    // tableau** (sa plainte du 24 décembre 2026 : *« elle freeze et reste
    // bloquée sur la dernière ligne »*). Le navigateur adresse tout le toucher
    // à cet élément. Passée dans l'autre TVA, la ligne est recréée (`rattacher`)
    // et l'ancien élément quitte la page : détaché, ce qu'il reçoit ne remonte
    // plus au tableau. Mesuré : 33 mouvements sur 167 arrivaient, le lâcher
    // jamais ; la ligne restait en l'air au bout du devis, la page défilait
    // seule, et plus aucune ligne ne se soulevait.
    let quitterLeDoigt = () => {};
    const auGlisser = (ev: Event) => {
      const t = (ev as TouchEvent).touches[0];
      if (t) bouger(t.clientX, t.clientY, ev);
    };
    const auLever = () => {
      quitterLeDoigt();
      lacher();
    };
    const aLInterruption = () => {
      quitterLeDoigt();
      finPression();
      redescendre(false);
    };
    const auToucher = (ev: TouchEvent) => {
      if (ev.touches.length !== 1) {
        finPression();
        return;
      }
      const cible = ev.target;
      if (!cible || !commencer(cible, ev.touches[0]!.clientX, ev.touches[0]!.clientY)) return;
      quitterLeDoigt();
      cible.addEventListener("touchmove", auGlisser, { passive: false });
      cible.addEventListener("touchend", auLever);
      cible.addEventListener("touchcancel", aLInterruption);
      quitterLeDoigt = () => {
        cible.removeEventListener("touchmove", auGlisser);
        cible.removeEventListener("touchend", auLever);
        cible.removeEventListener("touchcancel", aLInterruption);
        quitterLeDoigt = () => {};
      };
    };

    // La souris. Après un toucher, le navigateur rejoue des évènements de souris :
    // ils sont ignorés, sinon un seul appui soulèverait deux fois.
    let auDoigt = false;
    const quiAppuie = (ev: PointerEvent) => {
      auDoigt = ev.pointerType !== "mouse";
    };
    const aLaSouris = (ev: MouseEvent) => {
      if (!auDoigt && ev.button === 0 && commencer(ev.target, ev.clientX, ev.clientY)) ev.preventDefault();
    };
    const sourisBouge = (ev: MouseEvent) => {
      if (!auDoigt) bouger(ev.clientX, ev.clientY, ev);
    };
    const sourisLevee = () => {
      if (!auDoigt) lacher();
    };
    // Sans cela, un appui long ouvre le menu du téléphone par-dessus la ligne.
    const menu = (ev: Event) => {
      if (presse || memoire.leve) ev.preventDefault();
    };

    racine.addEventListener("pointerdown", quiAppuie, true);
    racine.addEventListener("touchstart", auToucher, { passive: true });
    racine.addEventListener("contextmenu", menu);
    racine.addEventListener("mousedown", aLaSouris);
    document.addEventListener("mousemove", sourisBouge);
    document.addEventListener("mouseup", sourisLevee);
    return () => {
      quitterLeDoigt();
      finPression();
      const leve = memoire.leve;
      if (leve) cancelAnimationFrame(leve.raf);
      memoire.leve = null;
      racine.style.overflowAnchor = "";
      racine.removeEventListener("pointerdown", quiAppuie, true);
      racine.removeEventListener("touchstart", auToucher);
      racine.removeEventListener("contextmenu", menu);
      racine.removeEventListener("mousedown", aLaSouris);
      document.removeEventListener("mousemove", sourisBouge);
      document.removeEventListener("mouseup", sourisLevee);
    };
  }, [conteneur]);

  // Après chaque rendu qui a déplacé la place : la carte reste sous le doigt,
  // les voisines glissent.
  useLayoutEffect(() => {
    etat.current.recaler();
  }, [glisse]);

  return { glisse, ligneSaisie };
}
