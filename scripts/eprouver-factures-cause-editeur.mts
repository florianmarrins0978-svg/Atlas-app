import { spawn } from "node:child_process";
import path from "node:path";
import { tmpdir } from "node:os";
import { mkdirSync, readFileSync } from "node:fs";
import { setTimeout as attendre } from "node:timers/promises";
import { lancerNavigateur } from "./e2e-browser";
import { baseDeLAtelier, prendreUnAtelier } from "./_atelier";
import { entreesDuZip } from "../src/lib/lire-zip";

/**
 * SON GESTE, CÔTÉ ÉDITEUR : la porte des factures Cause en bas des Réglages,
 * ce qui attend et pourquoi, ce qui est parti, une facture ouverte dans la
 * visionneuse et refermée par sa flèche, puis « Pour votre comptable » (sa
 * réponse « A » du 28 décembre 2026, `appli/soignee/factures-cause.html`).
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Pourquoi ce n'est pas une suite de la batterie.** Le banc tourne sans
 * éditeur (`ATLAS_EDITEUR_EMAIL` vide, `run-e2e-tests.ts`), et c'est voulu :
 * ses suites éprouvent un abonné ordinaire, à qui tout ceci reste fermé
 * (`test-factures-cause-e2e.ts`). Ce script sert donc un serveur de
 * DÉVELOPPEMENT qui nomme éditeur le compte de démonstration, comme le
 * `.env.local` de son espace (`completer-env-local.sh`).
 *
 * Il pose deux abonnés par le vrai chemin du paiement : « Jardins de l'Ouest »,
 * sans SIRET, payé il y a dix jours et relancé deux fois par le réveil de
 * l'heure, et « Paysages de l'Est », complet, dont la facture part.
 *
 * **Ce qu'il suppose** : `DATABASE_URL` sur un rôle qui traverse la RLS, la
 * base de l'atelier amorcée (le compte de démonstration). Une base d'essai,
 * jamais la sienne : une facture Cause ne s'efface pas.
 *
 *     npx tsx scripts/eprouver-factures-cause-editeur.mts [dossier des captures]
 * ───────────────────────────────────────────────────────────────────────────
 */

const RACINE = path.resolve(import.meta.dirname, "..");
const atelier = await prendreUnAtelier();
const BASE = atelier.adresse;
const urlBase = process.env.DATABASE_URL;
if (!urlBase) throw new Error("DATABASE_URL manque : un rôle qui traverse la RLS, sur une base amorcée.");
const DATABASE_URL = baseDeLAtelier(urlBase, atelier);
const sortie = process.argv[2] ?? path.join(tmpdir(), "factures-cause-editeur");
mkdirSync(sortie, { recursive: true });

// Les pièces s'écrivent ici, dans ce processus ; le serveur les relit dans
// `.storage` du même dossier (`src/server/storage/local-storage.ts`).
const ENV_COMMUN = {
  DATABASE_URL,
  ATLAS_URL_PUBLIQUE: "https://atlas-suites.test",
  ATLAS_VENDEUR_NOM: "Cause",
  ATLAS_VENDEUR_ADRESSE: "10 rue Denfert Rochereau 78200 Mantes-la-Jolie",
  ATLAS_VENDEUR_SIRET: "13302703700018",
  ATLAS_VENDEUR_TVA: "FR37133027037",
  COURRIEL_PROVIDER: "dev",
  STORAGE_PROVIDER: "local",
};
Object.assign(process.env, ENV_COMMUN);

const serveur = spawn(process.execPath, [path.join(RACINE, "node_modules/next/dist/bin/next"), "dev", "-p", String(atelier.port)], {
  cwd: RACINE,
  // `NODE_ENV` dit : `monter-base-locale.sh` pose « test », et `next.config.ts`
  // donnerait alors au serveur de développement la politique de production,
  // sans `eval`, que React y demande (l'« 1 Issue » de la pastille).
  env: { ...process.env, ...ENV_COMMUN, NODE_ENV: "development", ATLAS_DIST_DIR: ".next", ATLAS_EDITEUR_EMAIL: "demo@atlas.local", AUTH_TRUST_HOST: "true" },
  stdio: ["ignore", "pipe", "pipe"],
});
let journal = "";
serveur.stdout.on("data", (d) => (journal += d));
serveur.stderr.on("data", (d) => (journal += d));

let echecs = 0;
const verifier = (ok: boolean, nom: string, detail = "") => {
  if (!ok) echecs++;
  console.log(`  ${ok ? "✓" : "✗"} ${nom}${detail ? `\n    ${detail}` : ""}`);
};

const { pool } = await import("../src/server/db/client");
try {
  const { jourIso } = await import("../src/lib/jour");
  const { ajouterJours } = await import("../src/lib/disponibilites");
  const { withEntreprise } = await import("../src/server/db/with-entreprise");
  const { entreprises } = await import("../src/server/db/schema");
  const { eq } = await import("drizzle-orm");
  const entreprisesRepo = await import("../src/server/repositories/entreprises");
  const { enregistrerLAbonnement } = await import("../src/server/repositories/abonnements");
  const { emettreLaFactureDAbonnement, faireAvancerLesFacturesCause } = await import("../src/server/repositories/factures-atlas");

  const aujourdHui = jourIso(new Date());
  const ilYA = (n: number) => jourIso(ajouterJours(new Date(`${aujourdHui}T12:00:00Z`), -n));
  const marque = Date.now();
  // Un nom par passage : une facture Cause ne s'efface pas, le passage d'avant reste.
  const OUEST = `Jardins de l'Ouest ${marque % 10_000}`;
  const EST = `Paysages de l'Est ${marque % 10_000}`;
  const abonne = async (nom: string, identite: { adresse?: string; siret?: string }) => {
    const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom, ...identite }, { email: `fce-${marque}-${nom.length}@t.test` });
    const ctx = { utilisateurId, entrepriseId: entreprise.id };
    const abonnement = `sub_fce_${marque}_${nom.length}`;
    await enregistrerLAbonnement(ctx, {
      formule: "artisan",
      modules: [],
      periodicite: "mensuelle",
      statut: "actif",
      periodeFin: new Date(Date.now() + 30 * 86_400_000),
      annulationDemandee: false,
      clientPrestataire: `cus_fce_${marque}_${nom.length}`,
      abonnementPrestataire: abonnement,
      changementPrevu: false,
      essaiJusquAu: null,
    });
    return { ...ctx, abonnement };
  };
  const paiement = (facture: string, abonnement: string, payeeLe: string) => ({
    facturePrestataire: facture,
    abonnementPrestataire: abonnement,
    htCentimes: 3900,
    tvaCentimes: 780,
    ttcCentimes: 4680,
    payeeLe,
    periodeDebut: payeeLe,
    periodeFin: payeeLe,
  });

  const ouest = await abonne(OUEST, { adresse: "12 rue des Lilas 33700 Mérignac" });
  verifier((await emettreLaFactureDAbonnement(paiement(`in_fce_o_${marque}`, ouest.abonnement, ilYA(10)))) === "en-attente", "Jardins de l'Ouest, sans SIRET : sa facture attend");
  await faireAvancerLesFacturesCause(ilYA(7));
  await faireAvancerLesFacturesCause(aujourdHui);
  const est = await abonne(EST, { adresse: "4 allée des Saules 44400 Rezé", siret: "73282932000074" });
  // Le registre n'est pas joint d'ici : son verdict est posé, comme s'il avait confirmé.
  await withEntreprise(est.utilisateurId, est.entrepriseId, (tx) => tx.update(entreprises).set({ siretAConfirmer: false }).where(eq(entreprises.id, est.entrepriseId)));
  verifier((await emettreLaFactureDAbonnement(paiement(`in_fce_e_${marque}`, est.abonnement, aujourdHui))) === "emise", "Paysages de l'Est, complet : sa facture part");

  let pret = false;
  for (let i = 0; i < 600 && !pret; i++) {
    pret = await fetch(`${BASE}/login`).then((r) => r.ok, () => false);
    if (!pret) await attendre(500);
  }
  if (!pret) throw new Error("le serveur de développement n'a jamais répondu");

  const navigateur = await lancerNavigateur();
  try {
    const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    const page = await contexte.newPage();
    page.setDefaultTimeout(180_000);
    // Ce que la pastille de développement compte (« 1 Issue ») : chaque erreur
    // de la page et de sa console, avec l'adresse où elle est née.
    const erreurs: string[] = [];
    page.on("pageerror", (e) => erreurs.push(`${new URL(page.url()).pathname} : ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") erreurs.push(`${new URL(page.url()).pathname} : ${m.text()}`);
    });
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`);

    // 1. La porte, au-dessus des idées reçues, et ce qui attend, à l'or.
    await page.goto(`${BASE}/reglages`, { waitUntil: "networkidle" });
    const porte = page.locator('[data-atlas="porte-factures-cause"]');
    await porte.waitFor();
    await porte.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(sortie, "1-porte.png") });
    const textePorte = await porte.innerText();
    verifier(/Les factures Cause/.test(textePorte) && /\d+ en attente/.test(textePorte), "la porte dit combien attendent", textePorte.replace(/\n/g, " | "));
    const ordre = await page.locator('[data-atlas="porte-factures-cause"], [data-atlas="porte-idees-recues"]').evaluateAll((l) => l.map((e) => e.getAttribute("data-atlas")));
    verifier(ordre.join(",") === "porte-factures-cause,porte-idees-recues", "elle est juste au-dessus des idées reçues", ordre.join(","));

    // 2. En attente : l'abonné, la ligne du montant et des relances, ce qu'elle attend.
    await porte.click();
    await page.waitForURL(`${BASE}/reglages/factures-cause`);
    const carte = page.locator('[data-atlas="facture-en-attente"]', { hasText: OUEST });
    await carte.waitFor();
    await page.screenshot({ path: path.join(sortie, "2-en-attente.png"), fullPage: true });
    const lue = (await carte.innerText()).replace(/\u00a0|\u202f/g, " ");
    verifier(/46,80 € payés le \d/.test(lue), "le montant et le jour du paiement", lue.replace(/\n/g, " | "));
    verifier(/Relancé le .+, puis le .+\./.test(lue), "ses deux relances");
    verifier(/Attend son SIRET/.test(lue), "ce qu'elle attend");

    // 3. Émises : le mois en cours, la facture de l'Est.
    await page.click('[data-atlas="onglet-emises"]');
    const emise = page.locator('[data-atlas="facture-emise"]', { hasText: EST });
    await emise.waitFor();
    // La capture attend la fin du fondu des onglets (`ChoixEnMots`, 200 ms).
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(sortie, "3-emises.png"), fullPage: true });
    const mois = (await page.locator('[data-atlas="factures-cause-mois-en-cours"]').innerText()).replace(/\u00a0|\u202f/g, " ");
    verifier(/^[A-ZÉ][a-zéû]+ \d{4} : \d+ factures?, [\d ]+,\d{2} €\.$/.test(mois), "la phrase du mois", mois);
    const ligne = (await emise.innerText()).replace(/\u00a0|\u202f/g, " ");
    const numero = /AT\d{4}-\d{6}/.exec(ligne)?.[0];
    verifier(Boolean(numero) && /46,80 €, le \d/.test(ligne), "son numéro, son montant, son jour", ligne.replace(/\n/g, " | "));

    // 4. Elle s'ouvre dans la visionneuse, et la flèche ramène à la liste.
    const reponsePdf = page.waitForResponse((r) => r.url().includes("/api/factures-cause/") && r.url().includes("/pdf"));
    await emise.click();
    await page.waitForURL((u) => u.pathname === "/documents/pdf");
    const pdf = await reponsePdf;
    verifier(pdf.status() === 200 && (await pdf.body()).subarray(0, 5).toString() === "%PDF-", "le PDF arrive dans la visionneuse", `${pdf.status()}`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(sortie, "4-visionneuse.png") });
    verifier((await page.locator("h1").innerText()).trim() === numero, "la visionneuse titre son numéro");
    await page.locator('[aria-label="Retour"]').first().click();
    await page.waitForURL((u) => u.pathname === "/reglages/factures-cause");
    // Revue du neuvième temps, trouvaille 7 : la flèche ramène sur l'onglet
    // qu'il avait ouvert, sans le retoucher ; et l'adresse le garde au rechargement.
    const emisesOuvert = async () =>
      (await page.locator('[data-atlas="onglet-emises"]').getAttribute("aria-pressed")) === "true" && (await emise.isVisible());
    verifier(new URL(page.url()).searchParams.get("onglet") === "emises" && (await emisesOuvert()), "la flèche ramène aux factures émises", page.url());
    await page.reload();
    await emise.waitFor();
    verifier(await emisesOuvert(), "rechargé, l'écran reste sur les factures émises");

    // 5. « Pour votre comptable » : un fichier, rangé, qui porte la liste et le PDF.
    const [descente] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.click('[data-atlas="factures-cause-comptable"]')]);
    const nom = descente.suggestedFilename();
    const an = aujourdHui.slice(0, 4);
    verifier(nom === `Factures Cause ${Number(an) - 1} et ${an}.zip`, "le nom du fichier", nom);
    const chemin = path.join(sortie, nom);
    await descente.saveAs(chemin);
    const noms = (await entreesDuZip(new Blob([readFileSync(chemin)]))).map((e) => e.chemin);
    verifier(noms.includes(`${an}/Factures Cause ${an}.xlsx`), "la liste de l'année", noms.join(", "));
    verifier(Boolean(numero) && noms.includes(`${an}/${numero}.pdf`), "le PDF de la facture de l'Est");
    verifier(erreurs.length === 0, "aucune erreur dans la page ni sa console", erreurs.join("\n    "));
  } finally {
    await navigateur.close();
  }
} catch (e) {
  echecs++;
  console.error("✗", e instanceof Error ? e.message : e);
  console.error(journal.split("\n").slice(-30).join("\n"));
} finally {
  serveur.kill();
  await pool.end();
}
console.log(echecs === 0 ? `\n✅ Les factures Cause, côté éditeur : tout est passé. Captures : ${sortie}` : `\n❌ ${echecs} échec(s)`);
process.exit(echecs === 0 ? 0 : 1);
