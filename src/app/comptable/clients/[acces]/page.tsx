import { notFound, redirect } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import BoutonTelechargerDocument from "@/components/atlas/BoutonTelechargerDocument";
import Icone from "@/components/atlas/IconeTrait";
import { colors, font } from "@/lib/design-tokens";
import { jourIso } from "@/lib/jour";
import { jourComplet } from "@/lib/pour-mon-comptable";
import { periodeDuDossier, type FormeDuDossier } from "@/lib/acces-comptable";
import { clientDuComptable, comptableDeLaSession } from "@/server/repositories/acces-comptables";
import { jetonDeLaSessionComptable } from "@/server/session-comptable";
import { garderLaPage } from "@/server/garde-page";
import SeDeconnecter from "../SeDeconnecter";

export const dynamic = "force-dynamic";

export const metadata = { title: "Dossiers arrêtés", robots: { index: false, follow: false } };

const MOT: Record<FormeDuDossier, string> = { pdf: "PDF", excel: "Excel", fec: "FEC" };

/**
 * UN CLIENT : ses dossiers arrêtés, du plus récent au plus ancien, et leurs
 * trois fichiers. **Le lot A s'arrête là** : les mois en cours, le rangement
 * par exercice et la recherche d'une pièce viennent ensuite.
 *
 * Un accès qui n'est pas à elle, ou retiré, ne se distingue pas d'un accès
 * inventé : la page n'existe pas.
 */
export default async function PageClientDuComptable({ params }: { params: Promise<{ acces: string }> }) {
  await garderLaPage();
  const { acces } = await params;
  const jeton = await jetonDeLaSessionComptable();
  const client = await clientDuComptable(jeton, acces);
  if (!client) {
    if (!(await comptableDeLaSession(jeton))) redirect("/comptable/connexion");
    notFound();
  }

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100dvh" }}>
      <div className="mx-auto max-w-[560px] pb-16">
        <EnTeteEcran allure="soignee" assistant={false} retour={{ href: "/comptable/clients", libelle: "Retour à vos clients" }} action={<SeDeconnecter />} titre={client.entreprise} />
        {client.dossiers.length === 0 ? (
          <p className="mx-[22px] mt-4 text-[15.5px] leading-[1.5]" style={{ color: colors.inkSoft }} data-atlas="aucun-dossier">
            Aucun dossier arrêté pour l’instant.
          </p>
        ) : (
          <ul className="mt-5 flex flex-col gap-3" data-atlas="dossiers">
            {client.dossiers.map((d) => {
              const formes: FormeDuDossier[] = ["pdf", ...(d.excel ? (["excel"] as const) : []), ...(d.fec ? (["fec"] as const) : [])];
              return (
                <li key={d.id} className="mx-[22px] rounded-[6px] px-[18px] py-4" style={{ backgroundColor: colors.card }} data-atlas="dossier">
                  <p className="text-[18px] leading-[1.25]" style={{ fontFamily: font.display }}>
                    {periodeDuDossier(d)}
                  </p>
                  <p className="mt-0.5 text-[14px]" style={{ color: colors.inkSoft }}>
                    Arrêté le {jourComplet(jourIso(d.arreteLe))}
                  </p>
                  <div className="mt-3.5 grid grid-cols-3 gap-2">
                    {formes.map((f) => (
                      <BoutonTelechargerDocument
                        key={f}
                        fichier={`/comptable/clients/${acces}/${d.id}/${f}`}
                        nom={`${periodeDuDossier(d)}.${f === "excel" ? "xlsx" : f === "fec" ? "txt" : "pdf"}`}
                        className="flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-[18px] px-1.5 py-2 text-center text-[14px] font-semibold leading-[1.2]"
                        style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.card, color: colors.ink }}
                        dataAtlas={`telecharger-${f}`}
                      >
                        <span style={{ color: colors.or }}>
                          <Icone nom="telecharger" taille={20} />
                        </span>
                        {MOT[f]}
                      </BoutonTelechargerDocument>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
