import Image from "next/image";
import { colors, surPhoto, voile } from "@/lib/design-tokens";
import { cadreDessine, type CadreLu, type CoteDuNom } from "@/lib/logo-de-la-photo";
import type { DocumentHabille } from "@/lib/reglages-du-papier";

const enPart = (v: number) => `${Math.round(v * 10000) / 100}%`;

/** Où la pastille du nom se pose contre son cadre, comme sur sa planche (`.rp-cadre[data-cote]`). */
const PLACE_DU_NOM: Record<CoteDuNom, React.CSSProperties> = {
  haut: { left: -2, bottom: "100%", marginBottom: 3 },
  bas: { left: -2, top: "100%", marginTop: 3 },
  gauche: { right: "100%", top: "50%", transform: "translateY(-50%)", marginRight: 6 },
  droite: { left: "100%", top: "50%", transform: "translateY(-50%)", marginLeft: 6 },
};

/**
 * SA PAGE, CE QUI A ÉTÉ LU ENCADRÉ : l'étape « Lu » de sa planche du
 * 27 décembre 2026 (`appli/soignee/reprendre-son-devis.html`). Il voit sur sa
 * propre page ce que l'appli a compris, avant de choisir ce qu'il en garde.
 */
export default function SaPageLue({
  document,
  url,
  largeur,
  hauteur,
  cadres,
}: {
  document: DocumentHabille;
  url: string;
  largeur: number;
  hauteur: number;
  cadres: readonly CadreLu[];
}) {
  return (
    <figure data-atlas="sa-page-lue" className="relative mx-[22px] mt-2.5" style={{ aspectRatio: `${largeur} / ${hauteur}` }}>
      <Image
        src={url}
        alt={document === "facture" ? "Votre facture" : "Votre devis"}
        width={largeur}
        height={hauteur}
        unoptimized
        className="block h-full w-full rounded-[2px]"
        style={{ boxShadow: `0 0 0 1px ${colors.line}` }}
      />
      {cadres.map(({ nom, cadre, cote }, i) => {
        const [g, h, d, b] = cadreDessine(cadre);
        return (
          <span
            key={i}
            data-atlas="sa-page-lue-cadre"
            data-nom={nom}
            data-cote={cote}
            className="absolute rounded-[3px]"
            style={{
              left: enPart(g),
              top: enPart(h),
              width: enPart(d - g),
              height: enPart(b - h),
              boxShadow: `0 0 0 2px ${surPhoto.cadre}`,
              backgroundColor: voile(surPhoto.cadre, 0.08),
            }}
          >
            <b
              className="absolute whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold"
              style={{ backgroundColor: surPhoto.cadre, color: surPhoto.surCadre, ...PLACE_DU_NOM[cote] }}
            >
              {nom}
            </b>
          </span>
        );
      })}
    </figure>
  );
}
