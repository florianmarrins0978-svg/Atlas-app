/**
 * COMMENCER AVANT LA FIN DU DÉLAI — la question des 14 jours, éprouvée en base.
 *
 * Sa planche du 8 décembre 2026 (`appli/soignee/accord-avant-le-delai.html`),
 * et son « tu peux coder la planche » du 9. Les règles pures vivent dans
 * `scripts/test-accord-avant-le-delai.ts` ; celle-ci tient ce que seule la
 * base peut dire :
 *
 *   · poser dans le délai sans décision n'écrit RIEN (la feuille s'ouvre) ;
 *   · « Lui demander son accord » pose, et la page du client pose la question ;
 *   · sa réponse passe par le JETON, sous `atlas_app` et la RLS : c'est le seul
 *     chemin du client, et une suite navigateur (qui traverse la RLS) ne le
 *     prouverait pas (`CLAUDE.md` §5) ;
 *   · « oui » vaut demande expresse, et plus rien n'est redemandé ;
 *   · « je préfère attendre » rend le chantier à « Sans date » ;
 *   · une réponse sur un jour que l'artisan a changé est refusée ;
 *   · « sans son accord » et « continuer sans son accord » se notent, et la
 *     question ne revient plus ;
 *   · hors du délai, rien ne change.
 *
 *   npx tsx scripts/test-accord-avant-le-delai-db.ts   (sur atlas_test, VIDE LA BASE)
 */
import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import {
  creerEnvoi,
  enregistrerLAccordDuClient,
  enregistrerReponse,
  lireParJeton,
} from "../src/server/repositories/envois-devis";
import {
  AccordADeciderError,
  accordsNonVus,
  continuerSansAccord,
  demandeDAccordDuChantier,
  marquerAccordVu,
} from "../src/server/repositories/accord-avant-le-delai";
import { jourIso } from "../src/lib/jour";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { envoisDevis } from "../src/server/db/schema";
import { desc, eq } from "drizzle-orm";
import { nettoyerBase } from "./_test-db";
import { SIGNATURE_ESSAI } from "./_signature-essai";
import type { CanalClient } from "../src/lib/canal-client";

let reussis = 0;
let echoues = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    reussis++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    echoues++;
  }
}

/** Le premier jour ouvré à `n` jours ou plus d'aujourd'hui. */
function ouvreDans(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
  return jourIso(d);
}

const PREUVE = { adresseIp: "203.0.113.7", agentUtilisateur: "Essai" };

type Ctx = { utilisateurId: string; entrepriseId: string };

/** Un devis signé sans date, par Mme Aubry : le cas de la planche. */
async function signeSansDate(
  nom: string,
  /** Le canal par lequel le devis est parti ; ailleurs que par SMS, le client a aussi une adresse e-mail. */
  canal: CanalClient = "sms"
): Promise<{ ctx: Ctx; chantierId: string; jeton: string }> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Eden Essai" },
    { email: `accord-${nom}-${Date.now()}@t.test` }
  );
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  const client = await clientsRepo.creerClient(ctx, {
    nom: "Aubry",
    civilite: "mme",
    telephone: "06 12 34 56 78",
    ...(canal === "sms" ? {} : { email: "aubry@exemple.fr" }),
  });
  await clientsRepo.mettreAJourClient(ctx, client.id, { canalCommunication: canal });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: `Pose de clôture ${nom}`, clientId: client.id });
  await chantiersRepo.mettreAJourDureeEquipe(ctx, chantier.id, { dureePrevue: "1 jour" });
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  const envoi = await creerEnvoi(ctx, {
    chantierId: chantier.id,
    devisId: devis.id,
    canal,
    datesProposees: [],
    contenuDevis: nom,
  });
  const r = await enregistrerReponse(envoi.jeton, { decision: "accepte", signature: SIGNATURE_ESSAI });
  assert.equal(r.succes, true, `La signature sans date a été refusée : ${JSON.stringify(r)}`);
  return { ctx, chantierId: chantier.id, jeton: envoi.jeton };
}

/** Le dernier envoi du chantier, lu sous SA garde : sous la RLS, une requête nue ne verrait rien. */
async function envoi(ctx: Ctx, chantierId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [e] = await tx
      .select()
      .from(envoisDevis)
      .where(eq(envoisDevis.chantierId, chantierId))
      .orderBy(desc(envoisDevis.envoyeAt))
      .limit(1);
    return e;
  });
}

async function main() {
  await nettoyerBase();
  const DANS_LE_DELAI = ouvreDans(2);
  const AUTRE_DANS_LE_DELAI = ouvreDans(5);
  const HORS_DELAI = ouvreDans(20);

  await test("poser dans le délai sans décision n'écrit rien : la feuille s'ouvre", async () => {
    const { ctx, chantierId } = await signeSansDate("rien");
    await assert.rejects(
      () => chantiersRepo.planifierChantier(ctx, chantierId, DANS_LE_DELAI),
      (e: unknown) => e instanceof AccordADeciderError && e.accord.jour === DANS_LE_DELAI && e.accord.qui === "Mme Aubry"
    );
    const poses = await chantiersRepo.creneauxDunChantier(ctx, chantierId);
    assert.equal(poses.length, 0, "Des demi-journées ont été posées avant sa décision.");
    assert.equal((await envoi(ctx, chantierId)).accordDemandeLe, null);
  });

  // **Sa règle du 26 décembre 2026** rend ce chemin atteignable : un chantier
  // au devis signé reçoit des travaux en posant (« dans tous les cas »). Les
  // travaux s'écrivent avant les créneaux, dans la même transaction : la
  // question du délai les efface avec eux, et sa décision les laisse partir.
  await test("poser dans le délai avec des travaux, sans décision : ni jour ni travail ; avec sa décision, les deux", async () => {
    const { ctx, chantierId } = await signeSansDate("travaux");
    await assert.rejects(
      () => chantiersRepo.poserDesMoities(ctx, chantierId, DANS_LE_DELAI, ["matin", "apres_midi"], ["Ramassage"]),
      (e: unknown) => e instanceof AccordADeciderError && e.accord.jour === DANS_LE_DELAI
    );
    assert.equal((await chantiersRepo.creneauxDunChantier(ctx, chantierId)).length, 0, "Un jour a été posé avant sa décision.");
    assert.deepEqual((await devisRepo.tachesDuChantier(ctx, chantierId)).taches, [], "Le travail est resté sans le jour.");
    const r = await chantiersRepo.poserDesMoities(
      ctx,
      chantierId,
      DANS_LE_DELAI,
      ["matin", "apres_midi"],
      ["Ramassage"],
      "sans_accord"
    );
    assert.ok(!("refus" in r), "refus" in r ? r.refus : "");
    assert.deepEqual((await devisRepo.tachesDuChantier(ctx, chantierId)).taches, ["Ramassage"]);
    assert.equal((await chantiersRepo.creneauxDunChantier(ctx, chantierId)).length, 2);
  });

  await test("hors du délai, rien ne change : il se pose sans question", async () => {
    const { ctx, chantierId } = await signeSansDate("hors");
    await chantiersRepo.planifierChantier(ctx, chantierId, HORS_DELAI);
    const poses = await chantiersRepo.creneauxDunChantier(ctx, chantierId);
    assert.equal(poses[0]?.jour, HORS_DELAI);
  });

  await test("« Lui demander son accord » : posé, et sa page pose la question pour CE jour", async () => {
    const { ctx, chantierId, jeton } = await signeSansDate("demander");
    await chantiersRepo.planifierChantier(ctx, chantierId, DANS_LE_DELAI, undefined, "demander");
    const e = await envoi(ctx, chantierId);
    assert.ok(e.accordDemandeLe, "La demande n'est pas notée.");
    assert.equal(e.accordDemandePour, DANS_LE_DELAI);
    const demande = await demandeDAccordDuChantier(ctx, chantierId);
    assert.equal(demande?.jeton, jeton);
    assert.equal(demande?.canal, "sms");
    assert.equal(demande?.destinataire.replace(/\s/g, ""), "0612345678");
    const page = await lireParJeton(jeton);
    assert.equal(page?.intervention?.etat, "question");
  });

  await test("par WhatsApp, la demande part au NUMÉRO, jamais à l'adresse e-mail", async () => {
    // Le client a les deux coordonnées : un ternaire « sms, sinon l'e-mail »
    // aurait ouvert WhatsApp vers son adresse (15 décembre 2026).
    const { ctx, chantierId } = await signeSansDate("whatsapp", "whatsapp");
    await chantiersRepo.planifierChantier(ctx, chantierId, DANS_LE_DELAI, undefined, "demander");
    const demande = await demandeDAccordDuChantier(ctx, chantierId);
    assert.equal(demande?.canal, "whatsapp");
    assert.equal(demande?.destinataire.replace(/\s/g, ""), "0612345678", `la demande part vers « ${demande?.destinataire} »`);
  });

  await test("elle confirme par son lien (atlas_app, RLS) : demande expresse, preuve, carte « Date confirmée »", async () => {
    const { ctx, chantierId, jeton } = await signeSansDate("oui");
    await chantiersRepo.planifierChantier(ctx, chantierId, DANS_LE_DELAI, undefined, "demander");
    const r = await enregistrerLAccordDuClient(jeton, { choix: "oui", jour: DANS_LE_DELAI, ...PREUVE });
    assert.deepEqual(r, { succes: true });
    const e = await envoi(ctx, chantierId);
    assert.equal(e.accordReponse, "oui");
    assert.equal(e.demarrageAnticipe, true, "Son « oui » ne vaut pas demande expresse.");
    assert.equal(e.accordAdresseIp, PREUVE.adresseIp);
    const page = await lireParJeton(jeton);
    assert.deepEqual(page?.intervention, { etat: "confirme", jour: DANS_LE_DELAI });

    const cartes = await accordsNonVus(ctx);
    assert.equal(cartes.length, 1);
    assert.equal(cartes[0].reponse, "oui");
    assert.equal(cartes[0].qui, "Mme Aubry");
    await marquerAccordVu(ctx, cartes[0].envoiId);
    assert.equal((await accordsNonVus(ctx)).length, 0, "« J'ai vu » ne range pas la carte.");

    // Une fois son accord donné, déplacer dans le délai ne redemande rien.
    await chantiersRepo.planifierChantier(ctx, chantierId, AUTRE_DANS_LE_DELAI);
  });

  await test("elle préfère attendre : le chantier revient dans « Sans date »", async () => {
    const { ctx, chantierId, jeton } = await signeSansDate("attendre");
    await chantiersRepo.planifierChantier(ctx, chantierId, DANS_LE_DELAI, undefined, "demander");
    const r = await enregistrerLAccordDuClient(jeton, { choix: "attendre", jour: DANS_LE_DELAI, ...PREUVE });
    assert.deepEqual(r, { succes: true });
    assert.equal((await chantiersRepo.creneauxDunChantier(ctx, chantierId)).length, 0, "Le chantier est resté posé.");
    const page = await lireParJeton(jeton);
    assert.equal(page?.intervention?.etat, "attendre");
    const cartes = await accordsNonVus(ctx);
    assert.equal(cartes[0]?.reponse, "attendre");
  });

  await test("une réponse sur un jour que l'artisan a changé est refusée", async () => {
    const { ctx, chantierId, jeton } = await signeSansDate("change");
    await chantiersRepo.planifierChantier(ctx, chantierId, DANS_LE_DELAI, undefined, "demander");
    await chantiersRepo.planifierChantier(ctx, chantierId, AUTRE_DANS_LE_DELAI, undefined, "demander");
    const r = await enregistrerLAccordDuClient(jeton, { choix: "oui", jour: DANS_LE_DELAI, ...PREUVE });
    assert.equal(r.succes, false);
    assert.equal((await envoi(ctx, chantierId)).demarrageAnticipe, false);
  });

  await test("« Ajouter sans son accord » : noté avec qui, et plus jamais redemandé", async () => {
    const { ctx, chantierId, jeton } = await signeSansDate("sans");
    await chantiersRepo.planifierChantier(ctx, chantierId, DANS_LE_DELAI, undefined, "sans_accord");
    const e = await envoi(ctx, chantierId);
    assert.ok(e.poseSansAccordLe, "Le jour et l'heure de son geste ne sont pas notés.");
    assert.equal(e.poseSansAccordPar, ctx.utilisateurId);
    await chantiersRepo.planifierChantier(ctx, chantierId, AUTRE_DANS_LE_DELAI);
    assert.equal((await lireParJeton(jeton))?.intervention, null, "Sa page pose une question qui n'a plus lieu d'être.");
  });

  await test("« Continuer sans son accord » : sa page ne pose plus la question", async () => {
    const { ctx, chantierId, jeton } = await signeSansDate("continuer");
    await chantiersRepo.planifierChantier(ctx, chantierId, DANS_LE_DELAI, undefined, "demander");
    assert.equal(await continuerSansAccord(ctx, chantierId), true);
    const r = await enregistrerLAccordDuClient(jeton, { choix: "oui", jour: DANS_LE_DELAI, ...PREUVE });
    assert.equal(r.succes, false);
    assert.equal(await continuerSansAccord(ctx, chantierId), false, "Un second « sans son accord » a été écrit.");
  });

  await test("un jeton inconnu ne trouve rien", async () => {
    const r = await enregistrerLAccordDuClient("x".repeat(43), { choix: "oui", jour: DANS_LE_DELAI, ...PREUVE });
    assert.deepEqual(r, { succes: false, motif: "introuvable" });
  });

  console.log(`\n${reussis} réussi(s), ${echoues} échoué(s)`);
  await pool.end();
  if (echoues > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
