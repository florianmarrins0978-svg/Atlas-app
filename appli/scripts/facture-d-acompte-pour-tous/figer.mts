// Fige les VRAIS écran et papiers de `appli/soignee/facture-d-acompte-pour-tous.html`.
//
// Sa demande du 27 décembre 2026, devant la capture de sa facture en brouillon :
// *« quand j'arrive sur cette page-là, je puisse cliquer sur faire une facture
// d'acompte »*, pour un client qui lui verse 700 € sur 3 000 € et la lui
// demande. Aujourd'hui « La faire » ne s'offre qu'à un client professionnel
// dont le devis est parti (`refusDeLaFactureDAcompte`). `CLAUDE.md` §3 bis : la
// planche se pose sur le vrai écran figé, seul le changement s'y ajoute.
//
// Un compte d'essai se crée (rien ne se vide) : « Atelier Démo », une cliente
// particulière, un chantier facturé par « Créer une facture », donc SANS devis,
// et ses trois lignes. Les papiers sortent du vrai moteur
// (`composerFactureDAcomptePdf`, `composerFacturePdf`) ; leurs parts de TVA, de
// la vraie règle (`partsDeLAcompte`, `categoriesDeLaFacture`).
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… DATABASE_ADMIN_URL=… npx tsx appli/scripts/facture-d-acompte-pour-tous/figer.mts <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import { creerClient } from "../../../src/server/repositories/clients";
import { creerChantier } from "../../../src/server/repositories/chantiers";
import {
  ajouterLigneDeFacture,
  ajouterMainDoeuvreDeFacture,
  creerFactureSansDevis,
  getFacturePourChantier,
  majLigneDeFacture,
} from "../../../src/server/repositories/factures";
import { poserReglementRecu } from "../../../src/server/repositories/paiements-facture";
import { composerFactureDAcomptePdf, composerFacturePdf, type FacturePdfData } from "../../../src/server/pdf/facture-pdf";
import { partsDeLAcompte } from "../../../src/lib/exigibilite-tva";
import { categoriesDeLaFacture } from "../../../src/lib/tva-par-taux";
import { totauxDeLaFactureDAcompte, noteDeLaFactureDAcompte } from "../../../src/lib/facture-d-acompte";
import { tauxLisible } from "../../../src/lib/reduction-devis";
import { jourIso } from "../../../src/lib/jour";
import { pool } from "../../../src/server/db/client";
import { Client } from "pg";
import { hash } from "bcryptjs";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });

// ─── Le compte d'essai ──────────────────────────────────────────────────────
const proprietaire = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
await proprietaire.connect();
const email = `planche-acompte-tous-${Date.now()}@cause.test`;
const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Démo" }, { email });
const motDePasse = `planche-${utilisateurId}`;
// Sous le propriétaire : `atlas_app` n'a aucun droit sur le condensat (migration 0064).
await proprietaire.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hash(motDePasse, 4), utilisateurId]);
await proprietaire.end();
const ctx = { utilisateurId, entrepriseId: entreprise.id };
// Assujettie à la TVA : la part de TVA de l'acompte est ce que la planche montre.
await entreprisesRepo.mettreAJourEntreprise(ctx, { regimeTva: "assujettie" });

const ADRESSE = "8 allée des Tilleuls, 44300 Nantes";
const client = await creerClient(ctx, { nom: "Claire Durand", civilite: "mme", adresse: ADRESSE });
const chantier = await creerChantier(ctx, { nom: "Haie de photinias", clientId: client.id, adresseChantier: ADRESSE });

// « Créer une facture » : la facture naît sans devis, puis ses lignes.
await creerFactureSansDevis(ctx, chantier.id);
const lue = await getFacturePourChantier(ctx, chantier.id);
if (!lue) throw new Error("La facture sans devis n'est pas née.");
const factureId = lue.facture.id;
for (const [libelle, prix] of [
  ["Fourniture des plants de photinias", "650"],
  ["Préparation du sol et plantation", "650"],
] as const) {
  const r = await ajouterLigneDeFacture(ctx, factureId);
  if (!r.ok) throw new Error(`La ligne « ${libelle} » ne se pose pas : ${JSON.stringify(r)}`);
  const m = await majLigneDeFacture(ctx, factureId, r.ligne.id, { libelle, quantite: "1", prixUnitaire: prix });
  if (m && typeof m === "object" && "ok" in m && !m.ok) throw new Error(`La ligne « ${libelle} » ne s'écrit pas : ${JSON.stringify(m)}`);
}
const mo = await ajouterMainDoeuvreDeFacture(ctx, factureId, null, {
  libelle: "Main d'œuvre",
  quantite: "3",
  unite: "jour/homme",
  prixUnitaire: "400",
});
if (!mo.ok) throw new Error(`La main d'œuvre ne se pose pas : ${JSON.stringify(mo)}`);

const finale = await getFacturePourChantier(ctx, chantier.id);
if (!finale) throw new Error("La facture a disparu.");
const f = finale.facture;
console.log(`Facture ${f.numeroCommercial} : ${f.totalHt} HT, ${f.totalTtc} TTC, ${finale.lignes.length} lignes`);

// ─── Les papiers ────────────────────────────────────────────────────────────
const MONTANT = "700.00";
const AUJOURDHUI = jourIso(new Date());
// La suivante de la suite de ses factures : le brouillon a pris la première.
const NUMERO_ACOMPTE = "F2026-000002";
const DEVIS = "D-2026-012";
const parTaux = categoriesDeLaFacture(
  finale.lignes.map((l) => ({ montant: l.montant, tauxTva: l.tauxTva })),
  f.tauxTva,
  f.reductionPourcent ?? null
);
// Les totaux de la facture se relisent de ses lignes : le brouillon tient les
// siens à jour quand l'écran les écrit, pas quand un script pose une ligne.
const totalHt = parTaux.reduce((s, c) => s + Number(c.ht), 0).toFixed(2);
const totalTva = parTaux.reduce((s, c) => s + Number(c.tva), 0).toFixed(2);
const totalTtc = (Number(totalHt) + Number(totalTva)).toFixed(2);
console.log(`Relue de ses lignes : ${totalHt} HT, ${totalTva} TVA, ${totalTtc} TTC`);
const parts = partsDeLAcompte(MONTANT, { totalTtc, parTaux });
if (!parts) throw new Error("Les parts de l'acompte ne se calculent pas sur la facture.");
const totaux = totauxDeLaFactureDAcompte(parts);

const commun = {
  entrepriseNom: "Atelier Démo",
  entrepriseAdresse: "3 chemin du Moulin, 44300 Nantes",
  entrepriseSiret: "000 000 000 00000",
  entrepriseNumeroTva: "FR00 000000000",
  entrepriseTelephone: "02 00 00 00 00",
  entrepriseEmail: "contact@atelier-demo.test",
  clientNom: "Claire Durand",
  clientCivilite: "mme" as const,
  clientAdresse: ADRESSE,
  adresseChantier: ADRESSE,
  devise: "EUR",
  regimeTva: "assujettie" as const,
};
const recu = (montant: string, factureDAcompte: string | null) => ({
  date: AUJOURDHUI,
  montant,
  moyen: "cheque" as const,
  numero: null,
  solde: false,
  libelle: null,
  acompteRang: null,
  factureDAcompte,
});

async function enImage(pdf: Uint8Array, nom: string) {
  writeFileSync(`${S}/${nom}.pdf`, pdf);
  execFileSync("pdftoppm", ["-png", "-r", "110", "-f", "1", "-l", "1", "-singlefile", `${S}/${nom}.pdf`, `${S}/${nom}`]);
}

// La facture d'acompte : le vrai moteur, la ligne telle que la planche la
// propose quand le chantier n'a pas de devis, puis avec un devis.
const lignesAcompte = (objet: string) =>
  parts.map((p) => ({
    libelle: parts.length > 1 ? `${objet}, TVA ${tauxLisible(p.taux)} %` : objet,
    quantite: "1",
    prixUnitaire: p.ht,
    montant: p.ht,
    tauxTva: p.taux,
  }));
const acompte = (objet: string, numeroDevis: string | null): FacturePdfData & { noteDeLAcompte: string } => ({
  ...commun,
  numeroCommercial: NUMERO_ACOMPTE,
  dateEmission: AUJOURDHUI,
  numeroDevis,
  tauxTva: parts[0]!.taux,
  totalHt: totaux.ht,
  totalTva: totaux.tva,
  totalTtc: totaux.ttc,
  lignes: lignesAcompte(objet),
  reglements: [recu(MONTANT, null)],
  noteDeLAcompte: noteDeLaFactureDAcompte({ moyen: "cheque", date: AUJOURDHUI }),
});
await enImage((await composerFactureDAcomptePdf(acompte(`Acompte sur les travaux : ${chantier.nom}`, null))).pdf, "papier-sans-devis");
await enImage((await composerFactureDAcomptePdf(acompte(`Acompte sur le devis n° ${DEVIS}`, DEVIS))).pdf, "papier-avec-devis");

// La facture des travaux, à la fin : l'acompte déduit, nommé par sa facture.
const travaux: FacturePdfData = {
  ...commun,
  numeroCommercial: f.numeroCommercial ?? "F-2026-004",
  dateEmission: AUJOURDHUI,
  numeroDevis: null,
  tauxTva: f.tauxTva,
  totalHt,
  totalTva,
  totalTtc,
  lignes: finale.lignes.map((l) => ({
    libelle: l.libelle,
    quantite: l.quantite,
    prixUnitaire: l.prixUnitaire,
    montant: l.montant,
    tauxTva: l.tauxTva,
    unite: l.unite,
  })),
  reglements: [recu(MONTANT, NUMERO_ACOMPTE)],
};
await enImage((await composerFacturePdf(travaux)).pdf, "papier-travaux");

// ─── Les écrans : sa facture en brouillon ───────────────────────────────────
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
  const FACTURE = `${BASE}/chantiers/${chantier.id}/facture`;
  // « Remplir la facture » : la page où il compose, « Règlement reçu » compris.
  const REMPLIR = `${FACTURE}/travaux-supplementaires`;
  const aller = async (adresse: string) => {
    await page.goto(adresse, { waitUntil: "networkidle", timeout: 180_000 });
    // Un compte neuf accepte d'abord les conditions, puis revient où il allait.
    for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
      const cases = page.locator('input[type="checkbox"]');
      for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
      await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(800);
      await page.goto(adresse, { waitUntil: "networkidle", timeout: 180_000 });
    }
    await page.locator('[data-atlas="reglements-recus"]').first().waitFor({ timeout: 60_000 });
    await page.waitForTimeout(800);
  };
  const figer = async (nom: string, pleinePage = true) => {
    writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    await page.screenshot({ path: `${S}/${nom}.png`, fullPage: pleinePage });
  };

  // 1. La facture telle qu'il l'ouvre (sa capture), aucun règlement.
  await aller(FACTURE);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await figer("facture");

  // 2. « Remplir la facture », puis « Règlement reçu » touché : la feuille des
  //    quatre tuiles, qui pose tout le reste dû d'un coup.
  await aller(REMPLIR);
  await figer("remplir");
  await page.locator('[data-atlas="poser-reglement"]').first().scrollIntoViewIfNeeded();
  await page.locator('[data-atlas="poser-reglement"]').first().click();
  await page.locator('[data-atlas="feuille-du-moyen"]').first().waitFor({ timeout: 30_000 });
  await page.waitForTimeout(900);
  await figer("feuille", false);

  // 3. Ses 700 € notés, par chèque : ce que les deux écrans montrent aujourd'hui.
  const pose = await poserReglementRecu(ctx, factureId, { date: AUJOURDHUI, montant: MONTANT, moyen: "cheque", numero: null });
  if (!pose.ok) throw new Error(`Le règlement de ${MONTANT} ne se pose pas : ${pose.raison}`);
  await aller(REMPLIR);
  await page.locator('[data-atlas="reglement-recu"]').first().waitFor({ timeout: 30_000 });
  await figer("remplir-note");
  await aller(FACTURE);
  await page.locator('[data-atlas="reglement-recu"]').first().waitFor({ timeout: 30_000 });
  await figer("note");
} finally {
  await nav.close();
}
await pool.end();
writeFileSync(`${S}/donnees.json`, JSON.stringify({ numeroFacture: f.numeroCommercial, totalTtc, parts, totaux, numeroAcompte: NUMERO_ACOMPTE, montant: MONTANT }));
console.log(`Figé : ${S} (${email})`);
