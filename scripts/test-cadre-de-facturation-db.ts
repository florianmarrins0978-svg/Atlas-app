import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { entreprises, factures, facturesDAcompte } from "../src/server/db/schema";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import {
  ajouterLigneDeFacture,
  creerFactureSansDevis,
  emettreFacture,
  genererPdfFacturePourApercu,
  majAutoliquidationFacture,
  majCategorieDeLaFacture,
  majLigneDeFacture,
  manquesDeLaFactureAEmettre,
} from "../src/server/repositories/factures";
import { faireLaFactureDAcompte, pdfDeLaFactureDAcompte } from "../src/server/repositories/factures-d-acompte";
import { avoirsDeLaFacture, faireUnAvoir, pdfDeLAvoir } from "../src/server/repositories/avoirs";
import { reglerExigibilite } from "../src/server/repositories/paiements-facture";
import { envoyerALUrssafAction } from "../src/app/chantiers/[id]/facture/actions";
import { reglerCeQueVousFacturezAction } from "../src/app/reglages/actions";
import { nettoyerBase } from "./_test-db";
import { texteDuPdf } from "./_lecteur-pdf-protege";
import { mettreEnRegle } from "./_entreprise-en-regle";
import { acompteNote, devisParti } from "./_facture-d-acompte";

// ═══════════════════════════════════════════════════════════════════════════
// CE QUE L'ARTISAN FACTURE, EN BASE — ses choix du 27 décembre 2026
// ═══════════════════════════════════════════════════════════════════════════
//
// Le réglage (B : rien d'office, la facture attend), la question de chaque
// facture chez qui fait les deux (A), ce que la pièce partie garde, et la
// facture d'acompte, qui est une facture. Tout tourne sous `atlas_app`, comme
// chez lui : une écriture refusée par la RLS ne rendrait rien, sans un mot.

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

const DEBITS = "Option pour le paiement de la taxe d'après les débits.";

async function contexte(suffixe: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Jardins de l'Erdre" },
    { email: `cadre-${suffixe}-${Date.now()}@t.test` }
  );
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  await mettreEnRegle(ctx);
  return ctx;
}

/** L'artisan qui n'a jamais répondu : l'état de son choix B. */
async function sansReponse(ctx: Ctx) {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.update(entreprises).set({ ceQueVousFacturez: null }).where(eq(entreprises.id, ctx.entrepriseId))
  );
}

async function brouillon(ctx: Ctx) {
  const client = await clientsRepo.creerClient(ctx, { nom: "SARL Les Tilleuls", civilite: "entreprise", adresse: "18 avenue de la Gare, 44000 Nantes" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Chez les Tilleuls", clientId: client.id });
  const facture = await creerFactureSansDevis(ctx, chantier.id, new Date("2026-12-20T09:00:00Z"));
  const a = await ajouterLigneDeFacture(ctx, facture.id, "20.00");
  assert.ok(a.ok, "la ligne ne s'ajoute pas : le montage ne mesure rien");
  await majLigneDeFacture(ctx, facture.id, a.ligne.id, { libelle: "Taille de haie", prixUnitaire: "300" });
  return facture;
}

const papier = async (ctx: Ctx, factureId: string) =>
  texteDuPdf(await genererPdfFacturePourApercu(ctx, factureId)).replace(/\s+/g, " ");

async function ligne(ctx: Ctx, factureId: string) {
  const [f] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({
        statut: factures.statut,
        categorie: factures.categorieOperations,
        reglage: factures.entrepriseCeQueVousFacturez,
        debits: factures.entrepriseTvaSurLesDebits,
      })
      .from(factures)
      .where(eq(factures.id, factureId))
  );
  return f;
}

async function main() {
  await nettoyerBase();

  console.log("=== Le réglage, et la facture qui attend sa réponse ===\n");

  await test("sans réponse, la facture attend « Ce que vous facturez » ; répondue, elle part", async () => {
    const ctx = await contexte("attend");
    await sansReponse(ctx);
    const facture = await brouillon(ctx);
    assert.deepEqual((await manquesDeLaFactureAEmettre(ctx, facture.id)).map((m) => m.cle), ["ce-que-vous-facturez"]);
    await entreprisesRepo.reglerCeQueVousFacturez(ctx, "biens");
    assert.deepEqual(await manquesDeLaFactureAEmettre(ctx, facture.id), []);
  });

  await test("par les portes de l'écran : un choix illisible refusé avec sa phrase, l'envoi à l'Urssaf arrêté sans réponse", async () => {
    const ctx = await contexte("portes");
    process.env.AUTH_TEST_UTILISATEUR_ID = ctx.utilisateurId;
    await sansReponse(ctx);
    const facture = await brouillon(ctx);
    const urssaf = await envoyerALUrssafAction(facture.id);
    assert.equal(urssaf.succes, false, "l'envoi à l'Urssaf est parti sans ce qu'il facture");
    assert.deepEqual(!urssaf.succes && urssaf.manques?.map((m) => m.cle), ["ce-que-vous-facturez"]);
    assert.equal((await ligne(ctx, facture.id))?.statut, "brouillon");

    assert.deepEqual(await reglerCeQueVousFacturezAction("services"), { ok: false, raison: "Ce choix ne se lit pas." });
    assert.deepEqual(await reglerCeQueVousFacturezAction("biens"), { ok: true });
    assert.deepEqual(await manquesDeLaFactureAEmettre(ctx, facture.id), []);
  });

  await test("sans réglage, le papier n'écrit aucune catégorie (le témoin)", async () => {
    const ctx = await contexte("temoin");
    await sansReponse(ctx);
    const facture = await brouillon(ctx);
    const texte = await papier(ctx, facture.id);
    assert.ok(!texte.includes("Opérations"), "une catégorie s'imprime sans réglage");
  });

  console.log("\n=== Ce que la pièce partie garde ===\n");

  await test("émise, elle garde le réglage et l'option du jour, même changés ensuite", async () => {
    const ctx = await contexte("fige");
    await reglerExigibilite(ctx, "debits");
    const facture = await brouillon(ctx);
    const avant = await papier(ctx, facture.id);
    assert.ok(avant.includes("Opérations Prestations de services"), `le brouillon ne dit pas la catégorie : ${avant.slice(0, 300)}`);
    assert.ok(avant.includes(DEBITS), "le brouillon ne dit pas l'option pour les débits");

    await emettreFacture(ctx, facture.id);
    await entreprisesRepo.reglerCeQueVousFacturez(ctx, "biens");
    await reglerExigibilite(ctx, "encaissements");

    assert.deepEqual(await ligne(ctx, facture.id), { statut: "emise", categorie: null, reglage: "prestations", debits: true });
    const apres = await papier(ctx, facture.id);
    assert.ok(apres.includes("Opérations Prestations de services"), "la pièce partie a pris le réglage d'après");
    assert.ok(!apres.includes("Livraisons de biens"));
    assert.ok(apres.includes(DEBITS), "la pièce partie a perdu l'option de son jour");
  });

  await test("en franchise, sans TVA facturée, l'option pour les débits ne s'imprime pas", async () => {
    const ctx = await contexte("sans-tva");
    await reglerExigibilite(ctx, "debits");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { regimeTva: "franchise", numeroTva: null });
    const facture = await brouillon(ctx);
    const texte = await papier(ctx, facture.id);
    assert.ok(texte.includes("293 B"), "le montage n'est pas en franchise : le contrôle ne mesure rien");
    assert.ok(!texte.includes(DEBITS), "la mention des débits s'imprime sans TVA facturée");
  });

  console.log("\n=== Chez qui fait les deux (son choix A) ===\n");

  await test("« Prestations » d'office, son choix sinon, et plus rien une fois partie", async () => {
    const ctx = await contexte("les-deux");
    await entreprisesRepo.reglerCeQueVousFacturez(ctx, "les_deux");
    const facture = await brouillon(ctx);
    assert.ok((await papier(ctx, facture.id)).includes("Opérations Prestations de services"));

    const r = await majCategorieDeLaFacture(ctx, facture.id, "biens");
    assert.deepEqual(r, { ok: true, categorie: "biens" });
    assert.ok((await papier(ctx, facture.id)).includes("Opérations Livraisons de biens"));

    await emettreFacture(ctx, facture.id);
    assert.deepEqual(await ligne(ctx, facture.id), { statut: "emise", categorie: "biens", reglage: "les_deux", debits: false });
    const tard = await majCategorieDeLaFacture(ctx, facture.id, "prestations");
    assert.equal(tard.ok, false, "une facture partie a changé de catégorie");
    assert.equal((await ligne(ctx, facture.id))?.categorie, "biens");
  });

  await test("une autre entreprise ne touche pas à la catégorie de sa facture", async () => {
    const ctx = await contexte("chez-lui");
    await entreprisesRepo.reglerCeQueVousFacturez(ctx, "les_deux");
    const facture = await brouillon(ctx);
    const voisin = await contexte("voisin");
    const r = await majCategorieDeLaFacture(voisin, facture.id, "biens");
    assert.equal(r.ok, false);
    assert.equal((await ligne(ctx, facture.id))?.categorie, null);
  });

  console.log("\n=== L'avoir, qui porte les mentions de sa facture (CGI, art. 289, I-5) ===\n");

  const papierDeLAvoir = async (ctx: Ctx, factureId: string) => {
    const r = await faireUnAvoir(ctx, factureId, { portee: null, montantTtc: "60", motif: "Geste commercial" });
    assert.ok(r.ok, r.ok ? "" : r.refus);
    const [a] = await avoirsDeLaFacture(ctx, factureId);
    const pdf = await pdfDeLAvoir(ctx, a!.id);
    assert.ok(pdf, "le papier de l'avoir ne se relit pas");
    return texteDuPdf(pdf.pdf).replace(/\s+/g, " ");
  };

  await test("l'avoir d'une vente de biens le dit, sans l'option pour les débits, qui ne vaut que pour des prestations", async () => {
    const ctx = await contexte("avoir-biens");
    await entreprisesRepo.reglerCeQueVousFacturez(ctx, "biens");
    await reglerExigibilite(ctx, "debits");
    const facture = await brouillon(ctx);
    const deLaFacture = await papier(ctx, facture.id);
    assert.ok(deLaFacture.includes("Opérations Livraisons de biens"));
    assert.ok(!deLaFacture.includes(DEBITS), "la facture d'une vente de biens porte l'option pour les débits");
    await emettreFacture(ctx, facture.id);
    const texte = await papierDeLAvoir(ctx, facture.id);
    assert.match(texte, /Rectifie la facture n° \S+ du \S+, livraisons de biens\./);
    assert.ok(!texte.includes("prestation de services"), "l'avoir dit encore « prestation de services » en dur");
    assert.ok(!texte.includes(DEBITS));
  });

  await test("l'avoir de prestations sur les débits porte l'option, celui d'une sous-traitance la mention de l'autoliquidation", async () => {
    const ctx = await contexte("avoir-prestations");
    await reglerExigibilite(ctx, "debits");
    const facture = await brouillon(ctx);
    await emettreFacture(ctx, facture.id);
    const texte = await papierDeLAvoir(ctx, facture.id);
    assert.match(texte, /Rectifie la facture n° \S+ du \S+, prestations de services\./);
    assert.ok(texte.includes(DEBITS), "l'avoir a perdu l'option de sa facture");

    const sousTraitance = await brouillon(ctx);
    const on = await majAutoliquidationFacture(ctx, sousTraitance.id, true);
    assert.ok(on.ok, on.ok ? "" : on.raison);
    await emettreFacture(ctx, sousTraitance.id);
    const texteSt = await papierDeLAvoir(ctx, sousTraitance.id);
    assert.ok(texteSt.includes("Autoliquidation : TVA due par le preneur"), "l'avoir d'une sous-traitance n'a pas la mention de sa facture");
    assert.ok(!texteSt.includes(DEBITS), "une pièce sans TVA porte l'option pour les débits");
  });

  console.log("\n=== La facture d'acompte, qui est une facture ===\n");

  await test("sans réponse, elle se refuse avec sa phrase ; répondue, son papier porte la catégorie", async () => {
    const ctx = await contexte("acompte");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
    await sansReponse(ctx);
    const pro = await devisParti(ctx, { nom: "SARL Bâtir Ouest", civilite: "entreprise", adresse: "3 quai des Docks, 44000 Nantes" });
    const paiementId = await acompteNote(ctx, pro.chantierId);
    const refus = await faireLaFactureDAcompte(ctx, paiementId);
    assert.equal(refus.ok, false);
    assert.match(refus.ok ? "" : refus.raison, /Dites ce que vous facturez dans Mon entreprise/);

    await entreprisesRepo.reglerCeQueVousFacturez(ctx, "les_deux");
    const faite = await faireLaFactureDAcompte(ctx, paiementId);
    assert.ok(faite.ok, faite.ok ? "" : faite.raison);
    const [lue] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.select({ id: facturesDAcompte.id }).from(facturesDAcompte).where(eq(facturesDAcompte.paiementId, paiementId))
    );
    assert.ok(lue);
    const pdf = await pdfDeLaFactureDAcompte(ctx, lue.id);
    assert.ok(pdf, "son papier ne se relit pas");
    const texte = texteDuPdf(pdf.pdf).replace(/\s+/g, " ");
    // Rien ne se choisit sur un acompte : la catégorie d'office.
    assert.ok(texte.includes("Opérations Prestations de services"), `la catégorie n'est pas sur le papier : ${texte.slice(0, 300)}`);
  });

  console.log(`\n${failed === 0 ? "✅" : "❌"} Ce que vous facturez, en base : ${passed} réussi(s), ${failed} échec(s).`);
  await pool.end();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
