"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import ActionBas from "@/components/atlas/reglages/ActionBas";
import Picto from "@/components/atlas/reglages/Picto";
import { colors, surPlein } from "@/lib/design-tokens";
import { signerAttestationAction } from "./actions";

/**
 * Le seul bouton plein de l'écran, sous le pouce : « Signer », puis
 * « Télécharger l'attestation ». Tant que l'éditeur n'a pas signé, il ne
 * s'allume pas, et la phrase dessous le dit.
 */
export default function SignerAttestation({ signee, editeurASigne }: { signee: boolean; editeurASigne: boolean }) {
  const [enCours, demarrer] = useTransition();
  const [refus, setRefus] = useState<string | null>(null);
  const router = useRouter();
  const classe = "atlas-plein flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full px-[22px] text-[17px] font-semibold no-underline";
  return (
    <ActionBas>
      {refus && (
        <p className="mb-2 text-center text-[14.5px]" style={{ color: colors.alert }} data-atlas="refus-attestation">
          {refus}
        </p>
      )}
      {signee ? (
        <a href="/reglages/donnees/attestation/pdf?telecharger=1" className={classe} style={{ backgroundColor: colors.plein, color: surPlein }} data-atlas="telecharger-attestation">
          <Picto nom="telecharger" />
          Télécharger l&apos;attestation
        </a>
      ) : (
        <button
          type="button"
          disabled={!editeurASigne || enCours}
          onClick={() =>
            demarrer(async () => {
              const r = await signerAttestationAction();
              if (r.ok) router.refresh();
              else setRefus(r.message);
            })
          }
          className={classe}
          style={{ backgroundColor: colors.plein, color: surPlein, opacity: editeurASigne ? 1 : 0.45 }}
          data-atlas="signer-attestation"
        >
          <Picto nom="crayon" />
          {enCours ? "Un instant…" : "Signer"}
        </button>
      )}
    </ActionBas>
  );
}
