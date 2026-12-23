// Fige les lignes qui ne sont pas un ticket entré seul, pour la même planche
// (sa question du 23 décembre 2026 : « ça fonctionne comme ça pour chaque
// ligne, pas seulement les tickets ? ») : une société qui a sa banque, son
// loyer, un ticket payé par carte, le virement d'un client et son argent à lui.
// Usage : comme `figer.mts`, dans le même dossier.
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import * as chantiersRepo from "../../../src/server/repositories/chantiers";
import * as clientsRepo from "../../../src/server/repositories/clients";
import * as devisRepo from "../../../src/server/repositories/devis";
import * as prixRepo from "../../../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../../../src/server/repositories/factures";
import { creerAchatTva } from "../../../src/server/repositories/achats-tva";
import { ajouterMouvements, confirmerLaLigneRecue } from "../../../src/server/repositories/banque";
import { poserMotif, relierTicket } from "../../../src/server/repositories/pour-mon-comptable";
import { lignesDuReleve } from "../../../scripts/_simulation-du-dossier";
import { arreterLeDossier } from "../../../src/server/dossier-comptable";
import { listerDossiers } from "../../../src/server/repositories/dossiers-comptables";
import { pool } from "../../../src/server/db/client";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";
import { ouvrirLesPortes } from "./_portes.mjs";

const S = process.argv[2]!;
const email = `planche-autres-lignes-${Date.now()}@cause.test`;
const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Démo", siret: "12345678900012" }, { email });
const ctx = { utilisateurId, entrepriseId: entreprise.id };
const nav = await lancer();

const oui = (r: { ok: true } | { ok: false; raison: string }) => {
  if (!r.ok) throw new Error(r.raison);
};
const quand = new Date("2026-11-20T10:00:00Z");
const c = await clientsRepo.creerClient(ctx, { nom: "Mme Durand", telephone: "0612345678" });
const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Taille de haie", clientId: c.id });
await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de haie", "800");
await devisRepo.envoyerDevis(ctx, (await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id)).id);
const facture = await terminerChantier(ctx, chantier.id, quand);
await emettreFacture(ctx, facture.id, quand);

const ligne = (cle: string, date: string, montant: string, sens: "entree" | "sortie", libelle: string, contrepartie: string) => ({ cle, date, montant, sens, libelle, contrepartie });
await ajouterMouvements(ctx, [
  ligne("perso", "2026-11-04", "500.00", "entree", "VIR COMPTE PERSO", "Compte perso"),
  ligne("loyer", "2026-11-05", "350.00", "sortie", "PRLV SCI DES TILLEULS", "SCI des Tilleuls"),
  ligne("carburant", "2026-11-12", "60.00", "sortie", "CB STATION DU VAL", "Station du Val"),
  ligne("client", "2026-11-26", facture.totalTtc, "entree", "VIR MME DURAND", "Mme Durand"),
]);
const lignes = await lignesDuReleve(ctx, "2026-11-01", "2026-11-30");
const id = (libelle: string) => lignes.find((l) => l.libelle === libelle)!.id;
const plein = await creerAchatTva(ctx, { dateAchat: "2026-11-12", fournisseur: "Station du Val", totalTtc: 60, tauxTva: 20, tvaTicket: 10, nature: "carburant", vehicule: "utilitaire", saisie: "main" });
oui(await relierTicket(ctx, id("CB STATION DU VAL"), plein.id, "patron"));
oui(await poserMotif(ctx, id("PRLV SCI DES TILLEULS"), "loyer"));
oui(await poserMotif(ctx, id("VIR COMPTE PERSO"), "perso"));
oui(await confirmerLaLigneRecue(ctx, id("VIR MME DURAND"), facture.id, facture.totalTtc));
const arret = await arreterLeDossier(ctx, { du: "2026-11-01", au: "2026-11-30", maintenant: new Date() });
if (!arret.ok) throw new Error(`Le dossier ne s'arrête pas : ${arret.raison}`);
const novembre = (await listerDossiers(ctx)).find((d) => d.du === "2026-11-01")!;
// Une entrée de décembre : sa feuille des catégories est celle de l'argent qui entre.
await ajouterMouvements(ctx, [ligne("perso-12", "2026-12-04", "500.00", "entree", "VIR COMPTE PERSO", "Compte perso")]);
oui(await poserMotif(ctx, (await lignesDuReleve(ctx, "2026-12-01", "2026-12-31"))[0]!.id, "perso"));

try {
  const { acces, page, ouvrir, figer, connecter } = await ouvrirLesPortes(nav, S, ctx, email);
  await ouvrir(`/comptable/clients/${acces}/${novembre.id}/verifier`, '[data-atlas="lignes-du-comptable"]');
  await figer("autres");
  for (const [nom, libelle] of [["loyer", "TILLEULS"], ["carburant", "STATION"], ["client", "DURAND"], ["perso", "PERSO"]] as const) {
    await page.locator('[data-atlas="ligne-du-comptable"]', { hasText: libelle }).locator('[data-atlas="ouvrir-justificatif"]').click();
    await page.waitForTimeout(700);
    await figer(`autres-${nom}`);
    await page.locator("aside button").first().click();
    await page.waitForTimeout(300);
  }
  await connecter();
  await ouvrir("/termines/comptable/2026-12", '[data-atlas="releve"]');
  await page.locator('[data-atlas="ligne-du-releve"]', { hasText: "PERSO" }).click();
  await page.waitForTimeout(700);
  await figer("feuille-categories-entree");
  console.log(`Figé : ${S}`);
} finally {
  await nav.close();
  await pool.end();
}
