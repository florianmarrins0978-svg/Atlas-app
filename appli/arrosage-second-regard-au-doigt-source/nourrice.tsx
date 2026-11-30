/**
 * Planche du second regard : le VRAI `NourriceEclatee`, et sous son amenée le
 * seul geste proposé. « Ailleurs » ouvre « Placer le second regard » ; on le
 * glisse au doigt sur le plan en mètres, comme une zone (`ZonesDuPlan.tsx`,
 * `PoserAuDoigt`), l'aimant à 50 cm. Posé, la distance entre les deux regards
 * se CALCULE sur le plan (sa règle du 11 septembre 2026 pour l'amenée : « elle
 * doit être calculée, ni lue ni supposée »), et ses réseaux partent de lui.
 *
 * Le second regard n'est jamais placé par l'outil (`.claude/rules/arrosage.md`,
 * « la nourrice se place par lui ») : tant qu'il n'a pas glissé, rien ne change.
 */
import { useEffect, useRef, useState, type PointerEvent as Pointeur } from "react";
import { createPortal } from "react-dom";
import NourriceEclatee from "@/app/paysage/arrosage/NourriceEclatee";
import { composerLesNourrices } from "@/lib/arrosage/nourrice-eclatee";
import { colors } from "@/lib/design-tokens";
import type { Point } from "@/lib/arrosage/trace";
import { distanceDesRegards, poser, useMagasin } from "./magasin";

type Props = Parameters<typeof NourriceEclatee>[0];

const AIMANT = 0.5;
const aimante = (v: number) => Math.round(v / AIMANT) * AIMANT;

function PoserLeSecondRegard({ premier, ici, onPose }: { premier: Point; ici: Point | null; onPose: (p: Point) => void }) {
  const { parametres } = useMagasin();
  const svg = useRef<SVGSVGElement>(null);
  const [glisse, setGlisse] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  if (!parametres) return null;
  const zones = parametres.zones.filter((z) => Number.isFinite(z.x) && Number.isFinite(z.y));
  const larg = (z: (typeof zones)[number]) => z.L ?? z.ml ?? 0;
  const haut = (z: (typeof zones)[number]) => (z.type === "haie" ? 0.3 : z.l ?? 0);
  const x0 = Math.min(premier.x, ...zones.map((z) => z.x!)) - 3, y0 = Math.min(premier.y, ...zones.map((z) => z.y!)) - 3;
  const x1 = Math.max(premier.x, ...zones.map((z) => z.x! + larg(z))) + 3, y1 = Math.max(premier.y, ...zones.map((z) => z.y! + haut(z))) + 3;
  const metres = (e: Pointeur) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  // Avant tout geste, le second regard attend à côté du premier : rien n'est posé tant qu'il n'a pas glissé.
  const depart = ici ?? { x: premier.x, y: premier.y + 2 };
  // Le cadre se lit à la largeur du téléphone : sur un jardin de 70 m, un mot d'un mètre n'a que cinq pixels.
  const k = Math.max(1, (x1 - x0) / 30);
  const vu = glisse ? { x: aimante(glisse.x), y: aimante(glisse.y) } : depart;
  const regard = (p: Point, nom: string, actif: boolean) => (
    <g>
      <rect x={p.x - 0.8 * k} y={p.y - 0.55 * k} width={1.6 * k} height={1.1 * k} rx={0.2 * k} fill={actif ? colors.or : colors.card} fillOpacity={actif ? 0.55 : 1} stroke={colors.ink} strokeWidth={(actif && glisse ? 0.16 : 0.08) * k} />
      <text x={p.x + 1.1 * k} y={p.y + 0.3 * k} fontSize={0.8 * k} fill={colors.ink}>{nom}</text>
    </g>
  );
  return (
    <>
      <p className="mt-3 text-[13.5px]" style={{ color: colors.muted }}>Glissez le second regard à sa place.</p>
      <svg
        ref={svg}
        viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`}
        className="mt-1 block w-full rounded-[12px]"
        style={{ backgroundColor: colors.cream, boxShadow: `inset 0 0 0 1px ${colors.line}`, touchAction: "none", userSelect: "none", maxHeight: 280 }}
        data-atlas="poser-le-second-regard"
        onPointerMove={(e) => {
          const m = glisse && metres(e);
          if (glisse && m) setGlisse({ ...glisse, x: m.x - glisse.dx, y: m.y - glisse.dy });
        }}
        onPointerUp={() => {
          if (glisse) onPose({ x: aimante(glisse.x), y: aimante(glisse.y) });
          setGlisse(null);
        }}
      >
        {zones.map((z) => (
          <g key={z.id}>
            <rect x={z.x} y={z.y} width={larg(z)} height={haut(z)} fill={colors.card} stroke={colors.muted} strokeWidth={0.08 * k} />
            <text x={z.x! + 0.4 * k} y={z.y! + 1.1 * k} fontSize={0.8 * k} fill={colors.inkSoft}>{z.nom}</text>
          </g>
        ))}
        <path d={`M${premier.x} ${premier.y} H${vu.x} V${vu.y}`} fill="none" stroke={colors.ink} strokeWidth={0.12 * k} strokeDasharray={ici || glisse ? undefined : `${0.4 * k} ${0.35 * k}`} />
        {regard(premier, "Regard 1", false)}
        {regard(vu, "Regard 2", true)}
        {/* Un regard ne s'attrape pas au doigt à sa taille : la prise déborde d'un mètre, à l'échelle du cadre. */}
        <rect
          x={vu.x - 1.8 * k} y={vu.y - 1.6 * k} width={3.6 * k} height={3.2 * k} fill="transparent" style={{ cursor: "grab" }}
          data-atlas="prise-second-regard"
          onPointerDown={(e) => {
            const m = metres(e);
            if (!m) return;
            e.preventDefault();
            svg.current?.setPointerCapture(e.pointerId);
            setGlisse({ x: vu.x, y: vu.y, dx: m.x - vu.x, dy: m.y - vu.y });
          }}
        />
      </svg>
    </>
  );
}

export default function NourriceEclateePlanche(props: Props) {
  const { parametres, place } = useMagasin();
  const [ouvert, setOuvert] = useState(false);
  const [carte, setCarte] = useState<Element | null>(null);
  const parts = composerLesNourrices(props.voies.length, props.nbGoutte);
  const deux = parts && parts.length > 1;
  const ailleurs = props.regards?.ou === "ailleurs";
  const voiesDuPremier = deux ? parts![0].voies : null;
  useEffect(() => {
    poser({ voiesDuPremier });
  }, [voiesDuPremier]);
  // Le cadre de l'amenée est peint par le vrai composant : le geste se pose dedans, sous la distance.
  useEffect(() => {
    const ici = document.querySelector('[data-atlas="amenee-deux-nourrices"]');
    if (ici !== carte) setCarte(ici);
  });
  // « Côte à côte » : le second regard n'a plus de place à lui.
  useEffect(() => {
    if (!ailleurs && place) poser({ place: null });
  }, [ailleurs, place]);
  // Posé, les réseaux sont tracés depuis lui : la réserve qui disait le contraire se tait.
  useEffect(() => {
    const r = document.querySelector<HTMLElement>('[data-atlas="reserve-second-regard"]');
    if (r) r.style.display = place && ailleurs ? "none" : "";
  });
  const premier = parametres?.nourrice ?? null;
  return (
    <>
      {/* La clé refait le champ quand la distance vient du plan : aujourd'hui il ne lit la distance qu'en s'ouvrant. */}
      <NourriceEclatee key={String(props.regards?.distance ?? "")} {...props} />
      {carte && deux && ailleurs && premier &&
        createPortal(
          ouvert ? (
            <div data-atlas="placer-le-second-regard">
              <PoserLeSecondRegard
                premier={premier}
                ici={place}
                onPose={(p) => {
                  poser({ place: p });
                  props.onRegards?.({ ou: "ailleurs", distance: distanceDesRegards(premier, p) });
                }}
              />
              <button type="button" onClick={() => setOuvert(false)} className="mt-2 min-h-[44px] bg-transparent px-1 text-[14px] underline" style={{ color: colors.inkSoft }} data-atlas="fermer-le-second-regard">
                Fermer
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setOuvert(true)}
              className="mt-3 flex min-h-[52px] w-full items-center justify-center rounded-full bg-transparent text-[15.5px]"
              style={{ border: `1.5px dashed ${colors.line}`, color: colors.ink }}
              data-atlas="ouvrir-le-second-regard"
            >
              {place ? "Déplacer le second regard" : "Placer le second regard"}
            </button>
          ),
          carte
        )}
    </>
  );
}
