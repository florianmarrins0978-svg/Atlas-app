import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import { db } from "../src/server/db/client";
import { accesDeLEntreprise, demanderUnCodeComptable, entrerAvecLeCode, inviterUnComptable } from "../src/server/repositories/acces-comptables";
import { empreinteDuCode } from "../src/server/empreinte-du-code";
import { getEnv } from "../src/server/env";
import type { Ctx } from "./_simulation-du-dossier";

/**
 * La comptable de ses suites base : invitée par une entreprise, puis entrée
 * dans son espace.
 */
export const EMAIL_DU_CABINET = "claire@cabinet.test";

/** Invite la comptable chez cette entreprise, et rend l'accès qu'elle ouvrira. */
export async function inviterLeCabinet(ctx: Ctx): Promise<string> {
  const invite = await inviterUnComptable(ctx, { email: EMAIL_DU_CABINET, nom: "Claire Martin" }, "http://localhost:3000/comptable/connexion");
  assert.ok(invite.ok, JSON.stringify(invite));
  const acces = (await accesDeLEntreprise(ctx)).personnes[0]?.id;
  assert.ok(acces, "l'accès de la comptable n'est pas relu");
  return acces;
}

/**
 * Le code part par e-mail et ne se lit nulle part : la suite pose le sien,
 * par la politique des codes (son adresse posée), comme si elle avait lu l'e-mail.
 */
export async function poserLeCode(email: string, code: string) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.comptable_email', ${email}, true)`);
    await tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode(code, email, getEnv().authSecret)}`);
  });
}

/** Sa session : le jeton qu'elle porte ensuite à chaque porte de son espace. */
export async function entrerAuCabinet(email: string = EMAIL_DU_CABINET): Promise<string> {
  await demanderUnCodeComptable(email, new Date());
  await poserLeCode(email, "424242");
  const r = await entrerAvecLeCode(email, "424242", new Date());
  assert.ok(r.ok, JSON.stringify(r));
  return r.jeton;
}
