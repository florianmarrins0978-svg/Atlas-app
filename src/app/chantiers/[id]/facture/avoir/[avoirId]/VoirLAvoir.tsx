"use client";

import { useRouter } from "next/navigation";
import PastilleAjout from "@/components/atlas/PastilleAjout";

/**
 * « Voir l'avoir » en pastille, comme « Voir le PDF » sur la facture (planche
 * du 2 novembre 2026) : la pastille partagée est un bouton, l'avoir s'ouvre
 * dans la visionneuse de l'appli.
 */
export default function VoirLAvoir({
  adresse,
  libelle = "Voir l'avoir",
  repere = "avoir-voir-pdf",
}: {
  adresse: string;
  /** La facture d'acompte s'ouvre du même geste (migration 0256). */
  libelle?: string;
  repere?: string;
}) {
  const router = useRouter();
  return <PastilleAjout libelle={libelle} icone="oeil" repere={repere} onClick={() => router.push(adresse)} />;
}
