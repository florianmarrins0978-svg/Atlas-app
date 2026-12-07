import { colors } from "@/lib/design-tokens";
import { mentionDAccord, phraseDeLaSignatureEnLigne } from "@/lib/devis-signe-en-ligne";

/** Le client a signé sur son lien : son trait (PNG en `data:`), son nom tel que le devis l'imprime, et le jour. */
export type SignatureDuDevis = { png: string; nom: string; jour: string };

/**
 * Le pied du devis à l'écran : la mention à gauche, le cadre « Bon pour
 * accord » à droite, à l'image du papier.
 *
 * **Signé en ligne, le cadre porte sa signature**, comme le PDF signé qui
 * s'ouvre en dessous : il dessinait un cadre vide quoi qu'il arrive, et le
 * patron a cru la signature perdue (sa capture du 7 décembre 2026). Le cadre
 * garde sa place et sa taille ; le trait s'y pose sans se déformer.
 */
export default function PiedDuDevis({
  emetteurNom,
  validite,
  signature,
}: {
  emetteurNom: string;
  validite: string;
  signature: SignatureDuDevis | null;
}) {
  return (
    <footer className="mt-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
      <p className="max-w-[46ch] text-[12px] leading-relaxed" style={{ color: colors.muted }}>
        Devis établi par {emetteurNom || "votre entreprise"}, valable {validite}. {mentionDAccord(signature?.jour ?? null)}
      </p>
      <div className="sm:w-[300px]" data-atlas="signature-du-client">
        <div
          className="flex h-24 items-center justify-center rounded p-2"
          style={{ border: `1px dashed ${colors.line}` }}
          data-atlas="cadre-signature"
          aria-hidden={signature ? undefined : true}
        >
          {signature && <img src={signature.png} alt="Signature du client" className="block h-full w-auto max-w-full object-contain" />}
        </div>
        <p className="mt-1.5 text-center text-[12px]" style={{ color: colors.muted }}>
          Bon pour accord, signature du client
        </p>
        {signature && (
          <p className="mt-0.5 text-center text-[12px]" style={{ color: colors.inkSoft }}>
            {phraseDeLaSignatureEnLigne(signature.nom, signature.jour)}
          </p>
        )}
      </div>
    </footer>
  );
}
