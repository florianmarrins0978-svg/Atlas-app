import { notFound, redirect } from "next/navigation";
import { jourEtMois, jourIso } from "@/lib/jour";
import { adresseDuDossierArrete, periodeDuDossier } from "@/lib/acces-comptable";
import { comptableDeLaSession } from "@/server/repositories/acces-comptables";
import { dossierAVerifierAuCabinet } from "@/server/repositories/verification-comptable";
import { jetonDeLaSessionComptable } from "@/server/session-comptable";
import { garderLaPage } from "@/server/garde-page";
import Verification from "../../../../[jeton]/Verification";
import { annulationsALire, attestationDeLaVerification, lignesAVerifier, retireesALire } from "../../../../[jeton]/lignes-a-verifier";

export const dynamic = "force-dynamic";

export const metadata = { title: "Vérifier ligne à ligne", robots: { index: false, follow: false } };

/**
 * VÉRIFIER LIGNE À LIGNE, DEPUIS SON ESPACE (sa réponse du 15 décembre 2026,
 * « il faut que la comptable puisse rejeter une ligne » ; le bouton de sa
 * planche du 8 décembre, `appli/soignee/comptable-acces.html`). L'écran est
 * celui du lien (`Verification`) : Valider, Rejeter, Renvoyer à corriger, la
 * pièce à côté. Ses verdicts sont ceux du lien, rangés par dossier : le patron
 * les lit dans Mes dossiers, au même endroit.
 *
 * Un dossier arrêté seulement : un verdict porte sur une ligne figée. Elle y
 * signe aussi l'attestation (sa réponse du 16 décembre 2026), par le même
 * chemin que le lien (`signerEtPrevenir`).
 *
 * Un accès ou un dossier qui ne sont pas à elle ne se distinguent pas d'un
 * accès inventé : la page n'existe pas.
 */
export default async function VerifierAuCabinet({ params }: { params: Promise<{ acces: string; dossier: string }> }) {
  await garderLaPage();
  const { acces, dossier: dossierId } = await params;
  const jeton = await jetonDeLaSessionComptable();
  const dossier = await dossierAVerifierAuCabinet(jeton, acces, dossierId);
  if (!dossier) {
    if (!(await comptableDeLaSession(jeton))) redirect("/comptable/connexion");
    notFound();
  }

  return (
    <Verification
      porte={{ par: "cabinet", acces, dossier: dossierId, email: dossier.email }}
      titre={`Dossier justifié, ${dossier.entreprise}`}
      periode={periodeDuDossier(dossier)}
      quand={`Arrêté le ${jourEtMois(jourIso(dossier.arreteLe))}`}
      entreprise={dossier.entreprise}
      lignes={lignesAVerifier(dossier.lignes, dossier.entreprise)}
      retirees={retireesALire(dossier.retirees, dossier.entreprise)}
      annulations={annulationsALire(dossier.annulations)}
      comptes={dossier.comptes}
      sorti={dossier.sorti}
      dossier={{ du: dossier.du, au: dossier.au, empreinte: dossier.empreinte }}
      attestation={attestationDeLaVerification(dossier.attestation)}
      renvoye={dossier.retour ? `Renvoyé le ${jourEtMois(jourIso(dossier.retour.renvoyeLe))}.` : null}
      fermer={adresseDuDossierArrete(acces, { id: dossierId, au: dossier.au }, dossier.moisFin)}
    />
  );
}
