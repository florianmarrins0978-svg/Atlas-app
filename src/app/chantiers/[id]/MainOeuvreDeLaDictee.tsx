"use client";

import { useState } from "react";
import BottomSheet from "@/components/atlas/BottomSheet";
import RepartirLaMainOeuvre, { choixDeDepart } from "@/components/atlas/RepartirLaMainOeuvre";
import { useCaseQuiRefuse, type ApresUnRefus } from "@/components/atlas/useCaseQuiRefuse";
import {
  ListeDesPartenaires,
  PartenairePris,
  PastilleMesPartenaires,
  SaMarge,
  SaQuantite,
  SesGars,
} from "@/components/atlas/PartenairesDeLaMainOeuvre";
import { colors, font } from "@/lib/design-tokens";
import { margeEnPourcent } from "@/lib/prix-achat";
import {
  aLaJournee,
  partenaireALEcran,
  lireLaQuantiteTapee,
  quantiteTapee,
  seCompteEnHommes,
  type PartenaireChoisi,
  type PrixDePartenaire,
} from "@/lib/feuille-main-oeuvre";
import { ecrireChoix, lireChoix, questionDeLaMainOeuvre, type QuestionMainOeuvre } from "@/lib/main-oeuvre-dictee";

/**
 * ─── LA MAIN D'ŒUVRE DICTÉE, ET « MES PARTENAIRES » — son « B » du 4 novembre 2026 ───
 *
 * Sa demande : *« quand je dicte deux jours deux hommes, et que l'application
 * me demande ligne main d'œuvre ou répartir, ça serait bien que j'aie
 * l'encadré Mes partenaires »*. Planche
 * `appli/soignee/main-oeuvre-dictee-partenaires.html`, version B : un prix
 * touché DEVIENT la main d'œuvre, comme dans la feuille du devis.
 *
 * **Ce que l'écran montre est ce qui part** (`CLAUDE.md` §3) : le total et le
 * calcul se lisent sur la réponse enregistrée (`valeur`), avec la règle de
 * la feuille (`partenaireALEcran`), que le serveur rejoue sur les prix relus
 * en base (`relirePartenaire`). Une quantité tapée qui ne se lit pas ne
 * s'enregistre pas : pendant la frappe, le total reste celui de la dernière
 * qui se lisait ; quittée sur un refus, la case reprend ce qu'elle portait
 * quand le doigt s'y est posé, le dit, et le total la suit. La marge, elle, part telle qu'il la tape, comme
 * dans la feuille : une marge qui ne se lit pas le dit ici, et laisse la main
 * d'œuvre à chiffrer.
 *
 * **Ses gars et sa marge sont ceux de la feuille du devis**, mêmes rangs, même
 * calcul (sa demande du 16 décembre 2026) : 2 hommes, 2 jours à 350 €, plus
 * 20 %, font ici les 1 680 € que la feuille annonce.
 */
export default function MainOeuvreDeLaDictee({
  libelle,
  mainOeuvre,
  valeur,
  onChange,
  apresUnRefus,
}: {
  /** « Main d'œuvre », ou rien quand la question d'avant porte déjà ce libellé. */
  libelle: string | null;
  mainOeuvre: QuestionMainOeuvre;
  valeur: string;
  onChange: (valeur: string) => void;
  /** Celui de l'écran qui porte « Continuer » : la case l'arme sur un refus, le bouton s'éteint. */
  apresUnRefus: ApresUnRefus;
}) {
  const choix = lireChoix(valeur) ?? lireChoix(choixDeDepart(mainOeuvre))!;
  const choisi = choix.partenaire ?? null;
  const pris = choisi ? (mainOeuvre.partenaires.find((p) => p.id === choisi.prixId) ?? null) : null;
  // Absentes (une réponse d'avant le 16 décembre 2026), un homme et la marge de sa fiche.
  const margeTapee = choisi?.margeTapee ?? (pris ? margeEnPourcent(pris.marge) : "");
  const alEcran =
    pris && choisi
      ? partenaireALEcran(pris, { jours: mainOeuvre.jours, quantite: choisi.quantite, hommes: choisi.hommes ?? 1, margeTapee })
      : null;
  const total = alEcran === null ? mainOeuvre.total : alEcran.montant;

  const [ouverte, setOuverte] = useState(false);
  const [saisie, setSaisie] = useState(alEcran && alEcran.quantite !== null ? String(alEcran.quantite).replace(".", ",") : "1");
  // La case quittée sur un refus reprend ce qu'elle portait, et la phrase vient
  // à la place du calcul, comme dans la feuille du devis (`useCaseQuiRefuse`).
  const [refusDeLaQuantite, setRefusDeLaQuantite] = useState<string | null>(null);
  const caseQuantite = useCaseQuiRefuse({
    valeur: saisie,
    poser: taper,
    lire: lireLaQuantiteTapee,
    dire: setRefusDeLaQuantite,
    apresLeRefus: apresUnRefus,
  });
  const detail = refusDeLaQuantite ?? (alEcran === null ? mainOeuvre.detail : alEcran.calcul);

  const sansPartenaire = { mode: choix.mode, parts: choix.parts, retires: choix.retires };
  /** Ce qu'il change du partenaire pris : le reste de sa réponse ne bouge pas. */
  function changer(maj: Partial<PartenaireChoisi>) {
    // Un autre choix retire la phrase de la quantité : dite en dernier, elle
    // cachait le calcul qui venait de changer (la règle de l'avoir).
    if (!("quantite" in maj)) setRefusDeLaQuantite(null);
    if (choisi) onChange(ecrireChoix({ ...sansPartenaire, partenaire: { ...choisi, ...maj } }));
  }
  function choisir(p: PrixDePartenaire) {
    onChange(
      ecrireChoix({
        ...sansPartenaire,
        partenaire: {
          prixId: p.id,
          quantite: aLaJournee(p.unite) ? mainOeuvre.jours : 1,
          hommes: 1,
          margeTapee: margeEnPourcent(p.marge),
        },
      })
    );
    setSaisie("1");
    setRefusDeLaQuantite(null);
    setOuverte(false);
  }
  function revenirASonEquipe() {
    onChange(ecrireChoix(sansPartenaire));
    setRefusDeLaQuantite(null);
    setOuverte(false);
  }
  function taper(texte: string) {
    setSaisie(texte);
    const n = quantiteTapee(texte);
    if (n !== null) changer({ quantite: n });
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12px]" style={{ color: colors.muted }}>
          {libelle}
        </p>
        <PastilleMesPartenaires pris={pris !== null} onClick={() => setOuverte(true)} />
      </div>
      <p className="text-[15px] font-medium" style={{ color: colors.ink, marginTop: 2 }} data-atlas="mo-question">
        {questionDeLaMainOeuvre(total)}
      </p>

      <div className="mt-2">
        <RepartirLaMainOeuvre
          question={{ ...mainOeuvre, total: total ?? "0", detail }}
          valeur={valeur}
          onChange={onChange}
          sousLeDetail={
            pris && (
              <div className="mt-2">
                <div className="mb-1">
                  <PartenairePris prix={pris} onRevenir={revenirASonEquipe} />
                </div>
                {seCompteEnHommes(pris.unite) && (
                  <SesGars hommes={choisi?.hommes ?? 1} onChange={(hommes) => changer({ hommes })} />
                )}
                {!aLaJournee(pris.unite) && <SaQuantite prix={pris} caseProps={caseQuantite.caseProps} />}
                <SaMarge prix={pris} saisie={margeTapee} onChange={(texte) => changer({ margeTapee: texte })} />
              </div>
            )
          }
        />
      </div>

      <BottomSheet open={ouverte} onBackdropClick={() => setOuverte(false)}>
        <p className="mb-3 text-[26px] leading-tight" style={{ fontFamily: font.display, color: colors.ink }}>
          Mes partenaires
        </p>
        <ListeDesPartenaires partenaires={mainOeuvre.partenaires} onChoisir={choisir} onMonEquipe={revenirASonEquipe} />
      </BottomSheet>
    </>
  );
}
