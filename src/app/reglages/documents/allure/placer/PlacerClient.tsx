"use client";

import { Fragment, useCallback, useEffect, useRef, useState, useTransition, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import Interrupteur from "@/components/atlas/Interrupteur";
import { colors, voile } from "@/lib/design-tokens";
import {
  aimanterAngle,
  aimanterTete,
  boite,
  bornerTete,
  coinVisible,
  commeAujourdhui,
  curseurDeLOpacite,
  dansLImage,
  grandirTete,
  HAUTEUR_PAGE,
  LARGEUR_PAGE,
  MARGE_PAGE,
  opaciteDuCurseur,
  placeDuJour,
  placesAEcrire,
  regleDeLEnTete,
  tourner,
  type Bloc,
  type Guides,
  type LogoPose,
  type PlaceDuLogo,
  type PlacesDuPapier,
  type TailleImage,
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
 * **La page vient du serveur** (`/api/reglages/papier-a-placer`) : son dernier
 * devis envoyé (l'exemple tant qu'il n'en a envoyé aucun), sans logo ni fond
 * peint, et les deux blocs de l'en-tête tels que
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

/** Un geste porte le logo qu'il déplace (`cle`), pris au premier doigt. */
type Geste =
  | { sorte: "glisser"; cle: string; x: number; y: number; r0: PlaceDuLogo; glisse: boolean; touche: string | null }
  | { sorte: "coin"; cle: string; x: number; y: number; r0: PlaceDuLogo }
  | { sorte: "pincer"; cle: string; ecart: number; angle: number; r0: PlaceDuLogo };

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
  // **Le contexte se donne, il ne se laisse pas créer** : sur la toile seule,
  // pdf.js 5 ouvre un contexte OPAQUE (`alpha: false`), et le fond transparent
  // demandé devient noir. C'est la page noire que son patron a vue le
  // 9 décembre 2026 en agrandissant le logo. Transparente, elle laisse l'écran
  // peindre le fond sous les morceaux.
  const contexte = toile.getContext("2d");
  if (!contexte) return { refus: "Ce téléphone n'a pas pu peindre la page." };
  await page.render({ canvas: toile, canvasContext: contexte, viewport: vue, background: "rgba(0,0,0,0)" }).promise;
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

/** Le sien, parmi ses logos : celui sans ligne dans `logos_documents`. */
const SIEN = "sien";
const cleDe = (l: LogoPose) => l.id ?? SIEN;

/** La taille d'une image, lue comme le PDF la lit, ou `null` si elle ne s'ouvre pas. */
function tailleDeLImage(src: string): Promise<TailleImage | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () =>
      resolve(im.naturalWidth > 0 && im.naturalHeight > 0 ? { largeur: im.naturalWidth, hauteur: im.naturalHeight } : null);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

/**
 * Leurs places au départ : celles enregistrées, bornées à l'image
 * d'aujourd'hui ; sinon celle du jour pour le sien, et éteinte pour un autre
 * (sans place, le PDF ne le pose pas). Une image qui ne s'ouvre pas ici garde
 * sa place telle quelle : l'écran ne la montre pas, il ne l'efface pas.
 */
function posesDeDepart(
  logos: LogoPose[],
  places: PlacesDuPapier | null,
  tailles: Record<string, TailleImage>
): Record<string, PlaceDuLogo> {
  const poses: Record<string, PlaceDuLogo> = {};
  for (const l of logos) {
    const c = cleDe(l);
    const t = tailles[c];
    const enregistree = l.id === null ? places?.tete : places?.autres?.[l.id];
    if (!t) {
      if (enregistree) poses[c] = enregistree;
    } else if (enregistree) poses[c] = bornerTete(enregistree, t.largeur / t.hauteur);
    else poses[c] = { ...placeDuJour(t.largeur, t.hauteur), visible: l.id === null };
  }
  return poses;
}

/** Ce que l'écran tient, dans la forme que la base garde. */
function versLesPlaces(poses: Record<string, PlaceDuLogo>): PlacesDuPapier | null {
  const { [SIEN]: tete, ...autres } = poses;
  if (!tete) return null;
  return Object.keys(autres).length > 0 ? { tete, autres } : { tete };
}

export default function PlacerClient({
  logos,
  placesInitiales,
}: {
  /** Ses logos, le sien d'abord (`sesLogos`). */
  logos: LogoPose[];
  placesInitiales: PlacesDuPapier | null;
}) {
  const [papier, setPapier] = useState<Papier | { refus: string } | null>(null);
  // La taille de chaque logo, lue sur l'image même : c'est elle qui donne la
  // place du jour, comme dans le PDF. Rangées par logo (`cleDe`).
  const [tailles, setTailles] = useState<Record<string, TailleImage>>({});
  const [poses, setPoses] = useState<Record<string, PlaceDuLogo> | null>(null);
  /** Ce que le doigt déplace : un logo à la fois (sa planche). */
  const [choisi, setChoisi] = useState<string>(SIEN);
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

  const rapportDe = (c: string) => {
    const t = tailles[c];
    return t ? t.largeur / t.hauteur : 1;
  };
  // Ceux que l'écran sait montrer, dans leur ordre ; leur rang est celui de
  // « Mon logo », même quand une image ne s'ouvre pas ici.
  const montres = logos.flatMap((l, rang) => (tailles[cleDe(l)] && poses?.[cleDe(l)] ? [{ ...l, c: cleDe(l), rang }] : []));
  const allumes = montres.filter((l) => poses?.[l.c]?.visible);
  const plusieurs = logos.length > 1;
  const nomDe = (rang: number) => (plusieurs ? `le logo ${rang + 1}` : "le logo");

  useEffect(() => {
    let abandonne = false;
    chargerLePapier()
      .then((p) => !abandonne && setPapier(p))
      .catch(() => !abandonne && setPapier({ refus: "La page ne s'ouvre pas. Rechargez l'écran." }));
    return () => {
      abandonne = true;
    };
  }, []);

  useEffect(() => {
    if (logos.length === 0) return;
    let abandonne = false;
    Promise.all(logos.map(async (l) => [cleDe(l), await tailleDeLImage(`/api/fichiers/${l.cle}`)] as const)).then(
      (lues) => {
        if (abandonne) return;
        const t: Record<string, TailleImage> = {};
        for (const [c, taille] of lues) if (taille) t[c] = taille;
        const depart = posesDeDepart(logos, placesInitiales, t);
        setTailles(t);
        setPoses(depart);
        // Le doigt prend d'abord le premier logo sur la page.
        setChoisi(logos.map(cleDe).find((c) => t[c] && depart[c]?.visible) ?? SIEN);
      }
    );
    return () => {
      abandonne = true;
    };
  }, [logos, placesInitiales]);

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

  // **Rien ne s'écrit sans la taille du sien** : c'est elle qui dit si la page
  // est celle d'aujourd'hui (`placesAEcrire`), et sans elle les places des
  // autres partiraient sans le premier.
  const tailleDuSien = tailles[SIEN] ?? null;
  const enregistrer = useCallback(
    (p: Record<string, PlaceDuLogo>) => {
      if (!tailleDuSien) return;
      demarrer(async () => {
        const r = await placerLogoAction(placesAEcrire(versLesPlaces(p), tailleDuSien.largeur, tailleDuSien.hauteur));
        setRefus(r.ok ? null : r.raison);
      });
    },
    [tailleDuSien]
  );

  // Au fur et à mesure : à la fin d'un geste, d'un clic, d'un cran du curseur.
  useEffect(() => {
    if (!poses || gesteEnCours || !touche.current) return;
    const minuterie = window.setTimeout(() => enregistrer(poses), 300);
    return () => window.clearTimeout(minuterie);
  }, [poses, gesteEnCours, enregistrer]);

  const changer = (c: string, t: PlaceDuLogo) => {
    touche.current = true;
    setPoses((avant) => (avant ? { ...avant, [c]: t } : avant));
  };

  /** Allumé, il est pris sous le doigt ; éteint, le doigt passe à ce qui reste. */
  const basculer = (c: string, visible: boolean) => {
    const p = poses?.[c];
    if (!p) return;
    changer(c, { ...p, visible });
    if (visible) setChoisi(c);
    else if (choisi === c) setChoisi(allumes.find((l) => l.c !== c)?.c ?? c);
  };

  /** Revenir au devis d'aujourd'hui éteint les autres logos, sans les retirer. */
  const remettre = () => {
    if (!poses || !tailleDuSien) return;
    touche.current = true;
    const neuves: Record<string, PlaceDuLogo> = {};
    for (const [c, p] of Object.entries(poses)) neuves[c] = c === SIEN ? placeDuJour(tailleDuSien.largeur, tailleDuSien.hauteur) : { ...p, visible: false };
    setPoses(neuves);
    setChoisi(SIEN);
    setAideVue(true);
  };

  // ── Les gestes : glisser, tirer le coin, ou pincer à deux doigts ──────────
  const pointDeLaPage = (ev: { clientX: number; clientY: number }) => {
    const p = pageRef.current!.getBoundingClientRect();
    return { x: (ev.clientX - p.left) / k, y: (ev.clientY - p.top) / k };
  };

  /**
   * Le logo sous le doigt : du dernier posé au premier (il est dessus), ce
   * que le doigt couvre vraiment avant ce qu'il frôle. Un logo se touche sur
   * 44 pixels au moins.
   */
  const sousLeDoigt = (x: number, y: number): string | null => {
    const dessus = [...allumes].reverse().map((l) => {
      const p = poses![l.c];
      return { c: l.c, r: { ...p, h: p.w / rapportDe(l.c) } };
    });
    for (const { c, r } of dessus) if (dansLImage(r, x, y, 0)) return c;
    for (const { c, r } of dessus) if (dansLImage(r, x, y, Math.max(12, (44 - Math.min(r.w, r.h) * k) / 2) / k)) return c;
    return null;
  };

  const surLaPage = (ev: PointerEvent<HTMLDivElement>) => {
    const c = choisi;
    const t = poses?.[c];
    if (!t || !t.visible || !tailles[c] || !k) return;
    doigts.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (doigts.current.size === 2) {
      const [a, b] = [...doigts.current.values()];
      geste.current = { sorte: "pincer", cle: c, ecart: Math.hypot(a.x - b.x, a.y - b.y), angle: Math.atan2(b.y - a.y, b.x - a.x), r0: t };
      setPince(true);
    } else if (doigts.current.size === 1) {
      // La poignée ne se prend pas elle-même : c'est la géométrie qui dit si le
      // doigt est SUR le logo (glisser) ou à son coin (grandir). Sur un logo de
      // vingt pixels, une poignée qui se prenait seule avalait tout le logo.
      const { x, y } = pointDeLaPage(ev);
      const r = { ...t, h: t.w / rapportDe(c) };
      const coin = coinVisible(r, 10 / k);
      const auCoin = Math.hypot(x - coin.x, y - coin.y) * k;
      const dessus = dansLImage(r, x, y, 0);
      if (auCoin < (dessus ? Math.min(14, (Math.min(r.w, r.h) * k) / 3) : 24)) {
        geste.current = { sorte: "coin", cle: c, x: ev.clientX, y: ev.clientY, r0: t };
      } else {
        // Un doigt qui glisse déplace ce qui est choisi, d'où qu'il parte ; un
        // appui sans glisser choisit ce qu'il touche.
        geste.current = { sorte: "glisser", cle: c, x: ev.clientX, y: ev.clientY, r0: t, glisse: false, touche: sousLeDoigt(x, y) };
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
    const rapport = rapportDe(g.cle);
    if (g.sorte === "pincer" && doigts.current.size >= 2) {
      const [a, b] = [...doigts.current.values()];
      // Les deux doigts qui pivotent font tourner le logo d'autant.
      const tour = ((Math.atan2(b.y - a.y, b.x - a.x) - g.angle) * 180) / Math.PI;
      const voulue = (g.r0.w * Math.hypot(a.x - b.x, a.y - b.y)) / g.ecart;
      changer(g.cle, grandirTete({ ...g.r0, a: aimanterAngle(g.r0.a + tour) }, voulue, rapport, true));
      setGuides({});
    } else if (g.sorte === "coin") {
      // Le doigt lu dans le repère du logo tourné.
      const d = tourner((ev.clientX - g.x) / k, (ev.clientY - g.y) / k, -g.r0.a);
      const centre = Math.abs(g.r0.x + g.r0.w / 2 - LARGEUR_PAGE / 2) < 0.5;
      changer(g.cle, grandirTete(g.r0, g.r0.w + (d.x + d.y * rapport) / (centre ? 1 : 2), rapport, false));
      setGuides({});
    } else if (g.sorte === "glisser") {
      if (!g.glisse && Math.hypot(ev.clientX - g.x, ev.clientY - g.y) < SEUIL_DU_GLISSER) return;
      g.glisse = true;
      const r = bornerTete({ ...g.r0, x: g.r0.x + (ev.clientX - g.x) / k, t: g.r0.t + (ev.clientY - g.y) / k }, rapport);
      const aimante = aimanterTete(r, rapport, 8 / k);
      changer(g.cle, bornerTete(aimante.place, rapport));
      setGuides(aimante.guides);
    }
  };

  const lacher = (ev: PointerEvent<HTMLDivElement>) => {
    doigts.current.delete(ev.pointerId);
    // Un appui qui n'a pas glissé : ce qu'il touchait devient le choisi.
    const g = geste.current;
    if (ev.type === "pointerup" && g?.sorte === "glisser" && !g.glisse && g.touche) setChoisi(g.touche);
    if (doigts.current.size === 0 || g?.sorte === "pincer") {
      geste.current = null;
      doigts.current.clear();
      setGuides({});
      setPince(false);
      setGesteEnCours(false);
    }
  };

  // Au clavier : les flèches déplacent, plus et moins font grandir, les
  // crochets font tourner de cinq degrés. Le logo qui a la main est choisi.
  const auClavier = (c: string) => (ev: KeyboardEvent<HTMLDivElement>) => {
    const t = poses?.[c];
    if (!t) return;
    const rapport = rapportDe(c);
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
    setChoisi(c);
    changer(c, suivante);
  };

  // ── Ce que la page montre ────────────────────────────────────────────────
  const pret = papier && !("refus" in papier) ? papier : null;
  const posees = allumes.map((l) => {
    const p = poses![l.c];
    return { ...l, posee: { ...p, h: p.w / rapportDe(l.c) } };
  });
  const regle = pret ? regleDeLEnTete(posees.map((l) => boite(l.posee)), pret.enTete.gauche, pret.enTete.droite) : null;
  const coupe = pret ? pret.enTete.trait - 3 : 0;
  const colonne = pret ? pret.enTete.droite.x0 - 4 : 0;
  const dCorps = pret && regle ? regle.bas + 8 - pret.enTete.trait : 0;
  const hautDuCorps = coupe + dCorps;
  const pris = posees.find((l) => l.c === choisi) ?? null;
  const coin = pris && k ? coinVisible(pris.posee, 10 / k) : null;
  const angle = pris && pince && k ? boite(pris.posee) : null;
  const angleDessous = angle ? angle.t - 6 / k < 30 / k : false;
  const remettable = poses && tailleDuSien ? !commeAujourdhui(versLesPlaces(poses), tailleDuSien.largeur, tailleDuSien.hauteur) : false;
  const rangDuChoisi = logos.findIndex((l) => cleDe(l) === choisi);

  return (
    <div className="pb-10">
      <style>{STYLE_DU_CURSEUR}</style>
      {/* Le rail de `ChoixCivilite` : il ne montre que ce qui est sur la page,
          dès qu'il y en a deux, chaque logo par sa vignette (sa planche). */}
      {allumes.length >= 2 && (
        <div
          role="group"
          aria-label="Ce que le doigt déplace"
          data-atlas="placer-choix"
          className="mx-4 mb-2.5 mt-0.5 flex gap-[2px] rounded-full p-[3px]"
          style={{ backgroundColor: colors.rustTint }}
        >
          {allumes.map((l) => {
            const actif = l.c === choisi;
            return (
              <button
                key={l.c}
                type="button"
                aria-pressed={actif}
                aria-label={`Logo ${l.rang + 1}`}
                data-atlas={`placer-choisir-${l.rang + 1}`}
                onClick={() => setChoisi(l.c)}
                className="min-h-[38px] flex-auto rounded-full px-[10px] transition-[background-color,box-shadow] duration-200 ease-out"
                style={{
                  backgroundColor: actif ? colors.card : "transparent",
                  boxShadow: actif ? `0 1px 3px ${voile(colors.ink, 0.12)}, inset 0 0 0 1px ${colors.or}` : "none",
                }}
              >
                <img alt="" src={`/api/fichiers/${l.cle}`} draggable={false} className="pointer-events-none mx-auto block h-[22px] w-auto max-w-[56px] object-contain" />
              </button>
            );
          })}
        </div>
      )}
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

        {/* Chacun au-dessus du précédent, comme sur le PDF. */}
        {k > 0 &&
          posees.map(({ c, cle, rang, posee }) => (
            <div
              key={c}
              data-atlas={rang === 0 ? "placer-logo" : `placer-logo-${rang + 1}`}
              tabIndex={0}
              role="button"
              aria-label={plusieurs ? `Le logo ${rang + 1}` : "Le logo en tête de page"}
              onKeyDown={auClavier(c)}
              className="cursor-grab outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px]"
              style={{
                ...aLEchelle(posee.x, posee.t, posee.w, posee.h, k),
                transform: posee.a ? `rotate(${posee.a}deg)` : undefined,
                opacity: posee.intensite,
                outlineColor: colors.or,
                touchAction: "none",
              }}
            >
              <img alt="" src={`/api/fichiers/${cle}`} draggable={false} className="pointer-events-none block h-full w-full object-contain" />
            </div>
          ))}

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

        {pris && k > 0 && (
          <div
            aria-hidden
            data-atlas="placer-cadre"
            className="pointer-events-none rounded-[1px]"
            style={{
              ...aLEchelle(pris.posee.x, pris.posee.t, pris.posee.w, pris.posee.h, k),
              transform: pris.posee.a ? `rotate(${pris.posee.a}deg)` : undefined,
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
        {angle && pris && (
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
            {Math.round(pris.posee.a)}°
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
        {logos.length > 0
          ? `Glissez ${nomDe(Math.max(0, rangDuChoisi))}. Tirez son coin pour l'agrandir. Tournez-le à deux doigts.`
          : "Choisissez d'abord votre logo."}
      </p>

      {poses && montres.length > 0 && (
        <div className="mx-[22px] mt-3.5 rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }}>
          {montres.map(({ c, cle, rang }, i) => {
            const p = poses[c];
            const lieu = plusieurs ? `Le logo ${rang + 1} en tête de page` : "Le logo en tête de page";
            return (
              <Fragment key={c}>
                <div
                  className="flex min-h-[60px] items-center justify-between gap-3.5"
                  style={i > 0 ? { boxShadow: `inset 0 1px 0 ${colors.lineSoft}` } : undefined}
                >
                  {/* À plusieurs, chaque logo se reconnaît à sa vignette. */}
                  {plusieurs && (
                    <span
                      aria-hidden
                      className="grid h-10 w-10 flex-none place-items-center overflow-hidden rounded-[8px]"
                      style={{ backgroundColor: colors.cream, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
                    >
                      <img alt="" src={`/api/fichiers/${cle}`} className="h-full w-full object-contain" />
                    </span>
                  )}
                  <span className={`text-[16px] ${plusieurs ? "mr-auto" : ""}`}>
                    {plusieurs ? `Logo ${rang + 1}` : "En tête de page"}
                  </span>
                  <Interrupteur
                    actif={p.visible}
                    libelle={lieu}
                    repere={rang === 0 ? "logo-en-tete" : `logo-en-tete-${rang + 1}`}
                    onChange={(visible) => basculer(c, visible)}
                  />
                </div>
                {p.visible && (
                  <div className="flex flex-col pb-1.5 pt-3" style={{ boxShadow: `inset 0 1px 0 ${colors.lineSoft}` }}>
                    <span aria-hidden className="text-[16px]">
                      Visibilité
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={curseurDeLOpacite(p.intensite)}
                      data-atlas={rang === 0 ? "placer-visibilite" : `placer-visibilite-${rang + 1}`}
                      aria-label={`Visibilité du ${lieu.slice(3)}`}
                      aria-valuetext={`${Math.round(p.intensite * 100)} %`}
                      className="placer-curseur"
                      style={{ "--rempli": `${curseurDeLOpacite(p.intensite)}%` } as CSSProperties}
                      onChange={(e) => changer(c, { ...p, intensite: opaciteDuCurseur(Number(e.target.value)) })}
                    />
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>
      )}

      {remettable && (
        <div className="mx-[22px] mt-[18px]">
          <button
            type="button"
            data-atlas="placer-remettre"
            onClick={remettre}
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
