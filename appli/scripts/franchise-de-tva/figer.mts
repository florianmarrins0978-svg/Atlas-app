// Fige les vrais écrans d'un artisan en franchise de TVA, pour la planche
// `appli/soignee/franchise-de-tva.html` : le devis et la facture tels que Cause
// les peint aujourd'hui, et leur papier. Le compte est créé par les dépôts de
// l'appli, comme à l'inscription (`tva: "franchise"`). Il reste en base : son
// devis le retient (`devis_chantier_entreprise_fk`, la même raison que
// `test-deplacer-sur-le-calendrier-e2e.ts`), et son adresse est unique, il ne
// gêne aucun autre compte.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=<rôle qui traverse la RLS> \
//     npx tsx appli/scripts/franchise-de-tva/figer.mts <dossier>
//
// Ce qu'il montre (6 décembre 2026, sa question : « si on est en franchise de
// TVA, normalement ça doit être des prix hors taxe qui partent, c'est ça ? ») :
// Réglages dit « Pas de TVA », et le devis comme la facture ajoutent 20 %.
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pool } from "../../../src/server/db/client";
import { creerSonCompte } from "../../../src/server/repositories/creation-compte";
import { documentsAAccepter, enregistrerAcceptations } from "../../../src/server/repositories/documents-legaux";
import * as clientsRepo from "../../../src/server/repositories/clients";
import * as chantiersRepo from "../../../src/server/repositories/chantiers";
import * as devisRepo from "../../../src/server/repositories/devis";
import * as prixRepo from "../../../src/server/repositories/lignes-prix";
import * as facturesRepo from "../../../src/server/repositories/factures";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });
const MOT_DE_PASSE = "trois-mots-tres-courts";
const email = `planche-franchise-${Date.now()}@essai.local`;
const compte = await creerSonCompte({
  civilite: "mr", prenom: "Paul", nom: "Lambert", email, motDePasse: MOT_DE_PASSE,
  entreprise: "Jardins Lambert", forme: "EI", tva: "franchise",
});
if (!compte.ok) throw new Error(compte.refus);
const ctx = { utilisateurId: compte.utilisateurId, entrepriseId: compte.entrepriseId };
const aAccepter = await documentsAAccepter(compte.utilisateurId);
if (aAccepter.length) {
  await enregistrerAcceptations(compte.utilisateurId, aAccepter.map((d) => d.id), {
    adresseIp: "127.0.0.1", agentUtilisateur: "planche", formuleAcceptee: null,
  });
}

try {
  // Le devis : deux élagages, comme sa dictée du 6 décembre.
  const durand = await clientsRepo.creerClient(ctx, { nom: "Durand", civilite: "mr", telephone: "06 39 98 00 00", adresse: "12 rue des Tilleuls, 78200 Mantes-la-Jolie" });
  const c1 = await chantiersRepo.creerChantier(ctx, { nom: "Durand", clientId: durand.id, adresseChantier: "12 rue des Tilleuls, 78200 Mantes-la-Jolie" });
  await prixRepo.ajouterLignePrix(ctx, c1.id, "Élagage d'un chêne\nTaille de cohabitation avec la maison, réduction de la hauteur.", "750.00", { quantite: "1", prixUnitaire: "750.00" });
  await prixRepo.ajouterLignePrix(ctx, c1.id, "Élagage d'un pin\nBois mort et nids de chenilles.", "450.00", { quantite: "1", prixUnitaire: "450.00" });
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, c1.id);
  writeFileSync(`${S}/devis.pdf`, await devisRepo.genererPdfPourApercu(ctx, devis.id));

  // La facture faite sans devis : une haie.
  const martin = await clientsRepo.creerClient(ctx, { nom: "Martin", civilite: "mme", telephone: "06 39 98 00 01", adresse: "4 allée des Roses, 78200 Mantes-la-Jolie" });
  const c2 = await chantiersRepo.creerChantier(ctx, { nom: "Martin", clientId: martin.id, adresseChantier: "4 allée des Roses, 78200 Mantes-la-Jolie" });
  const facture = await facturesRepo.creerFactureSansDevis(ctx, c2.id);
  const ligne = await facturesRepo.ajouterLigneDeFacture(ctx, facture.id);
  if (!ligne.ok) throw new Error(`ligne de facture refusée : ${JSON.stringify(ligne)}`);
  const maj = await facturesRepo.majLigneDeFacture(ctx, facture.id, ligne.ligne.id, { libelle: "Taille de haie de laurier", quantite: "1", prixUnitaire: "600.00" });
  if (!maj.ok) throw new Error(`ligne de facture refusée : ${JSON.stringify(maj)}`);
  writeFileSync(`${S}/facture.pdf`, await facturesRepo.genererPdfFacturePourApercu(ctx, facture.id));

  // Le papier en image, la première page : c'est elle qui porte les prix.
  for (const nom of ["devis", "facture"]) {
    execFileSync("pdftoppm", ["-jpeg", "-jpegopt", "quality=82", "-r", "110", "-f", "1", "-l", "1", "-singlefile", `${S}/${nom}.pdf`, `${S}/papier-${nom}`]);
  }

  const nav = await lancer();
  try {
    const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const page = await contexte.newPage();
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', MOT_DE_PASSE);
    await page.click('button[type="submit"]');
    await page.waitForURL((u: URL) => !u.pathname.startsWith("/login"), { timeout: 180000 });
    const garder = async (nom: string) => writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    // L'écran se fige une fois posé : React a rempli les champs.
    const pose = async (selecteur: string) => {
      await page.waitForFunction(
        (s: string) => { const n = document.querySelector(s); return !!n && Object.keys(n).some((k) => k.startsWith("__react")); },
        selecteur, { timeout: 180000 }
      );
      await page.waitForTimeout(1200);
    };
    await page.goto(`${BASE}/chantiers/${c1.id}/devis-complet`, { waitUntil: "networkidle" });
    await pose("textarea");
    writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
    await garder("1-devis");
    await page.goto(`${BASE}/chantiers/${c2.id}/facture`, { waitUntil: "networkidle" });
    await pose('[data-atlas="total-ttc-facture"]');
    await garder("2-facture");
  } finally {
    await nav.close();
  }
} finally {
  await pool.end();
}
