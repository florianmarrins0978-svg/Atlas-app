import assert from "node:assert";
import { mettreEnRegle } from "./_entreprise-en-regle";
import { eq } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { withEntreprise, AccesRefuseError, LectureSeuleError } from "../src/server/db/with-entreprise";
import {
  clients as clientsTable,
  devis as devisTable,
  chantiers as chantiersTable,
  factures as facturesTable,
} from "../src/server/db/schema";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as facturesRepo from "../src/server/repositories/factures";
import * as lignesPrixRepo from "../src/server/repositories/lignes-prix";
import { creerEnvoi, enregistrerReponse } from "../src/server/repositories/envois-devis";
import { donnerUnAcces } from "../src/server/repositories/membres-entreprise";
import {
  TABLES_QUI_RESTENT,
  effacerLeResteDesComptesFermes,
  effacerLesArchivesEchues,
  lireLaFermeture,
  prevenirAvantLEffacement,
  programmerLaFermeture,
  retirerLaFermeture,
} from "../src/server/repositories/fermeture-compte";
import { JOURS_AVANT_EFFACEMENT, JOURS_AVANT_PREVENIR } from "../src/lib/fermeture-compte";
import { noterAcompteDuChantier, noterPaiement } from "../src/server/repositories/paiements-facture";
import { acomptesAttendus, ajouterVirements, confirmerAcompte, virementsDepuis } from "../src/server/repositories/banque";
import { faireLaFactureDAcompte, preparerLienFactureDAcompte } from "../src/server/repositories/factures-d-acompte";
import { reglerUnDocument, reprendreLeDevis, validerLesAllures } from "../src/server/repositories/allures-documents";
import type { ChoixFactures } from "../src/lib/fermeture-compte";
import { versJourIso, ajouterJours } from "../src/lib/disponibilites";
import { echeanceConservation } from "../src/lib/conservation";
import { jourIso } from "../src/lib/jour";
import { nettoyerBase } from "./_test-db";
import { SIGNATURE_ESSAI } from "./_signature-essai";
import { sousSonContexte } from "./_sous-son-contexte";
import type { QueryResultRow } from "pg";

// ═══════════════════════════════════════════════════════════════════════════
// FERMER SON COMPTE, EN BASE — sous `atlas_app`, donc sous la RLS
// ═══════════════════════════════════════════════════════════════════════════
//
// Ses décisions du 5 novembre 2026 (`docs/QUESTIONS.md`, question 33).
//
// **Éprouvé sur une base HABITÉE** (`.claude/rules/migrations.md`) : le compte
// fermé porte une facture émise, un devis accepté, un devis envoyé jamais
// accepté, un brouillon ; un second compte, ouvert, porte les mêmes pièces.
// La purge écrit sur des tables sous FORCE RLS sans session : ce contrôle
// PROUVE qu'elle y voit des lignes (invariant 7 de `CLAUDE.md`), en comptant
// ce qui est parti, et pas seulement ce qui reste.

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

const JOUR = 86_400_000;
const MAINTENANT = new Date();
const ilYA = (jours: number) => new Date(MAINTENANT.getTime() - jours * JOUR);
type Ctx = { utilisateurId: string; entrepriseId: string };

async function contexte(suffixe: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Atelier ${suffixe}` },
    { email: `fermer-${suffixe}-${Date.now()}@t.test` }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

/** Un compte rempli comme un vrai : ce que la loi garde, et ce qui part. */
async function remplir(ctx: Ctx, depuis = 60) {
  const facture = await clientsRepo.creerClient(ctx, { nom: "M. Vasseur", telephone: "0622000022" });
  const ch1 = await chantiersRepo.creerChantier(ctx, { nom: "Terrasse", clientId: facture.id });
  await lignesPrixRepo.ajouterLignePrix(ctx, ch1.id, "Dallage", "900.00");
  const d1 = await devisRepo.getOuCreerDevisBrouillon(ctx, ch1.id);
  await devisRepo.envoyerDevis(ctx, d1.id);
  await facturesRepo.terminerChantier(ctx, ch1.id, ilYA(depuis));
  const f = await facturesRepo.getFacturePourChantier(ctx, ch1.id);
  assert.ok(f, "le montage n'a pas produit de facture : il n'y aurait rien à mesurer");
  await facturesRepo.emettreFacture(ctx, f.facture.id, ilYA(depuis));

  const accepte = await clientsRepo.creerClient(ctx, { nom: "Mme Costa", telephone: "0655443322" });
  const ch2 = await chantiersRepo.creerChantier(ctx, { nom: "Muret", clientId: accepte.id });
  const d2 = await devisRepo.getOuCreerDevisBrouillon(ctx, ch2.id);
  const envoi = await creerEnvoi(
    ctx,
    { chantierId: ch2.id, devisId: d2.id, canal: "sms", datesProposees: [versJourIso(ajouterJours(ilYA(depuis - 10), 10))], contenuDevis: "devis" },
    ilYA(depuis - 10)
  );
  await enregistrerReponse(
    envoi.jeton,
    { decision: "accepte" as const, signature: SIGNATURE_ESSAI, demarrageAnticipe: true, dateRetenue: versJourIso(ajouterJours(ilYA(depuis - 10), 10)) },
    ilYA(depuis - 10)
  );

  const jamais = await clientsRepo.creerClient(ctx, { nom: "M. Prospect", telephone: "0611111111" });
  const ch3 = await chantiersRepo.creerChantier(ctx, { nom: "Haie", clientId: jamais.id });
  await lignesPrixRepo.ajouterLignePrix(ctx, ch3.id, "Taille", "300.00");
  const d3 = await devisRepo.getOuCreerDevisBrouillon(ctx, ch3.id);
  // Un acompte au devis : la banque peut le recevoir avant toute facture (migration 0237).
  await devisRepo.poserAcompteSuivant(ctx, d3.id);
  await devisRepo.envoyerDevis(ctx, d3.id);

  const brouillon = await clientsRepo.creerClient(ctx, { nom: "Mme Brouillon" });
  const ch4 = await chantiersRepo.creerChantier(ctx, { nom: "Gazon", clientId: brouillon.id });
  await devisRepo.getOuCreerDevisBrouillon(ctx, ch4.id);

  // Un chèque noté au planning avant toute facture (migration 0238) : de
  // l'argent reçu, qui retient son chantier et son client comme une facture.
  const acompte = await clientsRepo.creerClient(ctx, { nom: "M. Acompte", telephone: "0633333333" });
  const ch5 = await chantiersRepo.creerChantier(ctx, { nom: "Toiture", clientId: acompte.id });
  const note = await noterAcompteDuChantier(ctx, ch5.id, { date: jourIso(ilYA(depuis)), montant: "150.00", moyen: "cheque" });
  assert.ok(note.ok, "le montage n'a pas noté l'acompte : il n'y aurait rien à mesurer");

  // Un chantier qu'aucun client ne porte : aucun effacement de client ne
  // l'atteint, c'est la purge qui doit le voir (6 novembre 2026).
  const libre = await chantiersRepo.creerChantier(ctx, { nom: "Sans client" });
  await lignesPrixRepo.ajouterLignePrix(ctx, libre.id, "Tonte", "80.00");

  return {
    factureId: f.facture.id,
    devisAccepteId: d2.id,
    devisJamaisId: d3.id,
    chantierLibreId: libre.id,
    chantierAcompteId: ch5.id,
    clients: { facture, accepte, jamais, brouillon, acompte },
  };
}

async function compter(ctx: Ctx) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => ({
    clients: (await tx.select({ id: clientsTable.id, nom: clientsTable.nom, telephone: clientsTable.telephone }).from(clientsTable)),
    devis: (await tx.select({ id: devisTable.id }).from(devisTable)).map((d) => d.id),
    factures: (await tx.select({ id: facturesTable.id, statut: facturesTable.statut }).from(facturesTable)),
    chantiers: (await tx.select({ id: chantiersTable.id }).from(chantiersTable)).map((c) => c.id),
  }));
}

/** La fermeture posée dans le passé, comme si les jours avaient passé. */
/**
 * « Le compte a été fermé il y a N jours » : un RÉGLAGE D'HORLOGE, qu'aucun
 * geste du patron ne produit. La fermeture se programme sur un compte ouvert
 * (`programmerLaFermeture`) ; un compte déjà fermé est en lecture seule, et
 * c'est voulu. La première version passait par ce geste : au second appel, sur
 * le compte que l'appel d'avant avait fermé, l'écriture était refusée, la
 * purge ne tournait jamais, et trois cas tombaient derrière elle (trouvé à la
 * batterie commune du 6 novembre au soir). Les dates s'écrivent donc ici, en
 * SQL, sur sa ligne d'`entreprises`, sous son contexte (`surLeCompte`).
 */
async function fermerIlYA(ctx: Ctx, jours: number) {
  await surLeCompte(
    ctx.entrepriseId,
    `UPDATE entreprises
        SET fermeture_demandee_le = $2, fermeture_le = $3, reste_efface_le = NULL, prevenu_le = NULL
      WHERE id = $1`,
    [ctx.entrepriseId, ilYA(jours + 1), ilYA(jours)]
  );
}

/**
 * Une requête sur SA ligne d'`entreprises`, sous son contexte : sous le verrou
 * de la table (`ARCHITECTURE.md` §779), sans lui une lecture ne rend rien, une
 * écriture ne touche rien, sans erreur.
 */
async function surLeCompte<L extends QueryResultRow = QueryResultRow>(entrepriseId: string, requete: string, valeurs: unknown[]) {
  const r = await sousSonContexte(pool, entrepriseId, (c) => c.query<L>(requete, valeurs));
  assert.equal(r.rowCount, 1, "sa ligne ne se voit pas sous son contexte : rien n'a été éprouvé");
  return r;
}

/** Sa réponse posée comme le ferait le geste, avec sa date et sa phrase (contrainte de 0209). */
async function repondre(ctx: Ctx, choix: ChoixFactures) {
  await surLeCompte(
    ctx.entrepriseId,
    `UPDATE entreprises
        SET factures_au_depart = $2, factures_au_depart_le = now(), factures_au_depart_par = $3,
            factures_au_depart_phrase = $4
      WHERE id = $1`,
    [ctx.entrepriseId, choix, ctx.utilisateurId, `Vos factures : ${choix}`]
  );
}

/**
 * Ce que porte un compte, table par table, compté sous `atlas_app` avec SON
 * contexte : la RLS ne cache rien de ce qu'on mesure, et ne montre rien d'un
 * autre compte. Une table vide ici l'est pour de vrai.
 */
async function lignesParTable(ctx: Ctx): Promise<Record<string, number>> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
    const { rows: tables } = await c.query<{ t: string }>(
      `SELECT c.relname AS t FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
         JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'entreprise_id' AND NOT a.attisdropped
        WHERE c.relkind = 'r' AND c.relname <> 'entreprises' AND has_table_privilege(c.oid, 'SELECT') ORDER BY 1`
    );
    const n: Record<string, number> = {};
    for (const { t } of tables) {
      const { rows } = await c.query<{ n: number }>(`SELECT count(*)::int AS n FROM "${t}" WHERE entreprise_id = $1`, [ctx.entrepriseId]);
      n[t] = rows[0]!.n;
    }
    await c.query("COMMIT");
    return n;
  } finally {
    c.release();
  }
}

async function idDe(email: string): Promise<string> {
  const { rows } = await pool.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [email]);
  assert.ok(rows[0], `utilisateur ${email} introuvable`);
  return rows[0].id;
}

async function main() {
  await nettoyerBase();

  await test("une fermeture DEMANDÉE ne ferme rien : il écrit jusqu'à la fin de ce qui est payé", async () => {
    const ctx = await contexte("programmee");
    await programmerLaFermeture(
      ctx,
      new Date(MAINTENANT.getTime() + 20 * JOUR),
      { choix: "garder", phrase: "Vos factures : Les garder dix ans." },
      MAINTENANT
    );
    const { etat } = await lireLaFermeture(ctx);
    assert.equal(etat.statut, "programmee");
    const c = await clientsRepo.creerClient(ctx, { nom: "Encore permis" });
    assert.ok(c.id, "l'écriture a été refusée avant l'échéance");
  });

  await test("fermé : le patron lit, rien ne s'écrit", async () => {
    const ctx = await contexte("lecture");
    await clientsRepo.creerClient(ctx, { nom: "Avant" });
    await fermerIlYA(ctx, 1);
    const lu = await compter(ctx);
    assert.equal(lu.clients.length, 1, "le patron doit encore lire ses données");
    await assert.rejects(() => clientsRepo.creerClient(ctx, { nom: "Après" }), LectureSeuleError);
  });

  await test("fermé : un salarié n'entre plus, avant la fermeture il entrait", async () => {
    const ctx = await contexte("salarie");
    const email = `salarie-fermeture-${Date.now()}@t.test`;
    const r = await donnerUnAcces(ctx, { nom: "Julien", email, motDePasse: "motdepasse-douze", confirmation: "motdepasse-douze", role: "salarie" });
    assert.equal(r.ok, true, "le montage n'a pas donné d'accès");
    const salarie = { utilisateurId: await idDe(email), entrepriseId: ctx.entrepriseId };
    await withEntreprise(salarie.utilisateurId, salarie.entrepriseId, async () => undefined);
    await fermerIlYA(ctx, 1);
    await assert.rejects(() => withEntreprise(salarie.utilisateurId, salarie.entrepriseId, async () => undefined), AccesRefuseError);
  });

  await test("rouvrir un compte fermé sans abonnement : il écrit de nouveau", async () => {
    const ctx = await contexte("rouvrir");
    await fermerIlYA(ctx, 2);
    const { etat, aUneLigneDAbonnement } = await lireLaFermeture(ctx);
    assert.equal(etat.statut, "fermee");
    assert.equal(aUneLigneDAbonnement, false);
    await retirerLaFermeture(ctx);
    assert.equal((await lireLaFermeture(ctx)).etat.statut, "ouvert");
    assert.ok((await clientsRepo.creerClient(ctx, { nom: "De retour" })).id);
  });

  // ─── L'EFFACEMENT DU RESTE, SUR UNE BASE HABITÉE ─────────────────────────
  const ferme = await contexte("efface");
  const ouvert = await contexte("voisin");
  const dansFerme = await remplir(ferme);
  await remplir(ouvert);
  const avant = await compter(ferme);
  const voisinAvant = await compter(ouvert);

  await test("le montage porte bien de quoi mesurer", async () => {
    assert.equal(avant.clients.length, 5);
    assert.ok(avant.devis.length >= 4, `devis : ${avant.devis.length}`);
    assert.equal(avant.factures.filter((f) => f.statut === "emise").length, 1);
  });

  await test("vingt-neuf jours après la fermeture, rien ne part", async () => {
    await fermerIlYA(ferme, 29);
    const r = await effacerLeResteDesComptesFermes(MAINTENANT);
    assert.equal(r.comptesEffaces, 0);
    assert.deepEqual((await compter(ferme)).devis.sort(), avant.devis.sort());
  });

  await test("trente jours après : le reste part, la facture et le devis accepté restent", async () => {
    await fermerIlYA(ferme, 31);
    const r = await effacerLeResteDesComptesFermes(MAINTENANT);
    assert.equal(r.comptesEffaces, 1, "le compte fermé n'a pas été traité");
    assert.equal(r.clientsEffaces, 5, "la purge n'a pas VU les clients : la RLS l'aveuglait");

    const apres = await compter(ferme);
    assert.equal(apres.factures.length, avant.factures.length, "une facture a disparu");
    assert.ok(apres.devis.includes(dansFerme.devisAccepteId), "le devis accepté a disparu");
    assert.ok(!apres.devis.includes(dansFerme.devisJamaisId), "le devis jamais accepté est resté");
    assert.ok(apres.devis.length < avant.devis.length, "aucun devis n'est parti : la purge n'a rien fait");

    const noms = apres.clients.map((c) => c.nom).sort();
    assert.deepEqual(noms, ["M. Acompte", "M. Vasseur", "Mme Costa"], `clients restants : ${noms.join(", ")}`);
    assert.ok(apres.chantiers.includes(dansFerme.chantierAcompteId), "le chantier qui porte un acompte reçu est parti");
    for (const c of apres.clients) assert.equal(c.telephone, null, `${c.nom} garde de quoi être recontacté`);
  });

  await test("le chantier sans client part aussi, il n'avait rien de cloué", async () => {
    assert.ok(avant.chantiers.includes(dansFerme.chantierLibreId), "le montage n'a pas posé le chantier sans client");
    assert.ok(!(await compter(ferme)).chantiers.includes(dansFerme.chantierLibreId), "le chantier sans client est resté");
  });

  await test("archivé : la date est posée, et rien ne repasse", async () => {
    const { etat } = await lireLaFermeture(ferme);
    assert.equal(etat.statut, "archivee");
    // **Ce compte-là, pas tous** : à quatre cents jours, les AUTRES comptes
    // fermés de cette suite sont échus à leur tour, et la purge les traite à
    // bon droit. La première version comptait tous les comptes (« 3 == 0 ») :
    // elle accusait la purge de repasser sur un compte qu'elle ne touchait pas.
    const dateDuCompte = async () =>
      (await surLeCompte<{ reste: Date | null }>(ferme.entrepriseId, "SELECT reste_efface_le AS reste FROM entreprises WHERE id = $1", [ferme.entrepriseId])).rows[0]?.reste?.getTime();
    const avantRepasse = await dateDuCompte();
    assert.ok(avantRepasse, "le compte archivé n'a pas de date d'effacement");
    await effacerLeResteDesComptesFermes(new Date(MAINTENANT.getTime() + 400 * JOUR));
    assert.equal(await dateDuCompte(), avantRepasse, "la purge est repassée sur le compte archivé");
  });

  await test("le patron lit toujours ses pièces gardées", async () => {
    const lu = await compter(ferme);
    assert.equal(lu.factures.length, 1);
  });

  await test("le compte voisin, ouvert, n'a rien perdu", async () => {
    const voisin = await compter(ouvert);
    assert.equal(voisin.clients.length, voisinAvant.clients.length);
    assert.deepEqual(voisin.devis.sort(), voisinAvant.devis.sort());
  });

  await test("la colonne d'effacement est bien celle du compte fermé, et de lui seul", async () => {
    // Chaque ligne se lit sous son propre contexte : sous la RLS, aucune
    // requête ne voit les deux à la fois.
    const reste = async (id: string) =>
      (await surLeCompte<{ reste: Date | null }>(id, "SELECT reste_efface_le AS reste FROM entreprises WHERE id = $1", [id])).rows[0].reste;
    assert.ok(await reste(ferme.entrepriseId));
    assert.equal(await reste(ouvert.entrepriseId), null);
  });

  // La facture émise est clouée par la base : la purge ne l'a pas contournée.
  await test("la facture émise garde son statut", async () => {
    const lu = await withEntreprise(ferme.utilisateurId, ferme.entrepriseId, async (tx) =>
      tx.select({ statut: facturesTable.statut }).from(facturesTable).where(eq(facturesTable.id, dansFerme.factureId))
    );
    assert.equal(lu[0]?.statut, "emise");
  });

  // ─── « LES EFFACER » (migration 0209, planche du 1er décembre 2026) ───────
  //
  // Le même montage que plus haut, plus un paiement (le journal des paiements
  // et son déclencheur), sur un compte qui a répondu « Les effacer ». Le
  // contrôle COMPTE ce qui part, table par table, et vérifie qu'un compte qui
  // n'a pas répondu ainsi ne peut rien effacer, même porte posée.
  const efface = await contexte("tout-efface");
  const garde = await contexte("tout-garde");
  const dansEfface = await remplir(efface);
  const dansGarde = await remplir(garde);
  assert.ok((await noterPaiement(efface, dansEfface.factureId, { date: "2026-11-06", montant: "100.00", moyen: "especes" })).ok);
  assert.ok((await noterPaiement(garde, dansGarde.factureId, { date: "2026-11-06", montant: "100.00", moyen: "especes" })).ok);
  // L'acompte du devis jamais facturé, reçu par la banque avant la facture :
  // il est noté sur son chantier, et le virement pointe vers ce règlement
  // (migration 0238). L'effacement passe `paiements_facture` avant
  // `virements_recus` : sans son déclencheur, la clé viderait le lien d'un
  // virement confirmé sans facture, la contrainte refuserait, et rien ne
  // partirait.
  const [acompteDuProspect] = (await acomptesAttendus(efface)).filter((a) => a.devisId === dansEfface.devisJamaisId);
  assert.ok(acompteDuProspect, "aucun acompte attendu : le cas du virement ne serait pas mesuré");
  await ajouterVirements(efface, [{ cle: "c1:ACOMPTE", date: jourIso(new Date()), montant: acompteDuProspect.reste, payeur: null, libelle: "VIR M PROSPECT" }]);
  const [virementDuProspect] = await virementsDepuis(efface, jourIso(new Date()));
  assert.deepEqual(await confirmerAcompte(efface, virementDuProspect.id, acompteDuProspect), { ok: true, sur: "chantier", rattache: false, moyen: "virement" });
  // Une facture d'acompte et son lien (migration 0256) : la pièce est
  // immuable et retient son acompte sans cascade. La porte de 0209 doit la
  // laisser partir, et l'ordre des tables se trouver seul.
  const pro = await clientsRepo.creerClient(efface, { nom: "SARL Démo Bâtiment", civilite: "entreprise", adresse: "3 quai des Docks, 44000 Nantes", telephone: "0644444444" });
  // Une entreprise établie en France a son SIRET : sans lui, sa facture
  // s'arrête au 1er septembre 2027 (`siretDuClientManque`), et la suite
  // rougirait ce jour-là (trouvaille 3 de la quatrième revue).
  await clientsRepo.mettreAJourClient(efface, pro.id, { siret: "552 100 554 00025" });
  const ch6 = await chantiersRepo.creerChantier(efface, { nom: "Charpente", clientId: pro.id });
  await lignesPrixRepo.ajouterLignePrix(efface, ch6.id, "Charpente", "1000.00");
  const d6 = await devisRepo.getOuCreerDevisBrouillon(efface, ch6.id);
  await devisRepo.poserAcompteSuivant(efface, d6.id);
  await devisRepo.envoyerDevis(efface, d6.id);
  const note6 = await noterAcompteDuChantier(efface, ch6.id, { date: jourIso(new Date()), montant: "300.00", moyen: "cheque" });
  assert.ok(note6.ok, "le montage n'a pas noté l'acompte du client professionnel");
  // Une facture d'acompte est une facture : Mon entreprise en règle, ce qu'il
  // facture compris (migration 0262), sans quoi elle se refuse.
  await mettreEnRegle(efface);
  const faite = await faireLaFactureDAcompte(efface, note6.acomptes.notes[0]!.id);
  assert.ok(faite.ok, `le montage n'a pas fait la facture d'acompte : ${faite.ok ? "" : faite.raison}`);
  assert.ok((await preparerLienFactureDAcompte(efface, faite.factureDAcompte.id, "sms")).ok);
  // Les images de sa facture vivent dans un `jsonb` (migration 0253), hors de
  // `fichiersQuiPartentAvec` : sans leur mise en file, leurs octets restent au dépôt.
  const IMAGE_PARTAGEE = `entreprises/${efface.entrepriseId}/logo/partage.png`;
  const IMAGE_DE_FACTURE = `entreprises/${efface.entrepriseId}/fond/facture.png`;
  await reglerUnDocument(efface, "devis", (r) => ({ ...r, logos: [{ id: null, cle: IMAGE_PARTAGEE, mime: "image/png" }] }));
  await reprendreLeDevis(efface);
  await reglerUnDocument(efface, "facture", (r) => ({ ...r, fond: { cle: IMAGE_DE_FACTURE, mime: "image/png" } }));
  await validerLesAllures(efface);
  await repondre(efface, "effacer");
  await repondre(garde, "garder");
  await fermerIlYA(efface, 31);
  await fermerIlYA(garde, 31);
  const avantEffacer = await lignesParTable(efface);

  await test("le montage d'« effacer » porte de quoi mesurer : facture, devis, journal des paiements", async () => {
    for (const t of ["factures", "devis", "clients", "chantiers", "paiements_facture", "journal_des_paiements", "acomptes_devis", "virements_recus", "factures_d_acompte", "envois_factures_d_acompte", "allures_documents"]) {
      assert.ok((avantEffacer[t] ?? 0) > 0, `rien dans ${t} avant la purge : la mesure ne prouverait rien`);
    }
  });

  /**
   * Sous `atlas_app`, contexte posé, porte ouverte : tout ce qu'une session
   * égarée pourrait faire. Pas par `withEntreprise`, dont la lecture seule
   * d'un compte fermé refuserait avant même que le déclencheur parle : c'est
   * la serrure de la BASE qu'on éprouve ici.
   */
  async function essayerAvecLaPorte(ctx: Ctx, requete: string, valeurs: unknown[]) {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
      await c.query("SELECT set_config('atlas.effacement_compte', 'oui', true)");
      await c.query(requete, valeurs);
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }
  }

  await test("la porte seule n'efface rien d'un compte qui n'a pas répondu « effacer »", async () => {
    await assert.rejects(
      () => essayerAvecLaPorte(garde, "DELETE FROM factures WHERE id = $1", [dansGarde.factureId]),
      /facture émise ne peut pas être supprimée/
    );
    await assert.rejects(
      () => essayerAvecLaPorte(garde, "DELETE FROM journal_des_paiements WHERE entreprise_id = $1", [garde.entrepriseId]),
      /journal des paiements ne se modifie pas|permission denied/
    );
    await assert.rejects(
      () => essayerAvecLaPorte(garde, "SELECT effacer_une_table_du_compte('factures', $1)", [garde.entrepriseId]),
      /n'a pas demandé à être effacé/
    );
  });

  await test("même pour un compte qui a dit « effacer », le contexte d'un autre ne passe pas", async () => {
    await assert.rejects(
      () => essayerAvecLaPorte(garde, "SELECT effacer_une_table_du_compte('factures', $1)", [efface.entrepriseId]),
      /le contexte n'est pas celui de ce compte/
    );
    await assert.rejects(
      () => essayerAvecLaPorte(efface, "SELECT effacer_une_table_du_compte('entreprises', $1)", [efface.entrepriseId]),
      /n'est pas une table d'un compte/
    );
  });

  await test("trente et un jours après : tout part, sauf ce qui reste à Cause", async () => {
    const r = await effacerLeResteDesComptesFermes(MAINTENANT);
    assert.ok(r.comptesEntierementEffaces >= 1, `aucun compte entièrement effacé : ${JSON.stringify(r)}`);
    const apres = await lignesParTable(efface);
    const restent = new Set<string>(TABLES_QUI_RESTENT);
    const encore = Object.entries(apres).filter(([t, n]) => n > 0 && !restent.has(t));
    assert.deepEqual(encore, [], `il reste des lignes : ${JSON.stringify(encore)}`);
    const { rows } = await surLeCompte<{ reponse: string; reste: Date | null }>(
      efface.entrepriseId,
      "SELECT factures_au_depart AS reponse, reste_efface_le AS reste FROM entreprises WHERE id = $1",
      [efface.entrepriseId]
    );
    assert.equal(rows[0]?.reponse, "effacer", "sa réponse doit survivre : c'est la preuve de son instruction");
    assert.ok(rows[0]?.reste, "le compte n'a pas reçu sa date : il repasserait");
    // Compté avec son contexte : `membres_entreprise` est sous RLS.
    assert.ok((apres.membres_entreprise ?? 0) >= 1, "le patron ne pourrait plus se connecter pour lire ses factures Cause");
  });

  await test("les images de l'allure de sa facture partent en file, sauf celle que son entreprise porte encore", async () => {
    const { rows } = await pool.query<{ cle: string }>("SELECT storage_key AS cle FROM fichiers_a_purger WHERE storage_key = ANY($1)", [
      [IMAGE_PARTAGEE, IMAGE_DE_FACTURE],
    ]);
    assert.deepEqual(rows.map((r) => r.cle), [IMAGE_DE_FACTURE]);
  });

  await test("le compte qui a répondu « garder » garde sa facture, son devis accepté et son journal", async () => {
    const apres = await lignesParTable(garde);
    assert.ok(apres.factures! >= 1, "la facture gardée dix ans est partie");
    assert.ok(apres.journal_des_paiements! >= 1, "le journal des paiements d'un compte gardé est parti");
    const lu = await withEntreprise(garde.utilisateurId, garde.entrepriseId, async (tx) =>
      tx.select({ id: devisTable.id }).from(devisTable).where(eq(devisTable.id, dansGarde.devisAccepteId))
    );
    assert.equal(lu.length, 1, "le devis accepté d'un compte gardé est parti");
  });

  await test("chaque table qui reste existe, et porte bien entreprise_id", async () => {
    const { rows } = await pool.query<{ t: string }>(
      `SELECT c.relname AS t FROM pg_class c
         JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'entreprise_id' AND NOT a.attisdropped
        WHERE c.relkind = 'r' AND c.relname = ANY($1)`,
      [[...TABLES_QUI_RESTENT]]
    );
    const vues = new Set(rows.map((r) => r.t));
    assert.deepEqual(TABLES_QUI_RESTENT.filter((t) => !vues.has(t)), [], "une table qui reste n'existe plus : la liste a vieilli");
    // Le recomptage ne voit que ce que l'application peut lire : une table
    // qu'elle ne lit pas et qui s'efface échapperait à la preuve.
    const { rows: illisibles } = await pool.query<{ t: string }>(
      `SELECT c.relname AS t FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
         JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'entreprise_id' AND NOT a.attisdropped
        WHERE c.relkind = 'r' AND NOT has_table_privilege(c.oid, 'SELECT')`
    );
    const restent = new Set<string>(TABLES_QUI_RESTENT);
    assert.deepEqual(illisibles.map((r) => r.t).filter((t) => !restent.has(t)), [], "une table effacée échappe au recomptage");
  });

  await test("rouvrir oublie la réponse : un ancien « effacer » ne vaut pas pour le départ suivant", async () => {
    const ctx = await contexte("oublie");
    await repondre(ctx, "effacer");
    await fermerIlYA(ctx, 2);
    await retirerLaFermeture(ctx);
    const { rows } = await surLeCompte<{ reponse: string | null; phrase: string | null }>(
      ctx.entrepriseId,
      "SELECT factures_au_depart AS reponse, factures_au_depart_phrase AS phrase FROM entreprises WHERE id = $1",
      [ctx.entrepriseId]
    );
    assert.equal(rows[0]?.reponse, null);
    assert.equal(rows[0]?.phrase, null);
  });

  await test("la fermeture garde sa réponse, qui l'a donnée, et la phrase lue", async () => {
    const ctx = await contexte("trace");
    await programmerLaFermeture(ctx, new Date(MAINTENANT.getTime() + 20 * JOUR), { choix: "effacer", phrase: "Vos factures : Les effacer." }, MAINTENANT);
    const { rows } = await surLeCompte<{ reponse: string; par: string; phrase: string; le: Date }>(
      ctx.entrepriseId,
      `SELECT factures_au_depart AS reponse, factures_au_depart_par AS par, factures_au_depart_phrase AS phrase,
              factures_au_depart_le AS le FROM entreprises WHERE id = $1`,
      [ctx.entrepriseId]
    );
    assert.equal(rows[0]?.reponse, "effacer");
    assert.equal(rows[0]?.par, ctx.utilisateurId);
    assert.equal(rows[0]?.phrase, "Vos factures : Les effacer.");
    assert.ok(rows[0]?.le);
    assert.equal((await lireLaFermeture(ctx)).choixFactures, "effacer");
  });

  // ─── DIX ANS APRÈS, L'ARCHIVE GARDÉE S'EFFACE (migration 0210) ───────────
  //
  // Un compte dont les pièces ont douze ans, fermé, sans réponse (donc
  // « garder ») : à J+30 le reste part, puis l'archive part d'un bloc. Le
  // compte « garde » d'au-dessus, aux pièces de deux mois, est le témoin : sa
  // base refuse la marque, et rien ne bouge.
  const DOUZE_ANS = 12 * 366;
  const ancien = await contexte("archive-ancienne");
  const dansAncien = await remplir(ancien, DOUZE_ANS);
  assert.ok(
    // Le jour du règlement se compte comme celui de la facture : à Paris
    // (`jourIso`, que suit `emettreFacture`). En UTC, entre minuit et une heure
    // à Paris, il tombait la veille de la facture et se faisait refuser, à
    // juste titre ; la suite rougissait à cette heure-là (7 décembre 2026).
    (await noterPaiement(ancien, dansAncien.factureId, { date: jourIso(ilYA(DOUZE_ANS)), montant: "100.00", moyen: "especes" })).ok
  );
  await fermerIlYA(ancien, 31);
  await effacerLeResteDesComptesFermes(MAINTENANT);
  const avantArchive = await lignesParTable(ancien);

  await test("le montage de l'archive porte de quoi mesurer, et le reste est déjà parti", async () => {
    for (const t of ["factures", "devis", "clients", "paiements_facture", "journal_des_paiements"]) {
      assert.ok((avantArchive[t] ?? 0) > 0, `rien dans ${t} : l'archive ne prouverait rien`);
    }
    const { rows } = await surLeCompte<{ reste: Date | null; reponse: string | null }>(
      ancien.entrepriseId,
      "SELECT reste_efface_le AS reste, factures_au_depart AS reponse FROM entreprises WHERE id = $1",
      [ancien.entrepriseId]
    );
    assert.ok(rows[0]?.reste, "le reste n'est pas parti : ce n'est pas une archive");
    assert.equal(rows[0]?.reponse, null, "le montage devait rester sans réponse, c'est le cas « garder » par défaut");
  });

  await test("la base dit la même échéance que l'écran (`echeanceConservation`)", async () => {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT set_config('app.entreprise_id', $1, true)", [garde.entrepriseId]);
      const { rows } = await c.query<{ e: string | null }>("SELECT derniere_echeance_de_l_archive($1)::text AS e", [garde.entrepriseId]);
      await c.query("COMMIT");
      // Ses pièces datent de cette année ou de la précédente : la plus tardive décide.
      const attendue = echeanceConservation(MAINTENANT, 10).toISOString().slice(0, 10);
      const plusTot = echeanceConservation(ilYA(60), 10).toISOString().slice(0, 10);
      assert.ok(rows[0]?.e === attendue || rows[0]?.e === plusTot, `la base dit ${rows[0]?.e}, l'écran ${plusTot} ou ${attendue}`);
    } finally {
      c.release();
    }
  });

  await test("la base compte l'année d'une pièce au jour du patron, comme l'écran", async () => {
    // Le 1er janvier à 0 h 30 chez lui : encore le 31 décembre en temps universel.
    const instant = "2026-12-31T23:30:00Z";
    const { rows } = await pool.query<{ e: string }>("SELECT echeance_de_conservation($1::timestamptz)::text AS e", [instant]);
    assert.strictEqual(rows[0]?.e, jourIso(echeanceConservation(new Date(instant), 10)));
    assert.strictEqual(rows[0]?.e, "2038-12-31");
  });

  await test("sans le contexte du compte, la base ne voit aucune pièce et ne conclut rien", async () => {
    const { rows } = await pool.query<{ e: string | null }>("SELECT derniere_echeance_de_l_archive($1)::text AS e", [ancien.entrepriseId]);
    assert.equal(rows[0]?.e, null);
  });

  await test("la base refuse de marquer une archive dont une pièce est dans ses dix ans", async () => {
    await effacerLeResteDesComptesFermes(MAINTENANT);
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT set_config('app.entreprise_id', $1, true)", [garde.entrepriseId]);
      await assert.rejects(
        () => c.query("UPDATE entreprises SET archive_effacee_le = now() WHERE id = $1", [garde.entrepriseId]),
        /encore dans ses dix ans/
      );
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }
  });

  await test("la base refuse de marquer un compte ouvert, quelles que soient ses pièces", async () => {
    const ouvert = await contexte("archive-ouvert");
    await assert.rejects(
      () => surLeCompte(ouvert.entrepriseId, "UPDATE entreprises SET archive_effacee_le = now() WHERE id = $1", [ouvert.entrepriseId]),
      /n'a pas d'archive gardée/
    );
  });

  await test("douze ans après : l'archive part d'un bloc, sauf ce qui reste à Cause", async () => {
    const r = await effacerLesArchivesEchues(MAINTENANT);
    assert.ok(r.archivesEffacees >= 1, `aucune archive effacée : ${JSON.stringify(r)}`);
    const apres = await lignesParTable(ancien);
    const restent = new Set<string>(TABLES_QUI_RESTENT);
    const encore = Object.entries(apres).filter(([t, n]) => n > 0 && !restent.has(t));
    assert.deepEqual(encore, [], `il reste des lignes : ${JSON.stringify(encore)}`);
    const { rows } = await surLeCompte<{ marque: Date | null }>(ancien.entrepriseId, "SELECT archive_effacee_le AS marque FROM entreprises WHERE id = $1", [ancien.entrepriseId]);
    assert.ok(rows[0]?.marque, "l'archive est partie sans être marquée : elle repasserait");
  });

  await test("l'archive de deux mois n'a pas bougé, et rien ne repasse", async () => {
    const r = await effacerLesArchivesEchues(MAINTENANT);
    assert.equal(r.archivesEffacees, 0, `une archive a été effacée au second passage : ${JSON.stringify(r)}`);
    const apres = await lignesParTable(garde);
    assert.ok(apres.factures! >= 1, "la facture d'une archive récente est partie");
    assert.ok(apres.journal_des_paiements! >= 1, "le journal d'une archive récente est parti");
  });

  console.log("\n── Prévenu avant l'effacement : la tournée du planificateur ──\n");

  await test("PRÉVENU sept jours avant : la date se pose, et la tournée suivante ne le prévient pas de nouveau", async () => {
    // `prevenirAvantLEffacement`, la tournée qu'aucune autre suite n'appelait.
    // Sous le verrou de `entreprises` (§779), une écriture de la date sans le
    // contexte du compte ne touchait rien, et l'e-mail repartait chaque nuit.
    const ctx = await contexte("prevenu");
    await fermerIlYA(ctx, JOURS_AVANT_EFFACEMENT - JOURS_AVANT_PREVENIR + 1);
    const maintenant = new Date();
    assert.ok((await prevenirAvantLEffacement(maintenant)) >= 1, "la tournée n'a prévenu aucun compte");
    const prevenuLe = async () =>
      (await surLeCompte<{ le: Date | null }>(ctx.entrepriseId, "SELECT prevenu_le AS le FROM entreprises WHERE id = $1", [ctx.entrepriseId])).rows[0].le;
    const premier = await prevenuLe();
    assert.ok(premier, "le compte prévenu n'a pas sa date : l'e-mail repartirait à la tournée suivante");
    await prevenirAvantLEffacement(new Date(maintenant.getTime() + 24 * 60 * 60 * 1000));
    assert.equal((await prevenuLe())?.getTime(), premier.getTime(), "la tournée du lendemain l'a prévenu de nouveau");
  });

  console.log(`\n${passed} réussi(s), ${failed} échec(s)`);
  await pool.end();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
