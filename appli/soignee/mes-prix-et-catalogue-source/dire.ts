/**
 * Ce qu'un geste qui quitte l'écran ferait dans l'appli, dit en une ligne
 * (`CLAUDE.md` §3 bis, 2 quater : aucun bouton muet sur une planche).
 */
import { useSyncExternalStore } from "react";

let phrase: string | null = null;
let minuteur: ReturnType<typeof setTimeout> | undefined;
const abonnes = new Set<() => void>();

export function dire(p: string) {
  phrase = p;
  abonnes.forEach((f) => f());
  clearTimeout(minuteur);
  minuteur = setTimeout(() => {
    phrase = null;
    abonnes.forEach((f) => f());
  }, 2600);
}

export function usePhrase(): string | null {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => phrase,
    () => phrase
  );
}

const NOMS: Record<string, string> = {
  "/reglages/tarifs": "Mes tarifs",
  "/reglages/prix/mesures": "Mes mesures",
  "/reglages/prix": "Mes prix",
  "/catalogue": "Le catalogue",
  "/reglages": "les Réglages",
  "/": "l'accueil",
  "/planning": "le Planning",
  "/termines": "Terminés",
  "/paysage": "Paysage",
  "/chantiers": "Chantiers",
};

export function direLAdresse(href: string) {
  const nom = NOMS[href] ?? Object.entries(NOMS).find(([a]) => a !== "/" && href.startsWith(a))?.[1];
  dire(nom ? `Dans l'appli, ce geste ouvre ${nom}.` : "Dans l'appli, ce geste ouvre un autre écran.");
}
