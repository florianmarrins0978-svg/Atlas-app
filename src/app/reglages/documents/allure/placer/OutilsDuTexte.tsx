"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { PolicesMiseEnForme } from "@/components/atlas/TexteMisEnForme";
import { colors, voile } from "@/lib/design-tokens";
import { FAMILLES_MISE_EN_FORME, SES_COULEURS, SURLIGNEUR, TAILLES_MISE_EN_FORME, TOUR_DES_TEINTES } from "@/lib/mise-en-forme";
import { TEXTE_LONGUEUR_MAX, type Alignement, type StyleDuTexte } from "@/lib/places-du-papier";
import { fichierDuTexte, pileDuFichier, useFichiersPrets, type FichiersDuDocument } from "../../texte-encadre";

/**
 * LES OUTILS DU TEXTE ENCADRÉ — sa planche du 8 décembre 2026 (lot 3).
 *
 * Ceux de « Mise en forme » (le devis complet), sur deux rangées pour tenir
 * sans défiler sur la largeur d'un téléphone : police, taille, couleur et
 * surligneur ; puis gras, italique, souligné et l'alignement. **Le champ porte
 * le style** : sur la page, le texte fait sept pixels, et elle est hors de
 * l'écran quand il touche un outil (sa remarque du 8 décembre : *« le gras,
 * l'italique, le souligné ne fonctionnent pas »*).
 *
 * Le bandeau du devis complet ne se reprend pas : il écrit dans une zone
 * éditable, mot à mot. Ici, le texte entier porte un seul style.
 */

type Menu = "police" | "taille" | "couleur";

const ALIGNES: { cle: Alignement; nom: string; trace: string }[] = [
  { cle: "gauche", nom: "Aligner à gauche", trace: "M4 6h16M4 10h10M4 14h16M4 18h10" },
  { cle: "centre", nom: "Centrer", trace: "M4 6h16M7 10h10M4 14h16M7 18h10" },
  { cle: "droite", nom: "Aligner à droite", trace: "M4 6h16M10 10h10M4 14h16M10 18h10" },
];

/** « 10,5 » : la taille comme il la lit. */
const enMots = (pt: number) => String(Math.round(pt * 2) / 2).replace(".", ",");

const Chevron = () => (
  <svg className="tx-chevron" viewBox="0 0 10 10" aria-hidden>
    <path d="m2.5 3.8 2.5 2.5 2.5-2.5" />
  </svg>
);

function Ligne({ presse, apres, nom, surClic, children }: { presse: boolean; apres?: string; nom?: string; surClic: () => void; children: ReactNode }) {
  return (
    <button type="button" className="tx-ligne" aria-pressed={presse} aria-label={nom} onClick={surClic}>
      <svg className="tx-coche" viewBox="0 0 24 24" aria-hidden>
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
      {children}
      <span className="tx-comme">{apres}</span>
    </button>
  );
}

export default function OutilsDuTexte({
  style,
  document: typographie,
  ecrire,
  colorer,
}: {
  style: StyleDuTexte;
  document: FichiersDuDocument;
  /** Ce qui change sa boîte : elle se remesure, ancrée au bord qu'il suit. */
  ecrire: (change: Partial<StyleDuTexte>) => void;
  /** La couleur ne change pas la boîte. */
  colorer: (couleur: string) => void;
}) {
  const [menu, setMenu] = useState<Menu | null>(null);
  const outils = useRef<HTMLDivElement | null>(null);
  const [placeDuMenu, setPlaceDuMenu] = useState<{ top: number; left: number } | null>(null);

  const fichier = fichierDuTexte(style, typographie);
  const fichierDuJour = fichierDuTexte({ famille: "", gras: false }, typographie);
  // « Celle d'aujourd'hui » s'écrit dans sa police, comme les autres lignes.
  useFichiersPrets([fichierDuJour]);
  const pile = pileDuFichier(fichier);
  const nomDeLaPolice = style.famille ? (FAMILLES_MISE_EN_FORME.find((f) => f.cle === style.famille)?.nom ?? "") : "Celle d'aujourd'hui";
  const dansLaPalette = SES_COULEURS.some((c) => c.hexa === style.couleur);

  // La liste se déroule sous son bouton, sans sortir des outils ; ce qui est
  // pris se montre au milieu.
  useEffect(() => {
    if (!menu) return;
    const cadre = outils.current;
    const liste = cadre?.querySelector<HTMLElement>(`[data-tx-liste="${menu}"]`);
    const bouton = cadre?.querySelector<HTMLElement>(`[data-tx-menu="${menu}"]`);
    if (!liste || !bouton || !cadre) return;
    setPlaceDuMenu({
      top: bouton.offsetTop + bouton.offsetHeight + 4,
      left: Math.max(0, Math.min(bouton.offsetLeft, cadre.clientWidth - liste.offsetWidth)),
    });
    const pris = liste.querySelector<HTMLElement>('.tx-ligne[aria-pressed="true"]');
    if (pris) liste.scrollTop = pris.offsetTop - liste.clientHeight / 2 + pris.offsetHeight / 2;
  }, [menu]);

  // Un appui ailleurs, ou Échap, referme ce qui est déroulé.
  useEffect(() => {
    if (!menu) return;
    const ailleurs = (ev: PointerEvent) => {
      const cible = ev.target as Element | null;
      if (!cible?.closest(".tx-flottant, [data-tx-menu]")) setMenu(null);
    };
    const echap = (ev: KeyboardEvent) => ev.key === "Escape" && setMenu(null);
    document.addEventListener("pointerdown", ailleurs);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("pointerdown", ailleurs);
      document.removeEventListener("keydown", echap);
    };
  }, [menu]);

  const ouvrir = (m: Menu) => setMenu((avant) => (avant === m ? null : m));
  const flottant = (m: Menu) => ({
    "data-tx-liste": m,
    hidden: menu !== m,
    style: placeDuMenu && menu === m ? placeDuMenu : undefined,
  });
  const deroulant = (m: Menu) => ({
    "data-tx-menu": m,
    "aria-expanded": menu === m,
    onClick: () => ouvrir(m),
  });

  return (
    <>
      <PolicesMiseEnForme />
      <style href="cause-outils-du-texte" precedence="medium">
        {FEUILLE}
      </style>
      <textarea
        className={`tx-champ${style.surligne ? " surligne" : ""}`}
        data-atlas="placer-texte-valeur"
        rows={2}
        maxLength={TEXTE_LONGUEUR_MAX}
        aria-label="Le texte"
        placeholder="Votre texte"
        value={style.valeur}
        onChange={(e) => ecrire({ valeur: e.target.value })}
        style={{
          fontFamily: pile,
          fontWeight: 400,
          fontStyle: style.italique ? "italic" : "normal",
          textDecoration: style.souligne ? "underline" : "none",
          textAlign: ({ gauche: "left", centre: "center", droite: "right" } as const)[style.aligne],
          color: style.couleur,
        }}
      />
      <div ref={outils} className="tx-outils">
        <div className="tx-rangee" role="toolbar" aria-label="Police, taille et couleur">
          <button type="button" className="tx-outil tx-outil-grand" aria-label="Police" data-atlas="placer-texte-police" {...deroulant("police")}>
            <span className="tx-nom-police" style={{ fontFamily: pile }}>
              {nomDeLaPolice}
            </span>
            <Chevron />
          </button>
          <button type="button" className="tx-outil" aria-label="Taille" data-atlas="placer-texte-taille" {...deroulant("taille")}>
            <span className="tx-nombre">{enMots(style.taille)}</span>
            <Chevron />
          </button>
          <button type="button" className="tx-outil" aria-label="Couleur du texte" data-atlas="placer-texte-couleur" {...deroulant("couleur")}>
            <span className="tx-lettre-a">
              A<span className="tx-trait" style={{ background: style.couleur }} />
            </span>
            <Chevron />
          </button>
          <button
            type="button"
            className="tx-outil"
            aria-pressed={style.surligne}
            aria-label="Surligner"
            data-atlas="placer-texte-surligne"
            onClick={() => ecrire({ surligne: !style.surligne })}
          >
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="m14.5 4.5 5 5-8 8H7v-4.5z" />
              <path d="m7 13-2.5 2.5V18h2.5" />
              <path d="M3.5 21.5h17" stroke={SURLIGNEUR.hexa} strokeOpacity={0.55} strokeWidth={3} />
            </svg>
          </button>
        </div>
        <div className="tx-rangee" role="toolbar" aria-label="Gras, italique, souligné et alignement">
          <button type="button" className="tx-outil" aria-pressed={style.gras} aria-label="Gras" data-atlas="placer-texte-gras" onClick={() => ecrire({ gras: !style.gras })}>
            <b>G</b>
          </button>
          <button
            type="button"
            className="tx-outil"
            aria-pressed={style.italique}
            aria-label="Italique"
            data-atlas="placer-texte-italique"
            onClick={() => ecrire({ italique: !style.italique })}
          >
            <span className="tx-lettre-i">I</span>
          </button>
          <button
            type="button"
            className="tx-outil"
            aria-pressed={style.souligne}
            aria-label="Souligné"
            data-atlas="placer-texte-souligne"
            onClick={() => ecrire({ souligne: !style.souligne })}
          >
            <span className="tx-lettre-s">S</span>
          </button>
          <span className="tx-sep" aria-hidden />
          {ALIGNES.map((a) => (
            <button
              key={a.cle}
              type="button"
              className="tx-outil"
              aria-pressed={style.aligne === a.cle}
              aria-label={a.nom}
              data-atlas={`placer-texte-${a.cle}`}
              onClick={() => ecrire({ aligne: a.cle })}
            >
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d={a.trace} />
              </svg>
            </button>
          ))}
        </div>

        <div className="tx-flottant tx-polices" role="group" aria-label="Police" {...flottant("police")}>
          <Ligne
            presse={!style.famille}
            surClic={() => {
              ecrire({ famille: "" });
              setMenu(null);
            }}
          >
            <span style={{ fontFamily: pileDuFichier(fichierDuJour) }}>Celle d&apos;aujourd&apos;hui</span>
          </Ligne>
          {FAMILLES_MISE_EN_FORME.map((f) => (
            <Ligne
              key={f.cle}
              presse={style.famille === f.cle}
              apres={f.comme ? `comme ${f.comme}` : ""}
              surClic={() => {
                ecrire({ famille: f.cle });
                setMenu(null);
              }}
            >
              <span style={{ fontFamily: `"${f.nom}"` }}>{f.nom}</span>
            </Ligne>
          ))}
        </div>

        <div className="tx-flottant tx-tailles" role="group" aria-label="Taille" {...flottant("taille")}>
          {TAILLES_MISE_EN_FORME.map((pt) => (
            <Ligne
              key={pt}
              presse={Math.abs(style.taille - pt) < 0.05}
              nom={`${enMots(pt)} points`}
              surClic={() => {
                ecrire({ taille: pt });
                setMenu(null);
              }}
            >
              <span>{enMots(pt)}</span>
            </Ligne>
          ))}
        </div>

        <div className="tx-flottant tx-palette" role="group" aria-label="Couleur du texte" {...flottant("couleur")}>
          <div className="tx-vos">
            {SES_COULEURS.map((c) => (
              <button
                key={c.hexa}
                type="button"
                className="tx-case"
                aria-pressed={style.couleur === c.hexa}
                aria-label={c.nom}
                style={{ background: c.hexa }}
                onClick={() => {
                  colorer(c.hexa);
                  setMenu(null);
                }}
              />
            ))}
          </div>
          <span className={`tx-autre${dansLaPalette ? "" : " prise"}`}>
            <span className="tx-arc" aria-hidden style={{ background: `conic-gradient(${TOUR_DES_TEINTES.join(", ")})` }} />
            Autre couleur
            <input type="color" aria-label="Autre couleur" value={style.couleur} onChange={(e) => colorer(e.target.value)} />
          </span>
        </div>
      </div>
    </>
  );
}

/**
 * Le dessin des outils, celui de la planche, sur les couleurs de la charte :
 * sur Nuit et Sylve, le fond s'assombrit et l'encre s'éclaircit avec elle.
 */
const FEUILLE = `
.tx-champ { display: block; width: 100%; resize: none; border: 0; border-radius: 8px; padding: 10px 12px; font-size: 16px; line-height: 1.4;
  background: ${colors.cream}; box-shadow: inset 0 0 0 1px ${colors.line}; caret-color: ${colors.or}; outline: none;
  -webkit-user-select: text; user-select: text; }
.tx-champ:focus { box-shadow: inset 0 0 0 1.5px ${colors.or}; }
.tx-champ::placeholder { color: ${colors.muted}; }
.tx-champ.surligne { background-image: linear-gradient(transparent 14%, ${voile(SURLIGNEUR.hexa, SURLIGNEUR.opacite)} 14%, ${voile(SURLIGNEUR.hexa, SURLIGNEUR.opacite)} 92%, transparent 92%);
  background-size: 100% 22.4px; background-repeat: repeat-y; background-origin: content-box; background-clip: content-box; background-attachment: local; }
.tx-outils { position: relative; display: grid; gap: 2px; }
.tx-rangee { display: flex; align-items: center; gap: 2px; }
.tx-outil { flex: none; position: relative; min-width: 44px; height: 44px; padding: 0 10px; display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  border: 0; border-radius: 8px; background: transparent; color: ${colors.ink}; font-size: 18px; line-height: 1; cursor: pointer;
  -webkit-tap-highlight-color: transparent; transition: background-color 140ms ease; }
.tx-outil svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.tx-outil .tx-chevron { flex: none; width: 10px; height: 10px; stroke-width: 1.8; opacity: 0.6; }
.tx-outil[aria-pressed="true"], .tx-outil[aria-expanded="true"] { background: ${colors.rustTint}; }
.tx-outil:focus-visible { outline: 2px solid ${colors.or}; outline-offset: -2px; }
.tx-outil-grand { flex: 1 1 auto; min-width: 0; justify-content: space-between; }
.tx-nom-police { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16px; }
.tx-nombre { font-size: 16px; font-variant-numeric: tabular-nums; }
.tx-lettre-i { font-style: italic; font-family: Georgia, ui-serif, serif; }
.tx-lettre-s { text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 3px; }
.tx-lettre-a { display: inline-flex; flex-direction: column; align-items: center; gap: 2px; font-size: 17px; }
.tx-trait { display: block; width: 18px; height: 3px; border-radius: 1px; box-shadow: 0 0 0 0.5px ${voile(colors.ink, 0.15)}; }
.tx-sep { flex: none; width: 1px; height: 24px; background: ${colors.line}; margin: 0 6px; }
.tx-flottant { position: absolute; z-index: 5; width: max-content; max-width: 100%; overflow-y: auto; overscroll-behavior: contain; padding: 4px 0;
  background: ${colors.card}; border: 1px solid ${colors.line}; border-radius: 12px; box-shadow: 0 10px 28px ${voile(colors.ink, 0.18)}; }
.tx-flottant[hidden] { display: none; }
.tx-polices { max-height: 244px; }
.tx-tailles { max-height: 204px; }
.tx-ligne { display: grid; grid-template-columns: 16px auto auto; align-items: center; gap: 8px; width: 100%; min-height: 40px; padding: 0 14px 0 10px;
  border: 0; background: transparent; color: ${colors.ink}; font-size: 16px; text-align: left; white-space: nowrap; cursor: pointer;
  font-variant-numeric: tabular-nums; -webkit-tap-highlight-color: transparent; transition: background-color 140ms ease; }
.tx-ligne[aria-pressed="true"] { background: ${colors.rustTint}; }
.tx-ligne:focus-visible { outline: 2px solid ${colors.or}; outline-offset: -2px; }
.tx-coche { width: 16px; height: 16px; fill: none; stroke: ${colors.or}; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; opacity: 0; }
.tx-ligne[aria-pressed="true"] .tx-coche { opacity: 1; }
.tx-comme { font-size: 13px; color: ${colors.muted}; }
.tx-palette { width: 232px; padding: 12px; }
.tx-vos { display: flex; flex-wrap: wrap; gap: 10px; }
.tx-case { flex: none; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 8px; cursor: pointer; box-shadow: inset 0 0 0 1px ${voile(colors.ink, 0.1)};
  -webkit-tap-highlight-color: transparent; }
.tx-case[aria-pressed="true"] { outline: 2px solid ${colors.or}; outline-offset: 2px; }
.tx-case:focus-visible { outline: 2px solid ${colors.ink}; outline-offset: 2px; }
.tx-autre { position: relative; display: flex; align-items: center; gap: 12px; min-height: 44px; margin-top: 12px; padding: 0 4px; border-radius: 8px;
  font-size: 15px; color: ${colors.ink}; }
.tx-autre.prise { box-shadow: inset 0 0 0 2px ${colors.or}; }
.tx-arc { flex: none; width: 26px; height: 26px; border-radius: 999px; box-shadow: inset 0 0 0 1px ${voile(colors.ink, 0.1)}; }
.tx-autre input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; opacity: 0; cursor: pointer; }
.tx-autre:focus-within { outline: 2px solid ${colors.or}; outline-offset: 2px; }
`;
