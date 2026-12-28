import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { alluresDocuments } from "../src/server/db/schema";
import { allureDesDocuments, creerEntreprise, getEntreprise, mettreAJourEntreprise } from "../src/server/repositories/entreprises";
import { creerChantier } from "../src/server/repositories/chantiers";
import { creerClient } from "../src/server/repositories/clients";
import { ajouterLignePrix } from "../src/server/repositories/lignes-prix";
import { envoyerDevis, getOuCreerDevisBrouillon } from "../src/server/repositories/devis";
import { emettreFacture, papierDeLaFacturePourPlacerLeLogo, terminerChantier } from "../src/server/repositories/factures";
import { exporterEntreprise } from "../src/server/repositories/export-entreprise";
import { imagesDesAllures, reglerUnDocument, reprendreLeDevis, sesAllures, sesReglages, validerLesAllures } from "../src/server/repositories/allures-documents";
import { sansCeLogo } from "../src/lib/reglages-du-papier";
import { ALLURE_PAR_DEFAUT } from "../src/lib/allure-documents";
import { placeDuJour } from "../src/lib/places-du-papier";
import { nettoyerBase, prouverIdentite } from "./_test-db";
import { relire } from "./_allures";
import { texteDuPdf } from "./_lecteur-pdf-protege";
import { sousSonContexte } from "./_sous-son-contexte";

/**
 * L'ALLURE DE LA FACTURE, À PART DE CELLE DU DEVIS, sous `atlas_app` (sa
 * demande du 22 décembre 2026, migration 0253). `test-reglages-du-papier.ts`
 * tient la règle ; celle-ci, ce qu'aucune règle pure ne voit : ce que chaque
 * document porte après chaque geste, les images qu'on efface et celles qu'on
 * garde, et l'étanchéité.
 */
let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await nettoyerBase();
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function monter(nom: string) {
  const { entreprise, utilisateurId } = await creerEntreprise(
    { nom },
    { email: `af-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  return { utilisateurId, entrepriseId: entreprise.id, sessionId: await prouverIdentite(utilisateurId) };
}
type Ctx = Awaited<ReturnType<typeof monter>>;

const VERT = { ...ALLURE_PAR_DEFAUT, fond: "#1c2b1c" };
const ROUGE = { ...ALLURE_PAR_DEFAUT, accent: "#6e2433" };
const image = (n: string) => ({ cle: `entreprises/essai/${n}.png`, mime: "image/png" });
const relireLeBrouillon = async (ctx: Ctx) => (await sesReglages(ctx, "devis")).logos.map((l) => l.id);
/** Ce que le document porte, lu sous la RLS : `db` nu ne voit pas `allures_documents`, ni `entreprises` sous son verrou (§779). */
const porte = (ctx: Ctx, d: "devis" | "facture") =>
  withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => allureDesDocuments(tx, ctx.entrepriseId, d));

async function main() {
  console.log("=== L'allure de la facture, en base ===\n");

  await essai("avant tout « Valider », la facture porte l'allure du devis, comme avant ce lot", async () => {
    const ctx = await monter("Avant");
    // Une base d'avant ce lot : l'allure du devis déjà dans ses colonnes, aucune ligne à part.
    await sousSonContexte(pool, ctx.entrepriseId, (c) =>
      c.query(`UPDATE entreprises SET doc_fond = '#1c2b1c', doc_typographie = 'lato', doc_accent = '#ffffff' WHERE id = $1`, [ctx.entrepriseId])
    );
    assert.equal((await porte(ctx, "facture")).allure?.fond, "#1c2b1c");
    assert.deepEqual((await sesAllures(ctx)).aValider, []);
  });

  await essai("un réglage n'imprime rien avant « Valider »", async () => {
    const ctx = await monter("Brouillon");
    const c = await reglerUnDocument(ctx, "devis", (r) => ({ ...r, allure: VERT }));
    assert.deepEqual(c?.allures.aValider, ["devis"]);
    assert.equal((await porte(ctx, "devis")).allure, null);
    await validerLesAllures(ctx);
    assert.equal(((await porte(ctx, "devis")).allure)?.fond, "#1c2b1c");
  });

  await essai("LE DEVIS VALIDÉ SEUL NE CHANGE PAS LA FACTURE, dès la première validation", async () => {
    const ctx = await monter("Devis seul");
    await reglerUnDocument(ctx, "devis", (r) => ({ ...r, allure: VERT }));
    await validerLesAllures(ctx);
    assert.equal((await porte(ctx, "facture")).allure, null, "la facture a suivi le devis sans qu'il le demande");
  });

  await essai("« la même chose », puis la facture réglée à part : chacun garde la sienne", async () => {
    const ctx = await monter("À part");
    await reglerUnDocument(ctx, "devis", (r) => ({ ...r, allure: VERT }));
    assert.deepEqual((await reprendreLeDevis(ctx)).allures.aValider, ["devis", "facture"]);
    await reglerUnDocument(ctx, "facture", (r) => ({ ...r, allure: ROUGE }));
    await validerLesAllures(ctx);
    assert.equal((await porte(ctx, "devis")).allure?.fond, "#1c2b1c");
    assert.equal((await porte(ctx, "facture")).allure?.accent, "#6e2433");
    assert.deepEqual((await sesAllures(ctx)).aValider, []);
  });

  await essai("une image que l'autre document porte encore n'est JAMAIS effacée ; quittée des deux, elle l'est", async () => {
    const ctx = await monter("Partagée");
    await reglerUnDocument(ctx, "devis", (r) => ({ ...r, logos: [{ id: null, ...image("logo") }] }));
    await reprendreLeDevis(ctx);
    await validerLesAllures(ctx);
    const retire = await reglerUnDocument(ctx, "devis", (r) => sansCeLogo(r, null));
    assert.deepEqual(retire?.aEffacer, [], "le logo part du disque alors que le devis validé et la facture le portent");
    assert.deepEqual((await validerLesAllures(ctx)).aEffacer, [], "le logo part du disque alors que la facture le porte");
    assert.equal((await relire(ctx, "facture")).logos.length, 1);
    await reglerUnDocument(ctx, "facture", (r) => sansCeLogo(r, null));
    assert.deepEqual((await validerLesAllures(ctx)).aEffacer, [image("logo").cle]);
  });

  await essai("une image de brouillon remplacée avant « Valider » est rendue à effacer", async () => {
    const ctx = await monter("Remplacée");
    await reglerUnDocument(ctx, "facture", (r) => ({ ...r, fond: image("un") }));
    const c = await reglerUnDocument(ctx, "facture", (r) => ({ ...r, fond: image("deux") }));
    assert.deepEqual(c?.aEffacer, [image("un").cle]);
  });

  await essai("ses logos en plus gardent leur ordre et leur identifiant à la validation", async () => {
    const ctx = await monter("Ordre");
    const ids = ["c0000000-0000-4000-8000-000000000001", "a0000000-0000-4000-8000-000000000002", "b0000000-0000-4000-8000-000000000003"];
    await reglerUnDocument(ctx, "devis", (r) => ({ ...r, logos: [{ id: null, ...image("sien") }, ...ids.map((id) => ({ id, ...image(id) }))] }));
    await validerLesAllures(ctx);
    assert.deepEqual((await relire(ctx)).logos.map((l) => l.id), [null, ...ids]);
  });

  await essai("des gestes partis ensemble ne se perdent pas", async () => {
    const ctx = await monter("Ensemble");
    // Une ligne d'abord : le premier geste d'un compte neuf crée la sienne, et
    // PostgreSQL les ferait se suivre sans notre verrou.
    await reglerUnDocument(ctx, "devis", (r) => ({ ...r, allure: VERT }));
    const ids = [1, 2, 3, 4].map((n) => `c0000000-0000-4000-8000-00000000000${n}`);
    await Promise.all(ids.map((id) => reglerUnDocument(ctx, "devis", (r) => ({ ...r, logos: [...r.logos, { id, ...image(id) }] }))));
    assert.deepEqual((await relireLeBrouillon(ctx)).sort(), ids);
  });

  await essai("la facture émise fige SON allure et SES places, pas celles du devis", async () => {
    const ctx = await monter("Émise");
    const SIENNE = { tete: { ...placeDuJour(400, 100), x: 300, t: 60 } };
    await reglerUnDocument(ctx, "devis", (r) => ({ ...r, allure: VERT }));
    await reglerUnDocument(ctx, "facture", (r) => ({ ...r, allure: ROUGE, places: SIENNE }));
    await validerLesAllures(ctx);
    const client = await creerClient(ctx, { nom: "Mme Valois", telephone: "0612345678" });
    const chantier = await creerChantier(ctx, { nom: "Taille", adresseChantier: "5 rue des Lilas", clientId: client.id });
    await ajouterLignePrix(ctx, chantier.id, "Taille de haie", "300.00");
    await envoyerDevis(ctx, (await getOuCreerDevisBrouillon(ctx, chantier.id)).id);
    const MAINTENANT = new Date("2026-12-22T09:00:00Z");
    assert.equal(await papierDeLaFacturePourPlacerLeLogo(ctx), null, "une page de facture sans facture est une facture inventée");
    const facture = await terminerChantier(ctx, chantier.id, MAINTENANT);
    await emettreFacture(ctx, facture.id, MAINTENANT);
    const figee = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
      (await tx.query.factures.findFirst({ where: (f, { eq }) => eq(f.id, facture.id) }))!
    );
    assert.equal(figee.docAccent, "#6e2433");
    assert.notEqual(figee.docFond, "#1c2b1c", "la facture a figé le fond du devis");
    assert.deepEqual(figee.docPlaces, SIENNE);

    // La page de « Placer mon logo » : sa vraie facture, à l'allure qu'il RÈGLE.
    await reglerUnDocument(ctx, "facture", (r) => ({ ...r, allure: { ...ROUGE, fond: "#101010" } }));
    const papier = await papierDeLaFacturePourPlacerLeLogo(ctx);
    assert.ok(papier);
    const texte = texteDuPdf(papier.pdf).replace(/\s+/g, " ");
    assert.match(texte, /Valois/);
    assert.match(texte, /FACTURE/i);
    assert.equal(papier.fond, "#101010");
    assert.ok(papier.enTete.trait > 0);
  });

  await essai("les autres réglages de l'entreprise ne touchent pas à son allure", async () => {
    const ctx = await monter("Autres réglages");
    await reglerUnDocument(ctx, "devis", (r) => ({ ...r, allure: VERT }));
    await validerLesAllures(ctx);
    await mettreAJourEntreprise(ctx, { nom: "Renommée" });
    assert.equal((await getEntreprise(ctx))?.docFond, "#1c2b1c");
  });

  await essai("UNE ENTREPRISE NE VOIT NI NE CHANGE LES RÉGLAGES D'UNE AUTRE", async () => {
    const a = await monter("Chez Dupont");
    const b = await monter("Chez Martin");
    await reglerUnDocument(a, "facture", (r) => ({ ...r, allure: VERT, fond: image("a") }));
    await reglerUnDocument(b, "facture", (r) => ({ ...r, allure: ROUGE }));
    await validerLesAllures(b);
    assert.deepEqual((await sesAllures(a)).aValider, ["facture"], "« Valider » de B a validé chez A");
    // Sans filtre d'entreprise, la RLS seule : B ne voit que ses lignes, et n'en écrit pas chez A.
    const vues = await withEntreprise(b.utilisateurId, b.entrepriseId, (tx) => tx.select().from(alluresDocuments));
    assert.ok(vues.length > 0 && vues.every((l) => l.entrepriseId === b.entrepriseId), "B voit une ligne de A");
    assert.deepEqual(await withEntreprise(b.utilisateurId, b.entrepriseId, (tx) => imagesDesAllures(tx, a.entrepriseId)), []);
    await assert.rejects(
      withEntreprise(b.utilisateurId, b.entrepriseId, (tx) =>
        tx.insert(alluresDocuments).values({ entrepriseId: a.entrepriseId, document: "devis", etat: "brouillon", reglages: { allure: null, logos: [], places: null, fond: null, forme: null, formeDuDevis: false, formeQuittee: null } })
      )
    );
  });

  await essai("la base refuse une allure validée du devis hors de ses colonnes : elle n'a qu'une vérité", async () => {
    const ctx = await monter("Une vérité");
    await assert.rejects(
      withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
        tx.insert(alluresDocuments).values({ entrepriseId: ctx.entrepriseId, document: "devis", etat: "valide", reglages: { allure: null, logos: [], places: null, fond: null, forme: null, formeDuDevis: false, formeQuittee: null } })
      )
    );
  });

  await essai("son export emporte l'allure de la facture", async () => {
    const ctx = await monter("Export");
    await reglerUnDocument(ctx, "facture", (r) => ({ ...r, allure: ROUGE, fond: image("fond") }));
    const { tables, fichiers } = await exporterEntreprise(ctx);
    assert.equal((tables as Record<string, unknown[]>).allures_documents?.length, 1);
    assert.ok(JSON.stringify(fichiers).includes(image("fond").cle), "l'image de sa facture manque à l'archive");
  });

  console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
