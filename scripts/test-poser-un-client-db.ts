import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import { poserDuTempsSurLeJour, trouverEtPoserLeClient } from "../src/server/repositories/pose-d-un-client";
import { ajouterTravailALaMain, tachesDuChantier } from "../src/server/repositories/devis";
import { TRAVAIL_MAX, TRAVAUX_MAX } from "../src/lib/taches-du-devis";
import { nettoyerBase } from "./_test-db";
import type { JourIso } from "../src/lib/disponibilites";

// ═══════════════════════════════════════════════════════════════════════════
// POSER UN CLIENT SUR UN JOUR, SANS DEVIS — sa planche du 10 septembre 2026
// ═══════════════════════════════════════════════════════════════════════════
//
// *« Si j'ai un chantier à rajouter, que je puisse le faire sans devoir passer
// par la fiche client et le devis »*, puis : *« si le client n'est pas reconnu,
// il faut qu'il ajoute aussi sa fiche client automatiquement, comme quand on
// ajoute un client par la voie normale »*.
//
// **Ce qui est éprouvé ici, ce sont les RÈGLES du geste**, pas l'écran :
// la fiche qui se crée, celle qui NE se dédouble pas, la durée que le moment
// décide, et la place réellement prise. Le geste lui-même — deux voies, la
// recherche, « Annuler » — vit dans `test-bloquer-sans-devis-e2e.ts`.
//
// **On n'entre PAS par l'action serveur** : elle demande une session, que ce
// poste n'a pas. On appelle la fonction du dépôt qu'elle appelle, et elle
// seule (`trouverEtPoserLeClient`) : jusqu'au 26 décembre 2026, ce fichier
// recopiait la suite des appels à la main, sans le nom du chantier ni l'agenda.
// Que l'action l'appelle bien, c'est la suite navigateur qui le tient
// (`CLAUDE.md` §5 quater).

let reussis = 0;
let echecs = 0;
async function test(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    reussis++;
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const JOUR = "2026-10-05"; // un lundi, loin devant

async function contexte(email: string) {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Élagage Éden" },
    { email }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

/** Le geste de l'action, sans travaux sauf si le cas en écrit ; un refus fait échouer le cas. */
async function poserUnClient(
  ctx: { utilisateurId: string; entrepriseId: string },
  jour: string,
  quand: "matin" | "apres_midi" | "journee",
  saisie: { nom: string; telephone?: string; email?: string; adresse?: string; travaux?: string[] }
) {
  const pose = await trouverEtPoserLeClient(ctx, { ...saisie, travaux: saisie.travaux ?? [] }, jour as JourIso, quand);
  if ("refus" in pose) throw new Error(`le geste a refusé : ${pose.refus}`);
  return pose;
}

/** Où le chantier est posé, sous son entreprise (la RLS refuse le reste). */
async function ouEstPose(
  ctx: { utilisateurId: string; entrepriseId: string },
  chantierId: string
) {
  const poses = await chantiersRepo.creneauxDunChantier(ctx, chantierId);
  return poses.map((c) => `${c.jour} ${c.moment}`).sort();
}

async function main() {
  console.log("=== Poser un client sur un jour, sans devis ===\n");
  await nettoyerBase();

  await test("un client INCONNU : sa fiche se crée, avec son numéro et son adresse", async () => {
    const ctx = await contexte(`neuf-${Date.now()}@t.test`);
    const { client, reutilise } = await poserUnClient(ctx, JOUR, "matin", {
      nom: "Mme Renard",
      telephone: "06 11 22 33 44",
      adresse: "5 rue des Lilas, Mantes",
    });
    assert.equal(reutilise, false, "une fiche existante a été reprise alors qu'aucune n'existait");
    const fiche = await clientsRepo.getClient(ctx, client.id);
    assert.equal(fiche?.nom, "Mme Renard");
    assert.equal(fiche?.telephone, "06 11 22 33 44", "le numéro n'est pas dans sa fiche");
    assert.equal(fiche?.adresse, "5 rue des Lilas, Mantes", "l'adresse n'est pas dans sa fiche");
  });

  await test("un client CONNU ne se dédouble pas — sa fiche est reprise", async () => {
    const ctx = await contexte(`connu-${Date.now()}@t.test`);
    const deja = await clientsRepo.creerClient(ctx, {
      nom: "M. Rocher",
      telephone: "06 21 44 90 12",
    });
    const { client, reutilise } = await poserUnClient(ctx, JOUR, "matin", { nom: "M. Rocher" });
    assert.equal(reutilise, true, "une seconde fiche a été créée pour un client déjà connu");
    assert.equal(client.id, deja.id, "ce n'est pas la fiche qui existait");
    const tous = await clientsRepo.listerClients(ctx);
    assert.equal(
      tous.filter((c) => c.nom === "M. Rocher").length,
      1,
      "deux fiches portent le même nom : le carnet se dédouble à chaque pose"
    );
  });

  await test("« Matin » prend UNE demi-journée, et rien de plus", async () => {
    const ctx = await contexte(`matin-${Date.now()}@t.test`);
    const { chantier } = await poserUnClient(ctx, JOUR, "matin", { nom: "Mme Fauvel" });
    assert.deepEqual(await ouEstPose(ctx, chantier.id), [`${JOUR} matin`]);
  });

  await test("« Après-midi » prend l'après-midi, pas le matin", async () => {
    const ctx = await contexte(`aprem-${Date.now()}@t.test`);
    const { chantier } = await poserUnClient(ctx, JOUR, "apres_midi", { nom: "Mme Fauvel" });
    assert.deepEqual(await ouEstPose(ctx, chantier.id), [`${JOUR} apres_midi`]);
  });

  await test("« Journée » prend les DEUX moitiés du même jour", async () => {
    // **Et pas le lendemain matin.** C'est le piège du bloc : une durée de deux
    // demi-journées posée l'après-midi déborderait sur le jour suivant.
    const ctx = await contexte(`journee-${Date.now()}@t.test`);
    const { chantier } = await poserUnClient(ctx, JOUR, "journee", { nom: "Mme Fauvel" });
    assert.deepEqual(await ouEstPose(ctx, chantier.id), [
      `${JOUR} apres_midi`,
      `${JOUR} matin`,
    ]);
  });

  await test("le chantier posé n'a NI devis NI prix — c'est du temps pris", async () => {
    const ctx = await contexte(`sec-${Date.now()}@t.test`);
    const { chantier } = await poserUnClient(ctx, JOUR, "matin", { nom: "M. Bernard" });
    // **On lit SOUS SON ENTREPRISE.** Une requête posée hors de
    // `withEntreprise` ne rend rien, silencieusement — et `[].every(…)` vaut
    // vrai : le contrôle rendrait un vert sans rien mesurer (`CLAUDE.md` §5).
    const lu = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
      const r = await tx.execute(sql`
        SELECT c.devis_envoye_at, c.facture_envoyee_at,
               (SELECT count(*) FROM devis d WHERE d.chantier_id = c.id) AS devis
          FROM chantiers c WHERE c.id = ${chantier.id}`);
      return (r as unknown as { rows: Record<string, unknown>[] }).rows[0];
    });
    assert.ok(lu, "le chantier ne se relit pas : rien n'est mesuré");
    assert.equal(lu.devis_envoye_at, null, "un devis est parti alors qu'on n'en a rédigé aucun");
    assert.equal(lu.facture_envoyee_at, null, "une facture existe déjà");
    assert.equal(Number(lu.devis), 0, "un devis a été créé au passage");
  });

  await test("IL SE VOIT AU PLANNING — sans devis, c'est la date qui le montre", async () => {
    // **Le défaut que ce contrôle rend impossible.** Cette liste n'admettait que
    // les chantiers dont le devis est PARTI jusqu'au 22 août 2026 : un chantier
    // posé ainsi aurait pris la place sans apparaître nulle part — la panne
    // exacte qu'il avait signalée (« le chantier de Bernard n'est pas indiqué »).
    const ctx = await contexte(`vu-${Date.now()}@t.test`);
    const { chantier } = await poserUnClient(ctx, JOUR, "matin", { nom: "M. Bernard" });
    const liste = await chantiersRepo.listerChantiersPourPlanning(ctx);
    const lui = liste.find((c) => c.id === chantier.id);
    assert.ok(lui, "le chantier posé n'apparaît pas au planning : il prend la place en secret");
    assert.equal(lui.datePlanifiee, JOUR);
    assert.equal(lui.dureeDemiJournees, 1, "la durée choisie n'a pas suivi");
  });

  await test("ce qu'on saisit COMPLÈTE une fiche connue, sans rien écraser", async () => {
    // La règle du 17 août 2026, celle de la voie normale : ce qui manque se
    // complète, ce qui est écrit ne bouge pas.
    const ctx = await contexte(`complete-${Date.now()}@t.test`);
    const deja = await clientsRepo.creerClient(ctx, {
      nom: "M. Alicanter",
      telephone: "07 60 55 21 09",
    });
    const { reutilise } = await poserUnClient(ctx, JOUR, "matin", {
      nom: "M. Alicanter",
      adresse: "14 av. de la Gare, Bordeaux",
    });
    assert.equal(reutilise, true, "sa fiche n'a pas été reconnue");
    const fiche = await clientsRepo.getClient(ctx, deja.id);
    assert.equal(fiche?.telephone, "07 60 55 21 09", "son numéro a été écrasé par la saisie du jour");
    assert.equal(
      fiche?.adresse,
      "14 av. de la Gare, Bordeaux",
      "l'adresse qui manquait n'a pas été complétée"
    );
  });

  await test("UN AUTRE NUMÉRO fait une AUTRE fiche — deux Martins ne se mélangent pas", async () => {
    /*
     * **Ce n'est pas un défaut de ce geste, c'est la règle de la voie normale**
     * (`src/lib/rapprochement-client.ts`, 17 août 2026), et elle vaut ici aussi :
     * un nom identique avec un numéro DIFFÉRENT désigne quelqu'un d'autre. Deux
     * Bernard d'un même village finiraient sinon sur la même fiche, avec les
     * devis de l'un chez l'autre.
     *
     * Il compte parce que ce chemin-ci saisit un numéro *à la volée*, sur un
     * jour : c'est exactement là qu'on retape un chiffre de travers.
     */
    const ctx = await contexte(`autre-${Date.now()}@t.test`);
    await clientsRepo.creerClient(ctx, { nom: "M. Bernard", telephone: "06 11 11 11 11" });
    const { reutilise } = await poserUnClient(ctx, JOUR, "matin", {
      nom: "M. Bernard",
      telephone: "06 22 22 22 22",
    });
    assert.equal(reutilise, false, "deux numéros différents ont atterri sur la même fiche");
    const tous = await clientsRepo.listerClients(ctx);
    assert.equal(tous.filter((c) => c.nom === "M. Bernard").length, 2);
  });

  // ─── Les travaux à faire, écrits sous « Un client » (26 décembre 2026) ───
  //
  // *« Il faut pouvoir rajouter travaux à faire comme il y a dans autre
  // chose. »* Ils naissent avec le chantier, dans la liste écrite à la main :
  // celle que la fiche d'intervention lit et que « Ajouter un travail »
  // complète ensuite.

  await test("les travaux à faire écrits sous « Un client » sont sur la fiche d'intervention", async () => {
    const ctx = await contexte(`travaux-${Date.now()}@t.test`);
    const { chantier } = await poserUnClient(ctx, JOUR, "journee", {
      nom: "Juju",
      telephone: "06 79 98 45 14",
      travaux: ["  Taille de la haie  ", "Tonte"],
    });
    const fiche = await tachesDuChantier(ctx, chantier.id);
    assert.deepEqual(fiche.taches, ["Taille de la haie", "Tonte"], "les travaux écrits ne sont pas sur la fiche, ou pas rognés");
    assert.equal(fiche.aLaMain, true, "la liste ne se complète pas à la main sur la fiche");
    assert.equal(fiche.avecDevis, false, "un devis est apparu au passage");
  });

  await test("un travail ajouté ensuite sur la fiche s'ajoute à ceux de « Un client »", async () => {
    const ctx = await contexte(`ensuite-${Date.now()}@t.test`);
    const { chantier } = await poserUnClient(ctx, JOUR, "matin", { nom: "M. Lenoir", travaux: ["Tonte"] });
    const r = await ajouterTravailALaMain(ctx, chantier.id, "Ramassage des feuilles");
    assert.ok(r.ok, `la fiche refuse le second travail : ${"raison" in r ? r.raison : ""}`);
    assert.deepEqual(r.taches, ["Tonte", "Ramassage des feuilles"]);
  });

  await test("sans travaux écrits, la fiche part d'une liste vide qu'on remplit à la main", async () => {
    const ctx = await contexte(`sans-${Date.now()}@t.test`);
    const { chantier } = await poserUnClient(ctx, JOUR, "matin", { nom: "Mme Fauvel" });
    const fiche = await tachesDuChantier(ctx, chantier.id);
    assert.deepEqual(fiche.taches, []);
    assert.equal(fiche.aLaMain, true);
  });

  await test("un travail refusé ne pose rien et ne crée AUCUNE fiche client", async () => {
    // **Le refus revient avant la fiche** : sinon un travail trop long
    // laisserait un client créé pour rien, que le patron découvrirait au carnet.
    const ctx = await contexte(`refus-${Date.now()}@t.test`);
    const trop = await trouverEtPoserLeClient(
      ctx,
      { nom: "M. Refusé", travaux: ["Tonte", "x".repeat(TRAVAIL_MAX + 1)] },
      JOUR,
      "matin"
    );
    assert.ok("refus" in trop, "un travail trop long est passé");
    assert.match(trop.refus, new RegExp(String(TRAVAIL_MAX)));
    const vide = await trouverEtPoserLeClient(ctx, { nom: "M. Refusé", travaux: ["   "] }, JOUR, "matin");
    assert.ok("refus" in vide, "un travail vide est passé");
    const enTrop = await trouverEtPoserLeClient(
      ctx,
      { nom: "M. Refusé", travaux: Array.from({ length: TRAVAUX_MAX + 1 }, (_, i) => `Travail ${i}`) },
      JOUR,
      "matin"
    );
    assert.ok("refus" in enTrop, `${TRAVAUX_MAX + 1} travaux sont passés`);
    const tous = await clientsRepo.listerClients(ctx);
    assert.equal(tous.filter((c) => c.nom === "M. Refusé").length, 0, "un geste refusé a créé une fiche client");
    assert.equal(
      (await chantiersRepo.listerChantiersPourPlanning(ctx)).length,
      0,
      "un geste refusé a posé un chantier"
    );
  });

  await test("un nom trop court se refuse, sans fiche", async () => {
    const ctx = await contexte(`court-${Date.now()}@t.test`);
    const r = await trouverEtPoserLeClient(ctx, { nom: " J ", travaux: [] }, JOUR, "matin");
    assert.ok("refus" in r, "un nom d'une lettre est passé");
    assert.equal((await clientsRepo.listerClients(ctx)).length, 0, "un nom refusé a créé une fiche");
  });

  await test("LE CLIENT TOUCHÉ reçoit le chantier, même devant un homonyme plus récent", async () => {
    /*
     * **Le défaut que ce cas rend impossible** (revue du 26 décembre 2026) :
     * l'écran n'envoyait que le NOM du client touché. Entre deux « M. Bernard »
     * qu'aucune coordonnée saisie ne sépare, la reconnaissance par le nom prend
     * le plus récent : toucher l'ancien posait le chantier, et ses travaux,
     * chez l'autre. Le client touché part désormais par son identifiant.
     */
    const ctx = await contexte(`homonymes-${Date.now()}@t.test`);
    const ancien = await clientsRepo.creerClient(ctx, { nom: "M. Bernard", telephone: "06 11 11 11 11" });
    await new Promise((r) => setTimeout(r, 30));
    const recent = await clientsRepo.creerClient(ctx, { nom: "M. Bernard", telephone: "06 22 22 22 22" });
    const parLeNom = await poserUnClient(ctx, JOUR, "matin", { nom: "M. Bernard" });
    assert.equal(parLeNom.client.id, recent.id, "le décor ne reproduit pas le piège : le nom seul ne prend pas le plus récent");

    const touche = await trouverEtPoserLeClient(ctx, { clientId: ancien.id, travaux: ["Tonte"] }, JOUR, "apres_midi");
    assert.ok(!("refus" in touche), `le client touché est refusé : ${"refus" in touche ? touche.refus : ""}`);
    assert.equal(touche.client.id, ancien.id, "le chantier part chez l'homonyme, pas chez le client touché");
    assert.equal(touche.chantier.clientId, ancien.id);
    assert.deepEqual((await tachesDuChantier(ctx, touche.chantier.id)).taches, ["Tonte"]);
    assert.equal(touche.reutilise, true);
  });

  await test("un client touché puis supprimé se refuse, sans rien poser", async () => {
    const ctx = await contexte(`parti-${Date.now()}@t.test`);
    const r = await trouverEtPoserLeClient(
      ctx,
      { clientId: "00000000-0000-4000-8000-000000000000", travaux: [] },
      JOUR,
      "matin"
    );
    assert.ok("refus" in r, "un identifiant qui ne mène à rien a posé un chantier");
    assert.equal((await chantiersRepo.listerChantiersPourPlanning(ctx)).length, 0);
  });

  await test("le client d'une AUTRE entreprise ne se pose pas par son identifiant", async () => {
    // **L'identifiant vient de l'écran** : un téléphone qui en posterait un
    // autre ne doit rien atteindre hors de son entreprise (la RLS de `getClient`).
    const a = await contexte(`moi-${Date.now()}@t.test`);
    const b = await contexte(`voisin-${Date.now()}@t.test`);
    const chezLui = await clientsRepo.creerClient(b, { nom: "M. Voisin" });
    const r = await trouverEtPoserLeClient(a, { clientId: chezLui.id, travaux: [] }, JOUR, "matin");
    assert.ok("refus" in r, "un client d'une autre entreprise a reçu un chantier");
    assert.equal((await chantiersRepo.listerChantiersPourPlanning(a)).length, 0);
    assert.equal((await chantiersRepo.listerChantiersPourPlanning(b)).length, 0);
  });

  // ─── « Autre chose » : la même pose, sans client (26 décembre 2026) ───
  //
  // Sa pose vivait dans son action, réécrite à côté de celle de « Un client » ;
  // elle passe maintenant par la même, et se joue ici.

  await test("« Autre chose » pose le temps sans fiche client, avec adresse, téléphone et travaux", async () => {
    const ctx = await contexte(`autre-chose-${Date.now()}@t.test`);
    const r = await poserDuTempsSurLeJour(
      ctx,
      {
        quoi: "  Jean Luloui  ",
        adresse: " 4 rue des Tilleuls, 44120 Vertou ",
        telephone: "06 41 22 87 10",
        travaux: ["Taille de la haie", "Évacuation des déchets verts"],
      },
      JOUR,
      "journee"
    );
    assert.ok(!("refus" in r), `« Autre chose » refusé : ${"refus" in r ? r.refus : ""}`);
    assert.equal(r.chantier.nom, "Jean Luloui", "le nom écrit n'est pas celui du chantier");
    assert.equal(r.chantier.clientId, null, "une fiche client est attachée");
    assert.equal(r.chantier.adresseChantier, "4 rue des Tilleuls, 44120 Vertou");
    assert.equal(r.chantier.telephone, "06 41 22 87 10");
    assert.equal((await clientsRepo.listerClients(ctx)).length, 0, "« Autre chose » a créé une fiche client");
    assert.deepEqual(await ouEstPose(ctx, r.chantier.id), [`${JOUR} apres_midi`, `${JOUR} matin`]);
    const fiche = await tachesDuChantier(ctx, r.chantier.id);
    assert.deepEqual(fiche.taches, ["Taille de la haie", "Évacuation des déchets verts"]);
    assert.equal(fiche.aLaMain, true);
  });

  await test("« Autre chose » sans travaux : une demi-journée, une liste vide", async () => {
    const ctx = await contexte(`banque-${Date.now()}@t.test`);
    const r = await poserDuTempsSurLeJour(ctx, { quoi: "Banque", travaux: [] }, JOUR, "apres_midi");
    assert.ok(!("refus" in r));
    assert.deepEqual(await ouEstPose(ctx, r.chantier.id), [`${JOUR} apres_midi`]);
    assert.deepEqual((await tachesDuChantier(ctx, r.chantier.id)).taches, []);
  });

  await test("« Autre chose » refusé (nom trop court, travail trop long) ne pose rien", async () => {
    const ctx = await contexte(`autre-refus-${Date.now()}@t.test`);
    const court = await poserDuTempsSurLeJour(ctx, { quoi: " B ", travaux: [] }, JOUR, "matin");
    assert.ok("refus" in court, "un nom d'une lettre est passé");
    const long = await poserDuTempsSurLeJour(
      ctx,
      { quoi: "Livraison", travaux: ["x".repeat(TRAVAIL_MAX + 1)] },
      JOUR,
      "matin"
    );
    assert.ok("refus" in long, "un travail trop long est passé");
    assert.equal((await chantiersRepo.listerChantiersPourPlanning(ctx)).length, 0, "un geste refusé a posé un chantier");
  });

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Poser un client — ${reussis} réussi(s), ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
