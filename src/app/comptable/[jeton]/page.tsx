import { colors, font } from "@/lib/design-tokens";
import { attestationParJeton, dernierRetourParJeton, dossierParJeton } from "@/server/repositories/verification-comptable";
import Verification from "./Verification";
import { annulationsALire, attestationDeLaVerification, lignesAVerifier, retireesALire } from "./lignes-a-verifier";
import { jourEtMois, jourIso } from "@/lib/jour";
import { periodeDuDossier } from "@/lib/acces-comptable";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

export const metadata = { title: "Dossier justifié", robots: { index: false, follow: false } };

/**
 * LA PAGE DU COMPTABLE — écran 7 de `appli/pour-mon-comptable.html`, ses choix
 * du 24 octobre 2026 : le montant à gauche, le justificatif qui s'ouvre d'un
 * appui (à droite sur un ordinateur, en plein écran sur un téléphone),
 * Valider, Rejeter et Suivant de la même largeur. Refaite sur sa planche du
 * 25 octobre (`appli/soignee/comptable-verification.html`).
 *
 * Elle ne décide de rien : ce qu'elle montre sort de `dossierParJeton`, la
 * lecture même du dossier du patron, mis en lignes par `lignesAVerifier`.
 */
export default async function PageDuComptable({
  params,
  searchParams,
}: {
  params: Promise<{ jeton: string }>;
  searchParams: Promise<{ apercu?: string }>;
}) {
  await garderLaPage();
  const { jeton } = await params;
  // Le patron qui « voit la page qu'il ouvre » arrive avec `?apercu=1` : il a
  // alors un bouton Fermer vers ses dossiers. Le comptable, lui, ouvre
  // l'adresse nue et n'a rien à fermer (sa remarque du 27 octobre 2026).
  const apercu = (await searchParams).apercu === "1";
  const [dossier, attestation, retour] = await Promise.all([dossierParJeton(jeton), attestationParJeton(jeton), dernierRetourParJeton(jeton)]);

  if (!dossier) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6" style={{ backgroundColor: colors.cream, color: colors.ink }}>
        <div className="w-full max-w-sm rounded-2xl p-6 text-center" style={{ backgroundColor: colors.card, border: `1px solid ${colors.line}` }}>
          <h1 className="text-[21px]" style={{ fontFamily: font.display }}>
            Ce lien n’est plus valable
          </h1>
          <p className="mt-2.5 text-[14.5px] leading-relaxed" style={{ color: colors.muted }}>
            Demandez un nouveau lien à votre client.
          </p>
        </div>
      </div>
    );
  }

  return (
    <Verification
      porte={{ par: "lien", jeton }}
      titre={`Dossier justifié, ${dossier.entreprise}`}
      periode={periodeDuDossier(dossier)}
      quand={`Envoyé le ${jourEtMois(jourIso(dossier.envoyeLe))}`}
      entreprise={dossier.entreprise}
      lignes={lignesAVerifier(dossier.lignes, dossier.entreprise)}
      retirees={retireesALire(dossier.retirees, dossier.entreprise)}
      annulations={annulationsALire(dossier.annulations)}
      comptes={dossier.comptes}
      sorti={dossier.sorti}
      dossier={{ du: dossier.du, au: dossier.au, empreinte: dossier.empreinte }}
      attestation={attestationDeLaVerification(attestation)}
      renvoye={retour ? `Renvoyé le ${jourEtMois(jourIso(retour.renvoyeLe))}.` : null}
      fermer={apercu ? "/termines/comptable/dossiers" : null}
    />
  );
}
