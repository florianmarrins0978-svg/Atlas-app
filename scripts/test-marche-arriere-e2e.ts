import assert from "node:assert/strict";
import { Pool } from "pg";
import { PDFDocument } from "pdf-lib";
import { devices } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { creerVehicule, mettreAJourVehicule } from "../src/server/repositories/vehicules";
import { ajouterDevisRecu, creerSociete } from "../src/server/repositories/fournisseurs-partenaires";
import { enregistrerObjet } from "../src/server/storage";
import { fichierDemandeALaVisionneuse } from "../src/lib/visionneuse-pdf";
import { photoDeTelephone } from "./_piece-couchee";
import { donnerUnAcces, listerAcces } from "../src/server/repositories/membres-entreprise";
import { documentsAAccepter, enregistrerAcceptations } from "../src/server/repositories/documents-legaux";

// **Sa règle du 24 décembre 2026 : « Il faut pouvoir faire marche arrière à
// chaque fois. »** Dans l'appli installée sur l'écran d'accueil, il n'y a pas
// de barre de navigateur : un fichier ouvert par un lien prend la place de
// l'écran, ou part dans Safari sans la flèche de l'appli. Ces gestes passent
// donc par la visionneuse (qui a sa flèche) ou par la feuille de partage (la
// page ne bouge pas). On l'éprouve par la porte qu'il prend : l'écran, le doigt
// sur « Voir », puis le retour (`CLAUDE.md` §5 quater).

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;

async function unPdf(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]);
  return Buffer.from(await doc.save());
}

async function main() {
  const { rows } = await pool.query(
    `SELECT me.utilisateur_id AS u, me.entreprise_id AS e
       FROM membres_entreprise me JOIN users us ON us.id = me.utilisateur_id
      WHERE us.email = 'demo@atlas.local' AND me.role = 'proprietaire' LIMIT 1`
  );
  assert.ok(rows[0], "le compte de démonstration est absent : la base n'est pas amorcée");
  const ctx = { utilisateurId: rows[0].u as string, entrepriseId: rows[0].e as string };
  const M = Date.now();

  const nomVehicule = `Camion ${M}`;
  const vehicule = await creerVehicule(ctx, nomVehicule);
  const papier = await enregistrerObjet(`entreprises/${ctx.entrepriseId}/vehicules`, await unPdf(), ".pdf", "application/pdf");
  // La carte grise en photo : la visionneuse peint une image comme un PDF
  // (`VisionneusePdf.tsx`), et c'est ce chemin-là que la liste prend aussi.
  const { octets, mime } = await photoDeTelephone(1);
  const carte = await enregistrerObjet(`entreprises/${ctx.entrepriseId}/vehicules`, Buffer.from(octets), ".jpg", mime);
  await mettreAJourVehicule(ctx, vehicule.id, {
    assuranceCle: papier.storageKey,
    assuranceLe: new Date(),
    carteGriseCle: carte.storageKey,
    carteGriseLe: new Date(),
  });

  const societe = await creerSociete(ctx, "fournisseur", `Pépinière ${M}`);
  const tableur = await enregistrerObjet(`entreprises/${ctx.entrepriseId}/devis-recus`, Buffer.from("article;prix\nTerreau;12,50\n"), ".csv", "text/csv");
  await ajouterDevisRecu(ctx, societe.id, { nom: `Tarifs ${M}`, fichierCle: tableur.storageKey, fichierNom: "tarifs.csv", nature: "tableur", genre: "devis" });

  // La liste qui montre les papiers est celle de l'équipe (« En cas
  // d'accident ») : un salarié l'ouvre, avec ses conditions acceptées, comme
  // `test-acces-salarie-e2e.ts`, pour que la garde des conditions ne réponde
  // pas à la place de l'écran.
  const emailSalarie = `salarie-${M}@essai.local`;
  const MOT_DE_PASSE = "trois-mots-courts";
  assert.deepEqual(
    await donnerUnAcces(ctx, { nom: "Malik Benali", email: emailSalarie, motDePasse: MOT_DE_PASSE, confirmation: MOT_DE_PASSE, role: "salarie" }),
    { ok: true }
  );
  const salarie = (await listerAcces(ctx)).find((l) => l.email === emailSalarie)!;
  const aAccepter = await documentsAAccepter(salarie.utilisateurId);
  if (aAccepter.length > 0) {
    await enregistrerAcceptations(salarie.utilisateurId, aAccepter.map((d) => d.id), { adresseIp: "127.0.0.1", agentUtilisateur: "suite d'essai", formuleAcceptee: null });
  }

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...devices["iPhone 13"], acceptDownloads: true });
  const page = await contexte.newPage();
  let echecs = 0;
  async function cas(nom: string, corps: () => Promise<void>) {
    try {
      await corps();
      console.log(`  ✓ ${nom}`);
    } catch (e) {
      echecs++;
      console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
    }
  }

  try {
    async function entrer(email: string, motDePasse: string) {
      await contexte.clearCookies();
      await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
      await page.fill('input[name="email"]', email);
      await page.fill('input[name="password"]', motDePasse);
      await page.click('button[type="submit"]');
      await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    }

    async function voirPuisRevenir(depart: string, voir: ReturnType<typeof page.locator>, nature = "assurance", type = "application/pdf") {
      await page.goto(`${BASE}${depart}`, { waitUntil: "networkidle" });
      await voir.click();
      await page.waitForURL(/\/documents\/pdf\?/);
      const fichier = fichierDemandeALaVisionneuse(new URL(page.url()).pathname + new URL(page.url()).search);
      assert.equal(fichier, `/reglages/vehicules/${vehicule.id}/document/${nature}/pdf`, `le papier n'est pas demandée à la visionneuse : ${page.url()}`);
      const vu = await page.request.get(`${BASE}${fichier}`);
      assert.deepEqual([vu.status(), vu.headers()["content-type"]], [200, type]);
      if (type.startsWith("image/")) await page.locator('[data-atlas="photo-du-document"]').waitFor({ timeout: 15_000 });
      await page.locator("[data-geste-retour]").first().click();
      await page.waitForURL((u) => u.pathname === depart, { timeout: 15_000 });
    }

    await cas("en cas d'accident (le salarié) : l'assurance s'ouvre dans la visionneuse, et la flèche y ramène", async () => {
      await entrer(emailSalarie, MOT_DE_PASSE);
      const ligne = page.locator('[data-atlas="vehicule-accident"]', { hasText: nomVehicule }).getByRole("link", { name: /Assurance/ });
      await voirPuisRevenir("/reglages/vehicules", ligne);
    });

    await cas("la fiche du véhicule (le patron) : la même chose", async () => {
      await entrer("demo@atlas.local", "demo1234");
      await voirPuisRevenir(`/reglages/vehicules/${vehicule.id}`, page.locator('[data-atlas="document-assurance"]'));
    });

    await cas("la carte grise en photo se peint dans la visionneuse, et la flèche y ramène", async () => {
      await voirPuisRevenir(`/reglages/vehicules/${vehicule.id}`, page.locator('[data-atlas="document-carte_grise"]'), "carte_grise", mime);
    });

    await cas("le tableur d'un fournisseur se range, et la page ne bouge pas", async () => {
      await page.goto(`${BASE}/reglages/fournisseurs?fiche=${societe.id}&partie=devis`, { waitUntil: "networkidle" });
      const recu = page.locator('[data-atlas="devis-recu"]', { hasText: `Tarifs ${M}` });
      await recu.waitFor({ timeout: 15_000 });
      const telecharger = recu.locator('[data-atlas="telecharger-le-tableur"]');
      // Le mot dit le geste : il se range, il ne s'ouvre pas (sa réponse du 24 décembre 2026).
      assert.equal((await telecharger.innerText()).trim(), "Télécharger");
      const ici = page.url();
      const attente = page.waitForEvent("download", { timeout: 30_000 });
      await telecharger.click();
      const descendu = await attente;
      assert.match(descendu.suggestedFilename(), /\.csv$/, `nom proposé : « ${descendu.suggestedFilename()} »`);
      assert.equal(page.url(), ici, "la page a quitté la fiche du fournisseur pour le tableur");
    });
  } finally {
    // Ce que la suite a posé s'en va : les suites suivantes comptent les véhicules et les fournisseurs.
    await pool.query(`UPDATE vehicules SET deleted_at = now() WHERE id = $1`, [vehicule.id]);
    await pool.query(`UPDATE societes_achat SET deleted_at = now() WHERE id = $1`, [societe.id]);
    await navigateur.close();
    await pool.end();
  }

  if (echecs) {
    console.error(`❌ ${echecs} cas en échec.`);
    process.exit(1);
  }
  console.log("✅ Marche arrière : chaque fichier s'ouvre avec la flèche, ou se range sans quitter l'écran.");
}

main().catch((e: Error) => {
  console.error(`❌ ${e.message}`);
  process.exit(1);
});
