"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import BottomSheet from "@/components/atlas/BottomSheet";
import PrimaryButton from "@/components/atlas/PrimaryButton";
import { colors, font, voile } from "@/lib/design-tokens";
import type { Coins, Point } from "@/lib/redresser-ticket";
import { estUnPdf } from "@/lib/type-de-fichier";
import { lirePhotoDuTicket, ticketSurSesCoins, type PhotoDuTicket, type PhotoLue } from "./nettoyer-photo";

/**
 * LA PRISE D'UN TICKET : ses choix du 29 novembre 2026 sur sa planche
 * (`appli/soignee/ticket-coins-au-doigt.html`) : *« oui pour les coins, oui
 * pour floue »*.
 *
 *   · Sûr de lui, le téléphone ne demande rien : la photo et le ticket nettoyé
 *     partent ensemble, comme avant.
 *   · S'il doute, une feuille montre la photo et ses quatre coins : il les pose
 *     du doigt, une loupe montre ce qui est sous le doigt (le doigt cache le
 *     coin qu'il déplace), puis il garde le ticket.
 *   · Une photo floue, ou un ticket trop loin, se dit À LA PRISE DE VUE, avec
 *     « Reprendre la photo » : c'est le seul moment où le ticket est encore en
 *     main. La feuille de l'achat ne le dit plus.
 *
 * Le calcul est `src/lib/redresser-ticket.ts`, le même que la planche : tout se
 * fait dans le téléphone, aucun jeton d'IA.
 */

type Etape =
  | { e: "coins"; lue: PhotoLue; coins: Coins }
  | { e: "garde"; lue: PhotoLue; coins: Coins; apercu: HTMLCanvasElement | null; nette: File | null; avis: string | null }
  | { e: "floue"; lue: PhotoLue; coins: Coins | null; nette: File | null; avis: string };

/** Les coins d'un ticket introuvable : un cadre au milieu, à poser à la main. */
function coinsParDefaut(l: number, h: number): Coins {
  return [
    [l * 0.15, h * 0.12],
    [l * 0.85, h * 0.12],
    [l * 0.85, h * 0.88],
    [l * 0.15, h * 0.88],
  ];
}

const NOMS = ["haut gauche", "haut droit", "bas droit", "bas gauche"];

/** Le conseil de l'avis, sous son titre : il commence sa phrase. */
const enPhrase = (t: string) => `${t.charAt(0).toLocaleUpperCase("fr-FR")}${t.slice(1)}`;

/**
 * `prendre(fichier)` rend ce qui part au serveur, ou `null` quand il reprend la
 * photo ou ferme la feuille (rien ne part). `reprendre` rouvre l'appareil
 * photo, depuis l'appui même : un navigateur ne l'ouvre qu'au doigt.
 */
export function usePriseDuTicket(reprendre: () => void): { prendre: (fichier: File) => Promise<PhotoDuTicket | null>; feuille: React.ReactNode } {
  const [etape, setEtape] = useState<Etape | null>(null);
  const resoudre = useRef<((p: PhotoDuTicket | null) => void) | null>(null);

  const finir = useCallback((p: PhotoDuTicket | null) => {
    setEtape(null);
    resoudre.current?.(p);
    resoudre.current = null;
  }, []);

  const prendre = useCallback(async (fichier: File): Promise<PhotoDuTicket | null> => {
    // Une facture reçue en PDF (8 décembre 2026) n'a ni coins ni flou : elle
    // part telle quelle, et le serveur la reconnaît à ses octets.
    if (estUnPdf(fichier.type, fichier.name)) return { originale: fichier, nette: null };
    const lue = await lirePhotoDuTicket(fichier);
    if (!lue.image) return { originale: lue.originale, nette: null };
    if (lue.trouve?.sur) {
      const n = await ticketSurSesCoins(lue, lue.trouve.coins);
      if (!n.avis) return { originale: lue.originale, nette: n.nette };
      return new Promise((ok) => {
        resoudre.current = ok;
        setEtape({ e: "floue", lue, coins: lue.trouve!.coins, nette: n.nette, avis: n.avis! });
      });
    }
    return new Promise((ok) => {
      resoudre.current = ok;
      setEtape({ e: "coins", lue, coins: lue.trouve?.coins ?? coinsParDefaut(lue.image!.largeur, lue.image!.hauteur) });
    });
  }, []);

  async function garder(lue: PhotoLue, coins: Coins) {
    const n = await ticketSurSesCoins(lue, coins);
    setEtape({ e: "garde", lue, coins, apercu: n.apercu, nette: n.nette, avis: n.avis });
  }

  const feuille = (
    <BottomSheet open={etape !== null} onBackdropClick={() => finir(null)}>
      {etape?.e === "coins" && (
        <div data-atlas="feuille-coins-du-ticket">
          <h2 className="text-[26px] leading-[1.15]" style={{ fontFamily: font.display }}>
            Les quatre coins
          </h2>
          <p className="mt-1 text-[15.5px] leading-[1.4]" style={{ color: colors.ink }}>
            Posez chaque rond sur un coin du ticket.
          </p>
          <CoinsAuDoigt lue={etape.lue} coins={etape.coins} poser={(coins) => setEtape({ ...etape, coins })} />
          <div className="mt-4 grid gap-1">
            <PrimaryButton pleineLargeur onClick={() => void garder(etape.lue, etape.coins)} repere="garder-ce-ticket">
              Garder ce ticket
            </PrimaryButton>
            <button type="button" onClick={() => finir({ originale: etape.lue.originale, nette: null })} className="min-h-[48px] text-[16px] font-medium" style={{ color: colors.ink }} data-atlas="garder-la-photo-entiere">
              Garder la photo entière
            </button>
            <button
              type="button"
              onClick={() => {
                finir(null);
                reprendre();
              }}
              className="min-h-[48px] text-[16px] font-semibold"
              style={{ color: colors.orTexte }}
              data-atlas="reprendre-la-photo"
            >
              Reprendre la photo
            </button>
          </div>
        </div>
      )}

      {etape?.e === "garde" && (
        <div data-atlas="feuille-ticket-garde">
          <h2 className="text-[26px] leading-[1.15]" style={{ fontFamily: font.display }}>
            Le ticket gardé
          </h2>
          <Apercu toile={etape.apercu} />
          <div className="mt-4 grid gap-1">
            <PrimaryButton
              pleineLargeur
              onClick={() => (etape.avis ? setEtape({ e: "floue", lue: etape.lue, coins: etape.coins, nette: etape.nette, avis: etape.avis }) : finir({ originale: etape.lue.originale, nette: etape.nette }))}
              repere="continuer-le-ticket"
            >
              Continuer
            </PrimaryButton>
            <button type="button" onClick={() => setEtape({ e: "coins", lue: etape.lue, coins: etape.coins })} className="min-h-[48px] text-[16px] font-semibold" style={{ color: colors.orTexte }} data-atlas="reprendre-les-coins">
              Reprendre les coins
            </button>
          </div>
        </div>
      )}

      {etape?.e === "floue" && (
        <div data-atlas="feuille-photo-floue">
          <h2 className="text-[26px] leading-[1.15]" style={{ fontFamily: font.display }}>
            {etape.avis.startsWith("Photo floue") ? "Photo floue" : "Ticket trop loin"}
          </h2>
          <p className="mt-2 rounded-[14px] px-3.5 py-2.5 text-[15px] leading-[1.4]" style={{ backgroundColor: colors.carteAmbreFond, color: colors.carteAmbreTexte }} role="status">
            {enPhrase(etape.avis.replace(/^Photo floue : /, "").replace(/^Le ticket est petit dans la photo : /, ""))}
          </p>
          <Apercu toile={etape.lue.toile} />
          <div className="mt-4 grid gap-1">
            <PrimaryButton
              pleineLargeur
              onClick={() => {
                finir(null);
                reprendre();
              }}
              repere="reprendre-la-photo-floue"
            >
              Reprendre la photo
            </PrimaryButton>
            <button type="button" onClick={() => finir({ originale: etape.lue.originale, nette: etape.nette })} className="min-h-[48px] text-[16px] font-medium" style={{ color: colors.ink }} data-atlas="garder-quand-meme">
              Garder quand même
            </button>
          </div>
        </div>
      )}
    </BottomSheet>
  );

  return { prendre, feuille };
}

/** Une image prête, montrée à la largeur de la feuille, sans dépasser la moitié de l'écran. */
function Apercu({ toile }: { toile: HTMLCanvasElement | null }) {
  const ici = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ici.current;
    if (!c || !toile) return;
    const e = Math.min(1, 900 / Math.max(toile.width, toile.height));
    c.width = Math.round(toile.width * e);
    c.height = Math.round(toile.height * e);
    c.getContext("2d")?.drawImage(toile, 0, 0, c.width, c.height);
  }, [toile]);
  return (
    <div className="mt-3 flex justify-center rounded-[16px] p-3" style={{ backgroundColor: colors.rustTint }}>
      <canvas ref={ici} className="block max-h-[46svh] w-auto max-w-full" />
    </div>
  );
}

/**
 * La photo, ses quatre coins, et la loupe. Les coins sont en pixels de la
 * photo lue ; l'écran les montre à sa taille. La zone qu'on touche est deux
 * fois plus large que le rond qu'on voit : 44 points au moins sous le doigt.
 */
function CoinsAuDoigt({ lue, coins, poser }: { lue: PhotoLue; coins: Coins; poser: (c: Coins) => void }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const loupe = useRef<HTMLCanvasElement>(null);
  const [tenu, setTenu] = useState<number>(-1);
  /** Où se pose la loupe, calculé au geste (jamais au rendu : la toile n'y est pas encore mesurée). */
  const [loupeIci, setLoupeIci] = useState<{ left: number; top: number } | null>(null);
  const [taille, setTaille] = useState({ l: 1, h: 1 });
  const L = lue.image?.largeur ?? 1;
  const H = lue.image?.hauteur ?? 1;

  useEffect(() => {
    const c = toile.current;
    if (!c || !lue.toile) return;
    const e = Math.min(1, 900 / Math.max(L, H));
    c.width = Math.round(L * e);
    c.height = Math.round(H * e);
    c.getContext("2d")?.drawImage(lue.toile, 0, 0, c.width, c.height);
    setTaille({ l: c.width, h: c.height });
  }, [lue, L, H]);

  function versPhoto(e: React.PointerEvent): Point {
    const b = toile.current!.getBoundingClientRect();
    return [Math.max(0, Math.min(L, ((e.clientX - b.left) / b.width) * L)), Math.max(0, Math.min(H, ((e.clientY - b.top) / b.height) * H))];
  }
  function dessinerLoupe(p: Point) {
    const c = loupe.current;
    const b = toile.current?.getBoundingClientRect();
    if (!c || !b || !lue.toile) return;
    // La loupe se place dans le cadre de la photo, au dessus du doigt, du côté
    // où il y a la place ; la toile y est centrée, d'où son décalage.
    const dx = toile.current?.offsetLeft ?? 0;
    const x = dx + (p[0] / L) * b.width;
    const y = (p[1] / H) * b.height;
    setLoupeIci({ left: x < dx + b.width / 2 ? x + 28 : x - 132, top: Math.max(6, y - 132) });
    const cote = c.width;
    const champ = (cote / 3) * (L / b.width) / 2;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cote, cote);
    ctx.drawImage(lue.toile, p[0] - champ / 2, p[1] - champ / 2, champ, champ, 0, 0, cote, cote);
    ctx.strokeStyle = colors.or;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cote / 2 - 18, cote / 2);
    ctx.lineTo(cote / 2 + 18, cote / 2);
    ctx.moveTo(cote / 2, cote / 2 - 18);
    ctx.lineTo(cote / 2, cote / 2 + 18);
    ctx.stroke();
  }
  function deplacer(i: number, p: Point) {
    const suivants = coins.map((c, k) => (k === i ? p : c)) as Coins;
    poser(suivants);
    dessinerLoupe(p);
  }

  const r = Math.max(taille.l, taille.h) / 30;
  const ech = taille.l / L;
  const p = coins.map((c) => [c[0] * ech, c[1] * ech] as Point);

  return (
    <div className="relative mt-3 overflow-hidden rounded-[16px]" style={{ backgroundColor: voile(colors.ink, 0.92), touchAction: "none", userSelect: "none" }}>
      <canvas ref={toile} className="mx-auto block max-h-[46svh] w-auto max-w-full" />
      <svg
        className="absolute inset-0 m-auto h-full w-full"
        viewBox={`0 0 ${taille.l} ${taille.h}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ overflow: "visible" }}
        aria-label="Les quatre coins du ticket, à poser du doigt"
        onPointerMove={(e) => {
          if (tenu < 0) return;
          deplacer(tenu, versPhoto(e));
        }}
        onPointerUp={() => {
          setTenu(-1);
          setLoupeIci(null);
        }}
        onPointerCancel={() => {
          setTenu(-1);
          setLoupeIci(null);
        }}
      >
        <polygon points={p.map((q) => q.join(",")).join(" ")} fill={voile(colors.or, 0.18)} stroke={colors.or} strokeWidth={r / 3.2} strokeLinejoin="round" />
        {p.map((q, i) => (
          <g
            key={i}
            role="slider"
            tabIndex={0}
            aria-label={`Coin ${NOMS[i]}`}
            aria-valuetext={`${Math.round((coins[i][0] / L) * 100)} %, ${Math.round((coins[i][1] / H) * 100)} %`}
            style={{ cursor: "grab" }}
            onPointerDown={(e) => {
              (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(e.pointerId);
              setTenu(i);
              dessinerLoupe(coins[i]);
              e.preventDefault();
            }}
            onKeyDown={(e) => {
              const pas = (4 / taille.l) * L;
              const d: Record<string, Point> = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] };
              const v = d[e.key];
              if (!v) return;
              e.preventDefault();
              deplacer(i, [Math.max(0, Math.min(L, coins[i][0] + v[0])), Math.max(0, Math.min(H, coins[i][1] + v[1]))]);
            }}
            data-atlas={`coin-${i}`}
          >
            <circle cx={q[0]} cy={q[1]} r={r * 2} fill="transparent" />
            <circle cx={q[0]} cy={q[1]} r={r} fill={voile(colors.ink, 0.38)} stroke={colors.card} strokeWidth={r / 3.4} />
          </g>
        ))}
      </svg>
      {/* La loupe, au dessus du doigt. */}
      <canvas
        ref={loupe}
        width={208}
        height={208}
        aria-hidden="true"
        className="pointer-events-none absolute h-[104px] w-[104px] rounded-full transition-opacity duration-150"
        style={{
          opacity: tenu >= 0 && loupeIci ? 1 : 0,
          left: loupeIci?.left ?? 0,
          top: loupeIci?.top ?? 0,
          backgroundColor: voile(colors.ink, 0.92),
          boxShadow: `0 6px 18px -4px ${voile(colors.ink, 0.55)}, inset 0 0 0 3px ${colors.card}`,
        }}
      />
    </div>
  );
}
