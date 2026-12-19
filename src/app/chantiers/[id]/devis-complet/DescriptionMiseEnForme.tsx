"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import PieceALEncre from "@/components/atlas/PieceALEncre";
import { PolicesMiseEnForme } from "@/components/atlas/TexteMisEnForme";
import { colors } from "@/lib/design-tokens";
import { apresEffacement } from "@/lib/detail-de-la-ligne";
import {
  formeDuLibelle,
  formeSimple,
  lireLaZone,
  lireMiseEnForme,
  styleDuBout,
  texteDeLaForme,
  type MiseEnForme,
} from "@/lib/mise-en-forme";
import { BandeauMiseEnForme } from "./BandeauMiseEnForme";
import { choixEnChiffres, poserChoix, type Choix } from "./choix-dans-la-zone";

/**
 * LA DESCRIPTION D'UNE LIGNE DU DEVIS, MISE EN FORME COMME DANS WORD — la
 * variante A de `appli/devis-mise-en-forme.html`, son choix du 8 décembre
 * 2026. Elle prend la place de `ZoneQuiGrandit`, à la même place, avec le
 * même nom (« Description 1 ») : il reconnaît son écran à ce qu'il lit.
 *
 * **Ce qui part en base n'est jamais ce que la case contient.** La case est
 * relue en forme (`lireLaZone`) : le libellé est son texte, la forme ses
 * morceaux et leurs drapeaux, relus contre la liste fermée
 * (`lireMiseEnForme`). Et elle se peint depuis la forme, en éléments, jamais
 * en balises recopiées.
 *
 * **Le texte gagne** : une ligne que la dictée ou l'IA a réécrite se montre en
 * texte simple, entière, plutôt qu'habillée d'une forme qui ne lui correspond
 * plus (`formeDuLibelle`).
 */

type Photo = { forme: MiseEnForme; choix: Choix | null };
type Histoire = { avant: Photo[]; apres: Photo[]; frappe: number; geste: boolean };

/** Ce que la case porte, en une valeur qu'on compare : le libellé et sa forme canonique. */
const empreinte = (libelle: string, forme: MiseEnForme | null) => `${libelle}\u0000${JSON.stringify(forme)}`;

/** La forme peinte dans la case, en éléments. */
function peindre(zone: HTMLElement, forme: MiseEnForme | null) {
  zone.replaceChildren();
  if (!forme) return;
  let liste = null as HTMLElement | null;
  for (const b of forme.blocs) {
    let ligne: HTMLElement;
    if (b.liste) {
      const balise = b.liste === "puces" ? "UL" : "OL";
      if (liste?.tagName !== balise) {
        liste = document.createElement(balise);
        zone.append(liste);
      }
      ligne = document.createElement("li");
      liste.append(ligne);
    } else {
      liste = null;
      ligne = document.createElement("div");
      zone.append(ligne);
    }
    if (b.bouts.length === 0) ligne.append(document.createElement("br"));
    for (const x of b.bouts) {
      const style = styleDuBout(x);
      if (Object.keys(style).length === 0) {
        ligne.append(x.texte);
        continue;
      }
      const morceau = document.createElement("span");
      Object.assign(morceau.style, style);
      morceau.textContent = x.texte;
      ligne.append(morceau);
    }
  }
}

/** Les puces et les numéros dans la case : la feuille de l'appli les ôte de toute liste. */
const FEUILLE_DE_LA_CASE = `
[data-fs-zone] ul { list-style: disc outside; margin: 0; padding-left: 1.4em; }
[data-fs-zone] ol { list-style: decimal outside; margin: 0; padding-left: 1.4em; }
[data-fs-zone] li { padding-left: 0.15em; }
[data-fs-zone] b, [data-fs-zone] strong { font-weight: 700; }
[data-fs-zone] u { text-underline-offset: 3px; }
`;

export function DescriptionMiseEnForme({
  libelle,
  miseEnForme,
  aria,
  placeholder,
  fige,
  onChange,
  onFini,
  className,
  style,
}: {
  libelle: string;
  miseEnForme?: unknown;
  aria: string;
  placeholder: string;
  fige: boolean;
  onChange: (libelle: string, forme: MiseEnForme | null) => void;
  /** Reçoit ce que la CASE porte, relu à l'instant où on la quitte (voir `persisterLigne`). */
  onFini: (libelle: string, forme: MiseEnForme | null) => void;
  className: string;
  style: CSSProperties;
}) {
  // La case en état plutôt qu'en référence : le bandeau la reçoit au rendu.
  const [zone, setZone] = useState<HTMLDivElement | null>(null);
  const peinte = useRef<string | null>(null);
  const texteAvant = useRef(libelle);
  const histoire = useRef<Histoire>({ avant: [], apres: [], frappe: 0, geste: true });
  const enGeste = useRef(false);
  /** Le dernier doigt posé l'a été sur le bandeau : la case qui perd la main la reprendra. */
  const dansLeBandeau = useRef(false);
  const [actif, setActif] = useState(false);
  const [pile, setPile] = useState({ annuler: false, retablir: false });

  // La case se repeint quand la ligne a changé AILLEURS (la dictée, l'IA, une
  // reprise), jamais sous les doigts de celui qui écrit : ce qu'il tape revient
  // par `onChange`, et c'est déjà ce que la case montre.
  useLayoutEffect(() => {
    if (!zone || document.activeElement === zone) return;
    const forme = formeDuLibelle(libelle, miseEnForme);
    const cle = empreinte(libelle, forme);
    if (cle === peinte.current) return;
    peindre(zone, libelle === "" ? null : (forme ?? formeSimple(libelle)));
    peinte.current = cle;
    texteAvant.current = libelle;
  }, [zone, libelle, miseEnForme, actif]);

  const lire = (z: HTMLElement) => {
    const brute = lireLaZone(z);
    return { libelle: texteDeLaForme(brute), forme: lireMiseEnForme(brute) };
  };

  const signaler = () => {
    if (!zone) return;
    const lu = lire(zone);
    peinte.current = empreinte(lu.libelle, lu.forme);
    texteAvant.current = lu.libelle;
    onChange(lu.libelle, lu.forme);
  };

  const majPile = () => setPile({ annuler: histoire.current.avant.length > 0, retablir: histoire.current.apres.length > 0 });
  const photo = (z: HTMLElement): Photo => ({ forme: lireLaZone(z), choix: choixEnChiffres(z) });
  const retenir = () => {
    if (!zone) return;
    const h = histoire.current;
    h.avant.push(photo(zone));
    if (h.avant.length > 200) h.avant.shift();
    h.apres.length = 0;
    h.geste = true;
    majPile();
  };
  const oublier = () => {
    histoire.current.avant.pop();
    majPile();
  };
  // Tenue ici plutôt que par le navigateur : la taille et l'encre touchent la
  // case autrement que par ses commandes, et sa pile les perdrait.
  const revenir = (sens: "annuler" | "retablir") => {
    const h = histoire.current;
    const de = sens === "annuler" ? h.avant : h.apres;
    const vers = sens === "annuler" ? h.apres : h.avant;
    const p = de.pop();
    if (!zone || !p) return;
    vers.push(photo(zone));
    peindre(zone, p.forme);
    zone.focus({ preventScroll: true });
    poserChoix(zone, p.choix);
    h.geste = true;
    majPile();
    signaler();
  };

  // Une photo par élan de frappe, pas une par lettre ; et le « annuler » du
  // clavier (secouer l'iPhone, Ctrl+Z) passe par la même pile que le bandeau.
  const avantLaFrappe = useEffectEvent((ev: InputEvent) => {
    if (ev.inputType === "historyUndo" || ev.inputType === "historyRedo") {
      ev.preventDefault();
      revenir(ev.inputType === "historyUndo" ? "annuler" : "retablir");
      return;
    }
    if (enGeste.current) return;
    const h = histoire.current;
    const maintenant = Date.now();
    if (h.geste || maintenant - h.frappe > 900) retenir();
    h.frappe = maintenant;
    h.geste = false;
  });
  useEffect(() => {
    const ecouter = (ev: InputEvent) => avantLaFrappe(ev);
    zone?.addEventListener("beforeinput", ecouter);
    return () => zone?.removeEventListener("beforeinput", ecouter);
  }, [zone]);

  const quitter = () => {
    dansLeBandeau.current = false;
    setActif(false);
    if (!zone) return;
    const lu = lire(zone);
    onFini(lu.libelle, lu.forme);
  };
  const quitterDepuisLeDocument = useEffectEvent(quitter);

  const pendantLeGeste = (geste: () => void) => {
    enGeste.current = true;
    try {
      geste();
    } finally {
      enGeste.current = false;
    }
  };

  // Toucher ailleurs ferme le bandeau, même quand la case avait déjà perdu la
  // main à cause d'un toucher sur le bandeau (l'iPhone la lui retire).
  useEffect(() => {
    if (!actif) return;
    const auToucher = (ev: PointerEvent) => {
      const cible = ev.target as Node;
      dansLeBandeau.current = !!document.querySelector("[data-fs-bandeau]")?.contains(cible);
      if (!dansLeBandeau.current && !zone?.contains(cible) && document.activeElement !== zone) quitterDepuisLeDocument();
    };
    document.addEventListener("pointerdown", auToucher, true);
    return () => document.removeEventListener("pointerdown", auToucher, true);
  }, [actif, zone]);

  const vide = libelle === "";

  return (
    <div className="relative">
      <PolicesMiseEnForme />
      <style href="cause-case-mise-en-forme" precedence="medium">
        {FEUILLE_DE_LA_CASE}
      </style>
      {vide && (
        // Un exemple, pas un `::placeholder` (la case est mise en forme) : il
        // prend le gris des exemples, que le devis et la facture laissent
        // pâle (`colors.exemple`). Son repère sert à la suite qui le mesure.
        <span
          aria-hidden="true"
          data-atlas="exemple-de-la-description"
          className="pointer-events-none absolute left-0 top-0"
          style={{ ...style, color: colors.exemple }}
        >
          {placeholder}
        </span>
      )}
      <div
        ref={setZone}
        data-fs-zone=""
        contentEditable={!fige}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={aria}
        aria-readonly={fige || undefined}
        className={className}
        style={{
          ...style,
          minHeight: "1.45em",
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          cursor: fige ? undefined : "text",
          caretColor: colors.or,
        }}
        onFocus={() => {
          // Une ligne nouvelle est un bloc, comme celles que la case peint.
          document.execCommand("defaultParagraphSeparator", false, "div");
          setActif(true);
        }}
        onKeyDown={() => {
          dansLeBandeau.current = false;
        }}
        onBlur={(e) => {
          const bandeau = document.querySelector("[data-fs-bandeau]");
          if (e.relatedTarget) {
            if (!bandeau?.contains(e.relatedTarget)) quitter();
            return;
          }
          // Un toucher sur le bandeau retire la main à la case sur l'iPhone ;
          // le geste la lui rend aussitôt (`reprendreLaMain`).
          if (!dansLeBandeau.current) quitter();
        }}
        onInput={() => {
          // Effacer devant le détail le remonte sur la ligne du nom, avec un
          // espace (sa planche du 4 novembre 2026, `apresEffacement`) : le
          // navigateur a joint les deux lignes, l'espace se pose à la jointure.
          if (zone && !enGeste.current && apresEffacement(texteAvant.current, lire(zone).libelle)) {
            pendantLeGeste(() => document.execCommand("insertText", false, " "));
          }
          signaler();
        }}
        onPaste={(e) => {
          // Collé d'ailleurs, un texte arrive nu : ses polices et ses couleurs
          // ne sont pas celles de la liste, et le PDF ne saurait pas les écrire.
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
      />
      {actif &&
        !fige &&
        zone &&
        // Le portail sort le bandeau de l'écran, donc du gabarit de la pièce :
        // il emporte la règle avec lui (`PieceALEncre`).
        createPortal(
          <PieceALEncre>
            <BandeauMiseEnForme
              zone={zone}
              peutAnnuler={pile.annuler}
              peutRetablir={pile.retablir}
              retenir={retenir}
              oublier={oublier}
              revenir={revenir}
              apresGeste={signaler}
              pendantLeGeste={pendantLeGeste}
            />
          </PieceALEncre>,
          document.body
        )}
    </div>
  );
}
