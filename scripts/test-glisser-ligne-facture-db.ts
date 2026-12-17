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
  getFacturePourChantier,
  glisserLigneSurLaFacture,
  majLigneDeFacture,
  terminerChantier,
} from "../src/server/repositories/factures";
import { lignesParBloc } from "../src/lib/reduction-devis";
import type { Ctx } from "../src/server/repositories/context";

/**
 * GLISSER UNE LIGNE DE LA FACTURE : en base, sous `atlas_app`, donc sous la RLS
 * (`CLAUDE.md` §5).
 *
 * Sa demande du 17 décembre 2026 : *« pouvoir déplacer les cases en restant
 * appuyé dessus, il faut faire exactement la même chose que pour les devis »*.
 * La règle se joue sans base (`test-glisser-une-ligne.ts`) ; ce contrôle tient
 * ce qu'elle ne voit pas : l'ordre RELU tel que l'écran et le papier le rangent
 * (`lignesParBloc`), la TVA écrite, l'autre entreprise qui ne touche à rien, et
 * la facture partie qui refuse.
 */

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const MAINTENANT = new Date("2026-12-17T10:00:00Z");

async function main() {
  await nettoyerBase();
  const A = await entreprisesRepo.creerEntreprise(
    { nom: "Eden Nature" },
    { email: `glisser-facture-a-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  const B = await entreprisesRepo.creerEntreprise(
    { nom: "Voisin" },
    { email: `glisser-facture-b-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Voisin" }
  );
  const ctx: Ctx = { utilisateurId: A.utilisateurId, entrepriseId: A.entreprise.id };
  const ctxB: Ctx = { utilisateurId: B.utilisateurId, entrepriseId: B.entreprise.id };
  const client = await clientsRepo.creerClient(ctx, { nom: "Vasseur", civilite: "mme", telephone: "0698765432" });

  async function poser(factureId: string, libelle: string, prix: string, taux: string | null = null) {
    const l = await ajouterLigneDeFacture(ctx, factureId, taux);
    assert.ok(l.ok, l.ok ? "" : l.raison);
    const m = await majLigneDeFacture(ctx, factureId, l.ligne.id, { libelle, quantite: "1", prixUnitaire: prix });
    assert.ok(m.ok, m.ok ? "" : m.raison);
    return l.ligne.id;
  }

  /** L'ordre de l'écran et du papier : bloc par bloc, TVA par TVA (`lignesParBloc`). */
  async function lu(chantierId: string) {
    const f = await getFacturePourChantier(ctx, chantierId);
    assert.ok(f);
    return lignesParBloc(f.lignes, f.facture.tauxTva).map((g) => ({
      supplement: g.supplement,
      taux: g.taux,
      lignes: g.lignes.map((l) => l.libelle),
    }));
  }
  const id = async (chantierId: string, libelle: string) =>
    (await getFacturePourChantier(ctx, chantierId))!.lignes.find((l) => l.libelle === libelle)!.id;

  console.log("\n=== Une facture née d'un devis ===\n");

  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Jardin Vasseur", clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Tonte", "100.00");
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "300.00");
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Évacuation", "80.00");
  await devisRepo.envoyerDevis(ctx, (await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id)).id);
  await terminerChantier(ctx, chantier.id, MAINTENANT);
  const nee = await getFacturePourChantier(ctx, chantier.id);
  assert.ok(nee);
  const factureId = nee.facture.id;
  const taux = nee.facture.tauxTva;
  await poser(factureId, "Souche", "60");
  await poser(factureId, "Massif", "120");
  await poser(factureId, "Terre", "45", "10.00");

  await essai("la ligne du devis monte en tête du devis, les travaux en plus ne bougent pas", async () => {
    const r = await glisserLigneSurLaFacture(ctx, factureId, await id(chantier.id, "Évacuation"), {
      taux,
      avant: await id(chantier.id, "Tonte"),
    });
    assert.deepEqual(r, { ok: true, change: true });
    assert.deepEqual(await lu(chantier.id), [
      { supplement: false, taux, lignes: ["Évacuation", "Tonte", "Taille de la haie"] },
      { supplement: true, taux, lignes: ["Souche", "Massif"] },
      { supplement: true, taux: "10.00", lignes: ["Terre"] },
    ]);
  });

  await essai("un travail en plus change de place entre les travaux en plus", async () => {
    const r = await glisserLigneSurLaFacture(ctx, factureId, await id(chantier.id, "Massif"), {
      taux,
      avant: await id(chantier.id, "Souche"),
    });
    assert.deepEqual(r, { ok: true, change: true });
    assert.deepEqual((await lu(chantier.id))[1], { supplement: true, taux, lignes: ["Massif", "Souche"] });
  });

  await essai("un travail en plus posé dans l'autre TVA en prend le taux, le total suit", async () => {
    const avant = await getFacturePourChantier(ctx, chantier.id);
    const souche = avant!.lignes.find((l) => l.libelle === "Souche")!;
    assert.equal(souche.tauxTva, null);
    const r = await glisserLigneSurLaFacture(ctx, factureId, souche.id, { taux: "10.00", avant: null });
    assert.deepEqual(r, { ok: true, change: true });
    assert.deepEqual(await lu(chantier.id), [
      { supplement: false, taux, lignes: ["Évacuation", "Tonte", "Taille de la haie"] },
      { supplement: true, taux, lignes: ["Massif"] },
      { supplement: true, taux: "10.00", lignes: ["Terre", "Souche"] },
    ]);
    const apres = await getFacturePourChantier(ctx, chantier.id);
    const relue = apres!.lignes.find((l) => l.id === souche.id)!;
    assert.equal(relue.tauxTva, "10.00");
    assert.equal(relue.supplement, true);
    assert.equal(relue.montant, souche.montant);
  });

  await essai("une ligne du devis ne quitte ni le devis ni sa TVA, même lâchée chez les travaux en plus", async () => {
    const tonte = await id(chantier.id, "Tonte");
    const r = await glisserLigneSurLaFacture(ctx, factureId, tonte, { taux: "10.00", avant: await id(chantier.id, "Terre") });
    assert.deepEqual(r, { ok: true, change: true });
    const f = await getFacturePourChantier(ctx, chantier.id);
    const relue = f!.lignes.find((l) => l.id === tonte)!;
    assert.equal(relue.supplement, false);
    assert.equal(relue.tauxTva, null);
    assert.deepEqual((await lu(chantier.id))[0], {
      supplement: false,
      taux,
      lignes: ["Évacuation", "Taille de la haie", "Tonte"],
    });
  });

  await essai("les rangs relus sont tous différents : l'ordre ne tient plus au hasard de la base", async () => {
    const f = await getFacturePourChantier(ctx, chantier.id);
    const rangs = f!.lignes.map((l) => l.ordre);
    assert.equal(new Set(rangs).size, rangs.length);
  });

  await essai("la ligne déjà à sa place ne réécrit rien", async () => {
    const r = await glisserLigneSurLaFacture(ctx, factureId, await id(chantier.id, "Massif"), { taux, avant: null });
    assert.deepEqual(r, { ok: true, change: false });
  });

  await essai("l'autre entreprise ne déplace rien, et ne voit pas la facture", async () => {
    const avant = await lu(chantier.id);
    const r = await glisserLigneSurLaFacture(ctxB, factureId, await id(chantier.id, "Taille de la haie"), {
      taux,
      avant: await id(chantier.id, "Évacuation"),
    });
    assert.equal(r.ok, false);
    assert.match(r.ok ? "" : r.raison, /introuvable/);
    assert.deepEqual(await lu(chantier.id), avant);
  });

  await essai("une ligne qui n'est plus sur la facture se refuse en mots", async () => {
    const r = await glisserLigneSurLaFacture(ctx, factureId, "00000000-0000-4000-8000-000000000000", { taux, avant: null });
    assert.equal(r.ok, false);
    assert.match(r.ok ? "" : r.raison, /plus sur la facture/);
  });

  console.log("\n=== Une facture sans devis ===\n");

  const direct = await chantiersRepo.creerChantier(ctx, { nom: "Haie du fond", clientId: client.id });
  const directe = await creerFactureSansDevis(ctx, direct.id, MAINTENANT);
  await poser(directe.id, "Taille", "500");
  await poser(directe.id, "Broyage", "180");
  await poser(directe.id, "Plantation", "90", "10.00");

  await essai("toutes ses lignes glissent comme sur un devis, TVA comprise", async () => {
    const r = await glisserLigneSurLaFacture(ctx, directe.id, await id(direct.id, "Broyage"), {
      taux: "10.00",
      avant: await id(direct.id, "Plantation"),
    });
    assert.deepEqual(r, { ok: true, change: true });
    assert.deepEqual(await lu(direct.id), [
      { supplement: false, taux: directe.tauxTva, lignes: ["Taille"] },
      { supplement: false, taux: "10.00", lignes: ["Broyage", "Plantation"] },
    ]);
  });

  console.log("\n=== Une facture partie ===\n");

  await essai("une facture arrêtée ne se réordonne plus", async () => {
    await emettreFacture(ctx, directe.id, MAINTENANT);
    const avant = await lu(direct.id);
    const r = await glisserLigneSurLaFacture(ctx, directe.id, await id(direct.id, "Taille"), { taux: "10.00", avant: null });
    assert.equal(r.ok, false);
    assert.match(r.ok ? "" : r.raison, /arrêtée/);
    assert.deepEqual(await lu(direct.id), avant);
  });

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Glisser une ligne de la facture, en base : ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
