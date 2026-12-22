"use client";

import { useState } from "react";
import Link from "next/link";
import { colors } from "@/lib/design-tokens";
import { rienAArreter } from "@/lib/pour-mon-comptable";
import { adresseDeLApercu } from "@/lib/apercu-du-dossier";
import Icone from "@/components/atlas/IconeTrait";
import { duJourAuJourEnEntier, jourEtMois } from "@/lib/jour";

/**
 * « ARRÊTER MON DOSSIER ICI » — sa règle du 24 octobre 2026 : *« l'utilisateur
 * décide quand il veut l'arrêter, avec une touche »*.
 *
 * La date d'arrêt se choisit (aujourd'hui par défaut, ou la fin de l'exercice
 * s'il est passé : `finProposee`) ; celle du début ne se
 * choisit qu'au tout premier dossier. **Tant qu'une ligne attend sa pièce, le
 * bouton le dit d'avance** (planche du 25 octobre) : il s'ouvrait sur un refus,
 * c'est-à-dire après qu'il avait déjà touché. Le serveur refuse de toute façon
 * un dossier incomplet (`arreterLeDossier`).
 *
 * **On VOIT le dossier avant de le ranger** (sa planche du 1er décembre
 * 2026) : le bouton, à la même place, ouvre l'aperçu, et c'est sous l'aperçu
 * que vit « Arrêter et ranger » (`apercu/ApercuDuDossier.tsx`). Et tant que
 * des lignes attendent, « Voir le dossier » se tient sous le bouton grisé
 * (planche `appli/soignee/voir-le-dossier-avant-de-tout-justifier.html`).
 *
 * **Sans banque, « Voir le dossier » s'y tient aussi** (planche
 * `appli/soignee/dossier-sans-banque.html`, 21 décembre 2026) : *« je peux
 * les voir nulle part sur le dossier comptable, à part si je le ferme »*.
 *
 * **Arrêté au jour même, le bouton se grise jusqu'à demain** (sa capture du
 * 15 décembre 2026) : il s'ouvrait sur « du 16 décembre au 15 décembre »,
 * qu'aucune date ne pouvait corriger. La même forme que l'attente d'une pièce,
 * à la même place.
 */
export default function ArretDuDossier({
  du,
  premier,
  aujourdhui,
  finProposee,
  aJustifier,
  voirSansArreter,
  ouvert,
  onOuvert,
  onPasse,
}: {
  du: string;
  premier: boolean;
  aujourdhui: string;
  /** Aujourd'hui, ou la fin de l'exercice si le dossier la passerait : le serveur refuse un dossier qui la passe. */
  finProposee: string;
  aJustifier: number;
  /** « Voir le dossier » sous le bouton même quand rien n'attend : le dossier sans banque. */
  voirSansArreter: boolean;
  /** Ouvert, le Check up du bas se retire : un seul bouton plein à la fois. */
  ouvert: boolean;
  onOuvert: (ouvert: boolean) => void;
  onPasse: (texte: string) => void;
}) {
  const [debut, setDebut] = useState(du);
  const [fin, setFin] = useState(finProposee);

  const champ = { boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.cream, color: colors.ink };
  // Plus de jour à fermer passe avant les lignes : il n'y en a aucune dans un
  // dossier qui n'a pas commencé.
  const pasEncore = rienAArreter({ du, aujourdhui });
  const attend = !pasEncore && aJustifier > 0;
  const grise = pasEncore || attend;

  return (
    <section className="mx-6 mt-3 rounded-[18px] px-[18px] py-[18px]" style={{ backgroundColor: colors.card }} data-atlas="dossier-en-cours">
      {!ouvert ? (
        <>
          <button
            type="button"
            aria-disabled={grise}
            onClick={() => (pasEncore ? onPasse(`Possible à partir du ${jourEtMois(du)}.`) : attend ? onPasse("Justifiez d’abord les lignes du dessus.") : onOuvert(true))}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full px-5 text-[16px] font-medium"
            style={grise ? { backgroundColor: colors.lineSoft, color: colors.inkSoft } : { boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.card, color: colors.ink }}
            data-atlas="arreter-mon-dossier"
          >
            <Icone nom="cadenas" taille={21} />
            Arrêter mon dossier ici
          </button>
          {pasEncore && (
            <p className="mt-2.5 text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }} data-atlas="arret-pas-encore">
              Possible à partir du {jourEtMois(du)}.
            </p>
          )}
          {attend && (
            <p className="mt-2.5 text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }} data-atlas="arret-attend">
              Possible une fois {aJustifier > 1 ? `les ${aJustifier} lignes justifiées.` : "la dernière ligne justifiée."}
            </p>
          )}
          {/* Sa demande du 4 décembre 2026 : voir le dossier AVANT d'avoir
              tout justifié. L'aperçu se compose sans les lignes qui attendent
              et le dit ; l'arrêt, lui, attend toujours. */}
          {!pasEncore && (attend || voirSansArreter) && (
            <Link
              href={adresseDeLApercu({ du: premier ? du : null, au: finProposee })}
              className="mt-3.5 inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full px-5 text-[16px] font-medium"
              style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.card, color: colors.ink }}
              data-atlas="voir-le-dossier"
            >
              <Icone nom="oeil" taille={21} />
              Voir le dossier
            </Link>
          )}
        </>
      ) : (
        <>
          {premier && (
            <label className="block text-[15px] font-medium" style={{ color: colors.inkSoft }}>
              Du
              <input type="date" value={debut} max={fin} onChange={(e) => setDebut(e.target.value)} className="mt-2 block min-h-[52px] w-full rounded-[12px] px-3.5 text-[16px]" style={champ} data-atlas="date-debut" />
            </label>
          )}
          <label className={`block text-[15px] font-medium ${premier ? "mt-3.5" : ""}`} style={{ color: colors.inkSoft }}>
            Au
            <input type="date" value={fin} max={aujourdhui} onChange={(e) => setFin(e.target.value)} className="mt-2 block min-h-[52px] w-full rounded-[12px] px-3.5 text-[16px]" style={champ} data-atlas="date-arret" />
          </label>
          <p className="mt-3 text-[15px] leading-[1.45]" style={{ color: colors.ink }}>
            Le dossier ira {duJourAuJourEnEntier(premier ? debut : du, fin)}.
          </p>
          <div className="mt-3.5 flex items-center gap-2">
            <Link href={adresseDeLApercu({ du: premier ? debut : null, au: fin })} className="atlas-plein inline-flex min-h-[54px] flex-1 items-center justify-center gap-2.5 rounded-full px-5 text-[16px] font-medium" style={{ backgroundColor: colors.plein, color: colors.card }} data-atlas="voir-le-dossier">
              <Icone nom="oeil" taille={21} />
              Voir le dossier
            </Link>
            <button type="button" onClick={() => onOuvert(false)} className="min-h-[54px] px-3 text-[16px] font-medium" style={{ color: colors.inkSoft }}>
              Annuler
            </button>
          </div>
        </>
      )}
    </section>
  );
}
