import { redirect } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font } from "@/lib/design-tokens";
import { situationDuClient } from "@/lib/acces-comptable";
import { comptableDeLaSession } from "@/server/repositories/acces-comptables";
import { jetonDeLaSessionComptable } from "@/server/session-comptable";
import { garderLaPage } from "@/server/garde-page";
import SeDeconnecter from "./SeDeconnecter";
import ListeDesClients from "./ListeDesClients";

export const dynamic = "force-dynamic";

export const metadata = { title: "Vos clients", robots: { index: false, follow: false } };

/**
 * SES CLIENTS : tous les artisans qui l'ont invitée, sous une seule
 * connexion. Planche `appli/soignee/comptable-acces.html`, « Chez votre
 * comptable ». Sans session vivante, retour à la porte.
 */
export default async function PageClientsDuComptable() {
  await garderLaPage();
  const session = await comptableDeLaSession(await jetonDeLaSessionComptable());
  if (!session) redirect("/comptable/connexion");

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100dvh" }}>
      <div className="mx-auto max-w-[560px] pb-16">
        <EnTeteEcran allure="soignee" assistant={false} action={<SeDeconnecter />} titre="Vos clients" precision={session.email} />
        <ListeDesClients clients={session.clients.map((c) => ({ accesId: c.accesId, entreprise: c.entreprise, situation: situationDuClient(c) }))} />
      </div>
    </div>
  );
}
