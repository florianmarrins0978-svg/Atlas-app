"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CHAMP, NUIT, SERIF } from "@/components/atlas/PorteDeNuit";
import SaisieDuCode from "@/components/atlas/SaisieDuCode";
import { entrerComptableAction, recevoirUnCodeComptableAction } from "./actions";

/**
 * Deux écrans : l'adresse, puis le code. **Aucun mot de passe** : le code par
 * e-mail, à chaque connexion, est la seule clé. Une boîte mail est ce qu'un
 * cabinet garde le mieux ; un mot de passe de plus, il le noterait.
 *
 * La réponse à « Recevoir un code » est la même pour toute adresse : la porte
 * ne dit jamais qui a été invité.
 */
export default function Connexion({ adresseDeDepart }: { adresseDeDepart: string }) {
  const router = useRouter();
  const [etape, setEtape] = useState<"adresse" | "code">("adresse");
  const [adresse, setAdresse] = useState(adresseDeDepart);
  const [refus, setRefus] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  function recevoir() {
    setRefus(null);
    demarrer(async () => {
      const etat = await recevoirUnCodeComptableAction(adresse);
      if (etat.ok) setEtape("code");
      else setRefus(etat.refus);
    });
  }

  if (etape === "code") {
    return (
      <div className="flex flex-1 flex-col">
        <SaisieDuCode
          email={adresse.trim().toLowerCase()}
          onVerifie={() => router.replace("/comptable/clients")}
          verifier={(code) => entrerComptableAction(adresse, code)}
          renvoyer={() => recevoirUnCodeComptableAction(adresse)}
          sortir={async () => setEtape("adresse")}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col justify-center py-6">
        <h1 className="text-[30px] leading-[1.1]" style={SERIF}>
          Vos clients sur Cause
        </h1>
        <p className="mb-5 mt-[10px] text-[15px] leading-[1.45]" style={{ color: NUIT.inkSoft }}>
          Pour les comptables qu’un artisan a invités.
        </p>
        <input
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          placeholder="Votre e-mail"
          aria-label="Votre e-mail"
          value={adresse}
          onChange={(e) => {
            setRefus(null);
            setAdresse(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") recevoir();
          }}
          className="w-full rounded-full px-5 py-[15px] text-[16px] outline-none"
          style={CHAMP}
          data-atlas="connexion-email"
        />
        <p className="mt-3 min-h-[19px] text-[13px] leading-[19px]" role="alert" aria-live="polite" style={{ color: NUIT.alerte }}>
          {refus ?? ""}
        </p>
      </div>

      <button
        type="button"
        onClick={recevoir}
        disabled={enCours}
        className="w-full flex-shrink-0 rounded-full py-4 text-[17px] leading-none transition-transform active:scale-[0.985] disabled:opacity-60"
        style={{ background: NUIT.rust, color: NUIT.cream, ...SERIF }}
        data-atlas="recevoir-un-code"
      >
        {enCours ? "Un instant…" : "Recevoir un code"}
      </button>
    </div>
  );
}
