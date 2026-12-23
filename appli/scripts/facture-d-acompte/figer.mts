// Fige les VRAIS écrans et papiers de `appli/soignee/facture-d-acompte.html`.
// Sa réponse du 20 décembre 2026 (« 4. Oui ») : il a des clients
// professionnels ; à eux, la loi veut une facture pour chaque acompte reçu
// (CGI art. 289, I-1-c). `TODO.md`, « LES ACOMPTES NOTÉS AU FIL DU CHANTIER »,
// vague 2. `CLAUDE.md` §3 bis : la planche se pose sur le vrai écran figé.
//
// Un compte d'essai se crée (rien ne se vide) : « Atelier Démo », un client
// « SARL Bâtir Ouest », un chantier en cours et deux acomptes notés. Les trois
// papiers sortent du vrai moteur des PDF (`composerDocument`,
// `composerFacturePdf`) ; seul ce que la planche propose y change : le titre de
// la facture d'acompte, et le nom des acomptes sous le total de la facture.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… DATABASE_ADMIN_URL=… npx tsx appli/scripts/facture-d-acompte/figer.mts <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import { creerClient } from "../../../src/server/repositories/clients";
import { creerChantier, planifierChantier } from "../../../src/server/repositories/chantiers";
import { noterAcompteDuChantier } from "../../../src/server/repositories/paiements-facture";
import { composerFacturePdf, type FacturePdfData } from "../../../src/server/pdf/facture-pdf";
import { composerDocument } from "../../../src/server/pdf/document-commun";
import { tamponAcquittee } from "../../../src/lib/acomptes-facture";
import { pool } from "../../../src/server/db/client";
import { Client } from "pg";
import { hash } from "bcryptjs";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });

// ─── Le compte d'essai ──────────────────────────────────────────────────────
const proprietaire = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
await proprietaire.connect();
const email = `planche-acompte-${Date.now()}@cause.test`;
const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Démo" }, { email });
const motDePasse = `planche-${utilisateurId}`;
// Sous le propriétaire : `atlas_app` n'a aucun droit sur le condensat (migration 0064).
await proprietaire.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hash(motDePasse, 4), utilisateurId]);
await proprietaire.end();
const ctx = { utilisateurId, entrepriseId: entreprise.id };

const client = await creerClient(ctx, { nom: "SARL Bâtir Ouest", civilite: "entreprise", adresse: "12 rue des Forges, 44000 Nantes" });
const chantier = await creerChantier(ctx, { nom: "Extension de l'atelier", clientId: client.id, dureeDemiJournees: 20 });
const jour = (decalage: number) => new Date(Date.now() + decalage * 86_400_000).toISOString().slice(0, 10);
await planifierChantier(ctx, chantier.id, jour(-2));
for (const saisie of [
  { date: "2026-10-14", montant: "10800.00", moyen: "cheque" as const },
  { date: "2026-12-02", montant: "6000.00", moyen: "virement" as const },
]) {
  const r = await noterAcompteDuChantier(ctx, chantier.id, saisie);
  if (!r.ok) throw new Error(`L'acompte du ${saisie.date} ne se note pas : ${r.raison}`);
}
const { rows } = await pool.query("SELECT public.verifier_mot_de_passe($1, $2) AS id", [email, motDePasse]);
if (rows[0]?.id !== utilisateurId) throw new Error(`Le mot de passe du compte d'essai ${email} ne se vérifie pas en base.`);
await pool.end();

// ─── Les papiers ────────────────────────────────────────────────────────────
// Les mêmes données pour les trois : l'entreprise, le client, le devis.
const commun = {
  entrepriseNom: "Atelier Démo",
  entrepriseAdresse: "3 chemin du Moulin, 44300 Nantes",
  entrepriseSiret: "000 000 000 00000",
  entrepriseNumeroTva: "FR00 000000000",
  entrepriseTelephone: "02 00 00 00 00",
  entrepriseEmail: "contact@atelier-demo.test",
  clientNom: "SARL Bâtir Ouest",
  clientCivilite: "entreprise" as const,
  clientAdresse: "12 rue des Forges, 44000 Nantes",
  adresseChantier: "12 rue des Forges, 44000 Nantes",
  devise: "EUR",
  tauxTva: "20",
  regimeTva: "assujettie" as const,
};
const DEVIS = "D-2026-018";
const recu = (date: string, montant: string, moyen: "cheque" | "virement", libelle: string | null = null) =>
  ({ date, montant, moyen, numero: null, solde: false, libelle, acompteRang: null, factureDAcompte: null });

async function enImage(pdf: Uint8Array, nom: string) {
  writeFileSync(`${S}/${nom}.pdf`, pdf);
  // La première page, à la largeur d'un téléphone tenu en long : 900 px.
  execFileSync("pdftoppm", ["-png", "-r", "110", "-f", "1", "-l", "1", "-singlefile", `${S}/${nom}.pdf`, `${S}/${nom}`]);
}

// 1. La facture d'acompte proposée : le moteur de la facture, son titre changé.
//    Une ligne qui nomme le devis, ses totaux, et le tampon de ce qui est reçu.
const acompte: FacturePdfData = {
  ...commun,
  numeroCommercial: "F-2026-031",
  dateEmission: "2026-10-14",
  numeroDevis: DEVIS,
  totalHt: "9000.00",
  totalTva: "1800.00",
  totalTtc: "10800.00",
  lignes: [{ libelle: `Acompte sur le devis n° ${DEVIS} du 2 octobre 2026, extension de l'atelier (36 000,00 € TTC)`, quantite: "1", prixUnitaire: "9000.00", montant: "9000.00" }],
  reglements: [recu("2026-10-14", "10800.00", "cheque")],
};
const { pdf: pdfAcompte } = await composerDocument(acompte, {
  titre: "FACTURE D'ACOMPTE",
  numero: acompte.numeroCommercial,
  references: [["Date", "14/10/2026"], ["Devis", DEVIS]],
  titreNotes: "NOTES / CONDITIONS",
  notesEnGras: ["Acompte reçu par chèque le 14/10/2026."],
  apresTotal: [],
  tampon: tamponAcquittee(acompte.totalTtc, acompte.reglements ?? []),
  mentionLegale: () => "Facture d'acompte : son montant se déduira de la facture des travaux.",
  cadreSignature: false,
});
await enImage(pdfAcompte, "papier-acompte");

// 2. La facture des travaux, aujourd'hui : ses deux acomptes sous le total.
const finale: FacturePdfData = {
  ...commun,
  numeroCommercial: "F-2026-044",
  dateEmission: "2026-12-22",
  numeroDevis: DEVIS,
  totalHt: "30000.00",
  totalTva: "6000.00",
  totalTtc: "36000.00",
  lignes: [{ libelle: "Extension de l'atelier, gros œuvre et charpente", quantite: "1", prixUnitaire: "30000.00", montant: "30000.00" }],
  reglements: [recu("2026-10-14", "10800.00", "cheque"), recu("2026-12-02", "6000.00", "virement")],
};
await enImage((await composerFacturePdf(finale)).pdf, "papier-finale");

// 3. La même, proposée : chaque acompte y nomme sa facture d'acompte. Le
//    libellé d'un règlement passe avant tout (`nomAcompte`) : le vrai moteur
//    l'imprime tel quel, rien d'autre ne change.
await enImage(
  (await composerFacturePdf({
    ...finale,
    reglements: [
      recu("2026-10-14", "10800.00", "cheque", "Acompte, facture F-2026-031"),
      recu("2026-12-02", "6000.00", "virement", "Acompte, facture F-2026-039"),
    ],
  })).pdf,
  "papier-finale-proposee"
);

// ─── L'écran : la feuille du chantier au planning, « Les acomptes » ouverts ──
const nav = await lancer();
try {
  const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await contexte.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', motDePasse);
  await page.click('button[type="submit"]');
  await page.waitForURL((u: URL) => !u.pathname.startsWith("/login"), { timeout: 90_000 });
  await page.waitForLoadState("networkidle");
  for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
    const cases = page.locator('input[type="checkbox"]');
    for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
    await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800);
  }
  const planning = `${BASE}/planning?chantier=${chantier.id}`;
  await page.goto(planning, { waitUntil: "networkidle", timeout: 180_000 });
  // Un compte neuf accepte d'abord les conditions, puis revient où il allait.
  if (page.url().includes("/documents-legaux")) {
    const cases = page.locator('input[type="checkbox"]');
    for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
    await page.getByRole("button", { name: /^accepter$/i }).click();
    await page.waitForURL((u: URL) => !u.pathname.startsWith("/documents-legaux"), { timeout: 60_000 });
    await page.goto(planning, { waitUntil: "networkidle", timeout: 180_000 });
  }
  await page.locator('[data-atlas="porte-acomptes"]').first().waitFor({ timeout: 60_000 });
  await page.locator('[data-atlas="porte-acomptes"]').first().click();
  await page.locator('[data-atlas="acompte-note"]').first().waitFor({ timeout: 30_000 });
  await page.locator('[data-atlas="noter-un-acompte"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/planning.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/planning.png` });
} finally {
  await nav.close();
}
console.log(`Figé : ${S} (${email})`);
