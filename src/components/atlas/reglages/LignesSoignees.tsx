import Picto from "@/components/atlas/reglages/Picto";
import { colors, voile } from "@/lib/design-tokens";

/**
 * Les pièces que « Mes prix » et « Le catalogue » partagent avec « Mes tarifs »
 * depuis leur planche du 30 novembre 2026 (`appli/soignee/mes-prix-et-catalogue.html`) :
 * le champ au trait doré, la ligne d'ajout en or, le pied Annuler / Ajouter, et
 * le filet posé au-dessus de chaque ligne.
 *
 * `ReglagesClient.tsx` porte encore sa propre copie du champ : la reprendre ici
 * sortait du lot de la planche (`CLAUDE.md` §0, point 5).
 */

// Le trait doré dit la case où l'on tape (planche du 26 octobre 2026).
export const champ =
  "block min-h-[50px] w-full rounded-[10px] border-0 px-[14px] py-3 outline-none focus:outline-2 focus:-outline-offset-2";
export const styleChamp = {
  backgroundColor: colors.rustTint,
  color: colors.ink,
  fontSize: "16px",
  boxShadow: `inset 0 0 0 1px ${colors.lineSoft}`,
  outlineColor: colors.or,
};
// En toutes lettres, comme `LigneReglage` : 14 px se lit, des capitales de 11 px se déchiffrent.
export const libelleChamp = "mb-[7px] block text-[14px] font-semibold";

/** Le filet se pose au-dessus de chaque ligne ; la plage rogne le premier. */
export function Filet() {
  return <span aria-hidden className="absolute inset-x-0 -top-px h-px" style={{ backgroundColor: colors.line }} />;
}

/** La ligne d'ajout, en or comme « Ajouter un tarif ». */
export function LigneAjout({
  libelle,
  onClick,
  petit = false,
}: {
  libelle: string;
  onClick: () => void;
  petit?: boolean;
}) {
  return (
    <li className="relative list-none">
      <Filet />
      <button
        type="button"
        onClick={onClick}
        className={`flex w-full items-center gap-3 text-left font-semibold ${petit ? "min-h-[52px] text-[15.5px]" : "min-h-[62px] text-[17px]"}`}
        style={{ color: colors.or }}
      >
        <span
          aria-hidden
          className={`grid flex-none place-items-center rounded-full ${petit ? "h-[28px] w-[28px]" : "h-[34px] w-[34px]"}`}
          style={{ backgroundColor: voile(colors.or, 0.14), color: colors.or }}
        >
          <Picto nom="plus" taille={petit ? 17 : 20} epaisseur={2} />
        </span>
        {libelle}
      </button>
    </li>
  );
}

/** Le pied d'un formulaire ouvert sur place : Annuler à gauche, le geste plein à droite. */
export function PiedDuFormulaire({
  onAjouter,
  onFermer,
  libelle = "Ajouter",
  enCours = false,
}: {
  onAjouter: () => void;
  onFermer: () => void;
  libelle?: string;
  enCours?: boolean;
}) {
  return (
    <div className="mt-1 flex items-center justify-between gap-3 pb-3">
      <button type="button" onClick={onFermer} className="min-h-[52px] text-[16px] font-semibold" style={{ color: colors.rust }}>
        Annuler
      </button>
      <button
        type="button"
        onClick={onAjouter}
        disabled={enCours}
        className="atlas-plein min-h-[48px] rounded-full px-6 text-[16px] font-semibold disabled:opacity-40"
        style={{ backgroundColor: colors.plein, color: colors.card }}
      >
        {libelle}
      </button>
    </div>
  );
}
