import { headers } from "next/headers";
import { originePublique } from "@/server/origine-publique";
import { notFound } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { getCurrentCtx } from "@/server/session-ctx";
import { lirePassage } from "@/server/repositories/passages-entretien";
import { listerClients } from "@/server/repositories/clients";
import { getEntreprise } from "@/server/repositories/entreprises";
import FicheChantierClient from "./FicheChantierClient";
import { garderLaPage } from "@/server/garde-page";
import { jourIso } from "@/lib/jour";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fiche de chantier, Cause" };

/**
 * La fiche qu'il coche sur un chantier — **arrangement C**, sa décision du
 * 17 août 2026 (planche `docs/maquettes/77-la-fiche-dans-paysage.html`).
 *
 * La fiche s'ouvre SANS client : un outil qui exige un client ne sert pas en
 * visite. « + Ajouter un client » se touche à tout moment, et la fiche recoche
 * alors son dernier passage, sans retirer une ligne ni perdre une coche. La règle est dans `src/lib/passage-entretien.ts`.
 *
 * **La liste des clients part avec la page**, et c'est délibéré : sur un
 * chantier, la couverture réseau est ce qu'elle est. Une recherche qui appelle
 * le serveur à chaque lettre ne répondrait pas quand il en a besoin.
 */
export default async function FichePage({ params }: { params: Promise<{ id: string }> }) {
  await garderLaPage();
  const { id } = await params;
  const ctx = await getCurrentCtx();
  const passage = await lirePassage(ctx, id);
  if (!passage) notFound();

  const [clients, entreprise] = await Promise.all([listerClients(ctx), getEntreprise(ctx)]);
  const entrepriseNom = entreprise?.nom ?? "";

  // Le pourquoi vit dans `originePublique`. **Ce qu'elle rend n'est pas
  // forcément donnable à un client** — c'est `ouvrableParLeClient` qui tranche,
  // au moment de composer le message.
  const origine = originePublique(await headers());

  return (
    <main className="min-h-dvh">
      <EnTeteEcran
        surtitre="Outils du métier"
        titre="Fiche de chantier"
        retour={{ href: "/paysage/fiche", libelle: "Retour aux fiches" }}
      />
      <FicheChantierClient
        passage={{
          id: passage.id,
          jour: passage.jour,
          clientId: passage.clientId,
          clientNom: passage.clientNom,
          clientTelephone: passage.clientTelephone,
          clientEmail: passage.clientEmail,
          clientCivilite: passage.clientCivilite,
          clientCanal: passage.clientCanal,
          minutes: passage.minutes,
          tempsVisible: passage.tempsVisible,
          observations: passage.observations,
          envoyeLe: passage.envoyeLe ? passage.envoyeLe.toISOString() : null,
          jeton: passage.jeton,
          signaturePng: passage.signaturePng,
          signeeLe: passage.signeeLe ? jourIso(passage.signeeLe) : null,
          lignes: passage.lignes,
        }}
        origine={origine}
        entrepriseNom={entrepriseNom}
        // **Le message du COMPTE RENDU de passage (migration 0075).** C'est le
        // troisième document, celui qu'on a failli laisser sur le texte d'Atlas
        // pendant que les deux autres portaient sa voix.
        modeleMessage={entreprise?.messageClientPassage ?? null}
        // **Les coordonnées partent avec la liste, et ce n'est pas du confort.**
        // La fiche s'ouvre sans client : celles du passage sont donc vides, et
        // le rester après qu'il a nommé quelqu'un ferait ouvrir un message SANS
        // destinataire. C'est le contrôle qui l'a trouvé, avant lui.
        clients={clients.map((c) => ({
          id: c.id,
          nom: c.nom,
          adresse: c.adresse ?? null,
          telephone: c.telephone ?? null,
          email: c.email ?? null,
          civilite: c.civilite ?? null,
          canal: c.canalCommunication ?? null,
        }))}
      />
    </main>
  );
}
