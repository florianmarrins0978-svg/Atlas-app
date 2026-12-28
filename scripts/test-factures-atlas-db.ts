import assert from "node:assert";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { eq, sql } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { entreprises, facturesAtlas, facturesAtlasEnAttente } from "../src/server/db/schema";
import { _reinitialiserEnvPourTests } from "../src/server/env";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { enregistrerLAbonnement } from "../src/server/repositories/abonnements";
import { emettreLaFactureDAbonnement, emettreLesFacturesEnAttente } from "../src/server/repositories/factures-atlas";
import type { FacturePayeeLue } from "../src/server/paiement/stripe";
import { jourIso } from "../src/lib/jour";
import { logger } from "../src/server/logger";
import { nettoyerBase } from "./_test-db";
import { POST as reveilDeLHeure } from "../src/app/api/cron/notifications/route";

// ═══════════════════════════════════════════════════════════════════════════
// LA FACTURE D'ABONNEMENT D'ATLAS, EN BASE — sous `atlas_app`, donc sous RLS
// ═══════════════════════════════════════════════════════════════════════════
//
// Ses réponses du 5 novembre 2026 : TVA, et Factur-X, Atlas émet lui-même.
// Ce qui compte et qui ne se voit qu'en base : une suite de numéros SANS
// TROU, un paiement que Stripe répète qui ne fait qu'une facture, un refus qui
// ne consomme aucun numéro, et l'artisan qui ne lit que les siennes.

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

function vendeur(complet: boolean) {
  process.env.ATLAS_VENDEUR_NOM = "Atlas SAS";
  process.env.ATLAS_VENDEUR_ADRESSE = "1 rue de la Paix 33000 Bordeaux";
  process.env.ATLAS_VENDEUR_SIRET = complet ? "12345678900012" : "";
  process.env.ATLAS_VENDEUR_TVA = "FR32123456789";
  process.env.CRON_SECRET = SECRET_DU_REVEIL;
  _reinitialiserEnvPourTests();
}

async function abonne(
  suffixe: string,
  abonnementPrestataire: string,
  identite: { adresse?: string; siret?: string } = { adresse: "12 rue des Lilas 33700 Mérignac", siret: "98765432100015" }
) {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Jardins ${suffixe}`, ...identite },
    { email: `fa-${suffixe}-${Date.now()}@t.test` }
  );
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  await enregistrerLAbonnement(ctx, {
    formule: "artisan",
    modules: [],
    periodicite: "mensuelle",
    statut: "actif",
    periodeFin: new Date(Date.now() + 30 * 86_400_000),
    annulationDemandee: false,
    clientPrestataire: `cus_${suffixe}`,
    abonnementPrestataire,
    changementPrevu: false, essaiJusquAu: null,
  });
  return ctx;
}

const SECRET_DU_REVEIL = "secret-du-reveil-de-la-suite-0123456789";

/** Le réveil de chaque heure, tel que l'hébergeur l'appelle : la porte de ce qui part sans lui. */
const reveiller = () =>
  reveilDeLHeure(
    new Request("http://atlas.local/api/cron/notifications", { method: "POST", headers: { "x-cron-secret": SECRET_DU_REVEIL } })
  );

const paiement = (facture: string, abonnement: string, payeeLe = "2026-11-06"): FacturePayeeLue => ({
  facturePrestataire: facture,
  abonnementPrestataire: abonnement,
  htCentimes: 3900,
  tvaCentimes: 780,
  ttcCentimes: 4680,
  payeeLe,
  periodeDebut: "2026-11-06",
  periodeFin: "2026-12-05",
});

async function lesSiennes(ctx: { utilisateurId: string; entrepriseId: string }) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    tx
      .select({
        numero: facturesAtlas.numero,
        rang: facturesAtlas.rang,
        ttc: facturesAtlas.totalTtc,
        prestataire: facturesAtlas.facturePrestataire,
        emiseLe: facturesAtlas.emiseLe,
        siret: facturesAtlas.acheteurSiret,
      })
      .from(facturesAtlas)
      .orderBy(facturesAtlas.rang)
  );
}

async function sesAttentes(ctx: { utilisateurId: string; entrepriseId: string }) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
    tx.select({ prestataire: facturesAtlasEnAttente.facturePrestataire }).from(facturesAtlasEnAttente)
  );
}

async function dernierRang(): Promise<number> {
  const { rows } = await pool.query<{ dernier: number }>("SELECT dernier FROM compteur_factures_atlas WHERE id = 1");
  return rows[0].dernier;
}

async function main() {
  await nettoyerBase();
  await pool.query("UPDATE compteur_factures_atlas SET dernier = 0 WHERE id = 1").catch(() => undefined);

  const a = await abonne("a", "sub_a");
  const b = await abonne("b", "sub_b");

  // **Un faux registre des entreprises** (`test-siret-au-registre-db.ts`) : la
  // facture Cause attend qu'il confirme le SIRET (sa réponse du 28 décembre
  // 2026, « on attend »).
  const connus = new Set<string>();
  let muet = false;
  const registre = createServer((req, res) => {
    if (muet) {
      res.writeHead(503).end();
      return;
    }
    const q = new URL(req.url ?? "/", "http://x").searchParams.get("q") ?? "";
    const corps = connus.has(q)
      ? { results: [{ siren: q.slice(0, 9), nom_complet: "JARDINS C", statut_diffusion: "O", siege: { siret: q, adresse: "4 ALLEE DES SAULES 44400 REZE", etat_administratif: "A" }, matching_etablissements: [] }] }
      : { results: [], total_results: 0 };
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(corps));
  });
  await new Promise<void>((ok) => registre.listen(0, "127.0.0.1", ok));
  process.env.REGISTRE_ENTREPRISES_BASE = `http://127.0.0.1:${(registre.address() as AddressInfo).port}`;

  // L'année du numéro est celle du jour où la facture s'écrit.
  const an = jourIso(new Date()).slice(0, 4);
  const journal: string[] = [];
  const ecrire = logger.error;
  const ecouter = () => {
    journal.length = 0;
    logger.error = (message) => void journal.push(message);
  };
  const taire = () => {
    logger.error = ecrire;
  };

  // Revue du septième temps, trouvaille 2 : refusé sans attente, ce paiement
  // était perdu pour la facture une fois l'identité de Cause complétée.
  await test("sans SIRET de Cause : le paiement attend, AUCUN numéro consommé, et le journal le dit", async () => {
    vendeur(false);
    ecouter();
    const statut = await emettreLaFactureDAbonnement(paiement("in_0", "sub_a")).finally(taire);
    assert.equal(statut, "en-attente");
    assert.equal((await lesSiennes(a)).length, 0);
    assert.deepEqual((await sesAttentes(a)).map((l) => l.prestataire), ["in_0"], "le paiement est perdu pour la facture");
    assert.equal(journal.length, 1, `l'identité de Cause incomplète doit se voir au journal : ${journal.join(" | ")}`);
  });

  await test("le paiement suivant fait partir d'abord celui qui attendait : n° 1 et n° 2, 46,80 € TTC", async () => {
    vendeur(true);
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_1", "sub_a")), "emise");
    const lues = await lesSiennes(a);
    assert.deepEqual(lues.map((f) => f.prestataire), ["in_0", "in_1"]);
    assert.deepEqual(lues.map((f) => f.rang), [1, 2], "l'attente d'avant a consommé un numéro : la suite a un trou");
    assert.equal(lues[0].numero, `AT${an}-000001`);
    assert.equal(lues[1].ttc, "46.80");
    assert.equal((await sesAttentes(a)).length, 0);
  });

  await test("Stripe répète le même paiement : une seule facture", async () => {
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_1", "sub_a")), "deja-emise");
    assert.equal((await lesSiennes(a)).length, 2);
  });

  await test("le paiement d'un autre artisan prend le numéro suivant", async () => {
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_2", "sub_b")), "emise");
    assert.equal((await lesSiennes(b))[0]?.rang, 3);
  });

  await test("chacun ne lit que les siennes", async () => {
    assert.deepEqual((await lesSiennes(a)).map((f) => f.numero), [`AT${an}-000001`, `AT${an}-000002`]);
    assert.deepEqual((await lesSiennes(b)).map((f) => f.numero), [`AT${an}-000003`]);
  });

  // Trouvaille 10 : datée du jour du paiement, une facture écrite le lendemain
  // pouvait prendre un rang après une autre datée de ce lendemain.
  await test("un paiement facturé le lendemain est daté du jour où il s'écrit", async () => {
    const j = await abonne("j", "sub_j");
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_j1", "sub_j", "2026-11-06")), "emise");
    assert.equal((await lesSiennes(j))[0]?.emiseLe, jourIso(new Date()), "datée du paiement, elle recule dans la suite");
  });

  // Trouvaille 3 : rangé sans contrôle de ses montants, il aurait bloqué la
  // file le jour où le SIRET arrive.
  await test("des montants qui ne se recoupent pas, sans SIRET : refusé, journalisé, hors de la file", async () => {
    const g = await abonne("g", "sub_g", {});
    ecouter();
    const statut = await emettreLaFactureDAbonnement({ ...paiement("in_g1", "sub_g"), tvaCentimes: 100, ttcCentimes: 4000 }).finally(taire);
    assert.equal(statut, "refusee");
    assert.equal((await sesAttentes(g)).length, 0, "une pièce qui ne partira jamais est entrée dans la file");
    assert.equal(journal.length, 1);
  });

  await test("une ligne de la file qui ne part pas retient le paiement neuf derrière elle", async () => {
    const h = await abonne("h", "sub_h");
    // Une ligne d'avant une règle changée depuis : sa TVA ne vient plus du taux.
    await withEntreprise(h.utilisateurId, h.entrepriseId, async (tx) =>
      tx.insert(facturesAtlasEnAttente).values({
        entrepriseId: h.entrepriseId,
        facturePrestataire: "in_h1",
        payeeLe: "2026-11-06",
        periodeDebut: "2026-11-06",
        periodeFin: "2026-12-05",
        formule: "artisan",
        formuleNom: "Artisan",
        htCentimes: 3900,
        tvaCentimes: 100,
        ttcCentimes: 4000,
        tauxPourcent: "20",
      })
    );
    ecouter();
    const statut = await emettreLaFactureDAbonnement(paiement("in_h2", "sub_h", "2026-12-06")).finally(taire);
    assert.equal(statut, "en-attente", "le paiement récent est parti avant l'ancien");
    assert.equal((await lesSiennes(h)).length, 0);
    assert.deepEqual((await sesAttentes(h)).map((l) => l.prestataire).sort(), ["in_h1", "in_h2"]);
    assert.equal(journal.length, 1, "la ligne qui ne part pas ne se dit pas au journal");
  });

  await test("un taux changé depuis le paiement : sa facture part au taux payé", async () => {
    const i = await abonne("i", "sub_i");
    await withEntreprise(i.utilisateurId, i.entrepriseId, async (tx) =>
      tx.insert(facturesAtlasEnAttente).values({
        entrepriseId: i.entrepriseId,
        facturePrestataire: "in_i1",
        payeeLe: "2026-11-06",
        periodeDebut: "2026-11-06",
        periodeFin: "2026-12-05",
        formule: "artisan",
        formuleNom: "Artisan",
        htCentimes: 3900,
        tvaCentimes: 390,
        ttcCentimes: 4290,
        tauxPourcent: "10",
      })
    );
    assert.equal(await emettreLesFacturesEnAttente(i.entrepriseId), 1, "la ligne au taux d'alors est restée dans la file");
    assert.equal((await lesSiennes(i))[0]?.ttc, "42.90");
  });

  await test("un abonnement inconnu ne fabrique rien", async () => {
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_3", "sub_inconnu")), "abonnement-inconnu");
  });

  // ── Elle attend le SIRET et l'adresse de l'artisan ─────────────────────
  // Sa réponse du 28 décembre 2026 : « elle attend le siret et l'adresse ».
  const c = await abonne("c", "sub_c", {});

  await test("sans SIRET ni adresse : le paiement attend, sans numéro consommé", async () => {
    const avant = await dernierRang();
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_c1", "sub_c")), "en-attente");
    assert.equal((await lesSiennes(c)).length, 0, "une facture est partie sans son SIRET");
    assert.deepEqual((await sesAttentes(c)).map((l) => l.prestataire), ["in_c1"], "le paiement est perdu pour la facture");
    assert.equal(await dernierRang(), avant, "l'attente a consommé un numéro");
  });

  await test("Stripe répète le paiement qui attend : une seule attente", async () => {
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_c1", "sub_c")), "en-attente");
    assert.equal((await sesAttentes(c)).length, 1);
  });

  await test("l'autre artisan ne lit pas la file d'un autre", async () => {
    assert.equal((await sesAttentes(a)).length, 0);
  });

  await test("son SIRET seul posé dans Mon entreprise : elle attend encore son adresse", async () => {
    await entreprisesRepo.mettreAJourEntreprise(c, { siret: "73282932000074" });
    assert.equal((await lesSiennes(c)).length, 0);
    assert.equal((await sesAttentes(c)).length, 1);
  });

  await test("son adresse posée : elle attend encore que le registre confirme son SIRET tapé", async () => {
    await entreprisesRepo.mettreAJourEntreprise(c, { adresse: "4 allée des Saules 44400 Rezé" });
    assert.equal((await lesSiennes(c)).length, 0, "une facture Cause est partie sur un SIRET que le registre ne connaît pas");
    assert.equal((await sesAttentes(c)).length, 1);
  });

  await test("le registre muet, puis qui ne le connaît pas : elle attend encore", async () => {
    muet = true;
    assert.equal((await entreprisesRepo.reconfirmerLeSiret(c))?.etat, "injoignable");
    muet = false;
    assert.equal((await entreprisesRepo.reconfirmerLeSiret(c))?.etat, "inconnu");
    assert.equal((await lesSiennes(c)).length, 0);
    assert.equal((await sesAttentes(c)).length, 1);
  });

  await test("le registre confirme son SIRET : le réveil de l'heure le redemande, sans un geste de l'artisan, et la facture part, datée du jour, au numéro suivant", async () => {
    const avant = await dernierRang();
    connus.add("73282932000074");
    assert.equal((await reveiller()).status, 200);
    const lues = await lesSiennes(c);
    assert.equal(lues.length, 1, "la facture qui attendait n'est pas partie");
    assert.equal(lues[0].prestataire, "in_c1");
    assert.equal(lues[0].rang, avant + 1);
    assert.equal(lues[0].emiseLe, jourIso(new Date()), "elle est datée du paiement, pas du jour où elle part");
    assert.equal(lues[0].siret, "73282932000074");
    assert.equal((await sesAttentes(c)).length, 0);
  });

  await test("Mon entreprise réenregistrée : rien ne repart", async () => {
    await entreprisesRepo.mettreAJourEntreprise(c, { adresse: "4 allée des Saules 44400 Rezé" });
    assert.equal((await lesSiennes(c)).length, 1);
  });

  await test("le paiement suivant d'un artisan complété fait partir d'abord celle qui attendait", async () => {
    const d = await abonne("d", "sub_d", { adresse: "7 rue Haute 85000 La Roche" });
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_d1", "sub_d")), "en-attente");
    // Son SIRET écrit sans que la file parte : le cas d'une émission tombée en panne.
    await withEntreprise(d.utilisateurId, d.entrepriseId, async (tx) =>
      tx.update(entreprises).set({ siret: "73282932000074" }).where(eq(entreprises.id, d.entrepriseId))
    );
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_d2", "sub_d", "2026-12-06")), "emise");
    const lues = await lesSiennes(d);
    assert.deepEqual(lues.map((f) => f.prestataire), ["in_d1", "in_d2"], "l'ancien paiement est parti après le récent");
    assert.equal(lues[1].rang, lues[0].rang + 1);
    assert.equal((await sesAttentes(d)).length, 0);
  });

  await test("une ligne de la file ne se modifie pas", async () => {
    const e = await abonne("e", "sub_e", {});
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_e1", "sub_e")), "en-attente");
    const tente = await withEntreprise(e.utilisateurId, e.entrepriseId, async (tx) =>
      tx.execute(sql.raw("UPDATE factures_atlas_en_attente SET ttc_centimes = 0, ht_centimes = 0, tva_centimes = 0"))
    ).then(
      () => "passée",
      () => "refusée"
    );
    assert.equal(tente, "refusée");
  });

  await test("deux enregistrements simultanés de Mon entreprise : une seule facture", async () => {
    const f = await abonne("f", "sub_f", {});
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_f1", "sub_f")), "en-attente");
    await withEntreprise(f.utilisateurId, f.entrepriseId, async (tx) =>
      tx.update(entreprises).set({ siret: "73282932000074", adresse: "2 place du Marché 44000 Nantes" }).where(eq(entreprises.id, f.entrepriseId))
    );
    // La contrainte d'unicité empêche déjà la double facture ; sans le verrou,
    // la seconde tombait sur elle et journalisait une panne qui n'en est pas une.
    ecouter();
    const parties = await Promise.all([emettreLesFacturesEnAttente(f.entrepriseId), emettreLesFacturesEnAttente(f.entrepriseId)]).finally(taire);
    assert.deepEqual(journal, [], "une émission simultanée s'est dite en panne");
    assert.equal(parties[0] + parties[1], 1, `parties : ${parties.join(" et ")}`);
    assert.equal((await lesSiennes(f)).length, 1);
    assert.equal((await sesAttentes(f)).length, 0);
  });

  await test("une facture d'Atlas ne se modifie ni ne s'efface", async () => {
    const tente = (requete: string) =>
      withEntreprise(a.utilisateurId, a.entrepriseId, async (tx) => tx.execute(sql.raw(requete))).then(
        () => "passée",
        () => "refusée"
      );
    assert.equal(await tente("UPDATE factures_atlas SET total_ttc = 0"), "refusée");
    assert.equal(await tente("DELETE FROM factures_atlas"), "refusée");
    assert.equal((await lesSiennes(a)).length, 2);
  });

  registre.close();
  console.log(`\n${passed} réussi(s), ${failed} échec(s)`);
  await pool.end();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
