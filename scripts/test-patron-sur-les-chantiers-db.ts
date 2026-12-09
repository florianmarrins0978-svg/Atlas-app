// LE PATRON SUR LES CHANTIERS — en base, par les portes que l'écran emprunte.
//
// **Sa demande du 7 décembre 2026** (planche `appli/soignee/case-patron.html`,
// « La planche me va ») : son collègue, qui part lui-même sur ses chantiers,
// n'avait aucune case pour se cocher et s'était ajouté comme salarié. La règle
// pure est éprouvée dans `test-equipes.ts` ; ici on vérifie que la base la
// SUIT : la coche sans salarié (migration 0216), le refus quand le réglage est
// éteint, l'occupation qui le compte, et l'interrupteur qui retire ses coches.

import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import { mettreEnRegle } from "./_entreprise-en-regle";
import { creerEntreprise, mettreAJourEntreprise } from "../src/server/repositories/entreprises";
import {
  creerChantier,
  planifierChantier,
  basculerEquipeDuChantier,
  listerChantiersPourPlanning,
} from "../src/server/repositories/chantiers";
import { nommerEquipe, nommerLePatron, poserPatronSurLesChantiers } from "../src/server/repositories/equipes";
import { contexteDuChantier } from "../src/server/repositories/fiches-securite";
import { chargerFicheChantierPourPdf } from "../src/server/repositories/fiche-chantier-pdf";
import { donnerUnAcces, listerAcces, patronDans } from "../src/server/repositories/membres-entreprise";
import { contextePlanning } from "../src/server/contexte-planning";
import { withEntreprise } from "../src/server/db/with-entreprise";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import { preparerEnvoi } from "../src/server/repositories/preparation-envoi";
import { RANG_DU_PATRON, nomDeLaCoche } from "../src/lib/equipes";
import { equipesDuJour } from "../src/lib/equipes-par-jour";

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

/** Un lundi loin devant : le planning ne relit pas les jours trop anciens. */
const LUNDI = "2027-03-15";
const AVANT = new Date("2027-03-01T09:00:00Z");
const KARIM = 1;
const LUCAS = 2;

type Ctx = { utilisateurId: string; entrepriseId: string };

async function monter(patron: boolean) {
  await nettoyerBase();
  const { entreprise, utilisateurId } = await creerEntreprise(
    { nom: "Essai patron" },
    { email: `pc-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Thomas Leroy" }
  );
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  await mettreEnRegle(ctx);
  await mettreAJourEntreprise(ctx, { nombreEquipes: 2, nombreSalaries: 2 });
  if (patron) assert.equal(await poserPatronSurLesChantiers(ctx, true), true, "le réglage ne s'est pas posé");
  const c = await creerChantier(ctx, { nom: "Reprise de toiture" });
  await planifierChantier(ctx, c.id, LUNDI, { demi: "matin" });
  return { ctx, chantier: c };
}

/** Ce que la base porte vraiment, lu par le rôle de l'application et sous SA RLS. */
async function lignes(ctx: Ctx, chantierId: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT set_config('app.entreprise_id', $1, true)`, [ctx.entrepriseId]);
    const r = await client.query(
      `SELECT d.demi, d.equipe_id, e.rang FROM equipes_du_chantier d
         LEFT JOIN equipes e ON e.id = d.equipe_id
        WHERE d.chantier_id = $1 ORDER BY e.rang NULLS FIRST`,
      [chantierId]
    );
    const salaries = await client.query(`SELECT rang FROM equipes WHERE entreprise_id = $1 ORDER BY rang`, [ctx.entrepriseId]);
    await client.query("COMMIT");
    return { coches: r.rows as { demi: string; equipe_id: string | null; rang: number | null }[], rangs: salaries.rows.map((x) => x.rang as number) };
  } finally {
    client.release();
  }
}

async function matinLu(ctx: Ctx, chantierId: string) {
  const lu = (await listerChantiersPourPlanning(ctx)).find((x) => x.id === chantierId);
  assert.ok(lu, "le chantier a disparu du planning");
  return equipesDuJour(lu.equipes, LUNDI).matin;
}

/** Le jour est-il fermé à un chantier d'une journée, sur l'écran d'envoi ? */
async function lundiFerme(ctx: Ctx) {
  const client = await clientsRepo.creerClient(ctx, { nom: "M. Faucher", email: "f@ex.test" });
  await clientsRepo.mettreAJourClient(ctx, client.id, { canalCommunication: "email" });
  const aEnvoyer = await creerChantier(ctx, { nom: "Haie", clientId: client.id });
  await devisRepo.getOuCreerDevisBrouillon(ctx, aEnvoyer.id);
  const p = await preparerEnvoi(ctx, aEnvoyer.id, AVANT);
  return p.joursOccupes.includes(LUNDI);
}

async function main() {
  console.log("=== Le patron sur les chantiers ===\n");

  await essai("ÉTEINT, « Vous » ne se coche pas, et surtout pas à la place du premier salarié", async () => {
    // `idEquipeDeRang` borne le rang à 1 : sans le refus placé avant lui, le
    // rang 0 cocherait Karim.
    const { ctx, chantier } = await monter(false);
    const etat = await basculerEquipeDuChantier(ctx, chantier.id, "matin", RANG_DU_PATRON);
    assert.ok(etat, "le chantier n'a pas été reconnu");
    const { coches } = await lignes(ctx, chantier.id);
    assert.deepEqual(coches, [], "une coche a été posée alors que le réglage est éteint");
  });

  await essai("ALLUMÉ, sa coche ne vise aucun salarié et le planning la relit au rang 0", async () => {
    const { ctx, chantier } = await monter(true);
    await basculerEquipeDuChantier(ctx, chantier.id, "matin", RANG_DU_PATRON);
    await basculerEquipeDuChantier(ctx, chantier.id, "matin", KARIM);
    const { coches, rangs } = await lignes(ctx, chantier.id);
    assert.deepEqual(
      coches.map((c) => [c.demi, c.equipe_id === null, c.rang]),
      [
        ["matin", true, null],
        ["matin", false, KARIM],
      ]
    );
    assert.ok(!rangs.includes(RANG_DU_PATRON), "une ligne de salarié a été créée pour le patron");
    assert.deepEqual(await matinLu(ctx, chantier.id), [RANG_DU_PATRON, KARIM]);
  });

  await essai("un second appui le décoche", async () => {
    const { ctx, chantier } = await monter(true);
    await basculerEquipeDuChantier(ctx, chantier.id, "matin", RANG_DU_PATRON);
    await basculerEquipeDuChantier(ctx, chantier.id, "matin", RANG_DU_PATRON);
    assert.deepEqual((await lignes(ctx, chantier.id)).coches, []);
  });

  await essai("SON COLLÈGUE : le patron libre laisse le jour ouvert, coché il le ferme", async () => {
    // Deux chantiers par jour, deux salariés. Karim et Lucas sur le même
    // chantier, la journée entière : sans le patron, tout le monde est pris.
    //
    // **Les deux demi-journées, et pas le matin seul.** Un jour se barre au
    // client quand un chantier d'une journée ne peut plus y COMMENCER
    // (`src/lib/jours-barres.ts`) : le matin plein et l'après-midi à moitié
    // libre, il commence l'après-midi, et le jour reste offert. La première
    // version ne cochait que le matin ; jouée pour la première fois dans la
    // batterie du 7 décembre 2026, elle a rougi sur un produit juste.
    const { ctx, chantier } = await monter(false);
    const toutLeJour = async (rang: number) => {
      for (const demi of ["matin", "apres_midi"] as const) await basculerEquipeDuChantier(ctx, chantier.id, demi, rang);
    };
    await toutLeJour(KARIM);
    await toutLeJour(LUCAS);
    assert.equal(await lundiFerme(ctx), true, "à deux, Karim et Lucas pris ne ferment plus le jour");

    // Lui aussi part sur les chantiers : il reste quelqu'un.
    await poserPatronSurLesChantiers(ctx, true);
    assert.equal(await lundiFerme(ctx), false, "le patron libre n'est pas compté");

    // Il se coche avec eux : plus personne.
    await toutLeJour(RANG_DU_PATRON);
    assert.equal(await lundiFerme(ctx), true, "sa coche ne compte pas parmi les gens pris");
  });

  await essai("ÉTEINDRE retire ses coches, et seulement les siennes", async () => {
    const { ctx, chantier } = await monter(true);
    await basculerEquipeDuChantier(ctx, chantier.id, "matin", RANG_DU_PATRON);
    await basculerEquipeDuChantier(ctx, chantier.id, "matin", KARIM);
    assert.equal(await poserPatronSurLesChantiers(ctx, false), false);
    const { coches } = await lignes(ctx, chantier.id);
    assert.deepEqual(coches.map((c) => c.rang), [KARIM]);
    assert.deepEqual(await matinLu(ctx, chantier.id), [KARIM]);
  });

  await essai("SA COCHE DATÉE SUIT LE CHANTIER QUI BOUGE, comme celle d'un salarié", async () => {
    const { ctx, chantier } = await monter(true);
    await basculerEquipeDuChantier(ctx, chantier.id, "matin", RANG_DU_PATRON, LUNDI);
    const lundiSuivant = "2027-03-22";
    await planifierChantier(ctx, chantier.id, lundiSuivant, { demi: "matin" });
    const lu = (await listerChantiersPourPlanning(ctx)).find((x) => x.id === chantier.id);
    assert.ok(lu, "le chantier a disparu du planning");
    assert.deepEqual(equipesDuJour(lu.equipes, lundiSuivant).matin, [RANG_DU_PATRON], "la coche est restée en arrière");
  });

  await essai("SON PRÉNOM À LA PLACE DE « VOUS », lu par lui comme par ses salariés", async () => {
    // Sa demande du 7 décembre 2026 : *« si l'utilisateur a envie de mettre
    // son prénom plutôt que vous, c'est possible ? Il faut que ça le soit. »*
    const { ctx } = await monter(true);
    await donnerUnAcces(ctx, {
      nom: "Karim Benali",
      email: `karim-${Math.random().toString(36).slice(2)}@essai.local`,
      motDePasse: "trois-mots-courts",
      confirmation: "trois-mots-courts",
      role: "salarie",
    });
    const karim = (await listerAcces(ctx)).find((l) => l.nom === "Karim Benali");
    assert.ok(karim, "l'accès du salarié n'a pas été créé");
    const ctxKarim = { utilisateurId: karim.utilisateurId, entrepriseId: ctx.entrepriseId };
    const nomLu = async (c: Ctx) => {
      const { patronAuPlanning, equipesNommees, nombreSalaries } = await contextePlanning(c, AVANT);
      return nomDeLaCoche(RANG_DU_PATRON, equipesNommees, nombreSalaries, patronAuPlanning);
    };

    // Jamais nommé : l'écran d'avant, mot pour mot.
    assert.equal(await nomLu(ctx), "Vous");
    assert.equal(await nomLu(ctxKarim), "Le patron");

    assert.equal(await nommerLePatron(ctx, "  Florian "), "Florian");
    assert.equal(await nomLu(ctx), "Florian");
    assert.equal(await nomLu(ctxKarim), "Florian");

    // Le nom de son compte signe ses attestations : le surnom n'y entre pas.
    const signataire = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => patronDans(tx, ctx.entrepriseId));
    assert.equal(signataire?.nom, "Thomas Leroy", "le nom du planning a changé le signataire des attestations");

    // Le champ vidé rend « Vous ».
    assert.equal(await nommerLePatron(ctx, "   "), null);
    assert.equal(await nomLu(ctx), "Vous");
  });

  await essai("SUR LES DEUX FICHES : coché, il y figure en tête, sous son nom", async () => {
    // Sa réponse du 7 décembre 2026 : *« oui je veux y figurer »*. Avant, leur
    // jointure interne sur `equipes` l'écartait : la fiche de sécurité
    // annonçait un travailleur de moins que d'hommes sur le chantier.
    const { ctx, chantier } = await monter(true);
    await nommerEquipe(ctx, KARIM, "Karim");
    await basculerEquipeDuChantier(ctx, chantier.id, "matin", KARIM);
    await basculerEquipeDuChantier(ctx, chantier.id, "matin", RANG_DU_PATRON);

    // Jamais nommé sur le planning : le nom de son compte, jamais « Vous ».
    assert.deepEqual((await contexteDuChantier(ctx, chantier.id))?.equipes, ["Thomas Leroy", "Karim"]);
    assert.equal((await chargerFicheChantierPourPdf(ctx, chantier.id))?.equipe, "Thomas Leroy et Karim");

    await nommerLePatron(ctx, "Florian");
    assert.deepEqual((await contexteDuChantier(ctx, chantier.id))?.equipes, ["Florian", "Karim"]);
    assert.equal((await chargerFicheChantierPourPdf(ctx, chantier.id))?.equipe, "Florian et Karim");

    // Décoché : il en sort.
    await basculerEquipeDuChantier(ctx, chantier.id, "matin", RANG_DU_PATRON);
    assert.deepEqual((await contexteDuChantier(ctx, chantier.id))?.equipes, ["Karim"]);
    assert.equal((await chargerFicheChantierPourPdf(ctx, chantier.id))?.equipe, "Karim");
  });

  await pool.end();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} Le patron sur les chantiers — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
