import Decimal from "decimal.js";
import type { FacturePdfData } from "@/server/pdf/facture-pdf";
import { duJourAuJourEnEntier, jourDeLettre, jourNumerique } from "./jour";
import { ceQueLaFactureCauseAttend, type AttenteDeLArtisan } from "./mentions-manquantes";

/**
 * LA FACTURE QU'ATLAS ADRESSE À L'ARTISAN POUR SON ABONNEMENT — ses réponses
 * du 5 novembre 2026 : Atlas est soumis à la TVA, et sa facture est en
 * Factur-X. Décision prise le même jour (`TODO.md`) : **Atlas la fait
 * lui-même**, Stripe ne fait qu'encaisser, avec le code Factur-X des artisans
 * (`src/lib/facture-x.ts`, `src/server/pdf/facture-x-pdf.ts`). Une seule façon
 * de fabriquer une facture dans le dépôt.
 *
 * Règle pure : elle prend ce que Stripe a encaissé, l'identité d'Atlas et celle
 * de l'artisan, et rend la donnée du papier. **Rien ne s'invente**
 * (`docs/AGENT.md` §3) : une identité d'Atlas incomplète, ou des montants qui
 * ne se recoupent pas, et elle refuse en le disant.
 */

/** Qui vend : Atlas. Lu dans la configuration (`ATLAS_VENDEUR_*`), jamais deviné. */
export type VendeurAtlas = {
  nom: string | null;
  adresse: string | null;
  siret: string | null;
  numeroTva: string | null;
  email: string | null;
};

/** Qui achète : l'artisan, tel que ses réglages d'identité le disent au jour du paiement. */
export type AcheteurAtlas = {
  nom: string;
  adresse: string | null;
  siret: string | null;
  /** Le registre des entreprises ne l'a pas encore confirmé (migration 0196). */
  siretAConfirmer: boolean;
  numeroTva: string | null;
};

/** Ce que Stripe a encaissé, en centimes : le prix, sa TVA, le total. */
export type EncaissementAtlas = {
  htCentimes: number;
  tvaCentimes: number;
  ttcCentimes: number;
  /** Le taux en pour cent, celui de `TVA_ABONNEMENT_POURCENT` au jour du paiement. */
  tauxPourcent: number;
  /** « Artisan », « Entreprise »… */
  formuleNom: string;
  /** `AAAA-MM-JJ`, la période payée. */
  periodeDebut: string;
  periodeFin: string;
  /** `AAAA-MM-JJ`, le jour du paiement : celui de l'émission, ou avant si elle a attendu. */
  payeeLe: string;
};

/**
 * Ce qu'une facture Cause attend avant de partir : le SIRET ou l'adresse de
 * l'artisan, que le registre confirme son SIRET, ou l'identité de Cause
 * elle-même. Le paiement attend dans la file (`factures_atlas_en_attente`)
 * plutôt que d'être perdu.
 */
/** Ce que la facture Cause attend : de l'artisan ou du registre (`ceQueLaFactureCauseAttend`), ou de Cause. */
export type AttenteDeLaFactureCause = AttenteDeLArtisan | "identite-de-cause";

/** La phrase de chaque attente de l'artisan, au long : la raison que le journal garde. */
const RAISON_DE_L_ATTENTE: Record<AttenteDeLArtisan, string> = {
  siret: "L'artisan n'a pas encore donné son SIRET.",
  "siret-registre": "Le registre des entreprises n'a pas encore confirmé son SIRET.",
  adresse: "L'artisan n'a pas encore donné son adresse.",
};

/**
 * Le numéro : `AT`, l'année, et le rang sur six chiffres. **Le rang est
 * continu sur toutes les années** (un seul compteur, `compteur_factures_atlas`) :
 * une suite sans trou est ce qu'un contrôle regarde, et repartir à 1 chaque
 * année obligerait à prouver qu'aucune n'a été sautée entre deux.
 */
export function numeroFactureAtlas(rang: number, annee: number): string {
  return `AT${annee}-${String(rang).padStart(6, "0")}`;
}

export type ResultatFactureAtlas =
  | { ok: true; donnees: FacturePdfData }
  | { ok: false; raison: string; attend?: AttenteDeLaFactureCause[] };

export function donneesFactureAtlas(p: {
  vendeur: VendeurAtlas;
  acheteur: AcheteurAtlas;
  numero: string;
  /** `AAAA-MM-JJ`, le jour où elle s'écrit : celui du paiement d'ordinaire, plus tard si elle a attendu. */
  dateEmission: string;
  encaissement: EncaissementAtlas;
}): ResultatFactureAtlas {
  const { vendeur, acheteur, encaissement: e } = p;

  // **Les montants se recoupent, ou rien ne part.** Le XML recalcule le total
  // depuis la ligne et le taux ; un écart d'un centime ferait refuser la pièce
  // par la plateforme, et une facture dont la TVA ne vient pas du taux dirait
  // autre chose que ce qui a été prélevé. **Avant ce qui attend** : figés au
  // paiement, ils ne changeront plus, et une pièce qui ne se recoupe pas
  // n'entre pas dans la file, où elle bloquerait celles d'après.
  const ht = new Decimal(e.htCentimes).div(100);
  const tvaAttendue = ht.mul(e.tauxPourcent).div(100).toDecimalPlaces(2);
  const tva = new Decimal(e.tvaCentimes).div(100);
  const ttc = new Decimal(e.ttcCentimes).div(100);
  if (!tva.eq(tvaAttendue) || !ht.plus(tva).eq(ttc)) {
    return {
      ok: false,
      raison: `Les montants encaissés ne se recoupent pas (${ht.toFixed(2)} HT, ${tva.toFixed(2)} de TVA, ${ttc.toFixed(2)} TTC).`,
    };
  }

  const manque = (
    [
      ["la raison sociale", vendeur.nom],
      ["l'adresse", vendeur.adresse],
      ["le SIRET", vendeur.siret],
      ["le numéro de TVA", vendeur.numeroTva],
    ] as const
  )
    .filter(([, v]) => !v?.trim())
    .map(([nom]) => nom);
  // **Ce qui manque attend, sans rien perdre** : le SIRET ou l'adresse de
  // l'artisan, et l'identité de Cause. Une facture sans l'identité de Cause ne
  // part jamais ; son paiement attend qu'elle soit complète.
  const artisan = ceQueLaFactureCauseAttend(acheteur);
  const attend: AttenteDeLaFactureCause[] = manque.length > 0 ? [...artisan, "identite-de-cause"] : artisan;
  if (attend.length > 0) {
    const raisons = [
      ...artisan.map((c) => RAISON_DE_L_ATTENTE[c]),
      ...(manque.length > 0 ? [`L'identité de Cause est incomplète (${manque.join(", ")}).`] : []),
    ];
    return { ok: false, raison: raisons.join(" "), attend };
  }

  const montant = ht.toFixed(2);
  return {
    ok: true,
    donnees: {
      numeroCommercial: p.numero,
      dateEmission: p.dateEmission,
      // Déjà payée quand elle naît : Stripe a encaissé avant.
      dateEcheance: p.dateEmission,
      // Le papier ne dit rien à payer, la Factur-X rien de dû (sa réponse du
      // 28 décembre 2026, *« ok retire »*) ; « Payée par carte le … » le dit.
      naitPayee: true,
      // Un abonnement à un logiciel n'a pas de chantier : sans cela, le papier
      // recopiait l'adresse de l'artisan sous « Lieu des travaux ».
      sansLieuDesTravaux: true,
      regimeTva: "assujettie",
      // Un abonnement à un logiciel est une prestation de services : la
      // mention de la catégorie (CGI, ann. II, art. 242 nonies A, I-8° bis)
      // et le cadre de facturation (BT-23) le disent.
      categorieOperations: "prestations",
      entrepriseNom: vendeur.nom!.trim(),
      entrepriseAdresse: vendeur.adresse,
      entrepriseSiret: vendeur.siret,
      entrepriseNumeroTva: vendeur.numeroTva,
      entrepriseEmail: vendeur.email,
      clientNom: acheteur.nom,
      // **L'acheteur d'Atlas est toujours une entreprise** : l'artisan. Le
      // dire, plutôt que laisser `estUneEntreprise` le deviner sur son nom,
      // c'est ce qui fait partir la Factur-X et la mention des 40 € (L441-10).
      clientCivilite: "entreprise",
      clientAdresse: acheteur.adresse,
      clientSiret: acheteur.siret,
      clientNumeroTva: acheteur.numeroTva,
      // Le jour du paiement, écrit : celui de l'émission, ou plus tôt quand la
      // facture a attendu le SIRET ou l'adresse (« à l'émission » y mentirait).
      conditionsPaiement: `Payée par carte le ${jourDeLettre(e.payeeLe)}.`,
      devise: "EUR",
      tauxTva: new Decimal(e.tauxPourcent).toFixed(2),
      totalHt: montant,
      totalTva: tva.toFixed(2),
      totalTtc: ttc.toFixed(2),
      lignes: [
        {
          libelle: `Abonnement Cause ${e.formuleNom}, ${duJourAuJourEnEntier(e.periodeDebut, e.periodeFin, jourNumerique)}`,
          quantite: "1",
          prixUnitaire: montant,
          montant,
          unite: "forfait",
        },
      ],
    },
  };
}
