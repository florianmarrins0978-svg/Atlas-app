/* =======================================================================
   En franchise, aucune pièce ne porte de TVA : dans la base, à la source.

   Sa question du 6 décembre 2026 : choisir la franchise ne changeait aucun
   taux. Devis, factures et contrats partaient à 20 %, avec « TVA non
   applicable, art. 293 B du CGI » imprimé dessous. Or une TVA écrite sur
   une facture est DUE, même en franchise (BOFiP, BOI-TVA-DECLA-40-10-20,
   § 60 ; `docs/franchise-tva-ce-que-dit-la-loi.md`).

   Ce qui est éprouvé, par les portes qu'il emprunte :
     1. un devis, une facture sans devis, un contrat neufs : à zéro ;
     2. une ligne posée avec un taux, sur un devis ou une facture : à zéro ;
     3. un devis envoyé à 20 % AVANT la franchise : sa facture part à zéro ;
     4. le régime qui change : les brouillons suivent, dans les deux sens,
        et une ligne à 10 % redevient à 10 % ;
     5. l'émission : une facture en franchise qui porterait encore de la TVA
        ne part pas, et se remet sans TVA ;
     6. une entreprise assujettie : rien ne change.

   Suite base, sous `atlas_app` : la RLS est posée par `withEntreprise`.
   ======================================================================= */
import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import {
  ajouterLigneDeFacture,
  creerFactureSansDevis,
  emettreFacture,
  FactureAvecTvaEnFranchiseError,
  getFacturePourChantier,
  majLigneDeFacture,
  terminerChantier,
} from "../src/server/repositories/factures";
import { enregistrerContrat } from "../src/server/repositories/contrats-entretien";
import type { ContratSaisi } from "../src/lib/contrats-entretien";
import type { Ctx } from "../src/server/repositories/context";

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const MAINTENANT = new Date("2026-12-06T10:00:00Z");

async function uneEntreprise(nom: string, regime: "franchise" | "assujettie"): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom },
    { email: `sans-tva-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };
  await entreprisesRepo.mettreAJourEntreprise(ctx, { regimeTva: regime });
  return ctx;
}

let rang = 0;
async function unChantier(ctx: Ctx): Promise<{ chantierId: string; clientId: string }> {
  rang++;
  const client = await clientsRepo.creerClient(ctx, {
    nom: `Vasseur ${rang}`,
    civilite: "mme",
    telephone: `06123456${String(rang).padStart(2, "0")}`,
  });
  const chantier = await chantiersRepo.creerChantier(ctx, {
    nom: "Aménagement",
    adresseChantier: "14 chemin des Vignes, 44300 Nantes",
    clientId: client.id,
  });
  return { chantierId: chantier.id, clientId: client.id };
}

/** Deux lignes de prix : une au taux du devis, une dans la catégorie à 10 %. */
async function deuxLignes(ctx: Ctx, chantierId: string) {
  await prixRepo.ajouterLignePrix(ctx, chantierId, "Terrassement et préparation du sol", "380.00");
  await prixRepo.ajouterLignePrix(ctx, chantierId, "Rénovation de la pelouse", "200.00", { tauxTva: "10.00" });
}

/** Une facture sans devis, d'une ligne posée dans la catégorie à 10 %. */
async function uneFactureSansDevis(ctx: Ctx) {
  const { chantierId } = await unChantier(ctx);
  const facture = await creerFactureSansDevis(ctx, chantierId, MAINTENANT);
  const ligne = await ajouterLigneDeFacture(ctx, facture.id, "10.00");
  assert.ok(ligne.ok, ligne.ok ? "" : ligne.raison);
  await majLigneDeFacture(ctx, facture.id, ligne.ligne.id, { libelle: "Entretien", quantite: "1", prixUnitaire: "100" });
  return { factureId: facture.id, chantierId, ligneId: ligne.ligne.id };
}

async function laFacture(ctx: Ctx, chantierId: string) {
  const lue = await getFacturePourChantier(ctx, chantierId);
  assert.ok(lue, "la facture est introuvable");
  return lue;
}

/** Aucune TVA : le taux du document à zéro, chaque ligne à zéro ou qui le suit. */
function sansAucuneTva(p: { tauxTva: string }, lignes: { tauxTva: string | null }[]) {
  assert.equal(Number(p.tauxTva), 0, `le document est à ${p.tauxTva} %`);
  for (const l of lignes) {
    assert.ok(l.tauxTva === null || Number(l.tauxTva) === 0, `une ligne est à ${l.tauxTva} %`);
  }
}

const SAISI: ContratSaisi = {
  prestations: [
    { libelle: "Tonte et ébarbage", famille: "Pelouse", mois: [4, 5, 6], foisParMois: 2, prixPassageHt: "45" },
  ],
  debut: "2027-03-01",
  dureeMois: 12,
  reconduit: true,
  facturation: "passage",
  avecCompteRendu: false,
};

/** Une écriture brute, sous `atlas_app` et dans le contexte de l'entreprise. */
async function ecrireEnBase(ctx: Ctx, requete: string, valeurs: unknown[]) {
  const connexion = await pool.connect();
  try {
    await connexion.query("begin");
    await connexion.query("select set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
    await connexion.query(requete, valeurs);
    await connexion.query("commit");
  } finally {
    connexion.release();
  }
}

async function main() {
  await nettoyerBase();
  const franchise = await uneEntreprise("Eden Nature", "franchise");
  const assujettie = await uneEntreprise("Paysages assujettis", "assujettie");

  console.log("\n=== Les pièces neuves, en franchise ===\n");

  await essai("un devis neuf est à zéro, et sa ligne à 10 % n'y porte aucun taux", async () => {
    const { chantierId } = await unChantier(franchise);
    await deuxLignes(franchise, chantierId);
    const d = await devisRepo.getOuCreerDevisBrouillon(franchise, chantierId);
    sansAucuneTva(d, await devisRepo.getLignesDevis(franchise, d.id));
    assert.equal(d.totalTva, "0.00");
    assert.equal(d.totalTtc, d.totalHt, "le total à payer est le total hors taxe");
    assert.equal(d.totalHt, "580.00");
  });

  await essai("un devis en franchise ne prend pas de taux tapé sur son en-tête", async () => {
    const { chantierId } = await unChantier(franchise);
    await deuxLignes(franchise, chantierId);
    const d = await devisRepo.getOuCreerDevisBrouillon(franchise, chantierId);
    const apres = await devisRepo.mettreAJourEnTeteDevis(franchise, d.id, { tauxTva: "20" });
    assert.ok(apres);
    assert.equal(Number(apres.tauxTva), 0);
    assert.equal(apres.totalTva, "0.00");
  });

  await essai("une facture sans devis est à zéro, et la ligne qu'il y pose à 10 % aussi", async () => {
    const { chantierId, factureId, ligneId } = await uneFactureSansDevis(franchise);
    const corrigee = await majLigneDeFacture(franchise, factureId, ligneId, { tauxTva: "20.00" });
    assert.ok(corrigee.ok);
    const lue = await laFacture(franchise, chantierId);
    sansAucuneTva(lue.facture, lue.lignes);
  });

  await essai("un contrat neuf est à zéro", async () => {
    const { clientId } = await unChantier(franchise);
    const r = await enregistrerContrat(franchise, { id: null, clientId, saisi: SAISI });
    assert.ok(r.ok);
    if (r.ok) assert.equal(Number(r.contrat.tauxTva), 0);
  });

  console.log("\n=== Un devis parti AVANT la franchise ===\n");

  const bascule = await uneEntreprise("Jardins qui basculent", "assujettie");

  await essai("envoyé à 20 % quand elle était assujettie, il se facture sans TVA en franchise", async () => {
    const { chantierId } = await unChantier(bascule);
    await deuxLignes(bascule, chantierId);
    const d = await devisRepo.getOuCreerDevisBrouillon(bascule, chantierId);
    assert.equal(Number(d.tauxTva), 20, "le devis d'avant est bien à 20 %");
    await devisRepo.envoyerDevis(bascule, d.id);
    await entreprisesRepo.mettreAJourEntreprise(bascule, { regimeTva: "franchise" });
    const f = await terminerChantier(bascule, chantierId, MAINTENANT);
    const lue = await laFacture(bascule, chantierId);
    sansAucuneTva(lue.facture, lue.lignes);
    assert.equal(f.totalTva, "0.00");
    assert.equal(f.totalTtc, "580.00", "le client paie le prix hors taxe qu'il a accepté");
    await entreprisesRepo.mettreAJourEntreprise(bascule, { regimeTva: "assujettie" });
  });

  console.log("\n=== Le régime change : les brouillons suivent ===\n");

  const change = await uneEntreprise("Jardins qui changent", "assujettie");

  await essai("passer en franchise met sans TVA la facture en préparation, et en sortir rend ses taux", async () => {
    const { chantierId } = await uneFactureSansDevis(change);
    const avant = await laFacture(change, chantierId);
    assert.equal(avant.lignes[0].tauxTva, "10.00", "la ligne d'essai est bien à 10 %");

    await entreprisesRepo.mettreAJourEntreprise(change, { regimeTva: "franchise" });
    const sous = await laFacture(change, chantierId);
    sansAucuneTva(sous.facture, sous.lignes);

    await entreprisesRepo.mettreAJourEntreprise(change, { regimeTva: "assujettie" });
    const rendue = await laFacture(change, chantierId);
    assert.equal(Number(rendue.facture.tauxTva), Number(avant.facture.tauxTva));
    assert.equal(rendue.lignes[0].tauxTva, "10.00", "la ligne à 10 % n'est pas revenue à 10 %");
  });

  await essai("réenregistrer la franchise ne touche pas une facture déjà sans TVA", async () => {
    const { chantierId } = await uneFactureSansDevis(change);
    await entreprisesRepo.mettreAJourEntreprise(change, { regimeTva: "franchise" });
    await entreprisesRepo.mettreAJourEntreprise(change, { regimeTva: "franchise" });
    await entreprisesRepo.mettreAJourEntreprise(change, { regimeTva: "assujettie" });
    const rendue = await laFacture(change, chantierId);
    assert.equal(rendue.lignes[0].tauxTva, "10.00", "le second enregistrement a perdu les taux d'avant");
  });

  await essai("le devis en préparation suit aussi, et sa catégorie à 10 % revient", async () => {
    const { chantierId } = await unChantier(change);
    await deuxLignes(change, chantierId);
    const avant = await devisRepo.getOuCreerDevisBrouillon(change, chantierId);
    assert.equal(Number(avant.tauxTva), 20);

    await entreprisesRepo.mettreAJourEntreprise(change, { regimeTva: "franchise" });
    const sous = await devisRepo.getOuCreerDevisBrouillon(change, chantierId);
    sansAucuneTva(sous, await devisRepo.getLignesDevis(change, sous.id));

    await entreprisesRepo.mettreAJourEntreprise(change, { regimeTva: "assujettie" });
    const rendu = await devisRepo.getOuCreerDevisBrouillon(change, chantierId);
    assert.equal(Number(rendu.tauxTva), 20);
    const lignes = await devisRepo.getLignesDevis(change, rendu.id);
    assert.ok(lignes.some((l) => l.tauxTva === "10.00"), "la catégorie à 10 % s'est perdue");
    assert.equal(rendu.totalTva, avant.totalTva);
  });

  await essai("le contrat en préparation suit aussi, dans les deux sens", async () => {
    const { clientId } = await unChantier(change);
    const r = await enregistrerContrat(change, { id: null, clientId, saisi: SAISI });
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(Number(r.contrat.tauxTva), 20);
    await entreprisesRepo.mettreAJourEntreprise(change, { regimeTva: "franchise" });
    const sous = await enregistrerContrat(change, { id: r.contrat.id, clientId, saisi: SAISI });
    assert.ok(sous.ok);
    if (sous.ok) assert.equal(Number(sous.contrat.tauxTva), 0);
    await entreprisesRepo.mettreAJourEntreprise(change, { regimeTva: "assujettie" });
    const rendu = await enregistrerContrat(change, { id: r.contrat.id, clientId, saisi: SAISI });
    assert.ok(rendu.ok);
    if (rendu.ok) assert.equal(Number(rendu.contrat.tauxTva), 20);
  });

  console.log("\n=== L'émission, dernière porte ===\n");

  await essai("une facture en franchise qui porte encore de la TVA ne part pas, et se remet sans TVA", async () => {
    const { factureId, chantierId, ligneId } = await uneFactureSansDevis(franchise);
    await ecrireEnBase(franchise, "update lignes_facture set taux_tva = '20.00' where id = $1", [ligneId]);
    await assert.rejects(
      () => emettreFacture(franchise, factureId, MAINTENANT),
      (e: unknown) => e instanceof FactureAvecTvaEnFranchiseError
    );
    const lue = await laFacture(franchise, chantierId);
    assert.equal(lue.facture.statut, "brouillon", "elle est partie");
    sansAucuneTva(lue.facture, lue.lignes);
    const partie = await emettreFacture(franchise, factureId, MAINTENANT);
    assert.equal(partie.totalTva, "0.00");
    assert.equal(partie.totalTtc, "100.00");
  });

  console.log("\n=== Une entreprise assujettie : rien ne change ===\n");

  await essai("devis à 20 %, ligne à 10 % gardée, facture et contrat au taux réglé", async () => {
    const { chantierId, clientId } = await unChantier(assujettie);
    await deuxLignes(assujettie, chantierId);
    const d = await devisRepo.getOuCreerDevisBrouillon(assujettie, chantierId);
    assert.equal(Number(d.tauxTva), 20);
    assert.ok((await devisRepo.getLignesDevis(assujettie, d.id)).some((l) => l.tauxTva === "10.00"));
    assert.equal(d.totalTva, "96.00", "380 à 20 % et 200 à 10 %");
    const f = await uneFactureSansDevis(assujettie);
    const lue = await laFacture(assujettie, f.chantierId);
    assert.equal(Number(lue.facture.tauxTva), 20);
    assert.equal(lue.lignes[0].tauxTva, "10.00");
    const c = await enregistrerContrat(assujettie, { id: null, clientId, saisi: SAISI });
    assert.ok(c.ok);
    if (c.ok) assert.equal(Number(c.contrat.tauxTva), 20);
  });

  console.log(echecs === 0 ? "\nTout est vert.\n" : `\n${echecs} échec(s).\n`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
