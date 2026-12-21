/**
 * LES NOTIFICATIONS SUR LE TÉLÉPHONE, éprouvées en base (sa planche du
 * 8 décembre 2026, codée le 9). Les règles pures vivent dans
 * `test-notifications-telephone.ts` ; celle-ci tient ce que seule la base dit :
 *
 *   · un téléphone s'abonne une fois, et une adresse hors des services
 *     reconnus ne s'inscrit pas ;
 *   · l'entreprise d'à côté n'atteint pas cet appareil (RLS, sous `atlas_app`) ;
 *   · dix appareils au plus par entreprise ;
 *   · la réponse d'un client part par le JETON, sous la RLS, avec les mots de
 *     la carte, le chantier et le client, jamais son message ; et seulement si
 *     « Réponse à un devis » est choisi ;
 *   · un abonnement mort (410) est oublié ;
 *   · la tournée ne sonne rien la nuit, sonne un devis qui tarde une fois, et
 *     ne le redit pas à la tournée suivante ;
 *   · chaque entreprise sonne à SES heures : la nuit si elle l'a choisi, toute
 *     la journée si la fin égale le début ; une heure hors du cadran ne
 *     s'enregistre pas.
 *
 * Aucun réseau : `fetch` est remplacé par un témoin qui garde ce qui serait
 * parti, et le message est déchiffré comme le ferait le téléphone.
 *
 *   npx tsx scripts/test-notifications-telephone-db.ts   (sur atlas_test, VIDE LA BASE)
 */
import assert from "node:assert/strict";
import { and, eq, sql } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { _reinitialiserEnvPourTests } from "../src/server/env";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import { creerEnvoi, enregistrerReponse } from "../src/server/repositories/envois-devis";
import { ecrireReglagesRappels } from "../src/server/repositories/rappels";
import {
  abonnerCeTelephone,
  ecrireChoixTelephone,
  ecrireHeuresDesRappels,
  envoyerUnEssai,
  lireEtatTelephone,
  pousserLaReponseDuClient,
  tourneeDesNotifications,
} from "../src/server/repositories/notifications-telephone";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { abonnementsNotifications, envoisDevis, notificationsPoussees } from "../src/server/db/schema";
import { nettoyerBase } from "./_test-db";
import { SIGNATURE_ESSAI } from "./_signature-essai";
import { nouvellesClesVapid } from "./cles-notifications.mjs";
import { dechiffrerCommeLeNavigateur, navigateurDEssai } from "./_navigateur-push-essai";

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

type Ctx = { utilisateurId: string; entrepriseId: string };

/** Ce qui serait parti sur le réseau, et la réponse que le service fait. */
const partis: { adresse: string; corps: Buffer; entetes: Record<string, string> }[] = [];
let reponseDuService = 201;
globalThis.fetch = (async (adresse: string | URL | Request, init?: RequestInit) => {
  partis.push({
    adresse: String(adresse),
    corps: Buffer.from(init?.body as Uint8Array),
    entetes: init?.headers as Record<string, string>,
  });
  return new Response(null, { status: reponseDuService });
}) as typeof fetch;

async function entreprise(nom: string): Promise<Ctx> {
  const { entreprise: e, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Eden ${nom}` },
    { email: `notif-${nom}-${Date.now()}@t.test` }
  );
  return { utilisateurId, entrepriseId: e.id };
}

/** Un devis envoyé à Mr. Faucher, sur « Reprise de toiture ». */
async function devisEnvoye(ctx: Ctx, nom: string): Promise<{ jeton: string; chantierId: string }> {
  const client = await clientsRepo.creerClient(ctx, { nom: "Faucher", civilite: "mr", telephone: "06 12 34 56 78" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: `Reprise de toiture ${nom}`, clientId: client.id });
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  const envoi = await creerEnvoi(ctx, { chantierId: chantier.id, devisId: devis.id, canal: "sms", datesProposees: [], contenuDevis: nom });
  return { jeton: envoi.jeton, chantierId: chantier.id };
}

async function appareils(ctx: Ctx) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.select().from(abonnementsNotifications).where(eq(abonnementsNotifications.entrepriseId, ctx.entrepriseId))
  );
}

async function main() {
  await nettoyerBase();
  const cles = nouvellesClesVapid();
  process.env.VAPID_PUBLIC_KEY = cles.publique;
  process.env.VAPID_PRIVATE_KEY = cles.privee;
  _reinitialiserEnvPourTests();

  const a = await entreprise("a");
  const b = await entreprise("b");
  const telephone = navigateurDEssai("https://web.push.apple.com/QGuQyavXutnMHqv-essai");

  await test("un téléphone s'abonne une fois ; une adresse hors des services ne s'inscrit pas", async () => {
    assert.equal(await abonnerCeTelephone(a, telephone.abonnement), true);
    assert.equal(await abonnerCeTelephone(a, telephone.abonnement), true, "le rejouer à l'ouverture de l'écran doit passer");
    assert.equal((await appareils(a)).length, 1, "un même téléphone ne s'inscrit qu'une fois");
    const pirate = navigateurDEssai("https://169.254.169.254/latest/meta-data");
    assert.equal(await abonnerCeTelephone(a, pirate.abonnement), false);
    assert.equal((await appareils(a)).length, 1);
    const etat = await lireEtatTelephone(a);
    assert.equal(etat.clePublique, cles.publique);
    assert.deepEqual(etat.choix, ["reponse-devis"], "par défaut, seules les réponses sonnent");
    assert.deepEqual(etat.heures, { debut: 8, fin: 20 }, "par défaut, de 8 h à 20 h");
  });

  await test("l'entreprise d'à côté n'atteint pas cet appareil", async () => {
    partis.length = 0;
    assert.deepEqual(await envoyerUnEssai(b, telephone.abonnement.endpoint), { issue: "inconnu" });
    assert.equal(partis.length, 0, "un essai est parti vers le téléphone d'une autre entreprise");
    assert.equal((await appareils(b)).length, 0);
    assert.deepEqual(await envoyerUnEssai(a, telephone.abonnement.endpoint), { issue: "parti" });
    assert.equal(partis.length, 1);
    const message = JSON.parse(dechiffrerCommeLeNavigateur(partis[0].corps, telephone.privee, telephone.publique, telephone.secret));
    assert.deepEqual(message, { titre: "Essai", corps: "Les réponses de vos clients arriveront ainsi.", lien: "/reglages/notifications" });
    assert.match(partis[0].entetes.Authorization, new RegExp(`^vapid t=.+, k=${cles.publique}$`));
  });

  await test("dix appareils au plus par entreprise", async () => {
    const c = await entreprise("c");
    for (let i = 0; i < 12; i++) {
      assert.equal(await abonnerCeTelephone(c, navigateurDEssai(`https://fcm.googleapis.com/fcm/send/essai-${i}`).abonnement), true);
    }
    assert.equal((await appareils(c)).length, 10);
  });

  await test("la réponse d'un client sonne, avec les mots de la carte et jamais son message", async () => {
    const { jeton } = await devisEnvoye(a, "1");
    const r = await enregistrerReponse(jeton, { decision: "correction", precision: "Le code du portail est 4521." });
    assert.equal(r.succes, true, JSON.stringify(r));
    partis.length = 0;
    await pousserLaReponseDuClient(jeton);
    assert.equal(partis.length, 1, "la notification n'est pas partie");
    assert.equal(partis[0].adresse, telephone.abonnement.endpoint);
    assert.equal(partis[0].entetes.Urgency, "high");
    const texte = dechiffrerCommeLeNavigateur(partis[0].corps, telephone.privee, telephone.publique, telephone.secret);
    assert.deepEqual(JSON.parse(texte), { titre: "Correction demandée", corps: "Reprise de toiture 1, Mr. Faucher.", lien: "/" });
    assert.ok(!texte.includes("4521"), "le message du client est parti sur l'écran verrouillé");
  });

  await test("une réponse ne sonne pas quand « Réponse à un devis » est coupé", async () => {
    assert.deepEqual(await ecrireChoixTelephone(a, []), []);
    const { jeton } = await devisEnvoye(a, "2");
    assert.equal((await enregistrerReponse(jeton, { decision: "accepte", signature: SIGNATURE_ESSAI })).succes, true);
    partis.length = 0;
    await pousserLaReponseDuClient(jeton);
    assert.equal(partis.length, 0);
    await ecrireChoixTelephone(a, ["reponse-devis"]);
  });

  await test("un jeton inconnu ne fait rien partir, et ne lève pas", async () => {
    partis.length = 0;
    await pousserLaReponseDuClient("jeton-qui-n-existe-pas");
    assert.equal(partis.length, 0);
  });

  await test("un abonnement mort (410) est oublié", async () => {
    const d = await entreprise("d");
    const mort = navigateurDEssai("https://fcm.googleapis.com/fcm/send/mort");
    await abonnerCeTelephone(d, mort.abonnement);
    const { jeton } = await devisEnvoye(d, "3");
    await enregistrerReponse(jeton, { decision: "refuse" });
    reponseDuService = 410;
    try {
      await pousserLaReponseDuClient(jeton);
    } finally {
      reponseDuService = 201;
    }
    assert.equal((await appareils(d)).length, 0);
  });

  await test("la tournée : rien la nuit, un devis qui tarde sonne une fois, puis se tait", async () => {
    const e = await entreprise("e");
    const tel = navigateurDEssai("https://web.push.apple.com/tournee");
    await abonnerCeTelephone(e, tel.abonnement);
    await ecrireChoixTelephone(e, ["devis-sans-reponse"]);
    await ecrireReglagesRappels(e, { devisSansReponseJours: 7 });
    const { chantierId } = await devisEnvoye(e, "4");
    const matin = new Date();
    matin.setUTCHours(9, 0, 0, 0);
    await withEntreprise(e.utilisateurId, e.entrepriseId, (tx) =>
      tx
        .update(envoisDevis)
        .set({ envoyeAt: new Date(matin.getTime() - 10 * 24 * 3600 * 1000) })
        .where(and(eq(envoisDevis.chantierId, chantierId), eq(envoisDevis.entrepriseId, e.entrepriseId)))
    );

    const nuit = new Date(matin);
    nuit.setUTCHours(2, 0, 0, 0);
    partis.length = 0;
    const deNuit = await tourneeDesNotifications(nuit);
    assert.equal(partis.filter((p) => p.adresse === tel.abonnement.endpoint).length, 0, "un rappel a sonné à 3 h");
    assert.ok(deNuit.horsHeures >= 1, `la nuit, elle devait attendre : ${JSON.stringify(deNuit)}`);

    const premiere = await tourneeDesNotifications(matin);
    const versLui = partis.filter((p) => p.adresse === tel.abonnement.endpoint);
    assert.equal(versLui.length, 1, `attendu une notification, ${JSON.stringify(premiere)}`);
    const message = JSON.parse(dechiffrerCommeLeNavigateur(versLui[0].corps, tel.privee, tel.publique, tel.secret));
    assert.equal(message.titre, "Devis sans réponse");
    assert.equal(message.corps, "Reprise de toiture 4.");
    const retenues = await withEntreprise(e.utilisateurId, e.entrepriseId, (tx) =>
      tx.select({ n: sql<number>`count(*)::int` }).from(notificationsPoussees).where(eq(notificationsPoussees.entrepriseId, e.entrepriseId))
    );
    assert.equal(retenues[0].n, 1, "la tournée n'a pas retenu ce qu'elle a fait sonner");

    partis.length = 0;
    await tourneeDesNotifications(new Date(matin.getTime() + 3600 * 1000));
    assert.equal(partis.filter((p) => p.adresse === tel.abonnement.endpoint).length, 0, "le même devis a sonné deux fois");
  });

  await test("chacune à ses heures : la nuit si elle l'a choisi, toute la journée si la fin égale le début", async () => {
    const matin = new Date();
    matin.setUTCHours(9, 0, 0, 0);
    const nuit = new Date(matin);
    nuit.setUTCHours(2, 0, 0, 0);
    /** Une entreprise dont un devis tarde depuis dix jours, et qui le fait sonner. */
    async function quiTarde(nom: string) {
      const ctx = await entreprise(nom);
      const tel = navigateurDEssai(`https://web.push.apple.com/heures-${nom}`);
      await abonnerCeTelephone(ctx, tel.abonnement);
      await ecrireChoixTelephone(ctx, ["devis-sans-reponse"]);
      await ecrireReglagesRappels(ctx, { devisSansReponseJours: 7 });
      const { chantierId } = await devisEnvoye(ctx, nom);
      await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
        tx
          .update(envoisDevis)
          .set({ envoyeAt: new Date(matin.getTime() - 10 * 24 * 3600 * 1000) })
          .where(and(eq(envoisDevis.chantierId, chantierId), eq(envoisDevis.entrepriseId, ctx.entrepriseId)))
      );
      return { ctx, adresse: tel.abonnement.endpoint };
    }
    const deNuit = await quiTarde("nuit");
    const touteLaJournee = await quiTarde("toute");
    assert.deepEqual(await ecrireHeuresDesRappels(deNuit.ctx, { debut: 22, fin: 6 }), { debut: 22, fin: 6 });
    assert.deepEqual(await ecrireHeuresDesRappels(touteLaJournee.ctx, { debut: 5, fin: 5 }), { debut: 5, fin: 5 });
    assert.deepEqual((await lireEtatTelephone(deNuit.ctx)).heures, { debut: 22, fin: 6 });

    // Une heure hors du cadran ne s'enregistre pas, et rien ne bouge.
    assert.equal(await ecrireHeuresDesRappels(deNuit.ctx, { debut: 24, fin: 6 }), null);
    assert.equal(await ecrireHeuresDesRappels(deNuit.ctx, { debut: 22, fin: "6" }), null);
    assert.deepEqual((await lireEtatTelephone(deNuit.ctx)).heures, { debut: 22, fin: 6 });

    const versChacune = () => ({
      nuit: partis.filter((p) => p.adresse === deNuit.adresse).length,
      toute: partis.filter((p) => p.adresse === touteLaJournee.adresse).length,
    });
    partis.length = 0;
    await tourneeDesNotifications(matin);
    assert.deepEqual(versChacune(), { nuit: 0, toute: 1 }, "le matin, seule celle qui sonne toute la journée");

    partis.length = 0;
    await tourneeDesNotifications(nuit);
    assert.deepEqual(versChacune(), { nuit: 1, toute: 0 }, "à 3 h, celle de la nuit ; l'autre a déjà sonné");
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
