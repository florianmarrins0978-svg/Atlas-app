// Fige les VRAIS écrans de `appli/soignee/annulations-chez-la-comptable.html` :
// le dossier vérifié ligne à ligne et le dossier en cours, chez la comptable.
// ÉCRANS D'AVANT SON CHOIX (A et A, 22 décembre 2026) : ils portent désormais
// l'annulation. Rejoué sur le code d'aujourd'hui, « Aujourd'hui » la montrerait
// et A la dirait deux fois ; la planche publiée garde les écrans figés avant.
// Aucun des deux ne disait un règlement retiré après son arrêt, alors que le PDF,
// l'Excel et le FEC le portaient (sa réponse du 22 décembre 2026 : « 2 ok »).
//
// Un compte d'essai se crée (rien ne se vide) : novembre arrêté avec l'acompte
// par chèque de Mme Durand, retiré ensuite, puis décembre en cours et arrêté.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… npx tsx appli/scripts/annulations-chez-la-comptable/figer.mts <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import * as chantiersRepo from "../../../src/server/repositories/chantiers";
import * as clientsRepo from "../../../src/server/repositories/clients";
import * as devisRepo from "../../../src/server/repositories/devis";
import * as prixRepo from "../../../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../../../src/server/repositories/factures";
import { creerAchatTva } from "../../../src/server/repositories/achats-tva";
import { facturesAvecPaiements, noterPaiement, retirerPaiement } from "../../../src/server/repositories/paiements-facture";
import { arreterLeDossier } from "../../../src/server/dossier-comptable";
import { listerDossiers } from "../../../src/server/repositories/dossiers-comptables";
import { accesDeLEntreprise, demanderUnCodeComptable, entrerAvecLeCode, inviterUnComptable } from "../../../src/server/repositories/acces-comptables";
import { empreinteDuCode } from "../../../src/server/empreinte-du-code";
import { getEnv } from "../../../src/server/env";
import { db, pool } from "../../../src/server/db/client";
import { BASE, corps, feuilles, lancer } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });
const marque = Date.now();
const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Démo" }, { email: `planche-annulations-${marque}@cause.test` });
const ctx = { utilisateurId, entrepriseId: entreprise.id };

async function facture(client: string, prestation: string, ht: string, le: string) {
  const quand = new Date(`${le}T10:00:00Z`);
  const c = await clientsRepo.creerClient(ctx, { nom: client, telephone: "0612345678" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: prestation, clientId: c.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, prestation, ht);
  await devisRepo.envoyerDevis(ctx, (await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id)).id);
  return emettreFacture(ctx, (await terminerChantier(ctx, chantier.id, quand)).id, quand);
}
const achat = (dateAchat: string, fournisseur: string, totalTtc: number, tvaTicket: number) =>
  creerAchatTva(ctx, { dateAchat, fournisseur, totalTtc, tauxTva: 20, tvaTicket, nature: "materiel", saisie: "main", photoCle: null, moyenPaiement: "carte" });

const durand = await facture("Mme Durand", "Taille de haie", "1000", "2026-11-24");
const note = await noterPaiement(ctx, durand.id, { date: "2026-11-28", montant: "600.00", moyen: "cheque" });
if (!note.ok) throw new Error(`L'acompte ne se note pas : ${JSON.stringify(note)}`);
const arreter = async (du: string, au: string) => {
  const r = await arreterLeDossier(ctx, { du, au, maintenant: new Date() });
  if (!r.ok) throw new Error(`Le dossier du ${du} ne s'arrête pas : ${r.raison}`);
};
await arreter("2026-11-01", "2026-11-30");
await retirerPaiement(ctx, (await facturesAvecPaiements(ctx)).find((f) => f.id === durand.id)!.paiements[0]!.id);
await facture("M. Petit", "Élagage", "700", "2026-12-08");
await achat("2026-12-04", "Point P", 86.4, 14.4);
await achat("2026-12-11", "Quincaillerie Moreau", 143.2, 23.87);
await achat("2026-12-15", "Station du Val", 62.4, 10.4);

// Sa comptable : invitée, puis entrée par un code que la planche pose elle-même.
const email = `comptable-${marque}@cabinet.test`;
const invite = await inviterUnComptable(ctx, { email, nom: "Claire Martin" }, `${BASE}/comptable/connexion`);
if (!invite.ok) throw new Error(invite.raison);
await demanderUnCodeComptable(email, new Date());
await db.transaction(async (tx) => {
  await tx.execute(sql`SELECT set_config('app.comptable_email', ${email}, true)`);
  await tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode("424242", email, getEnv().authSecret)}`);
});
const entree = await entrerAvecLeCode(email, "424242", new Date());
if (!entree.ok) throw new Error(entree.raison);
const acces = (await accesDeLEntreprise(ctx)).personnes[0]!.id;

const nav = await lancer();
try {
  const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await contexte.addCookies([{ name: "cause-comptable", value: entree.jeton, url: `${BASE}/comptable` }]);
  const page = await contexte.newPage();
  const figer = async (nom: string, adresse: string, repere: string) => {
    await page.goto(`${BASE}${adresse}`, { waitUntil: "networkidle", timeout: 180_000 });
    await page.locator(repere).first().waitFor({ timeout: 60_000 }).catch(async (e: unknown) => {
      throw new Error(`${adresse} n'est pas venu : arrêté sur ${page.url()}, « ${(await page.innerText("body")).slice(0, 300)} »`, { cause: e });
    });
    await page.waitForTimeout(800);
    writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    await page.screenshot({ path: `${S}/${nom}.png`, fullPage: true });
  };
  // Le dossier en cours d'abord : décembre s'arrête ensuite.
  await figer("en-cours", `/comptable/clients/${acces}/en-cours`, '[data-atlas="rangees"]');
  await figer("ventes", `/comptable/clients/${acces}/en-cours?rangee=ventes`, '[data-atlas="rangee-ventes"]');
  await arreter("2026-12-01", new Date().toISOString().slice(0, 10));
  const decembre = (await listerDossiers(ctx)).find((d) => d.du === "2026-12-01")!;
  await figer("verifier", `/comptable/clients/${acces}/${decembre.id}/verifier`, '[data-atlas="lignes-du-comptable"]');
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  console.log(`Figé : ${S}, facture ${durand.numeroCommercial}`);
} finally {
  await nav.close();
  await pool.end();
}
