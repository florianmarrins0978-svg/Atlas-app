import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import Paquet from "@/components/atlas/reglages/Paquet";
import PlageTon from "@/components/atlas/reglages/PlageTon";
import { colors, font } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { estProprietaire } from "@/server/autorisation";
import { garderLaPage } from "@/server/garde-page";
import { papierDeLAttestationDeCaisse } from "@/server/repositories/attestation-caisse";
import { EDITEUR, VERSION_ATTESTEE } from "@/lib/attestation-caisse";
import RubriqueReservee from "../../RubriqueReservee";
import SignerAttestation from "./SignerAttestation";

export const dynamic = "force-dynamic";

/**
 * L'ATTESTATION DE CAISSE, dans le moule de Mes données (sa planche
 * `appli/soignee/attestation-de-caisse.html`, validée le 30 novembre 2026).
 * Ce que Cause atteste, puis sa partie à lui. Le texte est celui du PDF
 * (`contenuDeLAttestationDeCaisse`) : l'écran n'en montre que l'essentiel.
 */
export default async function AttestationPage() {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  if (!(await estProprietaire(ctx))) {
    return <RubriqueReservee titre="Attestation de caisse" quoi="Seul le patron la signe, pour son entreprise." />;
  }
  const { contenu, signee, editeurASigne } = await papierDeLAttestationDeCaisse(ctx);

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-24">
        <EnTeteEcran allure="soignee" titre="Attestation de caisse" retour={{ href: "/reglages/donnees", libelle: "Retour à Mes données" }} />
        <Paquet titre="Ce que Cause atteste" sansPlage>
          <ul className="rounded-[6px] px-[18px] pb-1 pt-1.5" style={{ backgroundColor: colors.card }} data-atlas="conditions-attestees">
            {contenu.volet1.conditions.map((k, i) => (
              <li key={k.titre} className="py-2.5" style={{ borderTop: i === 0 ? "none" : `1px solid ${colors.lineSoft}` }}>
                <span className="block text-[15.5px]">{k.titre}</span>
                <span className="mt-0.5 block text-[14px] leading-[1.4]" style={{ color: colors.inkSoft }}>
                  {k.phrase}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }} data-atlas="volet-editeur">
            {editeurASigne
              ? `Signé par ${EDITEUR.nom}, éditeur de Cause, pour la version de ${VERSION_ATTESTEE.mots}.`
              : `${EDITEUR.nom}, éditeur de Cause, ne l'a pas encore signée pour la version de ${VERSION_ATTESTEE.mots}.`}
          </p>
        </Paquet>
        <Paquet titre="Votre partie" sansPlage>
          <div className="rounded-[6px] px-[18px] py-4" style={{ backgroundColor: colors.card }}>
            <p className="text-[15.5px] leading-[1.5]" data-atlas="volet-artisan">
              {contenu.volet2.resume}
            </p>
            <p className="mt-3 text-[14.5px] font-semibold leading-[1.45]" style={{ color: signee ? colors.carteVertTexte : colors.inkSoft }} data-atlas="etat-signature">
              {contenu.volet2.signature ?? "À signer."}
            </p>
          </div>
        </Paquet>
        <div className="mx-[22px] mt-3">
          <PlageTon ton="ambre">Sans elle, l&apos;amende est de 7 500 €.</PlageTon>
        </div>
        <SignerAttestation signee={signee} editeurASigne={editeurASigne} />
      </div>
    </div>
  );
}
