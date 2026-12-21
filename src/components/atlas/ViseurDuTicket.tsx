"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { colors, surPhoto, surPlein, voile } from "@/lib/design-tokens";
import { DETECTION, trouverLeTicket, type Point } from "@/lib/redresser-ticket";
import { SUIVI_VIERGE, jugerUneImage, priseGardee, priseJetee, type IndiceDuViseur } from "@/lib/viseur-du-ticket";
import { aiguillerLaPhoto, type PhotoAiguillee } from "./nettoyer-photo";

/**
 * LE VISEUR DU SCAN AUTOMATIQUE : l'appareil photo ouvert DANS Cause, qui
 * trouve le ticket en direct et se déclenche seul quand il est net, assez grand
 * et tenu immobile. Sa planche du 21 décembre 2026
 * (`appli/soignee/ticket-scan-automatique.html`).
 *
 * Quand se déclencher est une règle pure (`src/lib/viseur-du-ticket.ts`) ; ce
 * qu'on fait de la photo prise est l'aiguillage de toute photo de ticket
 * (`aiguillerLaPhoto`). Une prise automatique qui n'est pas `sure` n'est jamais
 * montrée : le viseur attend l'image suivante. Le déclencheur à la main, lui,
 * rend ce qu'il a pris, floue ou douteuse, aux feuilles de la prise.
 *
 * Monté, il allume la caméra ; démonté, il l'éteint.
 */

/** Une image cherchée toutes les 120 ms au plus : environ huit par seconde. */
const CADENCE_MS = 120;

export default function ViseurDuTicket({
  pris,
  fermer,
  photoOuFichier,
}: {
  /** La photo prise et aiguillée : le viseur se referme. */
  pris: (photo: PhotoAiguillee) => void;
  fermer: () => void;
  /** Sans appareil photo (refusé, absent) : la prise d'avant, à l'appui. */
  photoOuFichier: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const contour = useRef<SVGPolygonElement>(null);
  const eclair = useRef<HTMLDivElement>(null);
  const [indice, setIndice] = useState<IndiceDuViseur | null>(null);
  const [progression, setProgression] = useState(0);
  const [sur, setSur] = useState(false);
  const [sansCamera, setSansCamera] = useState(false);
  /** Le déclic à la main, branché par la boucle de la caméra. */
  const declencher = useRef<(automatique: boolean) => void>(() => undefined);
  /** Ce que le viseur rend : relu à chaque appel, la caméra ne redémarre pas quand l'écran change. */
  const rendre = useRef({ pris, fermer });
  useEffect(() => {
    rendre.current = { pris, fermer };
  });

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let flux: MediaStream | null = null;
    let fini = false;
    let minuteur = 0;
    let peinture = 0;
    let suivi = SUIVI_VIERGE;
    let occupe = false;
    /** La main a voulu la prise en cours : appuyer pendant un essai automatique en compte. */
    let aLaMain = false;
    /** Les coins trouvés, en pixels de la caméra ; ceux qu'on montre glissent vers eux. */
    let cibles: Point[] | null = null;
    let montres: Point[] | null = null;
    const analyse = document.createElement("canvas");
    const ctx = analyse.getContext("2d", { willReadFrequently: true });

    async function allumer() {
      try {
        // `ideal` ne refuse jamais : le téléphone donne ce qu'il a de plus fin,
        // jusqu'à la 4K.
        flux = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } },
        });
        if (fini || !v) return eteindre();
        v.srcObject = flux;
        await v.play();
      } catch (e) {
        // Refusée, absente, ou une page hors HTTPS (`mediaDevices` n'y existe
        // pas) : le viseur le dit, et propose la prise d'avant.
        console.warn("[viseur du ticket] pas de caméra :", e instanceof Error ? e.name : e);
        eteindre();
        setSansCamera(true);
        return;
      }
      chercher();
      peinture = requestAnimationFrame(peindre);
    }

    function eteindre() {
      clearTimeout(minuteur);
      cancelAnimationFrame(peinture);
      flux?.getTracks().forEach((t) => t.stop());
      flux = null;
    }

    // Une recherche par image, à la cadence de `CADENCE_MS`. Pendant une prise
    // elle s'arrête : c'est la prise qui la relance si elle ne garde rien.
    function chercher() {
      if (fini || !v || !ctx || occupe) return;
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      if (!vw || !vh) {
        // La vidéo joue sans encore connaître sa taille : sa première image la donne.
        v.addEventListener("loadeddata", chercher, { once: true });
        return;
      }
      const e = DETECTION / Math.max(vw, vh);
      const aw = Math.round(vw * e);
      const ah = Math.round(vh * e);
      if (analyse.width !== aw) analyse.width = aw;
      if (analyse.height !== ah) analyse.height = ah;
      const debut = performance.now();
      ctx.drawImage(v, 0, 0, aw, ah);
      const px = ctx.getImageData(0, 0, aw, ah);
      const trouve = trouverLeTicket({ data: px.data, largeur: aw, hauteur: ah });
      const maintenant = performance.now();
      const j = jugerUneImage(suivi, trouve, { largeur: aw, hauteur: ah }, vw / aw, maintenant);
      suivi = j.suivi;
      cibles = trouve ? trouve.coins.map(([x, y]): Point => [x * (vw / aw), y * (vh / ah)]) : null;
      setSur(Boolean(trouve?.sur));
      setIndice(j.indice);
      setProgression(j.progression);
      if (j.declencher) return void prendre(true);
      minuteur = window.setTimeout(chercher, Math.max(40, CADENCE_MS - (maintenant - debut)));
    }

    // Le contour suit le ticket en douceur : il glisse vers la dernière
    // position trouvée au lieu de sauter d'une image à l'autre. La vidéo
    // remplit l'écran en débordant (`object-cover`), d'où l'échelle et le
    // décalage.
    function peindre() {
      const s = scene.current;
      const c = contour.current;
      if (fini || !v || !s || !c) return;
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      const W = s.clientWidth;
      const H = s.clientHeight;
      c.ownerSVGElement?.setAttribute("viewBox", `0 0 ${W} ${H}`);
      if (vw && vh && cibles && !occupe) {
        const k = Math.max(W / vw, H / vh);
        const ecran = cibles.map(([x, y]): Point => [x * k + (W - vw * k) / 2, y * k + (H - vh * k) / 2]);
        montres = montres ? montres.map((m, i): Point => [m[0] + (ecran[i]![0] - m[0]) * 0.45, m[1] + (ecran[i]![1] - m[1]) * 0.45]) : ecran;
        c.setAttribute("points", montres.map((p) => p.join(",")).join(" "));
      } else if (!cibles) {
        montres = null;
        c.setAttribute("points", "");
      }
      peinture = requestAnimationFrame(peindre);
    }

    async function prendre(automatique: boolean) {
      if (occupe) {
        if (!automatique) aLaMain = true;
        return;
      }
      if (!v || !v.videoWidth) return;
      occupe = true;
      aLaMain = !automatique;
      let rendue = false;
      try {
        // L'image entière de la caméra : la lecture de la photo la borne elle-même.
        const toile = document.createElement("canvas");
        toile.width = v.videoWidth;
        toile.height = v.videoHeight;
        toile.getContext("2d")?.drawImage(v, 0, 0);
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          eclair.current?.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 380, easing: "ease-out" });
        }
        const image = await new Promise<Blob | null>((ok) => toile.toBlob(ok, "image/jpeg", 0.92));
        const photo = image ? await aiguillerLaPhoto(new File([image], "ticket.jpg", { type: "image/jpeg" })) : null;
        if (fini) return;
        if (!photo || !priseGardee(photo.e, aLaMain)) {
          suivi = priseJetee(suivi, photo?.e === "floue", performance.now());
          return;
        }
        rendue = true;
        rendre.current.pris(photo);
      } finally {
        // Rien de gardé, ou une lecture qui a levé : la recherche reprend, le
        // viseur ne reste pas figé ; l'erreur, elle, remonte telle quelle.
        if (!rendue && !fini) {
          occupe = false;
          clearTimeout(minuteur);
          chercher();
        }
      }
    }

    declencher.current = (automatique) => void prendre(automatique);
    // Le téléphone mis de côté coupe la caméra : le viseur se referme.
    const cacher = () => {
      if (document.hidden) rendre.current.fermer();
    };
    document.addEventListener("visibilitychange", cacher);
    void allumer();
    return () => {
      fini = true;
      document.removeEventListener("visibilitychange", cacher);
      eteindre();
    };
  }, []);

  // Le défilement de la page s'arrête sous le viseur.
  useEffect(() => {
    const avant = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = avant;
    };
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-label="Scan automatique"
      data-atlas="viseur-du-ticket"
      className="fixed inset-0 z-50 mx-auto max-w-[520px] select-none overflow-hidden"
      style={{ backgroundColor: colors.ink }}
    >
      <div ref={scene} className="absolute inset-0">
        <video ref={video} autoPlay muted playsInline className="absolute inset-0 h-full w-full object-cover" />
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <polygon
            ref={contour}
            points=""
            fill={sur ? voile(colors.or, 0.18) : voile(surPhoto.trait, 0.06)}
            stroke={sur ? colors.or : surPhoto.trait}
            strokeWidth={sur ? 3.5 : 2.5}
            strokeDasharray={sur ? undefined : "8 7"}
            strokeLinejoin="round"
          />
        </svg>
        <div ref={eclair} className="pointer-events-none absolute inset-0 opacity-0" style={{ backgroundColor: surPhoto.trait }} />
      </div>

      <button
        type="button"
        onClick={fermer}
        aria-label="Fermer"
        data-atlas="fermer-le-viseur"
        className="absolute left-3.5 flex h-11 w-11 items-center justify-center rounded-full"
        style={{ top: "calc(env(safe-area-inset-top) + 10px)", backgroundColor: surPhoto.fond }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={surPhoto.trait} strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>

      {indice && !sansCamera && (
        <p
          role="status"
          data-atlas="indice-du-viseur"
          className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-2 text-[16px] font-semibold"
          style={{ top: "calc(env(safe-area-inset-top) + 64px)", backgroundColor: surPhoto.fond, color: surPhoto.trait }}
        >
          {indice}
        </p>
      )}

      {sansCamera ? (
        <div className="absolute inset-0 grid content-center justify-items-center gap-3 p-6 text-center" style={{ backgroundColor: colors.ink, color: surPlein }} data-atlas="viseur-sans-camera">
          <p className="text-[17px] font-semibold">Pas d&apos;accès à l&apos;appareil photo.</p>
          <button
            type="button"
            onClick={photoOuFichier}
            className="min-h-[48px] rounded-full px-5 text-[16px] font-semibold"
            style={{ backgroundColor: voile(surPlein, 0.16), color: surPlein }}
            data-atlas="viseur-photo-ou-fichier"
          >
            Photo ou fichier
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => declencher.current(false)}
          aria-label="Prendre la photo"
          data-atlas="declencheur-du-viseur"
          className="absolute left-1/2 grid h-[78px] w-[78px] -translate-x-1/2 place-items-center rounded-full"
          style={{
            bottom: "calc(env(safe-area-inset-bottom) + 22px)",
            background: `conic-gradient(${colors.or} ${progression * 360}deg, ${voile(surPhoto.trait, 0.4)} 0deg)`,
          }}
        >
          <span className="block h-16 w-16 rounded-full" style={{ backgroundColor: surPhoto.trait, boxShadow: `0 0 0 3px ${surPhoto.fond}` }} />
        </button>
      )}
    </div>,
    document.body,
  );
}
