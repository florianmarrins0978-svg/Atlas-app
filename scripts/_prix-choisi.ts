import assert from "node:assert/strict";
import { prixDepuisAchat, type PrixAchatCandidat } from "../src/lib/prix-achat";

/**
 * Ce qu'un prix d'achat choisi laisse sur sa ligne, par le chemin de
 * `choisirUnPrixDAchatAction`, sans la session : `prixDepuisAchat`, seul à le
 * dire (son coût selon le régime, la référence nettoyée). Les suites passent
 * par lui plutôt que par une copie du calcul.
 */
export function prixChoisi(c: PrixAchatCandidat, margeMateriel: string) {
  const p = prixDepuisAchat(c, 1, { materiel: margeMateriel, mainOeuvre: null });
  assert.equal(p.manque, null, `${c.nom} ne se chiffre pas`);
  return { achatRetenu: p.achatRetenu, reference: p.reference };
}
