import assert from "node:assert/strict";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "../src/server/db/client";
import { LectureSeuleError, withEntreprise } from "../src/server/db/with-entreprise";
import { abonnements, entreprises } from "../src/server/db/schema";
import { creerSonCompte } from "../src/server/repositories/creation-compte";
import {
  appliquerDepuisLeCrochet,
  enregistrerLAbonnement,
  type EtatVenuDuPrestataire,
} from "../src/server/repositories/abonnements";
import { mettreEnDemeure } from "../src/server/repositories/impayes";
import { nettoyerBase } from "./_test-db";

// ═══════════════════════════════════════════════════════════════════════════
// L'IMPAYÉ EN BASE : MISE EN DEMEURE, PUIS QUINZE JOURS (migration 0210)
// ═══════════════════════════════════════════════════════════════════════════
//
// CGU version 5, articles 12 et 14.5 ; contre-audit du 30 novembre 2026. Par
// les portes qu'emprunte l'appli, sous `atlas_app` et la FORCE RLS :
//   · le crochet qui rapporte un impayé pose `impaye_depuis`, et le garde
//     quand le prestataire le rejoue ;
//   · sans service d'e-mail réel, la mise en demeure NE se pose pas, et rien
//     n'est coupé, même un mois plus tard ;
//   · mis en demeure depuis quinze jours, l'écriture est refusée, la lecture
//     reste ouverte, rien n'est supprimé ;
//   · un paiement réussi efface les deux dates et rouvre tout.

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

async function compte(suffixe: string) {
  const r = await creerSonCompte(
    {
      civilite: "mr",
      prenom: "Lucien",
      nom: "Vidal",
      email: `impaye-${suffixe}-${Date.now()}@essai.local`,
      motDePasse: "trois-mots-tres-courts",
      entreprise: `Jardins Vidal ${suffixe}`,
      forme: "EI",
      tva: "franchise",
    },
    { siretConfirme: false },
    { carteRequise: true }
  );
  assert.ok(r.ok, `le compte n'a pas pu être créé : ${r.ok ? "" : r.refus}`);
  return { utilisateurId: r.utilisateurId, entrepriseId: r.entrepriseId };
}

const etat = (id: string, statut: EtatVenuDuPrestataire["statut"]): EtatVenuDuPrestataire => ({
  formule: "artisan",
  modules: [],
  periodicite: "mensuelle",
  statut,
  periodeFin: new Date(Date.now() + 20 * 24 * 3600 * 1000),
  annulationDemandee: false,
  clientPrestataire: `cus_${id}`,
  abonnementPrestataire: `sub_${id}`,
  changementPrevu: false,
  essaiJusquAu: null,
});

/** Lu sous le contexte de l'entreprise : `abonnements` est sous FORCE RLS. */
async function dates(c: { utilisateurId: string; entrepriseId: string }) {
  const [a] = await withEntreprise(c.utilisateurId, c.entrepriseId, (tx) =>
    tx
      .select({ impayeDepuis: abonnements.impayeDepuis, miseEnDemeureLe: abonnements.miseEnDemeureLe })
      .from(abonnements)
      .where(eq(abonnements.entrepriseId, c.entrepriseId))
  );
  assert.ok(a, "aucun abonnement : rien n'a été éprouvé");
  return a;
}

/** Une écriture ordinaire de l'appli : le nom de l'entreprise. */
async function ecrire(c: { utilisateurId: string; entrepriseId: string }) {
  await withEntreprise(c.utilisateurId, c.entrepriseId, (tx) =>
    tx.update(entreprises).set({ nom: "Jardins Vidal, repris" }).where(eq(entreprises.id, c.entrepriseId))
  );
}

/** Pose la mise en demeure à une date donnée, comme l'aurait fait un envoi réel. */
async function misEnDemeureIlYA(c: { entrepriseId: string }, jours: number) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${c.entrepriseId}, true)`);
    await tx
      .update(abonnements)
      .set({ miseEnDemeureLe: new Date(Date.now() - jours * 24 * 3600 * 1000) })
      .where(eq(abonnements.entrepriseId, c.entrepriseId));
  });
}

async function main() {
  await nettoyerBase();
  process.env.COURRIEL_PROVIDER = "dev";

  await test("le crochet d'un impayé pose son premier jour, et le garde quand il est rejoué", async () => {
    const c = await compte("a");
    await enregistrerLAbonnement(c, etat("a", "actif"));
    await appliquerDepuisLeCrochet("evt_a1", "customer.subscription.updated", etat("a", "impaye"));
    const premier = (await dates(c)).impayeDepuis;
    assert.ok(premier, "l'impayé n'a pas de date");
    await appliquerDepuisLeCrochet("evt_a2", "customer.subscription.updated", etat("a", "impaye"));
    assert.equal((await dates(c)).impayeDepuis?.getTime(), premier.getTime(), "la date a avancé avec la relance");
  });

  await test("sans service d'e-mail réel, aucune mise en demeure, et rien n'est coupé", async () => {
    const c = await compte("b");
    await enregistrerLAbonnement(c, etat("b", "actif"));
    await appliquerDepuisLeCrochet("evt_b1", "customer.subscription.updated", etat("b", "impaye"));
    assert.equal(await mettreEnDemeure(c.entrepriseId), false);
    assert.equal((await dates(c)).miseEnDemeureLe, null, "une mise en demeure jamais partie a été posée");
    await ecrire(c);
  });

  await test("mis en demeure depuis quatorze jours : tout reste ouvert", async () => {
    const c = await compte("c");
    await enregistrerLAbonnement(c, etat("c", "actif"));
    await appliquerDepuisLeCrochet("evt_c1", "customer.subscription.updated", etat("c", "impaye"));
    await misEnDemeureIlYA(c, 14);
    await ecrire(c);
  });

  await test("mis en demeure depuis quinze jours : l'écriture est refusée, la lecture reste, rien ne part", async () => {
    const c = await compte("d");
    await enregistrerLAbonnement(c, etat("d", "actif"));
    await appliquerDepuisLeCrochet("evt_d1", "customer.subscription.updated", etat("d", "impaye"));
    await misEnDemeureIlYA(c, 16);
    await assert.rejects(() => ecrire(c), (e: unknown) => e instanceof LectureSeuleError);
    const [e] = await withEntreprise(c.utilisateurId, c.entrepriseId, (tx) =>
      tx.select({ nom: entreprises.nom }).from(entreprises).where(eq(entreprises.id, c.entrepriseId))
    );
    assert.ok(e?.nom, "la lecture a été refusée");
  });

  await test("un paiement réussi efface les deux dates et rouvre l'écriture", async () => {
    const c = await compte("e");
    await enregistrerLAbonnement(c, etat("e", "actif"));
    await appliquerDepuisLeCrochet("evt_e1", "customer.subscription.updated", etat("e", "impaye"));
    await misEnDemeureIlYA(c, 16);
    await appliquerDepuisLeCrochet("evt_e2", "customer.subscription.updated", etat("e", "actif"));
    assert.deepEqual(await dates(c), { impayeDepuis: null, miseEnDemeureLe: null });
    await ecrire(c);
  });

  console.log(`\n${passed} réussi(s), ${failed} échec(s)`);
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
