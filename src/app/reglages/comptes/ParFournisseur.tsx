"use client";

import { useState, useTransition } from "react";
import BottomSheet from "@/components/atlas/BottomSheet";
import Paquet from "@/components/atlas/reglages/Paquet";
import { nomCategorie, numeroDuCompte, type CleCompta, type ComptesDeLEntreprise } from "@/lib/categories-comptables";
import { colors, font } from "@/lib/design-tokens";
import { nePlusRetenirAction } from "./actions";
import RangDuCompte from "./RangDuCompte";

/** Un fournisseur que sa comptable range toujours pareil ; `retenu` : « Retenu par Claire Martin le 23 décembre. » */
export type FournisseurAffiche = { id: string; fournisseur: string; categorie: CleCompta; retenu: string };

/**
 * « TOUJOURS POUR GARAGE DU PONT », relu par le patron (dessin A de
 * `appli/soignee/la-comptable-corrige.html`) : ce que ses prochains tickets
 * prendront, et le geste qui l'oublie.
 */
export default function ParFournisseur({ retenues, comptes: { situation, choisis }, patron, dire }: { retenues: FournisseurAffiche[]; comptes: ComptesDeLEntreprise; patron: boolean; dire: (mot: string) => void }) {
  const [enCours, demarrer] = useTransition();
  const [ouvert, setOuvert] = useState<FournisseurAffiche | null>(null);
  if (retenues.length === 0) return null;
  const numero = (r: FournisseurAffiche) => numeroDuCompte(r.categorie, situation, choisis);

  function oublier(r: FournisseurAffiche) {
    demarrer(async () => {
      const fait = await nePlusRetenirAction(r.id);
      setOuvert(null);
      dire(fait.ok ? `${r.fournisseur} n’est plus retenu.` : fait.raison);
    });
  }
  return (
    <>
      <Paquet titre="Par fournisseur" dataAtlas="comptes-par-fournisseur">
        <ul>
          {retenues.map((r, i) => (
            <RangDuCompte key={r.id} cle={r.categorie} nom={r.fournisseur} sous={nomCategorie(r.categorie)} numero={numero(r)} premier={i === 0} toucher={patron ? () => setOuvert(r) : null} atlas="fournisseur-retenu" />
          ))}
        </ul>
      </Paquet>
      <BottomSheet open={ouvert !== null} onBackdropClick={() => setOuvert(null)}>
        {ouvert && (
          <div data-atlas="feuille-du-fournisseur-retenu">
            <h2 className="text-[26px] leading-[1.15] [overflow-wrap:anywhere]" style={{ fontFamily: font.display }}>
              {ouvert.fournisseur}
            </h2>
            <p className="mt-2 text-[15.5px] leading-[1.45]">
              {nomCategorie(ouvert.categorie)}, {numero(ouvert)}
            </p>
            <p className="mt-1 text-[15px]" style={{ color: colors.inkSoft }}>
              {ouvert.retenu}
            </p>
            <div className="mt-5 grid gap-1">
              <button
                type="button"
                disabled={enCours}
                onClick={() => oublier(ouvert)}
                className="flex min-h-[52px] w-full items-center justify-center rounded-full px-5 text-[16px] font-semibold disabled:opacity-60"
                style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.card, color: colors.ink }}
                data-atlas="ne-plus-retenir"
              >
                Ne plus retenir
              </button>
              <button type="button" onClick={() => setOuvert(null)} className="min-h-[48px] w-full text-[15.5px] font-semibold" style={{ color: colors.inkSoft }}>
                Fermer
              </button>
            </div>
          </div>
        )}
      </BottomSheet>
    </>
  );
}
