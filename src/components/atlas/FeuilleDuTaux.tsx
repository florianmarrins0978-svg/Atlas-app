"use client";

import { useRef, useState } from "react";
import BottomSheet from "./BottomSheet";
import AnnulerLaFeuille from "./AnnulerLaFeuille";
import PrimaryButton from "./PrimaryButton";
import { colors, font, voile } from "@/lib/design-tokens";
// « 5.50 » se lit « 5,5 » : la case et les raccourcis parlent comme lui.
import type { ApercuDuTaux, LectureDeLaCase } from "@/lib/feuilles-du-taux";
// La case s'ouvre sur le chiffre posé, relu par la règle de tout chiffre dans
// une case : « 30.00 » se lit « 30 », et une case vide (le prix d'une
// étiquette, à taper) reste vide, là où `tauxLisible` levait une erreur.
import { chiffreLisible } from "@/lib/chiffre-saisi";
import { prixDonneTtc } from "@/lib/prix-achat";
import { memeValeur } from "@/lib/euros";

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
 *
 * **Un prix s'y tape aussi** (sa planche du 27 décembre 2026, la fiche d'un
 * fournisseur) : toucher une ligne ouvre la même grande case, en euros
 * (`signe`), et augmenter tous ses prix, la même case en pour cent. Une
 * seconde feuille pour le même geste aurait divergé au premier ajustement.
 *
 * **Et la TVA de ce prix** (sa planche du 28 décembre 2026,
 * `appli/soignee/tva-du-prix-d-achat.html`) : ses pastilles sous la case, et
 * ce qu'il paiera dessous. La feuille garde le taux touché et le rend au geste
 * (`onValider`) ; ce que chaque pastille dit et ce que le prix coûtera, c'est
 * l'écran qui le lui donne (`tva`).
 *
 * **Et le TTC d'une étiquette, d'un toucher** (sa réponse « Il faut la A »
 * du 29 décembre 2026, `appli/soignee/prix-de-l-etiquette.html`) : la case
 * reste hors taxes, et le dit (« € HT ») ; le prix public touché s'y pose
 * ramené à la TVA touchée, et se repose à chaque autre TVA. La feuille tient
 * ce TTC tant qu'il ne tape rien, le dit sous la case tel quel, et le rend au
 * geste : son hors taxes au centime ne le redonne pas toujours (`htAuTaux`).
 * Le prix d'une étiquette déjà entré rouvre la feuille avec son TTC tenu.
 */

type Props = {
  ouverte: boolean;
  /** Une ligne au-dessus du titre, quand le geste a besoin d'être situé (« Chez Ferme des Coteaux »). */
  surtitre?: string;
  titre: string;
  /** Une ligne sous le titre, quand le chiffre a besoin d'être situé (« Son prix hors taxes, par sac »). */
  sousTitre?: string | null;
  /** Ce que le chiffre compte : un pourcentage, un prix en euros, ou un prix hors taxes qui le dit. */
  signe?: "%" | "€" | "€ HT";
  /** Le nom de la case pour un lecteur d'écran : ce que le chiffre veut dire. */
  nomDeLaCase: string;
  valeurInitiale: string;
  raccourcis: readonly string[];
  lire: (saisie: string) => LectureDeLaCase;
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
  /**
   * Un second geste avec le même chiffre, sous le premier : l'étiquette lue en
   * pépinière s'ajoute pour viser la suivante, ou s'ajoute et la tournée finit.
   */
  autre?: { bouton: string; repere: string; onValider: (taux: string, tva: string | null, ttc: string | null) => void };
  /**
   * La TVA d'un prix, à toucher sous sa case. `initiale` : celle du prix
   * touché, ou la dernière choisie pour une étiquette ; `null`, aucune.
   * `ttc` : le TTC que le prix touché a gardé (une étiquette), `null` sinon.
   */
  tva?: {
    initiale: string | null;
    ttc: string | null;
    pastilles: readonly string[];
    enMots: (taux: string) => string;
    /** Ce qu'il paiera, d'après la case (`null` quand elle ne lit rien), la pastille touchée et le TTC tenu. */
    ceQuIlPaiera: (prix: string | null, tva: string | null, ttc: string | null) => string;
  };
  /** Le prix public d'une étiquette, à toucher pour qu'il devienne le sien : son TTC, et ce que la boîte en dit. */
  prixAPrendre?: { ttc: string; mot: string };
  repere: string;
  /** `ttc` : le TTC que la feuille tient (le prix d'une étiquette), `null` quand la case a été tapée. */
  onValider: (taux: string, mot: string | null, tva: string | null, ttc: string | null) => void;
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
  const [saisie, setSaisie] = useState(chiffreLisible(props.valeurInitiale));
  // **Aucun refus avant qu'il ait tapé** (27 décembre 2026) : la feuille d'une
  // étiquette s'ouvre sur une case vide, que la lecture refuse, et l'écran
  // annonçait une faute à qui n'avait encore rien écrit. Le bouton se tait.
  const [tapee, setTapee] = useState(false);
  const caseRef = useRef<HTMLInputElement>(null);
  const [motSaisi, setMotSaisi] = useState("");
  const [motManque, setMotManque] = useState(false);
  const motRef = useRef<HTMLInputElement>(null);
  const motLu = props.mot ? props.mot.lire(motSaisi) : null;
  const [tva, setTva] = useState<string | null>(props.tva?.initiale ?? null);
  // Le TTC tenu : celui que le prix a gardé, ou le prix de l'étiquette touché.
  // Taper dans la case le lâche : le chiffre tapé est un hors taxes.
  const [ttc, setTtc] = useState<string | null>(props.tva?.ttc ?? null);
  const aPrendre = props.prixAPrendre;
  const pris = ttc !== null && aPrendre !== undefined && memeValeur(ttc, aPrendre.ttc);
  // La case montre le TTC tenu ramené à la TVA touchée ; sans TVA, rien encore.
  const poserLeTtc = (tenu: string, taux: string | null) => setSaisie(taux === null ? "" : chiffreLisible(prixDonneTtc(tenu, taux).prixHt));

  const lecture = props.lire(saisie);
  const taux = "valeur" in lecture ? lecture.valeur : null;
  const refus = tapee && "refus" in lecture ? lecture.refus : null;
  const apercu = taux !== null && props.apercu ? props.apercu(taux) : null;

  return (
    <div data-atlas={props.repere}>
      {props.surtitre && (
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: colors.orTexte }} data-atlas={`${props.repere}-chez`}>
          {props.surtitre}
        </p>
      )}
      <p
        className={`${props.sousTitre ? "" : "mb-4 "}text-[26px] leading-tight`}
        style={{ fontFamily: font.display, color: colors.ink }}
      >
        {props.titre}
      </p>
      {props.sousTitre && (
        <p className="mb-4 mt-1 text-[14.5px]" style={{ color: colors.inkSoft }}>
          {props.sousTitre}
        </p>
      )}

      <label
        className="flex h-[68px] items-baseline justify-end gap-2 rounded-[14px] px-[18px]"
        style={{
          backgroundColor: colors.card,
          boxShadow: `inset 0 0 0 ${refus ? 2 : 1.5}px ${refus ? colors.carteAmbreTexte : colors.line}`,
        }}
      >
        <input
          ref={caseRef}
          inputMode="decimal"
          autoComplete="off"
          value={saisie}
          onChange={(e) => {
            setSaisie(e.target.value);
            setTapee(true);
            setTtc(null);
          }}
          aria-label={props.nomDeLaCase}
          aria-invalid={refus ? true : undefined}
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
          {props.signe ?? "%"}
        </span>
      </label>

      {refus && (
        <p
          className="mt-2 text-[14.5px]"
          role="alert"
          style={{ color: colors.carteAmbreTexte }}
          data-atlas={`${props.repere}-refus`}
        >
          {refus}
        </p>
      )}

      {props.tva && (
        <div data-atlas={`${props.repere}-tva`}>
          <p className="mt-4 text-[14.5px]" style={{ color: colors.inkSoft }}>
            Sa TVA
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2.5">
            {props.tva.pastilles.map((t) => {
              const choisi = tva !== null && Number(tva) === Number(t);
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={choisi}
                  onClick={() => {
                    setTva(t);
                    if (ttc !== null) poserLeTtc(ttc, t);
                    caseRef.current?.blur();
                  }}
                  data-atlas="pastille-tva"
                  className="min-h-[44px] rounded-full px-4 text-[15px] font-semibold"
                  style={{
                    color: colors.ink,
                    boxShadow: `inset 0 0 0 ${choisi ? 2 : 1.5}px ${choisi ? colors.ink : colors.line}`,
                  }}
                >
                  {props.tva?.enMots(t)}
                </button>
              );
            })}
          </div>
          <p
            className="mt-3 text-[15.5px] font-semibold"
            style={{ color: tva === null ? colors.orTexte : colors.ink, fontVariantNumeric: "tabular-nums lining-nums" }}
            data-atlas={`${props.repere}-ttc`}
          >
            {props.tva.ceQuIlPaiera(taux, tva, ttc)}
          </p>
        </div>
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
                  setSaisie(chiffreLisible(r));
                  caseRef.current?.blur();
                }}
                className="min-h-[44px] rounded-full px-4 text-[15px] font-semibold"
                style={{
                  color: colors.ink,
                  boxShadow: `inset 0 0 0 ${choisi ? 2 : 1.5}px ${choisi ? colors.ink : colors.line}`,
                }}
              >
                {chiffreLisible(r)} %
              </button>
            );
          })}
        </div>
      )}

      {aPrendre && (
        <button
          type="button"
          aria-pressed={pris}
          onClick={() => {
            setTtc(aPrendre.ttc);
            setTapee(false);
            poserLeTtc(aPrendre.ttc, tva);
            caseRef.current?.blur();
          }}
          data-atlas={`${props.repere}-prendre`}
          className="mt-4 block w-full rounded-[10px] px-4 py-3.5 text-left"
          style={{
            backgroundColor: voile(colors.or, 0.13),
            boxShadow: pris ? `inset 0 0 0 2px ${colors.ink}` : undefined,
          }}
        >
          <span className="block text-[14.5px]" style={{ color: colors.inkSoft }}>
            {aPrendre.mot}
          </span>
          <span className="mt-1 block text-[14.5px] font-semibold" style={{ color: colors.orTexte }}>
            {pris ? "Pris" : "Prendre ce prix"}
          </span>
        </button>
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
            props.onValider(taux, motLu, tva, ttc);
          }}
          repere={`${props.repere}-valider`}
          pleineLargeur
        >
          {props.bouton(taux ?? props.valeurInitiale)}
        </PrimaryButton>
        {props.autre && (
          <div className="mt-2.5">
            <PrimaryButton
              secondaire
              disabled={taux === null}
              onClick={() => {
                if (taux !== null) props.autre?.onValider(taux, tva, ttc);
              }}
              repere={props.autre.repere}
              pleineLargeur
            >
              {props.autre.bouton}
            </PrimaryButton>
          </div>
        )}
      </div>
      <AnnulerLaFeuille onClick={props.onFermer} />
    </div>
  );
}
