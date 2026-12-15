import { colors } from "@/lib/design-tokens";
import type { RangDuCabinet } from "@/lib/acces-comptable";

/**
 * Les rangs d'une liste chez la comptable : le nom, la ligne qui dit quand et
 * quoi, le montant. **Un rang qui a sa pièce l'ouvre à côté**, par la route du
 * dossier qui le porte (`[dossier]/piece/[rang]`) ; un rang sans pièce reste
 * une ligne qui ne promet rien. L'écran du dossier en cours et la recherche
 * sur l'exercice dessinent leurs rangs ici : une seule façon de les montrer.
 */
export default function RangsDuCabinet({ acces, rangs }: { acces: string; rangs: readonly (RangDuCabinet & { dossier: string })[] }) {
  return rangs.map((r, i) => {
    const contenu = (
      <>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] leading-[1.3]">{r.nom}</span>
          <span className="mt-0.5 block text-[14px]" style={{ color: r.sansPiece ? colors.carteAmbreTexte : colors.inkSoft }}>
            {r.situation}
          </span>
        </span>
        <span className="flex-none whitespace-nowrap text-[15px] tabular-nums" style={{ color: colors.ink }}>
          {r.montant}
        </span>
      </>
    );
    const forme = "flex min-h-[64px] items-center gap-3 py-2.5";
    return (
      <li key={`${r.dossier}:${r.cle}`} style={i ? { borderTop: `1px solid ${colors.line}` } : undefined} data-atlas="rang">
        {r.ouvre ? (
          <a href={`/comptable/clients/${acces}/${r.dossier}/piece/${encodeURIComponent(r.ouvre)}`} target="_blank" rel="noopener" className={forme} data-atlas="ouvrir-piece">
            {contenu}
          </a>
        ) : (
          <div className={forme}>{contenu}</div>
        )}
      </li>
    );
  });
}
