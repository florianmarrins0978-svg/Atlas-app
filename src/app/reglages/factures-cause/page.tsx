import { notFound } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font } from "@/lib/design-tokens";
import { etatDeLAttente, fichiersPourLeComptable, ligneDeLaFactureEmise, ligneDeLAttente, moisDesFactures } from "@/lib/factures-cause";
import { jourIso } from "@/lib/jour";
import { adresseDeLaVisionneuse } from "@/lib/visionneuse-pdf";
import { getCurrentCtx } from "@/server/session-ctx";
import { estEditeur } from "@/server/editeur";
import { lesFacturesCause } from "@/server/repositories/factures-atlas";
import { garderLaPage } from "@/server/garde-page";
import FacturesCause from "./FacturesCause";

export const dynamic = "force-dynamic";

/**
 * « Les factures Cause » — l'écran de l'éditeur, et de lui seul (sa demande du
 * 28 décembre 2026 : *« il faudrait un endroit où je range les factures de mes
 * clients »*, *« les factures en attente pas parties il faut que je puisse les
 * voir »* ; sa réponse « A », `appli/soignee/factures-cause.html`).
 *
 * **`notFound()` plutôt qu'un refus**, comme Les idées reçues : pour tout autre
 * compte, l'adresse n'existe pas. Les mots se composent ici, par les règles de
 * `src/lib/factures-cause.ts` : l'écran ne décide de rien.
 */
export default async function FacturesCausePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  if (!(await estEditeur(ctx))) notFound();
  // L'onglet et le mois ouverts (`?onglet=emises&mois=…`) : l'écran les relit
  // lui-même au retour de la visionneuse ; le serveur les lui donne pour le
  // premier rendu.
  const lus = await searchParams;
  const demandee = new URLSearchParams();
  for (const cle of ["onglet", "mois"]) {
    const valeur = lus[cle];
    if (typeof valeur === "string") demandee.set(cle, valeur);
  }

  const aujourdHui = jourIso(new Date());
  const { enAttente, emises } = await lesFacturesCause(ctx, aujourdHui);

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-24">
        <EnTeteEcran allure="soignee" titre="Les factures Cause" retour={{ href: "/reglages", libelle: "Retour aux réglages" }} />
        <FacturesCause
          enAttente={enAttente.map((f) => ({
            id: f.id,
            abonne: f.abonne,
            ligne: ligneDeLAttente({ ttcCentimes: f.ttcCentimes, payeeLe: f.payeeLe, retenue: f.retenue, relancesLe: f.relancesLe }),
            etat: etatDeLAttente(f.retenue, f.registre),
          }))}
          mois={moisDesFactures(emises, aujourdHui).map((m) => ({
            cle: m.cle,
            phrase: m.phrase,
            bouton: m.bouton,
            factures: m.factures.map((f) => ({
              id: f.id,
              abonne: f.abonne,
              ligne: ligneDeLaFactureEmise(f),
              adresse: adresseDeLaVisionneuse(`/api/factures-cause/${f.id}/pdf`, { surtitre: "Facture Cause", titre: f.numero }),
            })),
          }))}
          nombreEmises={emises.length}
          nomPourLeComptable={fichiersPourLeComptable(emises, aujourdHui).nom}
          question={demandee.toString()}
        />
      </div>
    </div>
  );
}
