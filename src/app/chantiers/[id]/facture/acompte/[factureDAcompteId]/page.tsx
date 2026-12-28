import { headers } from "next/headers";
import { notFound } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font } from "@/lib/design-tokens";
import { enEuros } from "@/lib/euros";
import { jourNumerique } from "@/lib/jour";
import { objetDeLaFactureDAcompte } from "@/lib/facture-d-acompte";
import { canalPourJoindre } from "@/lib/message-client";
import { adresseDeLaVisionneuse } from "@/lib/visionneuse-pdf";
import { getCurrentCtx } from "@/server/session-ctx";
import { originePublique } from "@/server/origine-publique";
import { factureDAcomptePourEnvoi } from "@/server/repositories/factures-d-acompte";
import { getClient } from "@/server/repositories/clients";
import { getEntreprise } from "@/server/repositories/entreprises";
import TransmettreLaFacture from "../../TransmettreLaFacture";
import VoirLAvoir from "../../avoir/[avoirId]/VoirLAvoir";
import { garderLaPage } from "@/server/garde-page";

/**
 * LA FACTURE D'ACOMPTE, côté patron (migration 0256) : ce que « Facture
 * d'acompte F-… » ouvre sous l'acompte (sa B du 22 décembre 2026). Son papier,
 * puis l'envoi de la facture (sa décision : « par le même chemin qu'une facture
 * normale »), comme l'écran de l'avoir fait. Sous `/chantiers/<id>/facture` :
 * la porte de la facture, fermée au commercial (`FACTURE_DU_CHANTIER`).
 */
export const dynamic = "force-dynamic";

export default async function PageFactureDAcompte({ params }: { params: Promise<{ id: string; factureDAcompteId: string }> }) {
  await garderLaPage();
  const { id, factureDAcompteId } = await params;
  const ctx = await getCurrentCtx();
  const f = await factureDAcomptePourEnvoi(ctx, factureDAcompteId);
  if (!f || f.chantierId !== id) notFound();
  const [entreprise, client] = await Promise.all([getEntreprise(ctx), f.clientId ? getClient(ctx, f.clientId) : Promise.resolve(null)]);
  const origine = originePublique(await headers());

  return (
    <div
      className="flex flex-col"
      style={{
        backgroundColor: colors.cream,
        color: colors.ink,
        fontFamily: font.body,
        // Le plancher de l'écran de l'avoir : l'envoi se pose en bas.
        minHeight: "calc(100dvh - var(--atlas-bandeau) - var(--atlas-barre) - var(--atlas-haut))",
      }}
    >
      <EnTeteEcran allure="soignee" titre="Facture d’acompte" retour={{ href: "/planning", libelle: "Retour au planning" }} />
      <div className="flex flex-1 flex-col px-[22px] pb-6" data-atlas="facture-d-acompte-faite">
        <p className="mt-7 text-center text-[30px] leading-[1.15] tabular-nums" style={{ fontFamily: font.display, color: colors.ink }}>
          {f.numero}
        </p>
        <p className="mt-2 text-center text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
          {/* Sans devis, les travaux (sa planche du 27 décembre 2026) : un nom
              de chantier passe à la ligne, un numéro de devis ne se coupe pas. */}
          {enEuros(f.totalTtc)}, <span className={f.devis !== null ? "whitespace-nowrap" : undefined}>{objetDeLaFactureDAcompte(f)}</span>, le{" "}
          {jourNumerique(f.dateEmission)}
        </p>
        <div className="mt-4 flex justify-center">
          <VoirLAvoir
            adresse={adresseDeLaVisionneuse(`/api/factures/acompte/${f.id}/pdf`, { surtitre: "Facture d’acompte", titre: f.numero })}
            libelle="Voir la facture"
            repere="facture-d-acompte-voir-pdf"
          />
        </div>

        <div className="mt-auto pt-8" data-atlas="envoyer-facture-d-acompte">
          <TransmettreLaFacture
            factureId={f.id}
            clientId={f.clientId}
            clientNom={client?.nom ?? f.clientNom ?? ""}
            clientCivilite={client?.civilite ?? null}
            entrepriseNom={entreprise?.nom ?? ""}
            modeleMessage={null}
            numeroFacture={f.numero}
            echeanceLisible={null}
            canal={
              canalPourJoindre({
                canal: client?.canalCommunication ?? null,
                telephone: client?.telephone,
                email: client?.email,
              }) ?? "sms"
            }
            jetonInitial={f.jeton}
            telephone={client?.telephone ?? ""}
            email={client?.email ?? ""}
            origine={origine}
            factureDAcompte={{ devis: f.devis, travaux: f.travaux }}
          />
        </div>
      </div>
    </div>
  );
}
