"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { recalerSurLaBase } from "@/lib/recaler-sur-la-base";

/**
 * Un état semé par le serveur, qui SUIT le serveur (17 décembre 2026).
 *
 * Un écran qui laisse taper sans attendre garde ses valeurs à lui. Semé une
 * fois, cet état ignorait chaque rendu neuf : ce qui s'écrivait ailleurs,
 * devis ouvert, ne paraissait qu'au rechargement, et la case touchée le
 * réécrivait avec l'ancienne valeur. Ici, chaque rendu neuf se recale par la
 * règle à trois termes (`recalerSurLaBase`) : ce qui a changé au serveur
 * entre, ce que le doigt a écrit reste.
 *
 * Le rendu neuf se reconnaît à l'identité de la valeur reçue : chaque rendu du
 * serveur en bâtit une neuve. L'état se recale PENDANT le rendu, le geste que
 * React documente pour suivre une valeur reçue, sans repeindre deux fois.
 *
 * `depart` bâtit l'état d'ouverture (la ligne ouverte d'avance, par exemple) ;
 * `recaler` remplace la règle quand l'écran garde une liste par identifiant
 * (`recalerLesLignes`). Tous deux sont lus au rendu même : une règle qui
 * dépend d'un autre état le lit à jour.
 */
export function useSuitLeServeur<T>(
  duServeur: T,
  options: { depart?: (duServeur: T) => T; recaler?: (avant: T, apres: T, ecran: T) => T } = {}
): [T, Dispatch<SetStateAction<T>>] {
  const { depart, recaler = recalerSurLaBase } = options;
  const [valeur, setValeur] = useState<T>(() => (depart ? depart(duServeur) : duServeur));
  const [rendu, setRendu] = useState(duServeur);
  if (rendu !== duServeur) {
    setRendu(duServeur);
    setValeur((ecran) => recaler(rendu, duServeur, ecran));
  }
  return [valeur, setValeur];
}
