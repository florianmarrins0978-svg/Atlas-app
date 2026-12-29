import assert from "node:assert";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, releveTvaCollectee, terminerChantier } from "../src/server/repositories/factures";
import {
  compterEnAttente,
  compterPaiements,
  exigibiliteDe,
  facturesAvecPaiements,
  facturesEnAttente,
  noterPaiement,
  reglerExigibilite,
  reglementsRetiresDeLaPeriode,
  remettrePaiement,
  retirerPaiement,
  reglementsRecus,
  soldera,
  poserReglementRecu,
  majReglementRecu,
} from "../src/server/repositories/paiements-facture";
import { nomAcompte } from "../src/lib/acomptes-facture";
import { trimestre } from "../src/server/trimestre";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

// **« Est-ce que la facture peut rentrer au relevé de TVA seulement une fois
// que le client m'a payé ? »** — le patron, le 14 août 2026.
//
// Les règles sont éprouvées sans base (`test-exigibilite-tva.ts`). Ce que CETTE
// suite tient, et qu'aucune règle pure ne peut tenir :
//
//   1. **UNE FACTURE IMPAYÉE NE FIGURE PAS AU RELEVÉ**, et y entre à la date du
//      règlement. C'est sa demande entière, et c'est ce qui part aux impôts ;
//   2. **le passé ne bouge pas.** La migration 0045 a supposé chaque facture
//      déjà émise réglée le jour de son émission : un trimestre déjà déclaré
//      doit rendre exactement le même montant qu'avant ;
//   3. **le régime se change sans rien perdre**, et le relevé suit ;
//   4. **rien ne déborde d'une entreprise sur une autre** : ce sont ses
//      encaissements.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

type Ctx = { utilisateurId: string; entrepriseId: string };
const MAINTENANT = new Date("2026-08-05T09:00:00Z");

async function contexte(suffixe: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Atelier Paiement" },
    { email: `paie-${suffixe}-${Date.now()}@t.test` }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

/** Une facture émise pour ce montant HT — le parcours entier, comme lui. */
async function factureEmise(ctx: Ctx, montantHt: string) {
  const client = await clientsRepo.creerClient(ctx, { nom: "M. Bernard", telephone: "0612345678" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Haie du fond", clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille", montantHt);
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  const brouillon = await terminerChantier(ctx, chantier.id, MAINTENANT);
  return emettreFacture(ctx, brouillon.id, MAINTENANT);
}

const T3 = trimestre(2026, 3);
const T4 = trimestre(2026, 4);

async function main() {
  await nettoyerBase();

  await test("le régime par défaut est « encaissements » — le défaut LÉGAL", async () => {
    // Les débits sont une OPTION qui se demande à l'administration : les poser
    // par défaut, c'est inviter à déclarer trop tôt.
    const ctx = await contexte("defaut");
    assert.strictEqual((await exigibiliteDe(ctx)).reglage, "encaissements");
  });

  // --- LE contrôle du lot --------------------------------------------------

  await test("UNE FACTURE IMPAYÉE N'EST PAS AU RELEVÉ", async () => {
    const ctx = await contexte("impayee");
    const facture = await factureEmise(ctx, "1200.00");

    const releve = await releveTvaCollectee(ctx, T3.debut, T3.fin);
    assert.strictEqual(releve.lignes.length, 0, "la facture impayée est entrée au relevé");
    assert.strictEqual(releve.totalTva, "0.00");

    // Et ce qui n'y est pas est ANNONCÉ : une facture absente en silence se
    // lirait comme un bogue de l'application.
    assert.strictEqual(releve.enAttente.nombre, 1);
    assert.strictEqual(releve.enAttente.tva, "240.00");
    assert.strictEqual(releve.enAttente.ttc, "1440.00");

    const attente = await facturesEnAttente(ctx);
    assert.strictEqual(attente.length, 1);
    assert.strictEqual(attente[0].id, facture.id);
    assert.strictEqual(attente[0].reste, "1440.00");
    assert.strictEqual(attente[0].etat, "en_attente");
  });

  await test("payée, elle entre au relevé — à la date du RÈGLEMENT", async () => {
    const ctx = await contexte("payee");
    const facture = await factureEmise(ctx, "1200.00");

    const r = await noterPaiement(ctx, facture.id, { date: "2026-10-02", montant: "1440.00", moyen: "virement" });
    assert.ok(r.ok, `refusé : ${r.ok ? "" : r.raison}`);

    // Facturée en août, encaissée en octobre : la TVA appartient au 4e
    // trimestre. C'est exactement l'écart qui lui coûtait de l'argent.
    assert.strictEqual((await releveTvaCollectee(ctx, T3.debut, T3.fin)).totalTva, "0.00");
    const t4 = await releveTvaCollectee(ctx, T4.debut, T4.fin);
    assert.strictEqual(t4.totalTva, "240.00");
    assert.strictEqual(t4.lignes.length, 1);
    assert.strictEqual(t4.lignes[0].motif, "paiement");
    assert.strictEqual(t4.lignes[0].dateEmission, "2026-10-02");

    // Et elle a quitté la file d'attente.
    assert.strictEqual((await facturesEnAttente(ctx)).length, 0);
  });

  // **LE DERNIER ENREGISTRÉ EN TÊTE** — sa règle du 22 septembre 2026 :
  // *« l'ordre pour la TVA collectée et la TVA déductible doit être le dernier
  // enregistré visible »*. Le relevé sortait du plus ancien au plus récent, et
  // le règlement qu'il venait de noter tombait en bas d'une liste de neuf.
  //
  // Éprouvé ICI et pas sur une règle pure : l'ordre naît de `assemblerReleve`,
  // qui n'est pas exporté, et le numéro qui départage vient de la base.
  await test("LE RELEVÉ SORT DU PLUS RÉCENT AU PLUS ANCIEN", async () => {
    const ctx = await contexte("ordre");
    const ancienne = await factureEmise(ctx, "1000.00");
    const recente = await factureEmise(ctx, "500.00");
    const memeJour = await factureEmise(ctx, "200.00");

    assert.ok((await noterPaiement(ctx, ancienne.id, { date: "2026-09-10", montant: "1200.00", moyen: "virement" })).ok);
    assert.ok((await noterPaiement(ctx, recente.id, { date: "2026-09-20", montant: "600.00", moyen: "virement" })).ok);
    // Même jour que la plus récente : c'est le numéro qui départage, et il
    // grandit avec le temps — la dernière facture passe donc devant.
    assert.ok((await noterPaiement(ctx, memeJour.id, { date: "2026-09-20", montant: "240.00", moyen: "virement" })).ok);

    const t3 = await releveTvaCollectee(ctx, T3.debut, T3.fin);
    assert.deepStrictEqual(
      t3.lignes.map((l) => `${l.dateEmission}|${l.numeroCommercial}`),
      [
        `2026-09-20|${memeJour.numeroCommercial}`,
        `2026-09-20|${recente.numeroCommercial}`,
        `2026-09-10|${ancienne.numeroCommercial}`,
      ],
      "le dernier règlement noté n'est plus en tête du relevé"
    );

    // Et les totaux ne dépendent pas de l'ordre d'affichage : la TVA des
    // acomptes se répartit toujours dans l'ordre où l'argent est rentré.
    assert.strictEqual(t3.totalTva, "340.00");
  });

  await test("« Payée » solde en un geste, à la date du jour", async () => {
    // La porte qu'il a décrite : *« je clique sur valider, et boum »*.
    const ctx = await contexte("solde");
    const facture = await factureEmise(ctx, "800.00");
    const r = await soldera(ctx, facture.id, "2026-09-15", "virement");
    assert.ok(r.ok, `refusé : ${r.ok ? "" : r.raison}`);
    assert.strictEqual(r.ok && r.etat, "soldee");
    assert.strictEqual(r.ok && r.reste, "0.00");
    assert.strictEqual((await releveTvaCollectee(ctx, T3.debut, T3.fin)).totalTva, "160.00");
  });

  await test("un acompte n'apporte que sa part, et la facture reste en attente", async () => {
    const ctx = await contexte("acompte");
    const facture = await factureEmise(ctx, "1200.00");
    const r = await noterPaiement(ctx, facture.id, { date: "2026-08-20", montant: "500.00", moyen: "virement" });
    assert.ok(r.ok);
    assert.strictEqual(r.ok && r.etat, "partielle");

    const t3 = await releveTvaCollectee(ctx, T3.debut, T3.fin);
    assert.strictEqual(t3.totalTva, "83.33", `l'acompte a apporté ${t3.totalTva} € de TVA`);
    assert.strictEqual(t3.enAttente.nombre, 1, "la facture partiellement réglée n'attend plus rien");
    assert.strictEqual(t3.enAttente.ttc, "940.00");
  });

  await test("le solde d'un acompte tombe juste, au centime", async () => {
    const ctx = await contexte("solde-acompte");
    const facture = await factureEmise(ctx, "1200.00");
    await noterPaiement(ctx, facture.id, { date: "2026-08-20", montant: "500.00", moyen: "virement" });
    await noterPaiement(ctx, facture.id, { date: "2026-10-05", montant: "940.00", moyen: "virement" });

    const t3 = await releveTvaCollectee(ctx, T3.debut, T3.fin);
    const t4 = await releveTvaCollectee(ctx, T4.debut, T4.fin);
    const total = (Number(t3.totalTva) + Number(t4.totalTva)).toFixed(2);
    assert.strictEqual(total, "240.00", `les deux trimestres totalisent ${total} € au lieu de 240,00`);
    assert.strictEqual((await facturesEnAttente(ctx)).length, 0);
  });

  await test("LE VERSEMENT QUI TERMINE LE PAIEMENT S'APPELLE « SOLDE », celui d'avant reste un acompte", async () => {
    // Sa demande du 9 octobre 2026, vue dans l'appli : « J'ai reçu une
    // partie » puis « J'ai reçu le paiement » donnaient deux « Acompte ».
    const nomsDe = async (id: string) => {
      const r = await reglementsRecus(ctx, id);
      return r.map((g) => nomAcompte(g, []));
    };
    const ctx = await contexte("solde-nomme");
    const parBouton = await factureEmise(ctx, "1200.00");
    assert.ok((await noterPaiement(ctx, parBouton.id, { date: "2026-08-20", montant: "500.00", moyen: "virement" })).ok);
    assert.ok((await soldera(ctx, parBouton.id, "2026-09-15", "virement")).ok);
    assert.deepStrictEqual(await nomsDe(parBouton.id), ["Acompte", "Solde"]);

    // Le reste tapé à la main dans « J'ai reçu une partie » est un solde aussi.
    const aLaMain = await factureEmise(ctx, "1200.00");
    assert.ok((await noterPaiement(ctx, aLaMain.id, { date: "2026-08-20", montant: "500.00", moyen: "virement" })).ok);
    assert.ok((await noterPaiement(ctx, aLaMain.id, { date: "2026-09-15", montant: "940.00", moyen: "virement" })).ok);
    assert.deepStrictEqual(await nomsDe(aLaMain.id), ["Acompte", "Solde"]);
  });

  await test("LE MOYEN CHOISI DANS TERMINÉS EST ENREGISTRÉ, sur les deux portes", async () => {
    // Sa planche du 9 octobre 2026 (`appli/moyen-de-reglement-termines.html`),
    // retenue : « Payé par » au-dessus des deux boutons, que les deux emploient.
    const ctx = await contexte("paye-par");
    const facture = await factureEmise(ctx, "1200.00");
    assert.ok((await noterPaiement(ctx, facture.id, { date: "2026-08-20", montant: "500.00", moyen: "cheque" })).ok);
    assert.ok((await soldera(ctx, facture.id, "2026-09-15", "especes")).ok);
    const moyens = (await reglementsRecus(ctx, facture.id)).map((g) => g.moyen);
    assert.deepStrictEqual(moyens, ["cheque", "especes"]);

    // Un moyen venu d'ailleurs que la liste se refuse en VALEUR, et rien n'est écrit.
    const autre = await factureEmise(ctx, "1200.00");
    const r = await noterPaiement(ctx, autre.id, {
      date: "2026-08-20",
      montant: "500.00",
      moyen: "bitcoin" as unknown as "cheque",
    });
    assert.strictEqual(r.ok, false);
    assert.strictEqual((await reglementsRecus(ctx, autre.id)).length, 0);
  });

  await test("UN MONTANT TAPÉ S'ÉCRIT TEL QUE LE REFUS L'A LU, sur les trois portes (vague 2 des doublons)", async () => {
    // Le refus lisait en décimal, l'écriture en nombre à virgule
    // (`Number(montant).toFixed(2)`) : « 1,005 » s'écrivait 1,00 € quand le
    // refus l'avait jugé 1,01 €, « 2,675 » 2,67 €, et « 1e3 » passait pour
    // 1 000 €. Une seule lecture désormais (`montantRecuAEcrire`), pour juger
    // et écrire ; et depuis le 18 décembre 2026, « 1e3 » se dit illisible au
    // lieu de la phrase d'une case vide.
    const ctx = await contexte("lu-ecrit");
    const facture = await factureEmise(ctx, "1200.00");
    // « 1e3 » d'abord, quand 1 440 € restent dus : plus tard, le reste dû
    // suffirait à le refuser, et le contrôle ne prouverait plus rien (la
    // relecture l'a vu sur le premier jet).
    const refuse = await noterPaiement(ctx, facture.id, { date: "2026-08-19", montant: "1e3", moyen: "virement" });
    assert.strictEqual(refuse.ok, false, "« 1e3 » a été accepté");
    assert.strictEqual(refuse.ok ? "" : refuse.raison, "« 1e3 » n'est pas un montant.");
    assert.ok((await noterPaiement(ctx, facture.id, { date: "2026-08-20", montant: "1,005", moyen: "virement" })).ok);
    assert.ok((await noterPaiement(ctx, facture.id, { date: "2026-08-21", montant: "1 234,56", moyen: "virement" })).ok);
    assert.deepStrictEqual((await reglementsRecus(ctx, facture.id)).map((g) => g.montant), ["1.01", "1234.56"]);

    // La facture en cours : l'acompte reçu posé, puis corrigé.
    const client = await clientsRepo.creerClient(ctx, { nom: "M. Petit", telephone: "0612345679" });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Massif", clientId: client.id });
    await prixRepo.ajouterLignePrix(ctx, chantier.id, "Plantation", "500.00");
    const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
    await devisRepo.envoyerDevis(ctx, devis.id);
    const brouillon = await terminerChantier(ctx, chantier.id, MAINTENANT);
    const pose = await poserReglementRecu(ctx, brouillon.id, { date: "2026-08-20", montant: "2,675", moyen: "virement", numero: null });
    assert.ok(pose.ok, pose.ok ? "" : pose.raison);
    assert.deepStrictEqual(pose.ok && pose.reglements.map((g) => g.montant), ["2.68"]);
    const corrige = await majReglementRecu(ctx, pose.ok ? pose.reglements[0].id : "", { montant: "1,255" });
    assert.ok(corrige.ok, corrige.ok ? "" : corrige.raison);
    assert.deepStrictEqual(corrige.ok && corrige.reglements.map((g) => g.montant), ["1.26"]);
    // Sa règle du 22 décembre 2026 : sans le moyen, rien ne s'écrit, ni posé, ni corrigé, ni coché.
    const TOUCHEZ = { ok: false, raison: "Choisissez comment le client a payé." };
    const sans = null as never;
    assert.deepStrictEqual(await poserReglementRecu(ctx, brouillon.id, { date: "2026-08-21", montant: "3", moyen: sans, numero: null }), TOUCHEZ);
    assert.deepStrictEqual(await majReglementRecu(ctx, pose.ok ? pose.reglements[0].id : "", { moyen: sans }), TOUCHEZ);
    assert.deepStrictEqual(await noterPaiement(ctx, facture.id, { date: "2026-08-21", montant: "3", moyen: sans }), TOUCHEZ);
    assert.deepStrictEqual(await soldera(ctx, facture.id, "2026-08-21", "avance_immediate" as never), TOUCHEZ);
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM paiements_facture WHERE entreprise_id = $1 AND moyen IS NULL`, [ctx.entrepriseId]);
    assert.strictEqual(rows[0].n, 0);
  });

  await test("UN MONTANT PLUS GRAND QUE LE RESTE DÛ EST REFUSÉ, et rien n'est écrit", async () => {
    const ctx = await contexte("trop");
    const facture = await factureEmise(ctx, "1200.00");
    await noterPaiement(ctx, facture.id, { date: "2026-08-20", montant: "1000.00", moyen: "virement" });

    const r = await noterPaiement(ctx, facture.id, { date: "2026-09-01", montant: "500.00", moyen: "virement" });
    assert.strictEqual(r.ok, false);
    assert.match(r.ok ? "" : r.raison, /440,00 €|440.00 €/);
    assert.strictEqual(await compterPaiements(ctx, facture.id), 1, "un règlement refusé a quand même été écrit");
  });

  await test("un règlement se défait, et sa TVA repart du relevé", async () => {
    // Sans cela, un doigt qui glisse déclarerait une TVA jamais encaissée.
    const ctx = await contexte("defaire");
    const facture = await factureEmise(ctx, "1000.00");
    await soldera(ctx, facture.id, "2026-09-15", "virement");
    assert.strictEqual((await releveTvaCollectee(ctx, T3.debut, T3.fin)).totalTva, "200.00");

    const [avec] = await facturesAvecPaiements(ctx);
    await retirerPaiement(ctx, avec.paiements[0].id);

    assert.strictEqual((await releveTvaCollectee(ctx, T3.debut, T3.fin)).totalTva, "0.00");
    assert.strictEqual((await facturesEnAttente(ctx)).length, 1, "la facture n'est pas revenue en attente");
  });

  // **UN RÈGLEMENT RETIRÉ LAISSE SA TRACE — sa planche du 26 septembre 2026
  // (`appli/retirer-un-acompte.html`, « la B »).** La croix effaçait la ligne
  // pour de bon : un acompte de juillet, retiré en septembre, faisait baisser
  // un mois déjà déclaré, et plus rien ne disait pourquoi. Le calcul ne change
  // pas (la TVA repart, le cas précédent le tient) ; ce qui change, c'est que
  // le retrait se RELIT, avec sa date.
  await test("UN RÈGLEMENT RETIRÉ LAISSE SA TRACE, datée", async () => {
    const ctx = await contexte("trace");
    const facture = await factureEmise(ctx, "1000.00");
    await noterPaiement(ctx, facture.id, { date: "2026-08-12", montant: "300.00", moyen: "virement" });
    const [avant] = await facturesAvecPaiements(ctx);
    const id = avant.paiements[0].id;

    await retirerPaiement(ctx, id);

    const [apres] = await facturesAvecPaiements(ctx);
    assert.strictEqual(apres.paiements.length, 0, "le règlement retiré compte encore");
    assert.strictEqual(apres.reste, "1200.00");
    assert.strictEqual(apres.retires.length, 1, "le règlement retiré n'a laissé aucune trace");
    assert.strictEqual(apres.retires[0].id, id);
    assert.strictEqual(apres.retires[0].date, "2026-08-12");
    assert.strictEqual(apres.retires[0].montant, "300.00");
    assert.ok(apres.retires[0].retireLe instanceof Date, "le retrait n'est pas daté");

    // Le relevé du mois où il était entré le MONTRE, sans le compter.
    const ailleurs = await reglementsRetiresDeLaPeriode(ctx, T4.debut, T4.fin);
    assert.strictEqual(ailleurs.length, 0, "le retrait apparaît dans un autre trimestre");
    const auBonMois = await reglementsRetiresDeLaPeriode(ctx, T3.debut, T3.fin);
    assert.deepStrictEqual(
      auBonMois.map((r) => [r.id, r.numeroCommercial, r.montant]),
      [[id, facture.numeroCommercial, "300.00"]]
    );
  });

  await test("un règlement retiré se REMET, et sa TVA revient au bon mois", async () => {
    const ctx = await contexte("remettre");
    const facture = await factureEmise(ctx, "1000.00");
    await noterPaiement(ctx, facture.id, { date: "2026-08-12", montant: "300.00", moyen: "virement" });
    const avant = await releveTvaCollectee(ctx, T3.debut, T3.fin);
    const [f] = await facturesAvecPaiements(ctx);
    const id = f.paiements[0].id;

    await retirerPaiement(ctx, id);
    const r = await remettrePaiement(ctx, id);
    assert.ok(r.ok, `refusé : ${r.ok ? "" : r.raison}`);

    const [apres] = await facturesAvecPaiements(ctx);
    assert.strictEqual(apres.retires.length, 0);
    assert.deepStrictEqual(
      apres.paiements.map((p) => [p.id, p.date, p.montant]),
      [[id, "2026-08-12", "300.00"]]
    );
    assert.strictEqual((await releveTvaCollectee(ctx, T3.debut, T3.fin)).totalTva, avant.totalTva);
  });

  // Remettre un règlement dont le montant dépasse ce qui reste dû ferait payer
  // la facture plus qu'elle ne vaut : la même borne que la saisie.
  await test("un règlement retiré ne se remet pas s'il dépasse le reste dû", async () => {
    const ctx = await contexte("remettre-trop");
    const facture = await factureEmise(ctx, "1000.00");
    await noterPaiement(ctx, facture.id, { date: "2026-08-12", montant: "300.00", moyen: "virement" });
    const [f] = await facturesAvecPaiements(ctx);
    await retirerPaiement(ctx, f.paiements[0].id);
    await soldera(ctx, facture.id, "2026-09-15", "virement");

    const r = await remettrePaiement(ctx, f.paiements[0].id);
    assert.strictEqual(r.ok, false, "la facture est payée deux fois");
    assert.strictEqual((await facturesAvecPaiements(ctx))[0].retires.length, 1, "la trace a disparu malgré le refus");
  });

  await test("une AUTRE entreprise ne remet pas un règlement retiré, ni ne le voit", async () => {
    const a = await contexte("remettre-a");
    const b = await contexte("remettre-b");
    const facture = await factureEmise(a, "1000.00");
    await noterPaiement(a, facture.id, { date: "2026-08-12", montant: "300.00", moyen: "virement" });
    const [f] = await facturesAvecPaiements(a);
    await retirerPaiement(a, f.paiements[0].id);

    const r = await remettrePaiement(b, f.paiements[0].id);
    assert.strictEqual(r.ok, false, "B a remis un règlement de A");
    assert.strictEqual((await facturesAvecPaiements(a))[0].retires.length, 1);
    await retirerPaiement(b, f.paiements[0].id);
    assert.strictEqual((await facturesAvecPaiements(a))[0].retires.length, 1);
  });

  await test("une facture d'une AUTRE entreprise ne se paie pas", async () => {
    const a = await contexte("iso-a");
    const b = await contexte("iso-b");
    const facture = await factureEmise(a, "1000.00");

    const r = await noterPaiement(b, facture.id, { date: "2026-09-01", montant: "100.00", moyen: "virement" });
    assert.strictEqual(r.ok, false, "B a pu poser un règlement sur une facture de A");
    assert.strictEqual(await compterPaiements(a, facture.id), 0);
    assert.strictEqual((await facturesEnAttente(b)).length, 0, "B voit les factures de A");
  });

  // --- Le régime ------------------------------------------------------------

  await test("AUX DÉBITS, la facture entre au relevé sans qu'on la paie", async () => {
    const ctx = await contexte("debits");
    await factureEmise(ctx, "1200.00");
    await reglerExigibilite(ctx, "debits");

    const t3 = await releveTvaCollectee(ctx, T3.debut, T3.fin);
    assert.strictEqual(t3.regime, "debits");
    assert.strictEqual(t3.totalTva, "240.00");
    assert.strictEqual(t3.lignes[0].motif, "emission");
    // Et l'attente n'a plus lieu d'être : tout est déjà déclaré.
    assert.strictEqual(t3.enAttente.nombre, 0);
  });

  await test("changer de régime ne perd aucun règlement", async () => {
    const ctx = await contexte("bascule");
    const facture = await factureEmise(ctx, "1000.00");
    await noterPaiement(ctx, facture.id, { date: "2026-09-15", montant: "1200.00", moyen: "virement" });

    await reglerExigibilite(ctx, "debits");
    assert.strictEqual((await releveTvaCollectee(ctx, T3.debut, T3.fin)).totalTva, "200.00");

    // Et le retour rend exactement ce qu'on avait : le règlement est resté.
    await reglerExigibilite(ctx, "encaissements");
    const revenu = await releveTvaCollectee(ctx, T3.debut, T3.fin);
    assert.strictEqual(revenu.totalTva, "200.00");
    assert.strictEqual(revenu.lignes[0].motif, "paiement");
  });

  // --- Ce qui ne doit PAS bouger : le passé --------------------------------

  await test("LE PASSÉ NE BOUGE PAS : la reprise de la migration 0045", async () => {
    // Une facture émise AVANT ce lot n'a pas de règlement. La migration lui en
    // a posé un, daté de son émission, pour que le relevé déjà déclaré rende
    // exactement le même montant. On rejoue cette situation à la main : une
    // facture sans règlement, mais dont la reprise a fait son travail.
    const ctx = await contexte("passe");
    const facture = await factureEmise(ctx, "1000.00");
    const r = await noterPaiement(ctx, facture.id, { date: facture.dateEmission, montant: "1200.00", moyen: "virement" });
    assert.ok(r.ok);

    const t3 = await releveTvaCollectee(ctx, T3.debut, T3.fin);
    assert.strictEqual(t3.totalTva, "200.00", "le relevé du trimestre a changé de montant");
    assert.strictEqual(t3.lignes[0].dateEmission, facture.dateEmission);
    assert.strictEqual((await compterEnAttente(ctx)).nombre, 0);
  });

  await test("le compteur d'attente dit la plus ancienne", async () => {
    const ctx = await contexte("compteur");
    await factureEmise(ctx, "500.00");
    const compte = await compterEnAttente(ctx);
    assert.strictEqual(compte.nombre, 1);
    assert.strictEqual(compte.plusAncienne, "2026-08-05");
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  await fermerLimiteur();
  await pool.end();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
