import { factureDAcompteParJeton } from "@/server/repositories/factures-d-acompte";
import BoutonTelechargerDocument from "@/components/atlas/BoutonTelechargerDocument";
import NumeroDeDocument from "@/components/atlas/NumeroDeDocument";
import { colors, font, surPlein } from "@/lib/design-tokens";
import { EcranDeRetour } from "@/components/atlas/LettreDuClient";
import IconeTrait from "@/components/atlas/IconeTrait";
import { garderLaPage } from "@/server/garde-page";

/**
 * La page que son client ouvre depuis le lien de sa facture d'acompte
 * (migration 0256) : la carte de la page de la facture (`/factures/[jeton]`),
 * son mot, son numéro, son émetteur et le bouton qui la range. Rien à régler :
 * elle naît payée, ni échéance ni « Pour régler ».
 */
export const dynamic = "force-dynamic";

export const metadata = { robots: { index: false, follow: false } };

export default async function PageFactureDAcompteClient({ params }: { params: Promise<{ jeton: string }> }) {
  await garderLaPage();
  const { jeton } = await params;
  const piece = await factureDAcompteParJeton(jeton);

  if (!piece) {
    return <EcranDeRetour signe="sablier" ton="or" titre="Ce lien n'est plus valable" texte="Contactez votre artisan pour en recevoir un nouveau." />;
  }

  return (
    <div className="min-h-dvh px-3.5 pt-4 pb-7" style={{ backgroundColor: colors.cream, color: colors.ink }}>
      <div className="mx-auto w-full max-w-md rounded-[22px] px-[22px] pt-[30px] pb-[22px] text-center" style={{ backgroundColor: colors.card }}>
        <p className="text-[13px] font-bold uppercase tracking-[0.24em]" style={{ color: colors.or }}>
          Facture d’acompte
        </p>
        <h1 className="mt-2.5 text-[33px] leading-[1.1] tabular-nums" style={{ fontFamily: font.display, letterSpacing: "-0.01em" }}>
          <NumeroDeDocument valeur={piece.numero} />
        </h1>
        <p className="mt-1.5 text-[16px]" style={{ color: colors.inkSoft }}>
          {piece.entrepriseNom}
        </p>
        <BoutonTelechargerDocument
          fichier={`/factures/acompte/${encodeURIComponent(jeton)}/pdf`}
          nom={`${piece.numero}.pdf`}
          className="atlas-plein mt-[22px] flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-full px-5 text-[19px]"
          style={{ backgroundColor: colors.plein, color: surPlein, fontFamily: font.display }}
        >
          <IconeTrait nom="telecharger" taille={19} epaisseur={1.8} />
          Télécharger ma facture
        </BoutonTelechargerDocument>
      </div>
    </div>
  );
}
