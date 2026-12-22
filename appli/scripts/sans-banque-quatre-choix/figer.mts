// Fige les VRAIS écrans de `appli/soignee/sans-banque-quatre-choix.html` : les
// quatre choix que le lot « sans banque, la suite » lui laisse
// (`docs/lot-sans-banque-la-suite.md`, « Ce qui reste ouvert »), sa demande du
// 21 décembre 2026 : « une planche d'abord, je choisis, puis tu codes ».
//   1. chez sa comptable, la colonne « Ligne de banque » d'un ticket sans banque ;
//   2. une facture aux totaux non lus : aucun geste pour les taper ;
//   3. « Sans ticket » sous un virement qui attend une facture ;
//   4. la même facture déposée sur la fiche ET photographiée dans Ma TVA.
// `CLAUDE.md` §3 bis : la planche se pose sur le vrai écran figé, seul le
// changement s'y ajoute (`composer.mjs`).
//
// Deux comptes d'essai se créent (rien ne se vide) :
//   « Atelier Démo », SANS banque : novembre arrêté avec trois tickets, le lien
//   de sa comptable ; en décembre, un ticket Pépinière des Coteaux de 1 250 €
//   pris en photo dans Ma TVA, la même facture déposée sur la fiche du fournisseur, et
//   une seconde facture dont les totaux n'ont pas été lus ;
//   « Atelier Banque », AVEC des lignes de banque : une carte et un virement,
//   tous deux sans pièce.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… DATABASE_ADMIN_URL=… npx tsx appli/scripts/sans-banque-quatre-choix/figer.mts <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import { creerAchatTva } from "../../../src/server/repositories/achats-tva";
import { ajouterDevisRecu, creerSociete, poserTotauxDuDevisRecu } from "../../../src/server/repositories/fournisseurs-partenaires";
import { arreterLeDossier } from "../../../src/server/dossier-comptable";
import { listerDossiers } from "../../../src/server/repositories/dossiers-comptables";
import { creerLienComptable } from "../../../src/server/repositories/verification-comptable";
import { pool } from "../../../src/server/db/client";
import { Client } from "pg";
import { hash } from "bcryptjs";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });
const maintenant = new Date();
const proprietaire = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
await proprietaire.connect();

async function compte(nom: string) {
  const email = `planche-choix-${nom.toLowerCase().replace(/\W+/g, "-")}-${Date.now()}@cause.test`;
  const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom }, { email });
  const motDePasse = `planche-${utilisateurId}`;
  // Sous le propriétaire : `atlas_app` n'a aucun droit sur le condensat (migration 0064).
  await proprietaire.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hash(motDePasse, 4), utilisateurId]);
  return { email, motDePasse, ctx: { utilisateurId, entrepriseId: entreprise.id } };
}

// ─── « Atelier Démo », sans banque ───────────────────────────────────────────
const demo = await compte("Atelier Démo");
const ctx = demo.ctx;
const achat = (dateAchat: string, fournisseur: string, totalTtc: number, tvaTicket: number, nature: "materiel" | "carburant", moyenPaiement: "carte" | "virement" | null, photoCle: string | null = null) =>
  creerAchatTva(ctx, { dateAchat, fournisseur, totalTtc, tauxTva: 20, tvaTicket, nature, saisie: photoCle ? "scan" : "main", photoCle, moyenPaiement });
await achat("2026-11-12", "Point P", 86.4, 14.4, "materiel", "carte");
await achat("2026-11-20", "Station du Val", 62.35, 10.39, "carburant", "carte");
// Saisi sans « Payé par » : chez sa comptable, il dit « Paiement non dit ».
await achat("2026-11-25", "Quincaillerie Moreau", 143.2, 23.87, "materiel", null);
const arret = await arreterLeDossier(ctx, { du: "2026-11-01", au: "2026-11-30", maintenant });
if (!arret.ok) throw new Error(`Novembre ne s'arrête pas : ${arret.raison}`);
const [novembre] = await listerDossiers(ctx);
const lien = await creerLienComptable(ctx, novembre!.id, maintenant);
if (!lien.ok) throw new Error("Le lien de sa comptable ne se crée pas.");

// La facture photographiée dans Ma TVA le 3, puis déposée sur la fiche du fournisseur.
await achat("2026-12-03", "Pépinière des Coteaux", 1250, 208.33, "materiel", "virement", `planche/${ctx.entrepriseId}/photo-pepiniere.jpg`);
const pepiniere = await creerSociete(ctx, "fournisseur", "Pépinière des Coteaux");
const lue = await ajouterDevisRecu(ctx, pepiniere.id, { nom: "Arbustes, chantier Durand", fichierCle: `planche/${ctx.entrepriseId}/facture.pdf`, fichierNom: "facture-pepiniere.pdf", nature: "pdf", genre: "facture" });
// Sa copie parmi les tickets la fait entrer aux achats, comme le dépôt (`deposerDevisRecuAction`).
await poserTotauxDuDevisRecu(ctx, lue.id, { totalHt: "1041.67", totalTtc: "1250.00" }, `planche/${ctx.entrepriseId}/facture-achat.pdf`);
// Une facture dont la lecture n'a rendu aucun total : rien ne permet de les taper.
await ajouterDevisRecu(ctx, pepiniere.id, { nom: "Terreau, chantier Moreau", fichierCle: `planche/${ctx.entrepriseId}/terreau.pdf`, fichierNom: "facture-terreau.pdf", nature: "pdf", genre: "facture" });

// ─── « Atelier Banque » : ses lignes, dans le contexte de l'entreprise (la RLS refuse sinon) ──
const banque = await compte("Atelier Banque");
await proprietaire.query("BEGIN");
await proprietaire.query("SELECT set_config('app.entreprise_id', $1, true)", [banque.ctx.entrepriseId]);
const LIGNES: [string, string, number, string][] = [
  ["2026-12-05", "CB LE RELAIS", 28.6, "Le Relais"],
  ["2026-12-11", "VIR SEPA PEPINIERE DES COTEAUX", 1250, "Pépinière des Coteaux"],
];
let posees = 0;
for (const [i, [jour, libelle, montant, contrepartie]] of LIGNES.entries()) {
  const r = await proprietaire.query(
    `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, contrepartie, libelle) VALUES ($1, $2, $3, $4, 'sortie', $5, $6)`,
    [banque.ctx.entrepriseId, `PLANCHE-CHOIX-${i}`, jour, montant, contrepartie, libelle]
  );
  posees += r.rowCount ?? 0;
}
await proprietaire.query("COMMIT");
await proprietaire.end();
if (posees !== LIGNES.length) throw new Error(`${posees} lignes posées sur ${LIGNES.length} : la RLS en a refusé.`);
for (const c of [demo, banque]) {
  const { rows } = await pool.query("SELECT public.verifier_mot_de_passe($1, $2) AS id", [c.email, c.motDePasse]);
  if (rows[0]?.id !== c.ctx.utilisateurId) throw new Error(`Le mot de passe du compte d'essai ${c.email} ne se vérifie pas en base.`);
}
await pool.end();

const nav = await lancer();
async function entrer(c: { email: string; motDePasse: string } | null, largeur = 390) {
  const contexte = await nav.newContext({ viewport: { width: largeur, height: 844 }, deviceScaleFactor: 1 });
  const page = await contexte.newPage();
  if (c) {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    await page.fill('input[name="email"]', c.email);
    await page.fill('input[name="password"]', c.motDePasse);
    await page.click('button[type="submit"]');
    await page.waitForURL((u: URL) => !u.pathname.startsWith("/login"), { timeout: 90_000 }).catch(() => {});
    await page.waitForLoadState("networkidle");
    if (page.url().includes("/login")) throw new Error(`La connexion de ${c.email} est refusée : « ${(await page.innerText("body")).replace(/\s+/g, " ").slice(0, 400)} »`);
    for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
      const cases = page.locator('input[type="checkbox"]');
      for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
      await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(800);
    }
  }
  const ouvrir = async (adresse: string, repere: string) => {
    await page.goto(`${BASE}${adresse}`, { waitUntil: "networkidle", timeout: 180_000 });
    if (page.url().includes("/documents-legaux")) {
      await page.getByRole("button", { name: /^accepter$/i }).click();
      await page.waitForURL((u: URL) => !u.pathname.startsWith("/documents-legaux"), { timeout: 60_000 });
      await page.goto(`${BASE}${adresse}`, { waitUntil: "networkidle", timeout: 180_000 });
    }
    await page.locator(repere).first().waitFor({ timeout: 60_000 }).catch(async (e: unknown) => {
      throw new Error(`${adresse} n'est pas venu : arrêté sur ${page.url()}, « ${(await page.innerText("body")).slice(0, 300)} »`, { cause: e });
    });
    await page.waitForTimeout(800);
  };
  const figer = async (nom: string, pleine = true) => {
    writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    await page.screenshot({ path: `${S}/${nom}.png`, fullPage: pleine });
  };
  return { page, contexte, ouvrir, figer };
}

try {
  const lui = await entrer(demo);
  await lui.ouvrir("/termines/tva", '[data-atlas="ligne-achat"]');
  writeFileSync(`${S}/css.txt`, await feuilles(lui.page, lui.contexte));
  await lui.figer("4-tva");
  // La feuille d'un achat : ses champs servent à taper les totaux d'une facture.
  await lui.page.getByRole("button", { name: /écrire à la main/i }).click();
  await lui.page.locator('[data-atlas="ajouter-aux-achats"]').waitFor({ timeout: 30_000 });
  await lui.page.waitForTimeout(900);
  await lui.figer("2-feuille", false);
  await lui.ouvrir("/reglages/fournisseurs", '[data-atlas="societe"]');
  await lui.page.locator('[data-atlas="societe"]').first().click();
  await lui.page.locator('[data-atlas="partie-factures"]').first().click();
  await lui.page.locator('[data-atlas="facture-recue"]').first().waitFor({ timeout: 30_000 });
  await lui.page.waitForTimeout(800);
  await lui.figer("2-fournisseur");

  // Sa comptable, sur son ordinateur : le tableau n'a ses en-têtes qu'au-delà du téléphone.
  const elle = await entrer(null, 1180);
  await elle.ouvrir(`/comptable/${lien.jeton}`, '[data-atlas="lignes-du-comptable"]');
  // Le tableau ne vit qu'à la largeur d'un ordinateur : la planche le montre en
  // image, prise sur la vraie page, chaque variante retouchée sur place.
  const cadre = { x: 0, y: 0, width: 1180, height: 520 };
  await elle.page.screenshot({ path: `${S}/1-aujourdhui.png`, clip: cadre });
  const retoucher = (variante: "a" | "b") =>
    elle.page.evaluate((v: "a" | "b") => {
      const th = [...document.querySelectorAll("th")].find((t) => t.textContent?.trim() === "Ligne de banque");
      if (!th) throw new Error("L'en-tête « Ligne de banque » est introuvable.");
      th.textContent = "Paiement";
      for (const tr of document.querySelectorAll('[data-atlas="ligne-du-comptable"]')) {
        const nom = tr.querySelector("td:nth-child(2) > span");
        const categorie = nom?.nextElementSibling as HTMLElement | null;
        if (!nom || !categorie) throw new Error("Le nom ou la catégorie d'une ligne est introuvable.");
        // Le moyen de chaque ticket, tel que le PDF l'écrit (`achats-par-la-piece.ts`) : la Quincaillerie n'en a pas dit.
        const moyen = nom.textContent?.includes("Quincaillerie") ? "Paiement non dit" : "Payé par carte";
        if (v === "b") nom.textContent = `${nom.textContent}, ${moyen.charAt(0).toLowerCase()}${moyen.slice(1)}`;
        else {
          const paye = categorie.cloneNode(false) as HTMLElement;
          paye.textContent = moyen;
          paye.style.marginTop = "1px";
          categorie.after(paye);
        }
      }
    }, variante);
  await retoucher("a");
  await elle.page.screenshot({ path: `${S}/1-a.png`, clip: cadre });
  await elle.page.reload({ waitUntil: "networkidle" });
  await elle.page.locator('[data-atlas="lignes-du-comptable"]').waitFor();
  await retoucher("b");
  await elle.page.screenshot({ path: `${S}/1-b.png`, clip: cadre });

  const autre = await entrer(banque);
  await autre.ouvrir("/termines/comptable/2026-12", '[data-atlas="releve"]');
  await autre.figer("3-releve");
  console.log(`Figé : ${S} (${demo.email}, ${banque.email})`);
} finally {
  await nav.close();
}
