"use client";

import { useEffect, useState } from "react";
import { familleDe, SURLIGNEUR } from "@/lib/mise-en-forme";
import type { StyleDuTexte } from "@/lib/places-du-papier";
import { composerLeTexte, enChemin, EPAISSEUR_SOULIGNE, TEXTE_VIDE, type Point, type TexteCompose } from "@/lib/texte-de-la-page";
import { useSurLeClient } from "@/lib/use-sur-le-client";

/**
 * LE TEXTE ENCADRÉ, À L'ÉCRAN — lot 3 de sa planche du 8 décembre 2026.
 *
 * **Les mêmes polices que le PDF, mesurées lettre par lettre.** Chaque fichier
 * vient de `/api/polices`, celui que le PDF embarque ; la chasse d'une lettre
 * se lit sur une toile, sans crénage, comme `fontkit` la lit pour le papier.
 * La composition (`composerLeTexte`) est la même des deux côtés : la boîte que
 * le doigt prend ici est celle qui pousse l'en-tête du devis.
 *
 * La police « du document » (famille vide) est sa typographie quand il en a
 * choisi une ; sinon Helvetica, que le papier écrit et que l'écran n'a pas :
 * Arimo en est la jumelle, lettre pour lettre de la même chasse.
 */

/** Les fichiers de la typographie de ses documents, ou `null` : Helvetica. */
export type FichiersDuDocument = { normal: string; gras: string } | null;

const JUMELLE_D_HELVETICA = { normal: "arimo-400.ttf", gras: "arimo-700.ttf" };

/** Le fichier qui écrit ce texte : sa famille, sa graisse. */
export function fichierDuTexte(style: Pick<StyleDuTexte, "famille" | "gras">, document: FichiersDuDocument): string {
  const f = familleDe(style.famille);
  const fichiers = f ? { normal: `${f.fichier}-400.ttf`, gras: `${f.fichier}-700.ttf` } : (document ?? JUMELLE_D_HELVETICA);
  return style.gras ? fichiers.gras : fichiers.normal;
}

/**
 * Le nom sous lequel l'écran déclare ce fichier. Un nom par fichier, gras
 * compris : le navigateur n'a pas à inventer un gras, il a le vrai.
 */
export function pileDuFichier(fichier: string): string {
  return `"cause-${fichier.replace(/\.ttf$/, "")}", Helvetica, Arial, sans-serif`;
}

const chargements = new Map<string, Promise<void>>();
const pretes = new Set<string>();

/**
 * Charge un fichier une fois pour toutes. **Un fichier qui ne vient pas se
 * dit** : le texte s'écrit alors dans la police de secours, et la boîte se
 * mesure sur elle, pour que ce qu'il voit et ce qu'il prend restent la même
 * chose.
 */
function charger(fichier: string): Promise<void> {
  let enCours = chargements.get(fichier);
  if (!enCours) {
    const face = new FontFace(`cause-${fichier.replace(/\.ttf$/, "")}`, `url(/api/polices/${encodeURIComponent(fichier)})`);
    enCours = face.load().then(
      (chargee) => {
        document.fonts.add(chargee);
        pretes.add(fichier);
      },
      (err: unknown) => {
        console.warn("Police du texte encadré introuvable : il s'écrit dans celle de secours", {
          fichier,
          erreur: err instanceof Error ? err.message : String(err),
        });
      }
    );
    chargements.set(fichier, enCours);
  }
  return enCours;
}

/**
 * Redessine quand un des fichiers arrive, ou qu'on sait qu'il ne viendra pas :
 * ce qui s'est mesuré avant l'était dans la police de secours. Ce qui est prêt
 * se lit dans `pretes` ; l'état ne sert qu'à provoquer ce second dessin. Ses
 * textes n'ont pas tous la même police : un seul crochet pour tous.
 */
export function useFichiersPrets(fichiers: readonly string[]): void {
  const [, setArrives] = useState(0);
  const attendus = [...new Set(fichiers)].filter((f) => !pretes.has(f)).sort().join("\n");
  useEffect(() => {
    if (!attendus) return;
    let abandonne = false;
    for (const f of attendus.split("\n")) charger(f).then(() => !abandonne && setArrives((n) => n + 1));
    return () => {
      abandonne = true;
    };
  }, [attendus]);
}

/** Une promesse qui tient quand le fichier est là, pour un geste qui doit mesurer après. */
export function quandPret(fichier: string): Promise<void> {
  return charger(fichier);
}

let toile: CanvasRenderingContext2D | null = null;
const chasses = new Map<string, number>();

/** La chasse d'une lettre, en cadratins, gardée une fois la police arrivée. */
function chasse(fichier: string, c: string): number {
  const cle = `${fichier}\u0000${c}`;
  const connue = chasses.get(cle);
  if (connue !== undefined) return connue;
  toile ??= document.createElement("canvas").getContext("2d");
  // Tout navigateur de téléphone a sa toile : sans elle, rien ne se mesure, et
  // une chasse inventée poserait le texte ailleurs que sur le devis.
  if (!toile) throw new Error("La toile du navigateur ne mesure pas le texte.");
  toile.font = `100px ${pileDuFichier(fichier)}`;
  const w = toile.measureText(c).width / 100;
  // Avant que la police arrive, la mesure est celle du secours : elle ne se garde pas.
  if (pretes.has(fichier)) chasses.set(cle, w);
  return w;
}

export type TexteALEcran = { compose: TexteCompose; fichier: string; vide: boolean };

/**
 * Le texte composé pour l'écran. Vide, il montre « Votre texte », pâli : de
 * quoi le prendre du doigt. Le papier, lui, ne pose rien.
 */
export function composerALEcran(style: StyleDuTexte, document: FichiersDuDocument): TexteALEcran {
  const fichier = fichierDuTexte(style, document);
  const vide = !style.valeur.trim();
  return { compose: composerLeTexte(vide ? TEXTE_VIDE : style.valeur, style, (c) => chasse(fichier, c)), fichier, vide };
}

/**
 * Ses textes composés pour l'écran, chacun dans la police qu'il charge, dans
 * leur ordre ; `null` au rendu du serveur.
 *
 * **Le serveur ne compose rien** (17 décembre 2026) : la chasse d'une lettre
 * se lit sur la toile du navigateur, et le serveur n'en a pas. Composé pendant
 * son rendu, le texte levait « document is not defined » à chaque ouverture
 * de L'allure et de « Placer sur la page » dès qu'un texte y était posé, et
 * le téléphone refaisait l'écran seul. Il apparaît au premier rendu du
 * navigateur (`useSurLeClient`).
 */
export function useTextesALEcran(styles: readonly StyleDuTexte[], document: FichiersDuDocument): TexteALEcran[] | null {
  useFichiersPrets(styles.map((s) => fichierDuTexte(s, document)));
  const surLeClient = useSurLeClient();
  return surLeClient ? styles.map((s) => composerALEcran(s, document)) : null;
}

/** L'échelle du dessin : à un pixel par cadratin, un navigateur arrondit mal. */
const E = 40;
const aE = (points: Point[]) => points.map((p) => ({ x: p.x * E, y: p.y * E }));

/**
 * Le texte dessiné dans sa boîte : le SVG la remplit, et sa `viewBox` est la
 * mesure même. Ce qui est peint et la boîte ne peuvent pas diverger.
 */
export function TexteDessine({ style, ecrit }: { style: StyleDuTexte; ecrit: TexteALEcran }) {
  const u = ecrit.compose.mesure;
  const pile = pileDuFichier(ecrit.fichier);
  return (
    <svg
      aria-hidden
      viewBox={`${u.x0 * E} ${u.y0 * E} ${u.w * E} ${u.h * E}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute left-0 top-0 h-full w-full overflow-visible"
      style={{ opacity: ecrit.vide ? 0.35 : 1 }}
    >
      {ecrit.compose.lignes.map((l, i) => (
        <g key={i}>
          {style.surligne && l.fond && <path d={enChemin(aE(l.fond), true)} fill={SURLIGNEUR.hexa} fillOpacity={SURLIGNEUR.opacite} />}
          {l.lettres.map((lettre, k) => (
            <text
              key={k}
              transform={`translate(${lettre.x * E} ${lettre.y * E}) rotate(${(lettre.angle * 180) / Math.PI})`}
              fill={style.couleur}
              style={{
                fontFamily: pile,
                fontSize: E,
                fontWeight: 400,
                fontStyle: style.italique ? "italic" : "normal",
                whiteSpace: "pre",
                letterSpacing: 0,
                fontKerning: "none",
              }}
            >
              {lettre.c}
            </text>
          ))}
          {style.souligne && l.sous && (
            <path d={enChemin(aE(l.sous), false)} fill="none" stroke={style.couleur} strokeWidth={EPAISSEUR_SOULIGNE * E} />
          )}
        </g>
      ))}
    </svg>
  );
}
