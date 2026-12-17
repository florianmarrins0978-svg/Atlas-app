import assert from "node:assert/strict";
import http from "node:http";
import { AddressInfo } from "node:net";
import { _reinitialiserEnvPourTests } from "../src/server/env";

// ═══════════════════════════════════════════════════════════════════════════
// « PHOTOGRAPHIER MON DEVIS », JOUÉ CONTRE UNE BASE MONTÉE
//
// Trouvé le 16 décembre 2026 (`docs/essais-photo-reprend-le-logo.md` §5) : sur
// 25 vrais documents, 8 bas de page portaient le SIRET, l'adresse ou le RCS de
// l'entreprise photographiée, 5 moyens de paiement un IBAN. L'action les
// écrivait dans SES réglages : ses devis portaient l'identité d'un autre, et
// ses clients auraient payé sur le compte d'un autre.
//
// Cette suite joue la chaîne que l'écran emploie, et rien qu'elle : le vrai
// fournisseur OpenAI (`lireAllureDevis`), détourné vers un serveur local qui
// rend ce que le modèle a réellement rendu (`OPENAI_BASE_URL`, comme
// `test-appel-fournisseurs-ia.ts`), puis l'écriture des réglages que l'action
// appelle (`reprendreAllureLue`), sous `atlas_app`, donc sous la RLS. Ce
// qu'elle ne prouve pas : qu'un vrai modèle lise bien une vraie photo.
// ═══════════════════════════════════════════════════════════════════════════

let reponseDuModele = "";
let appels = 0;
const serveur = http.createServer((req, res) => {
  req.on("data", () => {});
  req.on("end", () => {
    appels++;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: reponseDuModele } }] }));
  });
});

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

const reponse = (conditions: Record<string, unknown>) =>
  JSON.stringify({
    fond: "#FFFFFF",
    accent: "#2F3B2F",
    police: { empattements: false, nom: null },
    conditions: { validite_jours: 30, acompte_pourcent: null, delai_paiement_jours: null, penalites: null, ...conditions },
  });

// Une image quelconque : la lecture ne la regarde pas, le faux modèle non plus.
const IMAGE = Buffer.from("photo-d-essai").toString("base64");

async function main() {
  await new Promise<void>((resolve) => serveur.listen(0, "127.0.0.1", resolve));
  process.env.OPENAI_API_KEY = "cle-openai-de-test";
  process.env.OPENAI_BASE_URL = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
  process.env.LLM_PROVIDER = "openai";
  _reinitialiserEnvPourTests();

  // Importés APRÈS l'environnement : la configuration se lit au premier appel.
  const { lireAllureDevis, reprendreAllureLue } = await import("../src/server/ai/services/lire-allure-devis");
  const entreprisesRepo = await import("../src/server/repositories/entreprises");
  const { pool } = await import("../src/server/db/client");
  const { nettoyerBase, prouverIdentite } = await import("./_test-db");

  // L'un des trois choix (sa décision du 18 septembre 2026), et pas celui que
  // les photos ci-dessous rangent : on voit ainsi ce qui a bougé.
  const SES_MOYENS = "virement, chèque, espèces";
  const SON_PIED = "Bien à vous, Eden Nature";

  async function monter() {
    const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
      { nom: "Eden Nature" },
      { email: `allure-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
    );
    const ctx = { utilisateurId, entrepriseId: entreprise.id, sessionId: await prouverIdentite(utilisateurId) };
    await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { moyensPaiement: SES_MOYENS, textePied: SON_PIED } });
    return ctx;
  }

  /** La photo, lue puis posée, comme le fait l'écran. */
  async function photographier(ctx: Awaited<ReturnType<typeof monter>>, conditions: Record<string, unknown>) {
    reponseDuModele = reponse(conditions);
    const avant = appels;
    const lu = await lireAllureDevis(IMAGE, "image/png");
    assert.equal(appels, avant + 1, "la lecture n'est pas passée par le fournisseur");
    assert.ok(lu.ok, lu.ok ? "" : lu.raison);
    const repris = await reprendreAllureLue(ctx, lu.allure);
    const e = await entreprisesRepo.getEntreprise(ctx);
    return { repris, moyens: e?.moyensPaiement ?? null, pied: e?.textePiedDocuments ?? null };
  }

  console.log("=== Photographier un devis, contre une base montée ===\n");
  try {
    await nettoyerBase();

    await essai("l'IBAN lu sur la photo n'entre NULLE PART dans ses réglages : seul le virement se range", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, { moyens_paiement: "Virement IBAN FR76 3000 6000 0112 3456 7890 189, BIC AGRIFRPP882" });
      assert.equal(r.moyens, "virement");
      const ligne = JSON.stringify(await entreprisesRepo.getEntreprise(ctx));
      // Les chiffres propres au compte de l'autre : « FR76 » ouvre tout IBAN français.
      assert.doesNotMatch(ligne, /0112 3456|AGRIFRPP/, "le compte d'un autre est dans sa ligne d'entreprise");
    });

    await essai("des moyens hors des trois choix ne touchent pas les siens, et le disent", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, { moyens_paiement: "Carte bancaire, virement à 30 jours" });
      assert.equal(r.moyens, SES_MOYENS);
      assert.match(r.repris.reserve ?? "", /moyens de paiement sont à choisir à la main/);
    });

    await essai("le SIRET et l'adresse d'un autre n'entrent pas dans son bas de page : le sien reste", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, { pied: "SARL Les Jardins du Val, 12 rue des Lilas, 92000 Nanterre, SIRET 512 345 678 00021" });
      assert.equal(r.pied, SON_PIED);
      assert.match(r.repris.reserve ?? "", /bas de page n’est pas repris/);
    });

    await essai("la mention de franchise lue sur la photo n'entre pas : elle suit son réglage de TVA", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, { pied: "TVA non applicable, art. 293 B du CGI" });
      assert.equal(r.pied, SON_PIED);
      assert.match(r.repris.reserve ?? "", /mention de TVA/);
    });

    await essai("des mentions sans compte ni coordonnées se reprennent, et le disent", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, { moyens_paiement: "Chèque ou virement", pied: "Merci de votre confiance" });
      assert.equal(r.moyens, "virement, chèque");
      assert.equal(r.pied, "Merci de votre confiance");
      assert.ok(r.repris.repris.includes("vos mentions"), `repris : ${r.repris.repris.join(", ")}`);
      assert.doesNotMatch(r.repris.reserve ?? "", /moyens de paiement|bas de page/);
    });

    await essai("une entreprise voisine ne voit rien bouger chez elle", async () => {
      const a = await monter();
      const b = await monter();
      await photographier(a, { moyens_paiement: "Virement bancaire", pied: "À bientôt" });
      const chezB = await entreprisesRepo.getEntreprise(b);
      assert.equal(chezB?.moyensPaiement, SES_MOYENS);
      assert.equal(chezB?.textePiedDocuments, SON_PIED);
    });
  } finally {
    serveur.close();
    await pool.end();
  }

  if (echecs > 0) {
    console.error(`\n❌ Photographier un devis : ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✅ Photographier un devis, en base — 0 échec(s).");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
