"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { ReprisDuRegistre } from "./AuRegistre";
import { colors } from "@/lib/design-tokens";
import { siretBienForme } from "@/lib/siren";
import type { CiviliteClient } from "@/lib/civilite";
import {
  fusionnerLesRemplissages,
  laSuiteDeLaFiche,
  phraseDuRemplissage,
  type FicheDuClientProposee,
  type Remplissage,
} from "@/lib/reprise-du-registre";

/**
 * LA FICHE DU REGISTRE SOUS UN SIRET TAPÉ — celle de son entreprise dans
 * Réglages (sa planche du 4 décembre 2026), où elle se montre sous la case et
 * attend « Reprendre ces informations » ; celle d'un client sur la fiche de
 * création et « Ses coordonnées », où elle remplit les cases dès qu'elle
 * arrive (sa demande du 30 décembre 2026, `remplirDepuisLeSiret`).
 *
 * **Une seule mécanique pour les trois écrans** : quand demander, pour quels
 * chiffres, et quelle réponse jeter. Réglages en avait sa copie, qui affichait
 * une réponse arrivée après une autre frappe (relevé par la revue du
 * 28 décembre 2026). Chaque écran garde sa façon de lire le registre (`lire`)
 * et ce qu'il en écrit.
 */
/** `complete` : la suite de la fiche (son n° TVA) est arrivée, ou n'est pas attendue. */
type Etat<F, R> = { pour: string; fiche: F; reprise: R | null; complete: boolean };

/** Ce qu'un écran écrit de la fiche, et ce qui la suit (`useFicheDuClient`). */
type Remplir<F, R> = {
  aLArrivee: (fiche: F) => R;
  defaire: (fait: R) => void;
  /**
   * **La suite, plus lente, qui ne retient pas la fiche** : le n° TVA que VIES
   * met cinq à six secondes à confirmer. `neuf` ne porte que ce qu'elle
   * apporte ; `fusionner` en fait un seul remplissage, qu'« Annuler » défait.
   */
  suite?: { lire: (siret: string, fiche: F) => Promise<{ fiche: F; neuf: F } | null>; fusionner: (avant: R, apres: R) => R };
};

const chiffres = (siret: string) => siret.replace(/\D/g, "");

/**
 * La demande au registre, **pour un SIRET qu'IL tape** : l'écran l'appelle
 * depuis la case, jamais pour un numéro déjà sur la fiche ou posé par Cause.
 * Sans quoi la fiche se reproposerait à chaque ouverture de « Ses
 * coordonnées ». `lire` rend la fiche à montrer, ou `null`.
 *
 * **`remplir`, pour un client : la fiche écrit dans les cases DU MOMENT où
 * elle arrive**, pas de celui de la frappe : entre les deux, il a pu taper le
 * nom ; et sa suite, du moment où elle arrive à son tour (le n° TVA tapé
 * pendant l'attente de VIES reste). C'est pourquoi la demande part d'un effet, comme la reconnaissance
 * d'un client (`FormulaireNouveauChantier`), et que l'écriture passe par un
 * événement d'effet, qui lit l'écran tel qu'il est. Ce qu'elle a écrit se
 * garde (`reprise`) : la ligne verte le dit, `annuler` le défait, et **un autre
 * SIRET tapé le défait d'abord** : le n° TVA du premier, resté dans sa case,
 * ne serait plus vide pour le second, et partirait sur la fiche d'un autre.
 */
export function useFicheDuRegistre<F, R = true>(lire: (siret: string) => Promise<F | null>, remplir?: Remplir<F, R>) {
  const [etat, setEtat] = useState<Etat<F, R> | null>(null);
  // Les chiffres qu'il a tapés, s'ils font un SIRET. Une réponse arrivée après
  // une autre frappe est abandonnée par l'effet : elle ne s'affiche pas sous
  // un numéro qui n'est plus le sien, et n'écrit rien.
  const [tape, setTape] = useState<string | null>(null);
  const demanderAuRegistre = useEffectEvent((siret: string) => lire(siret));
  const ecrireALArrivee = useEffectEvent((fiche: F): R | null => (remplir ? remplir.aLArrivee(fiche) : null));
  const demanderLaSuite = useEffectEvent((siret: string, fiche: F) => remplir?.suite?.lire(siret, fiche) ?? null);
  // **La suite écrit dans l'écran tel qu'il est à SON arrivée**, et seulement
  // si le remplissage tient encore : après « Annuler », elle ne remet rien, et
  // la fiche entière se garde pour les mêmes chiffres retapés.
  const ecrireLaSuite = useEffectEvent((pour: string, suite: { fiche: F; neuf: F } | null) => {
    if (etat?.pour !== pour) return;
    if (!suite) return setEtat({ ...etat, complete: true });
    const fait = etat.reprise && remplir?.suite ? remplir.suite.fusionner(etat.reprise, remplir.aLArrivee(suite.neuf)) : etat.reprise;
    setEtat({ pour, fiche: suite.fiche, reprise: fait, complete: true });
  });

  useEffect(() => {
    if (tape === null) return;
    let abandonne = false;
    demanderAuRegistre(tape).then(
      (fiche) => {
        if (abandonne || !fiche) return;
        const suite = demanderLaSuite(tape, fiche);
        setEtat({ pour: tape, fiche, reprise: ecrireALArrivee(fiche), complete: suite === null });
        suite?.then(
          (arrivee) => {
            if (!abandonne) ecrireLaSuite(tape, arrivee);
          },
          // Seul le réseau du téléphone peut manquer ici (le serveur rend
          // « rien » pour un VIES en panne) : la case du n° TVA reste ce
          // qu'elle est, et `complete` reste faux, pour que les mêmes
          // chiffres retapés redemandent la fiche entière.
          () => undefined
        );
      },
      // **Le registre en panne, le serveur le journalise** (`demanderAuRegistre`,
      // `contactALAnnuaire`) ; ici, seul le réseau du
      // téléphone peut manquer. La fiche n'est qu'un confort : aucune alerte,
      // et la demande s'oublie, pour que le même numéro la refasse, même
      // redonné tel quel (Réglages ne demande qu'en quittant la case).
      () => {
        if (!abandonne) setTape(null);
      }
    );
    return () => {
      abandonne = true;
    };
  }, [tape]);

  /** « Annuler » : ce que la fiche a écrit se défait, et la ligne verte part. */
  function annuler() {
    if (!etat?.reprise) return;
    remplir?.defaire(etat.reprise);
    setEtat({ ...etat, reprise: null });
  }

  function demander(siret: string) {
    const voulu = siretBienForme(siret) ? chiffres(siret) : null;
    // Seul ce que la fiche a écrit d'elle-même se défait : dans Réglages, la
    // reprise est son geste, et ses cases sont les siennes.
    if (remplir && etat?.reprise && etat.pour !== voulu) annuler();
    // **Les mêmes chiffres retapés ne se redemandent pas** : la fiche reçue se
    // repose (après « Annuler », ou un chiffre effacé puis remis), et Réglages
    // garde sa reprise, comme avant le 30 décembre 2026.
    // Une fiche dont la suite n'est pas arrivée se redemande, sans quoi son
    // n° TVA ne viendrait jamais (un chiffre effacé pendant l'attente l'a
    // abandonnée).
    if (voulu !== null && etat?.pour === voulu && etat.complete) {
      if (remplir && !etat.reprise) setEtat({ ...etat, reprise: remplir.aLArrivee(etat.fiche) });
      setTape(null);
      return;
    }
    setTape(voulu);
  }

  /** La fiche du registre pour ces chiffres-là, ou rien. */
  function pour(siret: string): Etat<F, R> | null {
    return etat && etat.pour === chiffres(siret) ? etat : null;
  }

  /** Ce que l'écran a fait de la fiche, par son geste (Réglages). */
  function reprise(faite: R) {
    setEtat((e) => e && { ...e, reprise: faite });
  }

  return { demander, pour, reprise, annuler };
}

/**
 * LA FICHE DU REGISTRE SOUS LE SIRET D'UN CLIENT, qui remplit ses cases dès
 * qu'elle arrive, puis son n° TVA quand VIES l'a confirmé (la fiche de
 * création et « Ses coordonnées »).
 */
export function useFicheDuClient(remplir: Pick<Remplir<FicheDuClientProposee, Remplissage>, "aLArrivee" | "defaire">) {
  return useFicheDuRegistre<FicheDuClientProposee, Remplissage>(lireLaFicheDuClient, {
    ...remplir,
    suite: { lire: lireLaTvaDuClient, fusionner: fusionnerLesRemplissages },
  });
}

/**
 * Ce que la fiche d'un client lit (`/api/clients/registre`) : une fiche qui ne
 * dit ni nom ni adresse n'a rien à remplir. Une route plutôt qu'une action
 * serveur : les suites navigateur la simulent comme `/api/adresses`
 * (`test-registre-sous-le-siret-e2e.ts`).
 */
async function lireLaFicheDuClient(siret: string): Promise<FicheDuClientProposee | null> {
  const { fiche } = await demanderALaRoute<{ fiche: FicheDuClientProposee | null }>(`siret=${siret}`);
  return fiche && (fiche.nom || fiche.adresse) ? fiche : null;
}

/** Son n° TVA, confirmé par VIES ; le serveur le refuse à une administration (`numeroTvaConfirme`). */
async function lireLaTvaDuClient(siret: string, fiche: FicheDuClientProposee) {
  const { numeroTva } = await demanderALaRoute<{ numeroTva: string | null }>(`siret=${siret}&tva`);
  return laSuiteDeLaFiche(fiche, numeroTva);
}

async function demanderALaRoute<T>(question: string): Promise<T> {
  const r = await fetch(`/api/clients/registre?${question}`, { headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(`registre : ${r.status}`);
  return (await r.json()) as T;
}

/**
 * La ligne verte sous le SIRET d'un client : ce qu'il a rempli, et
 * « Annuler », le retour qu'un remplissage sans geste lui doit (sa règle du
 * 24 décembre 2026). Rien de rempli, rien à dire.
 */
export default function RegistreSousLeSiret({
  etat,
  civilite,
  onAnnuler,
}: {
  etat: Etat<FicheDuClientProposee, Remplissage> | null;
  civilite: CiviliteClient | null;
  onAnnuler: () => void;
}) {
  if (!etat?.reprise) return null;
  const phrase = phraseDuRemplissage(etat.reprise, civilite);
  if (!phrase) return null;
  return (
    <div className="mt-2 flex items-baseline justify-between gap-3">
      <ReprisDuRegistre>{phrase}</ReprisDuRegistre>
      <button
        type="button"
        onClick={onAnnuler}
        data-atlas="annuler-le-registre"
        className="flex-none text-[13px] underline underline-offset-2"
        style={{ color: colors.orTexte }}
      >
        Annuler
      </button>
    </div>
  );
}
