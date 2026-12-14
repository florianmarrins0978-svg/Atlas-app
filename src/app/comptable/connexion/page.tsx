import { redirect } from "next/navigation";
import PorteDeNuit from "@/components/atlas/PorteDeNuit";
import { comptableDeLaSession } from "@/server/repositories/acces-comptables";
import { jetonDeLaSessionComptable } from "@/server/session-comptable";
import { garderLaPage } from "@/server/garde-page";
import Connexion from "./Connexion";

export const dynamic = "force-dynamic";

export const metadata = { title: "Vos clients sur Cause", robots: { index: false, follow: false } };

/**
 * LA PORTE DU COMPTABLE — planche `appli/soignee/comptable-acces.html`,
 * « Chez votre comptable ».
 *
 * **Elle prend le dessin de la porte de Cause**, celle de la connexion et du
 * mot de passe oublié, et non le crème de la planche : la saisie du code y
 * existe déjà (`SaisieDuCode`, six cases, le code lu dans Mail sur un iPhone),
 * et la redessiner en ferait deux.
 *
 * L'adresse arrive dans le lien de l'invitation (`?email=`) : elle n'a qu'à
 * appuyer. Une session encore ouverte mène droit à ses clients.
 */
export default async function PageConnexionComptable({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  await garderLaPage();
  if (await comptableDeLaSession(await jetonDeLaSessionComptable())) redirect("/comptable/clients");
  const { email } = await searchParams;
  return (
    <PorteDeNuit className="atlas-bas-sans-barre flex min-h-[100dvh] flex-col px-[22px] pb-5">
      <Connexion adresseDeDepart={typeof email === "string" ? email.slice(0, 254) : ""} />
    </PorteDeNuit>
  );
}
