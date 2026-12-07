"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { colors } from "@/lib/design-tokens";
import {
  SEUIL_AGRANDI,
  ZOOM_DOUBLE,
  borne,
  defilementPourGarder,
  facteurDeLaMolette,
  pointSousLeDoigt,
  souple,
} from "@/lib/zoom-du-document";

/**
 * Un document qu'on agrandit à deux doigts, sans que rien d'autre grandisse —
 * sa planche du 7 décembre 2026 (`appli/soignee/zoom-sur-la-facture.html`).
 * Les règles du geste sont dans `src/lib/zoom-du-document.ts`.
 *
 * **Le document grandit par `zoom`, pas par `transform`.** Le texte se redessine
 * à sa nouvelle taille, net, et la page défile de toute la place qu'il prend.
 * Une transformation agrandirait une image du document : flou, et une page qui
 * ne défilerait pas jusqu'à son bas.
 *
 * **Le défilement reste celui du téléphone.** Un doigt fait glisser la page
 * agrandie : de côté dans le cadre, en hauteur dans la page, avec l'élan
 * natif. Seul le pincement est lu ici, aux événements tactiles : un défilement
 * qui démarre annule les pointeurs, et le second doigt serait perdu.
 *
 * **À taille normale, le cadre est transparent** : ni `zoom`, ni largeur fixe,
 * ni défilement de côté. Une barre collante du document (l'envoi du devis)
 * colle donc comme avant ; agrandie, elle suit la feuille.
 */
/**
 * À taille normale, le document prend la largeur du cadre, comme s'il n'y
 * était pas. Remis par le geste ET posé par React : effacé au retour, il
 * laissait le document à la largeur de son texte, dix points plus étroit.
 */
const TAILLE_NORMALE = { flex: "1 1 auto", minWidth: 0 } as const;

export default function ZoomDuDocument({
  children,
  className,
  doubleToucher = false,
  onPose,
}: {
  children: ReactNode;
  /** Les classes du cadre : des marges négatives le mènent jusqu'aux bords de l'écran. */
  className?: string;
  /** Deux touches rapides agrandissent ; seulement là où rien d'autre ne se touche. */
  doubleToucher?: boolean;
  /** La taille où le document s'est posé, une fois le geste fini. */
  onPose?: (z: number) => void;
}) {
  const cadre = useRef<HTMLDivElement>(null);
  const doc = useRef<HTMLDivElement>(null);
  const z = useRef(1);
  const base = useRef(0);
  const anim = useRef(0);
  const [agrandi, setAgrandi] = useState(false);
  const surPose = useRef(onPose);
  useEffect(() => {
    surPose.current = onPose;
  }, [onPose]);

  const mesures = useCallback(() => {
    const c = cadre.current!;
    const r = c.getBoundingClientRect();
    const gauche = r.left + parseFloat(getComputedStyle(c).paddingLeft);
    return { gauche, haut: r.top, hautDansLaPage: r.top + window.scrollY };
  }, []);

  const ancre = useCallback(
    (x: number, y: number) => {
      const m = mesures();
      return { ...m, ...pointSousLeDoigt({ doigtX: x, doigtY: y, gauche: m.gauche, haut: m.haut, defileDeCote: cadre.current!.scrollLeft, z: z.current }) };
    },
    [mesures]
  );

  const poser = useCallback(
    (nz: number, a: ReturnType<typeof ancre>, x: number, y: number) => {
      const c = cadre.current!;
      const d = doc.current!;
      if (z.current === 1) base.current = d.getBoundingClientRect().width;
      z.current = nz;
      if (Math.abs(nz - 1) < 0.001) {
        z.current = 1;
        d.style.flex = TAILLE_NORMALE.flex;
        d.style.width = "";
        d.style.zoom = "";
        c.style.overflowX = "";
      } else {
        d.style.flex = "none";
        d.style.width = `${base.current}px`;
        d.style.zoom = String(nz);
        c.style.overflowX = "auto";
      }
      const v = defilementPourGarder({ ...a, z: z.current, doigtX: x, doigtY: y });
      c.scrollLeft = v.deCote;
      window.scrollTo(0, v.enHauteur);
      setAgrandi(z.current > SEUIL_AGRANDI);
    },
    []
  );

  const animer = useCallback(
    (vers: number, x: number, y: number) => {
      cancelAnimationFrame(anim.current);
      const a = ancre(x, y);
      const de = z.current;
      const fini = () => surPose.current?.(z.current);
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        poser(vers, a, x, y);
        fini();
        return;
      }
      const t0 = performance.now();
      const pas = (t: number) => {
        const p = Math.min(1, (t - t0) / 280);
        poser(de + (vers - de) * (1 - Math.pow(1 - p, 4)), a, x, y);
        if (p < 1) anim.current = requestAnimationFrame(pas);
        else fini();
      };
      anim.current = requestAnimationFrame(pas);
    },
    [ancre, poser]
  );

  useEffect(() => {
    const c = cadre.current!;
    const d = doc.current!;
    const ecart = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const milieu = (t: TouchList) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });

    let pince: { e0: number; z0: number; a: ReturnType<typeof ancre>; m: { x: number; y: number } } | null = null;
    const debut = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      cancelAnimationFrame(anim.current);
      const m = milieu(e.touches);
      pince = { e0: ecart(e.touches), z0: z.current, a: ancre(m.x, m.y), m };
    };
    const bouge = (e: TouchEvent) => {
      if (!pince || e.touches.length !== 2) return;
      // Sans quoi le navigateur ferait défiler la page sous les deux doigts.
      // Un défilement déjà parti ne se retient plus : le demander écrirait
      // seulement un avertissement.
      if (e.cancelable) e.preventDefault();
      const m = milieu(e.touches);
      pince.m = m;
      poser(souple((pince.z0 * ecart(e.touches)) / pince.e0), pince.a, m.x, m.y);
    };
    const fin = (e: TouchEvent) => {
      if (!pince || e.touches.length >= 2) return;
      const { m } = pince;
      pince = null;
      if (z.current !== borne(z.current)) animer(borne(z.current), m.x, m.y);
      else surPose.current?.(z.current);
    };

    // Deux touches rapides au même endroit, sans glisser.
    let depart: { x: number; y: number; t: number } | null = null;
    let dernier: { x: number; y: number; t: number } | null = null;
    let plusieurs = false;
    const appui = (e: PointerEvent) => {
      if (!e.isPrimary) {
        plusieurs = true;
        return;
      }
      plusieurs = false;
      depart = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    };
    const lache = (e: PointerEvent) => {
      if (!doubleToucher || !e.isPrimary || !depart || plusieurs) return;
      if (Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 10 || e.timeStamp - depart.t > 300) {
        dernier = null;
        return;
      }
      if (dernier && e.timeStamp - dernier.t < 320 && Math.hypot(e.clientX - dernier.x, e.clientY - dernier.y) < 30) {
        dernier = null;
        animer(z.current > SEUIL_AGRANDI ? 1 : ZOOM_DOUBLE, e.clientX, e.clientY);
        return;
      }
      dernier = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    };

    const molette = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      cancelAnimationFrame(anim.current);
      poser(borne(z.current * facteurDeLaMolette(e.deltaY)), ancre(e.clientX, e.clientY), e.clientX, e.clientY);
      surPose.current?.(z.current);
    };

    // **Une feuille qui monte se lit à sa taille.** Elle naît dans le document
    // (la remise, la TVA du devis) : agrandi, il l'agrandirait avec lui. Elle
    // ramène donc la page entière avant de paraître.
    const veille = new MutationObserver((changements) => {
      if (z.current === 1) return;
      const feuille = changements.some((ch) =>
        [...ch.addedNodes].some((n) => n instanceof HTMLElement && getComputedStyle(n).position === "fixed")
      );
      if (!feuille) return;
      cancelAnimationFrame(anim.current);
      const r = c.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = Math.max(r.top, 0) + 1;
      poser(1, ancre(x, y), x, y);
      surPose.current?.(1);
    });
    veille.observe(d, { childList: true, subtree: true });

    const tourne = () => {
      if (z.current === 1) return;
      d.style.width = "";
      d.style.zoom = "";
      base.current = d.getBoundingClientRect().width;
      d.style.width = `${base.current}px`;
      d.style.zoom = String(z.current);
    };

    c.addEventListener("touchstart", debut, { passive: true });
    c.addEventListener("touchmove", bouge, { passive: false });
    c.addEventListener("touchend", fin);
    c.addEventListener("touchcancel", fin);
    c.addEventListener("pointerdown", appui);
    c.addEventListener("pointerup", lache);
    c.addEventListener("wheel", molette, { passive: false });
    window.addEventListener("resize", tourne);
    return () => {
      cancelAnimationFrame(anim.current);
      veille.disconnect();
      c.removeEventListener("touchstart", debut);
      c.removeEventListener("touchmove", bouge);
      c.removeEventListener("touchend", fin);
      c.removeEventListener("touchcancel", fin);
      c.removeEventListener("pointerdown", appui);
      c.removeEventListener("pointerup", lache);
      c.removeEventListener("wheel", molette);
      window.removeEventListener("resize", tourne);
    };
  }, [ancre, animer, poser, doubleToucher]);

  return (
    <>
      <div
        ref={cadre}
        data-atlas="zoom-du-document"
        className={className}
        // `pan-x pan-y` : un doigt défile, deux doigts sont à nous. Le zoom de
        // la page entière n'a pas lieu ici, même sur un navigateur qui
        // ignorerait `maximumScale`.
        style={{ display: "flex", touchAction: "pan-x pan-y", overscrollBehaviorX: "contain" }}
      >
        <div ref={doc} data-atlas="document-zoome" style={TAILLE_NORMALE}>
          {children}
        </div>
      </div>
      {agrandi && (
        <div
          className="atlas-colonne-fixe pointer-events-none z-30 flex justify-end px-4"
          style={{ bottom: "calc(var(--atlas-barre) + 16px)" }}
        >
          <button
            type="button"
            data-atlas="page-entiere"
            onClick={() => {
              const r = cadre.current!.getBoundingClientRect();
              animer(1, r.left + r.width / 2, Math.max(r.top, 0) + 1);
            }}
            className="pointer-events-auto min-h-11 rounded-full px-5 text-[14.5px] font-semibold"
            style={{ backgroundColor: colors.ink, color: colors.cream }}
          >
            Page entière
          </button>
        </div>
      )}
    </>
  );
}
