import { colors, font, libelleCaps, voile } from "@/lib/design-tokens";
import { EPAISSEURS, LOSANGE, REGARD, type Dessin } from "@/lib/arrosage/plan-dessine";

type Segment = Dessin["liaisons"][number];

/**
 * LE PLAN, À L'ÉCRAN — sa demande du 21 août 2026.
 *
 * *« Il manque la photo, le schéma avec les réseaux, et l'implantation des
 * arroseurs. Les différents réseaux de couleurs. »* La maquette validée est
 * `appli/arrosage-plan.html` (18 octobre 2026) ; ce composant en est le portage,
 * à ceci près qu'il ne dessine plus SON jardin mais celui que le croquis donne.
 *
 * **Deux façons de le montrer.** Entier, tous les réseaux en couleur : c'est le
 * plan tel qu'il était avant le 18 octobre, que les captures et les contrôles
 * rendent toujours. Ou UN réseau à la fois (`reseau`), les autres en pâle, le
 * pointillé seulement sous celui qui l'emprunte : c'est ce qu'il a validé —
 * *« réseau 1, 2, 3, avec un schéma »*.
 *
 * **Le SVG travaille EN MÈTRES**, et c'est ce qui rend le dessin vérifiable :
 * un contrôle peut lire `points="0,4 0,0 6,0"` et retrouver les cotes, ce qui
 * serait impossible sur des pixels. Le `viewBox` fait toute la mise à
 * l'échelle ; aucune longueur n'est convertie à la main nulle part.
 *
 * **Rien n'est écrit ici qui ne se déduise du dessin** (`plan-dessine.ts`) : ni
 * un compte de pièces, ni un métré. Un récapitulatif figé sous un tableau qui
 * dit autre chose est le défaut qu'il a relevé le 21 août — « 9 tés + 4
 * coudes » sous un tableau qui en annonçait 8 et 5.
 *
 * **AUCUNE COULEUR ÉCRITE EN CLAIR — corrigé le 11 septembre 2026.** Ce dessin
 * portait six couleurs en dur (`#1A1A18`, `#E9ECE0`, `#7C8271`…) : sur Nuit et
 * Sylve, la nourrice se dessinait en noir sur une carte noire, et les cotes
 * disparaissaient. Tout suit désormais la charte — `colors.*`, et `voile()`
 * pour ce qui se pose en transparence (`CLAUDE.md` §3). Les couleurs des
 * RÉSEAUX viennent du calcul, et elles sont saturées à dessein : elles se
 * lisent sur les huit fonds.
 */

/** La tranchée : un voile d'encre, jamais une terre écrite en clair. Elle ne peut se confondre avec aucune couleur de réseau. */
const TRANCHEE = voile(colors.ink, 0.22);

export default function PlanDessine({
  dessin,
  reseau,
  liaisons,
  zonesGoutte,
  piquage = "nourrice",
}: {
  dessin: Dessin;
  /** Ne mettre en couleur que ce réseau, les autres en pâle. Sans lui : le plan entier, avec son titre et sa légende. */
  reseau?: number;
  /** Les pointillés à dessiner quand un seul réseau est montré : ceux qu'il emprunte. */
  liaisons?: Segment[];
  /** Les zones de goutte-à-goutte de ce réseau, bordées de sa couleur : le tube n'a pas de tête. */
  zonesGoutte?: { x: number; y: number; L: number; l: number }[];
  /** Au robinet, une petite croix blanche et le mot ; à la nourrice, son rectangle (sa règle du 18 octobre 2026). */
  piquage?: "nourrice" | "robinet";
}) {
  const unSeul = reseau !== undefined;
  const clip = unSeul ? `pelouse-plan-${reseau}` : "pelouse-plan";
  const pointilles = liaisons ?? dessin.liaisons;
  const premier = { point: dessin.nourrice, etiquette: dessin.etiquetteNourrice };
  const second = dessin.second ? { point: dessin.second.nourrice, etiquette: dessin.second.etiquette } : null;
  const regardsMontres = !second ? [premier] : !unSeul ? [premier, second] : reseau >= dessin.second!.depuis ? [second] : [premier];
  const svg = (
    <svg
      viewBox={dessin.viewBox}
      className="block w-full"
      role="img"
      aria-label={unSeul ? `Réseau ${reseau + 1} sur le plan` : "Plan du jardin : la nourrice, la tranchée et les réseaux"}
    >
      {/* **LES PORTÉES SE DÉCOUPENT SUR LA PELOUSE.** Sans ce masque, les
          cercles débordent de tous les côtés et noient le dessin sous des
          aplats pâles — vu à la capture du 23 août. Ils débordent d'ailleurs
          pour de bon : un arroseur de coin projette au-delà de la limite,
          et c'est justement ce qu'on ne veut pas montrer comme arrosé. */}
      <defs>
        <clipPath id={clip}>
          {dessin.contours.map((c, i) => (
            <polygon key={i} points={enPoints(c)} />
          ))}
        </clipPath>
      </defs>

      {/* La pelouse, puis ce qui n'en est pas — une terrasse au milieu se
          découpe dedans, sinon le tuyau paraîtrait passer dessous. */}
      {dessin.contours.map((c, i) => (
        <polygon key={`f${i}`} points={enPoints(c)} fill={voile(colors.plein, 0.16)} stroke="none" />
      ))}
      {dessin.trous.map((c, i) => (
        <polygon key={`t${i}`} points={enPoints(c)} fill={colors.card} stroke="none" />
      ))}

      {/* **LA TRANCHÉE D'ABORD, SOUS TOUT LE RESTE.** C'est une saignée dans
          la terre, large ; les tuyaux qui y passent sont des traits fins.
          La dessiner par-dessus masquerait les lignes qu'elle porte. */}
      {dessin.tranchee.map((s, i) => (
        <line key={`s${i}`} x1={s.de.x} y1={s.de.y} x2={s.a.x} y2={s.a.y} stroke={TRANCHEE} strokeWidth={EPAISSEURS.tranchee} strokeLinecap="round" data-atlas="tranchee" />
      ))}

      {dessin.contours.map((c, i) => (
        <polygon key={`b${i}`} points={enPoints(c)} fill="none" stroke={voile(colors.ink, 0.45)} strokeWidth={EPAISSEURS.contour} />
      ))}
      {dessin.trous.map((c, i) => (
        <polygon key={`bt${i}`} points={enPoints(c)} fill="none" stroke={voile(colors.ink, 0.45)} strokeWidth={EPAISSEURS.contour} />
      ))}

      {/* Les cotes, mesurées sur le trait — jamais recopiées de la saisie. */}
      {dessin.cotes.map((c, i) => (
        <text key={`c${i}`} x={c.x} y={c.y} textAnchor={c.ancre} fontSize={0.95} fontFamily={font.display} fill={colors.muted} data-atlas="cote">
          {c.texte}
        </text>
      ))}

      {/* Le cheminement hors pelouse : en pointillé, parce qu'il n'est PAS
          mesuré. Un trait plein ferait croire à un métré. */}
      {pointilles.map((s, i) => (
        <line key={`l${i}`} x1={s.de.x} y1={s.de.y} x2={s.a.x} y2={s.a.y} stroke={colors.ink} strokeWidth={EPAISSEURS.liaison} strokeDasharray="0.5 0.4" data-atlas="liaison" />
      ))}

      {/* Les autres réseaux, en pâle : on voit par où ils passent, sans les confondre. */}
      {unSeul &&
        dessin.reseaux
          .filter((o) => o.numero !== reseau)
          .map((o) => (
            <g key={`pale${o.numero}`} data-atlas="reseau-pale">
              {o.traits.map((t, i) => (
                <line key={i} x1={arrondi(t.de.x)} y1={arrondi(t.de.y)} x2={arrondi(t.a.x)} y2={arrondi(t.a.y)} stroke={colors.ink} strokeOpacity={0.18} strokeWidth={0.2} />
              ))}
              {o.tetes.map((t, i) => (
                <circle key={`t${i}`} cx={t.x} cy={t.y} r={0.3} fill={colors.ink} fillOpacity={0.18} />
              ))}
            </g>
          ))}

      {/* Le goutte-à-goutte : la zone se borde de sa couleur, le tube n'a pas de tête. */}
      {unSeul && zonesGoutte?.map((zoneGoutte, k) => (
        <rect
          key={`goutte${k}`}
          x={zoneGoutte.x}
          y={zoneGoutte.y}
          width={zoneGoutte.L}
          height={zoneGoutte.l}
          fill={dessin.reseaux.find((r) => r.numero === reseau)?.couleur ?? colors.ink}
          fillOpacity={0.18}
          stroke={dessin.reseaux.find((r) => r.numero === reseau)?.couleur ?? colors.ink}
          strokeWidth={0.26}
          strokeDasharray="0.6 0.4"
        />
      ))}

      {/* Les portées, en aplat très pâle : c'est ce qui montre qu'il ne
          reste pas de coin sec, sans avoir à le faire croire sur parole. */}
      {dessin.reseaux
        .filter((r) => !unSeul || r.numero === reseau)
        .map((r) =>
          r.tetes.map((t, i) => (
            <circle key={`p${r.numero}-${i}`} cx={t.x} cy={t.y} r={t.portee} fill={r.couleur} fillOpacity={0.13} clipPath={`url(#${clip})`} />
          ))
        )}

      {dessin.reseaux
        .filter((r) => !unSeul || r.numero === reseau)
        .map((r) => (
          <g key={`r${r.numero}`} data-atlas="reseau" data-reseau={r.numero}>
            {r.traits.map((t, i) => (
              <line key={i} x1={arrondi(t.de.x)} y1={arrondi(t.de.y)} x2={arrondi(t.a.x)} y2={arrondi(t.a.y)} stroke={r.couleur} strokeWidth={EPAISSEURS.ligne} strokeLinecap="round" />
            ))}
            {/* **L'antenne Ø16, du pied sur la ligne à la tête** — sa règle du
                11 septembre : le Ø25 passe, l'antenne va chercher l'arroseur.
                Plus fine que la ligne, pour qu'on voie laquelle se creuse. */}
            {r.antennes.map((a, i) => (
              <line key={`a${i}`} x1={arrondi(a.de.x)} y1={arrondi(a.de.y)} x2={arrondi(a.a.x)} y2={arrondi(a.a.y)} stroke={r.couleur} strokeWidth={EPAISSEURS.antenne} strokeLinecap="round" data-atlas="antenne" />
            ))}
            {/* Le losange n'arrose rien : la ligne s'y sépare en deux. À côté
                d'un arroseur, c'est le té égal qui s'ajoute à son té taraudé. */}
            {r.jonctions.map((p, i) => (
              <rect key={`j${i}`} x={p.x - LOSANGE.demi} y={p.y - LOSANGE.demi} width={2 * LOSANGE.demi} height={2 * LOSANGE.demi} transform={`rotate(45 ${p.x} ${p.y})`} fill={colors.card} stroke={r.couleur} strokeWidth={LOSANGE.trait} data-piece="jonction" />
            ))}
            {/* **Deux têtes au même point se dessinent côte à côte** — sa règle
                du 11 septembre : le point vrai est `x, y`, le symbole s'écarte
                de `decalage` pour qu'on voie les deux.
                **UN COUDE TARAUDÉ EST UN ROND CREUX, sous une turbine comme sous
                une tuyère** — sa règle du 18 octobre 2026 : le carré reste à la
                tuyère dont la ligne continue. */}
            {r.tetes.map((t, i) =>
              t.forme === "rond" || !t.plein ? (
                <circle
                  key={`h${i}`}
                  cx={t.x + t.decalage.x}
                  cy={t.y + t.decalage.y}
                  r={t.plein ? 0.5 : 0.42}
                  fill={t.plein ? r.couleur : colors.card}
                  stroke={r.couleur}
                  strokeWidth={t.plein ? 0.2 : 0.34}
                  data-famille={t.forme === "rond" ? "turbine" : "tuyere"}
                  data-piece={t.plein ? "te" : "coude"}
                />
              ) : (
                <rect
                  key={`h${i}`}
                  x={t.x + t.decalage.x - 0.44}
                  y={t.y + t.decalage.y - 0.44}
                  width={0.88}
                  height={0.88}
                  rx={0.12}
                  fill={r.couleur}
                  stroke={r.couleur}
                  strokeWidth={0.2}
                  data-famille="tuyere"
                  data-piece="te"
                />
              )
            )}
          </g>
        ))}

      {/* La nourrice, à l'endroit qu'IL a posé — jamais déplacée d'office. Au
          robinet : une petite croix blanche et le mot (sa règle du 18 octobre 2026).
          Le blanc de la croix est la carte : sur Nuit et Sylve, où l'encre est
          claire, c'est elle qui reste lisible dessus. */}
      {/* **Deux regards, au-delà de six voies, le second posé par lui** (sa
          réponse du 30 novembre 2026) : un réseau montre le regard d'où il
          part ; le plan entier montre les deux. */}
      {regardsMontres.map((g, k) => (
        <g key={k} data-atlas={k === 0 && g === premier ? "nourrice" : "second-regard"}>
          {piquage === "robinet" ? (
            <>
              <path d={croix(g.point.x, g.point.y)} stroke={colors.ink} strokeWidth={0.34} strokeLinecap="round" fill="none" />
              <path d={croix(g.point.x, g.point.y)} stroke={colors.card} strokeWidth={0.16} strokeLinecap="round" fill="none" />
            </>
          ) : (
            <rect x={g.point.x - REGARD.demiLargeur} y={g.point.y - REGARD.demiHauteur} width={2 * REGARD.demiLargeur} height={2 * REGARD.demiHauteur} rx={0.3} fill={colors.card} stroke={colors.ink} strokeWidth={REGARD.trait} />
          )}
          <text x={g.etiquette.x} y={g.etiquette.y} textAnchor={g.etiquette.ancre} fontSize={0.95} fontFamily={font.display} fill={colors.ink}>
            {piquage === "robinet" ? "robinet" : "nourrice"}
          </text>
        </g>
      ))}
    </svg>
  );

  if (unSeul) {
    return (
      <div className="mt-2 rounded-[12px] p-[10px]" style={{ backgroundColor: colors.card }} data-atlas="plan-reseau" data-reseau={reseau}>
        {svg}
      </div>
    );
  }

  return (
    <div data-atlas="plan-dessine">
      <p className={`mx-[22px] mt-7 ${libelleCaps}`} style={{ color: colors.muted }}>
        Le plan, {dessin.metresTranchee.toString().replace(".", ",")} ml de tranchée
      </p>
      <div className="mx-[22px] mt-2 rounded-[12px] p-3" style={{ backgroundColor: colors.card }}>
        {svg}
      </div>
      <div className="mx-[22px] mt-3">
        <LegendeDesSymboles />
      </div>
    </div>
  );
}

/**
 * La légende : elle MONTRE, elle ne décrit pas. Sa correction du 21 août :
 * « pour ton schéma, tu as marqué plein — à côté, tu peux mettre un rond
 * plein ». Un mot qui nomme une forme sans la dessiner oblige à revenir au
 * plan pour comprendre.
 */
export function LegendeDesSymboles({ robinet = false }: { robinet?: boolean }) {
  return (
    <div className="rounded-[12px] px-4 py-3" style={{ backgroundColor: colors.card }} data-atlas="symboles">
      <Legende symbole={<circle r={0.72} fill={colors.ink} />} texte={<><b>rond</b> : une turbine</>} />
      <Legende symbole={<rect x={-0.66} y={-0.66} width={1.32} height={1.32} rx={0.18} fill={colors.ink} />} texte={<><b>carré</b> : une tuyère</>} />
      <Legende symbole={<circle r={0.72} fill={colors.ink} />} texte={<><b>plein</b> : la ligne continue, té taraudé 25×3/4″×25</>} />
      <Legende symbole={<circle r={0.6} fill={colors.card} stroke={colors.ink} strokeWidth={0.3} />} texte={<><b>creux</b> : la ligne s’arrête là, coude taraudé 25×3/4″</>} />
      <Legende
        symbole={<rect x={-0.56} y={-0.56} width={1.12} height={1.12} transform="rotate(45)" fill={colors.card} stroke={colors.ink} strokeWidth={0.3} />}
        texte={<><b>losange</b> : la ligne se sépare, té égal 25×25×25</>}
      />
      <Legende symbole={<line x1={-0.85} y1={0} x2={0.85} y2={0} stroke={colors.ink} strokeWidth={0.18} />} texte={<><b>trait fin</b> : l’antenne Ø16 rigide, 2 m au plus</>} />
      <Legende symbole={<line x1={-0.85} y1={0} x2={0.85} y2={0} stroke={TRANCHEE} strokeWidth={0.9} />} texte={<>la tranchée</>} />
      {robinet && (
        <Legende
          symbole={<><path d="M-0.7 0H0.7M0 -0.7V0.7" stroke={colors.ink} strokeWidth={0.5} strokeLinecap="round" /><path d="M-0.7 0H0.7M0 -0.7V0.7" stroke={colors.card} strokeWidth={0.22} strokeLinecap="round" /></>}
          texte={<><b>croix</b> : le robinet, là où l’on se repique</>}
        />
      )}
    </div>
  );
}

function croix(x: number, y: number) {
  const a = 0.38;
  return `M${x - a} ${y}H${x + a}M${x} ${y - a}V${y + a}`;
}

function enPoints(p: { x: number; y: number }[]) {
  return p.map((q) => `${arrondi(q.x)},${arrondi(q.y)}`).join(" ");
}

/** Trois décimales suffisent au millimètre — au-delà, le SVG devient illisible. */
function arrondi(v: number) {
  return Math.round(v * 1000) / 1000;
}

function Legende({ symbole, texte }: { symbole: React.ReactNode; texte: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2.5 py-[5px] text-[13.5px]">
      <svg viewBox="-1 -1 2 2" className="h-[15px] w-[15px] flex-none" aria-hidden="true">
        {symbole}
      </svg>
      <span className="min-w-0 flex-1">{texte}</span>
    </p>
  );
}
