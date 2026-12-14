"use client";

import Link from "next/link";
import { useState } from "react";
import { colors, font } from "@/lib/design-tokens";
import { CLIENTS_AVANT_RECHERCHE, clientsTrouves } from "@/lib/acces-comptable";
import { ChampRecherche } from "@/components/atlas/ChampRecherche";
import Icone from "@/components/atlas/IconeTrait";

export type ClientALEcran = { accesId: string; entreprise: string; situation: string };

/**
 * La liste de ses clients. **La recherche ne paraît qu'à partir de six** : en
 * dessous, la liste tient dans l'écran et un champ de plus ne fait rien
 * trouver.
 */
export default function ListeDesClients({ clients }: { clients: ClientALEcran[] }) {
  const [saisie, setSaisie] = useState("");
  const montres = clientsTrouves(clients, saisie);

  return (
    <>
      {clients.length >= CLIENTS_AVANT_RECHERCHE && (
        <ChampRecherche valeur={saisie} onChange={setSaisie} placeholder="Chercher un client" ariaLabel="Chercher un client" dataAtlas="chercher-un-client" className="mx-[22px] mt-5" />
      )}
      <ul className="mx-[22px] mt-5 rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }} data-atlas="clients">
        {montres.length === 0 && (
          <li className="py-4 text-[15px]" style={{ color: colors.inkSoft }}>
            {clients.length ? "Aucun client à ce nom." : "Aucun client pour l’instant."}
          </li>
        )}
        {montres.map((c, i) => (
          <li key={c.accesId} style={i ? { borderTop: `1px solid ${colors.line}` } : undefined}>
            <Link href={`/comptable/clients/${c.accesId}`} className="flex min-h-[68px] items-center gap-3.5 py-2.5" data-atlas="client">
              <span className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full" style={{ boxShadow: `inset 0 0 0 1px ${colors.line}`, color: colors.or }}>
                <Icone nom="document" taille={21} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[18px] leading-[1.25]" style={{ fontFamily: font.display }}>
                  {c.entreprise}
                </span>
                <span className="mt-0.5 block text-[14px]" style={{ color: colors.inkSoft }}>
                  {c.situation}
                </span>
              </span>
              <span style={{ color: colors.chevron }}>
                <Icone nom="suivant" taille={20} epaisseur={2} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
