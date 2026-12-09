"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import Interrupteur from "@/components/atlas/Interrupteur";
import { colors, voile } from "@/lib/design-tokens";
import {
  aimanterAngle,
  aimanterTete,
  boite,
  bornerTete,
  coinVisible,
  curseurDeLOpacite,
  dansLImage,
  estDuJour,
  grandirTete,
  HAUTEUR_PAGE,
  LARGEUR_PAGE,
  MARGE_PAGE,
  opaciteDuCurseur,
  placeDuJour,
  regleDeLEnTete,
  tourner,
  type Bloc,
  type Guides,
  type PlaceDuLogo,
  type PlacesDuPapier,
} from "@/lib/places-du-papier";
import { placerLogoAction } from "../../actions";
import { Enregistre } from "../../pieces";

/**
 * « PLACER MON LOGO » — sa planche du 8 décembre 2026, codée le 9.
 *
 * *« Le logo, je veux pouvoir le mettre où je veux, le grossir, le tourner »* :
 * il le glisse sur la vraie première page de son devis, tire son coin pour
 * l'agrandir, le tourne à deux doigts, et le pâlit au curseur. Ce que le logo
 * touche dans l'en-tête passe dessous, **par la règle même du PDF**
 * (`regleDeLEnTete`) : l'écran déplace des morceaux de la page que la fabrique
 * a composée, il ne redessine rien.
 *
 * **La page vient du serveur** (`/api/reglages/papier-a-placer`) : son devis
 * d'exemple, sans logo ni fond peint, et les deux blocs de l'en-tête tels que
 * la fabrique les a mesurés. pdf.js la peint ici sur une toile transparente,
 * coupée en quatre morceaux posés sur le fond de son allure : deux morceaux
 * qui se chevauchent ne se cachent pas.
 *
 * **Il enregistre au fur et à mesure**, à la fin de chaque geste ; la place du
 * jour s'écrit `null`, comme l'allure par défaut.
 */

/** Le doigt qui bouge de moins que ça n'a pas glissé : il a choisi. */
const SEUIL_DU_GLISSER = 6;
/** La toile : trois pixels par point, nette sur un téléphone. */
const DEFINITION = 3;
/** Le numéro de page vit sous cette ligne : il ne bouge jamais. */
const HAUT_DU_PIED = HAUTEUR_PAGE - 50;

type Morceau = { url: string };
type Papier = {
  gauche: Morceau;
  droite: Morceau;
  corps: Morceau;
  pied: Morceau;
  enTete: { gauche: Bloc; droite: Bloc; trait: number };
  fond: string;
};

type Geste =
  | { sorte: "glisser"; x: number; y: number; r0: PlaceDuLogo; glisse: boolean }
  | { sorte: "coin"; x: number; y: number; r0: PlaceDuLogo }
  | { sorte: "pincer"; ecart: number; angle: number; r0: PlaceDuLogo };

/** Les morceaux de la page, coupés aux places de la trace. */
function couper(toile: HTMLCanvasElement, x0: number, t0: number, x1: number, t1: number): Morceau {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round((x1 - x0) * DEFINITION));
  c.height = Math.max(1, Math.round((t1 - t0) * DEFINITION));
  c.getContext("2d")?.drawImage(toile, x0 * DEFINITION, t0 * DEFINITION, c.width, c.height, 0, 0, c.width, c.height);
  return { url: c.toDataURL("image/png") };
}

async function chargerLePapier(): Promise<Papier | { refus: string }> {
  const reponse = await fetch("/api/reglages/papier-a-placer", { credentials: "same-origin", cache: "no-store" });
  if (!reponse.ok) return { refus: `La page ne s'ouvre pas (réponse ${reponse.status}).` };
  const { pdf, enTete, fond } = (await reponse.json()) as { pdf: string; enTete: Papier["enTete"]; fond: string };
  const octets = Uint8Array.from(atob(pdf), (c) => c.charCodeAt(0));
  const pdfjs = await import("pdfjs-dist/webpack.mjs");
  const document_ = await pdfjs.getDocument({ data: octets }).promise;
  const page = await document_.getPage(1);
  const vue = page.getViewport({ scale: DEFINITION });
  const toile = document.createElement("canvas");
  toile.width = Math.ceil(vue.width);
  toile.height = Math.ceil(vue.height);
  // Transparente : le fond, c'est l'écran qui le peint, sous les morceaux.
  await page.render({ canvas: toile, viewport: vue, background: "rgba(0,0,0,0)" }).promise;
  const coupe = enTete.trait - 3;
  const colonne = enTete.droite.x0 - 4;
  return {
    gauche: couper(toile, 0, 0, colonne, coupe),
    droite: couper(toile, colonne, 0, LARGEUR_PAGE, coupe),
    corps: couper(toile, 0, coupe, LARGEUR_PAGE, HAUT_DU_PIED),
    pied: couper(toile, 0, HAUT_DU_PIED, LARGEUR_PAGE, HAUTEUR_PAGE),
    enTete,
    fond,
  };
}

/** Une boîte en points, posée à l'échelle `k` de la page affichée. */
function aLEchelle(x: number, t: number, w: number | null, h: number | null, k: number): CSSProperties {
  return {
    position: "absolute",
    left: x * k,
    top: t * k,
    ...(w === null ? {} : { width: w * k }),
    ...(h === null ? {} : { height: h * k }),
  };
}

export default function PlacerClient({
  logo,
  placesInitiales,
}: {
  /** La clef de son logo dans le stockage, ou `null`. */
  logo: string | null;
  placesInitiales: PlacesDuPapier | null;
}) {
  const [papier, setPapier] = useState<Papier | { refus: string } | null>(null);
  const [image, setImage] = useState<{ largeur: number; hauteur: number } | null>(null);
  const [tete, setTete] = useState<PlaceDuLogo | null>(null);
  const [k, setK] = useState(0);
  const [guides, setGuides] = useState<Guides>({});
  const [pince, setPince] = useState(false);
  const [aideVue, setAideVue] = useState(true);
  const [refus, setRefus] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const pageRef = useRef<HTMLDivElement | null>(null);
  const doigts = useRef(new Map<number, { x: number; y: number }>());
  const geste = useRef<Geste | null>(null);
  /** Vrai dès qu'il a touché à quelque chose : l'ouverture n'enregistre rien. */
  const touche = useRef(false);
  const [gesteEnCours, setGesteEnCours] = useState(false);

  const rapport = image ? image.largeur / image.hauteur : 1;

  useEffect(() => {
    let abandonne = false;
    chargerLePapier()
      .then((p) => !abandonne && setPapier(p))
      .catch(() => !abandonne && setPapier({ refus: "La page ne s'ouvre pas. Rechargez l'écran." }));
    return () => {
      abandonne = true;
    };
  }, []);

  // La taille de son logo, lue sur l'image même : c'est elle qui donne la
  // place du jour, comme dans le PDF.
  useEffect(() => {
    if (!logo) return;
    const im = new Image();
    im.onload = () => {
      const nat = { largeur: im.naturalWidth, hauteur: im.naturalHeight };
      setImage(nat);
      setTete(
        placesInitiales
          ? bornerTete(placesInitiales.tete, nat.largeur / nat.hauteur)
          : placeDuJour(nat.largeur, nat.hauteur)
      );
    };
    im.src = `/api/fichiers/${logo}`;
  }, [logo, placesInitiales]);

  // L'échelle suit la largeur affichée : une rotation du téléphone ne laisse
  // pas une page étroite.
  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const mesurer = () => setK(el.clientWidth / LARGEUR_PAGE);
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const enregistrer = useCallback(
    (t: PlaceDuLogo) => {
      if (!image) return;
      demarrer(async () => {
        const r = await placerLogoAction(estDuJour(t, image.largeur, image.hauteur) ? null : { tete: t });
        setRefus(r.ok ? null : r.raison);
      });
    },
    [image]
  );

  // Au fur et à mesure : à la fin d'un geste, d'un clic, d'un cran du curseur.
  useEffect(() => {
    if (!tete || gesteEnCours || !touche.current) return;
    const minuterie = window.setTimeout(() => enregistrer(tete), 300);
    return () => window.clearTimeout(minuterie);
  }, [tete, gesteEnCours, enregistrer]);

  const changer = (t: PlaceDuLogo) => {
    touche.current = true;
    setTete(t);
  };

  // ── Les gestes : glisser, tirer le coin, ou pincer à deux doigts ──────────
  const pointDeLaPage = (ev: { clientX: number; clientY: number }) => {
    const p = pageRef.current!.getBoundingClientRect();
    return { x: (ev.clientX - p.left) / k, y: (ev.clientY - p.top) / k };
  };

  const surLaPage = (ev: PointerEvent<HTMLDivElement>) => {
    const t = tete;
    if (!t || !t.visible || !k) return;
    doigts.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (doigts.current.size === 2) {
      const [a, b] = [...doigts.current.values()];
      geste.current = { sorte: "pincer", ecart: Math.hypot(a.x - b.x, a.y - b.y), angle: Math.atan2(b.y - a.y, b.x - a.x), r0: t };
      setPince(true);
    } else if (doigts.current.size === 1) {
      // La poignée ne se prend pas elle-même : c'est la géométrie qui dit si le
      // doigt est SUR le logo (glisser) ou à son coin (grandir). Sur un logo de
      // vingt pixels, une poignée qui se prenait seule avalait tout le logo.
      const { x, y } = pointDeLaPage(ev);
      const r = { ...t, h: t.w / rapport };
      const coin = coinVisible(r, 10 / k);
      const auCoin = Math.hypot(x - coin.x, y - coin.y) * k;
      const dessus = dansLImage(r, x, y, 0);
      if (auCoin < (dessus ? Math.min(14, (Math.min(r.w, r.h) * k) / 3) : 24)) {
        geste.current = { sorte: "coin", x: ev.clientX, y: ev.clientY, r0: t };
      } else {
        geste.current = { sorte: "glisser", x: ev.clientX, y: ev.clientY, r0: t, glisse: false };
      }
    } else return;
    pageRef.current?.setPointerCapture(ev.pointerId);
    ev.preventDefault();
    setAideVue(false);
    setGesteEnCours(true);
  };

  const bouger = (ev: PointerEvent<HTMLDivElement>) => {
    if (!doigts.current.has(ev.pointerId)) return;
    doigts.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const g = geste.current;
    if (!g || !k) return;
    if (g.sorte === "pincer" && doigts.current.size >= 2) {
      const [a, b] = [...doigts.current.values()];
      // Les deux doigts qui pivotent font tourner le logo d'autant.
      const tour = ((Math.atan2(b.y - a.y, b.x - a.x) - g.angle) * 180) / Math.PI;
      const voulue = (g.r0.w * Math.hypot(a.x - b.x, a.y - b.y)) / g.ecart;
      changer(grandirTete({ ...g.r0, a: aimanterAngle(g.r0.a + tour) }, voulue, rapport, true));
      setGuides({});
    } else if (g.sorte === "coin") {
      // Le doigt lu dans le repère du logo tourné.
      const d = tourner((ev.clientX - g.x) / k, (ev.clientY - g.y) / k, -g.r0.a);
      const centre = Math.abs(g.r0.x + g.r0.w / 2 - LARGEUR_PAGE / 2) < 0.5;
      changer(grandirTete(g.r0, g.r0.w + (d.x + d.y * rapport) / (centre ? 1 : 2), rapport, false));
      setGuides({});
    } else if (g.sorte === "glisser") {
      if (!g.glisse && Math.hypot(ev.clientX - g.x, ev.clientY - g.y) < SEUIL_DU_GLISSER) return;
      g.glisse = true;
      const r = bornerTete({ ...g.r0, x: g.r0.x + (ev.clientX - g.x) / k, t: g.r0.t + (ev.clientY - g.y) / k }, rapport);
      const aimante = aimanterTete(r, rapport, 8 / k);
      changer(bornerTete(aimante.place, rapport));
      setGuides(aimante.guides);
    }
  };

  const lacher = (ev: PointerEvent<HTMLDivElement>) => {
    doigts.current.delete(ev.pointerId);
    if (doigts.current.size === 0 || geste.current?.sorte === "pincer") {
      geste.current = null;
      doigts.current.clear();
      setGuides({});
      setPince(false);
      setGesteEnCours(false);
    }
  };

  // Au clavier : les flèches déplacent, plus et moins font grandir, les
  // crochets font tourner de cinq degrés.
  const auClavier = (ev: KeyboardEvent<HTMLDivElement>) => {
    const t = tete;
    if (!t) return;
    const pas = ev.shiftKey ? 10 : 2;
    const fleches: Record<string, [number, number]> = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] };
    let suivante: PlaceDuLogo;
    if (fleches[ev.key]) suivante = bornerTete({ ...t, x: t.x + fleches[ev.key][0], t: t.t + fleches[ev.key][1] }, rapport);
    else if (ev.key === "+" || ev.key === "=") suivante = grandirTete(t, t.w * 1.06, rapport, false);
    else if (ev.key === "-") suivante = grandirTete(t, t.w / 1.06, rapport, false);
    else if (ev.key === "[" || ev.key === "]") suivante = bornerTete({ ...t, a: aimanterAngle(t.a + (ev.key === "]" ? 5 : -5)) }, rapport);
    else return;
    ev.preventDefault();
    setAideVue(false);
    changer(suivante);
  };

  // ── Ce que la page montre ────────────────────────────────────────────────
  const pret = papier && !("refus" in papier) ? papier : null;
  const posee = tete && image && tete.visible ? { ...tete, h: tete.w / rapport } : null;
  const regle = pret ? regleDeLEnTete(posee ? [boite(posee)] : [], pret.enTete.gauche, pret.enTete.droite) : null;
  const coupe = pret ? pret.enTete.trait - 3 : 0;
  const colonne = pret ? pret.enTete.droite.x0 - 4 : 0;
  const dCorps = pret && regle ? regle.bas + 8 - pret.enTete.trait : 0;
  const hautDuCorps = coupe + dCorps;
  const coin = posee && k ? coinVisible(posee, 10 / k) : null;
  const angle = posee && pince && k ? boite(posee) : null;
  const angleDessous = angle ? angle.t - 6 / k < 30 / k : false;
  const curseur = tete ? curseurDeLOpacite(tete.intensite) : 100;

  return (
    <div className="pb-10">
      <style>{STYLE_DU_CURSEUR}</style>
      <div
        ref={pageRef}
        data-atlas="placer-page"
        role="group"
        aria-label="La première page de votre devis"
        className="relative mx-4 mt-1.5 select-none overflow-hidden rounded-[2px]"
        style={{
          height: HAUTEUR_PAGE * k,
          backgroundColor: pret?.fond ?? colors.card,
          touchAction: "none",
          isolation: "isolate",
          WebkitUserSelect: "none",
          WebkitTouchCallout: "none",
          boxShadow: `0 1px 2px ${voile(colors.ink, 0.12)}, inset 0 0 0 1px ${voile(colors.ink, 0.06)}, 0 14px 30px -18px ${voile(colors.ink, 0.35)}`,
        }}
        onPointerDown={surLaPage}
        onPointerMove={bouger}
        onPointerUp={lacher}
        onPointerCancel={lacher}
      >
        {pret && regle && k > 0 && (
          <>
            {/* En <img> : des morceaux de toile en `data:`, que l'optimiseur de
                Next n'a pas à réécrire, et son logo derrière sa session. */}
            <img alt="" src={pret.gauche.url} draggable={false} className="pointer-events-none max-w-none" style={aLEchelle(0, regle.dG, colonne, coupe, k)} />
            <img alt="" src={pret.droite.url} draggable={false} className="pointer-events-none max-w-none" style={aLEchelle(colonne, regle.dD, LARGEUR_PAGE - colonne, coupe, k)} />
            {/* Au-delà du numéro de page, le corps passerait sur la page suivante. */}
            <div className="pointer-events-none overflow-hidden" style={aLEchelle(0, hautDuCorps, LARGEUR_PAGE, Math.max(0, HAUT_DU_PIED - 6 - hautDuCorps), k)}>
              <img alt="" src={pret.corps.url} draggable={false} className="block max-w-none" style={{ width: LARGEUR_PAGE * k, height: (HAUT_DU_PIED - coupe) * k }} />
            </div>
            <img alt="" src={pret.pied.url} draggable={false} className="pointer-events-none max-w-none" style={aLEchelle(0, HAUT_DU_PIED, LARGEUR_PAGE, HAUTEUR_PAGE - HAUT_DU_PIED, k)} />
          </>
        )}

        {posee && k > 0 && logo && (
          <div
            data-atlas="placer-logo"
            tabIndex={0}
            role="button"
            aria-label="Le logo en tête de page"
            onKeyDown={auClavier}
            className="cursor-grab outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px]"
            style={{
              ...aLEchelle(posee.x, posee.t, posee.w, posee.h, k),
              transform: posee.a ? `rotate(${posee.a}deg)` : undefined,
              opacity: posee.intensite,
              outlineColor: colors.or,
              touchAction: "none",
            }}
          >
            <img alt="" src={`/api/fichiers/${logo}`} draggable={false} className="pointer-events-none block h-full w-full object-contain" />
          </div>
        )}

        {/* Les repères de l'aimant : le milieu de la page, et ses deux marges. */}
        {k > 0 &&
          (
            [
              ["centre", LARGEUR_PAGE / 2],
              ["gauche", MARGE_PAGE],
              ["droite", LARGEUR_PAGE - MARGE_PAGE],
            ] as const
          ).map(([cle, x]) => (
            <div
              key={cle}
              aria-hidden
              className="pointer-events-none absolute bottom-0 top-0 w-px"
              style={{ left: x * k, backgroundColor: colors.or, opacity: guides[cle] ? 0.9 : 0, transition: "opacity 120ms ease" }}
            />
          ))}

        {posee && k > 0 && (
          <div
            aria-hidden
            data-atlas="placer-cadre"
            className="pointer-events-none rounded-[1px]"
            style={{
              ...aLEchelle(posee.x, posee.t, posee.w, posee.h, k),
              transform: posee.a ? `rotate(${posee.a}deg)` : undefined,
              boxShadow: `0 0 0 1.5px ${colors.or}`,
            }}
          />
        )}
        {coin && (
          <span
            aria-hidden
            data-atlas="placer-poignee"
            className="pointer-events-none absolute -ml-2 -mt-2 h-4 w-4 rounded-full"
            style={{
              left: coin.x * k,
              top: coin.y * k,
              backgroundColor: colors.card,
              boxShadow: `inset 0 0 0 2px ${colors.or}, 0 1px 3px ${voile(colors.ink, 0.25)}`,
            }}
          />
        )}
        {/* L'angle, au-dessus du logo, le temps qu'il tourne : « 0° » dit qu'il
            est droit. Sans place au-dessus, il passe dessous. */}
        {angle && posee && (
          <span
            aria-live="polite"
            data-atlas="placer-angle"
            className="pointer-events-none absolute z-[2] whitespace-nowrap rounded-full px-[9px] py-[3px] text-[13px] font-semibold"
            style={{
              left: Math.min(Math.max(angle.x + angle.w / 2, 24 / k), LARGEUR_PAGE - 24 / k) * k,
              top: (angleDessous ? angle.t + angle.h + 6 / k : angle.t - 6 / k) * k,
              transform: angleDessous ? "translate(-50%, 0)" : "translate(-50%, -100%)",
              backgroundColor: colors.ink,
              color: colors.card,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {Math.round(posee.a)}°
          </span>
        )}
      </div>

      {papier && "refus" in papier && (
        <p role="alert" className="mx-6 mt-3 text-[14.5px]" style={{ color: colors.alert }}>
          {papier.refus}
        </p>
      )}

      <p
        data-atlas="placer-aide"
        className="mx-[22px] mt-3 min-h-5 text-[14px] leading-[1.45]"
        style={{ color: colors.inkSoft, opacity: aideVue ? 1 : 0, transition: "opacity 260ms ease" }}
      >
        {logo ? "Glissez le logo. Tirez son coin pour l'agrandir. Tournez-le à deux doigts." : "Choisissez d'abord votre logo."}
      </p>

      {tete && (
        <div className="mx-[22px] mt-3.5 rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }}>
          <div className="flex min-h-[60px] items-center justify-between gap-3.5">
            <span className="text-[16px]">En tête de page</span>
            <Interrupteur
              actif={tete.visible}
              libelle="Le logo en tête de page"
              repere="logo-en-tete"
              onChange={(visible) => changer({ ...tete, visible })}
            />
          </div>
          {tete.visible && (
            <div className="flex flex-col pb-1.5 pt-3" style={{ boxShadow: `inset 0 1px 0 ${colors.lineSoft}` }}>
              <span aria-hidden className="text-[16px]">
                Visibilité
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={curseur}
                data-atlas="placer-visibilite"
                aria-label="Visibilité du logo en tête de page"
                aria-valuetext={`${Math.round(tete.intensite * 100)} %`}
                className="placer-curseur"
                style={{ "--rempli": `${curseur}%` } as CSSProperties}
                onChange={(e) => changer({ ...tete, intensite: opaciteDuCurseur(Number(e.target.value)) })}
              />
            </div>
          )}
        </div>
      )}

      {tete && image && !estDuJour(tete, image.largeur, image.hauteur) && (
        <div className="mx-[22px] mt-[18px]">
          <button
            type="button"
            data-atlas="placer-remettre"
            onClick={() => changer(placeDuJour(image.largeur, image.hauteur))}
            className="min-h-[52px] w-full rounded-full text-[16px] font-semibold"
            style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
          >
            Remettre le logo comme aujourd&apos;hui
          </button>
        </div>
      )}

      {refus && (
        <p role="alert" data-atlas="placer-refus" className="mx-6 mt-2.5 text-[14.5px] leading-[1.4]" style={{ color: colors.alert }}>
          {refus}
        </p>
      )}

      <Enregistre enCours={enCours} />
    </div>
  );
}

/**
 * LE CURSEUR DE LA VISIBILITÉ (sa demande du 8 décembre : *« un curseur qu'on
 * peut déplacer, plus on le déplace, plus c'est visible »*). Il prend le bouton
 * de l'interrupteur (sa pastille, son ombre) et son plein pour la part
 * remplie, pour se lire comme lui. Les couleurs sont celles de la charte.
 */
const STYLE_DU_CURSEUR = `
.placer-curseur { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 44px; margin: 0; background: none;
  cursor: pointer; touch-action: pan-y; -webkit-tap-highlight-color: transparent; }
.placer-curseur::-webkit-slider-runnable-track { height: 6px; border-radius: 999px;
  background: linear-gradient(to right, ${colors.plein} var(--rempli), ${voile(colors.ink, 0.14)} var(--rempli)); }
.placer-curseur::-moz-range-track { height: 6px; border-radius: 999px; background: ${voile(colors.ink, 0.14)}; }
.placer-curseur::-moz-range-progress { height: 6px; border-radius: 999px; background: ${colors.plein}; }
.placer-curseur::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 28px; height: 28px; margin-top: -11px; border-radius: 999px;
  background: ${colors.card}; box-shadow: 0 0 0 1px ${voile(colors.ink, 0.1)}, 0 1px 3px ${voile(colors.ink, 0.25)}; }
.placer-curseur::-moz-range-thumb { width: 28px; height: 28px; border: 0; border-radius: 999px;
  background: ${colors.card}; box-shadow: 0 0 0 1px ${voile(colors.ink, 0.1)}, 0 1px 3px ${voile(colors.ink, 0.25)}; }
.placer-curseur:focus-visible { outline: 2px solid ${colors.or}; outline-offset: 2px; border-radius: 6px; }
`;
