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
  delierLeForfaitDeLaFacture,
  emettreFacture,
  getFacturePourChantier,
  lierEnForfaitSurLaFacture,
  majLigneDeFacture,
  terminerChantier,
} from "../src/server/repositories/factures";
import type { Ctx } from "../src/server/repositories/context";

/**
 * LIER DES TRAVAUX EN PLUS EN UN FORFAIT, SUR LA FACTURE : en base, sous
 * `atlas_app`, donc sous la RLS (`CLAUDE.md` §5).
 *
 * Sa planche du 11 décembre 2026 (`appli/soignee/facture-lier-en-forfait.html`).
 * La règle est éprouvée sans base (`test-lier-en-forfait.ts`) ; ce contrôle
 * tient ce qu'elle ne voit pas : le total de la facture au centime, une ligne
 * du devis qui ne se lie pas à un travail en plus, « Délier » qui rend les
 * lignes à leur place,
 * l'autre entreprise qui ne voit rien, et la facture partie qui refuse.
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

const MAINTENANT = new Date("2026-12-11T10:00:00Z");

async function main() {
  await nettoyerBase();
  const A = await entreprisesRepo.creerEntreprise(
    { nom: "Eden Nature" },
    { email: `forfait-facture-a-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  const B = await entreprisesRepo.creerEntreprise(
    { nom: "Voisin" },
    { email: `forfait-facture-b-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Voisin" }
  );
  const ctx: Ctx = { utilisateurId: A.utilisateurId, entrepriseId: A.entreprise.id };
  const ctxB: Ctx = { utilisateurId: B.utilisateurId, entrepriseId: B.entreprise.id };
  const client = await clientsRepo.creerClient(ctx, { nom: "Vasseur", civilite: "mme", telephone: "0698765432" });

  /** Trois travaux en plus sur une facture : tuiles, gouttière, gravats. */
  async function poser(factureId: string, libelle: string, quantite: string, prix: string, taux: string | null = null) {
    const l = await ajouterLigneDeFacture(ctx, factureId, taux);
    assert.ok(l.ok, l.ok ? "" : l.raison);
    const m = await majLigneDeFacture(ctx, factureId, l.ligne.id, { libelle, quantite, prixUnitaire: prix });
    assert.ok(m.ok, m.ok ? "" : m.raison);
    return l.ligne.id;
  }

  console.log("\n=== Une facture née d'un devis ===\n");

  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Reprise de toiture", clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Dépose de la couverture", "900.00");
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Pose de la couverture neuve", "2400.00");
  await devisRepo.envoyerDevis(ctx, (await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id)).id);
  await terminerChantier(ctx, chantier.id, MAINTENANT);
  const nee = await getFacturePourChantier(ctx, chantier.id);
  assert.ok(nee);
  const factureId = nee.facture.id;
  const duDevis = nee.lignes.map((l) => ({ id: l.id, libelle: l.libelle, montant: l.montant, ordre: l.ordre }));
  const tuiles = await poser(factureId, "Remplacement de tuiles", "12", "15");
  const gouttiere = await poser(factureId, "Gouttière", "1", "120");
  const gravats = await poser(factureId, "Évacuation des gravats", "1", "90");
  const somme = async () => {
    const f = await getFacturePourChantier(ctx, chantier.id);
    return f!.lignes.reduce((s, l) => s + Number(l.montant), 0).toFixed(2);
  };
  const totalAvant = await somme();
  let forfaitId = "";

  await essai("lier : une ligne, 1 forfait, à la place de la première, au même total", async () => {
    // L'ordre donné par l'écran n'est pas celui de la facture : c'est la facture qui décide.
    const fait = await lierEnForfaitSurLaFacture(ctx, factureId, [gravats, tuiles, gouttiere]);
    assert.ok(fait.ok, fait.ok ? "" : fait.raison);
    const f = await getFacturePourChantier(ctx, chantier.id);
    const enPlus = f!.lignes.filter((l) => l.supplement);
    assert.equal(enPlus.length, 1);
    const forfait = enPlus[0];
    forfaitId = forfait.id;
    assert.equal(forfait.libelle, "Remplacement de tuiles\nGouttière\nÉvacuation des gravats");
    assert.equal(forfait.quantite, "1.00");
    assert.equal(forfait.unite, "forfait");
    assert.equal(forfait.prixUnitaire, "390.00");
    assert.equal(forfait.montant, "390.00");
    assert.deepEqual(fait.ok && fait.ecrites, [forfait.id]);
    assert.equal(await somme(), totalAvant);
  });

  await essai("les lignes du devis n'ont pas bougé, ni d'ordre ni de prix", async () => {
    const f = await getFacturePourChantier(ctx, chantier.id);
    for (const l of duDevis) {
      const x = f!.lignes.find((y) => y.id === l.id);
      assert.ok(x, `« ${l.libelle} » a disparu`);
      assert.equal(x.montant, l.montant);
      assert.equal(x.ordre, l.ordre);
    }
  });

  await essai("une ligne du devis et un travail en plus ne se lient pas ensemble", async () => {
    // Depuis sa demande du 17 décembre 2026, une ligne du devis se corrige
    // sur la facture en brouillon. Ce qui reste refusé, c'est le MÉLANGE : le
    // papier range le devis et les travaux en plus en deux blocs, et un forfait
    // fait des deux n'aurait pas de bloc où s'imprimer.
    const fait = await lierEnForfaitSurLaFacture(ctx, factureId, [duDevis[0].id, forfaitId]);
    assert.equal(fait.ok, false);
    assert.match(fait.ok ? "" : fait.raison, /devis/);
    const f = await getFacturePourChantier(ctx, chantier.id);
    assert.ok(f!.lignes.some((l) => l.id === duDevis[0].id));
    assert.ok(f!.lignes.some((l) => l.id === forfaitId));
  });

  await essai("une ligne seule ne fait pas un forfait", async () => {
    const fait = await lierEnForfaitSurLaFacture(ctx, factureId, [forfaitId]);
    assert.equal(fait.ok, false);
  });

  await essai("l'autre entreprise ne lie ni ne délie rien", async () => {
    const lier = await lierEnForfaitSurLaFacture(ctxB, factureId, [forfaitId, duDevis[0].id]);
    assert.equal(lier.ok, false);
    const delier = await delierLeForfaitDeLaFacture(ctxB, factureId, forfaitId);
    assert.equal(delier.ok, false);
    const f = await getFacturePourChantier(ctx, chantier.id);
    assert.ok(f!.lignes.some((l) => l.id === forfaitId), "le forfait a bougé depuis l'autre entreprise");
  });

  await essai("délier rend les trois lignes, à la place du forfait, telles qu'elles étaient", async () => {
    const autre = await poser(factureId, "Nettoyage du chantier", "1", "60");
    const fait = await delierLeForfaitDeLaFacture(ctx, factureId, forfaitId);
    assert.ok(fait.ok, fait.ok ? "" : fait.raison);
    const f = await getFacturePourChantier(ctx, chantier.id);
    const enPlus = f!.lignes.filter((l) => l.supplement);
    assert.deepEqual(
      enPlus.map((l) => [l.libelle, l.quantite, l.prixUnitaire, l.montant]),
      [
        ["Remplacement de tuiles", "12.00", "15.00", "180.00"],
        ["Gouttière", "1.00", "120.00", "120.00"],
        ["Évacuation des gravats", "1.00", "90.00", "90.00"],
        ["Nettoyage du chantier", "1.00", "60.00", "60.00"],
      ]
    );
    assert.equal(enPlus[3].id, autre);
    assert.ok(enPlus.every((l) => l.lignesDuForfait === null));
    assert.equal(fait.ok && fait.ecrites.length, 3);
  });

  await essai("deux lignes du devis se lient, et leur forfait reste dans le devis", async () => {
    // Sa demande du 17 décembre 2026 rend les lignes du devis corrigeables
    // avant l'envoi. Le forfait prend la provenance de ses lignes : né de deux
    // lignes du devis, il s'imprime dans le devis, pas sous « Travaux
    // supplémentaires ».
    const ch = await chantiersRepo.creerChantier(ctx, { nom: "Deux lignes du devis", clientId: client.id });
    await prixRepo.ajouterLignePrix(ctx, ch.id, "Tonte", "200.00");
    await prixRepo.ajouterLignePrix(ctx, ch.id, "Ramassage", "100.00");
    await devisRepo.envoyerDevis(ctx, (await devisRepo.getOuCreerDevisBrouillon(ctx, ch.id)).id);
    await terminerChantier(ctx, ch.id, MAINTENANT);
    const fac = await getFacturePourChantier(ctx, ch.id);
    assert.ok(fac);
    const fait = await lierEnForfaitSurLaFacture(ctx, fac.facture.id, fac.lignes.map((l) => l.id));
    assert.ok(fait.ok, fait.ok ? "" : fait.raison);
    const apres = await getFacturePourChantier(ctx, ch.id);
    assert.deepEqual(
      apres!.lignes.map((l) => [l.libelle, l.montant, l.supplement]),
      [["Tonte\nRamassage", "300.00", false]]
    );
    const rendu = await delierLeForfaitDeLaFacture(ctx, fac.facture.id, apres!.lignes[0].id);
    assert.ok(rendu.ok, rendu.ok ? "" : rendu.raison);
    const relu = await getFacturePourChantier(ctx, ch.id);
    assert.deepEqual(
      relu!.lignes.map((l) => [l.libelle, l.montant, l.supplement]),
      [
        ["Tonte", "200.00", false],
        ["Ramassage", "100.00", false],
      ]
    );
  });

  console.log("\n=== Deux TVA, et la facture sans devis ===\n");

  const direct = await chantiersRepo.creerChantier(ctx, { nom: "Haie du fond", clientId: client.id });
  const directe = await creerFactureSansDevis(ctx, direct.id, MAINTENANT);
  const taille = await poser(directe.id, "Taille de la haie", "40", "12.50");
  const broyage = await poser(directe.id, "Broyage", "1", "180");
  const aDix = await poser(directe.id, "Plantation", "3", "30", "10.00");

  await essai("deux TVA se refusent, et rien n'est écrit", async () => {
    const fait = await lierEnForfaitSurLaFacture(ctx, directe.id, [taille, aDix]);
    assert.equal(fait.ok, false);
    assert.match(fait.ok ? "" : fait.raison, /TVA/);
    const f = await getFacturePourChantier(ctx, direct.id);
    assert.equal(f!.lignes.length, 3);
  });

  await essai("sans devis, toutes ses lignes se lient, en lignes ordinaires", async () => {
    const fait = await lierEnForfaitSurLaFacture(ctx, directe.id, [taille, broyage]);
    assert.ok(fait.ok, fait.ok ? "" : fait.raison);
    const f = await getFacturePourChantier(ctx, direct.id);
    assert.deepEqual(
      f!.lignes.map((l) => [l.libelle, l.montant, l.supplement]),
      [
        ["Taille de la haie\nBroyage", "680.00", false],
        ["Plantation", "90.00", false],
      ]
    );
  });

  await essai("le gras d'une ligne reste en gras sur le forfait, délier le rend à sa ligne", async () => {
    // Sa capture du 15 décembre 2026 : « Cyprès : » en gras, perdu au forfait.
    const ch = await chantiersRepo.creerChantier(ctx, { nom: "Mise en forme", clientId: client.id });
    const fac = await creerFactureSansDevis(ctx, ch.id, MAINTENANT);
    const cypres = await poser(fac.id, "Cyprès :\nAbattage des trois cyprès", "1", "800");
    const chene = await poser(fac.id, "Abattage d'un chêne mort", "1", "200");
    const forme = { blocs: [{ bouts: [{ texte: "Cyprès :", gras: true }] }, { bouts: [{ texte: "Abattage des trois cyprès" }] }] };
    const m = await majLigneDeFacture(ctx, fac.id, cypres, { libelle: "Cyprès :\nAbattage des trois cyprès", miseEnForme: forme });
    assert.ok(m.ok, m.ok ? "" : m.raison);
    const fait = await lierEnForfaitSurLaFacture(ctx, fac.id, [cypres, chene]);
    assert.ok(fait.ok, fait.ok ? "" : fait.raison);
    const [f] = (await getFacturePourChantier(ctx, ch.id))!.lignes;
    assert.deepEqual(f.miseEnForme, { blocs: [...forme.blocs, { bouts: [{ texte: "Abattage d'un chêne mort" }] }] });
    const rendu = await delierLeForfaitDeLaFacture(ctx, fac.id, f.id);
    assert.ok(rendu.ok, rendu.ok ? "" : rendu.raison);
    const [revenue, simple] = (await getFacturePourChantier(ctx, ch.id))!.lignes;
    assert.deepEqual(revenue.miseEnForme, forme);
    assert.equal(simple.miseEnForme, null);
  });

  console.log("\n=== Une facture partie ===\n");

  await essai("une facture arrêtée ne se lie ni ne se délie plus", async () => {
    const f = await getFacturePourChantier(ctx, direct.id);
    const forfait = f!.lignes[0];
    await emettreFacture(ctx, directe.id, MAINTENANT);
    const delier = await delierLeForfaitDeLaFacture(ctx, directe.id, forfait.id);
    assert.equal(delier.ok, false);
    const apres = await getFacturePourChantier(ctx, direct.id);
    assert.equal(apres!.lignes.length, 2);
  });

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Lier en forfait sur la facture, en base — ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
