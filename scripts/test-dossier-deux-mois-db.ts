import assert from "node:assert/strict";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { reglementsRecus, reglerExigibilite } from "../src/server/repositories/paiements-facture";
import { ajouterMouvements, confirmerLaLigneRecue } from "../src/server/repositories/banque";
import { appliquerCheckUp } from "../src/server/repositories/pour-mon-comptable";
import { dossierEnCours } from "../src/server/repositories/dossiers-comptables";
import { arreterLeDossier, composerLeDossier, type DossierCompose } from "../src/server/dossier-comptable";
import { enIso885915 } from "../src/lib/fec-import";
import { fermerLimiteur } from "../src/server/rate-limit";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import { colonne, ecartsDeLaBalance, fautesDeFormat, le, ligneBanque, ligneDe, lireFec, noter, noterSansTuile, onglet, quatreChiffres, serre, solde, texteDuPdf, vendre, type Ctx, type LigneFec } from "./_simulation-du-dossier";

// ═══════════════════════════════════════════════════════════════════════════
// LE DOSSIER DU COMPTABLE, SUR DEUX MOIS, AVEC UN ARRÊT ENTRE LES DEUX
// ═══════════════════════════════════════════════════════════════════════════
//
// **Sa demande du 16 décembre 2026 :** *« maintenant que tu as corrigé les
// problèmes, rejoue une série de tests pour vérifier que tout fonctionne
// correctement »*. La première simulation (`test-dossier-simule-db.ts`) tient
// un mois seul, banque reliée. Celle-ci tient ce qu'elle ne voyait pas :
//
//   · un artisan SANS banque reliée en novembre, le cas de tous les comptes
//     sauf le sien : un chèque, une carte, un moyen « autre » notés, rien à la
//     banque. Le dossier s'arrête ;
//   · décembre, après l'arrêt : la banque apporte le chèque, la carte et le
//     règlement « autre » de novembre, et le solde d'un client ; des espèces
//     reçues et gardées en caisse. Ce qui attendait sa remise en novembre
//     revient à zéro sur les deux FEC réunis, et rien n'est compté deux fois ;
//   · le régime des débits, où la TVA est due à la facture, pas au paiement ;
//   · la franchise, où aucune ligne de TVA ne doit paraître ;
//   · le format de chaque FEC, relu sans le code qui l'écrit, et le contrôle
//     de format confronté à des FEC abîmés exprès.
//
// Les attendus sont calculés à la main, ici, jamais repris des fonctions
// qu'ils contrôlent.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message.split("\n").join("\n   ") : err}`);
    failed++;
  }
}

const NOV = { du: "2026-11-01", au: "2026-11-30" };
const DEC = { du: "2026-12-01", au: "2026-12-31" };

async function uneEntreprise(nom: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom }, { email: `deux-mois-${Math.random().toString(36).slice(2)}@t.test` });
  return { utilisateurId, entrepriseId: entreprise.id };
}

async function composer(ctx: Ctx, du: string | null, au: string, maintenant: string): Promise<DossierCompose> {
  const r = await composerLeDossier(ctx, { du, au, maintenant: le(maintenant) });
  assert.ok(r.ok, `le dossier ne se compose pas : ${!r.ok ? r.raison : ""}`);
  assert.equal(r.dossier.enAttente ?? 0, 0, "des lignes attendent encore leur pièce : elles manqueraient aux trois fichiers");
  return r.dossier;
}

/** Les lignes d'une écriture du FEC, par son libellé. */
const ecriture = (fec: LigneFec[], lib: string) => fec.filter((l) => l.EcritureLib === lib);
const mouvements = (lignes: LigneFec[]) => lignes.map((l) => `${l.CompteNum} ${l.debit > 0 ? "D" : "C"} ${l.debit || l.credit}`).sort();

async function main() {
  await nettoyerBase();

  // ═══ L'artisan A : TVA aux encaissements, sans banque en novembre ══════════
  const a = await uneEntreprise("Atelier Deux Mois");
  const aubert = await vendre(a, "Mme Aubert", [{ ht: "1000", taux: "20.00" }], "2026-11-05");
  const bernard = await vendre(a, "M. Bernard", [{ ht: "500", taux: "10.00" }], "2026-11-10");
  const colin = await vendre(a, "M. Colin", [{ ht: "800", taux: "20.00" }], "2026-11-15");
  await noter(a, aubert.id, { date: "2026-11-28", montant: "1200", moyen: "cheque", numero: "7654321" });
  await noterSansTuile(a, bernard.id, { date: "2026-11-12", montant: "550", moyen: "autre" });
  await noter(a, colin.id, { date: "2026-11-15", montant: "300", moyen: "carte" });

  const nov = await composer(a, NOV.du, NOV.au, "2026-12-01");
  const fecNov = lireFec(nov.fec);
  const pdfNov = serre(await texteDuPdf(nov.pdf));

  await test("novembre : le chèque noté sans banque entre au 5112, avec sa TVA due", () => {
    const e = ecriture(fecNov, "Règlement par chèque n° 7654321, Mme Aubert");
    assert.deepEqual(mouvements(e), ["411 C 1200", "44571 C 200", "44574 D 200", "5112 D 1200"].sort());
    assert.ok(e.every((l) => l.JournalCode === "BQ" && l.EcritureDate === "20261128"), "le chèque n'est pas au journal de banque, au jour reçu");
  });

  await test("novembre : un moyen « autre » attend au 471, la carte au 5115, au prorata de la TVA", () => {
    assert.deepEqual(mouvements(ecriture(fecNov, "Règlement, moyen non dit, M. Bernard")), ["411 C 550", "44571 C 50", "44574 D 50", "471 D 550"].sort());
    assert.ok(ecriture(fecNov, "Règlement, moyen non dit, M. Bernard").every((l) => l.JournalCode === "OD"), "le règlement non dit n'est pas aux opérations diverses");
    // 300 € TTC d'une facture à 20 % : 50 € de TVA due, le reste attend.
    assert.deepEqual(mouvements(ecriture(fecNov, "Règlement par carte, M. Colin")), ["411 C 300", "44571 C 50", "44574 D 50", "5115 D 300"].sort());
  });

  await test("novembre : chaque compte tombe à la main", () => {
    assert.equal(solde(fecNov, "411"), 660, "seul M. Colin doit encore : 960 moins 300");
    assert.equal(solde(fecNov, "5112"), 1200);
    assert.equal(solde(fecNov, "5115"), 300);
    assert.equal(solde(fecNov, "471"), 550);
    assert.equal(solde(fecNov, "512"), 0, "rien n'est passé par une banque qui n'est pas reliée");
    assert.equal(solde(fecNov, "44571"), -300, "TVA due : 200 + 50 + 50");
    assert.equal(solde(fecNov, "44574"), -110, "TVA en attente : celle des 660 € que M. Colin doit encore");
    assert.equal(solde(fecNov, "706"), -2300);
  });

  await test("novembre : les factures soldées sont lettrées, celle de M. Colin ne l'est pas", () => {
    const lettre = (client: string) => [...new Set(fecNov.filter((l) => l.CompteNum === "411" && l.CompAuxLib === client).map((l) => l.EcritureLet))];
    assert.equal(lettre("Mme Aubert").length, 1);
    assert.notEqual(lettre("Mme Aubert")[0], "", "la facture de Mme Aubert, soldée par son chèque, n'est pas lettrée");
    assert.notEqual(lettre("M. Bernard")[0], "");
    assert.deepEqual(lettre("M. Colin"), [""], "une facture qui reste due est lettrée");
  });

  await test("novembre : l'Excel et le PDF disent la même chose que le FEC", () => {
    assert.deepEqual(ecartsDeLaBalance(nov, fecNov), []);
    const v = onglet(nov, "Ventes");
    const num = colonne(v, "N° de facture");
    const reste = colonne(v, "Reste dû");
    assert.equal(Number(v.find((r) => r[num] === colin.numero)?.[reste]), 660);
    assert.equal(Number(v.find((r) => r[num] === aubert.numero)?.[reste] || 0), 0);
    const quatre = quatreChiffres(pdfNov);
    assert.deepEqual(quatre?.slice(0, 3), ["2300,00€", "+2050,00€", "660,00€"], `la première page lit ${JSON.stringify(quatre)}`);
  });

  const arret = await arreterLeDossier(a, { du: NOV.du, au: NOV.au, maintenant: le("2026-12-01") });
  await test("novembre s'arrête : aucune ligne n'attendait, le FEC tombe juste", () => {
    assert.ok(arret.ok, `l'arrêt est refusé : ${!arret.ok ? arret.raison : ""}`);
  });

  // ─── Décembre : la banque se relie, et apporte novembre ─────────────────────
  const dupuis = await vendre(a, "Mme Dupuis", [{ ht: "200", taux: "20.00" }], "2026-12-08");
  await noter(a, dupuis.id, { date: "2026-12-08", montant: "240", moyen: "especes" });
  await ajouterMouvements(a, [
    ligneBanque("d-carte", "2026-12-02", "300.00", "entree", "REMISE CB"),
    ligneBanque("d-cheque", "2026-12-03", "1200.00", "entree", "REMISE CHEQUE 7654321"),
    ligneBanque("d-bernard", "2026-12-05", "550.00", "entree", "VIR M BERNARD"),
    ligneBanque("d-colin", "2026-12-10", "660.00", "entree", "VIR M COLIN"),
  ]);
  await appliquerCheckUp(a, await dossierEnCours(a, le("2026-12-31")));
  const colinVire = await ligneDe(a, "VIR M COLIN", DEC.du, DEC.au);
  if (!colinVire.factureEmise) {
    const r = await confirmerLaLigneRecue(a, colinVire.id, colin.id, "660");
    assert.ok(r.ok, `le virement de M. Colin est refusé : ${!r.ok ? r.raison : ""}`);
  }

  await test("décembre : les trois remises se relient aux règlements notés en novembre, sans en noter un second", async () => {
    for (const [libelle, f] of [["REMISE CB", colin], ["REMISE CHEQUE 7654321", aubert], ["VIR M BERNARD", bernard]] as const) {
      const l = await ligneDe(a, libelle, DEC.du, DEC.au);
      assert.equal(l.factureEmise?.numero, f.numero, `« ${libelle} » attend encore sa pièce`);
    }
    assert.equal((await reglementsRecus(a, aubert.id)).length, 1, "le chèque a été noté deux fois");
    assert.equal((await reglementsRecus(a, bernard.id)).length, 1, "le règlement « autre » a été noté deux fois");
    assert.equal((await reglementsRecus(a, colin.id)).length, 2, "M. Colin : la carte de novembre et le virement de décembre");
  });

  const dec = await composer(a, null, DEC.au, "2027-01-02");
  const fecDec = lireFec(dec.fec);
  const pdfDec = serre(await texteDuPdf(dec.pdf));

  await test("décembre : une remise fait passer l'argent à la banque, et rien d'autre", () => {
    assert.deepEqual(mouvements(ecriture(fecDec, "REMISE CHEQUE 7654321")), ["512 D 1200", "5112 C 1200"].sort());
    assert.deepEqual(mouvements(ecriture(fecDec, "REMISE CB")), ["512 D 300", "5115 C 300"].sort());
    assert.deepEqual(mouvements(ecriture(fecDec, "VIR M BERNARD")), ["471 C 550", "512 D 550"].sort());
    assert.ok(!fecDec.some((l) => /Aubert|Bernard/.test(String(l.CompAuxLib))), "un client de novembre réapparaît au 411 de décembre");
  });

  await test("décembre : le virement de M. Colin solde son reste, avec la TVA qui attendait", () => {
    assert.deepEqual(mouvements(ecriture(fecDec, "Règlement par virement, M. Colin")), ["411 C 660", "44571 C 110", "44574 D 110", "512 D 660"].sort());
    assert.deepEqual(ecriture(fecDec, "VIR M COLIN"), [], "la ligne du virement écrit une seconde fois ce que le règlement a écrit");
  });

  await test("décembre : les espèces gardées restent en caisse", () => {
    assert.deepEqual(mouvements(ecriture(fecDec, "Règlement en espèces, Mme Dupuis")), ["411 C 240", "44571 C 40", "44574 D 40", "530 D 240"].sort());
    assert.equal(solde(fecDec, "530"), 240);
  });

  await test("les deux FEC réunis : ce qui attendait sa remise revient à zéro, la banque est celle du relevé", () => {
    const deux = [...fecNov, ...fecDec];
    for (const compte of ["5112", "5115", "471", "411", "44574"]) assert.equal(solde(deux, compte), 0, `le ${compte} ne revient pas à zéro sur les deux mois`);
    assert.equal(solde(deux, "512"), 300 + 1200 + 550 + 660, "la banque n'est pas exactement le relevé");
    assert.equal(solde(deux, "44571"), -(200 + 50 + 50 + 110 + 40), "la TVA due des deux mois n'est pas celle des factures");
    assert.equal(solde(deux, "706"), -2500);
  });

  await test("décembre : l'Excel tient la balance du FEC, et le PDF n'encaisse que décembre", () => {
    assert.deepEqual(ecartsDeLaBalance(dec, fecDec), []);
    // Les remises de novembre ne sont pas un encaissement de plus : 660 + 240.
    const quatre = quatreChiffres(pdfDec);
    assert.deepEqual(quatre?.slice(0, 2), ["200,00€", "+900,00€"], `la première page lit ${JSON.stringify(quatre)}`);
  });

  // ═══ L'artisan B : TVA aux débits ══════════════════════════════════════════
  const b = await uneEntreprise("Atelier Aux Débits");
  await reglerExigibilite(b, "debits");
  const faure = await vendre(b, "M. Faure", [{ ht: "1000", taux: "20.00" }], "2026-11-05");
  await noter(b, faure.id, { date: "2026-11-20", montant: "1200", moyen: "cheque", numero: "1112223" });
  const db = await composer(b, NOV.du, NOV.au, "2026-12-01");
  const fecB = lireFec(db.fec);

  await test("aux débits : la TVA est due à la facture, et le chèque ne la touche plus", () => {
    assert.equal(solde(fecB, "44571"), -200);
    assert.ok(!fecB.some((l) => l.CompteNum === "44574"), "un compte d'attente paraît aux débits");
    assert.deepEqual(mouvements(ecriture(fecB, "Règlement par chèque n° 1112223, M. Faure")), ["411 C 1200", "5112 D 1200"].sort());
  });

  // ═══ L'artisan C : en franchise ════════════════════════════════════════════
  const c = await uneEntreprise("Atelier En Franchise");
  await entreprisesRepo.mettreAJourEntreprise(c, { regimeTva: "franchise" });
  const gautier = await vendre(c, "Mme Gautier", [{ ht: "1000", taux: "20.00" }], "2026-11-05");
  await noter(c, gautier.id, { date: "2026-11-20", montant: gautier.totalTtc, moyen: "carte" });
  const dc = await composer(c, NOV.du, NOV.au, "2026-12-01");
  const fecC = lireFec(dc.fec);

  await test("en franchise : aucune ligne de TVA, la carte attend au 5115", () => {
    assert.equal(Number(gautier.totalTva), 0, "une facture en franchise porte de la TVA : la simulation ne mesure pas la franchise");
    assert.ok(!fecC.some((l) => String(l.CompteNum).startsWith("445")), "une ligne de TVA paraît en franchise");
    assert.deepEqual(mouvements(ecriture(fecC, "Règlement par carte, Mme Gautier")), ["411 C 1000", "5115 D 1000"].sort());
    assert.equal(solde(fecC, "706"), -1000);
  });

  // ═══ Le format, sur chaque FEC ═════════════════════════════════════════════
  await test("chaque FEC tient son format, et s'écrit en ISO-8859-15 sans rien perdre", () => {
    for (const [nom, texte, du, au] of [["novembre", nov.fec, NOV.du, NOV.au], ["décembre", dec.fec, DEC.du, DEC.au], ["débits", db.fec, NOV.du, NOV.au], ["franchise", dc.fec, NOV.du, NOV.au]] as const) {
      assert.deepEqual(fautesDeFormat(texte, du, au), [], `le FEC de ${nom}`);
      const perdus = [...enIso885915(texte)].filter((o) => o === 0x3f).length - [...texte].filter((x) => x === "?").length;
      assert.equal(perdus, 0, `le FEC de ${nom} perd ${perdus} caractère(s) à l'encodage`);
    }
  });

  await test("le contrôle de format sait rougir : chaque FEC abîmé exprès est refusé", () => {
    const lignes = nov.fec.split("\r\n");
    const abime = (i: number, colonneFec: number, valeurFec: string) =>
      lignes.map((l, k) => (k === i ? l.split("\t").map((x, j) => (j === colonneFec ? valeurFec : x)).join("\t") : l)).join("\r\n");
    const cas: [string, string][] = [
      ["un débit déséquilibré", abime(1, lignes[1]!.split("\t")[11] === "0,00" ? 12 : 11, "9999,99")],
      ["un intitulé de compte en double", abime(2, 5, "Un autre nom")],
      ["une date hors du dossier", abime(1, 3, "20261215")],
      ["une colonne en moins", lignes.map((l, k) => (k === 1 ? l.split("\t").slice(0, 17).join("\t") : l)).join("\r\n")],
      ["des fins de ligne LF", nov.fec.replace(/\r\n/g, "\n")],
      ["un en-tête faux", nov.fec.replace("EcritureLib", "Libelle")],
    ];
    const muets = cas.filter(([, t]) => fautesDeFormat(t, NOV.du, NOV.au).length === 0).map(([n]) => n);
    assert.deepEqual(muets, [], "le contrôle laisse passer un FEC abîmé");
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  await fermerLimiteur();
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await fermerLimiteur();
  await pool.end();
  process.exit(1);
});
