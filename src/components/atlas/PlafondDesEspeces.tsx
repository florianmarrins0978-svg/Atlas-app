import { colors } from "@/lib/design-tokens";

/**
 * PLUS DE 1 000 € EN ESPÈCES — sa planche du 29 novembre 2026
 * (`appli/soignee/especes-plafond.html`), validée le soir même.
 *
 * Posé sous le montant, là où l'écran dit déjà ses refus. Il prévient, il
 * n'empêche rien : la règle qui décide de l'afficher est
 * `especesAuDelaDuPlafond` (`src/lib/acomptes-facture.ts`), la même pour les
 * trois écrans où se note un paiement.
 */
export default function PlafondDesEspeces({ marge = "mt-4" }: { marge?: string }) {
  return (
    <div className={`${marge} rounded-xl px-3.5 py-3`} style={{ backgroundColor: colors.carteAmbreFond, color: colors.ink }} data-atlas="plafond-especes" role="status">
      <p className="text-[14px] font-bold" style={{ color: colors.carteAmbreTexte }}>
        Plus de 1 000 € en espèces
      </p>
      <p className="mt-1.5 text-[14px] leading-[1.45]">
        La loi l&apos;interdit quand le client vit en France, particulier ou entreprise. L&apos;amende, jusqu&apos;à 5 % de la somme, se partage entre vous et lui.
        Au-delà de 1 000 €, chèque ou virement.
      </p>
    </div>
  );
}
