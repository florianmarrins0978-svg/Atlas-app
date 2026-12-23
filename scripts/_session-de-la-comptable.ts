import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { db } from "../src/server/db/client";
import { demanderUnCodeComptable, entrerAvecLeCode } from "../src/server/repositories/acces-comptables";
import { empreinteDuCode } from "../src/server/empreinte-du-code";
import { getEnv } from "../src/server/env";

/** Ce que la base garde sous l'adresse : le code se lit par la même politique que le dépôt. */
export async function sousLAdresse<T>(email: string, fn: (tx: typeof db) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.comptable_email', ${email}, true)`);
    return fn(tx as unknown as typeof db);
  });
}

/**
 * Le code part par e-mail et ne se lit nulle part : la suite pose le sien,
 * par la même politique, comme si elle avait lu l'e-mail.
 */
export async function poserLeCode(email: string, code: string) {
  await sousLAdresse(email, (tx) => tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode(code, email, getEnv().authSecret)}`));
}

/** La comptable invitée entre dans son espace : le jeton de sa session. */
export async function entrer(email: string, quand: Date = new Date()): Promise<string> {
  assert.deepEqual(await demanderUnCodeComptable(email, quand), { ok: true });
  await poserLeCode(email, "424242");
  const r = await entrerAvecLeCode(email, "424242", quand);
  assert.ok(r.ok, JSON.stringify(r));
  return r.jeton;
}
