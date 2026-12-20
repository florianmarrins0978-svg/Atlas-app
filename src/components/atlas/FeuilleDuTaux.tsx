"use client";

import { useRef, useState } from "react";
import BottomSheet from "./BottomSheet";
import PrimaryButton from "./PrimaryButton";
import { colors, font, voile } from "@/lib/design-tokens";
// « 5.50 » se lit « 5,5 » : la case et les raccourcis parlent comme lui.
import { tauxLisible as tauxEnMots } from "@/lib/reduction-devis";
import type { ApercuDuTaux, LectureDuTaux } from "@/lib/feuilles-du-taux";

/**
 * ─── UNE TVA, UN ACOMPTE, UNE REMISE : LE CHIFFRE QU'IL TAPE ─────────────────
 *
 * Sa réponse du 1er novembre 2026 devant la planche du devis : *« TVA, acompte,
 * remise, je dois pouvoir écrire ce que je veux »*. La feuille s'ouvre donc sur
 * une grande case au pavé de chiffres ; les valeurs courantes ne sont que des
 * raccourcis dessous. Planche : `appli/soignee/chantier.html?ecran=devis`.
 *
 * **La feuille ne décide de rien.** Ce qu'un chiffre vaut, c'est l'écran qui
 * la monte qui le dit (`lire`), avec les fonctions pures que le serveur oppose
 * à son tour (`tauxTvaValide`, `pourcentValide`, `tauxCumuleValide`) : une
 * seule règle pour construire l'écran et revalider ce qu'il renvoie
 * (`CLAUDE.md` §3). Ce que l'ajout produira se montre AVANT d'ajouter
 * (`apercu`), avec les totaux de l'écran, jamais avec un calcul à elle.
 *
 * **Le devis et la facture la montent** depuis le 4 novembre 2026 (planche
 * `appli/soignee/facture.html`, page « ts ») : elle a quitté `devis-complet/`
 * pour les pièces communes. La TVA et la remise y ont chacune leur montage,
 * une seule fois pour les deux pièces (`FeuilleDeLaTva`, `FeuilleDeLaRemise`).
 */

type Props = {
  ouverte: boolean;
  titre: string;
  /** Le nom de la case pour un lecteur d'écran : ce que le chiffre veut dire. */
  nomDeLaCase: string;
  valeurInitiale: string;
  raccourcis: readonly string[];
  lire: (saisie: string) => LectureDuTaux;
  apercu?: (taux: string) => ApercuDuTaux | null;
  /** Une ligne au-dessus du résultat, quand le geste en a besoin (le moment d'un acompte). */
  precision?: string;
  /**
   * Un mot à écrire avec le chiffre, quand le geste en demande un : le moment
   * d'un acompte d'après le troisième (« La B », 20 décembre 2026). Il se pose
   * à la place de la précision ; s'il manque, le bouton le réclame en mots
   * au lieu de se taire (`AGENTS.md`, rendre le refus bavard).
   */
  mot?: {
    etiquette: string;
    exemple: string;
    lire: (saisie: string) => string | null;
    refus: string;
    longueur: number;
  };
  bouton: (taux: string) => string;
  repere: string;
  onValider: (taux: string, mot: string | null) => void;
  onFermer: () => void;
};

export default function FeuilleDuTaux(props: Props) {
  // **Chaque ouverture repart de la valeur proposée** : le contenu ne vit que
  // feuille ouverte (`BottomSheet` ne rend rien fermée), donc son état naît à
  // chaque ouverture. Une feuille rouverte sur ce qu'il avait tapé puis
  // abandonné ferait croire que ce chiffre est posé.
  return (
    <BottomSheet open={props.ouverte} onBackdropClick={props.onFermer}>
      <ContenuDeLaFeuille {...props} />
    </BottomSheet>
  );
}

function ContenuDeLaFeuille(props: Props) {
  const [saisie, setSaisie] = useState(tauxEnMots(props.valeurInitiale));
  const caseRef = useRef<HTMLInputElement>(null);
  const [motSaisi, setMotSaisi] = useState("");
  const [motManque, setMotManque] = useState(false);
  const motRef = useRef<HTMLInputElement>(null);
  const motLu = props.mot ? props.mot.lire(motSaisi) : null;

  const lecture = props.lire(saisie);
  const taux = "taux" in lecture ? lecture.taux : null;
  const apercu = taux !== null && props.apercu ? props.apercu(taux) : null;

  return (
    <div data-atlas={props.repere}>
      <p
        className="mb-4 text-[26px] leading-tight"
        style={{ fontFamily: font.display, color: colors.ink }}
      >
        {props.titre}
      </p>

      <label
        className="flex h-[68px] items-baseline justify-end gap-2 rounded-[14px] px-[18px]"
        style={{
          backgroundColor: colors.card,
          boxShadow: `inset 0 0 0 ${"refus" in lecture ? 2 : 1.5}px ${"refus" in lecture ? colors.carteAmbreTexte : colors.line}`,
        }}
      >
        <input
          ref={caseRef}
          inputMode="decimal"
          autoComplete="off"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          aria-label={props.nomDeLaCase}
          aria-invalid={"refus" in lecture || undefined}
          data-atlas={`${props.repere}-case`}
          className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-right outline-none"
          style={{
            fontFamily: font.display,
            fontSize: 40,
            lineHeight: "68px",
            color: colors.ink,
          }}
        />
        <span
          className="text-[26px]"
          style={{ fontFamily: font.display, color: colors.inkSoft }}
        >
          %
        </span>
      </label>

      {"refus" in lecture && (
        <p
          className="mt-2 text-[14.5px]"
          role="alert"
          style={{ color: colors.carteAmbreTexte }}
          data-atlas={`${props.repere}-refus`}
        >
          {lecture.refus}
        </p>
      )}

      {props.raccourcis.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2.5">
          {props.raccourcis.map((r) => {
            const choisi = taux !== null && Number(taux) === Number(r);
            return (
              <button
                key={r}
                type="button"
                aria-pressed={choisi}
                onClick={() => {
                  setSaisie(tauxEnMots(r));
                  caseRef.current?.blur();
                }}
                className="min-h-[44px] rounded-full px-4 text-[15px] font-semibold"
                style={{
                  color: colors.ink,
                  boxShadow: `inset 0 0 0 ${choisi ? 2 : 1.5}px ${choisi ? colors.ink : colors.line}`,
                }}
              >
                {tauxEnMots(r)} %
              </button>
            );
          })}
        </div>
      )}

      {(props.precision || props.mot || apercu) && (
        <div
          className="mt-4 rounded-[10px] px-4 py-3.5"
          style={{ backgroundColor: voile(colors.or, 0.13) }}
        >
          {props.precision && (
            <p className="text-[14.5px]" style={{ color: colors.inkSoft }}>
              {props.precision}
            </p>
          )}
          {props.mot && (
            <>
              <p className="text-[14.5px]" style={{ color: colors.inkSoft }}>
                {props.mot.etiquette}
              </p>
              <input
                ref={motRef}
                type="text"
                autoComplete="off"
                value={motSaisi}
                maxLength={props.mot.longueur}
                placeholder={props.mot.exemple}
                onChange={(e) => {
                  setMotSaisi(e.target.value);
                  setMotManque(false);
                }}
                aria-label={`${props.mot.etiquette}, par exemple ${props.mot.exemple}`}
                aria-invalid={motManque || undefined}
                data-atlas={`${props.repere}-mot`}
                className="mb-2 mt-1.5 block w-full rounded-[10px] border-0 px-3 py-2.5 outline-none"
                style={{
                  backgroundColor: colors.card,
                  color: colors.ink,
                  fontSize: 16,
                  boxShadow: `inset 0 0 0 ${motManque ? 2 : 1.5}px ${motManque ? colors.carteAmbreTexte : colors.line}`,
                }}
              />
              {motManque && (
                <p
                  role="alert"
                  className="mb-2 text-[14.5px]"
                  style={{ color: colors.carteAmbreTexte }}
                  data-atlas={`${props.repere}-mot-refus`}
                >
                  {props.mot.refus}
                </p>
              )}
            </>
          )}
          {apercu && (
            <>
              <p className="text-[14.5px]" style={{ color: colors.inkSoft }}>
                {apercu.calcul}
              </p>
              <p
                className="mt-1 text-[28px] leading-tight"
                style={{
                  fontFamily: font.display,
                  color: colors.ink,
                  fontVariantNumeric: "tabular-nums lining-nums",
                }}
                data-atlas={`${props.repere}-montant`}
              >
                {apercu.montant}
              </p>
              {apercu.dessous && (
                <p
                  className="mt-1 text-[14.5px]"
                  style={{ color: colors.inkSoft }}
                >
                  {apercu.dessous}
                </p>
              )}
            </>
          )}
        </div>
      )}

      <div className="mt-5">
        <PrimaryButton
          disabled={taux === null}
          onClick={() => {
            if (taux === null) return;
            if (props.mot && motLu === null) {
              setMotManque(true);
              motRef.current?.focus();
              return;
            }
            props.onValider(taux, motLu);
          }}
          repere={`${props.repere}-valider`}
          pleineLargeur
        >
          {props.bouton(taux ?? props.valeurInitiale)}
        </PrimaryButton>
      </div>
      <button
        type="button"
        onClick={props.onFermer}
        className="mt-2 block min-h-[44px] w-full text-center text-[15px] font-semibold"
        style={{ color: colors.inkSoft }}
      >
        Annuler
      </button>
    </div>
  );
}
