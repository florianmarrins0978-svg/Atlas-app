import assert from "node:assert/strict";
import { mettreEnRegle } from "./_entreprise-en-regle";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier, getFacturePourChantier } from "../src/server/repositories/factures";
import {
  acomptesDuChantier,
  basculerAcquittee,
  cocherAcompte,
  corrigerAcompteDuChantier,
  majReglementRecu,
  noterAcompteDuChantier,
  reglementsRecus,
  retirerAcompteDuChantier,
  retirerReglementRecu,
} from "../src/server/repositories/paiements-facture";
import {
  acomptesAttendus,
  ajouterMouvements,
  ajouterVirements,
  confirmerAcompte,
  confirmerVirement,
  defaireReponse,
  mouvementsEntre,
  virementsDepuis,
} from "../src/server/repositories/banque";
import { ligneAJustifier, ligneRecue, pieceDuPatron, poserMotif } from "../src/server/repositories/pour-mon-comptable";
import { faireLaFactureDAcompte } from "../src/server/repositories/factures-d-acompte";
import { creerLienComptable, venteParJeton } from "../src/server/repositories/verification-comptable";
import { arreter } from "./_annulation-au-dossier";
import { lignesDuReleve } from "./_simulation-du-dossier";
import { motDeLaPiece, venteDeLaLigne } from "../src/lib/pour-mon-comptable";
import { apercuSuppressionClient, effacerClient } from "../src/server/repositories/donnees-client";
import { ciblesARapprocher, questionsEnAttente } from "../src/server/banque/questions";
import { facturesProposees, proposerPourLeVirement, type AcompteARapprocher } from "../src/lib/rapprochement-bancaire";
import { acomptesACocher, type MoyenPropose } from "../src/lib/acomptes-facture";
import { jourEtMois, jourIso } from "../src/lib/jour";
import type { Ctx } from "../src/server/repositories/context";

/**
 * L'ACOMPTE APPORTÉ PAR LA BANQUE — sa demande du 17 décembre 2026 :
 *
 *   « si un virement a été reçu que l'appli capte que c'est sur ce devis, une
 *   fois que l'utilisateur l'a accepté il se remet automatiquement »
 *
 * Et sa planche du 19 décembre 2026 (`appli/soignee/acomptes-au-fil-du-chantier.html`) :
 *
 *   « il faut qu'il soit noté en tant que chèque. Et comment on peut faire
 *   pour l'ajouter avant la facture ? »
 *
 * Par le dépôt, sous `atlas_app`, donc sous la RLS. Le virement d'un acompte
 * devient la question de sa planche ; le « oui » avant la facture le NOTE sur
 * son chantier, comme « Noter un acompte » (un seul chemin avant la facture),
 * au moyen que la banque écrit, et la facture le coche en naissant ; avec la
 * facture déjà là, il s'y coche tout de suite ; « Annuler » et le rond
 * décoché le rendent à la question ; noté ou coché à la main, la ligne s'y
 * relie sans en noter un second, et la question le nomme ; le deuxième
 * acompte se reconnaît à son montant, avant la facture comme après ; la
 * facture née pendant le « oui » le reçoit ; un acompte ne se reçoit qu'une
 * fois ; une autre entreprise ne peut rien ; les données de son client
 * effacées, l'acompte reçu reste, et son virement avec.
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

const AUJOURDHUI = jourIso(new Date());

/** Un devis de 1 200 € TTC parti, 30 % à la signature (360 €), 50 % cumulés à mi-parcours (240 €). */
async function devisParti(ctx: Ctx, qui: { nom: string; civilite: "mme" | "mr" | "entreprise"; adresse?: string; siret?: string }) {
  const { siret, ...fiche } = qui;
  const client = await clientsRepo.creerClient(ctx, { ...fiche, telephone: "0698765432" });
  // Une entreprise établie en France a son SIRET : sans lui, sa facture
  // s'arrête au 1er septembre 2027 (`siretDuClientManque`), et la suite
  // rougirait ce jour-là (trouvaille 3 de la quatrième revue).
  if (siret) await clientsRepo.mettreAJourClient(ctx, client.id, { siret });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Haie", adresseChantier: "8 rue des Lilas, 84000 Avignon", clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "1000.00", { quantite: "1", prixUnitaire: "1000.00", unite: "forfait", tauxTva: "20.00" });
  const d = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.poserAcompteSuivant(ctx, d.id);
  await devisRepo.envoyerDevis(ctx, d.id);
  const foi = await devisRepo.devisQuiFaitFoi(ctx, chantier.id);
  assert.ok(foi, "le devis n'est pas parti : le montage ne mesure rien");
  assert.equal((await devisRepo.getAcomptesDevis(ctx, foi.id)).length, 2, "le devis n'a pas ses deux acomptes");
  return { clientId: client.id, chantierId: chantier.id, devis: foi };
}

let cle = 0;
async function virement(ctx: Ctx, montant: string, libelle: string) {
  const c = `essai:${++cle}`;
  assert.equal(await ajouterVirements(ctx, [{ cle: c, date: AUJOURDHUI, montant, payeur: null, libelle }]), 1);
  const v = (await virementsDepuis(ctx, AUJOURDHUI)).find((x) => x.libelle === libelle && x.montant === montant && x.etat === "nouveau");
  assert.ok(v, "le virement n'a pas été rangé");
  return { ...v, cle: c };
}

/**
 * Le « oui » tel que l'action le joue (`confirmerVirementAction`) : la
 * proposition recalculée contre les cibles du moment, puis l'acompte choisi.
 * L'action elle-même lit la session : le parcours au navigateur la traverse
 * (`test-acompte-coche-e2e.ts`).
 */
async function oui(ctx: Ctx, virementId: string, touche: MoyenPropose | null = null) {
  const v = (await virementsDepuis(ctx, AUJOURDHUI)).find((x) => x.id === virementId);
  assert.ok(v);
  const p = proposerPourLeVirement(v, await ciblesARapprocher(ctx));
  assert.equal(p.cible, "acompte", "le virement n'est pas reconnu comme un acompte");
  const [acompte] = facturesProposees(p.proposition) as AcompteARapprocher[];
  assert.ok(acompte, "aucun acompte proposé");
  return { acompte, r: await confirmerAcompte(ctx, virementId, acompte, touche) };
}

/** Ce que le « oui » rend quand il note : sur le chantier ou la facture, au moyen dit. */
const note = (sur: "chantier" | "facture", moyen: MoyenPropose | null) => ({ ok: true, sur, rattache: false, moyen });

/**
 * Une lecture nue, dans le contexte de l'entreprise : sous FORCE RLS, sans
 * lui, elle verrait zéro ligne et le contrôle conclurait sur rien (`CLAUDE.md` §5).
 */
async function lire<T extends Record<string, unknown>>(ctx: Ctx, requete: string, valeurs: unknown[]): Promise<T[]> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
    const { rows } = await c.query<T>(requete, valeurs);
    await c.query("COMMIT");
    return rows;
  } finally {
    c.release();
  }
}

/** `paiement_id` ne sort pas du dépôt : lu en base. */
async function liensDuVirement(ctx: Ctx, id: string) {
  const [l] = await lire<{ etat: string; facture_id: string | null; paiement_id: string | null }>(
    ctx,
    "SELECT etat, facture_id, paiement_id FROM virements_recus WHERE id = $1",
    [id]
  );
  assert.ok(l, "le virement est invisible : la lecture ne mesure rien");
  return l;
}

async function main() {
  await nettoyerBase();
  const nouvelle = async (nom: string) => {
    const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
      { nom },
      { email: `banque-acompte-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
    );
    const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };
    await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
    // Une facture d'acompte est une facture : Mon entreprise en règle, ce qu'il
    // facture compris (migration 0262), sans quoi elle se refuse.
    await mettreEnRegle(ctx);
    return ctx;
  };

  console.log("\n=== Avant la facture ===\n");
  const ctx = await nouvelle("Eden Nature");
  const autre = await nouvelle("Atelier voisin");
  const g = await devisParti(ctx, { nom: "Grospiron", civilite: "mme" });

  const v1 = await virement(ctx, "360.00", "VIR SEPA MME GROSPIRON");

  await essai("le virement de l'acompte devient la question de sa planche", async () => {
    const qs = await questionsEnAttente(ctx, new Date());
    const q = qs.find((x) => x.virementId === v1.id);
    assert.ok(q, `aucune question : ${JSON.stringify(qs)}`);
    assert.equal(q.cible, "acompte");
    // Sa planche : le client nommé, plutôt qu'un numéro de devis à déchiffrer.
    assert.equal(q.question, "C'est l'acompte 30 % du devis de Mme Grospiron ?");
    assert.equal(q.raison, "Pas de numéro sur le virement, mais le montant et le nom correspondent.");
    // « VIR » : la banque dit le moyen, le « oui » ne le demande pas.
    assert.deepEqual([q.titre, q.moyenLu], ["Virement reçu", "virement"]);
    const attendus = (await acomptesAttendus(ctx)).filter((a) => a.devisId === g.devis.id);
    assert.deepEqual(
      attendus.map((a) => [a.rang, a.reste, a.dejaNote]),
      [
        [1, "360.00", null],
        [2, "240.00", null],
      ]
    );
    assert.deepEqual(q.choix.map((c) => [c.id, c.relie]), [[attendus[0].id, false]]);
  });

  await essai("une autre entreprise ne peut pas répondre à ce virement", async () => {
    const [attendu] = await acomptesAttendus(ctx);
    const r = await confirmerAcompte(autre, v1.id, attendu);
    assert.equal(r.ok, false, "une autre entreprise a reçu l'acompte");
    assert.equal((await liensDuVirement(ctx, v1.id)).etat, "nouveau");
  });

  let premierAcompte = "";
  await essai("« Oui » avant la facture : l'acompte est noté sur son chantier, la question part, le suivant est attendu", async () => {
    const { acompte, r } = await oui(ctx, v1.id);
    premierAcompte = acompte.id;
    assert.deepEqual(r, note("chantier", "virement"));
    // Un seul chemin avant la facture : la liste du planning le montre, comme un acompte noté à la main.
    const [n] = (await acomptesDuChantier(ctx, g.chantierId)).notes;
    assert.deepEqual([n?.date, n?.montant, n?.moyen], [AUJOURDHUI, "360.00", "virement"]);
    const liens = await liensDuVirement(ctx, v1.id);
    assert.deepEqual([liens.etat, liens.facture_id, liens.paiement_id], ["confirme", null, n?.id]);
    const [p] = await lire<{ origine: string; acompte_rang: number | null }>(ctx, "SELECT origine, acompte_rang FROM paiements_facture WHERE id = $1", [n?.id]);
    assert.deepEqual([p?.origine, p?.acompte_rang], ["banque", 1]);
    assert.equal((await questionsEnAttente(ctx, new Date())).filter((q) => q.virementId === v1.id).length, 0);
    const suivants = await acomptesAttendus(ctx);
    assert.deepEqual(suivants.map((a) => [a.rang, a.reste]), [[2, "240.00"]]);
  });

  await essai("un second virement ne reçoit pas le même acompte", async () => {
    const v = await virement(ctx, "360.00", "VIR SEPA MME GROSPIRON ENCORE");
    const r = await confirmerAcompte(ctx, v.id, { id: premierAcompte, rang: 1, dejaNote: null });
    assert.deepEqual(r, { ok: false, raison: "Cet acompte est déjà reçu." });
    assert.equal((await liensDuVirement(ctx, v.id)).etat, "nouveau");
    assert.equal((await acomptesDuChantier(ctx, g.chantierId)).notes.length, 1, "un second acompte a été noté");
  });

  console.log("\n=== La facture naît ===\n");

  let factureId = "";
  await essai("la facture naît avec l'acompte coché, au montant reçu, par virement, venu de la banque", async () => {
    await terminerChantier(ctx, g.chantierId);
    const nee = await getFacturePourChantier(ctx, g.chantierId);
    assert.ok(nee);
    factureId = nee.facture.id;
    const r = await reglementsRecus(ctx, factureId);
    assert.deepEqual(r.map((x) => [x.acompteRang, x.montant, x.moyen, x.date]), [[1, "360.00", "virement", AUJOURDHUI]]);
    const liens = await liensDuVirement(ctx, v1.id);
    assert.deepEqual([liens.etat, liens.facture_id, liens.paiement_id], ["confirme", factureId, r[0].id]);
    const [p] = await lire<{ origine: string }>(ctx, "SELECT origine FROM paiements_facture WHERE id = $1", [r[0].id]);
    assert.equal(p?.origine, "banque");
    const promesse = await devisRepo.getPromesseDuDevis(ctx, g.devis.id);
    assert.deepEqual(acomptesACocher(promesse, nee.facture.totalTtc, r).map((a) => a.rang), [2], "le rond du premier est resté décoché");
  });

  await essai("« Annuler » : l'acompte se décoche sans laisser de trace, la question revient", async () => {
    assert.deepEqual(await defaireReponse(ctx, v1.id), { ok: true });
    assert.deepEqual(await reglementsRecus(ctx, factureId), []);
    const [trace] = await lire<{ n: number }>(ctx, "SELECT count(*)::int AS n FROM reglements_retires WHERE facture_id = $1", [factureId]);
    assert.equal(trace?.n, 0, "un règlement d'un brouillon a laissé une ligne barrée");
    const liens = await liensDuVirement(ctx, v1.id);
    assert.deepEqual([liens.etat, liens.facture_id, liens.paiement_id], ["nouveau", null, null]);
    const q = (await questionsEnAttente(ctx, new Date())).find((x) => x.virementId === v1.id);
    assert.equal(q?.cible, "acompte", "la question n'est pas revenue");
  });

  await essai("« Oui » avec la facture déjà là : l'acompte s'y coche tout de suite", async () => {
    const { r } = await oui(ctx, v1.id);
    assert.deepEqual(r, note("facture", "virement"));
    const [g1] = await reglementsRecus(ctx, factureId);
    assert.deepEqual([g1?.acompteRang, g1?.montant, g1?.moyen], [1, "360.00", "virement"]);
    assert.equal((await liensDuVirement(ctx, v1.id)).paiement_id, g1?.id);
  });

  await essai("le rond décoché rend le virement à sa question", async () => {
    const [g1] = await reglementsRecus(ctx, factureId);
    const r = await retirerReglementRecu(ctx, g1.id);
    assert.ok(r.ok, JSON.stringify(r));
    const liens = await liensDuVirement(ctx, v1.id);
    assert.deepEqual([liens.etat, liens.facture_id, liens.paiement_id], ["nouveau", null, null]);
    assert.ok((await questionsEnAttente(ctx, new Date())).some((q) => q.virementId === v1.id), "la question n'est pas revenue");
  });

  await essai("coché à la main, puis vu par la banque : la ligne s'y relie, rien n'est reçu deux fois", async () => {
    const coche = await cocherAcompte(ctx, factureId, 1, "virement", AUJOURDHUI);
    assert.ok(coche.ok, JSON.stringify(coche));
    const { acompte, r } = await oui(ctx, v1.id);
    assert.equal(acompte.dejaNote?.id, coche.reglements[0].id);
    assert.deepEqual(r, { ok: true, sur: "facture", rattache: true, moyen: "virement" });
    assert.equal((await reglementsRecus(ctx, factureId)).length, 1, "un second règlement a été noté");
    assert.deepEqual(await defaireReponse(ctx, v1.id), { ok: true });
    assert.equal((await reglementsRecus(ctx, factureId)).length, 1, "« Annuler » a retiré ce qu'il avait coché de sa main");
    assert.equal((await liensDuVirement(ctx, v1.id)).etat, "nouveau");
  });

  await essai("coché à la main pour un autre montant : la ligne ne s'y relie pas, et le dit", async () => {
    // Coché à 360 €, la ligne en apporte 350 : relier ferait justifier une
    // somme par une autre au relevé du comptable.
    const v = await virement(ctx, "350.00", "VIR SEPA MME GROSPIRON MOINS");
    const attendu = (await acomptesAttendus(ctx)).find((a) => a.devisId === g.devis.id && a.rang === 1);
    assert.ok(attendu?.dejaNote, "l'acompte coché à la main n'attend plus sa ligne");
    const r = await confirmerAcompte(ctx, v.id, attendu);
    assert.deepEqual(r, { ok: false, raison: "Cet acompte est coché pour un autre montant. Corrigez-le sur la facture." });
    assert.equal((await liensDuVirement(ctx, v.id)).etat, "nouveau");
  });

  await essai("le premier coché à la main, le deuxième arrive par la banque : il se coche, au sien", async () => {
    // Le premier attend encore sa ligne (coché à 360 €) : avant, la banque ne
    // regardait que lui, et refusait le virement du deuxième.
    const v = await virement(ctx, "240.00", "VIR SEPA MME GROSPIRON DEUXIEME");
    const { acompte, r } = await oui(ctx, v.id);
    assert.equal(acompte.rang, 2);
    assert.deepEqual(r, note("facture", "virement"));
    assert.deepEqual(
      (await reglementsRecus(ctx, factureId)).map((x) => [x.acompteRang, x.montant, x.moyen]),
      [
        [1, "360.00", "virement"],
        [2, "240.00", "virement"],
      ]
    );
  });

  console.log("\n=== Avant la facture : le deuxième, et la facture qui naît pendant le « oui » ===\n");

  const m = await devisParti(ctx, { nom: "Martin", civilite: "mr" });

  await essai("avant la facture, le virement du deuxième acompte reçoit le deuxième ; le premier reste attendu", async () => {
    const v = await virement(ctx, "240.00", "VIR M MARTIN");
    const { acompte, r } = await oui(ctx, v.id);
    assert.deepEqual([acompte.devisId, acompte.rang], [m.devis.id, 2]);
    assert.deepEqual(r, note("chantier", "virement"));
    assert.deepEqual(
      (await acomptesAttendus(ctx)).filter((a) => a.devisId === m.devis.id).map((a) => [a.rang, a.reste]),
      [[1, "360.00"]]
    );
  });

  await essai("la facture née entre la carte et le « oui » : l'acompte s'y coche quand même", async () => {
    // Ce que l'écran a calculé avant que la facture existe : le « oui » lit sa
    // facture lui-même, et ne laisse pas un virement confirmé sur rien.
    const [vuAvant] = (await acomptesAttendus(ctx)).filter((a) => a.devisId === m.devis.id);
    const v = await virement(ctx, "360.00", "VIR M MARTIN PREMIER");
    await terminerChantier(ctx, m.chantierId);
    const nee = await getFacturePourChantier(ctx, m.chantierId);
    assert.ok(nee);
    assert.deepEqual(await confirmerAcompte(ctx, v.id, vuAvant), note("facture", "virement"));
    // Dans l'ordre où ils sont arrivés : le deuxième, porté par la facture en naissant, puis le premier.
    assert.deepEqual(
      (await reglementsRecus(ctx, nee.facture.id)).map((x) => [x.acompteRang, x.montant]),
      [
        [2, "240.00"],
        [1, "360.00"],
      ]
    );
    assert.equal((await liensDuVirement(ctx, v.id)).facture_id, nee.facture.id);
  });

  await essai("« Facture acquittée » éteinte rend à sa question le virement qui apportait le solde", async () => {
    // Le même retrait que le rond décoché (`retirerPaiementDans`) : sur un
    // brouillon, un règlement qui part ne laisse aucun virement confirmé sur rien.
    const nee = await getFacturePourChantier(ctx, m.chantierId);
    assert.ok(nee);
    const allumee = await basculerAcquittee(ctx, nee.facture.id, true, AUJOURDHUI, "virement");
    assert.ok(allumee.ok, JSON.stringify(allumee));
    const solde = allumee.reglements.find((x) => x.solde);
    assert.equal(solde?.montant, "600.00", "le solde n'a pas été posé : le cas ne mesure rien");
    const v = await virement(ctx, "600.00", "VIR M MARTIN SOLDE");
    const relie = await confirmerVirement(ctx, v.id, nee.facture.id, "600.00");
    assert.deepEqual(relie, { ok: true, paiementId: solde.id, rattache: true });
    const eteinte = await basculerAcquittee(ctx, nee.facture.id, false, AUJOURDHUI);
    assert.ok(eteinte.ok, JSON.stringify(eteinte));
    const liens = await liensDuVirement(ctx, v.id);
    assert.deepEqual([liens.etat, liens.facture_id, liens.paiement_id], ["nouveau", null, null], "le virement est resté confirmé sur un solde effacé");
  });

  await essai("« Fin de chantier » et le « oui » se donnent rendez-vous sur le chantier verrouillé", async () => {
    const p = await devisParti(ctx, { nom: "Petit", civilite: "mr" });
    const v = await virement(ctx, "360.00", "VIR M PETIT");
    const [attendu] = (await acomptesAttendus(ctx)).filter((a) => a.devisId === p.devis.id);
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
      const { rowCount } = await c.query("SELECT id FROM chantiers WHERE id = $1 FOR UPDATE", [p.chantierId]);
      assert.equal(rowCount, 1, "le verrou n'a rien pris : le cas ne mesure rien");
      const reponse = confirmerAcompte(ctx, v.id, attendu);
      const attend = await Promise.race([reponse.then(() => false), new Promise<boolean>((fin) => setTimeout(() => fin(true), 800))]);
      await c.query("COMMIT");
      assert.ok(attend, "le « oui » est passé pendant que le chantier était verrouillé");
      assert.deepEqual(await reponse, note("chantier", "virement"));
    } finally {
      c.release();
    }
    // L'autre moitié du rendez-vous : « Fin de chantier » attend le même verrou.
    const c2 = await pool.connect();
    try {
      await c2.query("BEGIN");
      await c2.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
      await c2.query("SELECT id FROM chantiers WHERE id = $1 FOR UPDATE", [p.chantierId]);
      const fin = terminerChantier(ctx, p.chantierId);
      const attend = await Promise.race([fin.then(() => false), new Promise<boolean>((fini) => setTimeout(() => fini(true), 800))]);
      await c2.query("COMMIT");
      assert.ok(attend, "« Fin de chantier » est passée pendant que le chantier était verrouillé");
      const nee = await fin;
      assert.deepEqual((await reglementsRecus(ctx, nee.id)).map((x) => [x.acompteRang, x.montant]), [[1, "360.00"]]);
    } finally {
      c2.release();
    }
  });

  await essai("pour le comptable, la ligne de l'acompte reçu avant sa facture est justifiée par lui, et le reste", async () => {
    // Sa décision du 20 décembre 2026 (« son justificatif c'est l'acompte »,
    // migration 0255) : la ligne n'attend plus la facture. Elle se lit
    // « Acompte du devis n° … » avant la facture, brouillon née, et émise.
    const r = await devisParti(ctx, { nom: "Roux", civilite: "mr" });
    const v = await virement(ctx, "360.00", "VIR M ROUX");
    assert.deepEqual((await oui(ctx, v.id)).r, note("chantier", "virement"));
    assert.equal(
      await ajouterMouvements(ctx, [{ cle: v.cle, date: AUJOURDHUI, montant: "360.00", sens: "entree", contrepartie: null, libelle: "VIR M ROUX" }]),
      1
    );
    const ligne = (await mouvementsEntre(ctx, AUJOURDHUI, AUJOURDHUI)).find((x) => x.cle === v.cle);
    assert.ok(ligne, "la ligne du relevé n'est pas rangée : le cas ne mesure rien");
    const justifiee = "Ce virement est l'acompte d'un devis, qui le justifie.";
    assert.deepEqual(await poserMotif(ctx, ligne.id, "pret"), { ok: false, raison: justifiee });
    assert.equal((await ligneRecue(ctx, ligne.id))?.refus, justifiee);
    const relue = async () => {
      const l = (await lignesDuReleve(ctx, AUJOURDHUI, AUJOURDHUI)).find((x) => x.id === ligne.id);
      assert.ok(l, "la ligne du relevé n'est pas relue : le cas ne mesure rien");
      return l;
    };
    const avant = await relue();
    assert.equal(avant.acompteRecu?.devis, r.devis.numeroCommercial, "la ligne ne nomme pas le devis de son acompte");
    assert.equal(avant.factureEmise, null);
    assert.equal(ligneAJustifier(avant), false, "la ligne de l'acompte attend encore sa facture");
    const nee = await terminerChantier(ctx, r.chantierId);
    assert.equal((await ligneRecue(ctx, ligne.id))?.refus, justifiee, "la facture née change ce qui justifie la ligne");
    const brouillon = await relue();
    assert.equal(brouillon.factureEmise, null, "un brouillon passe pour une facture émise");
    assert.equal(ligneAJustifier(brouillon), false);
    await emettreFacture(ctx, nee.id, new Date());
    const emise = await relue();
    assert.equal(emise.acompteRecu?.devis, r.devis.numeroCommercial, "émise, la facture prend la place de l'acompte : un dossier arrêté relu changerait de pièce");
    assert.equal(emise.factureEmise, null);
  });

  await essai("sa facture d'acompte faite, la ligne la nomme et l'ouvre", async () => {
    // Sa réponse du 23 décembre 2026 : « Facture d'acompte F… » à la place du
    // devis, et la ligne ouvre son PDF, comme une ligne payée par une facture.
    // Un professionnel : la suite date d'avant sa « La A » du 28 décembre 2026,
    // qui fait aussi la pièce d'un particulier.
    await devisParti(ctx, { nom: "SARL Perrin", civilite: "entreprise", adresse: "3 rue du Port, 13002 Marseille", siret: "552 100 554 00025" });
    const v = await virement(ctx, "360.00", "VIR SARL PERRIN");
    assert.deepEqual((await oui(ctx, v.id)).r, note("chantier", "virement"));
    assert.equal(await ajouterMouvements(ctx, [{ cle: v.cle, date: AUJOURDHUI, montant: "360.00", sens: "entree", contrepartie: null, libelle: "VIR SARL PERRIN" }]), 1);
    const relue = async () => {
      const l = (await lignesDuReleve(ctx, AUJOURDHUI, AUJOURDHUI)).find((x) => x.libelle === "VIR SARL PERRIN");
      assert.ok(l, "la ligne du relevé n'est pas relue : le cas ne mesure rien");
      return l;
    };
    const avant = await relue();
    assert.ok(avant.acompteRecu, "la ligne n'est pas l'acompte : le cas ne mesure rien");
    assert.equal(motDeLaPiece(avant), `Acompte du devis n° ${avant.acompteRecu.devis}`);
    assert.equal(venteDeLaLigne(avant), null, "sans facture d'acompte, la ligne ouvre quelque chose");
    assert.equal(await pieceDuPatron(ctx, avant.id), null);
    const faite = await faireLaFactureDAcompte(ctx, avant.acompteRecu.paiementId);
    assert.ok(faite.ok, faite.ok ? "" : faite.raison);
    const numero = faite.factureDAcompte.numero;
    const apres = await relue();
    assert.equal(apres.acompteRecu?.facture, numero);
    assert.equal(motDeLaPiece(apres), `Facture d'acompte ${numero}`);
    assert.equal(venteDeLaLigne(apres), `acompte-${numero}`);
    const [cle] = await lire<{ cle: string }>(ctx, "SELECT pdf_storage_key AS cle FROM factures_d_acompte WHERE numero = $1", [numero]);
    assert.deepEqual(await pieceDuPatron(ctx, apres.id), { cle: cle!.cle, nature: "pdf" }, "le relevé du patron n'ouvre pas la facture d'acompte");
    assert.equal(ligneAJustifier(apres), false);
  });

  console.log("\n=== Sa planche du 19 décembre : la remise de chèque, et l'acompte noté avant la facture ===\n");

  const planche = await nouvelle("Planche du 19");
  const a = await devisParti(planche, { nom: "Aubert", civilite: "mr" });
  const notesDAubert = async () => (await acomptesDuChantier(planche, a.chantierId)).notes;
  const questionDe = async (virementId: string) => (await questionsEnAttente(planche, new Date())).find((x) => x.virementId === virementId);

  await essai("« REMISE CHEQUE » : la carte dit « Chèque déposé », et le « oui » le note en chèque sur son chantier", async () => {
    const v = await virement(planche, "360.00", "REMISE CHEQUE 7654321");
    const q = await questionDe(v.id);
    assert.ok(q, "la remise n'est pas questionnée");
    assert.deepEqual([q.titre, q.moyenLu, q.question], ["Chèque déposé", "cheque", "C'est l'acompte 30 % du devis de Mr. Aubert ?"]);
    assert.deepEqual((await oui(planche, v.id)).r, note("chantier", "cheque"));
    assert.deepEqual((await notesDAubert()).map((x) => [x.date, x.montant, x.moyen]), [[AUJOURDHUI, "360.00", "cheque"]]);
  });

  await essai("un chèque noté au planning, puis sa remise : la question le nomme, le « oui » s'y relie sans en noter un second", async () => {
    // 500 € : aucun acompte du devis ne fait ce montant. Noté quand même, il
    // attend sa remise comme les autres (`acomptesQueLaBanqueAttend`).
    const noteAMain = await noterAcompteDuChantier(planche, a.chantierId, { date: AUJOURDHUI, montant: "500.00", moyen: "cheque" });
    assert.ok(noteAMain.ok, JSON.stringify(noteAMain));
    const v = await virement(planche, "500.00", "REMISE CHQ 1234567");
    const q = await questionDe(v.id);
    assert.ok(q, "la remise du chèque noté n'est pas questionnée");
    assert.equal(q.question, `C'est le chèque noté le ${jourEtMois(AUJOURDHUI)} sur son chantier ?`);
    assert.deepEqual(q.choix.map((c) => c.relie), [true], "le « oui » demanderait un moyen pour un chèque déjà noté");
    const { acompte, r } = await oui(planche, v.id);
    assert.deepEqual(r, { ok: true, sur: "chantier", rattache: true, moyen: "cheque" });
    const notes = await notesDAubert();
    assert.equal(notes.length, 2, "un second acompte a été noté pour le même chèque");
    assert.equal((await liensDuVirement(planche, v.id)).paiement_id, acompte.dejaNote?.id);
    // « Annuler » détache la ligne ; le chèque qu'il a noté de sa main reste.
    assert.deepEqual(await defaireReponse(planche, v.id), { ok: true });
    assert.equal((await notesDAubert()).length, 2, "« Annuler » a retiré ce qu'il avait noté de sa main");
    assert.equal((await liensDuVirement(planche, v.id)).etat, "nouveau");
    assert.deepEqual((await oui(planche, v.id)).r, { ok: true, sur: "chantier", rattache: true, moyen: "cheque" });
  });

  await essai("apporté par la banque, un acompte garde le montant de sa ligne : au planning, puis sur la facture ; son jour et son moyen se corrigent", async () => {
    // Le « oui » refuse de relier une ligne à un règlement d'un autre montant ;
    // la correction d'après ne doit pas rouvrir ce qu'il refuse.
    const seule = await nouvelle("Montant relié");
    const b = await devisParti(seule, { nom: "Benoit", civilite: "mr" });
    const noteAMain = await noterAcompteDuChantier(seule, b.chantierId, { date: AUJOURDHUI, montant: "600.00", moyen: "cheque" });
    assert.ok(noteAMain.ok, JSON.stringify(noteAMain));
    const v = await virement(seule, "600.00", "REMISE CHQ 7777777");
    assert.deepEqual((await oui(seule, v.id)).r, { ok: true, sur: "chantier", rattache: true, moyen: "cheque" });
    const [n] = (await acomptesDuChantier(seule, b.chantierId)).notes;
    const refus = { ok: false, raison: "La banque a apporté cet acompte : son montant est celui de sa ligne." };
    assert.deepEqual(await corrigerAcompteDuChantier(seule, n.id, { montant: "650" }), refus);
    assert.equal((await corrigerAcompteDuChantier(seule, n.id, { montant: "600,00", moyen: "especes" })).ok, true, "le même montant, écrit autrement, est refusé");
    await terminerChantier(seule, b.chantierId);
    const [r] = await reglementsRecus(seule, (await getFacturePourChantier(seule, b.chantierId))!.facture.id);
    assert.equal(r.id, n.id, "la facture n'a pas pris l'acompte sur sa ligne");
    assert.deepEqual(await majReglementRecu(seule, r.id, { montant: "650" }), refus);
    assert.equal((await liensDuVirement(seule, v.id)).paiement_id, n.id);
  });

  await essai("une remise plus ancienne que le chèque noté n'est pas lui", async () => {
    const demain = jourIso(new Date(Date.now() + 24 * 3600 * 1000));
    // Sous le reste du devis (340 €) : au-delà, la note se refuse (20 décembre 2026).
    const noteDemain = await noterAcompteDuChantier(planche, a.chantierId, { date: demain, montant: "300.00", moyen: "cheque" });
    assert.ok(noteDemain.ok, JSON.stringify(noteDemain));
    const v = await virement(planche, "300.00", "REMISE CHEQUE 1111111");
    assert.equal(await questionDe(v.id), undefined, "une remise d'aujourd'hui a été proposée pour un chèque noté demain");
    const retire = noteDemain.acomptes.notes.find((x) => x.date === demain);
    assert.ok(retire);
    assert.ok((await retirerAcompteDuChantier(planche, retire.id)).ok);
  });

  await essai("« Annuler » un « oui » avant la facture retire l'acompte que la banque avait noté", async () => {
    const avant = (await notesDAubert()).length;
    const v = await virement(planche, "240.00", "VIR M AUBERT");
    assert.deepEqual((await oui(planche, v.id)).r, note("chantier", "virement"));
    const ajoute = (await notesDAubert()).find((x) => x.montant === "240.00");
    assert.ok(ajoute, "le deuxième acompte n'a pas été noté : le cas ne mesure rien");
    assert.deepEqual(await defaireReponse(planche, v.id), { ok: true });
    assert.equal((await notesDAubert()).length, avant, "l'acompte noté par la banque est resté après « Annuler »");
    const gestes = await lire<{ geste: string }>(planche, "SELECT geste FROM journal_des_paiements WHERE paiement_id = $1 ORDER BY rang", [ajoute.id]);
    assert.deepEqual(gestes.map((x) => x.geste), ["ajoute", "retire"], "le journal n'a pas gardé le retrait");
    assert.equal((await liensDuVirement(planche, v.id)).etat, "nouveau");
  });

  await essai("le libellé ne dit pas le moyen : le « oui » note celui qu'il a touché", async () => {
    const v = await virement(planche, "240.00", "AUBERT ACOMPTE TOITURE");
    const q = await questionDe(v.id);
    assert.ok(q, "le virement n'est pas questionné");
    assert.deepEqual([q.titre, q.moyenLu, q.choix.map((c) => c.relie)], ["Virement reçu", null, [false]]);
    assert.deepEqual((await oui(planche, v.id, "cheque")).r, note("chantier", "cheque"));
  });

  await essai("la facture naît : chaque acompte noté y est, à son jour et son moyen, et chaque ligne de la banque la suit", async () => {
    await terminerChantier(planche, a.chantierId);
    const nee = await getFacturePourChantier(planche, a.chantierId);
    assert.ok(nee);
    const r = await reglementsRecus(planche, nee.facture.id);
    assert.deepEqual(
      r.map((x) => [x.acompteRang, x.montant, x.moyen]),
      [
        [1, "360.00", "cheque"],
        [null, "500.00", "cheque"],
        [2, "240.00", "cheque"],
      ]
    );
    const [{ n }] = await lire<{ n: number }>(
      planche,
      "SELECT count(*)::int AS n FROM virements_recus WHERE etat = 'confirme' AND facture_id = $1",
      [nee.facture.id]
    );
    assert.equal(n, 3, "une ligne de la banque n'a pas suivi son acompte sur la facture");
  });

  console.log("\n=== Un devis repris, des données effacées ===\n");

  await essai("les données de son client effacées, l'acompte reçu par la banque reste, et son virement avec", async () => {
    // Un acompte reçu se conserve (`cequiDoitRester`) : effacé, il emporterait
    // la preuve d'un argent entré, et le virement redeviendrait une question
    // à laquelle un second « oui » répondrait par un second acompte.
    const b = await devisParti(ctx, { nom: "Bernard", civilite: "mr" });
    const v = await virement(ctx, "360.00", "VIR M BERNARD");
    const p = proposerPourLeVirement(v, await ciblesARapprocher(ctx));
    const acompte = (facturesProposees(p.proposition) as AcompteARapprocher[]).find((a) => a.numero === b.devis.numeroCommercial);
    assert.ok(acompte, `l'acompte de Bernard n'est pas proposé : ${JSON.stringify(p)}`);
    assert.deepEqual(await confirmerAcompte(ctx, v.id, acompte), note("chantier", "virement"));
    const [n] = (await acomptesDuChantier(ctx, b.chantierId)).notes;
    assert.ok(n, "l'acompte n'a pas été noté : le cas ne mesure rien");
    // L'aperçu dit, avant, ce qui restera : le devis, et pourquoi.
    const apercu = await apercuSuppressionClient(ctx, b.clientId);
    assert.deepEqual(
      apercu?.pieces.filter((p) => p.quoi === "devis-d-un-acompte").map((p) => p.designation),
      [`n° ${b.devis.numeroCommercial}`],
      "l'aperçu de l'effacement ne dit pas que le devis de l'acompte reste"
    );
    const rapport = await effacerClient(ctx, b.clientId);
    assert.ok(rapport, "l'effacement du client a été refusé");
    assert.deepEqual((await acomptesDuChantier(ctx, b.chantierId)).notes.map((x) => x.id), [n.id], "l'acompte reçu est parti avec le client");
    const liens = await liensDuVirement(ctx, v.id);
    assert.deepEqual([liens.etat, liens.paiement_id], ["confirme", n.id], "le virement a quitté l'acompte qu'il a apporté");
    // Son devis, jamais accepté, le justifie (« Acompte du devis n° … »,
    // migration 0255) : il reste avec lui.
    const garde = await lire<{ id: string }>(ctx, "SELECT id FROM devis WHERE numero_commercial = $1", [b.devis.numeroCommercial]);
    assert.deepEqual(garde.map((d) => d.id), [b.devis.id], "le devis qui justifie l'acompte est parti avec le client");
  });

  // En dernier : l'arrêt fige les lignes du jour, que les cas d'avant écrivent encore.
  await essai("arrêté, le lien de sa comptable ouvre la facture d'acompte que la ligne paie, et aucune autre", async () => {
    const ligne = (await lignesDuReleve(ctx, AUJOURDHUI, AUJOURDHUI)).find((x) => x.libelle === "VIR SARL PERRIN");
    const numero = ligne?.acompteRecu?.facture;
    assert.ok(numero, "la ligne de Perrin n'a pas sa facture d'acompte : le cas ne mesure rien");
    const [cle] = await lire<{ cle: string }>(ctx, "SELECT pdf_storage_key AS cle FROM factures_d_acompte WHERE numero = $1", [numero]);
    // Un second acompte du même jour, sans sa facture d'acompte à l'arrêt.
    await devisParti(ctx, { nom: "SARL Martel", civilite: "entreprise", adresse: "5 quai du Port, 13002 Marseille", siret: "552 100 554 00025" });
    const vm = await virement(ctx, "360.00", "VIR SARL MARTEL");
    assert.deepEqual((await oui(ctx, vm.id)).r, note("chantier", "virement"));
    assert.equal(await ajouterMouvements(ctx, [{ cle: vm.cle, date: AUJOURDHUI, montant: "360.00", sens: "entree", contrepartie: null, libelle: "VIR SARL MARTEL" }]), 1);
    const lien = await creerLienComptable(ctx, await arreter(ctx, AUJOURDHUI, AUJOURDHUI), new Date());
    assert.ok(lien.ok, lien.ok ? "" : lien.raison);

    // Faite après l'arrêt, sa facture d'acompte ne renomme pas la ligne rangée :
    // le dossier se relit comme il a été rangé (§761).
    const martel = async () => (await lignesDuReleve(ctx, AUJOURDHUI, AUJOURDHUI)).find((x) => x.libelle === "VIR SARL MARTEL");
    const avantArret = await martel();
    assert.ok(avantArret?.acompteRecu, "la ligne de Martel n'est pas son acompte : le cas ne mesure rien");
    const tard = await faireLaFactureDAcompte(ctx, avantArret.acompteRecu.paiementId);
    assert.ok(tard.ok, tard.ok ? "" : tard.raison);
    const relueApres = await martel();
    assert.equal(relueApres?.acompteRecu?.facture, null, "une facture d'acompte faite après l'arrêt renomme la ligne rangée");
    assert.equal(motDeLaPiece(relueApres!), `Acompte du devis n° ${avantArret.acompteRecu.devis}`);
    assert.equal(await venteParJeton(lien.jeton, `acompte-${tard.factureDAcompte.numero}`), null, "le lien ouvre une facture d'acompte faite après son arrêt");
    assert.deepEqual(await venteParJeton(lien.jeton, `acompte-${numero}`), { cle: cle!.cle });
    assert.equal(await venteParJeton(lien.jeton, "acompte-F2099-999999"), null, "le lien ouvre une facture d'acompte que le dossier ne nomme pas");
    assert.equal(await venteParJeton(lien.jeton, `avoir-${numero}`), null);
    assert.equal(await venteParJeton("x".repeat(43), `acompte-${numero}`), null);
  });

  await pool.end();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} L'acompte apporté par la banque, en base — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
