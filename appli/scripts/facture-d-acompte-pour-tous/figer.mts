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
//
// Les écrans « faite » sont vrais aussi : la facture d'acompte s'écrit en base
// comme `faireLaFactureDAcompte` l'écrit (numéro de la suite des factures,
// papier, ligne), sauf le refus qu'elle oppose à un particulier sans devis,
// précisément ce que la planche propose de lever. Sa colonne `devis_numero`
// n'admettait pas l'absence avant la migration 0274 : elle reçoit `SANS_DEVIS`,
// que le composeur remplace sur la page par ce que le lot de code y écrira.
// La planche, choisie le 28 décembre 2026 (sa A), est codée depuis : elle ne
// se refige pas, et ce script raconte le chemin (`CLAUDE.md` §3 bis).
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
import { methodeDesTauxDe, poserReglementRecu } from "../../../src/server/repositories/paiements-facture";
import { attribuerNumero } from "../../../src/server/repositories/factures";
import { enregistrerObjet } from "../../../src/server/storage";
import { withEntreprise } from "../../../src/server/db/with-entreprise";
import { facturesDAcompte } from "../../../src/server/db/schema";
import { composerFactureDAcomptePdf, composerFacturePdf, type FacturePdfData } from "../../../src/server/pdf/facture-pdf";
import { partsDeLAcompte } from "../../../src/lib/exigibilite-tva";
import { categoriesDeLaFacture } from "../../../src/lib/tva-par-taux";
import { totauxDeLaFactureDAcompte, noteDeLaFactureDAcompte, lignesDeLaFactureDAcompte } from "../../../src/lib/facture-d-acompte";
import { totauxAvecReduction } from "../../../src/lib/reduction-devis";
import { ecrireNumero } from "../../../src/lib/numero-documents";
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
// Son téléphone et son e-mail : sans eux, l'envoi serait grisé sur chaque écran.
const client = await creerClient(ctx, {
  nom: "Claire Durand",
  civilite: "mme",
  adresse: ADRESSE,
  telephone: "06 00 00 00 01",
  email: "claire.durand@exemple.test",
});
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

if (!f.numeroCommercial) throw new Error("La facture en brouillon n'a pas de numéro.");
const numeroFacture = f.numeroCommercial;

// ─── Les parts de l'acompte ─────────────────────────────────────────────────
const MONTANT = "700.00";
const MAINTENANT = new Date();
const AUJOURDHUI = jourIso(MAINTENANT);
// Le devis du papier « avec un devis » : un numéro écrit comme l'appli écrit
// ceux des devis, au format par défaut.
const DEVIS = ecrireNumero(null, "devis", { annee: MAINTENANT.getFullYear(), mois: MAINTENANT.getMonth() + 1, numero: 12 });
const SANS_DEVIS = "SANS_DEVIS";
const parTaux = categoriesDeLaFacture(
  finale.lignes.map((l) => ({ montant: l.montant, tauxTva: l.tauxTva })),
  f.tauxTva,
  f.reductionPourcent ?? null
);
// Les totaux de la facture se relisent de ses lignes, par le calcul de l'appli
// (`totauxAvecReduction`, `factures.ts:1762`) : le brouillon tient les siens à
// jour quand l'écran les écrit, pas quand un script pose une ligne.
const { totalHt, totalTva, totalTtc } = totauxAvecReduction(finale.lignes, f.tauxTva, f.reductionPourcent ?? null);
console.log(`Relue de ses lignes : ${totalHt} HT, ${totalTva} TVA, ${totalTtc} TTC`);
// Comme l'appli (`tvaAuJourRecu`, `paiements-facture.ts`) : la méthode de son entreprise, et aucun autre acompte figé avant celui-ci.
const fige = partsDeLAcompte(MONTANT, { totalTtc, parTaux }, await methodeDesTauxDe(ctx), []);
if (!fige) throw new Error("Les parts de l'acompte ne se calculent pas sur la facture.");
const { parts } = fige;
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

// La facture d'acompte : le vrai moteur et ses vraies lignes. Sans devis, la
// seule chose qui change est ce que la ligne nomme : les travaux.
const lignesAcompte = (devis: string | null) =>
  lignesDeLaFactureDAcompte({ devis: devis ?? SANS_DEVIS, travaux: null }, fige).map((l) =>
    devis ? l : { ...l, libelle: l.libelle.replace(`Acompte sur le devis n° ${SANS_DEVIS}`, `Acompte sur les travaux : ${chantier.nom}`) }
  );
const acompte = (numero: string, devis: string | null): FacturePdfData & { noteDeLAcompte: string } => ({
  ...commun,
  numeroCommercial: numero,
  dateEmission: AUJOURDHUI,
  numeroDevis: devis,
  tauxTva: parts[0]!.taux,
  totalHt: totaux.ht,
  totalTva: totaux.tva,
  totalTtc: totaux.ttc,
  lignes: lignesAcompte(devis),
  reglements: [recu(MONTANT, null)],
  noteDeLAcompte: noteDeLaFactureDAcompte({ moyen: "cheque", date: AUJOURDHUI }),
});

// La facture des travaux, à la fin : l'acompte déduit, nommé par sa facture.
const travaux = (numeroAcompte: string): FacturePdfData => ({
  ...commun,
  numeroCommercial: numeroFacture,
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
  reglements: [recu(MONTANT, numeroAcompte)],
});

// ─── Les écrans : sa facture en brouillon ───────────────────────────────────
let numeroAcompte = "";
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
  const aller = async (adresse: string, attendre = '[data-atlas="reglements-recus"]') => {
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
    await page.locator(attendre).first().waitFor({ timeout: 60_000 });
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

  // 3. Ses 700 € notés, par chèque : ce que « Remplir la facture » montre aujourd'hui.
  const pose = await poserReglementRecu(ctx, factureId, { date: AUJOURDHUI, montant: MONTANT, moyen: "cheque", numero: null });
  if (!pose.ok) throw new Error(`Le règlement de ${MONTANT} ne se pose pas : ${pose.raison}`);
  await aller(REMPLIR);
  await page.locator('[data-atlas="reglement-recu"]').first().waitFor({ timeout: 30_000 });
  await figer("remplir-note");

  // 4. Sa facture d'acompte faite, comme `faireLaFactureDAcompte` la fait :
  //    son numéro dans la suite des factures, son papier, sa ligne.
  const reglement = pose.reglements.find((r) => r.montant === MONTANT);
  if (!reglement) throw new Error("Le règlement posé ne se relit pas.");
  const faite = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const numero = await attribuerNumero(tx, ctx.entrepriseId, "facture", MAINTENANT);
    const { pdf } = await composerFactureDAcomptePdf(acompte(numero, null));
    const objet = await enregistrerObjet(`chantiers/${chantier.id}/factures-d-acompte`, Buffer.from(pdf), ".pdf");
    const [cree] = await tx
      .insert(facturesDAcompte)
      .values({
        entrepriseId: ctx.entrepriseId,
        paiementId: reglement.id,
        numero,
        dateEmission: AUJOURDHUI,
        devisNumero: SANS_DEVIS,
        clientNom: "Claire Durand",
        entrepriseNom: "Atelier Démo",
        parts,
        totalHt: totaux.ht,
        totalTva: totaux.tva,
        totalTtc: totaux.ttc,
        pdfStorageKey: objet.storageKey,
        pdfChecksum: objet.checksum,
        createdBy: ctx.utilisateurId,
      })
      .returning({ id: facturesDAcompte.id, numero: facturesDAcompte.numero });
    return { ...cree!, pdf };
  });
  numeroAcompte = faite.numero;
  await enImage(faite.pdf, "papier-sans-devis");
  await enImage((await composerFactureDAcomptePdf(acompte(faite.numero, DEVIS))).pdf, "papier-avec-devis");
  await enImage((await composerFacturePdf(travaux(faite.numero))).pdf, "papier-travaux");

  await aller(REMPLIR);
  await page.locator('[data-atlas="facture-d-acompte-du-reglement"]').first().waitFor({ timeout: 30_000 });
  await figer("remplir-faite");
  await aller(FACTURE);
  await page.locator('[data-atlas="facture-d-acompte-du-reglement"]').first().waitFor({ timeout: 30_000 });
  await figer("facture-faite");
  // Sur `localhost`, l'envoi refuse de partir (`adresse-du-client.ts:99`) : la
  // page se fige comme sur son téléphone, servie par une adresse publique.
  await page.setExtraHTTPHeaders({ "x-forwarded-host": "app.cause.test" });
  await aller(`${FACTURE}/acompte/${faite.id}`, '[data-atlas="facture-d-acompte-faite"]');
  await figer("acompte");
} finally {
  await nav.close();
}
await pool.end();
writeFileSync(
  `${S}/donnees.json`,
  JSON.stringify({ numeroFacture, totalTtc, parts, totaux, numeroAcompte, montant: MONTANT, sansDevis: SANS_DEVIS, chantier: chantier.nom })
);
console.log(`Figé : ${S} (${email})`);
