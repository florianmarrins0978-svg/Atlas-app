/**
 * L'ATTESTATION DE CAISSE (modèle BOI-LETTRE-000242), ce qu'elle dit et à qui.
 *
 * Sa planche `appli/soignee/attestation-de-caisse.html`, validée le
 * 30 novembre 2026. Un logiciel qui note les encaissements de clients
 * particuliers est un logiciel de caisse (CGI art. 286, I, 3° bis) : l'artisan
 * soumis à la TVA doit pouvoir montrer une attestation de l'éditeur, faute de
 * quoi l'amende est de 7 500 € (`docs/A-FAIRE.md` §19).
 *
 * **Le volet 1 est celui de l'éditeur, le même pour tous**, et il vit ici :
 * Florian Martins le signe pour une version de Cause. **Le volet 2 est celui de
 * l'artisan**, qui le signe dans l'appli (migration 0205). Une version neuve de
 * ce texte demande une signature neuve : c'est `VERSION_ATTESTEE` qui la porte.
 *
 * **Chaque phrase de `CONDITIONS` dit ce que le code fait**, et rien de plus :
 * une fausse attestation est un délit (3 ans, 45 000 €). La changer suppose que
 * le code ait changé d'abord, et une version neuve.
 */

export const VERSION_ATTESTEE = { code: "2026.12", mots: "décembre 2026" } as const;

/** L'éditeur de Cause, tel que son extrait Kbis du 19 novembre 2026 le dit (`CLAUDE.md` §0 bis). */
export const EDITEUR = {
  nom: "Florian Martins",
  /** Ce qui signe les e-mails de Cause à ses abonnés (`src/lib/relances-facture-cause.ts`). */
  prenom: "Florian",
  forme: "entrepreneur individuel, nom commercial Cause",
  immatriculation: "RCS Versailles 133 027 037",
  adresse: "10 rue Denfert Rochereau, 78200 Mantes-la-Jolie",
  logiciel: "Cause",
} as const;

/** Les quatre conditions de l'article 286, et ce que Cause fait pour chacune (migrations 0202, 0204, 0205). */
export const CONDITIONS = [
  { titre: "Inaltérable", phrase: "Un paiement noté ne s'efface pas et ne change pas sans trace." },
  { titre: "Sécurisé", phrase: "Chaque paiement porte une empreinte liée à la précédente." },
  { titre: "Conservé", phrase: "Gardé six ans, même compte fermé." },
  { titre: "Archivé", phrase: "Chaque année se ferme, et part avec vos données." },
] as const;

/**
 * Qui en a besoin : l'entreprise soumise à la TVA. En franchise, l'obligation
 * ne la vise pas (BOI-TVA-DECLA-30-10-30 § 10), et l'écran ne lui en parle pas.
 */
export function attestationDue(regimeTva: string | null | undefined): boolean {
  return regimeTva !== "franchise";
}

/** Le nom de qui signe, tel qu'il s'écrira sur le volet 2 : sans blanc autour, ni trop court, ni trop long. */
export function nomDuSignataire(nom: string | null | undefined): string | null {
  const n = (nom ?? "").replace(/\s+/g, " ").trim();
  return n.length >= 2 && n.length <= 120 ? n : null;
}

/**
 * **Le jour où l'éditeur a signé le volet 1 de cette version, ou `null`.**
 * Tant qu'il est `null`, l'attestation se lit sans pouvoir se signer ni se
 * télécharger : signer le volet 1 est SON geste (`docs/A-FAIRE.md` §19, « vous
 * pour la signature »), et une attestation qui porterait son nom sans qu'il
 * l'ait signée serait fausse. Il se pose ici, à sa demande, et nulle part
 * ailleurs.
 */
// Son « je signe » du 30 novembre 2026, après avoir relu les quatre phrases
// de `CONDITIONS`, pour la version de décembre 2026.
export const VOLET_1_SIGNE_LE: string | null = "30/11/2026";

export type ContenuAttestationCaisse = {
  titre: string;
  volet1: { titre: string; phrase: string; conditions: readonly { titre: string; phrase: string }[]; signature: string | null };
  /** `phrase` part sur le PDF ; `resume` se lit à l'écran, comme la planche le disait. */
  volet2: { titre: string; phrase: string; resume: string; signature: string | null };
};

/** Le texte de l'attestation, le même pour l'écran et pour le PDF (`CLAUDE.md` §3). */
export function contenuDeLAttestationDeCaisse(u: {
  entreprise: string;
  siret: string | null;
  adresse: string | null;
  depuis: string;
  signataire: string | null;
  signeLe: string | null;
}): ContenuAttestationCaisse {
  const v = `${EDITEUR.logiciel}, version de ${VERSION_ATTESTEE.mots} (${VERSION_ATTESTEE.code})`;
  const qui = [u.entreprise, u.siret ? `SIRET ${u.siret}` : null, u.adresse].filter(Boolean).join(", ");
  return {
    titre: "Attestation individuelle de respect des conditions d'inaltérabilité, de sécurisation, de conservation et d'archivage des données",
    volet1: {
      titre: "Volet 1, l'éditeur",
      phrase: `${EDITEUR.nom}, ${EDITEUR.forme}, ${EDITEUR.immatriculation}, ${EDITEUR.adresse}, éditeur du logiciel ${v}, atteste que ce logiciel satisfait aux conditions d'inaltérabilité, de sécurisation, de conservation et d'archivage des données prévues au 3° bis du I de l'article 286 du code général des impôts.`,
      conditions: CONDITIONS,
      signature: VOLET_1_SIGNE_LE ? `Signé par ${EDITEUR.nom} le ${VOLET_1_SIGNE_LE}.` : null,
    },
    volet2: {
      titre: "Volet 2, l'utilisateur",
      phrase: `${qui} utilise le logiciel ${v} pour enregistrer les paiements de ses clients particuliers depuis le ${u.depuis}.`,
      resume: `${u.entreprise} utilise Cause pour ses clients particuliers depuis le ${u.depuis}.`,
      signature: u.signataire && u.signeLe ? `Signé par ${u.signataire} le ${u.signeLe}.` : null,
    },
  };
}
