import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { db } from "../src/server/db/client";
import { accesDeLEntreprise, demanderUnCodeComptable, entrerAvecLeCode, inviterUnComptable } from "../src/server/repositories/acces-comptables";
import { empreinteDuCode } from "../src/server/empreinte-du-code";
import { getEnv } from "../src/server/env";
import type { Ctx } from "../src/server/repositories/context";

/** Ce que la base garde sous l'adresse : le code se lit par la même politique que le dépôt. */
export async function sousLAdresse<T>(email: string, fn: (tx: typeof db) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.comptable_email', ${email}, true)`);
    return fn(tx as unknown as typeof db);
  });
}

/**
 * Le code part par e-mail et ne se lit nulle part : la suite pose le sien,
 * par la même politique, comme si elle avait lu l'e-mail. L'adresse se redit
 * dans la requête : le rôle des suites navigateur traverse la politique, et
 * poserait sinon ce code à toutes les comptables.
 */
export async function poserLeCode(email: string, code: string) {
  const { rowCount } = await sousLAdresse(email, (tx) => tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode(code, email, getEnv().authSecret)} WHERE email = ${email}`));
  assert.equal(rowCount, 1, `aucun code n'attend ${email}`);
}

/** La comptable invitée entre dans son espace : le jeton de sa session. */
export async function entrer(email: string, quand: Date = new Date()): Promise<string> {
  assert.deepEqual(await demanderUnCodeComptable(email, quand), { ok: true });
  await poserLeCode(email, "424242");
  const r = await entrerAvecLeCode(email, "424242", quand);
  assert.ok(r.ok, JSON.stringify(r));
  return r.jeton;
}

export const EMAIL_DU_CABINET = "claire@cabinet.test";

/** Une entreprise invite sa comptable, et rend l'accès qu'elle lui ouvre. */
export async function inviterLeCabinet(ctx: Ctx, email: string = EMAIL_DU_CABINET): Promise<string> {
  const invite = await inviterUnComptable(ctx, { email, nom: "Claire Martin" }, "http://localhost:3000/comptable/connexion");
  assert.ok(invite.ok, JSON.stringify(invite));
  const acces = (await accesDeLEntreprise(ctx)).personnes[0]?.id;
  assert.ok(acces, "l'accès de la comptable n'est pas relu");
  return acces;
}
