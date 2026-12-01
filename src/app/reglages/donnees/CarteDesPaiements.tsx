import Link from "next/link";
import PastilleIcone from "@/components/atlas/reglages/PastilleIcone";
import Picto, { type NomPicto } from "@/components/atlas/reglages/Picto";
import { colors, font } from "@/lib/design-tokens";

/** Une carte de « Les paiements », dans Mes données : la même forme que la copie juste au-dessus. */
export default function CarteDesPaiements({ picto, ton, titre, sous, repere, href }: { picto: NomPicto; ton: "vert" | "rouge" | "ambre"; titre: string; sous: string; repere: string; href?: string }) {
  const contenu = (
    <>
      <PastilleIcone ton={ton}>
        <Picto nom={picto} />
      </PastilleIcone>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-[1.3]" style={{ fontFamily: font.display, color: ton === "rouge" ? colors.carteRougeTexte : colors.ink }}>
          {titre}
        </span>
        <span className="mt-[5px] block text-[15px] leading-[1.4]" style={{ color: colors.inkSoft }}>
          {sous}
        </span>
      </span>
    </>
  );
  const style = { backgroundColor: colors.card, color: colors.ink };
  // Une plage qu'on parcourt, à 4 à 6 px comme la carte de la TVA : la capsule
  // est pour ce qu'on appuie (`test-boutons-arrondis.ts`, exception bornée).
  return href ? (
    <Link href={href} className="mt-2.5 flex items-center gap-3.5 rounded-[6px] px-[18px] py-4 no-underline first:mt-0" style={style} data-atlas={repere}>
      {contenu}
    </Link>
  ) : (
    <div className="mt-2.5 flex items-center gap-3.5 rounded-[6px] px-[18px] py-4 first:mt-0" style={style} data-atlas={repere}>
      {contenu}
    </div>
  );
}
