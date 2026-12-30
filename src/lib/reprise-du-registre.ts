import { numeroTvaVide } from "./autoliquidation";
import { espacerNumero } from "./numero-telephone";
import { memeAdresse } from "./suggestions-adresse";
import { casesDuClient, type CiviliteClient } from "./civilite";

/**
 * LE SIRET D'UN CLIENT REMPLIT SA FICHE, SANS GESTE — sa demande du
 * 30 décembre 2026 : *« à partir du moment où je tape le siret, toutes les
 * informations de la fiche qui peuvent être remplies automatiquement, qu'elles
 * se remplissent. J'ai pas besoin de planche pour ça. »*
 *
 * Elle remplace « Reprendre ces informations » de sa planche du 28 décembre
 * 2026 (*« La A. Et oui »*) : la fiche du registre se montrait sous le SIRET,
 * et rien ne s'écrivait sans son geste. **Ce que le geste écrivait, l'arrivée
 * de la fiche l'écrit**, par la même règle :
 *
 * - **le nom et l'adresse remplacent ce qui est tapé** (le registre dit le nom
 *   légal et l'adresse de l'établissement) ;
 * - **le n° TVA, le téléphone et l'e-mail ne remplissent que le vide** : un
 *   numéro tapé peut venir de sa facture, un téléphone ou un e-mail tapé est
 *   souvent celui de la personne qu'il connaît ;
 * - **une mairie tapée sous Entreprise passe sur Public**, et « Entreprise »
 *   allumée par le nom se fige (la revue du 29 décembre 2026) ;
 * - **chaque case seulement là où elle existe** (`casesDuClient`) : une
 *   entreprise tapée sous Public ne reçoit pas de n° TVA.
 *
 * **Sans geste, il faut un retour** (sa règle du 24 décembre 2026 : *« Il faut
 * pouvoir faire marche arrière à chaque fois »*) : « Annuler » rend chaque case
 * à ce qu'elle portait (`annulerLeRemplissage`), et un autre SIRET tapé à la
 * place défait d'abord ce que le premier avait mis.
 */

/** Ce que l'écran reçoit pour un client (`/api/clients/registre`). */
export type FicheDuClientProposee = {
  nom: string | null;
  adresse: string | null;
  administration: boolean;
  /** Confirmé par le registre européen de la TVA, sinon `null`. */
  numeroTva: string | null;
  /**
   * Ceux d'une administration, lus à l'annuaire de l'administration
   * (`lireLAnnuaire`) ; jamais ceux d'une entreprise, que le registre ne
   * publie pas.
   */
  telephone: string | null;
  email: string | null;
};

/** Les cases que le SIRET peut remplir, telles que l'écran les porte. */
export type CasesDuSiret = {
  nom: string;
  /** La pastille enregistrée : `null` tant qu'il ne l'a pas touchée. */
  civilite: CiviliteClient | null;
  telephone: string;
  email: string;
  /** L'adresse du client ; sur la fiche de création, celle du chantier. */
  adresse: string;
  /**
   * La seconde adresse de la fiche de création, celle du client quand elle
   * diffère du chantier ; `null` sur un écran qui n'en a qu'une.
   */
  adresseClient: string | null;
  /** La case porte « FR » d'office : vide, pour `numeroTvaVide`. */
  numeroTva: string;
};

type CaseDuSiret = keyof CasesDuSiret;

/** Pour chaque case que le SIRET a changée : ce qu'elle portait, ce qu'il y a mis. */
export type Remplissage = { [K in CaseDuSiret]?: { avant: CasesDuSiret[K]; mis: CasesDuSiret[K] } };

/**
 * Ce que l'arrivée de la fiche écrit. `civiliteVue` est la pastille que
 * l'écran montre (allumée par « SARL » dans le nom, `pastilleVue`) : c'est
 * elle qui dit quelles cases existent. Une case qui porte déjà ce que le
 * SIRET y mettrait n'est pas comptée : la ligne verte ne dit que ce qui a
 * changé, et « Annuler » ne touche qu'à lui.
 */
export function remplirDepuisLeSiret(
  fiche: FicheDuClientProposee,
  cases: CasesDuSiret,
  civiliteVue: CiviliteClient | null
): Remplissage {
  const r: Remplissage = {};
  const mettre = <K extends CaseDuSiret>(k: K, mis: CasesDuSiret[K]) => {
    if (mis !== cases[k]) (r as Record<K, { avant: CasesDuSiret[K]; mis: CasesDuSiret[K] }>)[k] = { avant: cases[k], mis };
  };

  if (fiche.nom) mettre("nom", fiche.nom);
  if (fiche.adresse) {
    if (cases.adresseClient === null) {
      if (!memeAdresse(cases.adresse, fiche.adresse)) mettre("adresse", fiche.adresse);
    } else {
      const ou = ouVaLAdresseDuRegistre(cases.adresse, fiche.adresse);
      if (ou === "chantier") mettre("adresse", fiche.adresse);
      else if (ou === "client" && !memeAdresse(cases.adresseClient, fiche.adresse)) mettre("adresseClient", fiche.adresse);
    }
  }
  // Une mairie n'a pas de case TVA : la sienne, c'est le code service.
  if (fiche.administration && civiliteVue !== "public") mettre("civilite", "public");
  // **Sinon, « Entreprise » que l'écran montre se fige** : allumée par le nom
  // (« SARL Leroy »), elle s'éteindrait sous le nom du registre, qui ne porte
  // pas sa forme (« LEROY ET FILS »), et la case du SIRET avec elle.
  else if (!fiche.administration && civiliteVue === "entreprise") mettre("civilite", "entreprise");
  const civilite = r.civilite ? r.civilite.mis : civiliteVue;

  if (fiche.numeroTva && casesDuClient(civilite).numeroTva && numeroTvaVide(cases.numeroTva)) mettre("numeroTva", fiche.numeroTva);
  // **Le numéro s'écrit comme quand il le tape**, par la même fonction : la
  // case le montre espacé, et « Annuler » le reconnaît à cette écriture.
  if (fiche.telephone && !cases.telephone.trim()) mettre("telephone", espacerNumero(fiche.telephone).valeur);
  if (fiche.email && !cases.email.trim()) mettre("email", fiche.email);
  return r;
}

/** Les cases à écrire, telles que le remplissage les a mises. */
export function casesDuRemplissage(remplissage: Remplissage): Partial<CasesDuSiret> {
  const cases: Partial<CasesDuSiret> = {};
  for (const k of Object.keys(remplissage) as CaseDuSiret[]) {
    const fait = remplissage[k];
    if (fait) (cases as Record<CaseDuSiret, unknown>)[k] = fait.mis;
  }
  return cases;
}

/**
 * « Annuler » : chaque case reprend ce qu'elle portait. **Une case qu'il a
 * retouchée depuis reste la sienne** : il corrige l'adresse reprise, puis
 * annule, et ne perd pas sa correction.
 */
export function annulerLeRemplissage(remplissage: Remplissage, cases: CasesDuSiret): Partial<CasesDuSiret> {
  const rendu: Partial<CasesDuSiret> = {};
  for (const k of Object.keys(remplissage) as CaseDuSiret[]) {
    const fait = remplissage[k];
    if (fait && cases[k] === fait.mis) (rendu as Record<CaseDuSiret, unknown>)[k] = fait.avant;
  }
  return rendu;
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
 * La ligne verte sous le SIRET : ce qu'il a rempli, en toutes lettres.
 * « Client public » tant que la pastille l'est : repassée sur Entreprise, la
 * ligne mentirait. Rien de rempli : `""`, et l'écran ne montre rien.
 */
export function phraseDuRemplissage(remplissage: Remplissage, civilite: CiviliteClient | null): string {
  const pris = [
    remplissage.nom && "nom",
    (remplissage.adresse || remplissage.adresseClient) && "adresse",
    remplissage.telephone && "téléphone",
    remplissage.email && "e-mail",
    remplissage.numeroTva && "n° TVA",
  ].filter((m): m is string => Boolean(m));
  const public_ = remplissage.civilite?.mis === "public" && civilite === "public" ? "Client public." : "";
  if (pris.length === 0) return public_;
  const liste = pris.length === 1 ? pris[0] : `${pris.slice(0, -1).join(", ")} et ${pris[pris.length - 1]}`;
  return [`Repris du SIRET : ${liste}.`, public_].filter(Boolean).join(" ");
}
