import Link from "next/link";
import { notFound } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font, spacing } from "@/lib/design-tokens";
import { jourComplet } from "@/lib/pour-mon-comptable";
import { adresseDuPdfDeLApercu, demandeDApercu } from "@/lib/apercu-du-dossier";
import { nomDuFec } from "@/lib/fec-import";
import { nomDeLExcel } from "@/lib/excel-du-dossier";
import { getCurrentCtx } from "@/server/session-ctx";
import { garderLaPage } from "@/server/garde-page";
import { getEntreprise } from "@/server/repositories/entreprises";
import { composerLeDossier } from "@/server/dossier-comptable";
import ApercuDuDossier from "./ApercuDuDossier";

export const dynamic = "force-dynamic";

/**
 * VOIR LE DOSSIER AVANT DE L'ARRÊTER — sa planche
 * `appli/soignee/apercu-du-dossier.html`, validée le 1er décembre 2026.
 *
 * Le dossier se compose ici sans être rangé (`composerLeDossier`), et se
 * montre en ses TROIS fichiers, chacun avec sa tête : *« ils sont où les
 * autres documents ? Il y en avait 3 »*. « Arrêter et ranger » vit sous
 * l'aperçu ; « Corriger » ramène au Check up.
 */
export default async function PageApercuDuDossier({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await garderLaPage();
  const demande = demandeDApercu(await searchParams);
  if (!demande) notFound();
  const ctx = await getCurrentCtx();
  const [r, entreprise] = await Promise.all([composerLeDossier(ctx, { ...demande, maintenant: new Date() }), getEntreprise(ctx)]);

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-16">
        <EnTeteEcran
          surtitre="Aperçu du dossier"
          titre={r.ok ? `Du ${jourComplet(r.dossier.du)} au ${jourComplet(r.dossier.au)}` : "Pas encore"}
          retour={{ href: "/termines/comptable", libelle: "Retour à Pour mon comptable" }}
        />
        {r.ok ? (
          <ApercuDuDossier
            du={demande.du}
            au={r.dossier.au}
            pdf={adresseDuPdfDeLApercu(demande)}
            feuilles={r.dossier.feuilles}
            nomExcel={nomDeLExcel(nomDuFec(entreprise?.siret ?? null, r.dossier.du, r.dossier.au))}
            fec={r.dossier.fec}
            nomFec={nomDuFec(entreprise?.siret ?? null, r.dossier.du, r.dossier.au)}
            enAttente={r.dossier.enAttente}
          />
        ) : (
          <div className={`${spacing.pageX} mt-5`}>
            <p role="alert" className="rounded-[12px] px-3.5 py-2.5 text-[15px]" style={{ backgroundColor: colors.carteRougeFond, color: colors.carteRougeTexte }} data-atlas="apercu-refus">
              {r.raison}
            </p>
            <Link href="/termines/comptable" className="mt-3.5 inline-flex min-h-[52px] w-full items-center justify-center rounded-full px-5 text-[16px] font-semibold" style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, color: colors.ink }} data-atlas="apercu-corriger">
              Corriger
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
