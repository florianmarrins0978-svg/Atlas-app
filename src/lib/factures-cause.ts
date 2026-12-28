import { nombreAccorde } from "./accord";
import { enListe } from "./en-liste";
import { centimesEnEuros, enEuros, sommeDesMontants } from "./euros";
import type { AttenteDeLaFactureCause } from "./facture-atlas";
import { jourEtMois, moisEnTitre, premierDesDeux } from "./jour";
import type { RegistreQuiBloque } from "./relances-facture-cause";
import type { Cellule, Feuille } from "./xlsx";

/**
 * LES FACTURES CAUSE, À L'ÉDITEUR SEUL — sa demande du 28 décembre 2026 :
 * *« il faudrait un endroit où je range les factures de mes clients […] et les
 * factures en attente pas parties il faut que je puisse les voir »*, et sa
 * réponse *« Je choisis à et à »* (la A de `appli/soignee/factures-cause.html`) :
 * une porte dans Réglages, au-dessus des idées reçues, et un écran à deux
 * onglets. Ici, ses mots ; l'écran ne décide de rien.
 */

/** Une facture Cause partie, telle que l'écran et le fichier du comptable la lisent. */
export type FactureCauseEmise = {
  id: string;
  numero: string;
  /** `AAAA-MM-JJ`. */
  emiseLe: string;
  totalHt: string;
  totalTva: string;
  totalTtc: string;
  /** L'abonné, tel que la facture l'a nommé. */
  abonne: string;
  siret: string | null;
  periodeDebut: string;
  periodeFin: string;
  /** La clé de son PDF dans le stockage. */
  pdf: string;
};

/** Ce qu'elle attend, dans l'ordre où il se règle : l'abonné d'abord, Cause ensuite. */
const MOTS_DE_L_ATTENTE: Record<AttenteDeLaFactureCause, string> = {
  siret: "son SIRET",
  adresse: "son adresse",
  "siret-registre": "le registre",
  "identite-de-cause": "l'identité de Cause",
};

/**
 * Le registre a répondu, et ce n'est pas un SIRET qu'il confirme
 * (`ceQueDitLeRegistre`) : elle n'attend plus le registre, elle attend un autre
 * numéro de l'artisan.
 */
const MOTS_DU_REGISTRE_QUI_BLOQUE: Record<RegistreQuiBloque, string> = {
  inconnu: "un SIRET connu du registre",
  ferme: "le SIRET d'un établissement ouvert",
};

/**
 * Ce qui retient un paiement dans la file : ce que sa facture attend ;
 * « part » quand rien ne manque plus et qu'elle n'attend que le réveil de
 * l'heure (`faireAvancerLesFacturesCause`) ; « refusee » pour un refus qui
 * n'est pas une attente, que le journal dit (`ecrireCellesQuiAttendent`).
 */
export type RetenueDeLaFacture = readonly AttenteDeLaFactureCause[] | "part" | "refusee";

/** « Attend son SIRET », « Attend le registre », « Attend son SIRET et son adresse ». */
export function etatDeLAttente(retenue: RetenueDeLaFacture, registre: RegistreQuiBloque | null): string {
  if (retenue === "part") return "Part dans l'heure";
  if (retenue === "refusee") return "Refusée, voir le journal";
  const ordre = Object.keys(MOTS_DE_L_ATTENTE) as AttenteDeLaFactureCause[];
  const mots = ordre
    .filter((a) => retenue.includes(a))
    .map((a) => (a === "siret-registre" && registre ? MOTS_DU_REGISTRE_QUI_BLOQUE[registre] : MOTS_DE_L_ATTENTE[a]));
  return `Attend ${enListe(mots)}`;
}

/**
 * « 46,80 € payés le 6 décembre. Relancé le 9, puis le 16 décembre. » Les
 * relances comptées sont celles parties depuis ce paiement : une plus
 * ancienne relançait une attente déjà réglée. Sans relance, une attente du
 * registre dit qu'il est redemandé, chaque heure (`redemanderLeRegistrePourLaFile`).
 */
export function ligneDeLAttente(o: {
  ttcCentimes: number;
  payeeLe: string;
  retenue: RetenueDeLaFacture;
  relancesLe: readonly string[];
}): string {
  const payee = `${centimesEnEuros(o.ttcCentimes)} payés le ${jourEtMois(o.payeeLe)}.`;
  const relances = o.relancesLe.filter((j) => j >= o.payeeLe).sort();
  const derniere = relances.at(-1);
  const registre = Array.isArray(o.retenue) && o.retenue.includes("siret-registre");
  if (derniere === undefined) return registre ? `${payee} Le registre est redemandé chaque heure.` : payee;
  if (relances.length === 1) return `${payee} Relancé le ${jourEtMois(derniere)}.`;
  if (relances.length === 2) return `${payee} Relancé le ${premierDesDeux(relances[0], derniere)}, puis le ${jourEtMois(derniere)}.`;
  return `${payee} Relancé ${relances.length} fois, la dernière le ${jourEtMois(derniere)}.`;
}

/** « AT2026-000014, 46,80 €, le 27 décembre. » */
export function ligneDeLaFactureEmise(f: Pick<FactureCauseEmise, "numero" | "totalTtc" | "emiseLe">): string {
  return `${f.numero}, ${enEuros(f.totalTtc)}, le ${jourEtMois(f.emiseLe)}.`;
}

/** Un mois des factures émises : sa phrase en tête, son bouton quand il est passé. */
export type MoisDesFactures = { cle: string; phrase: string; bouton: string; factures: FactureCauseEmise[] };

/**
 * Le mois en cours d'abord, même vide (il dit « aucune facture »), puis les
 * autres du plus récent au plus ancien ; dans un mois, la plus récente en tête.
 */
export function moisDesFactures(factures: readonly FactureCauseEmise[], aujourdHui: string): MoisDesFactures[] {
  const parMois = new Map<string, FactureCauseEmise[]>([[aujourdHui.slice(0, 7), []]]);
  for (const f of factures) {
    const siennes = parMois.get(f.emiseLe.slice(0, 7));
    if (siennes) siennes.push(f);
    else parMois.set(f.emiseLe.slice(0, 7), [f]);
  }
  return [...parMois.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([cle, siennes]) => {
      const total = siennes.length === 0 ? "aucune facture" : `${nombreAccorde(siennes.length, "facture", "factures")}, ${enEuros(sommeDesMontants(siennes.map((f) => f.totalTtc)))}`;
      const bouton = `${moisEnTitre(cle)} : ${total}`;
      const tri = [...siennes].sort((a, b) => b.emiseLe.localeCompare(a.emiseLe) || b.numero.localeCompare(a.numero));
      return { cle, phrase: `${bouton}.`, bouton, factures: tri };
    });
}

/** « 2 en attente » sur la porte, à l'or ; rien quand rien n'attend. */
export function etatDeLaPorte(enAttente: number): string | null {
  return enAttente === 0 ? null : `${enAttente} en attente`;
}

const TITRES = ["Numéro", "Date", "Abonné", "SIRET", "Du", "Au", "HT", "TVA", "TTC"];

/**
 * « Pour votre comptable » : l'année en cours et la précédente (celle qu'elle
 * clôt en début d'année), chacune dans son dossier, avec sa liste et les PDF.
 * Le nom dit Cause, comme tout fichier qu'il range (`CLAUDE.md` §3).
 */
export function fichiersPourLeComptable(
  factures: readonly FactureCauseEmise[],
  aujourdHui: string
): {
  nom: string;
  annees: { annee: number; liste: { nom: string; feuille: Feuille }; pdfs: { chemin: string; cle: string }[] }[];
} {
  const courante = Number(aujourdHui.slice(0, 4));
  const annees = [courante, courante - 1].map((annee) => {
    const siennes = factures.filter((f) => Number(f.emiseLe.slice(0, 4)) === annee).sort((a, b) => a.numero.localeCompare(b.numero));
    const lignes: Cellule[][] = [
      TITRES.map((v): Cellule => ({ t: "texte", v, gras: true })),
      ...siennes.map((f): Cellule[] => [
        { t: "texte", v: f.numero },
        { t: "date", v: f.emiseLe },
        { t: "texte", v: f.abonne },
        f.siret ? { t: "texte", v: f.siret } : { t: "vide" },
        { t: "date", v: f.periodeDebut },
        { t: "date", v: f.periodeFin },
        { t: "nombre", v: Number(f.totalHt) },
        { t: "nombre", v: Number(f.totalTva) },
        { t: "nombre", v: Number(f.totalTtc) },
      ]),
    ];
    return {
      annee,
      liste: { nom: `${annee}/Factures Cause ${annee}.xlsx`, feuille: { nom: `Factures Cause ${annee}`, largeurs: [16, 12, 30, 20, 12, 12, 10, 10, 10], lignes } },
      pdfs: siennes.map((f) => ({ chemin: `${annee}/${f.numero}.pdf`, cle: f.pdf })),
    };
  });
  return { nom: `Factures Cause ${courante - 1} et ${courante}.zip`, annees };
}
