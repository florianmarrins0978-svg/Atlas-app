"use client";

import { useRef, useState } from "react";
import AuRegistre, { ReprisDuRegistre } from "./AuRegistre";
import { siretBienForme } from "@/lib/siren";
import type { CiviliteClient } from "@/lib/civilite";
import { ligneDeLaFiche, phraseDeLaReprise, type FicheDuClientProposee, type RepriseDuRegistre } from "@/lib/reprise-du-registre";

/**
 * LA FICHE DU REGISTRE SOUS UN SIRET TAPÉ — celle de son entreprise dans
 * Réglages (sa planche du 4 décembre 2026), celle d'un client sur la fiche de
 * création et « Ses coordonnées » (sa planche du 28 décembre 2026, *« La A »*,
 * `appli/soignee/siret-remplit-la-fiche-client.html`) : au quatorzième
 * chiffre, la fiche du registre s'affiche sous la case, et rien ne s'écrit sans
 * « Reprendre ces informations ».
 *
 * **Une seule mécanique pour les trois écrans** : quand demander, pour quels
 * chiffres, et quelle réponse jeter. Réglages en avait sa copie, qui affichait
 * une réponse arrivée après une autre frappe (relevé par la revue du
 * 28 décembre 2026). Chaque écran garde sa façon de lire le registre (`lire`)
 * et ce que son geste écrit.
 */
type Etat<F, R> = { pour: string; fiche: F; reprise: R | null };

const chiffres = (siret: string) => siret.replace(/\D/g, "");

/**
 * La demande au registre, **pour un SIRET qu'IL tape** : l'écran l'appelle
 * depuis la case, jamais pour un numéro déjà sur la fiche ou posé par Cause.
 * Sans quoi la fiche se reproposerait à chaque ouverture de « Ses
 * coordonnées ». `lire` rend la fiche à montrer, ou `null`.
 */
export function useFicheDuRegistre<F, R = true>(lire: (siret: string) => Promise<F | null>) {
  const [etat, setEtat] = useState<Etat<F, R> | null>(null);
  // Les chiffres de la dernière demande : une réponse arrivée après une autre
  // frappe ne s'affiche pas sous un numéro qui n'est plus le sien.
  const demande = useRef<string | null>(null);

  function demander(siret: string) {
    if (!siretBienForme(siret)) return;
    const pour = chiffres(siret);
    if (demande.current === pour) return;
    demande.current = pour;
    lire(pour).then(
      (fiche) => {
        if (demande.current === pour && fiche) setEtat({ pour, fiche, reprise: null });
      },
      // **Le registre en panne, le serveur le journalise** (`demanderAuRegistre`,
      // `demanderAVies`) ; ici, seul le réseau du téléphone peut manquer. La
      // fiche n'est qu'un confort : aucune alerte, et la demande s'oublie pour
      // que le même numéro, retapé, la refasse.
      () => {
        if (demande.current === pour) demande.current = null;
      }
    );
  }

  /** La fiche du registre pour ces chiffres-là, ou rien. */
  function pour(siret: string): Etat<F, R> | null {
    return etat && etat.pour === chiffres(siret) ? etat : null;
  }

  function reprise(faite: R) {
    setEtat((e) => e && { ...e, reprise: faite });
  }

  return { demander, pour, reprise };
}

/**
 * Ce que la fiche d'un client lit (`/api/clients/registre`) : une fiche qui ne
 * dit ni nom ni adresse n'a rien à reprendre, elle ne s'affiche pas. Une route
 * plutôt qu'une action serveur : les suites navigateur la simulent comme
 * `/api/adresses` (`test-registre-sous-le-siret-e2e.ts`).
 */
export async function lireLaFicheDuClient(siret: string): Promise<FicheDuClientProposee | null> {
  const r = await fetch(`/api/clients/registre?siret=${siret}`, { headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(`registre : ${r.status}`);
  const { fiche } = (await r.json()) as { fiche: FicheDuClientProposee | null };
  return fiche && (fiche.nom || fiche.adresse) ? fiche : null;
}

/** La fiche d'un client, ou la ligne qui dit ce que « Reprendre » a fait. */
export default function RegistreSousLeSiret({
  etat,
  civilite,
  onReprendre,
}: {
  etat: Etat<FicheDuClientProposee, RepriseDuRegistre> | null;
  civilite: CiviliteClient | null;
  onReprendre: (fiche: FicheDuClientProposee) => void;
}) {
  if (!etat) return null;
  if (etat.reprise) return <ReprisDuRegistre className="mt-2">{phraseDeLaReprise(etat.reprise, civilite)}</ReprisDuRegistre>;
  const { fiche } = etat;
  return <AuRegistre nom={fiche.nom} adresse={fiche.adresse} detail={ligneDeLaFiche(fiche, civilite)} onReprendre={() => onReprendre(fiche)} />;
}
