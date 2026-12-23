import IconeTrait from "@/components/atlas/IconeTrait";
import { COULEUR_CATEGORIE } from "@/lib/couleurs-comptable";
import { couleurDe, type CleCompta } from "@/lib/categories-comptables";
import { colors, font } from "@/lib/design-tokens";

/** Un rang de l'écran des comptes : le point de la catégorie, un nom, ce qu'il y a dessous, son numéro. `toucher` : le patron seul. */
export default function RangDuCompte({ cle, nom, sous, numero, premier, toucher, atlas }: { cle: CleCompta; nom: string; sous: string | null; numero: string; premier: boolean; toucher: (() => void) | null; atlas: string }) {
  const contenu = (
    <>
      <i className="inline-block h-2.5 w-2.5 flex-none rounded-full" style={{ backgroundColor: COULEUR_CATEGORIE[couleurDe(cle)] }} />
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-[1.3] [overflow-wrap:anywhere]" style={{ fontFamily: font.display }}>
          {nom}
        </span>
        {sous && (
          <span className="mt-0.5 block text-[14px]" style={{ color: colors.inkSoft }}>
            {sous}
          </span>
        )}
      </span>
      <span className="flex-none text-[17px] font-bold tabular-nums" style={{ color: colors.orTexte }} data-atlas="numero-du-compte">
        {numero}
      </span>
      {toucher && <IconeTrait nom="suivant" taille={18} />}
    </>
  );
  return (
    <li style={premier ? undefined : { boxShadow: `inset 0 1px 0 ${colors.line}` }}>
      {toucher ? (
        <button type="button" onClick={toucher} className="flex min-h-[56px] w-full items-center gap-3 py-2.5 text-left" data-atlas={atlas}>
          {contenu}
        </button>
      ) : (
        <div className="flex min-h-[56px] items-center gap-3 py-2.5" data-atlas={atlas}>
          {contenu}
        </div>
      )}
    </li>
  );
}
