import type { ReactNode } from "react";
import { colors } from "@/lib/design-tokens";

/**
 * CE QUE LE REGISTRE DIT DE CE SIRET, sous la case : sa planche du 23 novembre
 * 2026 pour la création de compte, puis celle du 4 décembre pour Réglages
 * (`appli/soignee/siret-repris-du-registre.html`). Une seule fiche pour les
 * deux écrans : deux dessins finiraient par dire la même chose autrement.
 *
 * Une entreprise en diffusion partielle n'a ni nom ni adresse publiés : la
 * fiche n'en montre pas, et `enDessous` dit quoi faire. `surCarte` la pose sur
 * le fond de la page quand elle vit DANS une carte (Réglages), sans quoi elle
 * s'y fondrait.
 */
export default function AuRegistre({
  nom,
  adresse,
  forme = null,
  surCarte = false,
  enDessous = null,
}: {
  nom: string | null;
  adresse: string | null;
  /** Le nom complet de la forme (« Entreprise individuelle »), quand le registre la donne. */
  forme?: string | null;
  surCarte?: boolean;
  enDessous?: ReactNode;
}) {
  return (
    <div
      className="mt-3 rounded-[18px] px-[18px] py-[14px]"
      data-atlas="siret-au-registre"
      role="status"
      style={{ background: surCarte ? colors.cream : colors.card, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
    >
      <p className="text-[13px] font-semibold" style={{ color: colors.muted }}>
        Au registre des entreprises
      </p>
      {nom && (
        <p className="mt-1 text-[17px] font-semibold leading-[1.35]" style={{ color: colors.ink }}>
          {nom}
        </p>
      )}
      {adresse && (
        <p className="mt-[2px] text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
          {adresse}
        </p>
      )}
      {forme && (
        <p className="mt-[2px] text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
          {forme}
        </p>
      )}
      {enDessous}
    </div>
  );
}
