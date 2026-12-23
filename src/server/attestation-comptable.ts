import { PDFDocument } from "pdf-lib";
import { embarquerImage } from "./pdf/image-du-pdf";
import {
  contenuDeLAttestation,
  courrielDeLAttestation,
  courrielDeLaCopie,
  lireLaSaisie,
  lireLaSignature,
  nomDuPdfDeLAttestation,
  texteDuTampon,
  type Conclusion,
  type SaisieLue,
} from "@/lib/attestation-comptable";
import { envoyerCourriel, type Courriel } from "./courriel";
import { jourIso } from "@/lib/jour";
import { logger } from "./logger";
import { enregistrerObjet, supprimerObjet } from "./storage";
import { composerAttestation } from "./pdf/attestation-comptable-pdf";
import { sortirLeDossier } from "./dossier-comptable";
import { parLeCabinet } from "./repositories/acces-comptables";
import {
  dossierASignerAuCabinet,
  dossierASignerParJeton,
  parLeLien,
  rangerAttestationAuCabinet,
  rangerAttestationParJeton,
  type AttestationARanger,
  type AttestationDuDossier,
} from "./repositories/verification-comptable";

/**
 * SIGNER L'ATTESTATION — lot 6 de « Pour mon comptable », sa planche du
 * 27 octobre 2026 (`appli/soignee/comptable-attestation.html`).
 *
 * Le chemin, dans l'ordre : relire le dossier par le jeton (refusé tant qu'une
 * ligne reste à vérifier), composer le PDF à partir des verdicts relus, le
 * ranger, puis enregistrer l'attestation, refusée si un verdict a bougé entre
 * les deux lectures. Le PDF d'une signature refusée s'efface.
 *
 * DEUX PORTES (16 décembre 2026, sa réponse : « il faut qu'elle puisse signer
 * l'attestation depuis son espace ») : le lien, ou sa session. Les deux
 * lectures passent par la même porte ; tout le reste est commun.
 */

/** Par où elle signe : le lien que le patron a envoyé, ou son espace, où sa session ouvre SON client. */
export type PorteDeLaSignature = { par: "lien"; jeton: string } | { par: "cabinet"; session: string; acces: string; dossier: string };

function dossierASignerParLaPorte(porte: PorteDeLaSignature, maintenant: Date) {
  return porte.par === "lien" ? dossierASignerParJeton(porte.jeton, maintenant) : dossierASignerAuCabinet(porte.session, porte.acces, porte.dossier);
}

function ranger(porte: PorteDeLaSignature, a: AttestationARanger, maintenant: Date) {
  return porte.par === "lien" ? rangerAttestationParJeton(porte.jeton, a, maintenant) : rangerAttestationAuCabinet(porte.session, porte.acces, porte.dossier, a, maintenant);
}

/** Un dessin du doigt pèse quelques dizaines de kilo-octets ; au-delà, ce n'est pas une signature. */
const SIGNATURE_MAX_OCTETS = 400_000;

export type ResultatSignature =
  | { ok: true; attestation: AttestationDuDossier; courriels: Courriel[] }
  | { ok: false; raison: string };

/**
 * La signature est-elle une image que le PDF sait poser ? Le navigateur du
 * comptable n'a pas de compte : ce qu'il envoie se relit comme un fichier
 * venu d'ailleurs, par son en-tête et par la bibliothèque qui le posera.
 */
async function signatureLisible(png: Uint8Array): Promise<boolean> {
  if (png.length < 8 || png.length > SIGNATURE_MAX_OCTETS) return false;
  if (png[0] !== 0x89 || png[1] !== 0x50 || png[2] !== 0x4e || png[3] !== 0x47) return false;
  try {
    await embarquerImage(await PDFDocument.create(), png, "image/png");
    return true;
  } catch (err) {
    logger.warn("Une signature de comptable illisible a été refusée", { erreur: err instanceof Error ? err.message : String(err) });
    return false;
  }
}

export async function signerLAttestation(porte: PorteDeLaSignature, saisie: SaisieLue, signaturePng: Uint8Array, maintenant: Date): Promise<ResultatSignature> {
  const aSigner = await dossierASignerParLaPorte(porte, maintenant);
  if (!aSigner.ok) return aSigner;
  if (!(await signatureLisible(signaturePng))) return { ok: false, raison: "La signature n'est pas lisible. Signez à nouveau." };
  // Elle cite l'empreinte du dossier : ses fichiers sont ceux de ce jour, et ne bougeront plus.
  await sortirLeDossier(porte.par === "lien" ? parLeLien(porte.jeton, maintenant) : parLeCabinet(porte.session, porte.acces, porte.dossier));
  const lu = await dossierASignerParLaPorte(porte, maintenant);
  if (!lu.ok) return lu;

  const d = lu.dossier;
  const jour = jourIso(maintenant);
  const contenu = contenuDeLAttestation({
    entreprise: d.entreprise,
    du: d.du,
    au: d.au,
    conclusion: saisie.conclusion,
    observations: saisie.observations,
    lignes: d.lignes,
    signataire: saisie.signataire,
    signeLe: jour,
    empreinteDuDossier: d.empreinteDuDossier,
  });
  const pdf = await composerAttestation(contenu, signaturePng, texteDuTampon(saisie.conclusion, saisie.signataire.societe, jour), saisie.signataire.societe);

  const objet = await enregistrerObjet(`entreprises/${d.entrepriseId}/attestations`, Buffer.from(pdf), ".pdf", "application/pdf");
  const r = await ranger(
    porte,
    {
      saisie,
      etat: d.etat,
      lignes: contenu.comptes.lignes,
      rejetees: contenu.comptes.rejetees,
      fichierCle: objet.storageKey,
      tailleOctets: objet.tailleOctets,
      empreinte: objet.checksum,
    },
    maintenant
  );
  if (!r.ok) {
    await supprimerObjet(objet.storageKey);
    return r;
  }
  // **Le PDF part avec les deux courriels** (ses « oui » du 29 octobre 2026) :
  // celui qui vient d'être rangé, octet pour octet, et pas un second rendu.
  const pieceJointe = { nom: nomDuPdfDeLAttestation(d.entreprise), contenu: pdf };
  const courriels: Courriel[] = [];
  if (d.email) {
    courriels.push({ a: d.email, pieceJointe, ...courrielDeLAttestation({ nom: saisie.signataire.nom, societe: saisie.signataire.societe, du: d.du, au: d.au, conclusion: saisie.conclusion }) });
  }
  courriels.push({ a: saisie.signataire.email, pieceJointe, ...courrielDeLaCopie({ entreprise: d.entreprise, du: d.du, au: d.au, conclusion: saisie.conclusion }) });
  return { ok: true, attestation: r.attestation, courriels };
}

/**
 * CE QUE L'ACTION FAIT, PAR L'UNE OU L'AUTRE PORTE : relire ce que le
 * navigateur envoie (`lireLaSaisie`, `lireLaSignature`), signer, puis faire
 * partir les deux courriels (le patron, et la copie du comptable, le PDF joint
 * aux deux). Leur échec ne défait rien : l'attestation est déjà dans Mes
 * dossiers et sur son accueil.
 */
export async function signerEtPrevenir(
  porte: PorteDeLaSignature,
  brut: { saisie: { conclusion: unknown; observations: unknown; signataire: Record<string, unknown> }; signature: unknown },
  maintenant: Date
): Promise<{ ok: true; conclusion: Conclusion; signeLe: string } | { ok: false; raison: string }> {
  const lue = lireLaSaisie({ conclusion: brut.saisie?.conclusion, observations: brut.saisie?.observations, signataire: brut.saisie?.signataire ?? {} });
  if (!lue.ok) return lue;
  const signature = lireLaSignature(brut.signature);
  if (!signature.ok) return signature;
  const r = await signerLAttestation(porte, lue.valeur, new Uint8Array(Buffer.from(signature.base64, "base64")), maintenant);
  if (!r.ok) return r;
  for (const courriel of r.courriels) {
    const envoi = await envoyerCourriel(courriel);
    if (!envoi.ok) logger.warn("Un courriel de l'attestation n'est pas parti", { raison: envoi.raison });
  }
  return { ok: true, conclusion: r.attestation.conclusion, signeLe: r.attestation.signeLe.toISOString() };
}
