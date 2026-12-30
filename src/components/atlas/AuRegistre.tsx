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
 * s'y fondrait. Du 28 au 30 décembre 2026, la même fiche vivait sous le SIRET
 * d'un client ; depuis sa demande du 30 décembre, le SIRET d'un client remplit
 * sa fiche sans geste (`RegistreSousLeSiret`), et seule sa ligne verte reste
 * commune (`ReprisDuRegistre`).
 */
export default function AuRegistre({
  nom,
  adresse,
  detail = null,
  surCarte = false,
  onReprendre,
  enDessous = null,
}: {
  nom: string | null;
  adresse: string | null;
  /** La ligne sous l'adresse : la forme en toutes lettres (« Entreprise individuelle »). */
  detail?: string | null;
  surCarte?: boolean;
  /** « Reprendre ces informations » : rien ne s'écrit sans ce geste. */
  onReprendre?: () => void;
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
      {detail && (
        <p className="mt-[2px] text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
          {detail}
        </p>
      )}
      {onReprendre && (
        <button
          type="button"
          data-atlas="reprendre-le-registre"
          onClick={onReprendre}
          className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center rounded-full px-5 text-[16px] font-medium"
          style={{ backgroundColor: colors.card, color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
        >
          Reprendre ces informations
        </button>
      )}
      {enDessous}
    </div>
  );
}

/**
 * La ligne verte de ce qui a été repris : celle de Réglages (« … repris du
 * registre. »), celle du SIRET d'un client (`phraseDuRemplissage`).
 */
export function ReprisDuRegistre({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`text-[14px] font-semibold ${className}`} data-atlas="repris-du-registre" style={{ color: colors.carteVertTexte }}>
      {children}
    </p>
  );
}
