"use client";

import { useEffect, useState } from "react";
import { colors, font, radius, surPlein } from "@/lib/design-tokens";
import BoutonTelechargerDocument from "@/components/atlas/BoutonTelechargerDocument";
import { retoucherLAdresse } from "@/components/atlas/journal-navigateur";
import ChoixEnMots from "@/components/atlas/reglages/ChoixEnMots";
import EtatEcrit from "@/components/atlas/reglages/EtatEcrit";

type Onglet = "en-attente" | "emises";

type FactureEmiseAffichee = { id: string; abonne: string; ligne: string; adresse: string };

type Vue = { onglet: Onglet; mois: string | null };

/**
 * **L'onglet et le mois ouverts vivent dans l'adresse** (revue du neuvième
 * temps, trouvaille 7) : la flèche de la visionneuse recule par l'historique,
 * et un état gardé à côté revenait sur « En attente », le mois refermé, loin
 * de la facture qu'il venait d'ouvrir. Même geste que
 * `FournisseursPartenaires.tsx`.
 */
function vueDeLAdresse(question: string): Vue {
  const q = new URLSearchParams(question);
  const onglet: Onglet = q.get("onglet") === "emises" ? "emises" : "en-attente";
  return { onglet, mois: onglet === "emises" ? q.get("mois") : null };
}

function ecrireLaVue(v: Vue) {
  const q = new URLSearchParams(window.location.search);
  q.delete("onglet");
  q.delete("mois");
  if (v.onglet === "emises") q.set("onglet", "emises");
  if (v.onglet === "emises" && v.mois) q.set("mois", v.mois);
  const ecrit = q.toString();
  retoucherLAdresse(ecrit ? `?${ecrit}` : window.location.pathname);
}

/**
 * Les deux onglets des factures Cause (sa réponse « A » du 28 décembre 2026) :
 * celles qui attendent, avec ce qu'elles attendent, et celles qui sont
 * parties, mois par mois. Une facture partie s'ouvre dans la visionneuse, avec
 * sa flèche ; « Pour votre comptable » se range par la feuille de partage
 * (sa règle du 24 décembre 2026 : toujours un retour).
 */
export default function FacturesCause({
  enAttente,
  mois,
  nombreEmises,
  nomPourLeComptable,
  question,
}: {
  enAttente: { id: string; abonne: string; ligne: string; etat: string }[];
  /** Le mois en cours d'abord, puis les autres du plus récent au plus ancien (`moisDesFactures`). */
  mois: { cle: string; phrase: string; bouton: string; factures: FactureEmiseAffichee[] }[];
  nombreEmises: number;
  nomPourLeComptable: string;
  /** `?onglet=emises&mois=2026-11`, lue au serveur : le premier rendu la suit déjà. */
  question: string;
}) {
  const [vue, setVue] = useState(() => vueDeLAdresse(typeof window === "undefined" ? question : window.location.search));
  useEffect(() => {
    const relire = () => setVue(vueDeLAdresse(window.location.search));
    window.addEventListener("popstate", relire);
    return () => window.removeEventListener("popstate", relire);
  }, []);
  const montrer = (v: Vue) => {
    ecrireLaVue(v);
    setVue(v);
  };
  const { onglet, mois: ouvert } = vue;
  const [enCours, ...passes] = mois;

  return (
    <div className="px-[22px]">
      <ChoixEnMots
        libelle="Quelles factures"
        valeur={onglet}
        onChoix={(o) => montrer({ onglet: o, mois: o === "emises" ? ouvert : null })}
        options={[
          { valeur: "en-attente", libelle: `En attente ${enAttente.length}`, dataAtlas: "onglet-en-attente" },
          { valeur: "emises", libelle: `Émises ${nombreEmises}`, dataAtlas: "onglet-emises" },
        ]}
      />

      {onglet === "en-attente" ? (
        <div className="mt-4 flex flex-col gap-3" data-atlas="factures-en-attente">
          {enAttente.length === 0 && (
            <p className="px-2 py-10 text-center text-[16px]" style={{ color: colors.inkSoft }}>
              Aucune facture en attente.
            </p>
          )}
          {enAttente.map((f) => (
            <article key={f.id} className="px-[18px] py-4" style={{ backgroundColor: colors.card, borderRadius: radius.card }} data-atlas="facture-en-attente">
              <p className="text-[19px] leading-[1.32] [overflow-wrap:anywhere]" style={{ fontFamily: font.display, color: colors.ink }}>
                {f.abonne}
              </p>
              <p className="mt-[9px] text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
                {f.ligne}
              </p>
              <div className="mt-2">
                <EtatEcrit ton="or">{f.etat}</EtatEcrit>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-3" data-atlas="factures-emises">
          {enCours && (
            <>
              <p className="px-1 text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }} data-atlas="factures-cause-mois-en-cours">
                {enCours.phrase}
              </p>
              {enCours.factures.map((f) => (
                <CarteEmise key={f.id} facture={f} />
              ))}
            </>
          )}
          {passes.map((m) => (
            <div key={m.cle} className="flex flex-col gap-3">
              <button
                type="button"
                data-atlas="factures-cause-mois"
                aria-expanded={ouvert === m.cle}
                onClick={() => montrer({ onglet: "emises", mois: ouvert === m.cle ? null : m.cle })}
                className="flex min-h-[56px] w-full items-center justify-between px-[18px] text-left text-[16px] font-semibold"
                style={{ backgroundColor: colors.card, color: colors.ink, borderRadius: radius.card }}
              >
                {m.bouton}
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 ${ouvert === m.cle ? "rotate-[135deg]" : "rotate-45"}`}
                  style={{ flex: "none", borderRight: `1.5px solid ${colors.or}`, borderTop: `1.5px solid ${colors.or}` }}
                />
              </button>
              {ouvert === m.cle && m.factures.map((f) => <CarteEmise key={f.id} facture={f} />)}
            </div>
          ))}
          {nombreEmises > 0 && (
            <BoutonTelechargerDocument
              fichier="/api/factures-cause/comptable"
              nom={nomPourLeComptable}
              dataAtlas="factures-cause-comptable"
              className="atlas-plein mt-2 flex min-h-[56px] w-full items-center justify-center rounded-full text-[16px] font-semibold"
              style={{ backgroundColor: colors.plein, color: surPlein }}
            >
              Pour votre comptable
            </BoutonTelechargerDocument>
          )}
        </div>
      )}
    </div>
  );
}

/** Une facture partie : elle s'ouvre dans la visionneuse, qui a sa flèche. */
function CarteEmise({ facture }: { facture: FactureEmiseAffichee }) {
  return (
    <a
      href={facture.adresse}
      data-atlas="facture-emise"
      className="block px-[18px] py-4 no-underline"
      style={{ backgroundColor: colors.card, color: colors.ink, borderRadius: radius.card }}
    >
      <span className="block text-[19px] leading-[1.32] [overflow-wrap:anywhere]" style={{ fontFamily: font.display, color: colors.ink }}>
        {facture.abonne}
      </span>
      <span className="mt-[9px] block text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
        {facture.ligne}
      </span>
    </a>
  );
}
