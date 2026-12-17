"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { colors, voile } from "@/lib/design-tokens";
import {
  BLANC_PUR,
  enHexa,
  FAMILLES_MISE_EN_FORME,
  hexaEnTeinte,
  NOIR_PUR,
  PX_PAR_POINT,
  SES_COULEURS,
  TAILLES_MISE_EN_FORME,
  teinteEnHexa,
  TOUR_DES_TEINTES,
  VALEUR_DE_PASSAGE,
  voileDuSurligneur,
} from "@/lib/mise-en-forme";
import { choixEnChiffres, poserChoix, type Choix } from "./choix-dans-la-zone";

/**
 * LE BANDEAU DE LA MISE EN FORME, posé sur le clavier : la variante A de
 * `appli/devis-mise-en-forme.html`, choisie le 8 décembre 2026 (*« Parfait,
 * code ça, pas besoin d'autres boutons ! »*). Annuler, Rétablir, la police et
 * la taille en listes déroulantes, G I S barré, la couleur (ses quatre, les
 * trois dernières prises, puis l'arc-en-ciel), surligner, puces, numéros,
 * effacer : rien d'autre.
 *
 * Les gestes passent par les commandes du navigateur (`execCommand`), comme
 * sur la planche qu'il a essayée sur son iPhone : ce sont elles qui savent
 * couper un mot en deux morceaux de forme différente. La case est ensuite
 * RELUE en forme (`lireLaZone`) : ce que le navigateur y laisse n'est jamais
 * enregistré tel quel.
 */

const ETATS = {
  gras: "bold",
  italique: "italic",
  souligne: "underline",
  barre: "strikeThrough",
  puces: "insertUnorderedList",
  numeros: "insertOrderedList",
} as const;
type Bascule = keyof typeof ETATS;

type Geste =
  | { quoi: "bascule"; cmd: Bascule }
  | { quoi: "surligne" }
  | { quoi: "effacer" }
  | { quoi: "police"; nom: string | null }
  | { quoi: "taille"; pt: number }
  | { quoi: "couleur"; hexa: string | null; retenue?: boolean };

type Menu = "police" | "taille" | "couleur";

type Etat = {
  bascules: Record<Bascule, boolean>;
  surligne: boolean;
  /** La clé de la famille posée sur les mots, `null` : celle du document. */
  police: string | null;
  taille: number;
  /** La couleur posée sur les mots, `null` : l'encre. */
  couleur: string | null;
  couleurVue: string;
};

const ETAT_VIDE: Etat = {
  bascules: { gras: false, italique: false, souligne: false, barre: false, puces: false, numeros: false },
  surligne: false,
  police: null,
  taille: 9,
  couleur: null,
  couleurVue: "",
};

/**
 * Les trois dernières couleurs prises à l'arc-en-ciel : elles se retrouvent
 * d'un toucher, d'une ligne à l'autre, tant que la page est ouverte.
 */
const couleursRetenues: string[] = [];

function retenirCouleur(hexa: string): string[] {
  const deja = couleursRetenues.indexOf(hexa);
  if (deja >= 0) couleursRetenues.splice(deja, 1);
  couleursRetenues.unshift(hexa);
  couleursRetenues.splice(3);
  return [...couleursRetenues];
}

const QUE_CHOISIR = "Touchez d'abord un mot, ou choisissez-en plusieurs.";

// Comme Word : sans mots choisis, le geste prend le mot du curseur, et
// Effacer prend la ligne ; le curseur revient ensuite à sa place. L'iPhone
// pose le curseur au bout du mot touché, d'où « dans le mot ou contre lui ».
const MOT = /[\p{L}\p{N}-]/u;

function element(n: Node | null): Element | null {
  return n && n.nodeType === Node.ELEMENT_NODE ? (n as Element) : (n?.parentElement ?? null);
}

function ligneDe(zone: HTMLElement, n: Node): HTMLElement {
  for (let e = element(n); e && e !== zone; e = e.parentElement) {
    if (e.tagName === "DIV" || e.tagName === "LI") return e as HTMLElement;
  }
  return zone;
}

function etendue(zone: HTMLElement, ici: Range, toute: boolean): Range | null {
  const ligne = ligneDe(zone, ici.startContainer);
  const r = document.createRange();
  if (toute) {
    r.selectNodeContents(ligne);
    return ligne.textContent ? r : null;
  }
  const texte = ligne.textContent ?? "";
  const avant = document.createRange();
  avant.selectNodeContents(ligne);
  avant.setEnd(ici.startContainer, ici.startOffset);
  let debut = avant.toString().length;
  let fin = debut;
  while (debut > 0 && MOT.test(texte[debut - 1])) debut--;
  while (fin < texte.length && MOT.test(texte[fin])) fin++;
  if (debut === fin) return null;
  const marcheur = document.createTreeWalker(ligne, NodeFilter.SHOW_TEXT);
  let vu = 0;
  let pose = false;
  for (let t = marcheur.nextNode() as Text | null; t; t = marcheur.nextNode() as Text | null) {
    if (!pose && debut < vu + t.length) {
      r.setStart(t, debut - vu);
      pose = true;
    }
    if (pose && fin <= vu + t.length) {
      r.setEnd(t, fin - vu);
      break;
    }
    vu += t.length;
  }
  return r;
}

function executer(commande: string, valeur: string | undefined, enStyle: boolean) {
  document.execCommand("styleWithCSS", false, String(enStyle));
  document.execCommand(commande, false, valeur);
}

/**
 * Retire des mots la valeur de passage (`VALEUR_DE_PASSAGE`) : une balise qui
 * ne porte plus rien rend ses mots à la ligne. Le choix, compté en texte,
 * survit au remaniement.
 */
function retirerLePassage(zone: HTMLElement, propriete: "color" | "font-family") {
  const choix = choixEnChiffres(zone);
  const passage = (v: string | null) =>
    propriete === "color"
      ? enHexa(v) === VALEUR_DE_PASSAGE.couleur
      : !!v && v.replace(/["']/g, "").includes(VALEUR_DE_PASSAGE.police);
  zone.querySelectorAll<HTMLElement>("*").forEach((e) => {
    if (passage(e.style.getPropertyValue(propriete))) e.style.removeProperty(propriete);
    const attribut = propriete === "color" ? "color" : "face";
    if (e.tagName === "FONT" && passage(e.getAttribute(attribut))) e.removeAttribute(attribut);
    if (!e.getAttribute("style")?.trim()) e.removeAttribute("style");
    if ((e.tagName === "SPAN" || e.tagName === "FONT") && e.attributes.length === 0) e.replaceWith(...e.childNodes);
  });
  poserChoix(zone, choix);
}

function choixDansLaZone(zone: HTMLElement): Selection | null {
  const s = getSelection();
  return s?.rangeCount && zone.contains(s.anchorNode) ? s : null;
}

function pointDuChoix(zone: HTMLElement): Element {
  const s = choixDansLaZone(zone);
  return (s && element(s.anchorNode)) || zone;
}

/** Ce qui est posé sur les mots, de l'endroit du curseur jusqu'à la case. */
function remonter<T>(zone: HTMLElement, depart: Element, lire: (e: HTMLElement) => T | undefined): T | undefined {
  for (let e: Element | null = depart; e && e !== zone.parentElement; e = e.parentElement) {
    const v = lire(e as HTMLElement);
    if (v !== undefined) return v;
  }
  return undefined;
}

/** « xxx-large » (« -webkit-xxx-large » sur l'iPhone) ramené à la taille choisie. */
function ramenerLaTaille(zone: HTMLElement, px: string) {
  zone.querySelectorAll<HTMLElement>('[style*="xxx-large"]').forEach((e) => (e.style.fontSize = px));
}

/** Le bord droit se fond tant qu'il reste des outils à faire venir. */
function mesurerLaSuite(r: HTMLElement | null) {
  if (r) r.dataset.suite = r.scrollLeft + r.clientWidth < r.scrollWidth - 4 ? "oui" : "non";
}

/** Ce que la sélection porte déjà : les outils s'allument. */
function etatDe(zone: HTMLElement): Etat {
  const point = pointDuChoix(zone);
  const dans = !!choixDansLaZone(zone);
  const calcule = getComputedStyle(point);
  const bascules = { ...ETAT_VIDE.bascules };
  for (const cle of Object.keys(ETATS) as Bascule[]) bascules[cle] = dans && document.queryCommandState(ETATS[cle]);
  const surligne = !!remonter(zone, point, (e) => (e.style?.backgroundColor && enHexa(e.style.backgroundColor) ? true : undefined));
  const police = remonter(zone, point, (e) => {
    const famille = e.style?.fontFamily || (e.tagName === "FONT" ? e.getAttribute("face") : "");
    if (!famille) return undefined;
    const premiere = famille.split(",")[0].replace(/["']/g, "").trim().toLowerCase();
    return FAMILLES_MISE_EN_FORME.find((f) => f.nom.toLowerCase() === premiere)?.cle ?? null;
  });
  const couleur = remonter(zone, point, (e) => enHexa(e.style?.color || (e.tagName === "FONT" ? e.getAttribute("color") : "")));
  return {
    bascules,
    surligne,
    police: police ?? null,
    taille: Math.round((parseFloat(calcule.fontSize) / PX_PAR_POINT) * 2) / 2,
    couleur: couleur ?? null,
    couleurVue: calcule.color,
  };
}

export function BandeauMiseEnForme({
  zone,
  peutAnnuler,
  peutRetablir,
  retenir,
  oublier,
  revenir,
  apresGeste,
  pendantLeGeste,
}: {
  zone: HTMLDivElement;
  peutAnnuler: boolean;
  peutRetablir: boolean;
  /** Une photo de la case avant le geste, pour Annuler. */
  retenir: () => void;
  /** Le geste n'a rien changé : sa photo s'oublie. */
  oublier: () => void;
  revenir: (sens: "annuler" | "retablir") => void;
  /** La case a changé : elle se relit et s'annonce à la ligne. */
  apresGeste: () => void;
  /** Le geste du bandeau se joue sans compter comme une frappe (ni photo, ni espace remis). */
  pendantLeGeste: (geste: () => void) => void;
}) {
  const racine = useRef<HTMLDivElement>(null);
  const rangee = useRef<HTMLDivElement>(null);
  const boutonPolice = useRef<HTMLButtonElement>(null);
  const boutonTaille = useRef<HTMLButtonElement>(null);
  const boutonCouleur = useRef<HTMLButtonElement>(null);
  const listePolice = useRef<HTMLDivElement>(null);
  const listeTaille = useRef<HTMLDivElement>(null);
  const listeCouleur = useRef<HTMLDivElement>(null);
  const derniere = useRef<Range | null>(null);
  /** La taille choisie sur un curseur sans mot : les lettres tapées ensuite la prennent. */
  const tailleVoulue = useRef<string | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [spectreOuvert, setSpectreOuvert] = useState(false);
  const [spectre, setSpectre] = useState({ h: 30, s: 0.6, v: 0.7 });
  const [etat, setEtat] = useState<Etat>(() => etatDe(zone));
  const [vosRecentes, setVosRecentes] = useState(() => [...couleursRetenues]);
  const [message, setMessage] = useState<string | null>(null);

  const marquer = () => setEtat(etatDe(zone));

  const dire = (texte: string) => setMessage(texte);
  useEffect(() => {
    if (!message) return;
    const minuteur = setTimeout(() => setMessage(null), 2800);
    return () => clearTimeout(minuteur);
  }, [message]);

  // Les mots choisis restent entre le haut de l'écran et le bandeau, dans les
  // deux sens : une taille annulée peut les avoir laissés au-dessus.
  const degager = () => {
    const b = racine.current;
    if (!b) return;
    const cadre = zone.getBoundingClientRect();
    let dessus = cadre.top;
    let bas = cadre.bottom;
    const s = choixDansLaZone(zone);
    if (s) {
      const rects = s.getRangeAt(0).getClientRects();
      if (rects.length) {
        dessus = rects[0].top;
        bas = rects[rects.length - 1].bottom;
      }
    }
    const plafond = (window.visualViewport?.offsetTop ?? 0) + 16;
    const plancher = b.getBoundingClientRect().top - 12;
    if (bas > plancher && dessus - (bas - plancher) >= plafond) window.scrollBy({ top: bas - plancher, behavior: "smooth" });
    else if (bas > plancher || dessus < plafond) window.scrollBy({ top: dessus - plafond, behavior: "smooth" });
  };

  const auChoix = useEffectEvent(() => {
    const s = choixDansLaZone(zone);
    if (s) derniere.current = s.getRangeAt(0).cloneRange();
    marquer();
  });
  const aLaFrappe = useEffectEvent(() => {
    if (tailleVoulue.current) ramenerLaTaille(zone, tailleVoulue.current);
    marquer();
    degager();
  });
  const placer = useEffectEvent(() => {
    const vv = window.visualViewport;
    if (vv && racine.current) racine.current.style.bottom = `${Math.max(0, window.innerHeight - (vv.height + vv.offsetTop))}px`;
  });
  const auClavier = useEffectEvent(() => {
    placer();
    degager();
  });

  // Le bandeau se pose sur le clavier, et le texte qu'on écrit reste au-dessus.
  useEffect(() => {
    const vv = window.visualViewport;
    const surLeClavier = () => auClavier();
    const suivre = () => placer();
    surLeClavier();
    vv?.addEventListener("resize", surLeClavier);
    vv?.addEventListener("scroll", suivre);
    return () => {
      vv?.removeEventListener("resize", surLeClavier);
      vv?.removeEventListener("scroll", suivre);
    };
  }, []);

  useEffect(() => {
    const s = choixDansLaZone(zone);
    if (s) derniere.current = s.getRangeAt(0).cloneRange();
    const surChoix = () => auChoix();
    const surFrappe = () => aLaFrappe();
    // Toucher ailleurs que dans le bandeau referme ce qui y est ouvert.
    const ailleurs = (ev: PointerEvent) => {
      if (!racine.current?.contains(ev.target as Node)) {
        setMenu(null);
        setSpectreOuvert(false);
      }
    };
    document.addEventListener("selectionchange", surChoix);
    zone.addEventListener("input", surFrappe);
    document.addEventListener("pointerdown", ailleurs, true);
    return () => {
      document.removeEventListener("selectionchange", surChoix);
      zone.removeEventListener("input", surFrappe);
      document.removeEventListener("pointerdown", ailleurs, true);
    };
  }, [zone]);

  useLayoutEffect(() => mesurerLaSuite(rangee.current), []);

  // La liste se pose juste au-dessus de son bouton, son bord gauche sur le
  // sien, sans jamais sortir de l'écran : plus haute que ce qu'on voit
  // au-dessus du bouton, elle défile en elle-même.
  useLayoutEffect(() => {
    if (!menu) return;
    const r = { police: listePolice, taille: listeTaille, couleur: listeCouleur }[menu].current;
    const o = { police: boutonPolice, taille: boutonTaille, couleur: boutonCouleur }[menu].current;
    const dedans = r?.parentElement?.getBoundingClientRect();
    if (!r || !o || !dedans) return;
    const bouton = o.getBoundingClientRect();
    r.style.minWidth = `${Math.round(bouton.width)}px`;
    r.style.bottom = `${Math.round(dedans.bottom - bouton.top + 4)}px`;
    const gauche = Math.min(Math.max(bouton.left, 8), window.innerWidth - 8 - r.offsetWidth);
    r.style.left = `${Math.round(gauche - dedans.left)}px`;
    r.style.removeProperty("max-height");
    const place = Math.floor(bouton.top - 4 - (window.visualViewport?.offsetTop ?? 0) - 8);
    if (r.offsetHeight > place) r.style.maxHeight = `${place}px`;
    if (menu === "couleur") {
      // Jamais scrollIntoView : sur l'iPhone, il fait défiler la page dessous.
      if (spectreOuvert) r.scrollTop = r.scrollHeight;
      return;
    }
    // Ouverte sur ce qui est choisi.
    const choisi = r.querySelector<HTMLElement>('[aria-pressed="true"]');
    r.scrollTop = choisi ? choisi.offsetTop - r.clientHeight / 2 + choisi.offsetHeight / 2 : 0;
  }, [menu, spectreOuvert]);

  /** Sur un téléphone, toucher le bandeau peut ôter le curseur du texte : il revient où il était. */
  const reprendreLaMain = () => {
    if (choixDansLaZone(zone)) return;
    zone.focus({ preventScroll: true });
    if (derniere.current) {
      const s = getSelection();
      s?.removeAllRanges();
      s?.addRange(derniere.current);
    }
  };

  const ouvrir = (m: Menu) => {
    reprendreLaMain();
    setSpectreOuvert(false);
    setMenu((ouvert) => (ouvert === m ? null : m));
    marquer();
  };

  const faire = (geste: Geste) => {
    reprendreLaMain();
    const s = getSelection();
    let curseur: Choix | null = null;
    const surLesMots = !(geste.quoi === "bascule" && (geste.cmd === "puces" || geste.cmd === "numeros"));
    if (s?.rangeCount && s.isCollapsed && surLesMots) {
      const r = etendue(zone, s.getRangeAt(0), geste.quoi === "effacer");
      if (r) {
        curseur = choixEnChiffres(zone);
        s.removeAllRanges();
        s.addRange(r);
      } else if (geste.quoi === "effacer") {
        dire("Rien à effacer ici.");
        return;
      } else if (geste.quoi === "surligne") {
        dire(QUE_CHOISIR);
        return;
      }
    }
    const avant = zone.innerHTML;
    retenir();
    pendantLeGeste(() => {
      switch (geste.quoi) {
        case "bascule":
          executer(ETATS[geste.cmd], undefined, false);
          break;
        case "surligne":
          executer("hiliteColor", etat.surligne ? "transparent" : voileDuSurligneur(), true);
          break;
        case "effacer":
          executer("removeFormat", undefined, false);
          break;
        case "police":
          executer("fontName", geste.nom ?? VALEUR_DE_PASSAGE.police, true);
          if (!geste.nom) retirerLePassage(zone, "font-family");
          break;
        case "taille": {
          // Le navigateur écrit les tailles en mots (« xxx-large ») : on lui
          // fait poser la plus grande, puis on la ramène à la taille choisie.
          executer("fontSize", "7", true);
          tailleVoulue.current = `${Math.round(geste.pt * PX_PAR_POINT * 10) / 10}px`;
          ramenerLaTaille(zone, tailleVoulue.current);
          break;
        }
        case "couleur":
          executer("foreColor", geste.hexa ?? VALEUR_DE_PASSAGE.couleur, true);
          if (!geste.hexa) retirerLePassage(zone, "color");
          if (geste.hexa && geste.retenue) setVosRecentes(retenirCouleur(geste.hexa));
          break;
      }
    });
    if (zone.innerHTML === avant) {
      oublier();
      if (geste.quoi === "effacer") dire("Rien à effacer ici.");
    }
    if (curseur) poserChoix(zone, curseur);
    // Encore choisis, les mots restent sous le voile de la sélection, et le
    // surligné ne se voit pas : le curseur passe au bout.
    else if (geste.quoi === "surligne") getSelection()?.collapseToEnd();
    if (geste.quoi === "police" || geste.quoi === "taille" || geste.quoi === "couleur") {
      setMenu(null);
      setSpectreOuvert(false);
    }
    apresGeste();
    marquer();
    degager();
  };

  const basculerSpectre = () => {
    reprendreLaMain();
    if (!spectreOuvert) {
      // Il s'ouvre sur la couleur des mots choisis.
      const vue = hexaEnTeinte(enHexa(etat.couleurVue) ?? NOIR_PUR);
      setSpectre(vue.s < 0.05 ? { ...vue, h: vue.h || 30 } : vue);
    }
    setSpectreOuvert((o) => !o);
  };

  const suivreLeDoigt = (cible: "sv" | "teinte", ev: React.PointerEvent<HTMLDivElement>) => {
    ev.preventDefault();
    const cadre = ev.currentTarget;
    cadre.setPointerCapture(ev.pointerId);
    const suivre = (e: { clientX: number; clientY: number }) => {
      const r = cadre.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      if (cible === "sv") {
        const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        setSpectre((sp) => ({ ...sp, s: x, v: 1 - y }));
      } else setSpectre((sp) => ({ ...sp, h: x * 359.9 }));
    };
    suivre(ev);
    const fin = () => {
      cadre.removeEventListener("pointermove", suivre);
      cadre.removeEventListener("pointerup", fin);
      cadre.removeEventListener("pointercancel", fin);
    };
    cadre.addEventListener("pointermove", suivre);
    cadre.addEventListener("pointerup", fin);
    cadre.addEventListener("pointercancel", fin);
  };

  const famille = FAMILLES_MISE_EN_FORME.find((f) => f.cle === etat.police);
  const hexaDuSpectre = teinteEnHexa(spectre.h, spectre.s, spectre.v);
  const vosCouleurs = [
    ...SES_COULEURS.map((c) => ({ nom: c.nom, hexa: c.hexa, pose: c.encre ? null : c.hexa })),
    ...vosRecentes.map((hexa) => ({ nom: `Votre couleur ${hexa.toUpperCase()}`, hexa, pose: hexa })),
  ];

  return (
    <div
      ref={racine}
      data-fs-bandeau=""
      // Monté hors de l'écran (un portail sur `body`), le bandeau ne reçoit
      // pas la règle de la pièce : il la porte lui-même (`globals.css`, « le
      // devis et la facture s'écrivent à l'encre »).
      className="atlas-a-l-encre atlas-colonne-fixe"
      style={{
        bottom: 0,
        zIndex: 60,
        background: colors.card,
        borderTop: `1px solid ${colors.line}`,
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
      // Le bandeau ne prend pas la main : la sélection reste sous le doigt.
      onMouseDown={(e) => {
        if (!(e.target as Element).closest(".fs-sv, .fs-teinte")) e.preventDefault();
      }}
    >
      <style href="cause-bandeau-mise-en-forme" precedence="medium">
        {feuille()}
      </style>
      <div className="relative">
        {message && (
          <p
            role="status"
            className="absolute inset-x-3 bottom-full mb-2 rounded-[10px] px-3 py-2 text-[15px]"
            style={{ background: colors.ink, color: colors.card }}
          >
            {message}
          </p>
        )}

        <div ref={listePolice} className="fs-flottant" role="group" aria-label="Police" hidden={menu !== "police"} style={{ maxHeight: 204 }}>
          <LigneDeListe presse={!etat.police} surClic={() => faire({ quoi: "police", nom: null })}>
            <span>Celle d&apos;aujourd&apos;hui</span>
          </LigneDeListe>
          {FAMILLES_MISE_EN_FORME.map((f) => (
            <LigneDeListe
              key={f.cle}
              presse={etat.police === f.cle}
              apres={f.comme ? `comme ${f.comme}` : ""}
              surClic={() => faire({ quoi: "police", nom: f.nom })}
            >
              <span style={{ fontFamily: `"${f.nom}"` }}>{f.nom}</span>
            </LigneDeListe>
          ))}
        </div>

        <div ref={listeTaille} className="fs-flottant" role="group" aria-label="Taille" hidden={menu !== "taille"} style={{ maxHeight: 124 }}>
          {TAILLES_MISE_EN_FORME.map((pt) => (
            <LigneDeListe
              key={pt}
              presse={Math.abs(etat.taille - pt) < 0.3}
              nom={`${enMots(pt)} points`}
              surClic={() => faire({ quoi: "taille", pt })}
            >
              <span>{enMots(pt)}</span>
            </LigneDeListe>
          ))}
        </div>

        <div
          ref={listeCouleur}
          className="fs-flottant fs-palette"
          role="group"
          aria-label="Couleur du texte"
          hidden={menu !== "couleur"}
        >
          <div className="fs-vos">
            {vosCouleurs.map((c) => (
              <button
                key={c.nom}
                type="button"
                className="fs-case"
                aria-label={c.nom}
                aria-pressed={etat.couleur === c.pose}
                style={{ background: c.hexa }}
                onClick={() => faire({ quoi: "couleur", hexa: c.pose })}
              />
            ))}
          </div>
          <button type="button" className="fs-autre" aria-expanded={spectreOuvert} onClick={basculerSpectre}>
            <span
              className="fs-arc"
              aria-hidden="true"
              style={{ background: `conic-gradient(${TOUR_DES_TEINTES.map((t) => voile(t, 0.8)).join(", ")})` }}
            />
            Autre couleur
          </button>
          {spectreOuvert && (
            <div className="fs-spectre">
              <div
                className="fs-sv"
                role="img"
                aria-label="Clarté et intensité"
                style={{
                  background: `linear-gradient(to top, ${NOIR_PUR}, transparent), linear-gradient(to right, ${BLANC_PUR}, ${teinteEnHexa(spectre.h, 1, 1)})`,
                }}
                onPointerDown={(ev) => suivreLeDoigt("sv", ev)}
              >
                <span
                  className="fs-curseur"
                  style={{ left: `${spectre.s * 100}%`, top: `${(1 - spectre.v) * 100}%`, background: hexaDuSpectre }}
                />
              </div>
              <div
                className="fs-teinte"
                role="img"
                aria-label="Teinte"
                style={{ background: `linear-gradient(to right, ${TOUR_DES_TEINTES.join(", ")})` }}
                onPointerDown={(ev) => suivreLeDoigt("teinte", ev)}
              >
                <span className="fs-curseur" style={{ left: `${(spectre.h / 360) * 100}%` }} />
              </div>
              <div className="fs-apercu-ligne">
                <span className="fs-apercu" aria-hidden="true" style={{ background: hexaDuSpectre }} />
                <span className="fs-hexa">{hexaDuSpectre.toUpperCase()}</span>
                <button
                  type="button"
                  className="fs-appliquer"
                  onClick={() => faire({ quoi: "couleur", hexa: hexaDuSpectre, retenue: true })}
                >
                  Appliquer
                </button>
              </div>
            </div>
          )}
        </div>

        <div
          ref={rangee}
          className="fs-rangee"
          role="toolbar"
          aria-label="Mise en forme"
          onScroll={() => {
            mesurerLaSuite(rangee.current);
            // Le bouton part avec les outils : sa liste ne reste pas en l'air.
            if (menu) setMenu(null);
          }}
        >
          <Outil nom="Annuler" inactif={!peutAnnuler} surClic={() => (peutAnnuler ? revenir("annuler") : dire("Rien à annuler."))}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
            </svg>
          </Outil>
          <Outil nom="Rétablir" inactif={!peutRetablir} surClic={() => (peutRetablir ? revenir("retablir") : dire("Rien à rétablir."))}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m15 14 5-5-5-5" />
              <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
            </svg>
          </Outil>
          <Separation />
          <Outil nom="Police" refBouton={boutonPolice} ouvert={menu === "police"} surClic={() => ouvrir("police")}>
            {/* Comme Word : le bouton porte le nom de la police sous le curseur. */}
            <span className="fs-mot fs-nom" style={{ fontFamily: famille ? `"${famille.nom}"` : undefined }}>
              {famille?.nom ?? "Police"}
            </span>
            <Chevron />
          </Outil>
          <Outil nom="Taille" refBouton={boutonTaille} ouvert={menu === "taille"} surClic={() => ouvrir("taille")}>
            <span className="fs-mot">{enMots(etat.taille)}</span>
            <Chevron />
          </Outil>
          <Separation />
          <Outil nom="Gras" presse={etat.bascules.gras} surClic={() => faire({ quoi: "bascule", cmd: "gras" })}>
            <b>G</b>
          </Outil>
          <Outil nom="Italique" presse={etat.bascules.italique} surClic={() => faire({ quoi: "bascule", cmd: "italique" })}>
            <span className="fs-lettre-i">I</span>
          </Outil>
          <Outil nom="Souligné" presse={etat.bascules.souligne} surClic={() => faire({ quoi: "bascule", cmd: "souligne" })}>
            <span className="fs-lettre-s">S</span>
          </Outil>
          <Outil nom="Barré" presse={etat.bascules.barre} surClic={() => faire({ quoi: "bascule", cmd: "barre" })}>
            <span className="fs-lettre-b">ab</span>
          </Outil>
          <Outil nom="Couleur du texte" refBouton={boutonCouleur} ouvert={menu === "couleur"} surClic={() => ouvrir("couleur")}>
            <span className="fs-lettre-a">
              A<span className="fs-trait" style={{ background: etat.couleurVue || "currentColor" }} />
            </span>
            <Chevron />
          </Outil>
          <Outil nom="Surligner" presse={etat.surligne} surClic={() => faire({ quoi: "surligne" })}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m14.5 4.5 5 5-8 8H7v-4.5z" />
              <path d="m7 13-2.5 2.5V18h2.5" />
              <path d="M3.5 21.5h17" style={{ stroke: voile(colors.or, 0.55) }} strokeWidth="3" />
            </svg>
          </Outil>
          <Separation />
          <Outil nom="Liste à puces" presse={etat.bascules.puces} surClic={() => faire({ quoi: "bascule", cmd: "puces" })}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 6h11M9 12h11M9 18h11" />
              <circle cx="4.5" cy="6" r="1.1" className="fs-plein" />
              <circle cx="4.5" cy="12" r="1.1" className="fs-plein" />
              <circle cx="4.5" cy="18" r="1.1" className="fs-plein" />
            </svg>
          </Outil>
          <Outil nom="Liste numérotée" presse={etat.bascules.numeros} surClic={() => faire({ quoi: "bascule", cmd: "numeros" })}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 6h10M10 12h10M10 18h10" />
              <text x="2.6" y="8.2">
                1
              </text>
              <text x="2.6" y="14.2">
                2
              </text>
              <text x="2.6" y="20.2">
                3
              </text>
            </svg>
          </Outil>
          <Separation />
          <Outil nom="Effacer la mise en forme" surClic={() => faire({ quoi: "effacer" })}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 5h12M11 5l-3 14" />
              <path d="m14 14 6 6M20 14l-6 6" />
            </svg>
          </Outil>
        </div>
      </div>
    </div>
  );
}

/** Une taille en points, comme on la lit : « 10,5 ». */
function enMots(pt: number): string {
  return String(pt).replace(".", ",");
}

function Outil({
  nom,
  presse,
  ouvert,
  inactif,
  refBouton,
  surClic,
  children,
}: {
  nom: string;
  presse?: boolean;
  ouvert?: boolean;
  inactif?: boolean;
  refBouton?: Ref<HTMLButtonElement>;
  surClic: () => void;
  children: ReactNode;
}) {
  return (
    <button
      ref={refBouton}
      type="button"
      className="fs-outil"
      aria-label={nom}
      aria-pressed={presse}
      aria-expanded={ouvert}
      aria-disabled={inactif}
      onClick={surClic}
    >
      {children}
    </button>
  );
}

function LigneDeListe({
  presse,
  nom,
  apres,
  surClic,
  children,
}: {
  presse: boolean;
  nom?: string;
  apres?: string;
  surClic: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="fs-ligne" aria-pressed={presse} aria-label={nom} onClick={surClic}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
      {children}
      <span className="fs-comme">{apres ?? ""}</span>
    </button>
  );
}

function Chevron() {
  return (
    <svg className="fs-chevron" viewBox="0 0 10 10" aria-hidden="true">
      <path d="m2.5 3.8 2.5 2.5 2.5-2.5" />
    </svg>
  );
}

function Separation() {
  return <span className="fs-sep" aria-hidden="true" />;
}

/**
 * La feuille du bandeau, celle de la planche, sur les jetons de la charte :
 * elle se lit sur les sept, Nuit et Sylve comprises.
 */
function feuille(): string {
  const or = colors.or;
  const encre = colors.ink;
  const ligneFine = colors.line;
  const teinte = colors.rustTint;
  const carte = colors.card;
  const discret = colors.muted;
  return `
.fs-rangee { display: flex; align-items: center; gap: 2px; padding: 4px 8px; overflow-x: auto; scrollbar-width: none; overscroll-behavior-x: contain; }
.fs-rangee::-webkit-scrollbar { display: none; }
.fs-rangee[data-suite="oui"] { -webkit-mask-image: linear-gradient(to right, black calc(100% - 32px), transparent); mask-image: linear-gradient(to right, black calc(100% - 32px), transparent); }
.fs-outil { flex: none; position: relative; min-width: 42px; height: 44px; padding: 0 10px; display: inline-flex; align-items: center; justify-content: center; gap: 3px;
  border: 0; border-radius: 8px; background: transparent; color: ${encre}; font: inherit; font-size: 18px; line-height: 1; cursor: pointer;
  -webkit-tap-highlight-color: transparent; transition: background-color 140ms ease, color 140ms ease; }
.fs-outil svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.fs-outil svg text { fill: currentColor; stroke: none; font: 600 6px/1 var(--font-body); }
.fs-outil svg .fs-plein { fill: currentColor; stroke: none; }
.fs-outil .fs-chevron { width: 10px; height: 10px; stroke-width: 1.8; opacity: 0.6; }
.fs-outil[aria-pressed="true"], .fs-outil[aria-expanded="true"] { background: ${teinte}; }
.fs-outil[aria-disabled="true"] { color: ${voile(encre, 0.28)}; }
.fs-outil:focus-visible, .fs-ligne:focus-visible, .fs-autre:focus-visible, .fs-appliquer:focus-visible { outline: 2px solid ${or}; outline-offset: -2px; }
.fs-mot { font-size: 15px; }
.fs-nom { max-width: 7.5em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fs-lettre-i { font-style: italic; font-family: Georgia, ui-serif, serif; }
.fs-lettre-s { text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 3px; }
.fs-lettre-b { text-decoration: line-through; text-decoration-thickness: 1.5px; font-size: 16px; }
.fs-lettre-a { display: inline-flex; flex-direction: column; align-items: center; gap: 2px; font-size: 17px; }
.fs-trait { display: block; width: 18px; height: 3px; border-radius: 1px; }
.fs-sep { flex: none; width: 1px; height: 24px; background: ${ligneFine}; margin: 0 4px; }
.fs-flottant { position: absolute; z-index: 2; width: max-content; max-width: calc(100vw - 16px); overflow-y: auto; overscroll-behavior: contain; padding: 4px 0;
  background: ${carte}; border: 1px solid ${ligneFine}; border-radius: 12px; box-shadow: 0 10px 28px ${voile(encre, 0.18)}; }
.fs-flottant[hidden] { display: none; }
.fs-ligne { display: grid; grid-template-columns: 16px auto auto; align-items: center; gap: 8px; width: 100%; min-height: 40px; padding: 0 14px 0 10px;
  border: 0; background: transparent; color: ${encre}; font: inherit; font-size: 16px; white-space: nowrap; text-align: left; cursor: pointer;
  font-variant-numeric: tabular-nums; -webkit-tap-highlight-color: transparent; transition: background-color 140ms ease; }
.fs-ligne[aria-pressed="true"] { background: ${teinte}; }
.fs-ligne svg { width: 16px; height: 16px; fill: none; stroke: ${or}; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; opacity: 0; }
.fs-ligne[aria-pressed="true"] svg { opacity: 1; }
.fs-comme { font-family: var(--font-body); font-size: 13px; color: ${discret}; }
.fs-palette { width: 264px; padding: 12px; }
.fs-vos { display: flex; flex-wrap: wrap; gap: 10px; }
.fs-case { flex: none; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 8px; cursor: pointer; box-shadow: inset 0 0 0 1px ${voile(encre, 0.1)};
  -webkit-tap-highlight-color: transparent; }
.fs-case[aria-pressed="true"] { outline: 2px solid ${or}; outline-offset: 2px; }
.fs-case:focus-visible { outline: 2px solid ${encre}; outline-offset: 2px; }
.fs-autre { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; margin-top: 12px; padding: 0 4px; border: 0; background: transparent;
  color: ${encre}; font: inherit; font-size: 15px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.fs-arc { width: 26px; height: 26px; border-radius: 999px; box-shadow: inset 0 0 0 1px ${voile(encre, 0.1)}; }
.fs-spectre { display: grid; gap: 14px; margin-top: 8px; }
.fs-sv { position: relative; height: 128px; border-radius: 8px; touch-action: none; cursor: crosshair; }
.fs-teinte { position: relative; height: 26px; border-radius: 999px; touch-action: none; cursor: pointer; }
.fs-curseur { position: absolute; top: 50%; width: 24px; height: 24px; border-radius: 999px; border: 2px solid white; transform: translate(-50%, -50%);
  box-shadow: 0 1px 4px ${voile(encre, 0.35)}; pointer-events: none; }
.fs-apercu-ligne { display: flex; align-items: center; gap: 12px; }
.fs-apercu { width: 36px; height: 36px; border-radius: 8px; box-shadow: inset 0 0 0 1px ${voile(encre, 0.1)}; }
.fs-hexa { flex: 1; font-variant-numeric: tabular-nums; letter-spacing: 0.04em; color: ${encre}; font-size: 15px; }
.fs-appliquer { min-height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid ${or}; background: ${teinte};
  color: ${encre}; font: inherit; font-size: 15px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
`;
}
