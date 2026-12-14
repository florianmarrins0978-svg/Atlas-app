import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { db, pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { rangerDossier } from "../src/server/repositories/dossiers-comptables";
import {
  accesDeLEntreprise,
  clientDuComptable,
  comptableDeLaSession,
  demanderUnCodeComptable,
  entrerAvecLeCode,
  fermerLaSessionComptable,
  fichierPourLeComptable,
  inviterUnComptable,
  retirerUnComptable,
} from "../src/server/repositories/acces-comptables";
import { empreinteDuCode, empreinteDuJeton } from "../src/server/empreinte-du-code";
import { enregistrerObjet } from "../src/server/storage";
import { getEnv } from "../src/server/env";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

// ═══════════════════════════════════════════════════════════════════════════
// L'ACCÈS PERMANENT DU COMPTABLE, lot A (migration 0231)
// ═══════════════════════════════════════════════════════════════════════════
//
// **Une suite BASE, sous `atlas_app`** : le comptable n'a aucune adhésion, et
// tout ce qu'il voit passe par des politiques dédiées. Une suite navigateur
// traverse la RLS et ne verrait pas une fuite (`CLAUDE.md` §5). Ce qu'elle
// défend :
//   · le patron invite, l'adresse entre en minuscules, trois au plus ;
//   · une autre entreprise ne voit ni ne retire ces accès ;
//   · une adresse jamais invitée ne reçoit rien, et la réponse est la même ;
//   · le code juste ouvre une session, dont la base ne garde que l'empreinte ;
//   · la session voit TOUS ses clients, et rien d'autre ;
//   · un dossier se télécharge, et le patron le lit au journal ;
//   · retirer coupe à l'instant ; se déconnecter et expirer aussi.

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

async function contexte(nom: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom }, { email: `${nom.replace(/\W/g, "").toLowerCase()}-${Date.now()}@t.test` });
  return { utilisateurId, entrepriseId: entreprise.id };
}

// L'heure réelle, et non une date figée : le ménage des sessions finies lit
// `now()` en base, et une date figée deviendrait « passée » dès demain.
const MAINTENANT = new Date();
const plus = (minutes: number) => new Date(MAINTENANT.getTime() + minutes * 60_000);
const PORTE = "http://localhost:3000/comptable/connexion";
const CLAIRE = "c.martin@cabinet.test";

/** Ce que la base garde sous l'adresse : le code se lit par la même politique que le dépôt. */
async function sousLAdresse<T>(email: string, fn: (tx: typeof db) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.comptable_email', ${email}, true)`);
    return fn(tx as unknown as typeof db);
  });
}

async function codesEnBase(email: string): Promise<number> {
  const r = await sousLAdresse(email, (tx) => tx.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM codes_comptables`));
  return (r as unknown as { rows: { n: number }[] }).rows[0].n;
}

/**
 * Le code part par e-mail et ne se lit nulle part : la suite pose le sien,
 * par la même politique, comme si elle avait lu l'e-mail.
 */
async function poserLeCode(email: string, code: string) {
  await sousLAdresse(email, (tx) =>
    tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode(code, email, getEnv().authSecret)}`)
  );
}

async function entrer(email: string, quand: Date): Promise<string> {
  assert.deepEqual(await demanderUnCodeComptable(email, quand), { ok: true });
  await poserLeCode(email, "424242");
  const r = await entrerAvecLeCode(email, "424242", quand);
  assert.ok(r.ok, JSON.stringify(r));
  return (r as { jeton: string }).jeton;
}

async function main() {
  await nettoyerBase();
  const a = await contexte("Atelier Démo");
  const b = await contexte("Bâti Sud");

  // Un dossier chez chacun, avec son PDF rangé pour de vrai.
  const pdfA = await enregistrerObjet(`entreprises/${a.entrepriseId}/dossiers`, Buffer.from("%PDF A novembre"), ".pdf", "application/pdf");
  const dossierA = await rangerDossier(a, { du: "2026-11-01", au: "2026-11-30", fichierCle: pdfA.storageKey, tailleOctets: pdfA.tailleOctets, empreinte: "a".repeat(64), gardeJusquAu: "2036-11-30", excelCle: null, fecCle: null });
  assert.ok(dossierA.ok);
  const idA = (dossierA as { id: string }).id;
  const pdfB = await enregistrerObjet(`entreprises/${b.entrepriseId}/dossiers`, Buffer.from("%PDF B octobre"), ".pdf", "application/pdf");
  const dossierB = await rangerDossier(b, { du: "2026-10-01", au: "2026-10-31", fichierCle: pdfB.storageKey, tailleOctets: pdfB.tailleOctets, empreinte: "b".repeat(64), gardeJusquAu: "2036-10-31", excelCle: null, fecCle: null });
  const idB = (dossierB as { id: string }).id;

  await test("le patron invite : l'adresse entre en minuscules, la personne attend sa première connexion", async () => {
    const r = await inviterUnComptable(a, { email: "  C.Martin@Cabinet.TEST ", nom: " Claire   Martin " }, PORTE);
    assert.deepEqual(r, { ok: true, envoye: true });
    const { personnes, journal } = await accesDeLEntreprise(a);
    assert.equal(personnes.length, 1);
    assert.equal(personnes[0].email, CLAIRE);
    assert.equal(personnes[0].nom, "Claire Martin");
    assert.equal(personnes[0].premiereConnexion, null);
    assert.equal(journal.length, 0);
  });

  await test("les refus de l'invitation : déjà invitée, adresse, nom, et trois au plus", async () => {
    assert.deepEqual(await inviterUnComptable(a, { email: CLAIRE, nom: "Claire" }, PORTE), { ok: false, raison: "Cette personne est déjà invitée." });
    assert.deepEqual(await inviterUnComptable(a, { email: "pas-une-adresse", nom: "X" }, PORTE), { ok: false, raison: "Cette adresse e-mail ne semble pas complète." });
    assert.deepEqual(await inviterUnComptable(a, { email: "x@cabinet.test", nom: "  " }, PORTE), { ok: false, raison: "Son nom manque." });
    assert.ok((await inviterUnComptable(a, { email: "expert@cabinet.test", nom: "Paul Lemoine" }, PORTE)).ok);
    assert.ok((await inviterUnComptable(a, { email: "stagiaire@cabinet.test", nom: "Léa" }, PORTE)).ok);
    assert.deepEqual(await inviterUnComptable(a, { email: "quatre@cabinet.test", nom: "Quatre" }, PORTE), { ok: false, raison: "Trois personnes ont déjà accès. Retirez-en une d’abord." });
    assert.equal((await accesDeLEntreprise(a)).personnes.length, 3);
  });

  await test("une autre entreprise ne voit ni ne retire ces accès", async () => {
    assert.equal((await accesDeLEntreprise(b)).personnes.length, 0);
    const [claire] = (await accesDeLEntreprise(a)).personnes;
    assert.deepEqual(await retirerUnComptable(b, claire.id, MAINTENANT), { ok: false, raison: "Cet accès n’existe plus." });
    assert.equal((await accesDeLEntreprise(a)).personnes.length, 3);
  });

  await test("une adresse jamais invitée : la même réponse, et aucun code en base", async () => {
    assert.deepEqual(await demanderUnCodeComptable("inconnue@ailleurs.test", MAINTENANT), { ok: true });
    assert.equal(await codesEnBase("inconnue@ailleurs.test"), 0);
    assert.deepEqual(await entrerAvecLeCode("inconnue@ailleurs.test", "000000", MAINTENANT), { ok: false, raison: "Code incorrect.", codeMort: false });
  });

  await test("un code redemandé trop vite ne repart pas, et la réponse ne le dit pas", async () => {
    assert.deepEqual(await demanderUnCodeComptable(CLAIRE, MAINTENANT), { ok: true });
    assert.equal(await codesEnBase(CLAIRE), 1);
    await poserLeCode(CLAIRE, "111111");
    assert.deepEqual(await demanderUnCodeComptable(CLAIRE, plus(0.1)), { ok: true });
    // Le code d'avant vit toujours : aucun nouveau n'a été tiré.
    assert.ok((await entrerAvecLeCode(CLAIRE, "111111", plus(0.2))).ok);
  });

  await test("cinq mauvais codes tuent le code, le bon ne passe plus", async () => {
    assert.deepEqual(await demanderUnCodeComptable(CLAIRE, plus(1)), { ok: true });
    await poserLeCode(CLAIRE, "123456");
    for (let i = 0; i < 4; i++) assert.deepEqual(await entrerAvecLeCode(CLAIRE, "654321", plus(1)), { ok: false, raison: "Code incorrect.", codeMort: false });
    assert.deepEqual(await entrerAvecLeCode(CLAIRE, "654321", plus(1)), { ok: false, raison: "Trop d’essais. Demandez un nouveau code.", codeMort: true });
    assert.equal((await entrerAvecLeCode(CLAIRE, "123456", plus(1))).ok, false);
  });

  await test("un code expiré ne passe plus", async () => {
    assert.deepEqual(await demanderUnCodeComptable(CLAIRE, plus(20)), { ok: true });
    await poserLeCode(CLAIRE, "777777");
    assert.deepEqual(await entrerAvecLeCode(CLAIRE, "777777", plus(40)), { ok: false, raison: "Ce code a expiré. Demandez-en un nouveau.", codeMort: true });
  });

  let jeton = "";
  await test("le code juste ouvre une session : la base n'en garde que l'empreinte, le patron lit la connexion", async () => {
    jeton = await entrer(CLAIRE, plus(60));
    assert.equal(jeton.length, 43);
    const s = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('app.session_comptable', ${empreinteDuJeton(jeton)}, true)`);
      return tx.execute<{ jeton_empreinte: string; email: string }>(sql`SELECT jeton_empreinte, email FROM sessions_comptables`);
    });
    const lignes = (s as unknown as { rows: { jeton_empreinte: string; email: string }[] }).rows;
    assert.equal(lignes.length, 1);
    assert.equal(lignes[0].email, CLAIRE);
    assert.notEqual(lignes[0].jeton_empreinte, jeton);
    assert.equal(await codesEnBase(CLAIRE), 0);
    const claire = (await accesDeLEntreprise(a)).personnes.find((p) => p.email === CLAIRE)!;
    assert.ok(claire.premiereConnexion);
  });

  await test("la session voit son client, et seulement lui", async () => {
    const moi = await comptableDeLaSession(jeton);
    assert.ok(moi);
    assert.equal(moi.email, CLAIRE);
    assert.deepEqual(moi.clients.map((c) => [c.entreprise, c.dossiers, c.dernierAu]), [["Atelier Démo", 1, "2026-11-30"]]);
  });

  await test("un second artisan l'invite : son client apparaît dans la même session", async () => {
    assert.ok((await inviterUnComptable(b, { email: CLAIRE, nom: "Claire Martin" }, PORTE)).ok);
    const moi = (await comptableDeLaSession(jeton))!;
    assert.deepEqual(moi.clients.map((c) => c.entreprise), ["Atelier Démo", "Bâti Sud"]);
  });

  await test("chaque client montre ses dossiers, jamais ceux d'un autre", async () => {
    const moi = (await comptableDeLaSession(jeton))!;
    const [accesA, accesB] = moi.clients.map((c) => c.accesId);
    const chezA = (await clientDuComptable(jeton, accesA))!;
    assert.equal(chezA.entreprise, "Atelier Démo");
    assert.deepEqual(chezA.dossiers.map((d) => d.id), [idA]);
    const chezB = (await clientDuComptable(jeton, accesB))!;
    assert.deepEqual(chezB.dossiers.map((d) => d.id), [idB]);
    // Le dossier de B ne se télécharge pas par l'accès de A.
    assert.equal(await fichierPourLeComptable(jeton, accesA, idB, "pdf", plus(62)), null);
  });

  await test("l'accès d'un autre comptable du même client ne s'ouvre pas avec sa session", async () => {
    const expert = (await accesDeLEntreprise(a)).personnes.find((p) => p.email === "expert@cabinet.test")!;
    assert.equal(await clientDuComptable(jeton, expert.id), null);
    assert.equal(await fichierPourLeComptable(jeton, expert.id, idA, "pdf", plus(62)), null);
  });

  await test("un dossier se télécharge, et le patron le lit au journal ; un FEC absent ne rend rien", async () => {
    const accesA = (await comptableDeLaSession(jeton))!.clients[0].accesId;
    const f = (await fichierPourLeComptable(jeton, accesA, idA, "pdf", plus(63)))!;
    assert.equal(Buffer.from(f.contenu).toString(), "%PDF A novembre");
    assert.equal(f.nom, "Dossier justifié du 2026-11-01 au 2026-11-30.pdf");
    assert.equal(await fichierPourLeComptable(jeton, accesA, idA, "fec", plus(63)), null);
    const { journal } = await accesDeLEntreprise(a);
    assert.deepEqual(journal.map((j) => [j.fichier, j.nom]), [["Dossier justifié du 2026-11-01 au 2026-11-30.pdf", "Claire Martin"]]);
    // Le journal de B ne voit rien de ce que A a donné.
    assert.equal((await accesDeLEntreprise(b)).journal.length, 0);
  });

  await test("un jeton inventé ou mal formé n'ouvre rien", async () => {
    assert.equal(await comptableDeLaSession("x".repeat(43)), null);
    assert.equal(await comptableDeLaSession("court"), null);
    assert.equal(await comptableDeLaSession(`${jeton}'--`), null);
  });

  await test("retirer coupe à l'instant ; le journal garde ce qui a été téléchargé", async () => {
    const claire = (await accesDeLEntreprise(a)).personnes.find((p) => p.email === CLAIRE)!;
    const accesA = (await comptableDeLaSession(jeton))!.clients[0].accesId;
    assert.deepEqual(await retirerUnComptable(a, claire.id, plus(64)), { ok: true });
    assert.deepEqual((await comptableDeLaSession(jeton))!.clients.map((c) => c.entreprise), ["Bâti Sud"]);
    assert.equal(await clientDuComptable(jeton, accesA), null);
    assert.equal(await fichierPourLeComptable(jeton, accesA, idA, "pdf", plus(64)), null);
    const apres = await accesDeLEntreprise(a);
    assert.equal(apres.personnes.some((p) => p.email === CLAIRE), false);
    assert.equal(apres.journal.length, 1);
    assert.deepEqual(await retirerUnComptable(a, claire.id, plus(65)), { ok: false, raison: "Cet accès n’existe plus." });
  });

  await test("se déconnecter ferme la session ; la suivante fait le ménage des sessions finies", async () => {
    await fermerLaSessionComptable(jeton, plus(70));
    assert.equal(await comptableDeLaSession(jeton), null);
    const finies = async () => {
      const r = await sousLAdresse(CLAIRE, (tx) => tx.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM sessions_comptables`));
      return (r as unknown as { rows: { n: number }[] }).rows[0].n;
    };
    // Sous la seule adresse, on ne voit que les sessions finies : celle-ci.
    assert.equal(await finies(), 1);
    const nouveau = await entrer(CLAIRE, plus(80));
    assert.equal(await finies(), 0);
    assert.ok(await comptableDeLaSession(nouveau));
  });

  // **Sa décision du 14 décembre 2026 : « tout le temps, sans limite ».** Une
  // session ne finit qu'à la déconnexion, ou quand plus aucun accès ne s'ouvre.
  await test("une session ne finit pas d'elle-même : rien ne la borne dans le temps", async () => {
    const nouveau = await entrer(CLAIRE, plus(90));
    assert.ok(await comptableDeLaSession(nouveau));
    // Aucune échéance en base : seules la déconnexion et le retrait la ferment.
    const { rows } = await pool.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'sessions_comptables' ORDER BY column_name`
    );
    assert.deepEqual(rows.map((r: { column_name: string }) => r.column_name), ["email", "fermee_le", "id", "jeton_empreinte", "ouverte_le"]);
  });

  await test("une adresse dont tous les accès sont retirés n'entre plus", async () => {
    const chezB = (await accesDeLEntreprise(b)).personnes.find((p) => p.email === CLAIRE)!;
    assert.deepEqual(await retirerUnComptable(b, chezB.id, plus(100)), { ok: true });
    assert.deepEqual(await demanderUnCodeComptable(CLAIRE, plus(100)), { ok: true });
    assert.equal(await codesEnBase(CLAIRE), 0);
  });

  await test("sans contexte, aucune des quatre tables ne rend une ligne", async () => {
    const r = await db.transaction((tx) =>
      tx.execute<{ a: number; c: number; s: number; j: number }>(sql`SELECT
        (SELECT count(*) FROM acces_comptables)::int AS a,
        (SELECT count(*) FROM codes_comptables)::int AS c,
        (SELECT count(*) FROM sessions_comptables)::int AS s,
        (SELECT count(*) FROM journal_comptable)::int AS j`)
    );
    assert.deepEqual((r as unknown as { rows: unknown[] }).rows[0], { a: 0, c: 0, s: 0, j: 0 });
  });

  await test("le patron ne peut ni réécrire un accès ni effacer le journal", async () => {
    const [une] = (await accesDeLEntreprise(a)).personnes;
    const refus = async (requete: ReturnType<typeof sql>) => {
      try {
        await withEntreprise(a.utilisateurId, a.entrepriseId, (tx) => tx.execute(requete));
        return null;
      } catch (err) {
        const e = err as { code?: string; cause?: { code?: string } };
        return e?.cause?.code ?? e?.code ?? "inconnu";
      }
    };
    assert.equal(await refus(sql`UPDATE acces_comptables SET email = 'pirate@ailleurs.test' WHERE id = ${une.id}`), "42501");
    assert.equal(await refus(sql`DELETE FROM journal_comptable`), "42501");
  });

  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  await fermerLimiteur();
  await pool.end();
  if (failed) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
