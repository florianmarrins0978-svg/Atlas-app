"use client";

import IconeTrait from "./IconeTrait";
import { CompteurDeFeuille, RangDeFeuille } from "./RangDeLaFeuille";
import type { useCaseQuiRefuse } from "./useCaseQuiRefuse";
import { colors, font, surPlein, voile } from "@/lib/design-tokens";
import { prixEnMots, type PrixDePartenaire } from "@/lib/feuille-main-oeuvre";
import { margeEnMots } from "@/lib/prix-achat";

/**
 * ─── « MES PARTENAIRES » : la pastille, leurs prix, celui qui est pris ────────
 *
 * Née dans la feuille « Main d'œuvre » du devis (sa planche du 1er novembre
 * 2026), montée sur la question de la main d'œuvre dictée le 4 novembre (son
 * « B », `appli/soignee/main-oeuvre-dictee-partenaires.html`). Les deux
 * écrans montrent la MÊME liste : une seconde copie aurait dit un prix
 * autrement au premier remaniement (`CLAUDE.md` §3).
 *
 * **Ses gars, sa quantité et sa marge aussi** (16 décembre 2026) : la carte
 * de la dictée n'avait ni le compteur ni la case de marge de la feuille, et
 * chiffrait autrement. Les deux écrans montent ici les mêmes rangs, et
 * calculent par la même règle (`partenaireALEcran`).
 *
 * Les repères (`mo-partenaires`, `mo-prix-<id>`, `mo-revenir`, `mo-hommes`,
 * `mo-quantite`, `mo-marge`) restent ceux de la feuille : les suites qui la
 * parcourent les lisent.
 */

// La classe reste écrite sur chaque case : `test-chiffre-dans-la-case` y lit
// sa largeur, et une constante la lui cacherait.
const caseStyle = { backgroundColor: colors.card, boxShadow: `inset 0 0 0 1.5px ${colors.line}`, color: colors.ink };

/** Ses gars, quand il se paie au temps (`seCompteEnHommes`) : le compteur de son équipe. */
export function SesGars({ hommes, onChange }: { hommes: number; onChange: (hommes: number) => void }) {
  return (
    <RangDeFeuille titre="Hommes" sous="À poser">
      <CompteurDeFeuille
        nom="Hommes"
        repere="mo-hommes"
        valeur={String(hommes)}
        peutMoins={hommes > 1}
        moins={() => onChange(Math.max(1, hommes - 1))}
        plus={() => onChange(Math.min(20, hommes + 1))}
      />
    </RangDeFeuille>
  );
}

/**
 * Sa quantité, quand il ne se paie pas à la journée : ses heures, ses mètres,
 * ses forfaits. La case vient de `useCaseQuiRefuse` (la feuille du devis, la
 * carte de la dictée) : quittée sur un refus, elle reprend ce qu'elle portait.
 */
export function SaQuantite({ prix, caseProps }: { prix: PrixDePartenaire; caseProps: ReturnType<typeof useCaseQuiRefuse>["caseProps"] }) {
  return (
    <RangDeFeuille titre={prix.unite === "heure" || prix.unite === "h" ? "Heures" : `Quantité, en ${prix.unite}`} sous="À taper">
      <input
        inputMode="decimal"
        {...caseProps}
        aria-label={`Quantité, en ${prix.unite}`}
        data-atlas="mo-quantite"
        className="h-11 w-[104px] rounded-[10px] border-0 px-3 text-right text-[17px] outline-none"
        style={caseStyle}
      />
    </RangDeFeuille>
  );
}

/**
 * Sa marge sur ce partenaire, telle qu'il la tape. Une case, comme le jour par
 * homme de son équipe : « à donner » sans case où la donner laissait la ligne
 * à chiffrer.
 */
export function SaMarge({ prix, saisie, onChange }: { prix: PrixDePartenaire; saisie: string; onChange: (texte: string) => void }) {
  return (
    <RangDeFeuille titre="Votre marge" sous={prix.margePropre ? "La sienne, sur sa fiche" : "Main d’œuvre, sur leur prix"}>
      <span className="flex items-center gap-1.5 text-[17px]" style={{ color: colors.ink }}>
        <input
          inputMode="numeric"
          value={saisie}
          onChange={(e) => onChange(e.target.value)}
          placeholder="à donner"
          aria-label="Votre marge sur ce partenaire, en pour cent"
          data-atlas="mo-marge"
          className="h-11 w-[104px] rounded-[10px] border-0 px-3 text-right text-[17px] outline-none"
          style={caseStyle}
        />
        %
      </span>
    </RangDeFeuille>
  );
}

function initiales(nom: string): string {
  return nom
    .split(/\s+/)
    .slice(0, 2)
    .map((m) => m.charAt(0).toUpperCase())
    .join("");
}

function Initiales({ nom }: { nom: string }) {
  return (
    <span
      className="grid h-9 w-9 flex-none place-items-center rounded-full text-[14px]"
      style={{ fontFamily: font.display, color: colors.or, boxShadow: `inset 0 0 0 1.5px ${voile(colors.or, 0.6)}` }}
      aria-hidden="true"
    >
      {initiales(nom)}
    </span>
  );
}

/** La pastille, en or plein quand un partenaire est pris. */
export function PastilleMesPartenaires({ pris, onClick }: { pris: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pris}
      onClick={onClick}
      data-atlas="mo-partenaires"
      className="inline-flex min-h-[40px] flex-none items-center gap-1.5 whitespace-nowrap rounded-full pl-2.5 pr-3.5 text-[14.5px] font-semibold"
      style={
        pris
          ? { color: surPlein, backgroundColor: colors.or }
          : { color: colors.or, boxShadow: `inset 0 0 0 1.5px ${voile(colors.or, 0.6)}` }
      }
    >
      <IconeTrait nom="equipe" taille={18} />
      Mes partenaires
    </button>
  );
}

/** Leurs prix, rangés sous leur société ; un prix touché est pris. « Mon équipe » revient à la sienne. */
export function ListeDesPartenaires({
  partenaires,
  onChoisir,
  onMonEquipe,
}: {
  partenaires: readonly PrixDePartenaire[];
  onChoisir: (p: PrixDePartenaire) => void;
  onMonEquipe: () => void;
}) {
  // Les prix rangés sous leur partenaire, dans l'ordre où ils arrivent.
  const parSociete = partenaires.reduce<Map<string, PrixDePartenaire[]>>((m, p) => {
    m.set(p.societeNom, [...(m.get(p.societeNom) ?? []), p]);
    return m;
  }, new Map());

  return (
    <div data-atlas="mo-liste">
      {parSociete.size === 0 ? (
        <p className="py-3 text-[15px]" style={{ color: colors.inkSoft }}>
          Aucun prix de partenaire. Ils se notent dans Réglages, Fournisseurs et partenaires.
        </p>
      ) : (
        <ul>
          {[...parSociete.entries()].map(([societe, prix], i) => (
            <li key={societe} style={i > 0 ? { boxShadow: `inset 0 1px 0 ${colors.line}` } : undefined}>
              <div className="flex items-center gap-2.5 pb-0.5 pt-3">
                <Initiales nom={societe} />
                <p className="flex-1 text-[18px]" style={{ fontFamily: font.display, color: colors.ink }}>
                  {societe}
                </p>
                <span className="text-[14px] tabular-nums" style={{ color: colors.inkSoft }}>
                  {prix[0].marge === null ? "marge à donner" : margeEnMots(prix[0].marge)}
                </span>
              </div>
              {prix.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChoisir(p)}
                  data-atlas={`mo-prix-${p.id}`}
                  className="flex min-h-[52px] w-full items-center justify-between gap-2.5 py-1.5 pl-[46px] pr-1 text-left text-[15.5px]"
                  style={{ color: colors.ink }}
                >
                  <span>{p.nom}</span>
                  <b className="whitespace-nowrap font-semibold tabular-nums">{prixEnMots(p)}</b>
                </button>
              ))}
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={onMonEquipe}
        className="mt-4 min-h-[52px] w-full rounded-full text-[16px] font-semibold"
        style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
      >
        Mon équipe
      </button>
    </div>
  );
}

/**
 * Le partenaire pris : son nom, son prix, et sa croix. Sur la carte de la
 * dictée, elle revient à son équipe ; dans la feuille du devis, où son équipe
 * et ses partenaires s'additionnent (25 décembre 2026), elle le retire.
 */
export function PartenairePris({
  prix,
  onRevenir,
  nomDeLaCroix = "Revenir à mon équipe",
}: {
  prix: PrixDePartenaire;
  onRevenir: () => void;
  nomDeLaCroix?: string;
}) {
  return (
    <div
      className="flex items-center gap-2.5 rounded-[12px] py-2.5 pl-3 pr-2"
      style={{ backgroundColor: voile(colors.or, 0.13) }}
      data-atlas="mo-partenaire-pris"
    >
      <Initiales nom={prix.societeNom} />
      <div className="min-w-0 flex-1">
        <p className="text-[17px]" style={{ fontFamily: font.display, color: colors.ink }}>
          {prix.societeNom}
        </p>
        <p className="text-[13.5px]" style={{ color: colors.inkSoft }}>
          {prix.nom}, {prixEnMots(prix)}
        </p>
      </div>
      <button
        type="button"
        onClick={onRevenir}
        aria-label={nomDeLaCroix}
        data-atlas="mo-revenir"
        className="grid h-11 w-11 flex-none place-items-center rounded-full"
        style={{ color: colors.inkSoft }}
      >
        <IconeTrait nom="croix" taille={20} />
      </button>
    </div>
  );
}
