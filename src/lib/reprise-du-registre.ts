import { numeroTvaVide } from "./autoliquidation";
import { enCapitale } from "./capitale";
import { memeAdresse } from "./suggestions-adresse";
import { casesDuClient, type CiviliteClient } from "./civilite";

/**
 * « REPRENDRE CES INFORMATIONS » SOUS LE SIRET D'UN CLIENT — sa planche du
 * 28 décembre 2026, *« La A. Et oui »* : la fiche du registre se montre sous le
 * SIRET, et rien ne s'écrit sans son geste ; une mairie tapée sous Entreprise
 * passe sur Public.
 *
 * Sa question d'origine : *« Quand je tape le siret de l'entreprise ça serait
 * bien qu'il remplisse automatiquement les infos qu'il connaît c'est
 * possible ? Et pour public aussi non ? »*
 *
 * **Le geste reprend ce que le registre sait, et c'est son geste** : le nom et
 * l'adresse remplacent ce qui est tapé, comme dans Réglages. **Le n° TVA, lui,
 * ne remplace jamais un numéro déjà tapé** (la règle de Réglages,
 * `tvaDuSiren`) : il n'arrive que confirmé par le registre européen, et un
 * numéro tapé à la main peut venir de sa facture. **Et seulement là où sa case
 * existe** (`casesDuClient`) : une entreprise tapée sous Public n'en reçoit
 * pas, la fiche ne le montre pas (relevé par la revue du 28 décembre 2026).
 */

/** Ce que l'écran reçoit du registre pour un client (`/api/clients/registre`). */
export type FicheDuClientProposee = {
  nom: string | null;
  adresse: string | null;
  /** Le code court de la forme (« SARL »), quand le registre la donne sûrement. */
  forme: string | null;
  administration: boolean;
  /** Confirmé par le registre européen de la TVA, sinon `null`. */
  numeroTva: string | null;
};

export type RepriseDuRegistre = {
  nom?: string;
  adresse?: string;
  numeroTva?: string;
  civilite?: CiviliteClient;
};

/** Ce que « Reprendre » écrit dans les cases, d'après ce qu'elles portent. */
export function repriseDuRegistre(
  fiche: FicheDuClientProposee,
  actuel: { numeroTva: string; civilite: CiviliteClient | null }
): RepriseDuRegistre {
  const reprise: RepriseDuRegistre = {};
  if (fiche.nom) reprise.nom = fiche.nom;
  if (fiche.adresse) reprise.adresse = fiche.adresse;
  // Une mairie n'a pas de case TVA : la sienne, c'est le code service.
  if (fiche.administration && actuel.civilite !== "public") reprise.civilite = "public";
  // **Sinon, « Entreprise » que l'écran montre se fige** (la revue du
  // 29 décembre 2026) : allumée par le nom (« SARL Leroy »), elle s'éteindrait
  // sous le nom du registre, qui ne porte pas sa forme (« LEROY ET FILS »), et
  // la case du SIRET qu'il vient de taper avec elle.
  else if (!fiche.administration && actuel.civilite === "entreprise") reprise.civilite = "entreprise";
  const civilite = reprise.civilite ?? actuel.civilite;
  if (fiche.numeroTva && casesDuClient(civilite).numeroTva && numeroTvaVide(actuel.numeroTva)) {
    reprise.numeroTva = fiche.numeroTva;
  }
  return reprise;
}

/**
 * OÙ VA L'ADRESSE DU REGISTRE SUR LA FICHE DE CRÉATION, qui n'a qu'une case
 * visible : l'adresse du CHANTIER, qui vaut celle du client tant qu'il n'en a
 * pas d'autre. Vide, elle la reçoit, comme la reconnaissance d'un client la
 * remplit (`champsARemplir`). **Tapée, elle reste** : le registre donne le
 * siège ou l'établissement d'une entreprise, pas l'endroit des travaux ; il va
 * dans l'adresse du client. Déjà la même : rien à écrire.
 */
export function ouVaLAdresseDuRegistre(adresseDuChantier: string, adresse: string): "chantier" | "client" | null {
  if (!adresseDuChantier.trim()) return "chantier";
  return memeAdresse(adresseDuChantier, adresse) ? null : "client";
}

/**
 * La ligne de la fiche sous l'adresse : la forme et le n° TVA confirmé d'une
 * entreprise, ou « Client public » pour une administration tapée ailleurs que
 * sous Public (c'est ce que « Reprendre » va changer). Rien à dire : `null`.
 */
export function ligneDeLaFiche(fiche: FicheDuClientProposee, civilite: CiviliteClient | null): string | null {
  if (fiche.administration) return civilite === "public" ? null : "Client public";
  const tva = fiche.numeroTva && casesDuClient(civilite).numeroTva ? `TVA ${fiche.numeroTva}` : null;
  const morceaux = [fiche.forme, tva].filter(Boolean);
  return morceaux.length > 0 ? morceaux.join(", ") : null;
}

/**
 * La ligne verte d'après le geste : ce qui a été repris, en toutes lettres.
 * « Client public » tant que la pastille l'est : repassée sur Entreprise, la
 * ligne mentirait.
 */
export function phraseDeLaReprise(reprise: RepriseDuRegistre, civilite: CiviliteClient | null): string {
  const pris = [reprise.nom && "nom", reprise.adresse && "adresse", reprise.numeroTva && "n° TVA"].filter(
    (m): m is string => Boolean(m)
  );
  const public_ = reprise.civilite === "public" && civilite === "public" ? " Client public." : "";
  if (pris.length === 0) return public_.trim();
  const liste = pris.length === 1 ? pris[0] : `${pris.slice(0, -1).join(", ")} et ${pris[pris.length - 1]}`;
  // L'adresse seule s'accorde ; dès qu'un masculin la rejoint, le pluriel l'emporte.
  const accord = pris.length === 1 && pris[0] === "adresse" ? "reprise" : "repris";
  return `${enCapitale(liste)} ${accord} du registre.${public_}`;
}
