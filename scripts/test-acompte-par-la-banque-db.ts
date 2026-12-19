import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { terminerChantier, getFacturePourChantier } from "../src/server/repositories/factures";
import { basculerAcquittee, cocherAcompte, reglementsRecus, retirerReglementRecu } from "../src/server/repositories/paiements-facture";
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
import { ligneRecue, poserMotif } from "../src/server/repositories/pour-mon-comptable";
import { effacerClient } from "../src/server/repositories/donnees-client";
import { ciblesARapprocher, questionsEnAttente } from "../src/server/banque/questions";
import { facturesProposees, proposerPourLeVirement, type AcompteARapprocher } from "../src/lib/rapprochement-bancaire";
import { acomptesACocher } from "../src/lib/acomptes-facture";
import { jourIso } from "../src/lib/jour";
import type { Ctx } from "../src/server/repositories/context";

/**
 * L'ACOMPTE APPORTÉ PAR LA BANQUE — sa demande du 17 décembre 2026 :
 *
 *   « si un virement a été reçu que l'appli capte que c'est sur ce devis, une
 *   fois que l'utilisateur l'a accepté il se remet automatiquement »
 *
 * Par le dépôt, sous `atlas_app`, donc sous la RLS. Le virement d'un acompte
 * devient la question de sa planche ; le « oui » le reçoit avant la facture,
 * et la facture le coche en naissant ; avec la facture déjà là, il s'y coche
 * tout de suite ; « Annuler » et le rond décoché le rendent à la question ;
 * coché à la main, la ligne s'y relie sans en noter un second ; le deuxième
 * acompte se reconnaît à son montant, avant la facture comme après ; la
 * facture née pendant le « oui » le reçoit ; un acompte ne se reçoit qu'une
 * fois ; une autre entreprise ne peut rien ; l'acompte effacé avec les
 * données de son client rend son virement à la question.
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
async function devisParti(ctx: Ctx, qui: { nom: string; civilite: "mme" | "mr" }) {
  const client = await clientsRepo.creerClient(ctx, { nom: qui.nom, civilite: qui.civilite, telephone: "0698765432" });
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
async function oui(ctx: Ctx, virementId: string) {
  const v = (await virementsDepuis(ctx, AUJOURDHUI)).find((x) => x.id === virementId);
  assert.ok(v);
  const p = proposerPourLeVirement(v, await ciblesARapprocher(ctx));
  assert.equal(p.cible, "acompte", "le virement n'est pas reconnu comme un acompte");
  const [acompte] = facturesProposees(p.proposition) as AcompteARapprocher[];
  assert.ok(acompte, "aucun acompte proposé");
  return { acompte, r: await confirmerAcompte(ctx, virementId, acompte) };
}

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

/** `acompte_devis_id` et `paiement_id` ne sortent pas du dépôt : lus en base. */
async function liensDuVirement(ctx: Ctx, id: string) {
  const [l] = await lire<{ etat: string; facture_id: string | null; paiement_id: string | null; acompte_devis_id: string | null }>(
    ctx,
    "SELECT etat, facture_id, paiement_id, acompte_devis_id FROM virements_recus WHERE id = $1",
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
    assert.equal(q.question, `C'est l'acompte 30 % du devis n° ${g.devis.numeroCommercial} ?`);
    assert.equal(q.raison, "Pas de numéro sur le virement, mais le montant et le nom correspondent.");
    const attendus = (await acomptesAttendus(ctx)).filter((a) => a.devisId === g.devis.id);
    assert.deepEqual(
      attendus.map((a) => [a.rang, a.reste, a.dejaNote]),
      [
        [1, "360.00", null],
        [2, "240.00", null],
      ]
    );
    assert.deepEqual(q.choix.map((c) => c.id), [attendus[0].id]);
  });

  await essai("une autre entreprise ne peut pas répondre à ce virement", async () => {
    const [attendu] = await acomptesAttendus(ctx);
    const r = await confirmerAcompte(autre, v1.id, attendu);
    assert.equal(r.ok, false, "une autre entreprise a reçu l'acompte");
    assert.equal((await liensDuVirement(ctx, v1.id)).etat, "nouveau");
  });

  let premierAcompte = "";
  await essai("« Oui » avant la facture : l'acompte est reçu, la question part, le suivant est attendu", async () => {
    const { acompte, r } = await oui(ctx, v1.id);
    premierAcompte = acompte.id;
    assert.deepEqual(r, { ok: true, coche: false, rattache: false });
    const liens = await liensDuVirement(ctx, v1.id);
    assert.deepEqual([liens.etat, liens.facture_id, liens.paiement_id, liens.acompte_devis_id], ["confirme", null, null, acompte.id]);
    assert.equal((await questionsEnAttente(ctx, new Date())).filter((q) => q.virementId === v1.id).length, 0);
    const suivants = await acomptesAttendus(ctx);
    assert.deepEqual(suivants.map((a) => [a.rang, a.reste]), [[2, "240.00"]]);
  });

  await essai("un second virement ne reçoit pas le même acompte", async () => {
    const v = await virement(ctx, "360.00", "VIR SEPA MME GROSPIRON ENCORE");
    const r = await confirmerAcompte(ctx, v.id, { id: premierAcompte, rang: 1, dejaNote: null });
    assert.deepEqual(r, { ok: false, raison: "Cet acompte est déjà reçu par un autre virement." });
    assert.equal((await liensDuVirement(ctx, v.id)).etat, "nouveau");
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
    assert.deepEqual([liens.etat, liens.facture_id, liens.paiement_id, liens.acompte_devis_id], ["nouveau", null, null, null]);
    const q = (await questionsEnAttente(ctx, new Date())).find((x) => x.virementId === v1.id);
    assert.equal(q?.cible, "acompte", "la question n'est pas revenue");
  });

  await essai("« Oui » avec la facture déjà là : l'acompte s'y coche tout de suite", async () => {
    const { r } = await oui(ctx, v1.id);
    assert.deepEqual(r, { ok: true, coche: true, rattache: false });
    const [g1] = await reglementsRecus(ctx, factureId);
    assert.deepEqual([g1?.acompteRang, g1?.montant, g1?.moyen], [1, "360.00", "virement"]);
    assert.equal((await liensDuVirement(ctx, v1.id)).paiement_id, g1?.id);
  });

  await essai("le rond décoché rend le virement à sa question", async () => {
    const [g1] = await reglementsRecus(ctx, factureId);
    const r = await retirerReglementRecu(ctx, g1.id);
    assert.ok(r.ok, JSON.stringify(r));
    const liens = await liensDuVirement(ctx, v1.id);
    assert.deepEqual([liens.etat, liens.facture_id, liens.paiement_id, liens.acompte_devis_id], ["nouveau", null, null, null]);
    assert.ok((await questionsEnAttente(ctx, new Date())).some((q) => q.virementId === v1.id), "la question n'est pas revenue");
  });

  await essai("coché à la main, puis vu par la banque : la ligne s'y relie, rien n'est reçu deux fois", async () => {
    const coche = await cocherAcompte(ctx, factureId, 1, "virement", AUJOURDHUI);
    assert.ok(coche.ok, JSON.stringify(coche));
    const { acompte, r } = await oui(ctx, v1.id);
    assert.equal(acompte.dejaNote, coche.reglements[0].id);
    assert.deepEqual(r, { ok: true, coche: true, rattache: true });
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
    assert.deepEqual(r, { ok: true, coche: true, rattache: false });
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
    assert.deepEqual(r, { ok: true, coche: false, rattache: false });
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
    assert.deepEqual(await confirmerAcompte(ctx, v.id, vuAvant), { ok: true, coche: true, rattache: false });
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
    const allumee = await basculerAcquittee(ctx, nee.facture.id, true, AUJOURDHUI);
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
      assert.deepEqual(await reponse, { ok: true, coche: false, rattache: false });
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

  await essai("pour le comptable, la ligne de l'acompte reçu avant sa facture dit qu'elle l'attend", async () => {
    // À justifier, c'est vrai : la pièce est la facture qui viendra. Mais
    // aucun geste ne doit répondre « paie déjà une facture » : il n'y en a pas.
    const r = await devisParti(ctx, { nom: "Roux", civilite: "mr" });
    const v = await virement(ctx, "360.00", "VIR M ROUX");
    assert.deepEqual((await oui(ctx, v.id)).r, { ok: true, coche: false, rattache: false });
    assert.equal(
      await ajouterMouvements(ctx, [{ cle: v.cle, date: AUJOURDHUI, montant: "360.00", sens: "entree", contrepartie: null, libelle: "VIR M ROUX" }]),
      1
    );
    const ligne = (await mouvementsEntre(ctx, AUJOURDHUI, AUJOURDHUI)).find((x) => x.cle === v.cle);
    assert.ok(ligne, "la ligne du relevé n'est pas rangée : le cas ne mesure rien");
    const attend = "Ce virement est l'acompte d'un devis : sa facture le justifiera.";
    assert.deepEqual(await poserMotif(ctx, ligne.id, "pret"), { ok: false, raison: attend });
    assert.equal((await ligneRecue(ctx, ligne.id))?.refus, attend);
    await terminerChantier(ctx, r.chantierId);
    assert.equal((await ligneRecue(ctx, ligne.id))?.refus, "Ce virement paie déjà une facture de Cause.", "la facture née ne justifie pas la ligne");
  });

  console.log("\n=== Un devis repris, des données effacées ===\n");

  await essai("l'acompte effacé avec les données de son client rend son virement à la question", async () => {
    const b = await devisParti(ctx, { nom: "Bernard", civilite: "mr" });
    const v = await virement(ctx, "360.00", "VIR M BERNARD");
    const p = proposerPourLeVirement(v, await ciblesARapprocher(ctx));
    const acompte = (facturesProposees(p.proposition) as AcompteARapprocher[]).find((a) => a.numero === b.devis.numeroCommercial);
    assert.ok(acompte, `l'acompte de Bernard n'est pas proposé : ${JSON.stringify(p)}`);
    assert.deepEqual(await confirmerAcompte(ctx, v.id, acompte), { ok: true, coche: false, rattache: false });
    const rapport = await effacerClient(ctx, b.clientId);
    assert.ok(rapport, "l'effacement du client a été refusé");
    const liens = await liensDuVirement(ctx, v.id);
    assert.deepEqual([liens.etat, liens.acompte_devis_id], ["nouveau", null], "le virement est resté confirmé sur un acompte effacé");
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
