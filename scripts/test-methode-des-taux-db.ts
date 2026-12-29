import assert from "node:assert/strict";
import Decimal from "decimal.js";
import { pool } from "../src/server/db/client";
import { sousSonContexte } from "./_sous-son-contexte";
import { nettoyerBase } from "./_test-db";
import { mettreEnRegle } from "./_entreprise-en-regle";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, piecesDuReleve, releveTvaCollectee, terminerChantier } from "../src/server/repositories/factures";
import { tvaDeLaPeriode } from "../src/server/tva-courante";
import {
  corrigerAcompteDuChantier,
  methodeDesTauxDe,
  noterAcompteDuChantier,
  noterPaiement,
  retirerPaiement,
  reglerExigibilite,
  reglerMethodeDesTaux,
} from "../src/server/repositories/paiements-facture";
import { faireLaFactureDAcompte, pdfDeLaFactureDAcompte } from "../src/server/repositories/factures-d-acompte";
import { composerLeDossier } from "../src/server/dossier-comptable";
import { lireClasseur } from "../src/server/import/lire-classeur";
import { fautesDeFormat, le, lireFec, quatreChiffres, serre, solde, texteDuPdf } from "./_simulation-du-dossier";
import { jourIso } from "../src/lib/jour";
import { enEuros } from "../src/lib/euros";
import type { Ctx } from "../src/server/repositories/context";

/**
 * **D'ABORD LE TAUX LE PLUS HAUT, EN BASE** — sa décision du 27 décembre 2026
 * sur la planche `appli/soignee/tva-acomptes-a-part.html` (« Une facture à
 * deux taux je choisis la D / Et pour les accompte je veux que tu fasse aussi
 * la D »), puis « Oui code la D avec le réglage ». Migration 0268.
 *
 * Par les portes du patron, sous `atlas_app`, donc sous la RLS : le réglage de
 * Mon entreprise, « Noter un acompte » sur le chantier, sa facture d'acompte,
 * « Créer la facture » et l'émission qui fige la méthode, « Il m'a payé », Ma
 * TVA et sa page par taux, le dossier du comptable et son FEC. La règle elle-
 * même est éprouvée sans base (`test-methode-des-taux.ts`).
 *
 * La salle de bains de la planche : un meuble vasque à 20 % (600 € HT, 720 €
 * TTC) et la pose à 10 % (900 € HT, 990 € TTC), soit 1 710 € TTC.
 */

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Une lecture nue dans le contexte de l'entreprise : sans lui, la RLS rendrait zéro ligne. */
const lire = <T extends Record<string, unknown>>(ctx: Ctx, requete: string, valeurs: unknown[] = []): Promise<T[]> =>
  sousSonContexte(pool, ctx.entrepriseId, async (c) => (await c.query<T>(requete, valeurs)).rows);

type Fige = { devis: string; methode?: string; devisParTaux?: unknown[]; parts: { taux: string; ht: string; tva: string }[] } | null;

async function nouvelle(nom: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom },
    { email: `methode-des-taux-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };
  // Une facture d'acompte porte ce que Mon entreprise doit porter, ce qu'il
  // facture compris (migration 0262) : une entreprise vide se refuse.
  await mettreEnRegle(ctx);
  await reglerExigibilite(ctx, "encaissements");
  return ctx;
}

const DEUX_TAUX = [
  { designation: "Meuble vasque", prix: "600.00", taux: "20.00" },
  { designation: "Pose", prix: "900.00", taux: "10.00" },
];

/** Le devis de la salle de bains, parti : à deux taux, sauf quand le cas en demande un seul. */
async function devisParti(ctx: Ctx, nom: string, lignes = DEUX_TAUX, totalTtc = "1710.00") {
  const client = await clientsRepo.creerClient(ctx, { nom, civilite: "entreprise", telephone: "0698765432", adresse: "3 quai des Docks, 44000 Nantes" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Salle de bains", adresseChantier: "8 rue des Lilas, 49000 Angers", clientId: client.id });
  for (const l of lignes) await prixRepo.ajouterLignePrix(ctx, chantier.id, l.designation, l.prix, { quantite: "1", prixUnitaire: l.prix, unite: "forfait", tauxTva: l.taux });
  const d = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.poserAcompteSuivant(ctx, d.id);
  await devisRepo.envoyerDevis(ctx, d.id);
  const foi = await devisRepo.devisQuiFaitFoi(ctx, chantier.id);
  assert.ok(foi, "le devis n'est pas parti : le montage ne mesure rien");
  assert.equal(foi.totalTtc, totalTtc, "le devis n'a pas le total attendu");
  return { chantierId: chantier.id, numero: foi.numeroCommercial };
}

const figees = (ctx: Ctx, chantierId: string) =>
  lire<{ id: string; tva: Fige }>(ctx, "SELECT id::text, tva_de_l_acompte AS tva FROM paiements_facture WHERE chantier_id = $1 ORDER BY date_paiement, created_at", [chantierId]);

const parTaux = (parts: readonly { taux: string | null; tva: string; ttc: string }[]) =>
  parts.map((p) => [p.taux, p.tva, p.ttc]).sort((a, b) => Number(b[0]) - Number(a[0]));

async function main() {
  await nettoyerBase();
  const ctx = await nouvelle("Atelier Démo");
  const voisine = await nouvelle("Atelier voisin");

  console.log("\n=== Le réglage de Mon entreprise ===\n");
  await essai("une entreprise qui n'a rien choisi partage à proportion, comme avant", async () => {
    assert.equal(await methodeDesTauxDe(ctx), "proportion");
  });
  await essai("le choix « D'abord le taux le plus haut » s'écrit chez elle seule", async () => {
    await reglerMethodeDesTaux(ctx, "taux_haut");
    assert.equal(await methodeDesTauxDe(ctx), "taux_haut");
    assert.equal(await methodeDesTauxDe(voisine), "proportion", "le réglage a passé chez la voisine");
  });

  console.log("\n=== L'acompte, d'abord au taux le plus haut ===\n");
  const a = await devisParti(ctx, "SARL Bâtir Ouest");
  await essai("noté le 3 novembre, l'acompte de 513 € fige la part à 20 % du devis, et sa méthode", async () => {
    const r = await noterAcompteDuChantier(ctx, a.chantierId, { date: "2026-11-03", montant: "513,00", moyen: "cheque" });
    assert.ok(r.ok, JSON.stringify(r));
    const [l] = await figees(ctx, a.chantierId);
    assert.ok(l?.tva, "aucune TVA figée");
    assert.deepEqual(l.tva.parts, [{ taux: "20.00", ht: "427.50", tva: "85.50" }]);
    assert.equal(l.tva.methode, "taux_haut");
    assert.equal(l.tva.devisParTaux?.length, 2);
  });
  await essai("le deuxième, le 20 novembre, finit la part à 20 % puis commence celle à 10 %", async () => {
    const r = await noterAcompteDuChantier(ctx, a.chantierId, { date: "2026-11-20", montant: "500,00", moyen: "virement" });
    assert.ok(r.ok, JSON.stringify(r));
    const [, l] = await figees(ctx, a.chantierId);
    assert.deepEqual(l!.tva!.parts, [
      { taux: "20.00", ht: "172.50", tva: "34.50" },
      { taux: "10.00", ht: "266.36", tva: "26.64" },
    ]);
  });
  await essai("Ma TVA de novembre range les deux sous le devis, chaque taux à sa part, et dit pourquoi", async () => {
    const { releve } = await tvaDeLaPeriode(ctx, { debut: "2026-11-01", fin: "2026-11-30" });
    assert.equal(releve.totalTva, "146.64");
    const pieces = piecesDuReleve(releve);
    assert.equal(pieces.length, 1);
    assert.deepEqual(parTaux(pieces[0]!.parts), [
      ["20.00", "120.00", "720.00"],
      ["10.00", "26.64", "293.00"],
    ]);
    // Dans l'ordre des jours, quel que soit celui du relevé.
    assert.deepEqual(
      [...releve.lignes].sort((x, y) => (x.dateEmission < y.dateEmission ? -1 : 1)).map((l) => l.pourquoi),
      [
        `Il va à la part à 20 % du devis (${enEuros("720.00")}), payée en premier.`,
        `Il finit la part à 20 % du devis (${enEuros("720.00")}), payée en premier, puis commence la suivante.`,
      ]
    );
  });

  console.log("\n=== La facture émise garde la méthode de son départ ===\n");
  let factureId = "";
  await essai("émise le 2 décembre sous « taux le plus haut », elle le porte en base", async () => {
    const f = await emettreFacture(ctx, (await terminerChantier(ctx, a.chantierId, le("2026-12-02"))).id, le("2026-12-02"));
    assert.ok(f?.id, "la facture n'est pas émise");
    factureId = f.id as string;
    const [l] = await lire<{ m: string }>(ctx, "SELECT methode_des_taux AS m FROM factures WHERE id = $1", [factureId]);
    assert.equal(l?.m, "taux_haut");
    // Ce qui attend : 210 € de TVA moins les 146,64 € des acomptes.
    const dec = await releveTvaCollectee(ctx, "2026-12-01", "2026-12-31");
    assert.equal(dec.enAttente.tva, "63.36");
  });
  await essai("le réglage changé ensuite ne réécrit pas sa part : le solde paie ce qui reste, à 10 %", async () => {
    await reglerMethodeDesTaux(ctx, "proportion");
    const r = await noterPaiement(ctx, factureId, { date: "2026-12-10", montant: "697", moyen: "virement" });
    assert.ok(r.ok, JSON.stringify(r));
    const { releve } = await tvaDeLaPeriode(ctx, { debut: "2026-12-01", fin: "2026-12-31" });
    assert.equal(releve.totalTva, "63.36");
    const [piece] = piecesDuReleve(releve);
    assert.deepEqual(parTaux(piece!.parts), [["10.00", "63.36", "697.00"]]);
    assert.match(releve.lignes[0]!.pourquoi ?? "", /^La part à 20 % de la facture est déjà payée : il va à la part à 10 %\.$/);
  });
  await essai("novembre et décembre font, taux par taux, exactement ce que la facture imprime", async () => {
    const { releve } = await tvaDeLaPeriode(ctx, { debut: "2026-11-01", fin: "2026-12-31" });
    const tva = (taux: string) =>
      piecesDuReleve(releve)
        .flatMap((p) => p.parts)
        .filter((p) => p.taux === taux)
        .reduce((s, p) => s.plus(p.tva), new Decimal(0))
        .toFixed(2);
    assert.equal(tva("20.00"), "120.00");
    assert.equal(tva("10.00"), "90.00");
  });
  await essai("une facture émise après le retour à la proportion se partage à proportion", async () => {
    const b = await devisParti(ctx, "SAS Toits de Loire");
    const f = await emettreFacture(ctx, (await terminerChantier(ctx, b.chantierId, le("2026-12-03"))).id, le("2026-12-03"));
    const [l] = await lire<{ m: string }>(ctx, "SELECT methode_des_taux AS m FROM factures WHERE id = $1", [f!.id]);
    assert.equal(l?.m, "proportion");
    assert.ok((await noterPaiement(ctx, f!.id as string, { date: "2026-12-12", montant: "513", moyen: "virement" })).ok);
    const { releve } = await tvaDeLaPeriode(ctx, { debut: "2026-12-11", fin: "2026-12-31" });
    assert.deepEqual(parTaux(piecesDuReleve(releve)[0]!.parts), [
      ["20.00", "36.00", "216.00"],
      ["10.00", "27.00", "297.00"],
    ]);
  });

  console.log("\n=== Le dossier du comptable ===\n");
  await essai("le FEC de novembre rend due la TVA que Ma TVA déclare : 146,64 €", async () => {
    const r = await composerLeDossier(ctx, { du: "2026-11-01", au: "2026-11-30", maintenant: le("2026-12-01") });
    assert.ok(r.ok, JSON.stringify(r));
    assert.deepEqual(fautesDeFormat(r.dossier.fec, "2026-11-01", "2026-11-30"), []);
    assert.deepEqual(r.dossier.desequilibrees, []);
    assert.equal(solde(lireFec(r.dossier.fec), "44571"), -146.64);
  });
  await essai("le FEC de décembre rend due la même TVA que Ma TVA, et rien ne reste en attente de la facture soldée", async () => {
    const r = await composerLeDossier(ctx, { du: "2026-12-01", au: "2026-12-31", maintenant: le("2027-01-02") });
    assert.ok(r.ok, JSON.stringify(r));
    assert.deepEqual(r.dossier.desequilibrees, []);
    const { releve } = await tvaDeLaPeriode(ctx, { debut: "2026-12-01", fin: "2026-12-31" });
    const fec = lireFec(r.dossier.fec);
    assert.equal(solde(fec, "44571", (l) => l.journal !== "VT"), -Number(releve.totalTva));
  });

  console.log("\n=== Revenu à la proportion, l'acompte déjà reçu ne change pas ===\n");
  // Sa comptable refuse, il revient à la proportion : un acompte est déjà reçu
  // sur un chantier ouvert, payé d'abord à 20 %.
  const loire = await nouvelle("Atelier de la Loire");
  await reglerMethodeDesTaux(loire, "taux_haut");
  const l = await devisParti(loire, "SCI des Coteaux");
  await essai("la facture émise après le retour finit dans l'ordre de son acompte : chaque taux retombe sur le papier", async () => {
    assert.ok((await noterAcompteDuChantier(loire, l.chantierId, { date: "2026-11-03", montant: "513,00", moyen: "cheque" })).ok);
    await reglerMethodeDesTaux(loire, "proportion");
    const f = await emettreFacture(loire, (await terminerChantier(loire, l.chantierId, le("2026-12-02"))).id, le("2026-12-02"));
    const [fige] = await lire<{ m: string }>(loire, "SELECT methode_des_taux AS m FROM factures WHERE id = $1", [f!.id]);
    assert.equal(fige?.m, "proportion", "l'émission n'a pas pris le réglage du jour");
    assert.ok((await noterPaiement(loire, f!.id as string, { date: "2026-12-10", montant: "1197", moyen: "virement" })).ok);
    const { releve } = await tvaDeLaPeriode(loire, { debut: "2026-12-01", fin: "2026-12-31" });
    assert.equal(releve.totalTva, "124.50");
    // Le solde finit les 207 € qui restent à 20 %, puis paie les 990 € à 10 %.
    assert.deepEqual(parTaux(piecesDuReleve(releve)[0]!.parts), [
      ["20.00", "34.50", "207.00"],
      ["10.00", "90.00", "990.00"],
    ]);
  });

  console.log("\n=== Corrigé après un changement de réglage, l'acompte garde sa méthode ===\n");
  // Trouvé par la revue du lot : corriger le montant d'un acompte le refigeait
  // sous le réglage du jour, quand l'écran promet que les acomptes déjà reçus
  // ne changent pas.
  const cher = await nouvelle("Atelier du Cher");
  const petit = await devisParti(cher, "Mme Petit");
  await essai("reçu à proportion, puis le réglage changé : corrigé, il reste à proportion", async () => {
    assert.ok((await noterAcompteDuChantier(cher, petit.chantierId, { date: "2026-11-03", montant: "513,00", moyen: "cheque" })).ok);
    await reglerMethodeDesTaux(cher, "taux_haut");
    const [recu] = await figees(cher, petit.chantierId);
    assert.ok(recu?.tva, "aucune TVA figée");
    assert.equal(recu.tva.methode, undefined, "reçu à proportion, il ne porte pas le mot");
    const r = await corrigerAcompteDuChantier(cher, recu.id, { montant: "600,00" });
    assert.ok(r.ok, JSON.stringify(r));
    const [corrige] = await figees(cher, petit.chantierId);
    assert.ok(corrige?.tva, "aucune TVA figée");
    assert.equal(corrige.tva.methode, undefined, "le réglage du jour l'a refigé d'abord au taux le plus haut");
    assert.deepEqual(corrige.tva.parts.map((x) => x.taux), ["20.00", "10.00"]);
  });
  await essai("reçu d'abord au taux le plus haut, puis le réglage rendu : corrigé, il reste au taux le plus haut", async () => {
    const d = await devisParti(cher, "M. Roux");
    assert.ok((await noterAcompteDuChantier(cher, d.chantierId, { date: "2026-11-04", montant: "513,00", moyen: "cheque" })).ok);
    await reglerMethodeDesTaux(cher, "proportion");
    const [recu] = await figees(cher, d.chantierId);
    assert.ok((await corrigerAcompteDuChantier(cher, recu!.id, { montant: "600,00" })).ok);
    const [corrige] = await figees(cher, d.chantierId);
    assert.ok(corrige?.tva, "aucune TVA figée");
    assert.equal(corrige.tva.methode, "taux_haut");
    assert.deepEqual(corrige.tva.parts, [{ taux: "20.00", ht: "500.00", tva: "100.00" }]);
  });

  console.log("\n=== L'acompte retiré, chaque taux retombe encore sur le papier ===\n");
  // La revue demandait ce que devient une facture émise à proportion quand on
  // lui retire l'acompte payé d'abord à 20 % : elle revient à sa méthode, et
  // ses règlements se partagent ce qui reste, comme avant ce lot.
  const indre = await nouvelle("Atelier de l'Indre");
  await reglerMethodeDesTaux(indre, "taux_haut");
  const i = await devisParti(indre, "SCI des Prés");
  await essai("retiré après l'émission, la facture repart à proportion et tombe juste une fois soldée", async () => {
    assert.ok((await noterAcompteDuChantier(indre, i.chantierId, { date: "2026-11-03", montant: "513,00", moyen: "cheque" })).ok);
    await reglerMethodeDesTaux(indre, "proportion");
    const f = await emettreFacture(indre, (await terminerChantier(indre, i.chantierId, le("2026-12-02"))).id, le("2026-12-02"));
    const [recu] = await figees(indre, i.chantierId);
    assert.equal(await retirerPaiement(indre, recu!.id), null);
    assert.ok((await noterPaiement(indre, f!.id as string, { date: "2026-12-10", montant: "1710", moyen: "virement" })).ok);
    const { releve } = await tvaDeLaPeriode(indre, { debut: "2026-12-01", fin: "2026-12-31" });
    const [piece] = piecesDuReleve(releve).filter((p) => p.lignes[0].motif === "paiement");
    assert.deepEqual(parTaux(piece!.parts), [
      ["20.00", "120.00", "720.00"],
      ["10.00", "90.00", "990.00"],
    ]);
  });

  console.log("\n=== Sa facture d'acompte nomme la part qu'elle paie ===\n");
  const pro = await nouvelle("Atelier du Layon");
  await entreprisesRepo.mettreAJourEntreprise(pro, { conditions: { acomptePourcent: "30" } });
  await reglerMethodeDesTaux(pro, "taux_haut");
  const c = await devisParti(pro, "EURL Charpentes du Layon");
  await essai("la facture d'acompte de 513 € porte « Acompte sur la part à 20 % du devis », à 20 % seulement", async () => {
    const n = await noterAcompteDuChantier(pro, c.chantierId, { date: jourIso(new Date()), montant: "513.00", moyen: "cheque" });
    assert.ok(n.ok, JSON.stringify(n));
    const r = await faireLaFactureDAcompte(pro, n.acomptes.notes.at(-1)!.id);
    if (!r.ok) throw new Error(`refusée : ${r.raison}`);
    const [l] = await lire<{ ht: string; tva: string; ttc: string }>(
      pro,
      "SELECT total_ht::text AS ht, total_tva::text AS tva, total_ttc::text AS ttc FROM factures_d_acompte WHERE id = $1",
      [r.factureDAcompte.id]
    );
    assert.deepEqual(l, { ht: "427.50", tva: "85.50", ttc: "513.00" });
    const piece = await pdfDeLaFactureDAcompte(pro, r.factureDAcompte.id);
    const texte = serre(await texteDuPdf(new Uint8Array(piece!.pdf)));
    assert.ok(texte.includes(serre(`Acompte sur la part à 20 % du devis n° ${c.numero}`)), `la ligne ne nomme pas sa part : ${texte.slice(0, 400)}`);
  });

  // Sa réponse « A » du 27 décembre 2026 (`appli/soignee/dossier-dit-la-methode.html`) :
  // une phrase en tête du registre des ventes, seulement quand un règlement du
  // dossier a payé d'abord le taux le plus haut. Le registre se lit par le PDF
  // que le patron range, `composerLeDossier`.
  console.log("\n=== Le registre des ventes dit la méthode ===\n");
  const AUX_ENCAISSEMENTS = "quand le client paie. Un acompte ou un règlement paie d'abord la part au taux le plus haut, puis la suivante.";
  const AUX_DEBITS = "dès la facture. Un acompte paie d'abord la part au taux le plus haut, puis la suivante.";
  const registreDe = async (qui: Ctx, du: string, au: string, maintenant: string) => {
    const r = await composerLeDossier(qui, { du, au, maintenant: le(maintenant) });
    assert.ok(r.ok, JSON.stringify(r));
    const texte = serre(await texteDuPdf(r.dossier.pdf));
    assert.ok(texte.includes(serre("Registre des ventes")), "pas de registre : la phrase n'a pas de place, le cas ne mesure rien");
    return texte;
  };
  const lignesDeLExcel = async (qui: Ctx, du: string, au: string, maintenant: string) => {
    const r = await composerLeDossier(qui, { du, au, maintenant: le(maintenant) });
    assert.ok(r.ok, JSON.stringify(r));
    return lireClasseur(r.dossier.excel);
  };
  await essai("aux encaissements, le solde d'une facture partagée d'abord au taux le plus haut : la phrase suit celle de la TVA", async () => {
    // L'Atelier Démo : la facture émise le 2 décembre sous ce réglage, soldée le 10.
    assert.ok((await registreDe(ctx, "2026-12-01", "2026-12-31", "2027-01-02")).includes(serre(AUX_ENCAISSEMENTS)));
  });
  await essai("à proportion, le même acompte et le même solde : le registre ne dit rien de plus", async () => {
    const mauges = await nouvelle("Atelier des Mauges");
    const m = await devisParti(mauges, "SCI du Layon");
    assert.ok((await noterAcompteDuChantier(mauges, m.chantierId, { date: "2026-12-01", montant: "513,00", moyen: "cheque" })).ok);
    const f = await emettreFacture(mauges, (await terminerChantier(mauges, m.chantierId, le("2026-12-02"))).id, le("2026-12-02"));
    assert.ok((await noterPaiement(mauges, f!.id as string, { date: "2026-12-10", montant: "1197", moyen: "virement" })).ok);
    const texte = await registreDe(mauges, "2026-12-01", "2026-12-31", "2027-01-02");
    assert.ok(texte.includes(serre("quand le client paie.")), "la phrase de la TVA manque : le cas ne lit pas le registre");
    assert.ok(!texte.includes(serre("paie d'abord la part au taux le plus haut")), "la phrase est écrite à proportion");
  });
  const thouet = await nouvelle("Atelier du Thouet");
  await reglerExigibilite(thouet, "debits");
  await reglerMethodeDesTaux(thouet, "taux_haut");
  await essai("aux débits, l'acompte payé d'abord au taux le plus haut : la phrase ne parle que de l'acompte", async () => {
    const t = await devisParti(thouet, "SARL Bocage");
    assert.ok((await noterAcompteDuChantier(thouet, t.chantierId, { date: "2026-12-01", montant: "513,00", moyen: "cheque" })).ok);
    const f = await emettreFacture(thouet, (await terminerChantier(thouet, t.chantierId, le("2026-12-05"))).id, le("2026-12-05"));
    assert.ok((await noterPaiement(thouet, f!.id as string, { date: "2026-12-10", montant: "1197", moyen: "virement" })).ok);
    assert.ok((await registreDe(thouet, "2026-12-01", "2026-12-31", "2027-01-02")).includes(serre(AUX_DEBITS)));
  });
  await essai("aux débits, le règlement seul d'une facture à deux taux ne partage rien : le registre ne dit rien de plus", async () => {
    const t = await devisParti(thouet, "SARL Gâtine");
    const f = await emettreFacture(thouet, (await terminerChantier(thouet, t.chantierId, le("2026-12-06"))).id, le("2026-12-06"));
    assert.ok((await noterPaiement(thouet, f!.id as string, { date: "2027-01-08", montant: "500", moyen: "virement" })).ok);
    const texte = await registreDe(thouet, "2027-01-01", "2027-01-31", "2027-02-01");
    assert.ok(texte.includes(serre("dès la facture.")), "la phrase de la TVA manque : le cas ne lit pas le registre");
    assert.ok(!texte.includes(serre("paie d'abord la part au taux le plus haut")), "la phrase est écrite pour un règlement aux débits");
  });
  await essai("aux encaissements, ce même règlement seul se partage d'abord à 20 % : la phrase est là", async () => {
    const sevre = await nouvelle("Atelier de la Sèvre");
    await reglerMethodeDesTaux(sevre, "taux_haut");
    const s = await devisParti(sevre, "SARL Gâtine");
    const f = await emettreFacture(sevre, (await terminerChantier(sevre, s.chantierId, le("2026-12-06"))).id, le("2026-12-06"));
    assert.ok((await noterPaiement(sevre, f!.id as string, { date: "2027-01-08", montant: "500", moyen: "virement" })).ok);
    assert.ok((await registreDe(sevre, "2027-01-01", "2027-01-31", "2027-02-01")).includes(serre(AUX_ENCAISSEMENTS)));
  });
  await essai("payée seule d'un coup, chaque part l'est, comme à proportion : le registre ne dit rien de plus", async () => {
    const loir = await nouvelle("Atelier du Loir");
    await reglerMethodeDesTaux(loir, "taux_haut");
    const l = await devisParti(loir, "SARL Gâtine");
    const f = await emettreFacture(loir, (await terminerChantier(loir, l.chantierId, le("2026-12-06"))).id, le("2026-12-06"));
    assert.ok((await noterPaiement(loir, f!.id as string, { date: "2026-12-12", montant: "1710", moyen: "virement" })).ok);
    const texte = await registreDe(loir, "2026-12-01", "2026-12-31", "2027-01-02");
    assert.ok(texte.includes(serre("quand le client paie.")), "la phrase de la TVA manque : le cas ne lit pas le registre");
    assert.ok(!texte.includes(serre("paie d'abord la part au taux le plus haut")), "la phrase est écrite pour un règlement qui paie tout");
  });
  await essai("sa facture d'acompte faite en décembre, l'acompte reçu en novembre : le registre de décembre dit la méthode", async () => {
    const authion = await nouvelle("Atelier de l'Authion");
    await reglerMethodeDesTaux(authion, "taux_haut");
    const t = await devisParti(authion, "Mme Garnier");
    const n = await noterAcompteDuChantier(authion, t.chantierId, { date: "2026-11-28", montant: "513,00", moyen: "cheque" });
    assert.ok(n.ok, JSON.stringify(n));
    const r = await faireLaFactureDAcompte(authion, n.acomptes.notes.at(-1)!.id, le("2026-12-02"));
    if (!r.ok) throw new Error(`refusée : ${r.raison}`);
    const texte = await registreDe(authion, "2026-12-01", "2026-12-31", "2027-01-02");
    assert.ok(texte.includes(serre(r.factureDAcompte.numero)), "la facture d'acompte n'est pas au registre de décembre : le cas ne mesure rien");
    const encaisse = quatreChiffres(texte)?.[1];
    assert.ok(encaisse !== undefined && !encaisse.includes("513"), `l'acompte de novembre est au dossier de décembre (encaissé : ${encaisse}) : le cas ne mesure rien`);
    assert.ok(texte.includes(serre(AUX_ENCAISSEMENTS)));
    // Sa réponse « Ok » du 28 décembre 2026 : l'Excel le dit sur la ligne de la facture d'acompte.
    const ventes = await lignesDeLExcel(authion, "2026-12-01", "2026-12-31", "2027-01-02");
    assert.equal(ventes.find((l) => l[0] === r.factureDAcompte.numero)?.[3], `Facture d'acompte, devis ${t.numero}. D'abord la part au taux le plus haut`);
  });
  await essai("à proportion, sa facture d'acompte a ses deux taux : l'Excel ne dit rien de plus sur sa ligne", async () => {
    const evre = await nouvelle("Atelier de l'Èvre");
    const t = await devisParti(evre, "M. Lambert");
    const n = await noterAcompteDuChantier(evre, t.chantierId, { date: "2026-12-01", montant: "513,00", moyen: "cheque" });
    assert.ok(n.ok, JSON.stringify(n));
    const r = await faireLaFactureDAcompte(evre, n.acomptes.notes.at(-1)!.id, le("2026-12-02"));
    if (!r.ok) throw new Error(`refusée : ${r.raison}`);
    const ventes = await lignesDeLExcel(evre, "2026-12-01", "2026-12-31", "2027-01-02");
    const ligne = ventes.find((l) => l[0] === r.factureDAcompte.numero);
    assert.ok(ligne, "la facture d'acompte n'est pas dans l'Excel : le cas ne mesure rien");
    assert.equal(ligne[3], `Facture d'acompte, devis ${t.numero}`);
    const tva = ventes[0]!.map((titre, k) => (titre.startsWith("TVA") ? Number(ligne[k]) : 0)).filter((x) => x > 0);
    assert.equal(tva.length, 2, `à proportion, la facture d'acompte n'a pas ses deux taux (${ligne.join(" | ")}) : le cas ne mesure rien`);
  });

  // Les situations que la revue du 28 décembre 2026 demandait : aux débits, à
  // cheval sur deux taux, un devis à un seul taux, le réglage changé après coup.
  const factureDAcompteDe = async (qui: Ctx, chantierId: string, recuLe: string, faiteLe: string, montant = "513,00") => {
    const n = await noterAcompteDuChantier(qui, chantierId, { date: recuLe, montant, moyen: "cheque" });
    assert.ok(n.ok, JSON.stringify(n));
    const r = await faireLaFactureDAcompte(qui, n.acomptes.notes.at(-1)!.id, le(faiteLe));
    if (!r.ok) throw new Error(`refusée : ${r.raison}`);
    return r.factureDAcompte.numero;
  };
  const ligneDe = async (qui: Ctx, numero: string) => {
    const ventes = await lignesDeLExcel(qui, "2026-12-01", "2026-12-31", "2027-01-02");
    const ligne = ventes.find((l) => l[0] === numero);
    assert.ok(ligne, `la facture d'acompte ${numero} n'est pas dans l'Excel : le cas ne mesure rien`);
    const tva = ventes[0]!.map((titre, k) => (titre.startsWith("TVA") && Number(ligne[k]) > 0 ? titre : null)).filter(Boolean);
    return { chantier: ligne[3], tva };
  };
  await essai("aux débits, sa facture d'acompte payée d'abord au taux le plus haut : l'Excel le dit sur sa ligne", async () => {
    const t = await devisParti(thouet, "Mme Roux");
    const numero = await factureDAcompteDe(thouet, t.chantierId, "2026-12-03", "2026-12-04");
    const l = await ligneDe(thouet, numero);
    assert.equal(l.chantier, `Facture d'acompte, devis ${t.numero}. D'abord la part au taux le plus haut`);
    assert.deepEqual(l.tva, ["TVA 20 %"], `l'acompte de 513 € n'est pas tout dans la part à 20 % (${l.tva.join(", ")}) : le cas ne mesure rien`);
  });
  await essai("un acompte qui finit la part à 20 % et entame celle à 10 % : sa facture d'acompte a deux taux, et sa ligne le dit", async () => {
    const divatte = await nouvelle("Atelier de la Divatte");
    await reglerMethodeDesTaux(divatte, "taux_haut");
    const t = await devisParti(divatte, "M. Petit");
    const numero = await factureDAcompteDe(divatte, t.chantierId, "2026-12-03", "2026-12-04", "1000,00");
    const l = await ligneDe(divatte, numero);
    assert.deepEqual(l.tva, ["TVA 10 %", "TVA 20 %"], `l'acompte de 1 000 € n'a pas ses deux parts (${l.tva.join(", ")}) : le cas ne mesure rien`);
    assert.equal(l.chantier, `Facture d'acompte, devis ${t.numero}. D'abord la part au taux le plus haut`);
  });
  await essai("un devis à un seul taux, sous « d'abord le taux le plus haut » : rien à partager, ni la ligne ni le registre n'en disent rien", async () => {
    const oudon = await nouvelle("Atelier de l'Oudon");
    await reglerMethodeDesTaux(oudon, "taux_haut");
    const t = await devisParti(oudon, "Mme Garnier", [{ designation: "Haie de photinias", prix: "1000.00", taux: "20.00" }], "1200.00");
    const numero = await factureDAcompteDe(oudon, t.chantierId, "2026-12-03", "2026-12-04", "300,00");
    assert.equal((await ligneDe(oudon, numero)).chantier, `Facture d'acompte, devis ${t.numero}`);
    const texte = await registreDe(oudon, "2026-12-01", "2026-12-31", "2027-01-02");
    assert.ok(texte.includes(serre(numero)), "la facture d'acompte n'est pas au registre : le cas ne mesure rien");
    assert.ok(!texte.includes(serre("paie d'abord la part au taux le plus haut")), "la phrase est écrite pour un devis à un seul taux");
  });
  await essai("le réglage remis à proportion après l'acompte : sa facture d'acompte garde ce que l'acompte a figé, et sa ligne le dit", async () => {
    const layon = await nouvelle("Atelier du Layon");
    await reglerMethodeDesTaux(layon, "taux_haut");
    const t = await devisParti(layon, "M. Lambert");
    const n = await noterAcompteDuChantier(layon, t.chantierId, { date: "2026-12-01", montant: "513,00", moyen: "cheque" });
    assert.ok(n.ok, JSON.stringify(n));
    await reglerMethodeDesTaux(layon, "proportion");
    const r = await faireLaFactureDAcompte(layon, n.acomptes.notes.at(-1)!.id, le("2026-12-02"));
    if (!r.ok) throw new Error(`refusée : ${r.raison}`);
    const l = await ligneDe(layon, r.factureDAcompte.numero);
    assert.deepEqual(l.tva, ["TVA 20 %"], `la facture d'acompte a suivi le réglage du jour (${l.tva.join(", ")})`);
    assert.equal(l.chantier, `Facture d'acompte, devis ${t.numero}. D'abord la part au taux le plus haut`);
  });

  await pool.end();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} D'abord le taux le plus haut, en base — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
