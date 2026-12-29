import { notFound } from "next/navigation";
import { getCurrentCtx } from "@/server/session-ctx";
import { getClient } from "@/server/repositories/clients";
import { etatHivernageDuClient } from "@/server/repositories/hivernage";
import { sonArrosage } from "@/lib/hivernage";
import { ficheAOuvrir } from "@/lib/civilite";
import SesCoordonnees from "./SesCoordonnees";
import { garderLaPage } from "@/server/garde-page";

// Les données d'un client, propres à l'entreprise : jamais de pré-rendu.
export const dynamic = "force-dynamic";

/**
 * L'écran que la porte « Modifier ses coordonnées » ouvre (sa réponse « la A »,
 * 14 septembre 2026). Le pourquoi vit dans `actions.ts` et `SesCoordonnees.tsx`.
 *
 * **La flèche ramène d'où il vient** (`journal-de-navigation.ts`), et
 * « Enregistrer » aussi : sa fiche, ou la facture dont « Compléter » réclame le
 * SIRET du client (`porteDuManque`). Sans journal, sa fiche.
 */
export default async function SesCoordonneesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await garderLaPage();
  const { id } = await params;
  const ctx = await getCurrentCtx();
  const [client, arrosage] = await Promise.all([getClient(ctx, id), etatHivernageDuClient(ctx, id)]);
  if (!client || !arrosage) notFound();

  // La pastille qu'elle montre en s'ouvrant : son choix, le titre resté dans
  // le nom, ou ce que le nom dit d'une société (`ficheAOuvrir`).
  const fiche = ficheAOuvrir(client);

  return (
    <SesCoordonnees
      clientId={client.id}
      depart={{
        nom: fiche.nom,
        civilite: fiche.civilite,
        telephone: client.telephone ?? "",
        email: client.email ?? "",
        adresse: client.adresse ?? "",
        siret: client.siret ?? "",
        numeroTva: client.numeroTva ?? "",
        codeService: client.codeService ?? "",
        aLEtranger: client.aLEtranger,
        // **La case dit ce que sa fiche dit** (`sonArrosage`) : un devis accepté
        // qui pose un arrosage automatique la coche, sans quoi la fiche
        // annoncerait un arrosage que ses coordonnées démentent.
        arrosageAutomatique: sonArrosage(arrosage.faits, arrosage.pieces),
        hivernageParNous: client.hivernageParNous,
      }}
      retour={{ href: `/clients/${client.id}`, libelle: "Retour à sa fiche" }}
    />
  );
}
