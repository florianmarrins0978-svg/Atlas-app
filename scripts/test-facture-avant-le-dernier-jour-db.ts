import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import { devisParti } from "./_facture-d-acompte";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import { creerFactureSansDevis, emettreFacture, listerChantiersTermines, majDateTravauxFacture, terminerChantier } from "../src/server/repositories/factures";
import { chargerFicheChantierPourPdf } from "../src/server/repositories/fiche-chantier-pdf";
import { ecrireReglagesRappels, rappelsEnCours } from "../src/server/repositories/rappels";
import { chargerFicheClient } from "../src/server/repositories/fiche-client";
import { estAuCalendrier } from "../src/lib/onglet-chantier";
import { jourIso } from "../src/lib/jour";
import { lendemain } from "../src/lib/dates-du-mois";
import type { Ctx } from "../src/server/repositories/context";

/**
 * LA FACTURE OUVERTE AVANT LE DERNIER JOUR — sa 2 du 28 décembre 2026
 * (*« Je confirme la 2 »*, devant `appli/soignee/facture-avant-le-dernier-jour.html`).
 *
 * Un chantier de quatre jours, sa facture ouverte au jour 1 pour la facture
 * d'acompte : elle ne le termine plus. Il reste au planning jusqu'à son dernier
 * jour, sa facture propose ce dernier jour ; envoyée plus tôt, elle le termine
 * et la date à venir devient celle de l'envoi ; le rappel « Chantier fini, pas
 * facturé » compte depuis la fin de son dernier jour. Par le dépôt, sous
 * `atlas_app`, donc sous la RLS ; l'heure se passe aux fonctions, le serveur ne
 * se règle pas sur un autre jour.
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

/** Un jour civil plus `n` jours : la règle du calendrier (`lendemain`), pas une coupe à soi. */
function plus(jour: string, n: number): string {
  let j = jour;
  for (let k = 0; k < n; k++) j = lendemain(j);
  return j;
}

/** Midi à Paris ce jour-là, à l'heure près : ce que `jourIso` relit comme ce jour. */
const aMidi = (jour: string) => new Date(`${jour}T11:00:00Z`);

/** Le premier lundi à au moins une semaine d'ici : quatre jours sans week-end. */
function lundiQuiVient(): string {
  let j = plus(jourIso(new Date()), 7);
  while (new Date(`${j}T12:00:00Z`).getUTCDay() !== 1) j = plus(j, 1);
  return j;
}

async function main() {
  await nettoyerBase();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Atelier Démo" },
    { email: `avant-le-dernier-jour-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };

  const LUNDI = lundiQuiVient();
  /** Un chantier de quatre jours posé lundi ; son dernier jour lu sur ses demi-journées posées. */
  async function quatreJours(nom: string) {
    const { chantierId, clientId } = await devisParti(ctx, { nom, civilite: "mr", adresse: "14 rue des Chênes, 44300 Nantes" }, { dureeDemiJournees: 8 });
    await chantiersRepo.planifierChantier(ctx, chantierId, LUNDI, { demi: "matin" });
    const [l] = await lire<{ dernier: string; n: number }>(
      ctx,
      "SELECT max(jour)::text AS dernier, count(*)::int AS n FROM creneaux_chantier WHERE chantier_id = $1",
      [chantierId]
    );
    assert.equal(l?.n, 8, `le chantier n'est pas posé sur huit demi-journées (${l?.n}) : le montage ne mesure rien`);
    assert.ok(l.dernier > LUNDI, "le dernier jour n'est pas après le premier");
    return { chantierId, clientId, dernier: l.dernier };
  }
  const jalons = async (chantierId: string) => {
    const [c] = await lire<{ termine: string | null; envoyee: string | null }>(
      ctx,
      "SELECT termine_at::text AS termine, facture_envoyee_at::text AS envoyee FROM chantiers WHERE id = $1",
      [chantierId]
    );
    return c;
  };
  // **Ce que ses deux écrans lisent, et la règle qui y décide** : la liste du
  // planning passée au tamis du calendrier (`estAuCalendrier`, comme
  // `PlanningClient`), et la liste de Terminés telle que son écran la charge.
  // Recalculer l'onglet sur les colonnes brutes ne prouverait rien de l'écran.
  const auPlanning = async (chantierId: string, aujourdHui: string) => {
    const c = (await chantiersRepo.listerChantiersPourPlanning(ctx)).find((l) => l.id === chantierId);
    return c !== undefined && estAuCalendrier(c, aujourdHui, aMidi(aujourdHui));
  };
  const dansTermines = async (chantierId: string, aujourdHui: string) =>
    (await listerChantiersTermines(ctx, aujourdHui)).some((l) => l.id === chantierId);
  const dateDesTravaux = async (factureId: string) => {
    const [f] = await lire<{ jour: string | null }>(ctx, "SELECT date_travaux::text AS jour FROM factures WHERE id = $1", [factureId]);
    return f?.jour ?? null;
  };

  console.log("\n=== Ouverte au jour 1 ===\n");
  const garnier = await quatreJours("Mme Garnier");
  const facture = await terminerChantier(ctx, garnier.chantierId, aMidi(LUNDI));

  await essai("ouverte au jour 1, la facture ne termine plus le chantier", async () => {
    const j = await jalons(garnier.chantierId);
    assert.equal(j?.termine, null, `le chantier est déclaré terminé le ${j?.termine}`);
  });

  await essai("il reste au planning jusqu'à son dernier jour, et passe dans Terminés le lendemain", async () => {
    for (const jour of [LUNDI, garnier.dernier]) {
      assert.equal(await auPlanning(garnier.chantierId, jour), true, `le ${jour}, le planning ne le peint plus`);
      assert.equal(await dansTermines(garnier.chantierId, jour), false, `le ${jour}, il est déjà dans Terminés`);
    }
    assert.equal(await dansTermines(garnier.chantierId, plus(garnier.dernier, 1)), true, "le lendemain de son dernier jour, il n'est pas dans Terminés");
  });

  await essai("sa facture propose son dernier jour comme date des travaux", async () => {
    assert.equal(await dateDesTravaux(facture.id), garnier.dernier);
  });

  await essai("« Créer une facture » par son nom la redonne, sans la refaire ni le terminer", async () => {
    const encore = await terminerChantier(ctx, garnier.chantierId, aMidi(plus(LUNDI, 1)));
    assert.equal(encore.id, facture.id);
    assert.equal((await jalons(garnier.chantierId))?.termine, null);
  });

  console.log("\n=== Le rappel « Chantier fini, pas facturé » ===\n");
  await ecrireReglagesRappels(ctx, { chantierNonFactureJours: 3 });
  const nonFacture = async (quand: Date) =>
    (await rappelsEnCours(ctx, quand)).filter((r) => r.genre === "chantier-non-facture" && r.chantierId === garnier.chantierId);

  await essai("le chantier en cours ne se rappelle pas, même trois jours après sa facture ouverte", async () => {
    assert.deepEqual(await nonFacture(aMidi(garnier.dernier)), []);
  });

  await essai("il se compte depuis la fin de son dernier jour : pas avant trois jours pleins", async () => {
    assert.deepEqual(await nonFacture(aMidi(plus(garnier.dernier, 2))), []);
    const r = await nonFacture(aMidi(plus(garnier.dernier, 4)));
    assert.equal(r.length, 1, `${r.length} rappel(s) quatre jours après le dernier jour`);
    assert.equal(jourIso(r[0].depuis), plus(garnier.dernier, 1), "le rappel ne compte pas depuis le lendemain du dernier jour");
  });

  console.log("\n=== La dernière prestation de sa fiche ===\n");

  await essai("en cours, il n'est pas la dernière prestation de sa cliente ; son dernier jour passé, il l'est", async () => {
    assert.equal((await chargerFicheClient(ctx, garnier.clientId, aMidi(garnier.dernier)))?.derniere ?? null, null);
    const apres = await chargerFicheClient(ctx, garnier.clientId, aMidi(plus(garnier.dernier, 1)));
    assert.equal(apres?.derniere?.id, garnier.chantierId, "son dernier jour passé, sa facture qui attend, il n'est pas la dernière prestation");
  });

  console.log("\n=== Envoyée avant son dernier jour ===\n");
  const mercredi = plus(LUNDI, 2);
  const emise = await emettreFacture(ctx, facture.id, aMidi(mercredi));

  await essai("envoyée mercredi, sa date des travaux à venir devient le jour de l'envoi", async () => {
    assert.equal(emise.dateTravaux, mercredi);
    assert.equal(await dateDesTravaux(facture.id), mercredi);
  });

  await essai("l'envoi termine le chantier : Terminés, et plus de rappel", async () => {
    const j = await jalons(garnier.chantierId);
    assert.ok(j?.termine, "l'envoi n'a pas déclaré le chantier terminé");
    assert.ok(j?.envoyee, "le chantier ne sait pas sa facture partie");
    assert.equal(await dansTermines(garnier.chantierId, mercredi), true, "envoyée mercredi, sa facture ne le met pas dans Terminés");
    assert.deepEqual(await nonFacture(aMidi(plus(garnier.dernier, 10))), []);
  });

  console.log("\n=== « Le chantier est réalisé ? », avant son dernier jour ===\n");
  await essai("le dire réalisé le termine, quel que soit le jour : il passe dans Terminés", async () => {
    const c = await quatreJours("Mme Hervé");
    const f = await terminerChantier(ctx, c.chantierId, aMidi(LUNDI), { realise: true });
    assert.ok((await jalons(c.chantierId))?.termine, "dit réalisé au jour 1, il n'est pas terminé");
    assert.equal(await dansTermines(c.chantierId, LUNDI), true, "dit réalisé au jour 1, il n'est pas dans Terminés");
    assert.equal(await dateDesTravaux(f.id), LUNDI, "dit réalisé au jour 1, sa facture dit des travaux à venir");
  });
  // La page de sa facture ne pose la question que sans facture (`FactureClient.tsx`, `if (!initialFacture)`) :
  // ce cas est celui d'une page restée ouverte pendant que sa facture naissait par son nom.
  await essai("sa facture née par son nom pendant que la question restait ouverte, le dire réalisé le termine aussi", async () => {
    const c = await quatreJours("M. Pujol");
    const ouverte = await terminerChantier(ctx, c.chantierId, aMidi(LUNDI));
    assert.equal((await jalons(c.chantierId))?.termine, null);
    const encore = await terminerChantier(ctx, c.chantierId, aMidi(plus(LUNDI, 1)), { realise: true });
    assert.equal(encore.id, ouverte.id, "une seconde facture est née");
    assert.ok((await jalons(c.chantierId))?.termine, "dit réalisé, sa facture déjà ouverte, il n'est pas terminé");
    assert.equal(await dateDesTravaux(ouverte.id), plus(LUNDI, 1), "dit réalisé mardi, sa facture garde des travaux à venir");
  });

  console.log("\n=== Ses jours bougent, sa facture ouverte ===\n");
  await essai("ses jours déplacés, la date des travaux de son brouillon les suit ; une date qu'il a choisie reste", async () => {
    const c = await quatreJours("Mme Lemoine");
    const f = await terminerChantier(ctx, c.chantierId, aMidi(LUNDI));
    assert.equal(await dateDesTravaux(f.id), c.dernier);
    await chantiersRepo.planifierChantier(ctx, c.chantierId, plus(LUNDI, 7), { demi: "matin" });
    const [l] = await lire<{ dernier: string }>(ctx, "SELECT max(jour)::text AS dernier FROM creneaux_chantier WHERE chantier_id = $1", [c.chantierId]);
    assert.ok(l && l.dernier > c.dernier, `le chantier n'a pas bougé (${l?.dernier}) : le montage ne mesure rien`);
    assert.equal(await dateDesTravaux(f.id), l.dernier, "ses jours ont bougé, sa facture garde l'ancien dernier jour");
    const choisie = plus(LUNDI, 2);
    const m = await majDateTravauxFacture(ctx, f.id, choisie);
    assert.equal(m.ok, true);
    await chantiersRepo.planifierChantier(ctx, c.chantierId, LUNDI, { demi: "matin" });
    assert.equal(await dateDesTravaux(f.id), choisie, "la date qu'il a choisie a suivi ses jours");
  });

  console.log("\n=== Sa fiche chantier, envoyée plus tard ===\n");
  await essai("déclaré fini après son dernier jour, la fiche chantier dit son dernier jour, pas celui de l'envoi", async () => {
    const c = await quatreJours("M. Caradec");
    await terminerChantier(ctx, c.chantierId, aMidi(LUNDI));
    // Sa facture partie six jours après son dernier jour : l'envoi pose la fin ce jour-là.
    await lire(ctx, "UPDATE chantiers SET termine_at = $2::timestamptz WHERE id = $1", [c.chantierId, `${plus(c.dernier, 6)}T10:00:00Z`]);
    assert.equal((await chargerFicheChantierPourPdf(ctx, c.chantierId))?.jour, c.dernier);
    // Dit fini avant, c'est ce jour-là.
    await lire(ctx, "UPDATE chantiers SET termine_at = $2::timestamptz WHERE id = $1", [c.chantierId, `${plus(LUNDI, 1)}T10:00:00Z`]);
    assert.equal((await chargerFicheChantierPourPdf(ctx, c.chantierId))?.jour, plus(LUNDI, 1));
  });

  console.log("\n=== Ouverte le dernier jour, ou après ===\n");
  await essai("ouverte le dernier jour, elle le termine comme avant", async () => {
    const c = await quatreJours("M. Lebrun");
    const f = await terminerChantier(ctx, c.chantierId, aMidi(c.dernier));
    assert.ok((await jalons(c.chantierId))?.termine, "ouverte le dernier jour, elle ne le termine pas");
    assert.equal(await dateDesTravaux(f.id), c.dernier);
  });

  await essai("ouverte après, elle le termine, et sa date reste le dernier jour", async () => {
    const c = await quatreJours("M. Perrin");
    const f = await terminerChantier(ctx, c.chantierId, aMidi(plus(c.dernier, 3)));
    assert.ok((await jalons(c.chantierId))?.termine);
    assert.equal(await dateDesTravaux(f.id), c.dernier);
    const emiseApres = await emettreFacture(ctx, f.id, aMidi(plus(c.dernier, 3)));
    assert.equal(emiseApres.dateTravaux, c.dernier, "une date passée ne bouge pas à l'envoi");
  });

  await essai("sans jour posé, la facture directe termine le chantier, datée du jour", async () => {
    const client = await clientsRepo.creerClient(ctx, { nom: "M. Roux", civilite: "mr", telephone: "0698765432" });
    const c = await chantiersRepo.creerChantier(ctx, { nom: "Dépannage", clientId: client.id });
    const aujourdHui = jourIso(new Date());
    const f = await creerFactureSansDevis(ctx, c.id, aMidi(aujourdHui));
    assert.ok((await jalons(c.id))?.termine, "la facture directe ne termine plus le chantier sans date");
    assert.equal(await dateDesTravaux(f.id), aujourdHui);
  });

  await pool.end();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} La facture ouverte avant le dernier jour, en base — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
