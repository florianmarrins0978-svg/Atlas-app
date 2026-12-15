// LIER DES LIGNES EN UN FORFAIT, ET LES DÉLIER : en base, sous `atlas_app`.
//
// Sa planche du 9 décembre 2026 (`appli/soignee/devis-lier-en-forfait.html`),
// et son « ne me fais pas d'erreur en la codant ». La règle est éprouvée sans
// base (`test-lier-en-forfait.ts`) ; ce contrôle tient ce qu'elle ne voit pas :
// un seul geste ou rien, le devis du client au même total, les prestations
// dictées qui suivent, la RLS, et le devis parti qui ne se retouche plus.

import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { devis, lignesPrix, lignesPrixPrestations } from "../src/server/db/schema";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as devisRepo from "../src/server/repositories/devis";
import * as prestationsRepo from "../src/server/repositories/prestations";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { mainDoeuvreDesLignes } from "../src/lib/main-doeuvre-devis";
import { nettoyerBase } from "./_test-db";

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

type Ctx = { utilisateurId: string; entrepriseId: string };

async function main() {
  console.log("Lier des lignes en un forfait, en base\n");
  await nettoyerBase();
  const A = await entreprisesRepo.creerEntreprise({ nom: "Paysages A" }, { email: `forfait-a-${Date.now()}@test.local`, nom: "Anne" });
  const B = await entreprisesRepo.creerEntreprise({ nom: "Paysages B" }, { email: `forfait-b-${Date.now()}@test.local`, nom: "Bruno" });
  const ctx: Ctx = { utilisateurId: A.utilisateurId, entrepriseId: A.entreprise.id };
  const ctxB: Ctx = { utilisateurId: B.utilisateurId, entrepriseId: B.entreprise.id };

  /** Un chantier et ses quatre lignes : taille, évacuation (avec sa part), main d'œuvre, tonte. */
  async function unDevis(nom: string) {
    const c = await chantiersRepo.creerChantier(ctx, { nom });
    const taille = await prixRepo.ajouterLignePrix(ctx, c.id, "Taille de la haie", "500.00", { quantite: "40", prixUnitaire: "12.50", unite: "ml" });
    const evacuation = await prixRepo.ajouterLignePrix(ctx, c.id, "Évacuation des déchets", "180.00", { partMainDoeuvre: "80.00", joursMainDoeuvre: "0.25" });
    const mo = await prixRepo.ajouterLignePrix(ctx, c.id, "", "560.00", { mainDoeuvre: true, unite: "forfait", hommesMainDoeuvre: 2 });
    const tonte = await prixRepo.ajouterLignePrix(ctx, c.id, "Tonte de la pelouse", "90.00");
    return { c, taille, evacuation, mo, tonte };
  }

  const lignesDe = (chantierId: string) => prixRepo.listerLignesPrix(ctx, chantierId);
  const total = async (chantierId: string) => prixRepo.totalLignesPrix(ctx, chantierId);
  const dont = async (chantierId: string) =>
    mainDoeuvreDesLignes((await lignesDe(chantierId)).map((l) => ({ mainDoeuvre: l.mainDoeuvre, montant: l.montant, partMainDoeuvre: l.partMainDoeuvre })));

  await essai("lier : une ligne, 1 forfait, à la place de la première, au même total et à la même main d'œuvre", async () => {
    const { c, taille, evacuation, mo, tonte } = await unDevis("Lier");
    const [totalAvant, dontAvant] = [await total(c.id), await dont(c.id)];
    // L'ordre donné par l'écran n'est pas celui du devis : c'est le devis qui décide.
    const fait = await prixRepo.lierEnForfait(ctx, c.id, [mo.id, taille.id, evacuation.id], "20.00");
    assert.ok(fait.ok, !fait.ok ? fait.raison : "");
    const apres = await lignesDe(c.id);
    assert.deepEqual(apres.map((l) => l.libelle), ["Taille de la haie\nÉvacuation des déchets\nMain d’œuvre", "Tonte de la pelouse"]);
    const f = apres[0];
    assert.equal(f.quantite, "1.00");
    assert.equal(f.unite, "forfait");
    assert.equal(f.prixUnitaire, "1240.00");
    assert.equal(f.montant, "1240.00");
    assert.equal(f.partMainDoeuvre, "640.00");
    assert.equal(f.mainDoeuvre, false);
    assert.deepEqual(apres.map((l) => l.ordre), [0, 1]);
    assert.equal(await total(c.id), totalAvant);
    assert.equal(await dont(c.id), dontAvant);
    assert.equal(apres[1].id, tonte.id);
    assert.deepEqual(fait.ok && fait.ecrites, [f.id]);
  });

  await essai("lier : le gras d'une ligne reste en gras sur le forfait, délier le rend à sa ligne", async () => {
    // Sa capture du 15 décembre 2026 : « Cyprès : » en gras, perdu au forfait.
    const c = await chantiersRepo.creerChantier(ctx, { nom: "Mise en forme" });
    const forme = { blocs: [{ bouts: [{ texte: "Cyprès :", gras: true }] }, { bouts: [{ texte: "Abattage des trois cyprès" }] }] };
    const cypres = await prixRepo.ajouterLignePrix(ctx, c.id, "Cyprès :\nAbattage des trois cyprès", "800.00", { miseEnForme: forme });
    const chene = await prixRepo.ajouterLignePrix(ctx, c.id, "Abattage d'un chêne mort", "200.00");
    const fait = await prixRepo.lierEnForfait(ctx, c.id, [cypres.id, chene.id], "20.00");
    assert.ok(fait.ok, !fait.ok ? fait.raison : "");
    const [f] = await lignesDe(c.id);
    assert.equal(f.libelle, "Cyprès :\nAbattage des trois cyprès\nAbattage d'un chêne mort");
    assert.deepEqual(f.miseEnForme, { blocs: [...forme.blocs, { bouts: [{ texte: "Abattage d'un chêne mort" }] }] });
    const rendu = await prixRepo.delierLeForfait(ctx, c.id, f.id);
    assert.ok(rendu.ok, !rendu.ok ? rendu.raison : "");
    const [revenue, simple] = await lignesDe(c.id);
    assert.deepEqual(revenue.miseEnForme, forme);
    assert.equal(simple.miseEnForme, null);
  });

  await essai("le devis du client garde son total et sa main d'œuvre, au centime", async () => {
    const { c, taille, evacuation, mo } = await unDevis("Devis du client");
    const avant = await devisRepo.getOuCreerDevisBrouillon(ctx, c.id);
    const totaux = { ht: avant.totalHt, tva: avant.totalTva, ttc: avant.totalTtc, mo: avant.mainDoeuvreHt };
    const fait = await prixRepo.lierEnForfait(ctx, c.id, [taille.id, evacuation.id, mo.id], "20.00");
    assert.ok(fait.ok);
    const apres = await devisRepo.getOuCreerDevisBrouillon(ctx, c.id);
    assert.deepEqual({ ht: apres.totalHt, tva: apres.totalTva, ttc: apres.totalTtc, mo: apres.mainDoeuvreHt }, totaux);
  });

  await essai("délier : les lignes reviennent telles qu'elles étaient, à la place du forfait", async () => {
    const { c, taille, evacuation, mo, tonte } = await unDevis("Délier");
    const avant = await lignesDe(c.id);
    const totalAvant = await total(c.id);
    const fait = await prixRepo.lierEnForfait(ctx, c.id, [evacuation.id, mo.id], "20.00");
    assert.ok(fait.ok);
    const forfaitId = fait.ok ? fait.ecrites[0] : "";
    const rendu = await prixRepo.delierLeForfait(ctx, c.id, forfaitId);
    assert.ok(rendu.ok, !rendu.ok ? rendu.raison : "");
    const apres = await lignesDe(c.id);
    const decrire = (l: (typeof avant)[number]) => ({
      libelle: l.libelle, quantite: l.quantite, prixUnitaire: l.prixUnitaire, montant: l.montant, unite: l.unite,
      tauxTva: l.tauxTva, mainDoeuvre: l.mainDoeuvre, partMainDoeuvre: l.partMainDoeuvre, joursMainDoeuvre: l.joursMainDoeuvre,
      hommesMainDoeuvre: l.hommesMainDoeuvre, aChiffrer: l.aChiffrer, lignesDuForfait: l.lignesDuForfait,
    });
    assert.deepEqual(apres.map(decrire), avant.map(decrire));
    assert.deepEqual(apres.map((l) => l.ordre), [0, 1, 2, 3]);
    assert.equal(await total(c.id), totalAvant);
    assert.ok(!apres.some((l) => l.id === forfaitId), "le forfait est resté");
    assert.equal(apres[0].id, taille.id);
    assert.equal(apres[3].id, tonte.id);
  });

  await essai("les prestations dictées suivent le forfait, puis reviennent à leur ligne", async () => {
    const { c, taille, evacuation } = await unDevis("Prestations");
    const p1 = await prestationsRepo.ajouterPrestation(ctx, c.id, "Taille de la haie");
    const p2 = await prestationsRepo.ajouterPrestation(ctx, c.id, "Évacuation des déchets");
    await prixRepo.lierPrestationsALaLigne(ctx, taille.id, [p1.id]);
    await prixRepo.lierPrestationsALaLigne(ctx, evacuation.id, [p2.id]);
    const liens = () =>
      withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
        tx.select({ ligne: lignesPrixPrestations.lignePrixId, p: lignesPrixPrestations.prestationId, ordre: lignesPrixPrestations.ordre }).from(lignesPrixPrestations)
      );
    const fait = await prixRepo.lierEnForfait(ctx, c.id, [taille.id, evacuation.id], "20.00");
    assert.ok(fait.ok);
    const forfaitId = fait.ok ? fait.ecrites[0] : "";
    const surLeForfait = (await liens()).filter((l) => l.p === p1.id || l.p === p2.id);
    assert.deepEqual(surLeForfait.map((l) => [l.ligne, l.p, l.ordre]).sort(), [[forfaitId, p1.id, 0], [forfaitId, p2.id, 1]].sort());
    const rendu = await prixRepo.delierLeForfait(ctx, c.id, forfaitId);
    assert.ok(rendu.ok);
    const [ligneTaille, ligneEvac] = (await lignesDe(c.id)).slice(0, 2);
    const revenus = (await liens()).filter((l) => l.p === p1.id || l.p === p2.id);
    assert.deepEqual(revenus.map((l) => [l.p, l.ligne]).sort(), [[p1.id, ligneTaille.id], [p2.id, ligneEvac.id]].sort());
  });

  await essai("un forfait se lie dans un forfait, et chaque « Délier » défait un geste", async () => {
    const { c, taille, evacuation, mo, tonte } = await unDevis("Forfait dans un forfait");
    const totalAvant = await total(c.id);
    const premier = await prixRepo.lierEnForfait(ctx, c.id, [taille.id, evacuation.id], "20.00");
    assert.ok(premier.ok);
    const f1 = premier.ok ? premier.ecrites[0] : "";
    const second = await prixRepo.lierEnForfait(ctx, c.id, [f1, mo.id], "20.00");
    assert.ok(second.ok);
    const f2 = second.ok ? second.ecrites[0] : "";
    assert.equal(await total(c.id), totalAvant);
    const un = await prixRepo.delierLeForfait(ctx, c.id, f2);
    assert.ok(un.ok);
    const lignes = await lignesDe(c.id);
    assert.equal(lignes.length, 3);
    assert.equal(lignes[0].libelle, "Taille de la haie\nÉvacuation des déchets");
    const deux = await prixRepo.delierLeForfait(ctx, c.id, lignes[0].id);
    assert.ok(deux.ok);
    assert.deepEqual((await lignesDe(c.id)).map((l) => l.libelle), ["Taille de la haie", "Évacuation des déchets", "", "Tonte de la pelouse"]);
    assert.equal((await lignesDe(c.id))[3].id, tonte.id);
    assert.equal(await total(c.id), totalAvant);
  });

  await essai("une ligne à chiffrer est refusée, et rien ne s'écrit", async () => {
    const { c, taille } = await unDevis("À chiffrer");
    const vide = await prixRepo.ajouterLignePrix(ctx, c.id, "Plantation d'un érable", "0.00", { aChiffrer: true });
    const avant = await lignesDe(c.id);
    const fait = await prixRepo.lierEnForfait(ctx, c.id, [taille.id, vide.id], "20.00");
    assert.equal(fait.ok, false);
    assert.match(!fait.ok ? fait.raison : "", /Plantation d'un érable/);
    assert.deepEqual((await lignesDe(c.id)).map((l) => l.id), avant.map((l) => l.id));
  });

  await essai("deux TVA sont refusées, et rien ne s'écrit", async () => {
    const { c, taille } = await unDevis("Deux TVA");
    const dix = await prixRepo.ajouterLignePrix(ctx, c.id, "Fourniture de végétaux", "300.00", { tauxTva: "10.00" });
    const fait = await prixRepo.lierEnForfait(ctx, c.id, [taille.id, dix.id], "20.00");
    assert.equal(fait.ok, false);
    assert.equal((await lignesDe(c.id)).length, 5);
  });

  await essai("un devis parti ne se lie ni ne se délie", async () => {
    const { c, taille, evacuation, mo } = await unDevis("Parti");
    const fait = await prixRepo.lierEnForfait(ctx, c.id, [taille.id, evacuation.id], "20.00");
    assert.ok(fait.ok);
    const piece = await devisRepo.getOuCreerDevisBrouillon(ctx, c.id);
    await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => tx.update(devis).set({ statut: "envoye" }).where(eq(devis.id, piece.id)));
    const encore = await prixRepo.lierEnForfait(ctx, c.id, [mo.id, fait.ok ? fait.ecrites[0] : ""], "20.00");
    assert.equal(encore.ok, false);
    const delie = await prixRepo.delierLeForfait(ctx, c.id, fait.ok ? fait.ecrites[0] : "");
    assert.equal(delie.ok, false);
    assert.equal((await lignesDe(c.id)).length, 3);
  });

  await essai("une autre entreprise ne lie ni ne délie les lignes d'Anne (RLS)", async () => {
    const { c, taille, evacuation } = await unDevis("Isolation");
    const fait = await prixRepo.lierEnForfait(ctxB, c.id, [taille.id, evacuation.id], "20.00");
    assert.equal(fait.ok, false);
    assert.equal((await lignesDe(c.id)).length, 4);
    const lie = await prixRepo.lierEnForfait(ctx, c.id, [taille.id, evacuation.id], "20.00");
    assert.ok(lie.ok);
    const delie = await prixRepo.delierLeForfait(ctxB, c.id, lie.ok ? lie.ecrites[0] : "");
    assert.equal(delie.ok, false);
    assert.equal((await lignesDe(c.id)).length, 3);
  });

  await essai("une ligne d'un autre chantier ne se lie pas", async () => {
    const un = await unDevis("Chantier un");
    const deux = await unDevis("Chantier deux");
    const fait = await prixRepo.lierEnForfait(ctx, un.c.id, [un.taille.id, deux.taille.id], "20.00");
    assert.equal(fait.ok, false);
    assert.equal((await lignesDe(un.c.id)).length, 4);
    assert.equal((await lignesDe(deux.c.id)).length, 4);
  });

  await essai("le forfait se retrouve après rechargement, et une ligne ordinaire ne se délie pas", async () => {
    const { c, taille, tonte } = await unDevis("Ordinaire");
    const fait = await prixRepo.delierLeForfait(ctx, c.id, tonte.id);
    assert.equal(fait.ok, false);
    const lie = await prixRepo.lierEnForfait(ctx, c.id, [taille.id, tonte.id], "20.00");
    assert.ok(lie.ok);
    const relu = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.select().from(lignesPrix).where(eq(lignesPrix.id, lie.ok ? lie.ecrites[0] : ""))
    );
    assert.equal(relu.length, 1);
    assert.ok(Array.isArray(relu[0].lignesDuForfait));
  });

  await pool.end();
  if (echecs > 0) {
    console.log(`\n${echecs} cas en échec`);
    process.exit(1);
  }
  console.log("\nLier en forfait, en base : tout est vert.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
