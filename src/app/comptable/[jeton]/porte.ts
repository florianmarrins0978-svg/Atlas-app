import type { VerdictDuComptable } from "@/lib/pour-mon-comptable";
import { poserVerdictAction, renvoyerAction } from "./actions";
import { poserVerdictAuCabinetAction, renvoyerAuCabinetAction } from "../clients/[acces]/[dossier]/verifier/actions";

/**
 * PAR OÙ ELLE EST ENTRÉE (15 décembre 2026) : le lien privé que le patron lui
 * a envoyé, ou son espace, où sa session ouvre SON client. L'écran de
 * vérification est le même ; seuls changent l'action qui écrit, l'adresse des
 * pièces, et ce qui ne vit que sur le lien (l'attestation, son adresse saisie).
 */
export type PorteDeLaVerification =
  | { par: "lien"; jeton: string }
  /** Son adresse est celle de sa session : le renvoi ne la redemande pas. */
  | { par: "cabinet"; acces: string; dossier: string; email: string };

export function poserParLaPorte(porte: PorteDeLaVerification, mouvementId: string, verdict: VerdictDuComptable | null, note: string | null) {
  return porte.par === "lien"
    ? poserVerdictAction(porte.jeton, mouvementId, verdict, note)
    : poserVerdictAuCabinetAction(porte.acces, porte.dossier, mouvementId, verdict, note);
}

export function renvoyerParLaPorte(porte: PorteDeLaVerification, mot: string, emailSaisi: string) {
  return porte.par === "lien"
    ? renvoyerAction(porte.jeton, { message: mot, email: emailSaisi })
    : renvoyerAuCabinetAction(porte.acces, porte.dossier, { message: mot });
}

/** La photo ou la facture d'origine d'une ligne : par la route du lien, ou celle de son espace (`pieceDuDossier`). */
export function adresseDeLaPiece(porte: PorteDeLaVerification, ligneId: string): string {
  return porte.par === "lien" ? `/comptable/${porte.jeton}/piece/${ligneId}` : `/comptable/clients/${porte.acces}/${porte.dossier}/piece/${ligneId}`;
}
