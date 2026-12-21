"use client";

import { useEffect, useRef, useState } from "react";
import BottomSheet from "@/components/atlas/BottomSheet";
import PrimaryButton from "@/components/atlas/PrimaryButton";
import { colors, font, voile } from "@/lib/design-tokens";
import type { AvisSurLaPhoto, Coins, Point } from "@/lib/redresser-ticket";
import { ACCEPT_PHOTOS_OU_PDF } from "@/lib/exif";
import { aiguillerLaPhoto, ticketSurSesCoins, type PhotoAiguillee, type PhotoDuTicket, type PhotoLue } from "./nettoyer-photo";
import ViseurDuTicket from "./ViseurDuTicket";

/**
 * LA PRISE D'UN TICKET : ses choix du 29 novembre 2026 sur sa planche
 * (`appli/soignee/ticket-coins-au-doigt.html`) : *« oui pour les coins, oui
 * pour floue »*, puis ceux du 21 décembre 2026 sur celle du scan automatique
 * (`appli/soignee/ticket-scan-automatique.html`).
 *
 *   · « Scanner un ticket » propose **« Scan automatique »** ou **« Photo ou
 *     fichier »**, le menu du téléphone d'avant : une page web ne peut rien
 *     ajouter à ce menu. Le viseur (`ViseurDuTicket.tsx`) se déclenche seul.
 *   · Sûr de lui, le téléphone montre « Le ticket gardé » : il valide et ça
 *     part (*« quand le tel est sûr de lui je veux qu'il ouvre quand même et si
 *     ça va à l'utilisateur il valide et ça part »*, 21 décembre). Le ticket
 *     montré est celui qu'il a trouvé ; les coins ne se reprennent qu'à la
 *     demande (*« si le scan l'a pris correctement il faut pas qu'il se dégrade
 *     volontairement pour que l'on corrige au doigt »*).
 *   · S'il doute, une feuille montre la photo et ses quatre coins : il les pose
 *     du doigt, une loupe montre ce qui est sous le doigt (le doigt cache le
 *     coin qu'il déplace), puis il garde le ticket.
 *   · Une photo floue, ou un ticket trop loin, se dit À LA PRISE DE VUE, avec
 *     « Reprendre la photo » : c'est le seul moment où le ticket est encore en
 *     main. La feuille de l'achat ne le dit plus.
 *
 * La facture faite hors de Cause, jointe à une ligne du relevé, passe par la
 * même prise depuis le 21 décembre 2026 (sa réponse « 1 oui » : sûr de lui, le
 * téléphone la montre aussi) : mêmes feuilles, ses mots à elle, et le menu du
 * téléphone directement (`choisir`), comme avant.
 *
 * Le calcul est `src/lib/redresser-ticket.ts`, le même que la planche : tout se
 * fait dans le téléphone, aucun jeton d'IA.
 */

type Etape =
  | { e: "choix" }
  | { e: "coins"; lue: PhotoLue; coins: Coins }
  | { e: "garde"; lue: PhotoLue; coins: Coins; apercu: HTMLCanvasElement | null; nette: File | null; avis: AvisSurLaPhoto | null }
  | { e: "floue"; lue: PhotoLue; coins: Coins | null; nette: File | null; avis: AvisSurLaPhoto };

const NOMS = ["haut gauche", "haut droit", "bas droit", "bas gauche"];

/** Le papier que la prise photographie. */
export type Papier = "ticket" | "facture";

/** Les mots de chaque papier : la feuille est la même, seul son nom change. */
const MOTS: Record<Papier, { garde: string; garder: string; coins: string; loin: string; approcher: string; entree: string }> = {
  ticket: {
    garde: "Le ticket gardé",
    garder: "Garder ce ticket",
    coins: "du ticket",
    loin: "Ticket trop loin",
    approcher: "Approchez le téléphone, ou prenez un long ticket en deux fois.",
    entree: "photo-du-ticket-entree",
  },
  facture: {
    garde: "La facture gardée",
    garder: "Garder cette facture",
    coins: "de la facture",
    loin: "Facture trop loin",
    approcher: "Approchez le téléphone.",
    entree: "fichier-facture-hors-atlas",
  },
};

/**
 * `ouvrir()` propose le choix, `choisir()` ouvre directement le menu du
 * téléphone ; tous deux depuis l'appui même : un navigateur n'ouvre ce menu
 * qu'au doigt. `envoyer` reçoit ce qui part au serveur ; rien ne part quand il
 * ferme une feuille ou reprend la photo. `lit` : la photo choisie est en train
 * d'être lue, avant toute feuille.
 */
export function usePriseDuTicket(
  envoyer: (photo: PhotoDuTicket) => void,
  papier: Papier
): { ouvrir: () => void; choisir: () => void; lit: boolean; feuille: React.ReactNode } {
  const mots = MOTS[papier];
  const [etape, setEtape] = useState<Etape | null>(null);
  const [viseur, setViseur] = useState(false);
  const [lit, setLit] = useState(false);
  const entree = useRef<HTMLInputElement>(null);
  /** D'où vient la photo : « Reprendre la photo » y ramène. */
  const origine = useRef<"scan" | "photo">("photo");

  const finir = (photo: PhotoDuTicket | null) => {
    setEtape(null);
    if (photo) envoyer(photo);
  };

  function montrer(a: PhotoAiguillee) {
    if (a.e === "telle-quelle") return finir(a.photo);
    if (a.e === "sure") return setEtape({ e: "garde", lue: a.lue, coins: a.coins, apercu: a.apercu, nette: a.nette, avis: null });
    if (a.e === "floue") return setEtape({ e: "floue", lue: a.lue, coins: a.coins, nette: a.nette, avis: a.avis });
    setEtape({ e: "coins", lue: a.lue, coins: a.coins });
  }

  async function lire(fichier: File) {
    setLit(true);
    // Une lecture qui lève (la mémoire du téléphone, un fichier abîmé) ne
    // laisse pas le bouton sur « Envoi… » : l'erreur remonte telle quelle.
    try {
      montrer(await aiguillerLaPhoto(fichier));
    } finally {
      setLit(false);
    }
  }

  function photoOuFichier() {
    origine.current = "photo";
    setViseur(false);
    entree.current?.click();
  }

  function scanAutomatique() {
    origine.current = "scan";
    setViseur(true);
  }

  /** « Reprendre la photo » : le viseur après un scan, le menu du téléphone sinon. */
  function reprendre() {
    if (origine.current === "scan") scanAutomatique();
    else photoOuFichier();
  }

  async function garder(lue: PhotoLue, coins: Coins) {
    const n = await ticketSurSesCoins(lue, coins);
    setEtape({ e: "garde", lue, coins, apercu: n.apercu, nette: n.nette, avis: n.avis });
  }

  const feuille = (
    <>
      {/* **Sans `capture`.** L'attribut forcerait l'appareil photo et retirerait
          l'accès à la photothèque : un ticket déjà photographié la veille
          deviendrait inatteignable. Sans lui, le téléphone propose les deux,
          même arbitrage que la pellicule des chantiers (`ARCHITECTURE.md` §60).
          Et « Fichiers » pour une facture reçue en PDF (8 décembre 2026). */}
      <input
        ref={entree}
        type="file"
        accept={ACCEPT_PHOTOS_OU_PDF}
        className="hidden"
        data-atlas={mots.entree}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void lire(f);
        }}
      />
      {viseur && (
        <ViseurDuTicket
          pris={(a) => {
            setViseur(false);
            montrer(a);
          }}
          fermer={() => setViseur(false)}
          photoOuFichier={photoOuFichier}
        />
      )}
      <BottomSheet open={etape !== null} onBackdropClick={() => finir(null)}>
        {etape?.e === "choix" && (
          <div className="grid gap-1" data-atlas="feuille-choix-du-scan">
            <PrimaryButton
              pleineLargeur
              onClick={() => {
                setEtape(null);
                scanAutomatique();
              }}
              repere="scan-automatique"
            >
              Scan automatique
            </PrimaryButton>
            <button
              type="button"
              onClick={() => {
                setEtape(null);
                photoOuFichier();
              }}
              className="min-h-[48px] text-[16px] font-semibold"
              style={{ color: colors.orTexte }}
              data-atlas="photo-ou-fichier"
            >
              Photo ou fichier
            </button>
          </div>
        )}

        {etape?.e === "coins" && (
          <div data-atlas="feuille-coins-du-ticket">
            <h2 className="text-[26px] leading-[1.15]" style={{ fontFamily: font.display }}>
              Les quatre coins
            </h2>
            <p className="mt-1 text-[15.5px] leading-[1.4]" style={{ color: colors.ink }}>
              Posez chaque rond sur un coin {mots.coins}.
            </p>
            <CoinsAuDoigt lue={etape.lue} coins={etape.coins} poser={(coins) => setEtape({ ...etape, coins })} papier={mots.coins} />
            <div className="mt-4 grid gap-1">
              <PrimaryButton pleineLargeur onClick={() => void garder(etape.lue, etape.coins)} repere="garder-ce-ticket">
                {mots.garder}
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
              {mots.garde}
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
              {etape.avis === "floue" ? "Photo floue" : mots.loin}
            </h2>
            <p className="mt-2 rounded-[14px] px-3.5 py-2.5 text-[15px] leading-[1.4]" style={{ backgroundColor: colors.carteAmbreFond, color: colors.carteAmbreTexte }} role="status">
              {etape.avis === "floue" ? "Le texte ne se lira pas mieux. Reprenez-la sans bouger, avec plus de lumière." : mots.approcher}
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
    </>
  );

  return { ouvrir: () => setEtape({ e: "choix" }), choisir: photoOuFichier, lit, feuille };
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
function CoinsAuDoigt({ lue, coins, poser, papier }: { lue: PhotoLue; coins: Coins; poser: (c: Coins) => void; papier: string }) {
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
        aria-label={`Les quatre coins ${papier}, à poser du doigt`}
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
