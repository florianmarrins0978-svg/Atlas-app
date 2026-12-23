import type { VerdictDuComptable } from "@/lib/pour-mon-comptable";
import type { CorrectionDemandee } from "@/lib/corriger-une-ligne";
import { corrigerLaLigneAction, direOuSEcritAction, poserVerdictAction, renvoyerAction, signerAttestationAction } from "./actions";
import { corrigerLaLigneAuCabinetAction, direOuSEcritAuCabinetAction, poserVerdictAuCabinetAction, renvoyerAuCabinetAction, signerAttestationAuCabinetAction } from "../clients/[acces]/[dossier]/verifier/actions";

/**
 * PAR OÙ ELLE EST ENTRÉE (15 décembre 2026) : le lien privé que le patron lui
 * a envoyé, ou son espace, où sa session ouvre SON client. L'écran de
 * vérification est le même ; seuls changent l'action qui écrit, l'adresse des
 * fichiers, et son adresse, saisie sur le lien, connue dans son espace.
 */
export type PorteDeLaVerification =
  | { par: "lien"; jeton: string }
  /** Son adresse est celle de sa session : le renvoi ne la redemande pas. */
  | { par: "cabinet"; acces: string; dossier: string; email: string };

export function poserParLaPorte(porte: PorteDeLaVerification, ligneId: string, verdict: VerdictDuComptable | null, note: string | null) {
  return porte.par === "lien"
    ? poserVerdictAction(porte.jeton, ligneId, verdict, note)
    : poserVerdictAuCabinetAction(porte.acces, porte.dossier, ligneId, verdict, note);
}

export function corrigerParLaPorte(porte: PorteDeLaVerification, ligneId: string, correction: CorrectionDemandee) {
  return porte.par === "lien" ? corrigerLaLigneAction(porte.jeton, ligneId, correction) : corrigerLaLigneAuCabinetAction(porte.acces, porte.dossier, ligneId, correction);
}

/** « Écrire au dossier suivant », ou « Déjà fait dans mon logiciel » (`ailleurs`). */
export function direOuSEcritParLaPorte(porte: PorteDeLaVerification, ligneId: string, ailleurs: boolean) {
  return porte.par === "lien" ? direOuSEcritAction(porte.jeton, ligneId, ailleurs) : direOuSEcritAuCabinetAction(porte.acces, porte.dossier, ligneId, ailleurs);
}

export function renvoyerParLaPorte(porte: PorteDeLaVerification, mot: string, emailSaisi: string) {
  return porte.par === "lien"
    ? renvoyerAction(porte.jeton, { message: mot, email: emailSaisi })
    : renvoyerAuCabinetAction(porte.acces, porte.dossier, { message: mot });
}

/** La photo ou la facture d'origine d'une ligne, la facture d'un règlement annulé, ou la vente qu'une ligne paie (`facture-<numéro>`, `acompte-<numéro>`) : par la route du lien, ou celle de son espace (`pieceDuDossierAuCabinet`). */
export function adresseDeLaPiece(porte: PorteDeLaVerification, piece: string): string {
  return porte.par === "lien" ? `/comptable/${porte.jeton}/piece/${encodeURIComponent(piece)}` : `/comptable/clients/${porte.acces}/${porte.dossier}/piece/${encodeURIComponent(piece)}`;
}

export function signerParLaPorte(
  porte: PorteDeLaVerification,
  saisie: { conclusion: unknown; observations: unknown; signataire: Record<string, unknown> },
  signature: string
) {
  return porte.par === "lien"
    ? signerAttestationAction(porte.jeton, saisie, signature)
    : signerAttestationAuCabinetAction(porte.acces, porte.dossier, saisie, signature);
}

/** Le PDF de l'attestation signée : par la route du lien, ou celle de son espace. */
export function adresseDeLAttestation(porte: PorteDeLaVerification): string {
  return porte.par === "lien" ? `/comptable/${porte.jeton}/attestation/pdf` : `/comptable/clients/${porte.acces}/${porte.dossier}/attestation`;
}
