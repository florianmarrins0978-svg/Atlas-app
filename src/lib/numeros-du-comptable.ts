import { CLES_COMPTA, compteSuggere, numeroDuCompte, type CleCompta, type NumerosChoisis, type Situation } from "./categories-comptables";

/**
 * LES NUMÉROS DE SON COMPTABLE, REPRIS DE SON FEC.
 *
 * Sa question du 30 novembre 2026 : *« mon comptable peut-il me donner un
 * exemple de bilan, pour reprendre tous ces numéros d'un coup ? »*. Un bilan
 * regroupe les comptes ; c'est le FEC qui les porte un par un, et tout cabinet
 * le sort en un clic. Planche : `appli/soignee/numeros-du-comptable.html`,
 * validée le 30.
 *
 * **La règle ne devine rien.** Une catégorie prend le compte du fichier quand
 * il n'y en a qu'UN sous la racine que Cause propose (6061 devient 60610000).
 * Deux comptes ou plus sous la même racine : l'artisan choisit. Aucun : le
 * numéro de Cause reste. L'intitulé du compte aide à choisir, il ne choisit
 * jamais : « Carburants » et « Eau, électricité » se lisent, mais deux
 * cabinets ne les écrivent pas de la même façon.
 */

export type CompteDuFec = { numero: string; intitule: string };

export type LectureDuFec = { ok: true; comptes: CompteDuFec[] } | { ok: false; raison: string };

/**
 * Les comptes d'un FEC : la colonne CompteNum et son intitulé CompteLib, une
 * fois chacun. Le séparateur est la tabulation ou la barre verticale (A 47 A-1
 * du LPF) ; on prend celui de la ligne d'en-tête.
 */
export function lireLesComptesDuFec(texte: string): LectureDuFec {
  const lignes = texte.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  const entete = lignes[0];
  if (!entete) return { ok: false, raison: "Ce fichier est vide." };
  const separateur = entete.includes("\t") ? "\t" : entete.includes("|") ? "|" : null;
  const colonnes = separateur ? entete.split(separateur).map((c) => c.trim().toLowerCase()) : [];
  const iNum = colonnes.indexOf("comptenum");
  const iLib = colonnes.indexOf("comptelib");
  if (!separateur || iNum < 0) return { ok: false, raison: "Ce fichier n'est pas un FEC : demandez à votre comptable son fichier des écritures." };
  const vus = new Map<string, string>();
  for (const ligne of lignes.slice(1)) {
    const cases = ligne.split(separateur!);
    const numero = (cases[iNum] ?? "").trim();
    if (!/^\d{3,10}$/.test(numero) || vus.has(numero)) continue;
    vus.set(numero, iLib >= 0 ? (cases[iLib] ?? "").trim() : "");
  }
  if (vus.size === 0) return { ok: false, raison: "Ce fichier ne porte aucun numéro de compte." };
  const comptes = [...vus].map(([numero, intitule]) => ({ numero, intitule })).sort((a, b) => a.numero.localeCompare(b.numero));
  return { ok: true, comptes };
}

export type NumeroRepris = { cle: CleCompta; propose: string; numero: string; intitule: string };
export type NumeroAChoisir = { cle: CleCompta; racine: string; choix: CompteDuFec[] };
export type Rapprochement = { repris: NumeroRepris[]; aChoisir: NumeroAChoisir[] };

/**
 * Chaque catégorie face aux comptes du fichier. Une catégorie dont le compte
 * unique est déjà son numéro ne figure nulle part : il n'y a rien à reprendre.
 */
export function rapprocher(comptes: readonly CompteDuFec[], situation: Situation, choisis: NumerosChoisis): Rapprochement {
  const repris: NumeroRepris[] = [];
  const aChoisir: NumeroAChoisir[] = [];
  for (const cle of CLES_COMPTA) {
    const racine = compteSuggere(cle, situation);
    const sous = comptes.filter((c) => c.numero.startsWith(racine));
    if (sous.length === 1) {
      const [seul] = sous as [CompteDuFec];
      if (seul.numero !== numeroDuCompte(cle, situation, choisis)) repris.push({ cle, propose: racine, numero: seul.numero, intitule: seul.intitule });
    } else if (sous.length > 1) {
      aChoisir.push({ cle, racine, choix: sous });
    }
  }
  return { repris, aChoisir };
}

/** « Deux comptes », « Trois comptes » : un nombre de comptes dit en mots tant qu'il reste court. */
export function combienDeComptes(n: number): string {
  const mots = ["Aucun compte", "Un compte", "Deux comptes", "Trois comptes", "Quatre comptes", "Cinq comptes"];
  return mots[n] ?? `${n} comptes`;
}
