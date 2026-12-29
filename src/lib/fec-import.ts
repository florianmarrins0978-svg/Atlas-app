import { estPaiementDeClient, libelleDuCompte, nomCategorie, type IntitulesDesComptes } from "./categories-comptables";
import { enMinuscule } from "./capitale";
import { codeDuTiers, surplusDeLaLigne, tauxEnMots, type CleDuMoyen, type LigneComptable, type RangDuRegistre, type ReglementDeFacture, type ReglementDuDossier } from "./dossier-du-comptable";
import type { MoyenDePaiement } from "./acomptes-facture";
import type { Correction } from "./ecritures-correctives";
import type { CeQueLOnFacture } from "./cadre-de-facturation";
import { regimeDeCeQuiEstFacture } from "./exigibilite-tva";
import { jourNumerique } from "./jour";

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
 * banque, CA la caisse, OD les opérations diverses (l'autoliquidation, un
 * moyen non dit, l'apport). Un ticket ou un prélèvement payé sur le moment va
 * droit de la banque à son compte : il n'a jamais été une dette.
 *
 * **Un paiement noté entre par le compte de son moyen** (`cleDuMoyen`, sa
 * planche « Un paiement noté va partout », 15 décembre 2026) : la banque pour
 * un virement, les chèques ou les cartes à encaisser jusqu'à leur remise, la
 * caisse pour des espèces, le compte d'attente quand le moyen n'est pas dit.
 * La ligne de la banque qui l'apporte ensuite le fait passer de ce compte au
 * 512 ; un virement y est déjà, elle n'écrit rien de plus. Retiré après
 * l'arrêt de son dossier, il s'annule au suivant par le compte où se trouve
 * l'argent (`ecritures-correctives.ts`).
 *
 * **Les espèces passent par la caisse** (sa planche « Le FEC, deux cas »,
 * validée le 29 novembre 2026) : déposées à la banque, elles sortent de la
 * caisse et arrivent au 512 par le compte des virements internes (58), qui
 * revient à zéro (plan comptable 2026, art. 1215-58). Le 531 « Caisse siège
 * social » n'existe plus dans le plan comptable de 2026 : le 530 est la
 * subdivision du 53. Un achat en espèces n'y prend que ce qu'elle tient ce
 * jour-là ; le reste, l'artisan l'a sorti de sa poche : un apport, en
 * opérations diverses (`marcheDeLaCaisse`).
 *
 * **Un compte garde un seul intitulé** : le taux d'une ligne de TVA se lit
 * dans son libellé, jamais dans celui du compte, que le logiciel du
 * comptable reprend tel quel.
 *
 * **La TVA d'une vente suit son régime.** Aux encaissements (les travaux, le
 * cas courant), elle attend au 44574 que le client paie, puis passe au 44571
 * au prorata de chaque paiement ; aux débits, elle est due dès la facture. En
 * franchise, aucune TVA ne s'écrit. **Le régime est celui de chaque facture**
 * (`regimeDeCeQuiEstFacture`) : une vente de biens est due dès sa facture,
 * même chez qui reverse aux encaissements.
 *
 * **Le lettrage** relie une facture à ce qui la solde dans CE fichier : la
 * facture de fournisseur et son paiement, la vente et les virements de son
 * client et ses espèces quand ils la soldent ici, avoirs compris. Une facture
 * que ce fichier ne solde pas reste ouverte : la lettrer mentirait.
 */

export type Journal = "VT" | "HA" | "BQ" | "CA" | "OD";
const NOM_JOURNAL: Record<Journal, string> = { VT: "Ventes", HA: "Achats", BQ: "Banque", CA: "Caisse", OD: "Opérations diverses" };

/** Les numéros des comptes que le dossier emploie hors des catégories de dépenses. */
export type ComptesDuDossier = Record<
  "clients" | "acomptesRecus" | "fournisseurs" | "banque" | "caisse" | "chequesAEncaisser" | "cartesAEncaisser" | "aClasser" | "apport" | "ventes" | "tvaCollectee" | "tvaEnAttente" | "tvaDeductible" | "tvaAutoliquidee",
  string
>;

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
  /** Son réglage ; chaque facture le précise par ce qu'elle porte (`regimeDeCeQuiEstFacture`). */
  exigibilite: "encaissements" | "debits";
  franchise: boolean;
  comptes: ComptesDuDossier;
  /** Les ventes de la période, avoirs compris (`registreDesVentes`). */
  ventes: readonly RangDuRegistre[];
  lignes: readonly LigneComptable[];
  /** Les règlements notés de la période, tous moyens confondus, et les acomptes que leur facture n'a pas encore repris (`reglementsEtAcomptesDuDossier`). */
  reglements: readonly ReglementDuDossier[];
  /**
   * Les règlements retirés après l'arrêt du dossier qui les avait rangés,
   * annulés dans celui-ci (`correctionsDuDossier`). `apport` : ce que la
   * caisse n'avait plus pour rendre des espèces, en centimes (`marcheDeLaCaisse`).
   */
  corrections: readonly (Correction & { apport: number })[];
  /**
   * Les lignes d'un dossier arrêté corrigées depuis (migration 0258) : ce que
   * chacune change sur chaque compte, débit moins crédit, en centimes
   * (`comptesDeLaRectification`).
   */
  rectifications: readonly { ref: string; jour: string; pieceDate: string; lib: string; comptes: readonly { compte: string; lib: string; aux: string; auxLib: string; montant: number }[] }[];
  /**
   * La facture d'acompte de chaque acompte qui en a une (migration 0256), par
   * son règlement : sa pièce au FEC. Sa réponse du 22 décembre 2026 à la
   * question 14 : *« Met le numéro que tu penses être le bon, elle pourra le
   * changer »*.
   */
  facturesDAcompte: ReadonlyMap<string, { numero: string; date: string }>;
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

/** `libEcriture` : le libellé de CETTE ligne, quand il précise celui de l'écriture (le taux d'une TVA). */
type Mouvement = { compte: string; lib?: string; libEcriture?: string; aux?: string; auxLib?: string; debit?: number; credit?: number; lettre?: string; dateLettre?: string };

/** Le code de lettrage : AA, AB, … AZ, BA. Deux lettres suffisent à 676 rapprochements par dossier. */
function lettreDe(n: number): string {
  const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return n < 676 ? `${a[Math.floor(n / 26)]}${a[n % 26]}` : `${a[Math.floor(n / 676) % 26]}${a[Math.floor(n / 26) % 26]}${a[n % 26]}`;
}

/** `intitules` : ceux qu'il ou sa comptable a donnés à des comptes (`IntitulesDesComptes`), pour chaque écriture qui les emploie. */
export function ecrituresDuDossier(e: EntreeDuFec, intitules: IntitulesDesComptes = {}): EcritureFec[] {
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
        compteLib: intitules[m.compte] ?? m.lib ?? libelleDuCompte(m.compte),
        aux: m.aux ?? "",
        auxLib: m.auxLib ?? "",
        piece,
        pieceDate,
        lib: m.libEcriture ?? lib,
        debit: m.debit ?? 0,
        credit: m.credit ?? 0,
        lettre: m.lettre ?? "",
        dateLettre: m.dateLettre ?? "",
        ordre,
      });
    }
  };
  const { comptes: C } = e;
  // La TVA de CETTE facture attend-elle le paiement ? Jamais en franchise, ni
  // pour une vente de biens.
  const attendLePaiement = (categorie: CeQueLOnFacture | null) => !e.franchise && regimeDeCeQuiEstFacture(categorie, e.exigibilite) === "encaissements";
  const tvaDeVente = (categorie: CeQueLOnFacture | null) => (attendLePaiement(categorie) ? C.tvaEnAttente : C.tvaCollectee);
  let lettres = 0;

  // ─── Ce qui solde une vente ICI : ses avoirs de la période, ses règlements
  // du dossier, et ce qu'une ligne de la banque apporte au-delà d'eux.
  const recusDe = new Map<string, { jour: string; montant: number }[]>();
  const recu = (numero: string, jour: string, montant: number) => recusDe.set(numero, [...(recusDe.get(numero) ?? []), { jour, montant }]);
  // Un acompte entre au 4191 : la facture ne le reçoit qu'à son émission, quand elle le reprend.
  for (const r of e.reglements) if (r.acompte === null) recu(r.facture.numero, r.jour, r.montant);
  for (const v of e.ventes) for (const a of v.acomptes) recu(v.numero, v.date, a.ttc);
  for (const l of e.lignes) if (l.facture && surplusDeLaLigne(l) !== 0) recu(l.facture.numero, l.jour, surplusDeLaLigne(l));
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
        ...tva.map((t) => ({ compte: tvaDeVente(v.categorie), libEcriture: `Facture ${v.numero}, ${v.client}, TVA ${tauxDuFec(t.taux)}`, credit: t.tva })),
      ]);
      // **Elle reprend ses acomptes** (question 12 au comptable, schéma de
      // son choix « 1 », 22 décembre 2026) : leur base quitte le 4191 pour le
      // 411, et leur TVA, déjà due le jour reçu, sort de celle de la facture
      // pour n'être pas déclarée deux fois.
      if (v.acomptes.length > 0) {
        const ht = v.acomptes.reduce((s, a) => s + (e.franchise ? a.ttc : a.ht), 0);
        const tvaReprise = e.franchise ? 0 : v.acomptes.reduce((s, a) => s + a.tva, 0);
        ecrire("OD", v.date, v.numero, v.date, `Acomptes repris par la facture ${v.numero}, ${v.client}`, [
          { compte: C.acomptesRecus, aux, auxLib: v.client, debit: ht },
          { compte: tvaDeVente(v.categorie), debit: tvaReprise },
          { ...client, credit: ht + tvaReprise },
        ]);
      }
      // Soldée par ses seuls acomptes, la facture rend due à son émission la
      // TVA que le devis n'avait pas dite : l'écran TVA la déclare ce jour-là.
      const ecart = attendLePaiement(v.categorie) ? v.tvaDueALEmission : 0;
      if (ecart !== 0) {
        ecrire("OD", v.date, v.numero, v.date, `TVA due à l'émission de la facture ${v.numero}, ${v.client}`, [
          { compte: C.tvaEnAttente, debit: Math.max(ecart, 0), credit: Math.max(-ecart, 0) },
          { compte: C.tvaCollectee, credit: Math.max(ecart, 0), debit: Math.max(-ecart, 0) },
        ]);
      }
    } else {
      // Un avoir retire : ses montants sont négatifs dans le registre, ses
      // écritures passent de l'autre côté, toujours positives.
      ecrire("VT", v.date, v.numero, v.date, `Avoir ${v.numero} sur ${v.facture}, ${v.client}`, [
        { ...client, credit: -v.ttc },
        { compte: C.ventes, debit: -ht },
        ...tva.map((t) => ({ compte: tvaDeVente(v.categorie), libEcriture: `Avoir ${v.numero} sur ${v.facture}, ${v.client}, TVA ${tauxDuFec(t.taux)}`, debit: -t.tva })),
      ]);
    }
  }

  // Aux encaissements, la TVA de ce que le client paie devient due : celle que
  // l'écran TVA compte pour ce règlement (`reglementDe`), quel que soit son
  // moyen, la même règle.
  const partDue = (f: ReglementDeFacture) => (attendLePaiement(f.categorie) ? f.tvaDue : 0);

  // ─── Les règlements notés, chacun au compte par lequel il entre (`cle`), au jour où il est reçu.
  for (const r of e.reglements) {
    // **Un acompte reçu avant sa facture** : au 4191, sa TVA due le jour même,
    // sous les deux régimes (CGI art. 269-2-a et c).
    if (r.acompte !== null) {
      const tvaAcompte = e.franchise ? 0 : r.acompte.tva;
      // Sa pièce : sa facture d'acompte quand il en a une, à son jour à elle
      // (CGI art. 289, I-1-c : c'est elle qui le facture) ; sinon le devis qui
      // a figé sa TVA. L'écriture reste au jour reçu, où la TVA est due.
      const piece = e.facturesDAcompte.get(r.id);
      ecrire(JOURNAL_DU_COMPTE[r.cle], r.jour, piece ? piece.numero : r.facture.numero, piece ? piece.date : r.jour, libelleDuReglement(r), [
        { compte: C[r.cle], debit: r.montant },
        { compte: C.acomptesRecus, aux: codeDuTiers(r.facture.client), auxLib: r.facture.client, credit: r.montant - tvaAcompte },
        { compte: C.tvaCollectee, credit: tvaAcompte },
      ]);
      continue;
    }
    const lettre = lettreDuClient(r.facture.numero);
    const part = partDue(r.facture);
    ecrire(JOURNAL_DU_COMPTE[r.cle], r.jour, r.facture.numero, r.jour, libelleDuReglement(r), [
      { compte: C[r.cle], debit: r.montant },
      { compte: C.clients, aux: codeDuTiers(r.facture.client), auxLib: r.facture.client, credit: r.montant, lettre: lettre?.lettre, dateLettre: lettre?.date },
      { compte: C.tvaEnAttente, debit: part },
      { compte: C.tvaCollectee, credit: part },
    ]);
  }

  // ─── Les règlements retirés après l'arrêt de leur dossier, annulés au jour
  // du retrait : le client redoit, le compte où se trouve l'argent le rend, la
  // TVA repasse en attente. Ce que la caisse n'a plus, le patron l'a sorti de
  // sa poche : un apport. Rien n'y est lettré : la vente et le règlement
  // qu'elles touchent sont dans un dossier arrêté.
  for (const c of e.corrections) {
    const lib = libelleDeLAnnulation(c);
    if (c.reprise !== null) {
      // Seule sa ligne de banque rangée l'avait écrit, et n'en avait écrit que
      // la remise : le compte de son moyen la reprend, l'argent bien arrivé
      // attend au 471, et le client ne redoit rien. Un moyen non dit y
      // attendait déjà : rien ne bouge.
      if (c.reprise !== c.compte) {
        ecrire(JOURNAL_DU_COMPTE[c.reprise], c.jour, c.facture, c.jour, lib, [
          { compte: C[c.reprise], debit: c.montant },
          { compte: C[c.compte], credit: c.montant },
        ]);
      }
      continue;
    }
    const client: Mouvement = { compte: C.clients, aux: codeDuTiers(c.client), auxLib: c.client };
    const rendu = c.montant - c.apport;
    // Un acompte que sa facture n'a pas repris sort du 4191, sa TVA figée avec lui.
    if (c.acompteHt !== null) {
      const tvaAcompte = e.franchise ? 0 : c.tva;
      ecrire(JOURNAL_DU_COMPTE[c.compte], c.jour, c.facture, c.jour, lib, [
        { compte: C.acomptesRecus, aux: codeDuTiers(c.client), auxLib: c.client, debit: c.montant - tvaAcompte },
        { compte: C.tvaCollectee, debit: tvaAcompte },
        { compte: C[c.compte], credit: rendu },
        { compte: C.apport, credit: c.apport },
      ]);
      continue;
    }
    const part = attendLePaiement(c.categorie) ? c.tva : 0;
    ecrire(JOURNAL_DU_COMPTE[c.compte], c.jour, c.facture, c.jour, lib, [
      { ...client, debit: rendu },
      { compte: C[c.compte], credit: rendu },
      { compte: C.tvaCollectee, debit: part },
      { compte: C.tvaEnAttente, credit: part },
    ]);
    if (c.apport > 0) ecrire("OD", c.jour, c.facture, c.jour, lib, [{ ...client, debit: c.apport }, { compte: C.apport, credit: c.apport }]);
  }

  // ─── Les lignes d'un dossier arrêté corrigées depuis, au jour du geste : la
  // différence de chaque compte. Rien n'y est lettré, comme ci-dessus.
  for (const r of e.rectifications) {
    ecrire("OD", r.jour, r.ref, r.pieceDate, r.lib, r.comptes.map((c) => ({ compte: c.compte, lib: c.lib, aux: c.aux, auxLib: c.auxLib, debit: Math.max(c.montant, 0), credit: Math.max(-c.montant, 0) })));
  }

  // ─── Les lignes de la banque.
  for (const l of e.lignes) {
    const lib = l.libelle || nomCategorie(l.cle);
    if (l.sens === "entree") {
      if (estPaiementDeClient(l.cle)) {
        // La ligne remet le règlement noté : l'argent passe du compte de son
        // moyen à la banque, et un virement, déjà en banque, ne bouge pas. Ce
        // qu'elle apporte au-delà reste au crédit du client.
        const client = l.facture?.client ?? l.tiers;
        const lettre = l.facture ? lettreDuClient(l.facture.numero) : undefined;
        const remis = montantRemis(l);
        const surplus = surplusDeLaLigne(l);
        ecrire("BQ", l.jour, l.ref, l.jour, lib, [
          { compte: C.banque, debit: remis + surplus },
          { compte: compteQueLaLigneCredite(l, C), credit: remis },
          { compte: C.clients, aux: codeDuTiers(client), auxLib: client ?? "Divers", credit: surplus, lettre: lettre?.lettre, dateLettre: lettre?.date },
        ]);
      } else {
        ecrire("BQ", l.jour, l.ref, l.jour, lib, [
          { compte: C.banque, debit: l.ttc },
          { compte: l.compte, lib: libelleDuCompte(l.compte, l.cle), credit: l.ttc },
        ]);
        // Les espèces déposées : l'autre moitié du virement interne, la
        // caisse qui se vide du même montant, le même jour.
        if (l.cle === "especesDeposees") {
          ecrire("CA", l.jour, l.ref, l.jour, lib, [
            { compte: l.compte, lib: libelleDuCompte(l.compte, l.cle), debit: l.ttc },
            { compte: C.caisse, credit: l.ttc },
          ]);
        }
      }
      continue;
    }
    // D'où sort l'argent : la banque pour sa ligne, ce que dit « Payé par » ou
    // « Je l'ai payée » sans elle. La part d'un paiement en espèces que la caisse
    // n'avait pas, il l'a payée de sa poche : un apport (`marcheDeLaCaisse`).
    const paiement = l.sansLigne ? l.sansLigne.paiement : "banque";
    const apport = l.sansLigne ? l.sansLigne.apport : 0;
    const fournisseur: Mouvement = { compte: C.fournisseurs, aux: codeDuTiers(l.tiers), auxLib: l.tiers ?? "Divers" };
    const payerLeFournisseur = (pieceDate: string, lettrage: Pick<Mouvement, "lettre" | "dateLettre">) => {
      if (paiement && l.ttc > apport) {
        ecrire(JOURNAL_DU_COMPTE[paiement], l.jour, l.ref, pieceDate, lib, [
          { ...fournisseur, ...lettrage, debit: l.ttc - apport },
          { compte: C[paiement], credit: l.ttc - apport },
        ]);
      }
      if (apport > 0) {
        ecrire("OD", l.jour, l.ref, pieceDate, l.tiers ? `${nomCategorie("apport")}, ${l.tiers}` : `${nomCategorie("apport")}, ${lib}`, [
          { ...fournisseur, ...lettrage, debit: apport },
          { compte: C.apport, credit: apport },
        ]);
      }
    };
    // **Le paiement d'un ticket écrit dans un autre dossier** : l'achat y est,
    // avec son autoliquidation ; il solde le fournisseur, ou rien si « Payé
    // par » l'a déjà fait sortir de la banque (`ecritureDeLaLigne`).
    if (l.piecePayee) {
      if (!l.piecePayee.dejaEcrit) payerLeFournisseur(l.pieceDate ?? l.jour, {});
      continue;
    }
    // **L'autoliquidation d'un sous-traitant**, au jour du paiement (rescrit
    // BOI-RES-TVA-000269, 8.4) : la TVA due au 4452, déduite au 44566 ; en
    // franchise, elle ne se déduit pas et pèse sur la charge même.
    if (l.autoliquidee && l.autoliquidee > 0) {
      ecrire("OD", l.jour, l.ref, l.pieceDate ?? l.jour, l.tiers ? `Autoliquidation ${l.tiers}` : `Autoliquidation ${lib}`, [
        e.franchise ? { compte: l.compte, lib: libelleDuCompte(l.compte, l.cle), debit: l.autoliquidee } : { compte: C.tvaDeductible, debit: l.autoliquidee },
        { compte: C.tvaAutoliquidee, credit: l.autoliquidee },
      ]);
    }
    const charge: Mouvement[] = [
      { compte: l.compte, lib: libelleDuCompte(l.compte, l.cle), debit: l.ht },
      ...(l.compteTva && l.tva > 0 ? [{ compte: l.compteTva, debit: l.tva }] : []),
    ];
    // Sans son paiement, ce ne peut être qu'un achat (`entreeSeuleDuTicket`).
    if (l.achat || paiement === null) {
      // La facture du fournisseur au journal des achats, datée de la pièce, et
      // son paiement, lettrés ensemble. Un achat que rien ne paie encore
      // reste ouvert au 401 : le lettrer mentirait.
      const lettrage = paiement ? { lettre: lettreDe(lettres++), dateLettre: l.jour } : {};
      const jourDeLaPiece = l.pieceDate ?? l.jour;
      ecrire("HA", jourDeLaPiece, l.ref, jourDeLaPiece, l.tiers ? `Facture ${l.tiers}` : lib, [...charge, { ...fournisseur, ...lettrage, credit: l.ttc }]);
      payerLeFournisseur(l.jour, lettrage);
    } else {
      // Une sortie sans achat à part porte sa charge elle-même. Entrée sans sa
      // ligne, c'est le paiement d'une facture d'avant le tout premier dossier
      // (`entreeSeuleDuTicket`, « charge ») : aucun ne l'écrira.
      ecrire(l.ttc > apport ? JOURNAL_DU_COMPTE[paiement] : "OD", l.jour, l.ref, l.pieceDate ?? l.jour, lib, [
        ...charge,
        { compte: C[paiement], credit: l.ttc - apport },
        { compte: C.apport, credit: apport },
      ]);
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

/**
 * Le règlement qu'une ligne de la banque payée par un client fait passer à la
 * banque, en centimes : un chèque, une carte, des espèces, un moyen non dit.
 * Zéro pour un virement, qui y est déjà.
 */
function montantRemis(l: Pick<LigneComptable, "facture">): number {
  const p = l.facture?.paiement;
  return p && p.cle !== "banque" ? p.montant : 0;
}

/**
 * Le compte que crédite une ligne de la banque payée par un client : celui
 * où attendait le règlement qu'elle remet (5112 pour un chèque, 5115 pour une
 * carte), sinon le sien : le client, ou les acomptes reçus. Le FEC l'écrit, l'onglet Banque le montre.
 */
export function compteQueLaLigneCredite(l: Pick<LigneComptable, "facture" | "compte">, C: ComptesDuDossier): string {
  return montantRemis(l) > 0 ? C[l.facture!.paiement!.cle] : l.compte;
}

/** « 20 % », l'espace ordinaire : le jeu de caractères du fichier n'en connaît qu'un. */
const tauxDuFec = (taux: string) => tauxEnMots(taux).replace(/\u00a0/g, " ");

/** Le journal d'un règlement : celui du compte où il entre. */
const JOURNAL_DU_COMPTE: Record<CleDuMoyen, Journal> = { banque: "BQ", chequesAEncaisser: "BQ", cartesAEncaisser: "BQ", caisse: "CA", aClasser: "OD" };

/**
 * « Règlement par chèque n° 1234567, Mme Durand » : le libellé d'un règlement
 * noté, au FEC comme sur son relevé. Il dit d'où vient l'argent, comme le
 * libellé de la banque pour une ligne.
 */
export function libelleDuReglement(r: Pick<ReglementDuDossier, "moyen" | "numero" | "acompte"> & { facture: { client: string } }): string {
  return `${reglementEnMots(r.acompte === null ? "Règlement" : "Acompte", r.moyen, r.numero)}, ${r.facture.client}`;
}

/**
 * « Annulation du règlement par chèque n° 1234567 du 18/12/2026, Mme Durand » :
 * ce qu'elle annule, et de quand, pour que le comptable retrouve l'écriture
 * du dossier arrêté qu'elle défait.
 */
export function libelleDeLAnnulation(c: Pick<Correction, "moyen" | "numero" | "jourDOrigine" | "client" | "surSonDevis">): string {
  const mots = reglementEnMots(c.surSonDevis ? "Acompte" : "Règlement", c.moyen, c.numero);
  const article = c.surSonDevis ? "de l'" : "du ";
  return `Annulation ${article}${enMinuscule(mots)} du ${jourNumerique(c.jourDOrigine)}, ${c.client}`;
}

/** « Règlement par chèque n° 1234567 », « Acompte par virement » : ce que le comptable lit sur sa ligne. */
function reglementEnMots(quoi: "Règlement" | "Acompte", moyen: MoyenDePaiement | null, numero: string | null): string {
  return `${quoi}${moyenDuReglement(moyen, numero)}`;
}

/** « par chèque n° 1234567 », « en espèces », avec ce qui l'attache au nom du règlement, au FEC comme au registre du PDF. */
export function moyenDuReglement(moyen: MoyenDePaiement | null, numero: string | null): string {
  switch (moyen) {
    case "virement":
      return " par virement";
    case "cheque":
      return numero ? ` par chèque n° ${numero}` : " par chèque";
    case "carte":
      return " par carte";
    case "especes":
      return " en espèces";
    case "avance_immediate":
      return " par l'avance immédiate";
    case "autre":
    case null:
      return ", moyen non dit";
  }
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

/**
 * Deux FEC du même dossier disent-ils la même chose, pièce par pièce, hors de
 * celles qu'on a corrigées (`sauf`, leurs numéros) ? C'est la question d'un
 * dossier refait : il se relit dans les données d'aujourd'hui, et rien d'autre
 * que ses corrections ne doit y avoir bougé.
 *
 * `poche` : la caisse et l'apport ne se comparent qu'ensemble. Un achat en
 * espèces corrigé change ce qu'il reste en caisse pour les suivants, et ce
 * qu'elle n'a plus vient de la poche du patron.
 */
export function memesEcritures(ancien: string, neuf: string, x: { sauf: ReadonlySet<string>; poche: readonly string[] }): boolean {
  const colonne = (nom: (typeof COLONNES_FEC)[number]) => COLONNES_FEC.indexOf(nom);
  const nets = (fec: string) => {
    const par = new Map<string, number>();
    for (const ligne of fec.split("\r\n").slice(1)) {
      const c = ligne.split("\t");
      if (c.length < COLONNES_FEC.length || x.sauf.has(c[colonne("PieceRef")]!)) continue;
      const compte = c[colonne("CompteNum")]!;
      const cle = [c[colonne("PieceRef")], x.poche.includes(compte) ? "poche" : compte, c[colonne("CompAuxNum")]].join(" ");
      const centimes = (nom: "Debit" | "Credit") => Number(c[colonne(nom)]!.replace(",", ""));
      par.set(cle, (par.get(cle) ?? 0) + centimes("Debit") - centimes("Credit"));
    }
    return [...par].filter(([, n]) => n !== 0).sort(([a], [b]) => a.localeCompare(b));
  };
  return JSON.stringify(nets(ancien)) === JSON.stringify(nets(neuf));
}
