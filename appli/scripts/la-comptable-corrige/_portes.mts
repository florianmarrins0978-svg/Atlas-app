// Les deux portes qu'ouvrent `figer.mts` et `figer-les-autres-lignes.mts` : la
// comptable invitée puis entrée par un code que la planche pose elle-même, et
// le patron connecté. Une seule écriture : deux copies ouvriraient un jour deux
// écrans différents pour la même planche.
import { writeFileSync } from "node:fs";
import { hash } from "bcryptjs";
import { sql } from "drizzle-orm";
import { Client } from "pg";
import type { Browser } from "playwright";
import { accesDeLEntreprise, demanderUnCodeComptable, entrerAvecLeCode, inviterUnComptable } from "../../../src/server/repositories/acces-comptables";
import { empreinteDuCode } from "../../../src/server/empreinte-du-code";
import { COOKIE_COMPTABLE } from "../../../src/server/session-comptable";
import { getEnv } from "../../../src/server/env";
import { db } from "../../../src/server/db/client";
import { BASE, corps } from "../../../scripts/planche-figee/figer.mjs";

export async function ouvrirLesPortes(nav: Browser, S: string, ctx: { utilisateurId: string; entrepriseId: string }, email: string) {
  const cabinet = email.replace(/@.*/, "@cabinet.test");
  const invite = await inviterUnComptable(ctx, { email: cabinet, nom: "Claire Martin" }, `${BASE}/comptable/connexion`);
  if (!invite.ok) throw new Error(invite.raison);
  await demanderUnCodeComptable(cabinet, new Date());
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.comptable_email', ${cabinet}, true)`);
    await tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode("424242", cabinet, getEnv().authSecret)}`);
  });
  const entree = await entrerAvecLeCode(cabinet, "424242", new Date());
  if (!entree.ok) throw new Error(entree.raison);
  const acces = (await accesDeLEntreprise(ctx)).personnes[0]!.id;

  // Le mot de passe sous le propriétaire : `atlas_app` n'a aucun droit sur le condensat (migration 0064).
  const motDePasse = `planche-${ctx.utilisateurId}`;
  const proprietaire = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
  await proprietaire.connect();
  await proprietaire.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hash(motDePasse, 4), ctx.utilisateurId]);
  await proprietaire.end();

  const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await contexte.addCookies([{ name: COOKIE_COMPTABLE, value: entree.jeton, url: BASE }]);
  const page = await contexte.newPage();
  const ouvrir = async (adresse: string, repere: string) => {
    await page.goto(`${BASE}${adresse}`, { waitUntil: "networkidle", timeout: 180_000 });
    for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
      const cases = page.locator('input[type="checkbox"]');
      for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
      await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(800);
      await page.goto(`${BASE}${adresse}`, { waitUntil: "networkidle", timeout: 180_000 });
    }
    await page.locator(repere).first().waitFor({ timeout: 60_000 }).catch(async (e: unknown) => {
      throw new Error(`${adresse} n'est pas venu : arrêté sur ${page.url()}, « ${(await page.innerText("body")).slice(0, 300)} »`, { cause: e });
    });
    await page.waitForTimeout(900);
  };
  const figer = async (nom: string) => {
    writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    await page.screenshot({ path: `${S}/${nom}.png`, fullPage: true });
  };
  const connecter = async () => {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', motDePasse);
    await page.click('button[type="submit"]');
    await page.waitForURL((u: URL) => !u.pathname.startsWith("/login"), { timeout: 90_000 });
  };
  return { acces, contexte, page, ouvrir, figer, connecter };
}
