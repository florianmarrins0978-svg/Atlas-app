"use client";

import { useRef, useState } from "react";
import { colors, font, surPlein, voile } from "@/lib/design-tokens";
import {
  FORME_DES_MARQUES,
  HAUTEUR_DU_CROQUIS,
  LARGEUR_DU_CROQUIS,
  OBLIGATOIRES_DU_CROQUIS,
  OUTILS_DU_CROQUIS,
  cheminDuRuisseau,
  genreDe,
  manquesDuCroquis,
  motDeLaZone,
  numeroDeLArbre,
  numeroDeLaZone,
  outilsDeLaLegende,
  pointDansLaFeuille,
  rectangleDeLaLimite,
  type Croquis,
  type FondDuCroquis,
  type Marque,
  type TypeDeMarque,
} from "@/lib/croquis-securite";

/**
 * LE CROQUIS DE LA FICHE — l'aperçu dans l'étape, et l'éditeur en plein écran.
 *
 * Codé d'après la planche `appli/fiche-de-securite-mieux.html`, éprouvée par
 * lui le 14 octobre 2026, remarque après remarque :
 *
 * - *« il faut qu'il soit à portée de doigt tout le temps »* : l'éditeur prend
 *   l'écran, le dessin en haut, les treize outils en grille dessous ;
 * - *« si on reste appuyé, il faut pouvoir le déplacer, et lorsqu'on lâche il
 *   se pose »* : un repère suit le doigt, et appuyer sur un repère posé le
 *   reprend au lieu d'en poser un second par-dessus ;
 * - *« il fait des traits saccadés »* : le trait en cours vit dans son propre
 *   élément, qu'on allonge sans jamais redessiner l'écran, et il reçoit tous les
 *   points du doigt (`getCoalescedEvents`). Redessiner à chaque mouvement
 *   remplaçait le dessin sous le doigt : il ne restait que des tirets ;
 * - *« il ne doit pas pouvoir valider le croquis sans ces éléments »* :
 *   « Terminé » refuse tant que `manquesDuCroquis` n'est pas vide ; la flèche
 *   retour sort sans valider, pour ne pas enfermer.
 *
 * La position du doigt se lit avec la géométrie réelle du dessin
 * (`getScreenCTM`), pas avec la boîte qui le contient : un dessin réduit pour
 * tenir en hauteur laisse des marges, et la boîte mentait alors sur l'endroit.
 */

const NS = "http://www.w3.org/2000/svg";

export function DessinDuCroquis({ croquis, fondUrl, svgRef, className }: { croquis: Croquis; fondUrl: string | null; svgRef?: React.Ref<SVGSVGElement>; className?: string }) {
  return (
    <svg ref={svgRef} viewBox={`0 0 ${LARGEUR_DU_CROQUIS} ${HAUTEUR_DU_CROQUIS}`} className={className} role="img" aria-label="Croquis du chantier" style={{ display: "block", width: "100%", height: "100%", touchAction: "none" }}>
      <Fond croquis={croquis} fondUrl={fondUrl} />
      {croquis.marques.map((m, rang) => (
        <g key={rang} data-m={rang}>
          <DessinDUneMarque m={m} rang={rang} marques={croquis.marques} />
        </g>
      ))}
    </svg>
  );
}

function Fond({ croquis, fondUrl }: { croquis: Croquis; fondUrl: string | null }) {
  // La photo se montre ENTIÈRE (`meet`), jamais rognée : le PDF la pose entière dans le même cadre, et
  // un repère posé sur un arbre doit retomber sur cet arbre, à l'écran comme sur la feuille imprimée.
  if (fondUrl) {
    return (
      <>
        <rect width={LARGEUR_DU_CROQUIS} height={HAUTEUR_DU_CROQUIS} fill={colors.rustTint} />
        <image href={fondUrl} x={0} y={0} width={LARGEUR_DU_CROQUIS} height={HAUTEUR_DU_CROQUIS} preserveAspectRatio="xMidYMid meet" />
      </>
    );
  }
  if (croquis.fond === "blanc") {
    return (
      <>
        <rect width={LARGEUR_DU_CROQUIS} height={HAUTEUR_DU_CROQUIS} fill={colors.card} />
        {Array.from({ length: 13 }, (_, i) => Array.from({ length: 10 }, (_, j) => <circle key={`${i}-${j}`} cx={15 + i * 31} cy={15 + j * 31} r={1.3} fill={colors.line} />))}
      </>
    );
  }
  return <rect width={LARGEUR_DU_CROQUIS} height={HAUTEUR_DU_CROQUIS} fill={colors.rustTint} />;
}

const F = FORME_DES_MARQUES;
const tirets = (t?: readonly number[]) => t?.join(" ");
type StyleDeTrait = { stroke: string; strokeWidth: number; strokeDasharray?: string; strokeOpacity?: number };
const STYLE_DU_TRAIT: Record<"acces" | "voie" | "ligne" | "limite" | "ruisseau", StyleDeTrait> = {
  acces: { stroke: colors.rust, strokeWidth: F.acces.epaisseur, strokeDasharray: tirets(F.acces.tirets) },
  voie: { stroke: colors.or, strokeWidth: F.voie.epaisseur, strokeOpacity: F.voie.opacite },
  ligne: { stroke: colors.alert, strokeWidth: F.ligne.epaisseur, strokeDasharray: tirets(F.ligne.tirets) },
  limite: { stroke: colors.ink, strokeWidth: F.limite.epaisseur, strokeDasharray: tirets(F.limite.tirets) },
  ruisseau: { stroke: colors.rustDeep, strokeWidth: F.ruisseau.epaisseur },
};

function DessinDUneMarque({ m, rang, marques }: { m: Marque; rang: number; marques: readonly Marque[] }) {
  switch (m.t) {
    case "crayon":
      return <polyline points={m.pts.join(" ")} fill="none" stroke={colors.ink} strokeWidth={F.crayon.epaisseur} strokeLinecap="round" strokeLinejoin="round" />;
    case "ruisseau":
      return <path d={cheminDuRuisseau(m)} fill="none" strokeLinecap="round" {...STYLE_DU_TRAIT.ruisseau} />;
    case "limite": {
      const r = rectangleDeLaLimite(m);
      return <rect x={r.x} y={r.y} width={r.largeur} height={r.hauteur} fill="none" {...STYLE_DU_TRAIT.limite} />;
    }
    case "acces":
    case "voie":
    case "ligne":
      return <line x1={m.x} y1={m.y} x2={m.x2} y2={m.y2} strokeLinecap="round" {...STYLE_DU_TRAIT[m.t]} />;
    case "abattre":
    case "tailler": {
      const plein = m.t === "abattre";
      return (
        <>
          <circle cx={m.x} cy={m.y} r={F.arbre.rayon} fill={plein ? colors.alert : colors.card} stroke={plein ? colors.card : colors.or} strokeWidth={plein ? F.arbre.bordPlein : F.arbre.bordCreux} />
          <text x={m.x} y={m.y + F.arbre.sousLeCentre} textAnchor="middle" fontSize={F.arbre.chiffre} fontWeight={700} fill={plein ? surPlein : colors.ink}>{numeroDeLArbre(marques, rang)}</text>
        </>
      );
    }
    case "maison": {
      const l = F.maison.largeur / 2, h = F.maison.hauteur / 2;
      return (
        <>
          <rect x={m.x - l} y={m.y - h} width={F.maison.largeur} height={F.maison.hauteur} fill={voile(colors.or, F.maison.fond)} stroke={colors.ink} strokeWidth={F.maison.bord} />
          <path d={`M${m.x - l} ${m.y - h} L${m.x + l} ${m.y + h} M${m.x + l} ${m.y - h} L${m.x - l} ${m.y + h}`} stroke={colors.ink} strokeWidth={F.maison.diagonales} opacity={F.maison.opaciteDesDiagonales} />
        </>
      );
    }
    case "danger":
      return (
        <>
          <circle cx={m.x} cy={m.y} r={F.danger.rayon} fill={voile(colors.alert, F.danger.fond)} stroke={colors.alert} strokeWidth={F.danger.bord} strokeDasharray={tirets(F.danger.tirets)} />
          <text data-zone={numeroDeLaZone(marques, rang)} x={m.x} y={m.y + F.danger.sousLeCentre} textAnchor="middle" fontSize={F.danger.taille} fontWeight={700} fill={colors.alert}>{motDeLaZone(marques, rang)}</text>
        </>
      );
    case "stockage":
      return <rect x={m.x - F.stockage.largeur / 2} y={m.y - F.stockage.hauteur / 2} width={F.stockage.largeur} height={F.stockage.hauteur} rx={4} fill={voile(colors.or, F.stockage.fond)} stroke={colors.or} strokeWidth={F.stockage.bord} strokeDasharray={tirets(F.stockage.tirets)} />;
    case "reseau":
      return (
        <>
          {F.reseau.barres.map(([dx, haut]) => (
            <rect key={dx} x={m.x - F.reseau.demiCote + dx} y={m.y + F.reseau.demiCote - haut} width={F.reseau.largeur} height={haut} fill={colors.rust} />
          ))}
        </>
      );
    case "secours": {
      const c = F.secours.cote / 2, x = F.secours.croix;
      return (
        <>
          <rect x={m.x - c} y={m.y - c} width={F.secours.cote} height={F.secours.cote} rx={6} fill={colors.plein} />
          <path d={`M${m.x - x} ${m.y}h${2 * x}M${m.x} ${m.y - x}v${2 * x}`} stroke={surPlein} strokeWidth={F.secours.epaisseurDeLaCroix} strokeLinecap="round" />
        </>
      );
    }
  }
}

/** Le petit symbole d'un outil : sur son bouton, et dans la légende. */
export function SymboleDOutil({ t }: { t: TypeDeMarque }) {
  const corps = (() => {
    switch (t) {
      case "crayon":
        return <path d="M4 18c3-1 5-6 8-7s4 2 6-2" stroke={colors.ink} strokeWidth={2.2} fill="none" strokeLinecap="round" />;
      case "abattre":
        return <circle cx={11} cy={11} r={8.5} fill={colors.alert} />;
      case "tailler":
        return <circle cx={11} cy={11} r={8.5} fill={colors.card} stroke={colors.or} strokeWidth={2.4} />;
      case "maison":
        return (
          <>
            <rect x={4} y={8} width={14} height={11} fill={voile(colors.or, 0.35)} stroke={colors.ink} strokeWidth={1.4} />
            <path d="M3 9 11 3l8 6" fill="none" stroke={colors.ink} strokeWidth={1.6} strokeLinejoin="round" />
          </>
        );
      case "danger":
        return <circle cx={11} cy={11} r={8.5} fill={voile(colors.alert, 0.12)} stroke={colors.alert} strokeWidth={2} strokeDasharray="3 2.5" />;
      case "stockage":
        return <rect x={3} y={6} width={16} height={11} rx={2} fill={voile(colors.or, 0.13)} stroke={colors.or} strokeWidth={1.6} strokeDasharray="3 2" />;
      case "reseau":
        return (
          <>
            <rect x={4} y={13} width={3} height={5} fill={colors.rust} />
            <rect x={9.5} y={9} width={3} height={9} fill={colors.rust} />
            <rect x={15} y={5} width={3} height={13} fill={colors.rust} />
          </>
        );
      case "secours":
        return (
          <>
            <rect x={3} y={3} width={16} height={16} rx={3} fill={colors.plein} />
            <path d="M7.5 11h7M11 7.5v7" stroke={surPlein} strokeWidth={2.2} strokeLinecap="round" />
          </>
        );
      default: {
        const style = STYLE_DU_TRAIT[t];
        return <path d="M3 18 19 4" fill="none" strokeLinecap="round" stroke={style.stroke} strokeDasharray={style.strokeDasharray} strokeWidth={2.6} />;
      }
    }
  })();
  return <svg width={20} height={20} viewBox="0 0 22 22" aria-hidden="true">{corps}</svg>;
}

/** Les trois éléments que la loi exige, cochés à mesure qu'ils sont posés. */
export function ObligatoiresDuCroquis({ croquis }: { croquis: Croquis }) {
  return (
    <>
      <p className="m-0 mb-1.5 text-[12.5px]" style={{ color: colors.muted }}>Obligatoire sur le croquis :</p>
      <div className="flex flex-wrap gap-1.5">
        {OBLIGATOIRES_DU_CROQUIS.map((o) => {
          const pose = croquis.marques.some(o.test);
          return (
            <span key={o.mot} data-atlas="obligatoire-du-croquis" data-pose={pose} className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full py-1 pl-1.5 pr-2.5 text-[13px]" style={{ background: pose ? voile(colors.plein, 0.16) : voile(colors.or, 0.13), color: pose ? colors.rust : colors.orTexte }}>
              <span aria-hidden="true" className="grid h-[18px] w-[18px] place-items-center rounded-full" style={{ background: pose ? colors.plein : colors.card, color: pose ? surPlein : "transparent", boxShadow: pose ? "none" : `inset 0 0 0 1.5px ${colors.vertPale}` }}>
                <svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M3 8.4 6.3 11.7 13 5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
              {o.mot}
            </span>
          );
        })}
      </div>
    </>
  );
}

const FONDS: readonly (readonly [FondDuCroquis, string])[] = [
  ["photo", "Photo"],
  ["blanc", "Page blanche"],
  ["import", "Importé"],
];

export function EditeurDuCroquis({
  croquis,
  fondUrl,
  onChange,
  onFond,
  onFermer,
}: {
  croquis: Croquis;
  fondUrl: string | null;
  onChange: (c: Croquis) => void;
  onFond: (fond: FondDuCroquis) => void;
  onFermer: () => void;
}) {
  const [outil, setOutil] = useState<TypeDeMarque>("crayon");
  const [debut, setDebut] = useState<{ x: number; y: number } | null>(null);
  const [refus, setRefus] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  // Le geste en cours vit hors de React : un rendu par mouvement de doigt, c'est le trait haché.
  // `depart` : où était le repère quand le doigt l'a pris ; il arrive à `depart` + le chemin du doigt.
  const geste = useRef<{ trait: SVGPolylineElement; points: number[] } | { prise: number; origine: { x: number; y: number }; depart: { x: number; y: number }; groupe: SVGGElement | null } | null>(null);
  const manques = manquesDuCroquis(croquis);

  // Le doigt dans la marge autour du dessin se lit au bord de la feuille (`pointDansLaFeuille`).
  const point = (ev: { clientX: number; clientY: number }) => {
    const s = svg.current!;
    return pointDansLaFeuille(new DOMPoint(ev.clientX, ev.clientY).matrixTransform(s.getScreenCTM()!.inverse()));
  };
  const arrivee = (g: { origine: { x: number; y: number }; depart: { x: number; y: number } }, p: { x: number; y: number }) =>
    pointDansLaFeuille({ x: g.depart.x + p.x - g.origine.x, y: g.depart.y + p.y - g.origine.y });
  const ajouter = (m: Marque) => onChange({ ...croquis, marques: [...croquis.marques, m] });

  function appuyer(ev: React.PointerEvent<SVGSVGElement>) {
    setRefus(null);
    const p = point(ev);
    const genre = genreDe(outil);
    if (genre === "crayon") {
      ev.currentTarget.setPointerCapture(ev.pointerId);
      const trait = document.createElementNS(NS, "polyline");
      for (const [k, v] of Object.entries({ fill: "none", stroke: colors.ink, "stroke-width": "3.5", "stroke-linecap": "round", "stroke-linejoin": "round", points: `${p.x},${p.y}` })) trait.setAttribute(k, v);
      svg.current!.appendChild(trait);
      geste.current = { trait, points: [p.x, p.y] };
      return;
    }
    if (genre === "trait") {
      if (!debut) {
        setDebut(p);
        return;
      }
      ajouter({ t: outil, x: debut.x, y: debut.y, x2: p.x, y2: p.y } as Marque);
      setDebut(null);
      return;
    }
    // Un repère : on reprend celui qu'on touche, sinon on en pose un neuf ; il suit le doigt jusqu'au lâcher.
    const repris = croquis.marques.findLastIndex((m) => "x" in m && !("x2" in m) && Math.hypot(m.x - p.x, m.y - p.y) < (m.t === "maison" || m.t === "danger" ? 40 : 22));
    ev.currentTarget.setPointerCapture(ev.pointerId);
    if (repris >= 0) {
      const m = croquis.marques[repris] as { x: number; y: number };
      geste.current = { prise: repris, origine: p, depart: { x: m.x, y: m.y }, groupe: svg.current!.querySelector(`g[data-m="${repris}"]`) };
      return;
    }
    const neuve: Marque = outil === "danger" ? { t: "danger", x: p.x, y: p.y, mot: "" } : ({ t: outil, x: p.x, y: p.y } as Marque);
    ajouter(neuve);
    geste.current = { prise: croquis.marques.length, origine: p, depart: p, groupe: null };
  }

  function bouger(ev: React.PointerEvent<SVGSVGElement>) {
    const g = geste.current;
    if (!g) return;
    if ("trait" in g) {
      for (const e of ev.nativeEvent.getCoalescedEvents?.() ?? [ev.nativeEvent]) {
        const p = point(e);
        g.points.push(p.x, p.y);
      }
      g.trait.setAttribute("points", pairs(g.points));
      return;
    }
    const a = arrivee(g, point(ev));
    g.groupe ??= svg.current!.querySelector(`g[data-m="${g.prise}"]`);
    g.groupe?.setAttribute("transform", `translate(${a.x - g.depart.x} ${a.y - g.depart.y})`);
  }

  function lacher(ev: React.PointerEvent<SVGSVGElement>) {
    const g = geste.current;
    geste.current = null;
    if (!g) return;
    if ("trait" in g) {
      g.trait.remove();
      if (g.points.length >= 4) ajouter({ t: "crayon", pts: g.points });
      return;
    }
    // Le décalage posé à la main s'efface avant que React redessine le repère à sa nouvelle place.
    g.groupe?.removeAttribute("transform");
    const a = arrivee(g, point(ev));
    if (a.x === g.depart.x && a.y === g.depart.y) return;
    onChange({ ...croquis, marques: croquis.marques.map((m, i) => (i === g.prise && "x" in m && !("x2" in m) ? { ...m, x: a.x, y: a.y } : m)) });
  }

  const consigne = refus
    ?? (outil === "crayon" ? "Dessinez du doigt."
      : outil === "limite" ? (debut ? "Touchez le coin opposé." : "Touchez un coin de la parcelle.")
      : genreDe(outil) === "trait" ? (debut ? "Touchez où le trait arrive." : "Touchez où le trait part.")
      : "Touchez pour poser. Restez appuyé pour déplacer.");

  return (
    <div data-atlas="editeur-du-croquis" className="fixed inset-0 z-[60] flex flex-col" style={{ background: colors.cream, color: colors.ink, fontFamily: font.body }}>
      <div className="flex flex-none items-center gap-3 px-3 pb-1.5 pl-0.5 pt-[max(6px,env(safe-area-inset-top))]" style={{ minHeight: 56 }}>
        <button type="button" aria-label="Fermer sans valider" data-atlas="fermer-le-croquis" onClick={onFermer} className="grid h-11 w-10 flex-none place-items-center" style={{ color: colors.rust }}>
          <svg width="22" height="22" viewBox="0 0 20 20" fill="none"><path d="M12.5 4 6.5 10l6 6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" data-atlas="retirer-le-dernier" onClick={() => { setDebut(null); if (!debut) onChange({ ...croquis, marques: croquis.marques.slice(0, -1) }); }} className="min-h-[44px] whitespace-nowrap text-[13.5px] font-bold">Retirer le dernier</button>
        <button type="button" data-atlas="tout-effacer" onClick={() => { setDebut(null); onChange({ ...croquis, marques: [] }); }} className="min-h-[44px] whitespace-nowrap text-[13.5px] font-bold">Tout effacer</button>
        <button
          type="button"
          data-atlas="croquis-termine"
          aria-disabled={manques.length > 0}
          onClick={() => (manques.length ? setRefus(`Il manque encore : ${manques.join(", ")}.`) : onFermer())}
          className="ml-auto min-h-[40px] flex-none rounded-full px-[18px] text-[15px]"
          style={{ fontFamily: font.display, background: colors.plein, color: surPlein, opacity: manques.length ? 0.45 : 1 }}
        >
          Terminé
        </button>
      </div>
      <div className="grid flex-none grid-cols-3 gap-1.5 px-3">
        {FONDS.map(([v, mot]) => (
          <button key={v} type="button" aria-pressed={croquis.fond === v} onClick={() => onFond(v)} className="flex min-h-[44px] items-center justify-center rounded-full px-1.5 text-center text-[13.5px] leading-[1.15]" style={{ background: croquis.fond === v ? voile(colors.plein, 0.16) : colors.card, boxShadow: `inset 0 0 0 ${croquis.fond === v ? "1.5px" : "1px"} ${croquis.fond === v ? colors.rust : colors.line}`, color: croquis.fond === v ? colors.rust : colors.ink, fontWeight: croquis.fond === v ? 600 : 400 }}>
            {mot}
          </button>
        ))}
      </div>
      <div className="flex-none px-3 pt-2">
        <ObligatoiresDuCroquis croquis={croquis} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col px-3 pt-2">
        <div className="min-h-0 flex-1 overflow-hidden rounded-[12px]" style={{ background: colors.rustTint, boxShadow: `inset 0 0 0 1px ${colors.line}` }}>
          <svg
            ref={svg}
            data-atlas="dessin-du-croquis"
            viewBox={`0 0 ${LARGEUR_DU_CROQUIS} ${HAUTEUR_DU_CROQUIS}`}
            onPointerDown={appuyer}
            onPointerMove={bouger}
            onPointerUp={lacher}
            onPointerCancel={lacher}
            style={{ display: "block", width: "100%", height: "100%", touchAction: "none" }}
          >
            <Fond croquis={croquis} fondUrl={fondUrl} />
            {croquis.marques.map((m, rang) => (
              <g key={rang} data-m={rang}>
                <DessinDUneMarque m={m} rang={rang} marques={croquis.marques} />
              </g>
            ))}
            {debut && <circle cx={debut.x} cy={debut.y} r={7} fill={colors.ink} />}
          </svg>
        </div>
        <p data-atlas="consigne-du-croquis" className="m-0 py-1.5 text-center text-[12.5px]" style={{ color: refus ? colors.alert : colors.muted, fontWeight: refus ? 600 : 400 }}>{consigne}</p>
      </div>
      <div className="grid flex-none grid-cols-5 gap-1.5 border-t px-3 pb-[max(14px,env(safe-area-inset-bottom))] pt-2" style={{ borderColor: colors.lineSoft }}>
        {OUTILS_DU_CROQUIS.map((o) => (
          <button key={o.t} type="button" data-atlas={`outil-${o.t}`} aria-pressed={outil === o.t} aria-label={o.libelle} onClick={() => { setOutil(o.t); setDebut(null); setRefus(null); }} className="flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-full text-center text-[11.5px] leading-[1.1]" style={{ background: outil === o.t ? voile(colors.plein, 0.16) : colors.card, boxShadow: `inset 0 0 0 ${outil === o.t ? "1.5px" : "1px"} ${outil === o.t ? colors.plein : colors.line}` }}>
            <SymboleDOutil t={o.t} />
            <span>{o.court}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const pairs = (pts: number[]) => {
  let s = "";
  for (let i = 0; i < pts.length; i += 2) s += `${i ? " " : ""}${pts[i]},${pts[i + 1]}`;
  return s;
};

/** La légende : les outils effectivement posés, avec leur symbole. */
export function LegendeDuCroquis({ croquis }: { croquis: Croquis }) {
  const outils = outilsDeLaLegende(croquis);
  if (outils.length === 0) return null;
  return (
    <ul className="m-0 mt-2.5 list-none p-0">
      {outils.map((o) => (
        <li key={o.t} className="flex min-h-[30px] items-center gap-2.5 text-[13.5px]"><SymboleDOutil t={o.t} /> {o.libelle}</li>
      ))}
    </ul>
  );
}

