import assert from "node:assert/strict";
import { refusDuReglementRecu, type MoyenDePaiement } from "../src/lib/acomptes-facture";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { creerFactureSansDevis, terminerChantier } from "../src/server/repositories/factures";
import {
  acomptesDuChantier,
  corrigerAcompteDuChantier,
  majReglementRecu,
  noterAcompteDuChantier,
  reglementsRecus,
  retirerAcompteDuChantier,
  retirerReglementRecu,
} from "../src/server/repositories/paiements-facture";
import { apercuSuppressionClient, effacerClient } from "../src/server/repositories/donnees-client";
import { jourIso } from "../src/lib/jour";
import type { Ctx } from "../src/server/repositories/context";

/**
 * LES ACOMPTES NOTÉS AU FIL DU CHANTIER — sa demande du 19 décembre 2026 :
 *
 *   « Si c'est un chantier qui dure sur 6 mois, il faut pouvoir noter tous
 *   les acomptes. Il y en aura peut-être 5 ou 6. Il faut les noter au fur et
 *   à mesure. »
 *
 * Par le dépôt, sous `atlas_app`, donc sous la RLS. Un acompte se note sans
 * facture et sans limite ; le montant d'un acompte du devis le reconnaît ; il
 * se corrige et se retire tant que la facture n'existe pas ; il entre au
 * journal inaltérable des paiements dès sa note, et la chaîne reste entière ;
 * la facture, en naissant par n'importe laquelle de ses portes, le prend sur
 * la même ligne, reconnu sur SON devis ; ensuite il ne se tient plus que sur
 * elle ; une autre entreprise ne voit ni ne touche rien ; l'effacement d'un
 * client garde le chantier qui porte de l'argent reçu, et le dit avant.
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
const HIER = jourIso(new Date(Date.now() - 86_400_000));

/** Un devis de 1 200 € TTC parti, 30 % à la signature (360 €), 50 % cumulés à mi-parcours (240 €). */
async function devisParti(ctx: Ctx, nom: string) {
  const client = await clientsRepo.creerClient(ctx, { nom, civilite: "mr", telephone: "0698765432" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Toiture", adresseChantier: "8 rue des Lilas, 84000 Avignon", clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Reprise de la toiture", "1000.00", { quantite: "1", prixUnitaire: "1000.00", unite: "forfait", tauxTva: "20.00" });
  const d = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.poserAcompteSuivant(ctx, d.id);
  await devisRepo.envoyerDevis(ctx, d.id);
  const foi = await devisRepo.devisQuiFaitFoi(ctx, chantier.id);
  assert.ok(foi, "le devis n'est pas parti : le montage ne mesure rien");
  assert.equal((await devisRepo.getAcomptesDevis(ctx, foi.id)).length, 2, "le devis n'a pas ses deux acomptes");
  return { clientId: client.id, chantierId: chantier.id };
}

/**
 * Une lecture nue, dans le contexte de l'entreprise : sous FORCE RLS, sans
 * lui, elle verrait zéro ligne et le contrôle conclurait sur rien (`CLAUDE.md` §5).
 */
async function lire<T extends Record<string, unknown>>(ctx: Ctx, requete: string, valeurs: unknown[] = []): Promise<T[]> {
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

type Ligne = { id: string; facture: string | null; rang: number | null; montant: string; moyen: string | null; date: string };
async function enBase(ctx: Ctx, chantierId: string): Promise<Ligne[]> {
  return lire<Ligne>(
    ctx,
    `SELECT id::text, facture_id::text AS facture, acompte_rang AS rang, montant::text, moyen, date_paiement::text AS date
       FROM paiements_facture WHERE chantier_id = $1 ORDER BY date_paiement, created_at`,
    [chantierId]
  );
}

async function journal(ctx: Ctx, paiementId: string) {
  return lire<{ geste: string; facture: string | null; montant: string }>(
    ctx,
    `SELECT geste, facture_id::text AS facture, montant::text FROM journal_des_paiements WHERE paiement_id = $1 ORDER BY rang`,
    [paiementId]
  );
}

async function chaineEntiere(ctx: Ctx) {
  const [c] = await lire<{ lignes: number; rompu_au: number | null; raison: string | null }>(
    ctx,
    "SELECT lignes::int AS lignes, rompu_au::int AS rompu_au, raison FROM controler_journal_des_paiements()"
  );
  assert.ok(c, "le contrôle du journal n'a rien rendu");
  assert.ok(c.lignes > 0, "le journal est vide : le contrôle conclurait sur rien");
  assert.equal(c.rompu_au, null, `la chaîne du journal est rompue : ${c.raison}`);
}

function ok<T extends { ok: true } | { ok: false; raison: string }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(`refusé : ${r.raison}`);
  return r as Extract<T, { ok: true }>;
}

async function main() {
  await nettoyerBase();
  const nouvelle = async (nom: string) => {
    const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
      { nom },
      { email: `acomptes-notes-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
    );
    const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };
    await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
    return ctx;
  };
  const ctx = await nouvelle("Eden Nature");
  const autre = await nouvelle("Atelier voisin");

  console.log("\n=== Avant la facture ===\n");
  const a = await devisParti(ctx, "Aubert");

  await essai("sans rien de noté, la liste est vide et propose l'acompte du devis", async () => {
    assert.deepEqual(await acomptesDuChantier(ctx, a.chantierId), { notes: [], prochain: "360.00", ouverts: true, facturesDAcompte: false });
  });

  let cheque = "";
  await essai("le chèque de 360 € se note sans facture : il EST l'acompte 1, et le journal l'écrit", async () => {
    const r = ok(await noterAcompteDuChantier(ctx, a.chantierId, { date: HIER, montant: "360,00", moyen: "cheque" }));
    assert.equal(r.acomptes.notes.length, 1);
    assert.equal(r.acomptes.prochain, "240.00", "le prochain acompte du devis n'est pas proposé");
    const [l] = await enBase(ctx, a.chantierId);
    assert.ok(l);
    cheque = l.id;
    assert.deepEqual({ ...l, id: "" }, { id: "", facture: null, rang: 1, montant: "360.00", moyen: "cheque", date: HIER });
    assert.deepEqual(await journal(ctx, cheque), [{ geste: "ajoute", facture: null, montant: "360.00" }]);
  });

  await essai("aucune limite : un deuxième, un troisième, un quatrième se notent ; seul le montant exact d'un acompte du devis le reconnaît", async () => {
    ok(await noterAcompteDuChantier(ctx, a.chantierId, { date: AUJOURDHUI, montant: "360", moyen: "virement" }));
    ok(await noterAcompteDuChantier(ctx, a.chantierId, { date: AUJOURDHUI, montant: "240", moyen: "especes" }));
    ok(await noterAcompteDuChantier(ctx, a.chantierId, { date: AUJOURDHUI, montant: "50", moyen: "carte" }));
    const lignes = await enBase(ctx, a.chantierId);
    assert.deepEqual(
      lignes.map((l) => [l.rang, l.montant, l.moyen]),
      [[1, "360.00", "cheque"], [null, "360.00", "virement"], [2, "240.00", "especes"], [null, "50.00", "carte"]]
    );
    assert.equal((await acomptesDuChantier(ctx, a.chantierId)).prochain, null, "plus rien à attendre du devis : le champ doit rester vide");
  });

  // Sa réponse du 20 décembre 2026 : « les accompte ne doivent pas dépasser le
  // devis ! ». 1 010 € notés sur un devis de 1 200 € TTC : il en reste 190.
  await essai("au-delà du devis, ni la note ni la correction ne passent, et le reste est dit en euros", async () => {
    // Les euros s'écrivent avec une espace insécable : le test lit la phrase.
    const lu = (r: unknown) => JSON.parse(JSON.stringify(r).replace(/[\u00a0\u202f]/g, " "));
    const refus = { ok: false, raison: "Il ne reste que 190,00 € à recevoir sur le devis." };
    assert.deepEqual(lu(await noterAcompteDuChantier(ctx, a.chantierId, { date: AUJOURDHUI, montant: "190,01", moyen: "cheque" })), refus);
    const carte = (await enBase(ctx, a.chantierId)).find((l) => l.moyen === "carte");
    assert.ok(carte);
    // Corrigé, il se compte sans lui-même : 50 € deviennent au plus 240 €.
    assert.deepEqual(lu(await corrigerAcompteDuChantier(ctx, carte.id, { montant: "240,01" })), {
      ok: false,
      raison: "Il ne reste que 240,00 € à recevoir sur le devis.",
    });
    assert.deepEqual(
      (await enBase(ctx, a.chantierId)).map((l) => l.montant),
      ["360.00", "360.00", "240.00", "50.00"],
      "rien ne s'est écrit"
    );
  });

  // Le montant écrit d'avance suit la même règle : un acompte du devis que
  // la note refuserait ne se propose pas (la revue du 20 décembre 2026).
  await essai("le prochain acompte du devis ne s'écrit pas d'avance s'il dépasse ce qui reste", async () => {
    const b = await devisParti(ctx, "Brunet");
    // 1 200 € au devis, 360 puis 240 : 1 000 € notés d'autres montants, il en reste 200.
    const r = ok(await noterAcompteDuChantier(ctx, b.chantierId, { date: AUJOURDHUI, montant: "1000", moyen: "virement" }));
    assert.equal(r.acomptes.prochain, null, "le champ propose un acompte que la note refuserait");
    const corrige = r.acomptes.notes[0];
    assert.ok(corrige);
    // Corrigé à 840 €, il en reste 360 : l'acompte 1 tient de nouveau.
    assert.equal(ok(await corrigerAcompteDuChantier(ctx, corrige.id, { montant: "840" })).acomptes.prochain, "360.00");
  });

  await essai("un chantier sans devis parti n'a pas de plafond : rien à quoi comparer", async () => {
    const sansDevis = await chantiersRepo.creerChantier(ctx, { nom: "Dépannage", adresseChantier: "8 rue des Lilas, 84000 Avignon" });
    ok(await noterAcompteDuChantier(ctx, sansDevis.id, { date: AUJOURDHUI, montant: "5000", moyen: "virement" }));
    assert.deepEqual((await enBase(ctx, sansDevis.id)).map((l) => l.montant), ["5000.00"]);
  });

  await essai("une saisie illisible est refusée avec la phrase d'un règlement de facture", async () => {
    // La phrase est celle de la règle d'un règlement de facture, quelle qu'elle
    // soit : « -50 » s'y dit négatif depuis sa réponse du 18 décembre 2026, et
    // l'acompte noté, venu d'un autre lot, le lisait encore en silence.
    const phraseDeLaFacture = (montant: string) => ({ ok: false, raison: refusDuReglementRecu("1000.00", [], { date: AUJOURDHUI, montant }) });
    const [l] = await enBase(ctx, a.chantierId);
    for (const montant of ["trois cents", "0", "-50"]) {
      assert.notEqual(phraseDeLaFacture(montant).raison, null);
      assert.deepEqual(await noterAcompteDuChantier(ctx, a.chantierId, { date: AUJOURDHUI, montant, moyen: "cheque" }), phraseDeLaFacture(montant));
      assert.deepEqual(await corrigerAcompteDuChantier(ctx, l.id, { montant }), phraseDeLaFacture(montant));
    }
    const sansDate = await noterAcompteDuChantier(ctx, a.chantierId, { date: "", montant: "10", moyen: "cheque" });
    assert.equal(sansDate.ok, false);
    assert.equal((await enBase(ctx, a.chantierId)).length, 4);
  });

  await essai("un moyen qui n'est pas une tuile se refuse en mots, à la note comme à la correction : la base aurait levé, ou écrit un acompte sans moyen", async () => {
    // Une requête forgée : l'écran n'envoie qu'une tuile, le serveur ne le suppose pas.
    const refus = { ok: false, raison: "Choisissez comment le client a payé." };
    const forge = (m: unknown) => m as MoyenDePaiement;
    assert.deepEqual(await noterAcompteDuChantier(ctx, a.chantierId, { date: AUJOURDHUI, montant: "10", moyen: forge("bitcoin") }), refus);
    assert.deepEqual(await noterAcompteDuChantier(ctx, a.chantierId, { date: AUJOURDHUI, montant: "10", moyen: forge(null) }), refus);
    const [l] = await enBase(ctx, a.chantierId);
    assert.deepEqual(await corrigerAcompteDuChantier(ctx, l.id, { moyen: forge("bitcoin") }), refus);
    assert.equal((await enBase(ctx, a.chantierId)).length, 4, "rien ne s'est écrit");
  });

  await essai("corrigé, il change de jour, de moyen, de montant, et l'acompte qu'il est suit son nouveau montant", async () => {
    const [, virement] = await enBase(ctx, a.chantierId);
    assert.ok(virement);
    // Le chèque est retiré d'abord : l'acompte 1 redevient libre, et le virement de 360 € le devient.
    ok(await retirerAcompteDuChantier(ctx, cheque));
    ok(await corrigerAcompteDuChantier(ctx, virement.id, { moyen: "cheque", date: HIER }));
    const apres = (await enBase(ctx, a.chantierId)).find((l) => l.id === virement.id);
    assert.deepEqual([apres?.rang, apres?.moyen, apres?.date], [1, "cheque", HIER]);
    ok(await corrigerAcompteDuChantier(ctx, virement.id, { montant: "300" }));
    const baisse = (await enBase(ctx, a.chantierId)).find((l) => l.id === virement.id);
    assert.deepEqual([baisse?.rang, baisse?.montant], [null, "300.00"], "un montant qui n'est plus celui du devis garde son rang");
    ok(await corrigerAcompteDuChantier(ctx, virement.id, { montant: "360" }));
  });

  await essai("retiré, il quitte la liste, aucune facture ne garde sa trace, et le journal écrit le retrait", async () => {
    assert.deepEqual(
      (await journal(ctx, cheque)).map((j) => [j.geste, j.facture]),
      [["ajoute", null], ["retire", null]]
    );
    assert.equal((await enBase(ctx, a.chantierId)).some((l) => l.id === cheque), false);
    const [retire] = await lire<{ n: number }>(ctx, "SELECT count(*)::int AS n FROM reglements_retires WHERE id = $1", [cheque]);
    assert.equal(retire?.n, 0, "un acompte sans facture est entré aux règlements retirés d'une facture");
  });

  await essai("les portes d'une facture le refusent tant qu'il n'est que sur le chantier", async () => {
    const [l] = await enBase(ctx, a.chantierId);
    assert.ok(l);
    const maj = await majReglementRecu(ctx, l.id, { montant: "1" });
    assert.deepEqual(maj, { ok: false, raison: "Cet acompte est noté sur son chantier : il se corrige depuis le planning." });
    const retrait = await retirerReglementRecu(ctx, l.id);
    assert.equal(retrait.ok, false);
  });

  await essai("une autre entreprise ne voit ni ne touche les acomptes de ce chantier", async () => {
    const vu = await acomptesDuChantier(autre, a.chantierId);
    assert.deepEqual(vu.notes, [], "une autre entreprise voit les acomptes");
    const note = await noterAcompteDuChantier(autre, a.chantierId, { date: AUJOURDHUI, montant: "10", moyen: "cheque" });
    assert.deepEqual(note, { ok: false, raison: "Ce chantier est introuvable." });
    const [l] = await enBase(ctx, a.chantierId);
    assert.ok(l);
    assert.equal((await corrigerAcompteDuChantier(autre, l.id, { montant: "1" })).ok, false);
    assert.equal((await retirerAcompteDuChantier(autre, l.id)).ok, false);
    assert.equal((await enBase(ctx, a.chantierId)).length, 3, "une autre entreprise a changé quelque chose");
  });

  console.log("\n=== La facture naît ===\n");

  let factureId = "";
  await essai("terminer le chantier : la facture prend chaque acompte sur la même ligne, reconnu sur son devis, et le journal écrit « modifie »", async () => {
    const avant = await enBase(ctx, a.chantierId);
    const facture = await terminerChantier(ctx, a.chantierId);
    factureId = facture.id;
    const apres = await enBase(ctx, a.chantierId);
    assert.deepEqual(apres.map((l) => l.id), avant.map((l) => l.id), "les acomptes ont été recopiés au lieu d'être portés");
    assert.deepEqual(
      apres.map((l) => [l.facture, l.rang, l.montant]),
      [[factureId, 1, "360.00"], [factureId, 2, "240.00"], [factureId, null, "50.00"]]
    );
    const recus = await reglementsRecus(ctx, factureId);
    assert.deepEqual(recus.map((r) => [r.acompteRang, r.montant]), [[1, "360.00"], [2, "240.00"], [null, "50.00"]]);
    const premier = apres[0];
    assert.ok(premier);
    assert.deepEqual((await journal(ctx, premier.id)).map((j) => [j.geste, j.facture]).at(-1), ["modifie", factureId]);
  });

  await essai("la facture née, la liste du chantier se ferme : ni note, ni correction, ni retrait depuis le planning", async () => {
    const vu = await acomptesDuChantier(ctx, a.chantierId);
    assert.equal(vu.ouverts, false);
    assert.equal(vu.prochain, null);
    assert.deepEqual(await noterAcompteDuChantier(ctx, a.chantierId, { date: AUJOURDHUI, montant: "10", moyen: "cheque" }), {
      ok: false,
      raison: "La facture de ce chantier existe : les acomptes se notent sur elle.",
    });
    const [l] = await enBase(ctx, a.chantierId);
    assert.ok(l);
    assert.deepEqual(await corrigerAcompteDuChantier(ctx, l.id, { montant: "1" }), {
      ok: false,
      raison: "Cet acompte est sur la facture : il se corrige sur elle.",
    });
    assert.equal((await retirerAcompteDuChantier(ctx, l.id)).ok, false);
    // Sur la facture, il se corrige comme tout règlement reçu.
    ok(await majReglementRecu(ctx, l.id, { numero: "1234567" }));
  });

  await essai("un acompte reconnu sur un devis changé depuis sa note se relit sur le devis de la facture", async () => {
    const b = await devisParti(ctx, "Blanc");
    ok(await noterAcompteDuChantier(ctx, b.chantierId, { date: AUJOURDHUI, montant: "360", moyen: "cheque" }));
    // Le rang écrit à la note est faussé à la main : la facture doit le relire, pas le recopier.
    await lire(ctx, "UPDATE paiements_facture SET acompte_rang = 2 WHERE chantier_id = $1", [b.chantierId]);
    const facture = await terminerChantier(ctx, b.chantierId);
    assert.deepEqual((await enBase(ctx, b.chantierId)).map((l) => [l.facture, l.rang]), [[facture.id, 1]]);
  });

  await essai("par la facture directe aussi : un chantier sans devis garde ses acomptes, sans acompte du devis", async () => {
    const client = await clientsRepo.creerClient(ctx, { nom: "Carrel", civilite: "mme", telephone: "0698765433" });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Élagage", adresseChantier: "2 rue des Pins, 84000 Avignon", clientId: client.id });
    ok(await noterAcompteDuChantier(ctx, chantier.id, { date: AUJOURDHUI, montant: "150", moyen: "especes" }));
    assert.equal((await acomptesDuChantier(ctx, chantier.id)).prochain, null, "sans devis, aucun montant ne s'écrit d'avance");
    const facture = await creerFactureSansDevis(ctx, chantier.id);
    assert.deepEqual((await enBase(ctx, chantier.id)).map((l) => [l.facture, l.rang, l.montant]), [[facture.id, null, "150.00"]]);
  });

  await essai("la chaîne du journal des paiements reste entière, acomptes sans facture compris", async () => {
    await chaineEntiere(ctx);
  });

  console.log("\n=== Les données d'un client effacées ===\n");

  await essai("l'effacement d'un client garde le chantier qui porte un acompte reçu, et l'aperçu le dit avant", async () => {
    const d = await devisParti(ctx, "Durand");
    ok(await noterAcompteDuChantier(ctx, d.chantierId, { date: HIER, montant: "360", moyen: "cheque" }));
    const apercu = await apercuSuppressionClient(ctx, d.clientId);
    assert.ok(apercu);
    const piece = apercu.pieces.find((p) => p.quoi === "acompte-recu");
    assert.ok(piece, `l'aperçu ne dit pas que l'acompte reste : ${JSON.stringify(apercu.pieces)}`);
    const rapport = await effacerClient(ctx, d.clientId);
    assert.ok(rapport, "l'effacement du client a été refusé");
    assert.ok(rapport.pieces.some((p) => p.quoi === "acompte-recu"));
    const [reste] = await lire<{ n: number }>(ctx, "SELECT count(*)::int AS n FROM chantiers WHERE id = $1", [d.chantierId]);
    assert.equal(reste?.n, 1, "le chantier qui porte l'argent reçu est parti");
    assert.equal((await enBase(ctx, d.chantierId)).length, 1, "l'acompte reçu est parti avec le client");
    await chaineEntiere(ctx);
  });

  await essai("le chantier sans acompte du même client part toujours", async () => {
    const e = await devisParti(ctx, "Esnault");
    const rapport = await effacerClient(ctx, e.clientId);
    assert.ok(rapport);
    assert.equal(rapport.pieces.some((p) => p.quoi === "acompte-recu"), false);
    const [reste] = await lire<{ n: number }>(ctx, "SELECT count(*)::int AS n FROM chantiers WHERE id = $1", [e.chantierId]);
    assert.equal(reste?.n, 0, "un chantier sans rien à garder est resté");
  });

  await pool.end();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} Les acomptes notés au fil du chantier, en base — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
