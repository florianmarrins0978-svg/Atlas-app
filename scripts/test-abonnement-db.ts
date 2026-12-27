import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { db, pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import {
  abonnementDeLEntreprise,
  appliquerDepuisLeCrochet,
  compterLEquipe,
  enregistrerLAbonnement,
  noterLeChangementPrevu,
  type EtatVenuDuPrestataire,
} from "../src/server/repositories/abonnements";
import { donnerUnAcces, listerAcces, changerLeRole } from "../src/server/repositories/membres-entreprise";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";
import { sousSonContexte } from "./_sous-son-contexte";

// ═══════════════════════════════════════════════════════════════════════════
// L'ABONNEMENT EN BASE — isolation, idempotence, et le plafond de sa règle
// ═══════════════════════════════════════════════════════════════════════════
//
// **POURQUOI UNE SUITE BASE, ET NON UNE SUITE NAVIGATEUR.** Le crochet du
// prestataire écrit SANS session : c'est, avec la réponse au devis et la
// réception d'une facture, l'une des rares écritures d'Atlas ouvertes sans
// compte. Or les suites navigateur démarrent leur serveur sous un rôle qui
// traverse la RLS — elles ne peuvent donc pas, par construction, voir un défaut
// d'isolation (`CLAUDE.md` §5). Tout ce qui suit tourne sous `atlas_app`,
// exactement comme en production.
//
// **CE QU'ELLE DÉFEND, dans l'ordre d'importance :**
//
//  1. le crochet n'atteint QUE l'abonnement dont il porte l'identifiant ;
//  2. le même événement rejoué ne prolonge pas deux fois la période payée ;
//  3. un abonnement d'une entreprise n'est jamais lisible par une autre ;
//  4. la sixième personne aux devis est refusée en « Entreprise » — et le
//     salarié, lui, ne compte jamais.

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

let compteur = 0;
async function contexte(nom: string): Promise<Ctx> {
  compteur++;
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom },
    { email: `abo-${compteur}-${Date.now()}@t.test` }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

/**
 * COMPTER LES LIGNES D'UNE ENTREPRISE — sous son contexte d'isolation.
 *
 * **Écrit d'abord en `pool.query` nu, et c'est la RLS qui l'a redressé.** Une
 * requête posée hors de `withEntreprise` ne rend RIEN, silencieusement
 * (`CLAUDE.md` §3) : le compte tombait à zéro, et le contrôle accusait le
 * produit d'avoir écrit deux lignes alors qu'il n'en avait écrit qu'une. Le
 * défaut était dans le contrôle ; l'isolation, elle, faisait son travail.
 *
 * On pose donc le contexte, comme le fait le code éprouvé — sinon on ne mesure
 * pas ce qu'on croit mesurer.
 */
async function compterAbonnements(entrepriseId: string): Promise<number> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${entrepriseId}, true)`);
    const r = await tx.execute(
      sql`SELECT count(*)::int AS n FROM abonnements WHERE entreprise_id = ${entrepriseId}`
    );
    return Number((r.rows[0] as { n: number }).n);
  });
}

const LE_9_OCTOBRE = new Date("2026-10-09T10:00:00Z");
const LE_9_NOVEMBRE = new Date("2026-11-09T10:00:00Z");

/** Ceux qui fabriquent, comptés comme le code les compte (`compterLEquipe`). */
const compterLesFabricants = async (ctx: Ctx) => (await compterLEquipe(ctx)).fabricants;

function etat(surcharge: Partial<EtatVenuDuPrestataire> & { abonnementPrestataire: string }): EtatVenuDuPrestataire {
  return {
    formule: "entreprise",
    modules: [],
    periodicite: "mensuelle",
    statut: "actif",
    periodeFin: LE_9_OCTOBRE,
    annulationDemandee: false,
    clientPrestataire: `cus_${surcharge.abonnementPrestataire}`,
    changementPrevu: false,
    essaiJusquAu: null,
    ...surcharge,
  };
}

async function main() {
  await nettoyerBase();

  // ─────────────────────────────────────────────────────────────────────────
  console.log("\n── L'écriture depuis une session ──\n");

  await test("une entreprise neuve n'a AUCUN abonnement — et l'état de départ le dit", async () => {
    // **Un contrôle qui mesure zéro ne mesure rien** (`CLAUDE.md` §5) : sans
    // cette vérification, tous les contrôles suivants pourraient être verts
    // sur une table qui ne s'écrit jamais.
    const ctx = await contexte("Neuve");
    assert.equal(await abonnementDeLEntreprise(ctx), null);
  });

  await test("s'abonner écrit la formule, la périodicité et la date de fin", async () => {
    const ctx = await contexte("Abonnée");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_A" }));

    const lu = await abonnementDeLEntreprise(ctx);
    assert.ok(lu);
    assert.equal(lu.formule, "entreprise");
    assert.equal(lu.periodicite, "mensuelle");
    assert.equal(lu.statut, "actif");
    assert.equal(lu.abonnementPrestataire, "sub_A");
    assert.equal(lu.periodeFin?.toISOString(), LE_9_OCTOBRE.toISOString());
  });

  await test("un SECOND enregistrement remplace le premier — jamais deux abonnements", async () => {
    // Deux lignes donneraient deux prélèvements et deux plafonds
    // contradictoires, et rien ne dirait lequel fait foi.
    const ctx = await contexte("Deux fois");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_B" }));
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_B", formule: "illimite" }));

    const lu = await abonnementDeLEntreprise(ctx);
    assert.equal(lu?.formule, "illimite");

    assert.equal(await compterAbonnements(ctx.entrepriseId), 1, "l'entreprise porte plus d'un abonnement");
  });

  // ─────────────────────────────────────────────────────────────────────────
  console.log("\n── L'isolation entre entreprises ──\n");

  await test("l'abonnement d'une entreprise est INVISIBLE de l'autre", async () => {
    const a = await contexte("Isolée A");
    const b = await contexte("Isolée B");
    await enregistrerLAbonnement(a, etat({ abonnementPrestataire: "sub_ISO", formule: "illimite" }));

    assert.equal(await abonnementDeLEntreprise(b), null, "B voit l'abonnement de A");
    assert.ok(await abonnementDeLEntreprise(a), "A ne voit plus le sien : le contrôle ne prouverait rien");
  });

  // ─────────────────────────────────────────────────────────────────────────
  console.log("\n── Le crochet, qui écrit sans session ──\n");

  await test("le crochet met à jour l'abonnement qu'il désigne", async () => {
    const ctx = await contexte("Renouvelée");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_C" }));

    const applique = await appliquerDepuisLeCrochet(
      "evt_1",
      "customer.subscription.updated",
      etat({ abonnementPrestataire: "sub_C", periodeFin: LE_9_NOVEMBRE })
    );
    assert.equal(applique.applique, true);

    const lu = await abonnementDeLEntreprise(ctx);
    assert.equal(lu?.periodeFin?.toISOString(), LE_9_NOVEMBRE.toISOString());
  });

  await test("LE MÊME ÉVÉNEMENT REJOUÉ ne change plus rien", async () => {
    // Le prestataire répète tant qu'il n'a pas reçu de 200 : sans cette
    // garde, un seul paiement prolongerait trois fois la période.
    const ctx = await contexte("Rejouée");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_D" }));

    const premier = await appliquerDepuisLeCrochet(
      "evt_2",
      "invoice.paid",
      etat({ abonnementPrestataire: "sub_D", periodeFin: LE_9_NOVEMBRE })
    );
    const second = await appliquerDepuisLeCrochet(
      "evt_2",
      "invoice.paid",
      etat({ abonnementPrestataire: "sub_D", periodeFin: new Date("2027-01-01T00:00:00Z") })
    );

    assert.equal(premier.applique, true, "le premier passage n'a rien fait");
    assert.equal(second.applique, false, "le rejeu a été traité une seconde fois");

    const lu = await abonnementDeLEntreprise(ctx);
    assert.equal(
      lu?.periodeFin?.toISOString(),
      LE_9_NOVEMBRE.toISOString(),
      "le rejeu a repoussé la période payée"
    );
  });

  await test("UN ABONNEMENT INCONNU n'en crée aucun, et ne touche à rien", async () => {
    const ctx = await contexte("Intacte");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_E", formule: "artisan" }));

    const applique = await appliquerDepuisLeCrochet(
      "evt_3",
      "customer.subscription.updated",
      etat({ abonnementPrestataire: "sub_INVENTE", formule: "illimite" })
    );
    assert.equal(applique.applique, false);

    const lu = await abonnementDeLEntreprise(ctx);
    assert.equal(lu?.formule, "artisan", "un identifiant inconnu a modifié un abonnement voisin");

    // **Rien n'a été CRÉÉ non plus.** Sans cette ligne, un crochet qui
    // insérerait une ligne pour un identifiant inconnu passerait inaperçu :
    // l'abonnement d'origine, lui, serait bien resté « artisan ».
    assert.equal(await compterAbonnements(ctx.entrepriseId), 1, "une ligne d'abonnement est apparue");
  });

  await test("le crochet n'atteint QUE l'abonnement nommé — pas celui du voisin", async () => {
    const a = await contexte("Voisine A");
    const b = await contexte("Voisine B");
    await enregistrerLAbonnement(a, etat({ abonnementPrestataire: "sub_F", formule: "artisan" }));
    await enregistrerLAbonnement(b, etat({ abonnementPrestataire: "sub_G", formule: "artisan" }));

    await appliquerDepuisLeCrochet(
      "evt_4",
      "customer.subscription.updated",
      etat({ abonnementPrestataire: "sub_F", formule: "illimite" })
    );

    assert.equal((await abonnementDeLEntreprise(a))?.formule, "illimite", "l'abonnement visé n'a pas bougé");
    assert.equal((await abonnementDeLEntreprise(b))?.formule, "artisan", "l'abonnement du voisin a été modifié");
  });

  await test("une résiliation venue du guichet se lit dans Atlas", async () => {
    const ctx = await contexte("Résiliée");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_H" }));
    await appliquerDepuisLeCrochet(
      "evt_5",
      "customer.subscription.updated",
      etat({ abonnementPrestataire: "sub_H", annulationDemandee: true })
    );
    assert.equal((await abonnementDeLEntreprise(ctx))?.annulationDemandee, true);
  });

  // ─────────────────────────────────────────────────────────────────────────
  console.log("\n── Stripe arrête seul l'abonnement : le compte se ferme (1er décembre 2026) ──\n");

  async function fermeture(entrepriseId: string) {
    const r = await sousSonContexte(pool, entrepriseId, (c) =>
      c.query<{ fermeture_le: Date | null; factures_au_depart: string | null }>(
        "SELECT fermeture_le, factures_au_depart FROM entreprises WHERE id = $1",
        [entrepriseId]
      )
    );
    assert.ok(r.rows[0], "entreprise introuvable sous son contexte : rien n'a été éprouvé");
    return r.rows[0];
  }

  await test("ANNULÉ PAR LE PRESTATAIRE, sans geste du patron : la fermeture se pose, sans réponse (on garde)", async () => {
    const ctx = await contexte("Arrêtée par Stripe");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_STOP" }));
    assert.equal((await fermeture(ctx.entrepriseId)).fermeture_le, null, "le compte était déjà fermé : le contrôle ne prouverait rien");
    await appliquerDepuisLeCrochet("evt_stop", "customer.subscription.deleted", etat({ abonnementPrestataire: "sub_STOP", statut: "resilie" }));
    const f = await fermeture(ctx.entrepriseId);
    assert.ok(f.fermeture_le, "l'abonnement arrêté par le prestataire n'a pas fermé le compte");
    assert.equal(f.factures_au_depart, null, "une réponse a été inventée à sa place");
  });

  await test("une fermeture qu'il a déjà demandée, avec SA réponse, ne bouge pas quand Stripe confirme la fin", async () => {
    const ctx = await contexte("Résiliée par lui");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_LUI" }));
    const sienne = new Date("2026-12-18T00:00:00Z");
    await sousSonContexte(pool, ctx.entrepriseId, (c) =>
      c.query(
        `UPDATE entreprises SET fermeture_demandee_le = now(), fermeture_le = $2,
          factures_au_depart = 'effacer', factures_au_depart_le = now(), factures_au_depart_phrase = 'Les effacer'
          WHERE id = $1`,
        [ctx.entrepriseId, sienne]
      )
    );
    await appliquerDepuisLeCrochet("evt_lui", "customer.subscription.deleted", etat({ abonnementPrestataire: "sub_LUI", statut: "resilie" }));
    const f = await fermeture(ctx.entrepriseId);
    assert.equal(new Date(f.fermeture_le!).toISOString(), sienne.toISOString(), "sa date de fermeture a été écrasée");
    assert.equal(f.factures_au_depart, "effacer", "sa réponse a été écrasée");
  });

  await test("un impayé ne ferme rien : il se règle encore", async () => {
    const ctx = await contexte("Impayée");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_IMP" }));
    await appliquerDepuisLeCrochet("evt_imp", "customer.subscription.updated", etat({ abonnementPrestataire: "sub_IMP", statut: "impaye" }));
    assert.equal((await fermeture(ctx.entrepriseId)).fermeture_le, null, "un impayé a fermé le compte");
  });

  await test("arrêté par Stripe, puis repris : le compte se rouvre", async () => {
    const ctx = await contexte("Reprise");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_REP" }));
    await appliquerDepuisLeCrochet("evt_rep1", "customer.subscription.deleted", etat({ abonnementPrestataire: "sub_REP", statut: "resilie" }));
    assert.ok((await fermeture(ctx.entrepriseId)).fermeture_le, "le compte ne s'est pas fermé : le contrôle ne prouverait rien");
    await appliquerDepuisLeCrochet("evt_rep2", "customer.subscription.updated", etat({ abonnementPrestataire: "sub_REP", statut: "actif" }));
    assert.equal((await fermeture(ctx.entrepriseId)).fermeture_le, null, "la reprise n'a pas rouvert le compte");
  });

  // ─────────────────────────────────────────────────────────────────────────
  console.log("\n── La descente confirmée, le jour où elle prend effet ──\n");

  // Sa décision du 23 novembre 2026 : passer d'Entreprise à Artisan avec
  // d'autres personnes aux devis prévient que leurs comptes seront supprimés,
  // et ils le sont à l'échéance, par le crochet. Ces trois cas tiennent qu'il
  // ne le fait QUE pour une descente notée par lui, et jamais au-delà.
  async function entrepriseAvecDeux(nom: string, sub: string): Promise<Ctx> {
    const ctx = await contexte(nom);
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: sub, formule: "entreprise" }));
    for (let i = 0; i < 2; i++) {
      const r = await donnerUnAcces(ctx, {
        nom: `Facturation ${i}`,
        email: `descente-${sub}-${i}-${Date.now()}@t.test`,
        motDePasse: "motdepasse-douze",
        confirmation: "motdepasse-douze",
        role: "facturation",
      });
      assert.equal(r.ok, true, `l'accès ${i} a été refusé`);
    }
    assert.equal(await compterLesFabricants(ctx), 3);
    return ctx;
  }

  await test("LA DESCENTE CONFIRMÉE retire les accès en trop, et le patron reste", async () => {
    const ctx = await entrepriseAvecDeux("Descendue", "sub_D1");
    await noterLeChangementPrevu(ctx, { formule: "artisan", periodicite: "mensuelle", modules: [] });
    const r = await appliquerDepuisLeCrochet(
      "evt_d1",
      "customer.subscription.updated",
      etat({ abonnementPrestataire: "sub_D1", formule: "artisan", periodeFin: LE_9_NOVEMBRE, changementPrevu: true })
    );
    assert.equal(r.applique, true);
    assert.equal(r.comptesRetires, 2, "les deux autres accès sont restés");
    assert.equal(await compterLesFabricants(ctx), 1);
    const restants = await listerAcces(ctx);
    assert.deepEqual(restants.map((a) => a.role), ["proprietaire"], "le patron a perdu son accès");
    assert.equal((await abonnementDeLEntreprise(ctx))?.formule, "artisan");
  });

  await test("SANS DESCENTE NOTÉE, une formule plus petite ne retire personne", async () => {
    // Un retour de paiement, un premier abonnement, une formule mal lue :
    // aucun ne doit pouvoir couper l'accès de quelqu'un.
    const ctx = await entrepriseAvecDeux("Non notée", "sub_D2");
    const r = await appliquerDepuisLeCrochet(
      "evt_d2",
      "customer.subscription.updated",
      etat({ abonnementPrestataire: "sub_D2", formule: "artisan" })
    );
    assert.equal(r.comptesRetires, 0);
    assert.equal(await compterLesFabricants(ctx), 3, "des accès ont été retirés sans descente confirmée");
  });

  await test("le calendrier retiré chez le prestataire, la descente prévue s'oublie", async () => {
    const ctx = await entrepriseAvecDeux("Gardée", "sub_D3");
    await noterLeChangementPrevu(ctx, { formule: "artisan", periodicite: "mensuelle", modules: [] });
    await appliquerDepuisLeCrochet(
      "evt_d3",
      "customer.subscription.updated",
      etat({ abonnementPrestataire: "sub_D3", formule: "entreprise", changementPrevu: false })
    );
    const lu = await abonnementDeLEntreprise(ctx);
    assert.equal(lu?.formulePrevue, null, "la descente prévue est restée sans calendrier");
    assert.equal(await compterLesFabricants(ctx), 3);
  });

  // ─────────────────────────────────────────────────────────────────────────
  console.log("\n── Le plafond : qui compte, et qui ne compte pas ──\n");

  await test("le patron seul compte pour une personne qui fabrique", async () => {
    const ctx = await contexte("Solo");
    assert.equal(await compterLesFabricants(ctx), 1);
  });

  await test("LES SALARIÉS NE COMPTENT PAS — sa correction du 9 septembre, hors Artisan", async () => {
    const ctx = await contexte("Huit gars");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_huit", formule: "entreprise" }));
    for (let i = 0; i < 4; i++) {
      const r = await donnerUnAcces(ctx, {
        nom: `Salarié ${i}`,
        email: `salarie-${i}-${Date.now()}@t.test`,
        motDePasse: "motdepasse-douze",
        confirmation: "motdepasse-douze",
        role: "salarie",
      });
      assert.equal(r.ok, true, `le salarié ${i} a été refusé`);
    }
    assert.equal(await compterLesFabricants(ctx), 1, "les salariés sont entrés dans le compte");
    assert.deepEqual(await compterLEquipe(ctx), { comptes: 5, fabricants: 1, salaries: 4 });
  });

  // **Artisan, c'est lui seul** — sa règle du 18 novembre 2026. Le salarié est
  // refusé comme le commercial, et la phrase renvoie à Entreprise.
  await test("ARTISAN : UN SEUL ACCÈS — un salarié est refusé, et aucun compte orphelin ne reste", async () => {
    const ctx = await contexte("Seul");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_seul", formule: "artisan" }));
    for (const role of ["salarie", "commercial", "facturation", "proprietaire"] as const) {
      const email = `seul-${role}-${Date.now()}@t.test`;
      const r = await donnerUnAcces(ctx, { nom: role, email, motDePasse: "motdepasse-douze", confirmation: "motdepasse-douze", role });
      assert.equal(r.ok, false, `un ${role} est entré sur Artisan`);
      if (!r.ok) assert.equal(r.refus, "artisan-seul");
      const { rows } = await pool.query<{ n: string }>(`SELECT count(*)::text AS n FROM users WHERE email = $1`, [email]);
      assert.equal(rows[0].n, "0", "un compte a été créé alors que l'accès était refusé");
    }
    assert.deepEqual(await compterLEquipe(ctx), { comptes: 1, fabricants: 1, salaries: 0 });
  });

  await test("les modules s'écrivent et se relisent, et le crochet les change", async () => {
    const ctx = await contexte("Avec les outils");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_outils", formule: "artisan", modules: ["paysage"] }));
    assert.deepEqual((await abonnementDeLEntreprise(ctx))?.modules, ["paysage"]);
    await appliquerDepuisLeCrochet("evt_outils", "customer.subscription.updated", etat({ abonnementPrestataire: "sub_outils", formule: "artisan", modules: [] }));
    assert.deepEqual((await abonnementDeLEntreprise(ctx))?.modules, []);
  });

  await test("SANS ABONNEMENT, rien n'est plafonné — l'application ne se ferme pas", async () => {
    // C'est la règle qui empêche ce lot de couper Atlas aux artisans qui s'en
    // servent déjà, avant que la moindre offre existe.
    const ctx = await contexte("Sans offre");
    for (let i = 0; i < 6; i++) {
      const r = await donnerUnAcces(ctx, {
        nom: `Commercial ${i}`,
        email: `libre-${i}-${Date.now()}@t.test`,
        motDePasse: "motdepasse-douze",
        confirmation: "motdepasse-douze",
        role: "commercial",
      });
      assert.equal(r.ok, true, `le commercial ${i} a été refusé sans abonnement`);
    }
    assert.equal(await compterLesFabricants(ctx), 7);
  });

  await test("EN « ENTREPRISE », LA SIXIÈME PERSONNE AUX DEVIS EST REFUSÉE", async () => {
    const ctx = await contexte("Plafonnée");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_P", formule: "entreprise" }));

    // Le patron compte déjà pour un : il reste quatre places.
    for (let i = 0; i < 4; i++) {
      const r = await donnerUnAcces(ctx, {
        nom: `Commercial ${i}`,
        email: `plafond-${i}-${Date.now()}@t.test`,
        motDePasse: "motdepasse-douze",
        confirmation: "motdepasse-douze",
        role: "commercial",
      });
      assert.equal(r.ok, true, `le commercial ${i} a été refusé alors qu'il reste de la place`);
    }
    assert.equal(await compterLesFabricants(ctx), 5);

    const sixieme = await donnerUnAcces(ctx, {
      nom: "Le sixième",
      email: `sixieme-${Date.now()}@t.test`,
      motDePasse: "motdepasse-douze",
      confirmation: "motdepasse-douze",
      role: "salarie",
    });
    assert.equal(sixieme.ok, true, "un SALARIÉ de plus a été refusé : il ne devrait jamais compter");

    const septieme = await donnerUnAcces(ctx, {
      nom: "Le commercial de trop",
      email: `trop-${Date.now()}@t.test`,
      motDePasse: "motdepasse-douze",
      confirmation: "motdepasse-douze",
      role: "commercial",
    });
    assert.equal(septieme.ok, false, "la sixième personne aux devis est passée");
    if (!septieme.ok) assert.equal(septieme.refus, "plafond-atteint");
  });

  await test("AUCUN COMPTE ORPHELIN quand le plafond refuse", async () => {
    // Créer le compte puis refuser l'adhésion laisserait une adresse « déjà
    // prise » que le patron ne pourrait plus réemployer.
    const ctx = await contexte("Sans orphelin");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_O", formule: "artisan" }));

    const email = `orphelin-${Date.now()}@t.test`;
    const refus = await donnerUnAcces(ctx, {
      nom: "Refusé",
      email,
      motDePasse: "motdepasse-douze",
      confirmation: "motdepasse-douze",
      role: "commercial",
    });
    assert.equal(refus.ok, false);

    const { rows } = await pool.query<{ n: string }>(`SELECT count(*)::text AS n FROM users WHERE email = $1`, [
      email,
    ]);
    assert.equal(rows[0].n, "0", "un compte a été créé alors que l'accès était refusé");
  });

  await test("PROMOUVOIR UN SALARIÉ le fait entrer dans le plafond — la porte de côté", async () => {
    // C'est par là qu'on franchirait le plafond sans s'en apercevoir :
    // personne ne s'ajoute, un rôle change.
    const ctx = await contexte("Promotion");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_Q", formule: "entreprise" }));
    for (let i = 0; i < 4; i++) {
      const plein = await donnerUnAcces(ctx, {
        nom: `Commercial ${i}`,
        email: `promotion-${i}-${Date.now()}@t.test`,
        motDePasse: "motdepasse-douze",
        confirmation: "motdepasse-douze",
        role: "commercial",
      });
      assert.equal(plein.ok, true);
    }

    const ajout = await donnerUnAcces(ctx, {
      nom: "Un gars",
      email: `promu-${Date.now()}@t.test`,
      motDePasse: "motdepasse-douze",
      confirmation: "motdepasse-douze",
      role: "salarie",
    });
    assert.equal(ajout.ok, true);

    const liste = await listerAcces(ctx);
    const gars = liste.find((l) => l.role === "salarie");
    assert.ok(gars, "le salarié ajouté est introuvable");

    const promotion = await changerLeRole(ctx, gars.id, "commercial");
    assert.equal(promotion.ok, false, "le salarié est devenu commercial malgré le plafond d'« Entreprise »");
    if (!promotion.ok) assert.equal(promotion.refus, "plafond-atteint");

    // Et l'inverse reste possible : redescendre ne consomme aucune place.
    const retour = await changerLeRole(ctx, gars.id, "salarie");
    assert.equal(retour.ok, true, "on ne peut plus remettre quelqu'un salarié");
  });

  console.log("\n── Les trois formules, jusqu'au compte de trop ──\n");

  // Sa demande du 27 septembre 2026 : *« simule 5 comptes sur l'abonnement
  // entreprise, puis 6, voir si ça ferme l'accès ; pareil pour les deux
  // autres »*, après avoir appris qu'une entreprise peut avoir deux patrons.
  // La suite d'au-dessus ne remplissait « Entreprise » qu'avec des
  // commerciaux : un SECOND PATRON et la facturation n'y entraient jamais,
  // alors que ce sont eux qu'il va ajouter.
  const ROLES_QUI_FABRIQUENT = ["proprietaire", "facturation", "commercial"] as const;
  let rang = 0;
  const ajouter = (ctx: Ctx, role: (typeof ROLES_QUI_FABRIQUENT)[number] | "salarie") =>
    donnerUnAcces(ctx, {
      nom: `Compte ${++rang}`,
      email: `formule-${rang}-${Date.now()}@t.test`,
      motDePasse: "motdepasse-douze",
      confirmation: "motdepasse-douze",
      role,
    });

  for (const [code, plafond] of [["entreprise", 5]] as const) {
    await test(`« ${code} » : ${plafond} compte(s) aux devis passent, le suivant est refusé QUEL QUE SOIT son rôle`, async () => {
      const ctx = await contexte(`Formule ${code}`);
      await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: `sub_F_${code}`, formule: code }));

      // Le créateur est déjà patron : il occupe la première place. On remplit
      // le reste en faisant tourner les rôles, un second patron en tête.
      for (let i = 1; i < plafond; i++) {
        const role = ROLES_QUI_FABRIQUENT[(i - 1) % ROLES_QUI_FABRIQUENT.length];
        const r = await ajouter(ctx, role);
        assert.equal(r.ok, true, `le compte ${i + 1} (${role}) a été refusé alors qu'il reste de la place`);
      }
      assert.equal(await compterLesFabricants(ctx), plafond);

      for (const role of ROLES_QUI_FABRIQUENT) {
        const r = await ajouter(ctx, role);
        assert.equal(r.ok, false, `un ${role} de plus est passé au-delà de ${plafond}`);
        if (!r.ok) assert.equal(r.refus, "plafond-atteint");
      }
      assert.equal(await compterLesFabricants(ctx), plafond, "le compte a bougé malgré les refus");

      // Plein n'est pas fermé : un salarié entre toujours, et ne compte pas.
      assert.equal((await ajouter(ctx, "salarie")).ok, true, "un salarié a été refusé sur une formule pleine");

      // La porte de côté, pour un PATRON cette fois.
      const gars = (await listerAcces(ctx)).find((l) => l.role === "salarie");
      assert.ok(gars);
      const promu = await changerLeRole(ctx, gars.id, "proprietaire");
      assert.equal(promu.ok, false, "un salarié est devenu patron au-delà du plafond");
      if (!promu.ok) assert.equal(promu.refus, "plafond-atteint");
    });
  }

  await test("« illimite » : douze comptes aux devis, dont cinq patrons, passent tous", async () => {
    const ctx = await contexte("Formule illimite");
    await enregistrerLAbonnement(ctx, etat({ abonnementPrestataire: "sub_F_illimite", formule: "illimite" }));
    for (let i = 1; i < 12; i++) {
      const role = ROLES_QUI_FABRIQUENT[(i - 1) % ROLES_QUI_FABRIQUENT.length];
      const r = await ajouter(ctx, role);
      assert.equal(r.ok, true, `le compte ${i + 1} (${role}) a été refusé en « Illimité »`);
    }
    assert.equal(await compterLesFabricants(ctx), 12);
    const patrons = (await listerAcces(ctx)).filter((l) => l.role === "proprietaire").length;
    assert.equal(patrons, 5, "les patrons ajoutés ne sont pas tous patrons");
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
