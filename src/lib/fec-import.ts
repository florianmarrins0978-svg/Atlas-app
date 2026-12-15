import { intituleDuCompte, nomCategorie, type CleCompta } from "./categories-comptables";
import { codeDuTiers, tauxEnMots, type EncaissementEnEspeces, type LigneComptable, type RangDuRegistre, type ReglementDeFacture } from "./dossier-du-comptable";
import { libelleDeLaCorrection, type Correction } from "./ecritures-correctives";

/**
 * LE FEC D'IMPORT DU DOSSIER : les écritures en partie double, au format du
 * fichier des écritures comptables (article A47 A-1 du livre des procédures
 * fiscales), pour que le logiciel du comptable les reprenne sans saisie.
 *
 * **Ce fichier n'est PAS le FEC de l'exercice**, et son nom le dit. Le FEC
 * légal se nomme `SirenFECAAAAMMJJ` (date de clôture) et seul le logiciel qui
 * tient la comptabilité le produit (BOI-CF-IOR-60-40-20, § 10 et 40) : Cause
 * ne prend pas ce nom, pour qu'aucun des deux ne passe pour l'autre. Sa
 * colonne ValidDate reste vide pour la même raison : ce n'est pas Cause qui
 * valide une écriture, c'est le comptable.
 *
 * **Cinq journaux** : VT les ventes, HA les factures de fournisseur, BQ la
 * banque, CA la caisse, OD ce qui corrige un dossier arrêté sans passer par
 * la banque ni la caisse (`ecritures-correctives.ts`). Un ticket ou un prélèvement payé sur le moment va
 * droit de la banque à son compte : il n'a jamais été une dette.
 *
 * **Les espèces passent par la caisse** (sa planche « Le FEC, deux cas »,
 * validée le 29 novembre 2026) : un paiement noté « espèces » entre au 530
 * au jour où il est reçu, et la TVA qu'il rend due passe comme pour un
 * virement ; déposé à la banque, il sort de la caisse et arrive au 512 par le
 * compte des virements internes (58), qui revient à zéro (plan comptable
 * 2026, art. 1215-58). Le 531 « Caisse siège social » n'existe plus dans le
 * plan comptable de 2026 : le 530 est la subdivision du 53.
 *
 * **La TVA d'une vente suit son régime.** Aux encaissements (les travaux, le
 * cas courant), elle attend au 44574 que le client paie, puis passe au 44571
 * au prorata de chaque paiement ; aux débits, elle est due dès la facture. En
 * franchise, aucune TVA ne s'écrit.
 *
 * **Le lettrage** relie une facture à ce qui la solde dans CE fichier : la
 * facture de fournisseur et son paiement, la vente et les virements de son
 * client et ses espèces quand ils la soldent ici, avoirs compris. Une facture
 * que ce fichier ne solde pas reste ouverte : la lettrer mentirait.
 */

export type Journal = "VT" | "HA" | "BQ" | "CA" | "OD";
const NOM_JOURNAL: Record<Journal, string> = { VT: "Ventes", HA: "Achats", BQ: "Banque", CA: "Caisse", OD: "Opérations diverses" };

/** Les numéros des comptes que le dossier emploie hors des catégories de dépenses. */
export type ComptesDuDossier = Record<"clients" | "fournisseurs" | "banque" | "caisse" | "ventes" | "tvaCollectee" | "tvaEnAttente" | "tvaDeductible" | "tvaAutoliquidee" | "attente", string>;

export type EcritureFec = {
  journal: Journal;
  num: string;
  date: string;
  compte: string;
  compteLib: string;
  aux: string;
  auxLib: string;
  piece: string;
  pieceDate: string;
  lib: string;
  /** En centimes. */
  debit: number;
  credit: number;
  lettre: string;
  dateLettre: string;
};

export type EntreeDuFec = {
  du: string;
  au: string;
  exigibilite: "encaissements" | "debits";
  franchise: boolean;
  comptes: ComptesDuDossier;
  /** Les ventes de la période, avoirs compris (`registreDesVentes`). */
  ventes: readonly RangDuRegistre[];
  lignes: readonly LigneComptable[];
  /** Les paiements reçus en espèces de la période (`encaissementsEnEspeces`). */
  especes: readonly EncaissementEnEspeces[];
  /** Ce que le dossier corrige d'un dossier arrêté (`correctionsDuDossier`). */
  corrections: readonly Correction[];
};

export const COLONNES_FEC = [
  "JournalCode",
  "JournalLib",
  "EcritureNum",
  "EcritureDate",
  "CompteNum",
  "CompteLib",
  "CompAuxNum",
  "CompAuxLib",
  "PieceRef",
  "PieceDate",
  "EcritureLib",
  "Debit",
  "Credit",
  "EcritureLet",
  "DateLet",
  "ValidDate",
  "Montantdevise",
  "Idevise",
] as const;

type Mouvement = { compte: string; lib?: string; aux?: string; auxLib?: string; debit?: number; credit?: number; lettre?: string; dateLettre?: string };

/** Le code de lettrage : AA, AB, … AZ, BA. Deux lettres suffisent à 676 rapprochements par dossier. */
function lettreDe(n: number): string {
  const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return n < 676 ? `${a[Math.floor(n / 26)]}${a[n % 26]}` : `${a[Math.floor(n / 676) % 26]}${a[Math.floor(n / 26) % 26]}${a[n % 26]}`;
}

export function ecrituresDuDossier(e: EntreeDuFec, intitule: (compte: string, cle?: CleCompta) => string = libelleDuCompte): EcritureFec[] {
  const brutes: (Omit<EcritureFec, "num"> & { ordre: number })[] = [];
  let ordre = 0;
  const ecrire = (journal: Journal, date: string, piece: string, pieceDate: string, lib: string, mouvements: Mouvement[]) => {
    ordre += 1;
    for (const m of mouvements) {
      if (!m.debit && !m.credit) continue;
      brutes.push({
        journal,
        date,
        compte: m.compte,
        compteLib: m.lib ?? intitule(m.compte),
        aux: m.aux ?? "",
        auxLib: m.auxLib ?? "",
        piece,
        pieceDate,
        lib,
        debit: m.debit ?? 0,
        credit: m.credit ?? 0,
        lettre: m.lettre ?? "",
        dateLettre: m.dateLettre ?? "",
        ordre,
      });
    }
  };
  const { comptes: C } = e;
  const tvaDeVente = e.exigibilite === "encaissements" ? C.tvaEnAttente : C.tvaCollectee;
  let lettres = 0;

  // ─── Ce qui solde une vente ICI : ses avoirs de la période, ses virements et ses espèces du dossier.
  const recusDe = new Map<string, { jour: string; montant: number }[]>();
  const recu = (numero: string, jour: string, montant: number) => recusDe.set(numero, [...(recusDe.get(numero) ?? []), { jour, montant }]);
  for (const l of e.lignes) if (l.facture) recu(l.facture.numero, l.jour, l.ttc);
  for (const x of e.especes) recu(x.facture.numero, x.jour, x.montant);
  const lettreDeLaFacture = new Map<string, { lettre: string; date: string }>();
  for (const v of e.ventes.filter((r) => r.genre === "facture")) {
    const avoirs = e.ventes.filter((r) => r.genre === "avoir" && r.facture === v.numero);
    const recus = recusDe.get(v.numero) ?? [];
    const solde = v.ttc + avoirs.reduce((s, a) => s + a.ttc, 0) - recus.reduce((s, r) => s + r.montant, 0);
    if (solde === 0 && (recus.length > 0 || avoirs.length > 0)) {
      const dates = [...avoirs.map((a) => a.date), ...recus.map((r) => r.jour)].sort();
      lettreDeLaFacture.set(v.numero, { lettre: lettreDe(lettres++), date: dates.at(-1)! });
    }
  }
  const lettreDuClient = (numero: string) => lettreDeLaFacture.get(numero);

  // ─── VT : les ventes de la période, puis leurs avoirs, au journal des ventes.
  for (const v of e.ventes) {
    const aux = codeDuTiers(v.client);
    const l = lettreDuClient(v.facture);
    const client: Mouvement = { compte: C.clients, aux, auxLib: v.client, lettre: l?.lettre, dateLettre: l?.date };
    const tva = e.franchise ? [] : v.parTaux.filter((t) => t.tva !== 0);
    const ht = e.franchise ? v.ttc : v.ht;
    if (v.genre === "facture") {
      ecrire("VT", v.date, v.numero, v.date, `Facture ${v.numero}, ${v.client}`, [
        { ...client, debit: v.ttc },
        { compte: C.ventes, credit: ht },
        ...tva.map((t) => ({ compte: tvaDeVente, lib: libelleTva(tvaDeVente, t.taux, intitule), credit: t.tva })),
      ]);
    } else {
      // Un avoir retire : ses montants sont négatifs dans le registre, ses
      // écritures passent de l'autre côté, toujours positives.
      ecrire("VT", v.date, v.numero, v.date, `Avoir ${v.numero} sur ${v.facture}, ${v.client}`, [
        { ...client, credit: -v.ttc },
        { compte: C.ventes, debit: -ht },
        ...tva.map((t) => ({ compte: tvaDeVente, lib: libelleTva(tvaDeVente, t.taux, intitule), debit: -t.tva })),
      ]);
    }
  }

  // Aux encaissements, la TVA de ce que le client paie devient due : celle que
  // l'écran TVA compte pour ce règlement (`reglementDe`), un virement ou des
  // espèces, la même règle. Celle d'un règlement retiré repasse en attente
  // par la même porte.
  const aDue = (tva: number) => (!e.franchise && e.exigibilite === "encaissements" ? tva : 0);
  const partDue = (f: ReglementDeFacture) => aDue(f.tvaDue);

  // ─── CA : les paiements reçus en espèces, au journal de caisse.
  for (const x of e.especes) {
    const lettre = lettreDuClient(x.facture.numero);
    const part = partDue(x.facture);
    ecrire("CA", x.jour, x.facture.numero, x.jour, `Règlement en espèces, ${x.facture.client}`, [
      { compte: C.caisse, debit: x.montant },
      { compte: C.clients, aux: codeDuTiers(x.facture.client), auxLib: x.facture.client, credit: x.montant, lettre: lettre?.lettre, dateLettre: lettre?.date },
      { compte: C.tvaEnAttente, debit: part },
      { compte: C.tvaCollectee, credit: part },
    ]);
  }

  // ─── Ce que le dossier corrige d'un dossier arrêté, au jour du geste. Rien
  // n'y est lettré : la vente qu'elles touchent est dans un autre fichier.
  for (const c of e.corrections) {
    const lib = libelleDeLaCorrection(c);
    const client: Mouvement = { compte: C.clients, aux: codeDuTiers(c.client), auxLib: c.client };
    const attente: Mouvement = { compte: C.attente, lib: intitule(C.attente, "aClasser") };
    const part = aDue(c.tva);
    if (c.genre === "virement-note") {
      ecrire("OD", c.jour, c.facture, c.jour, lib, [
        { ...attente, debit: c.montant },
        { ...client, credit: c.montant },
        { compte: C.tvaEnAttente, debit: part },
        { compte: C.tvaCollectee, credit: part },
      ]);
      continue;
    }
    const especes = c.genre === "especes-annulees";
    ecrire(especes ? "CA" : "OD", c.jour, c.facture, c.jour, lib, [
      { ...client, debit: c.montant },
      especes ? { compte: C.caisse, credit: c.montant } : { ...attente, credit: c.montant },
      { compte: C.tvaCollectee, debit: part },
      { compte: C.tvaEnAttente, credit: part },
    ]);
  }

  // ─── Les lignes de la banque.
  for (const l of e.lignes) {
    const lib = l.libelle || nomCategorie(l.cle);
    if (l.sens === "entree") {
      if (l.cle === "clients") {
        const client = l.facture?.client ?? l.tiers;
        const lettre = l.facture ? lettreDuClient(l.facture.numero) : undefined;
        const part = l.facture ? partDue(l.facture) : 0;
        ecrire("BQ", l.jour, l.ref, l.jour, lib, [
          { compte: C.banque, debit: l.ttc },
          { compte: C.clients, aux: codeDuTiers(client), auxLib: client ?? "Divers", credit: l.ttc, lettre: lettre?.lettre, dateLettre: lettre?.date },
          { compte: C.tvaEnAttente, debit: part },
          { compte: C.tvaCollectee, credit: part },
        ]);
      } else {
        ecrire("BQ", l.jour, l.ref, l.jour, lib, [
          { compte: C.banque, debit: l.ttc },
          { compte: l.compte, lib: intitule(l.compte, l.cle), credit: l.ttc },
        ]);
        // Les espèces déposées : l'autre moitié du virement interne, la
        // caisse qui se vide du même montant, le même jour.
        if (l.cle === "especesDeposees") {
          ecrire("CA", l.jour, l.ref, l.jour, lib, [
            { compte: l.compte, lib: intitule(l.compte, l.cle), debit: l.ttc },
            { compte: C.caisse, credit: l.ttc },
          ]);
        }
      }
      continue;
    }
    // **L'autoliquidation d'un sous-traitant**, au jour du paiement (rescrit
    // BOI-RES-TVA-000269, 8.4) : la TVA due au 4452, déduite au 44566 ; en
    // franchise, elle ne se déduit pas et pèse sur la charge même.
    if (l.autoliquidee && l.autoliquidee > 0) {
      ecrire("OD", l.jour, l.ref, l.pieceDate ?? l.jour, l.tiers ? `Autoliquidation ${l.tiers}` : `Autoliquidation ${lib}`, [
        e.franchise ? { compte: l.compte, lib: intitule(l.compte, l.cle), debit: l.autoliquidee } : { compte: C.tvaDeductible, debit: l.autoliquidee },
        { compte: C.tvaAutoliquidee, credit: l.autoliquidee },
      ]);
    }
    const charge: Mouvement[] = [
      { compte: l.compte, lib: intitule(l.compte, l.cle), debit: l.ht },
      ...(l.compteTva && l.tva > 0 ? [{ compte: l.compteTva, debit: l.tva }] : []),
    ];
    if (l.achat) {
      // La facture du fournisseur au journal des achats, datée de la pièce ;
      // son paiement en banque ; les deux lettrés ensemble.
      const lettre = lettreDe(lettres++);
      const fournisseur: Mouvement = { compte: C.fournisseurs, aux: codeDuTiers(l.tiers), auxLib: l.tiers ?? "Divers", lettre, dateLettre: l.jour };
      const jourDeLaPiece = l.pieceDate ?? l.jour;
      ecrire("HA", jourDeLaPiece, l.ref, jourDeLaPiece, l.tiers ? `Facture ${l.tiers}` : lib, [...charge, { ...fournisseur, credit: l.ttc }]);
      ecrire("BQ", l.jour, l.ref, l.jour, lib, [
        { ...fournisseur, debit: l.ttc },
        { compte: C.banque, credit: l.ttc },
      ]);
    } else {
      ecrire("BQ", l.jour, l.ref, l.pieceDate ?? l.jour, lib, [...charge, { compte: C.banque, credit: l.ttc }]);
    }
  }

  // Le fichier se trie par journal, puis par date d'écriture ; chaque journal
  // se numérote sans trou dans cet ordre (un achat se date de sa facture, qui
  // peut précéder la ligne de banque d'avant lui). Le numéro porte le premier
  // jour du dossier : deux dossiers n'en partagent jamais un.
  const rangDuJournal: Record<Journal, number> = { VT: 0, HA: 1, BQ: 2, CA: 3, OD: 4 };
  brutes.sort((a, b) => rangDuJournal[a.journal] - rangDuJournal[b.journal] || a.date.localeCompare(b.date) || a.ordre - b.ordre);
  const numeros = new Map<number, string>();
  const compte: Record<Journal, number> = { VT: 0, HA: 0, BQ: 0, CA: 0, OD: 0 };
  const prefixe = e.du.replace(/-/g, "");
  return brutes.map(({ ordre: o, ...b }) => {
    if (!numeros.has(o)) numeros.set(o, `${b.journal}${prefixe}${String(++compte[b.journal]).padStart(4, "0")}`);
    return { ...b, num: numeros.get(o)! };
  });
}

/** L'intitulé d'un compte : celui du plan comptable, sinon le nom de la catégorie qui l'emploie. */
export function libelleDuCompte(compte: string, cle?: CleCompta): string {
  return intituleDuCompte(compte) ?? (cle ? nomCategorie(cle) : `Compte ${compte}`);
}

function libelleTva(compte: string, taux: string, intitule: (c: string) => string): string {
  return `${intitule(compte)}, ${tauxEnMots(taux).replace(" ", " ")}`;
}

/** Ce que les écritures doivent : autant au débit qu'au crédit, écriture par écriture. */
export function ecrituresEquilibrees(ecritures: readonly EcritureFec[]): { ok: boolean; desequilibrees: string[] } {
  const par = new Map<string, number>();
  for (const x of ecritures) par.set(x.num, (par.get(x.num) ?? 0) + x.debit - x.credit);
  const desequilibrees = [...par.entries()].filter(([, s]) => s !== 0).map(([n]) => n);
  return { ok: desequilibrees.length === 0, desequilibrees };
}

// ─── Le fichier lui-même ─────────────────────────────────────────────────────

/** « 1234,56 » : la virgule décimale, aucun séparateur de milliers ; zéro s'écrit « 0,00 ». */
export function montantFec(centimes: number): string {
  const signe = centimes < 0 ? "-" : "";
  const a = Math.abs(centimes);
  return `${signe}${Math.floor(a / 100)},${String(a % 100).padStart(2, "0")}`;
}

const aaaammjj = (iso: string) => iso.replace(/-/g, "");

/** Une valeur de colonne : la tabulation sépare les colonnes, un retour de ligne sépare les écritures. */
const champ = (t: string) => t.replace(/[\t\r\n]+/g, " ").trim();

/** Le texte du fichier : un en-tête, puis une ligne par mouvement, séparés par des tabulations. */
export function texteDuFec(ecritures: readonly EcritureFec[]): string {
  const lignes = [COLONNES_FEC.join("\t")];
  for (const x of ecritures) {
    lignes.push(
      [
        x.journal,
        NOM_JOURNAL[x.journal],
        x.num,
        aaaammjj(x.date),
        x.compte,
        x.compteLib,
        x.aux,
        x.auxLib,
        x.piece,
        aaaammjj(x.pieceDate),
        x.lib,
        montantFec(x.debit),
        montantFec(x.credit),
        x.lettre,
        x.dateLettre ? aaaammjj(x.dateLettre) : "",
        "",
        "",
        "",
      ]
        .map(champ)
        .join("\t")
    );
  }
  return `${lignes.join("\r\n")}\r\n`;
}

/**
 * Le texte en ISO 8859-15, le jeu de caractères que l'administration admet
 * pour le FEC et que tous les logiciels comptables relisent. Il diffère du
 * Latin 1 sur huit cases, dont l'euro (A4). Ce qu'il ne sait pas écrire se
 * ramène à sa lettre sans accent, puis à « ? » : un caractère perdu se voit,
 * un octet faux casserait la ligne.
 */
export function enIso885915(texte: string): Uint8Array {
  const propres: Record<string, number> = { "€": 0xa4, Š: 0xa6, š: 0xa8, Ž: 0xb4, ž: 0xb8, Œ: 0xbc, œ: 0xbd, Ÿ: 0xbe };
  const remplacees = new Set([0xa4, 0xa6, 0xa8, 0xb4, 0xb8, 0xbc, 0xbd, 0xbe]);
  const remplacants: Record<string, string> = { "’": "'", "‘": "'", "“": '"', "”": '"', "–": "-", "—": "-", "…": "...", " ": " ", " ": " " };
  const octets: number[] = [];
  for (const c of texte) {
    const p = propres[c];
    if (p !== undefined) {
      octets.push(p);
      continue;
    }
    const r = remplacants[c] ?? c;
    for (const x of r) {
      const code = x.codePointAt(0)!;
      if (code < 0x100 && !remplacees.has(code)) {
        octets.push(code);
        continue;
      }
      const sansAccent = x.normalize("NFD").replace(/[̀-ͯ]/g, "");
      const s = sansAccent.codePointAt(0)!;
      octets.push(sansAccent.length === 1 && s < 0x100 && !remplacees.has(s) ? s : 0x3f);
    }
  }
  return Uint8Array.from(octets);
}

/**
 * Le nom du fichier : « 123456789_import_FEC_2026-10.txt » pour un mois
 * entier, « …_2026-10-01_2026-10-15.txt » sinon. Jamais le nom légal
 * (`SirenFECAAAAMMJJ`), réservé au FEC de l'exercice.
 */
export function nomDuFec(siret: string | null, du: string, au: string): string {
  const siren = (siret ?? "").replace(/\D/g, "").slice(0, 9) || "sans-siren";
  return `${siren}_import_FEC_${moisEntier(du, au) ?? `${du}_${au}`}.txt`;
}

/**
 * Le mois (« 2026-10 ») quand un dossier le couvre tout entier, du premier au
 * dernier jour ; `null` sinon. Le FEC et le .zip du comptable se nomment par
 * lui : deux règles finiraient par nommer le même dossier de deux façons.
 */
export function moisEntier(du: string, au: string): string | null {
  const [a, m] = au.split("-").map(Number);
  const finDuMois = new Date(Date.UTC(a!, m!, 0)).toISOString().slice(0, 10);
  return du.slice(0, 7) === au.slice(0, 7) && du.endsWith("-01") && au === finDuMois ? du.slice(0, 7) : null;
}
