import assert from "node:assert/strict";
import { Pool } from "pg";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import {
  ajouterDevisRecu,
  ajouterPrixAchat,
  creerSociete,
  prixAchatCandidats,
  retirerPrixAchat,
} from "../src/server/repositories/fournisseurs-partenaires";
import { exporterEntreprise } from "../src/server/repositories/export-entreprise";
import { accepterLignesDuDevisAction, retirerDevisRecuAction } from "../src/app/reglages/fournisseurs/actions";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

// **Un devis reçu retiré emporte ses prix, et rend ceux qu'il avait
// remplacés** : sa remarque du 27 décembre 2026, *« les devis supprimés
// n'enlèvent pas les lignes de prix ajoutées »*, puis sa demande du même jour,
// *« des tests en base réelle pour vérifier avec plusieurs situations que tout
// fonctionne et que rien n'est passé ailleurs »*.
//
// Par la porte d'entrée (CLAUDE.md §5 quater) : les prix entrent par
// `accepterLignesDuDevisAction`, le geste « Prendre ces prix », et partent par
// `retirerDevisRecuAction`, celui que le tiroir écrit en se fermant ; sous
// `atlas_app`, au travers de la RLS. Ce qui se lit en base se lit sous le
// rôle propriétaire, entreprise posée : retirés compris, ce que l'écran ne
// montre pas.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

type Ctx = { utilisateurId: string; entrepriseId: string };
type Ligne = { designation: string; unite: string; prixHt: string };
type PrixEnBase = { id: string; nom: string; prix: string; avant: string | null; remplace: string | null; devis: string | null; retire: boolean; devisRetire: boolean };

const proprietaire = new Pool({ connectionString: process.env.DATABASE_ADMIN_URL });

async function sousLEntreprise<T>(ctx: Ctx, requete: string, valeurs: unknown[] = []): Promise<T[]> {
  const c = await proprietaire.connect();
  try {
    await c.query("BEGIN");
    await c.query(`SELECT set_config('app.entreprise_id', $1, true)`, [ctx.entrepriseId]);
    const r = await c.query(requete, valeurs);
    await c.query("COMMIT");
    return r.rows as T[];
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

async function entreprise(n: string): Promise<Ctx> {
  const { entreprise: e, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Paysage ${n}` },
    { email: `devis-retire-${n}-${Date.now()}@t.test` }
  );
  return { entrepriseId: e.id, utilisateurId };
}

/** Les gestes qui suivent sont ceux de ce patron (`session-ctx.ts`). */
function jouerEn(ctx: Ctx) {
  process.env.AUTH_TEST_UTILISATEUR_ID = ctx.utilisateurId;
}

async function devisRecu(ctx: Ctx, societeId: string, nom: string, genre: "devis" | "facture" = "devis") {
  const d = await ajouterDevisRecu(ctx, societeId, {
    nom,
    fichierCle: `entreprises/${ctx.entrepriseId}/devis-recus/${nom}.pdf`,
    fichierNom: `${nom}.pdf`,
    nature: "pdf",
    genre,
  });
  return d.id;
}

async function prendre(devisId: string, lignes: Ligne[]) {
  const r = await accepterLignesDuDevisAction(devisId, lignes);
  assert.ok(r.ok, `« Prendre ces prix » refusé : ${!r.ok ? r.raison : ""}`);
  assert.equal(r.ajoutes, lignes.length, `${r.refuses} ligne(s) refusée(s) à la prise`);
}

async function retirer(devisId: string) {
  return retirerDevisRecuAction(devisId);
}

async function taper(ctx: Ctx, societeId: string, nom: string, unite: string, prixHt: string) {
  return (await ajouterPrixAchat(ctx, societeId, { nom, unite, prixHt, source: "Tapé le 27/12/2026" })).id;
}

async function prixEnBase(ctx: Ctx, societeId: string): Promise<PrixEnBase[]> {
  return sousLEntreprise<PrixEnBase>(
    ctx,
    `SELECT p.id, p.nom, p.prix_ht::text AS prix, p.prix_avant::text AS avant, p.remplace_id AS remplace,
            p.devis_recu_id AS devis, p.deleted_at IS NOT NULL AS retire, COALESCE(d.deleted_at IS NOT NULL, false) AS "devisRetire"
       FROM prix_achat p LEFT JOIN devis_recus d ON d.id = p.devis_recu_id
      WHERE p.societe_id = $1 ORDER BY p.created_at, p.nom`,
    [societeId]
  );
}

/** « nom|prix|prix barré » de chaque prix en vigueur, par ordre de nom. */
async function enVigueur(ctx: Ctx, societeId: string): Promise<string[]> {
  return (await prixEnBase(ctx, societeId))
    .filter((p) => !p.retire)
    .map((p) => `${p.nom}|${p.prix}|${p.avant ?? ""}`)
    .sort();
}

async function devisEstRetire(ctx: Ctx, id: string): Promise<boolean> {
  const [d] = await sousLEntreprise<{ r: boolean }>(ctx, `SELECT deleted_at IS NOT NULL AS r FROM devis_recus WHERE id = $1`, [id]);
  return d.r;
}

async function main() {
  await nettoyerBase();
  const A = await entreprise("A");
  const B = await entreprise("B");
  jouerEn(A);

  // Une société de A qu'aucun geste de cette suite ne vise, et une de B :
  // leurs prix se relisent à la fin, à l'identique.
  const temoin = await creerSociete(A, "fournisseur", "Pépinière témoin");
  await taper(A, temoin.id, "Photinia 60/80", "pièce", "19.00");
  const devisTemoin = await devisRecu(A, temoin.id, "Devis témoin");
  await prendre(devisTemoin, [{ designation: "Photinia 60/80", unite: "pièce", prixHt: "21.00" }]);
  const temoinAvant = await prixEnBase(A, temoin.id);
  jouerEn(B);
  const chezB = await creerSociete(B, "fournisseur", "Pépinière de B");
  await taper(B, chezB.id, "Photinia 60/80", "pièce", "18.00");
  const devisDeB = await devisRecu(B, chezB.id, "Devis de B");
  await prendre(devisDeB, [{ designation: "Photinia 60/80", unite: "pièce", prixHt: "22.00" }]);
  const chezBAvant = await prixEnBase(B, chezB.id);
  jouerEn(A);

  await test("une chaîne de trois prix : le devis du milieu retiré, puis le dernier, le prix tapé revient", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Moreau");
    const tape = await taper(A, s.id, "Photinia 60/80", "pièce", "20.00");
    const janvier = await devisRecu(A, s.id, "Devis janvier");
    await prendre(janvier, [{ designation: "Photinia 60/80", unite: "pièce", prixHt: "25.00" }]);
    const mars = await devisRecu(A, s.id, "Devis mars");
    await prendre(mars, [{ designation: "Photinia 60/80", unite: "pièce", prixHt: "27.00" }]);
    assert.deepEqual(await enVigueur(A, s.id), ["Photinia 60/80|27.00|25.00"]);

    assert.deepEqual(await retirer(janvier), { ok: true });
    assert.deepEqual(await enVigueur(A, s.id), ["Photinia 60/80|27.00|20.00"], "le prix de mars reste, et son prix barré redevient celui qu'il avait tapé");

    assert.deepEqual(await retirer(mars), { ok: true });
    assert.deepEqual(await enVigueur(A, s.id), ["Photinia 60/80|20.00|"]);
    assert.equal((await prixEnBase(A, s.id)).find((p) => !p.retire)?.id, tape, "c'est le prix tapé qui revient, pas une copie");

    const proposes = (await prixAchatCandidats(A)).filter((c) => c.societeNom === "Pépinière Moreau");
    assert.deepEqual(proposes.map((c) => `${c.nom}|${c.prixHt}`), ["Photinia 60/80|20.00"], "le chiffrage de ses devis ne propose pas le prix revenu, ou en propose deux");
  });

  await test("la même chaîne retirée dans l'autre ordre : le dernier devis, puis celui du milieu", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Durand");
    await taper(A, s.id, "Lavande vraie", "pièce", "5.00");
    const avril = await devisRecu(A, s.id, "Devis avril");
    await prendre(avril, [{ designation: "Lavande vraie", unite: "pièce", prixHt: "5.50" }]);
    const mai = await devisRecu(A, s.id, "Devis mai");
    await prendre(mai, [{ designation: "Lavande vraie", unite: "pièce", prixHt: "6.00" }]);

    assert.deepEqual(await retirer(mai), { ok: true });
    assert.deepEqual(await enVigueur(A, s.id), ["Lavande vraie|5.50|5.00"], "le prix d'avril revient, avec son prix barré");
    assert.deepEqual(await retirer(avril), { ok: true });
    assert.deepEqual(await enVigueur(A, s.id), ["Lavande vraie|5.00|"]);
  });

  await test("deux lignes du même devis pour la même pièce : retiré, il rend le prix d'avant, une seule fois", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Laurent");
    await taper(A, s.id, "Buis boule 30", "pièce", "10.00");
    const double = await devisRecu(A, s.id, "Devis en double");
    await prendre(double, [
      { designation: "Buis boule 30", unite: "pièce", prixHt: "12.00" },
      { designation: "Buis boule 30", unite: "pièce", prixHt: "13.00" },
    ]);
    assert.deepEqual(await enVigueur(A, s.id), ["Buis boule 30|13.00|12.00"]);
    assert.deepEqual(await retirer(double), { ok: true });
    assert.deepEqual(await enVigueur(A, s.id), ["Buis boule 30|10.00|"]);
  });

  await test("une facture a remplacé un prix du devis : elle ne se retire pas, son prix reste, son prix barré se refait", async () => {
    const s = await creerSociete(A, "fournisseur", "Négoce Martin");
    await taper(A, s.id, "Terreau 50 L", "sac", "9.00");
    await taper(A, s.id, "Sable 0/4", "m³", "40.00");
    const devis = await devisRecu(A, s.id, "Devis juin");
    await prendre(devis, [
      { designation: "Terreau 50 L", unite: "sac", prixHt: "7.00" },
      { designation: "Sable 0/4", unite: "m³", prixHt: "45.00" },
    ]);
    const facture = await devisRecu(A, s.id, "Facture juillet", "facture");
    await prendre(facture, [
      { designation: "Terreau 50 L", unite: "sac", prixHt: "9.00" },
      { designation: "Sable 0/4", unite: "m³", prixHt: "50.00" },
    ]);
    assert.deepEqual(await enVigueur(A, s.id), ["Sable 0/4|50.00|45.00", "Terreau 50 L|9.00|7.00"]);

    const refus = await retirer(facture);
    assert.equal(refus.ok, false, "une facture s'est retirée");
    assert.equal(await devisEstRetire(A, facture), false);
    assert.deepEqual(await enVigueur(A, s.id), ["Sable 0/4|50.00|45.00", "Terreau 50 L|9.00|7.00"], "le refus a touché des prix");

    assert.deepEqual(await retirer(devis), { ok: true });
    assert.deepEqual(
      await enVigueur(A, s.id),
      ["Sable 0/4|50.00|40.00", "Terreau 50 L|9.00|"],
      "les prix de la facture restent ; leur prix barré redevient celui d'avant le devis, et disparaît s'il est le même"
    );
    assert.ok((await prixEnBase(A, s.id)).filter((p) => !p.retire).every((p) => p.devis === facture));
  });

  await test("un prix remplacé avant le 27 décembre 2026, sans trace : le prix du devis part, rien ne revient", async () => {
    const s = await creerSociete(A, "fournisseur", "Carrière Petit");
    await taper(A, s.id, "Gravier 6/10", "m³", "30.00");
    const ancien = await devisRecu(A, s.id, "Devis d'avant");
    await prendre(ancien, [{ designation: "Gravier 6/10", unite: "m³", prixHt: "32.00" }]);
    // Ce qu'une ligne d'avant la migration 0272 porte : aucun lien vers le prix
    // qu'elle a remplacé. Le deviner serait inventer un prix (CLAUDE.md §4).
    await sousLEntreprise(A, `UPDATE prix_achat SET remplace_id = NULL WHERE devis_recu_id = $1`, [ancien]);
    assert.deepEqual(await retirer(ancien), { ok: true });
    assert.deepEqual(await enVigueur(A, s.id), []);
  });

  // Sa décision du 27 décembre 2026 : « si je retire le prix à la main, il
  // reste sans prix jusqu'à ce que je le modifie ».
  await test("un prix du devis retiré à la main, puis le devis : le prix d'avant ne revient pas", async () => {
    const s = await creerSociete(A, "fournisseur", "Roseraie Blanc");
    await taper(A, s.id, "Rosier buisson", "pièce", "15.00");
    const devis = await devisRecu(A, s.id, "Devis roses");
    await prendre(devis, [{ designation: "Rosier buisson", unite: "pièce", prixHt: "16.00" }]);
    const duDevis = (await prixEnBase(A, s.id)).find((p) => !p.retire)!;
    assert.equal(await retirerPrixAchat(A, duDevis.id), true);
    assert.deepEqual(await retirer(devis), { ok: true });
    assert.deepEqual(await enVigueur(A, s.id), [], "le retrait du devis a défait son geste sur la ligne");
  });

  await test("retirer deux fois le même devis : le second est refusé, et rien ne bouge", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Roux");
    await taper(A, s.id, "Érable du Japon", "pièce", "45.00");
    const devis = await devisRecu(A, s.id, "Devis érable");
    await prendre(devis, [{ designation: "Érable du Japon", unite: "pièce", prixHt: "48.00" }]);
    assert.deepEqual(await retirer(devis), { ok: true });
    const apres = await prixEnBase(A, s.id);
    assert.deepEqual(await retirer(devis), { ok: false, raison: "Ce devis n’existe plus." });
    assert.deepEqual(await prixEnBase(A, s.id), apres);
  });

  await test("deux devis de la même chaîne retirés au même instant : aucun prix d'un devis retiré ne revient", async () => {
    // Deux appareils, ou une écriture lente que la suivante rattrape
    // (`useRetraits` écrit ses retraits l'un après l'autre, mais deux tiroirs
    // ne s'attendent pas). Seize chaînes, trente-deux retraits lancés ensemble.
    const chaines: { s: string; milieu: string; dernier: string }[] = [];
    for (let i = 0; i < 16; i++) {
      const s = await creerSociete(A, "fournisseur", `Pépinière ${i} en même temps`);
      await taper(A, s.id, "Charme commun", "pièce", "10.00");
      const milieu = await devisRecu(A, s.id, `Devis ${i} milieu`);
      await prendre(milieu, [{ designation: "Charme commun", unite: "pièce", prixHt: "11.00" }]);
      const dernier = await devisRecu(A, s.id, `Devis ${i} dernier`);
      await prendre(dernier, [{ designation: "Charme commun", unite: "pièce", prixHt: "12.00" }]);
      chaines.push({ s: s.id, milieu, dernier });
    }
    const reponses = await Promise.all(chaines.flatMap((c) => [retirer(c.milieu), retirer(c.dernier)]));
    assert.ok(reponses.every((r) => r.ok), JSON.stringify(reponses.filter((r) => !r.ok)));
    const fautes: string[] = [];
    for (const [i, c] of chaines.entries()) {
      const vus = await prixEnBase(A, c.s);
      const vivants = vus.filter((p) => !p.retire);
      if (vivants.length !== 1 || vivants[0].prix !== "10.00" || vivants.some((p) => p.devisRetire)) {
        fautes.push(`chaîne ${i} : ${vivants.map((p) => `${p.prix}${p.devisRetire ? " (devis retiré)" : ""}`).join(", ") || "aucun prix"}`);
      }
    }
    assert.deepEqual(fautes, [], "chaque chaîne devait finir sur son prix tapé, seul");
  });

  await test("une autre entreprise ne retire pas son devis, et lui ne retire pas le sien", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Garnier");
    await taper(A, s.id, "Olivier", "pièce", "120.00");
    const devis = await devisRecu(A, s.id, "Devis olivier");
    await prendre(devis, [{ designation: "Olivier", unite: "pièce", prixHt: "130.00" }]);
    const avant = await prixEnBase(A, s.id);

    jouerEn(B);
    try {
      assert.equal((await retirer(devis)).ok, false, "B a retiré le devis de A");
    } finally {
      jouerEn(A);
    }
    assert.equal(await devisEstRetire(A, devis), false);
    assert.deepEqual(await prixEnBase(A, s.id), avant);

    assert.equal((await retirer(devisDeB)).ok, false, "A a retiré le devis de B");
    assert.equal(await devisEstRetire(B, devisDeB), false);
  });

  await test("la sauvegarde de ses données garde la chaîne : chaque prix y porte celui qu'il a remplacé", async () => {
    const e = await exporterEntreprise(A);
    const exportes = (e.tables.prix_achat ?? []) as { id: string; remplaceId: string | null; nom: string }[];
    const enBase = await sousLEntreprise<{ id: string; remplace: string | null }>(A, `SELECT id, remplace_id AS remplace FROM prix_achat`);
    assert.equal(exportes.length, enBase.length, "des prix manquent à la sauvegarde");
    const attendu = new Map(enBase.map((p) => [p.id, p.remplace]));
    assert.ok(enBase.some((p) => p.remplace !== null), "aucune chaîne à éprouver");
    for (const p of exportes) assert.equal(p.remplaceId, attendu.get(p.id), `« ${p.nom} » perd le prix qu'il remplaçait dans la sauvegarde`);
  });

  await test("une société effacée pour de bon emporte ses prix et leurs chaînes, sans erreur", async () => {
    const [s] = await sousLEntreprise<{ id: string }>(A, `SELECT id FROM societes_achat WHERE nom = 'Pépinière Durand'`);
    assert.ok((await prixEnBase(A, s.id)).some((p) => p.remplace !== null));
    // Aucun écran n'efface une société pour de bon ; l'effacement d'une
    // entreprise passe par la même cascade (ses prix, ses devis, puis le lien
    // d'un prix vers celui qu'il remplaçait, mis à vide).
    await sousLEntreprise(A, `DELETE FROM societes_achat WHERE id = $1`, [s.id]);
    assert.deepEqual(await prixEnBase(A, s.id), []);
    assert.deepEqual(await sousLEntreprise(A, `SELECT id FROM devis_recus WHERE societe_id = $1`, [s.id]), []);
  });

  await test("rien n'est passé ailleurs : les prix de la société témoin et ceux de B, à l'identique", async () => {
    assert.deepEqual(await prixEnBase(A, temoin.id), temoinAvant, "un retrait a touché une autre société");
    assert.deepEqual(await prixEnBase(B, chezB.id), chezBAvant, "un retrait de A a touché les prix de B");
    const vivants = await sousLEntreprise<{ n: number }>(
      A,
      `SELECT count(*)::int AS n FROM prix_achat p JOIN devis_recus d ON d.id = p.devis_recu_id WHERE p.deleted_at IS NULL AND d.deleted_at IS NOT NULL`
    );
    assert.equal(vivants[0].n, 0, "un prix d'un devis retiré est encore en vigueur");
  });

  delete process.env.AUTH_TEST_UTILISATEUR_ID;
  console.log(`\n${passed} réussi(s), ${failed} échoué(s).`);
  await proprietaire.end();
  await pool.end();
  await fermerLimiteur();
  if (failed > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
