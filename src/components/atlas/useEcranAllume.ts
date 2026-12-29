"use client";

import { useEffect } from "react";

/**
 * **L'écran reste allumé tant qu'il dicte** — sa panne du 28 décembre 2026 :
 * *« mon téléphone s'est mis en veille parce que je n'ai pas touché l'écran
 * pendant la dictée »*. Il parle sans toucher le téléphone, et la veille coupe
 * le micro au milieu de ce qu'il dit.
 *
 * Écrit une fois pour les quatre micros de l'appli (l'anneau et la dictée d'une
 * idée par `magnetophone.ts`, le micro du devis, celui des coordonnées, celui de
 * l'assistant). Le système rend ce verrou de lui-même dès que la page passe
 * derrière ; il se reprend à son retour. Un navigateur qui ne le connaît pas, ou
 * qui le refuse (batterie faible), laisse la veille faire : chaque micro sait
 * alors ce qu'il fait d'un enregistrement coupé.
 */
export function useEcranAllume(actif: boolean): void {
  useEffect(() => {
    if (!actif) return;
    let verrou: WakeLockSentinel | null = null;
    let fini = false;
    const prendre = () => {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      navigator.wakeLock.request("screen").then(
        (v) => {
          if (fini) void v.release();
          else verrou = v;
        },
        // Refusé : l'écran suit ses réglages, rien d'autre ne change.
        () => undefined
      );
    };
    prendre();
    document.addEventListener("visibilitychange", prendre);
    return () => {
      fini = true;
      document.removeEventListener("visibilitychange", prendre);
      void verrou?.release();
    };
  }, [actif]);
}
