"use client";

import Link from "next/link";
import { colors, font, surPlein } from "@/lib/design-tokens";
import { TEMOIN_VOS_PRIX_PLUS_TARD } from "@/lib/carte-vos-prix";

/**
 * « VOS PRIX », SUR L'ACCUEIL D'UN COMPTE SANS PRIX : sa planche et son oui du
 * 6 décembre 2026 (`appli/soignee/vos-prix-a-l-accueil.html`). La règle vit
 * dans `src/lib/carte-vos-prix.ts`.
 *
 * Même grammaire que la carte de la visite guidée, qu'il a validée le
 * 23 novembre : elle se pose au-dessus d'elle.
 *
 * **« Remplir mes prix » ne l'éteint pas** : c'est le premier prix posé qui le
 * fait. Ouvrir Mes tarifs puis revenir sans rien saisir laisse la question
 * entière.
 *
 * **« Plus tard » écrit le témoin AVANT de la cacher** : la relecture de
 * l'accueil toutes les trente secondes (`VeilleDesNouvelles`) la ferait
 * revenir sinon.
 */
export default function CarteVosPrix({ plusTard }: { plusTard: () => void }) {
  const remettre = () => {
    // Sans date d'expiration : un témoin de session, oublié à la fermeture.
    const securise = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${TEMOIN_VOS_PRIX_PLUS_TARD}=1; Path=/; SameSite=Lax${securise}`;
    plusTard();
  };

  return (
    <section
      data-atlas="carte-vos-prix"
      aria-labelledby="carte-vos-prix-titre"
      className="mx-[26px] mt-7 rounded-[6px] px-[18px] pb-[14px] pt-[18px]"
      style={{ backgroundColor: colors.card, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
    >
      <h2 id="carte-vos-prix-titre" className="text-[22px] leading-[1.2]" style={{ fontFamily: font.display, fontWeight: 400 }}>
        Vos prix
      </h2>
      <p className="mt-1 text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
        Remplissez-les une fois : vos devis dictés se chiffrent seuls.
      </p>
      <div className="mt-[14px] flex items-center gap-2">
        <Link
          href="/reglages/tarifs"
          data-atlas="carte-vos-prix-remplir"
          className="atlas-plein inline-flex min-h-[48px] items-center rounded-full px-[22px] text-[16px] font-semibold"
          style={{ backgroundColor: colors.plein, color: surPlein }}
        >
          Remplir mes prix
        </Link>
        <button
          type="button"
          data-atlas="carte-vos-prix-plus-tard"
          onClick={remettre}
          className="min-h-[48px] px-[14px] text-[16px] font-semibold"
          style={{ color: colors.inkSoft }}
        >
          Plus tard
        </button>
      </div>
    </section>
  );
}
