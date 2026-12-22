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

type CouleursLues = { fond?: string | null; accent?: string | null };
// Une couleur absente de l'objet prend celle d'une photo ordinaire ; `null`
// est une photo où le modèle n'a pas su la lire.
const reponse = (conditions: Record<string, unknown>, couleurs: CouleursLues = {}) =>
  JSON.stringify({
    fond: "fond" in couleurs ? couleurs.fond : "#FFFFFF",
    accent: "accent" in couleurs ? couleurs.accent : "#2F3B2F",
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
  const { ALLURE_PAR_DEFAUT, CONTRASTE_ACCENT_MINIMAL } = await import("../src/lib/allure-documents");
  const { contraste } = await import("../src/lib/chartes");
  const entreprisesRepo = await import("../src/server/repositories/entreprises");
  const { pool } = await import("../src/server/db/client");
  const { nettoyerBase, prouverIdentite } = await import("./_test-db");
  const { habiller, relire } = await import("./_allures");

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
  async function photographier(
    ctx: Awaited<ReturnType<typeof monter>>,
    conditions: Record<string, unknown>,
    couleurs: CouleursLues = {},
    document: "devis" | "facture" = "devis"
  ) {
    reponseDuModele = reponse(conditions, couleurs);
    const avant = appels;
    const lu = await lireAllureDevis(IMAGE, "image/png");
    assert.equal(appels, avant + 1, "la lecture n'est pas passée par le fournisseur");
    assert.ok(lu.ok, lu.ok ? "" : lu.raison);
    const repris = await reprendreAllureLue(ctx, document, lu.allure);
    const e = await entreprisesRepo.getEntreprise(ctx);
    // L'allure attend « Valider » : elle se lit là où l'écran la règle.
    const { allure } = await relire(ctx, document);
    return {
      repris,
      moyens: e?.moyensPaiement ?? null,
      pied: e?.textePiedDocuments ?? null,
      fond: allure?.fond ?? null,
      accent: allure?.accent ?? null,
    };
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

    // 17 décembre 2026, le reste du banc (`docs/essais-photo-reprend-le-logo.md`
    // §5) : le papier blanc d'une photo se lisait crème, et l'accent lu se
    // perdait sur le fond dans 13 à 14 documents sur 25.
    await essai("le papier photographié ne repeint pas son fond", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, {}, { fond: "#F2ECE0" });
      assert.equal(r.fond ?? ALLURE_PAR_DEFAUT.fond, ALLURE_PAR_DEFAUT.fond, `fond écrit : ${r.fond}`);
      assert.equal(r.accent, "#2f3b2f");
      // Seul l'accent a été pris : « vos couleurs » lui ferait chercher un fond
      // qui n'a pas changé.
      assert.deepEqual(r.repris.repris.filter((x) => /couleur/.test(x)), ["votre couleur d’accent"]);
    });

    await essai("un fond SOMBRE lu se reprend, avec l'accent, et l'écran dit « vos couleurs »", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, {}, { fond: "#1C2B1C", accent: "#C9A45C" });
      assert.equal(r.fond, "#1c2b1c");
      assert.ok(contraste(r.accent ?? "", "#1c2b1c") >= CONTRASTE_ACCENT_MINIMAL, `${r.accent} illisible sur #1c2b1c`);
      assert.ok(r.repris.repris.includes("vos couleurs"), r.repris.repris.join(", "));
    });

    await essai("sur SON fond sombre, l'accent sombre d'une photo s'éclaircit jusqu'à se lire", async () => {
      // Le contraste se mesure contre le fond qui s'imprimera, le sien : la
      // photo ne lui reprend pas son papier blanc.
      const ctx = await monter();
      await habiller(ctx, { allure: { ...ALLURE_PAR_DEFAUT, fond: "#1c2b1c" } });
      const r = await photographier(ctx, {}, { fond: "#FFFFFF", accent: "#2F3B2F" });
      assert.equal(r.fond, "#1c2b1c", "la photo a touché à son fond");
      assert.ok(r.accent !== null && r.accent !== "#2f3b2f", `accent écrit : ${r.accent}`);
      assert.ok(contraste(r.accent ?? "", "#1c2b1c") >= CONTRASTE_ACCENT_MINIMAL, `${r.accent} illisible sur #1c2b1c`);
      assert.match(r.repris.reserve ?? "", /couleur d’accent est ajustée pour rester lisible/);
    });

    await essai("une photo sans couleur ne touche pas à la paire qu'il a choisie, même peu lisible", async () => {
      // Au nuancier, c'est sa décision (`accentLisible`) : une photo qui n'a
      // rien lu n'a rien à corriger.
      const ctx = await monter();
      await habiller(ctx, { allure: { ...ALLURE_PAR_DEFAUT, fond: "#1c2b1c", accent: "#2f3b2f" } });
      const r = await photographier(ctx, {}, { fond: null, accent: null });
      assert.equal(r.fond, "#1c2b1c");
      assert.equal(r.accent, "#2f3b2f");
      assert.ok(!r.repris.repris.some((x) => /couleur/.test(x)), r.repris.repris.join(", "));
      assert.match(r.repris.reserve ?? "", /couleurs n’ont pas pu être lues/);
      assert.doesNotMatch(r.repris.reserve ?? "", /ajustée/);
      // Une phrase, qui commence comme une phrase et finit par un point (la
      // planche du 16 décembre) : l'écran la met à la suite d'une autre.
      assert.match(r.repris.reserve ?? "", /^Les couleurs n’ont pas pu être lues[^.]*\.$/);
    });

    await essai("un accent trop pâle se fonce jusqu'à se lire sur SON fond, et l'écran le dit", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, {}, { fond: "#FFFFFF", accent: "#F2DC9A" });
      // Le contraste se mesure contre le fond qui s'imprimera : le sien, puisque
      // le papier ne se reprend pas.
      const sonFond = r.fond ?? ALLURE_PAR_DEFAUT.fond;
      assert.ok(r.accent !== null && r.accent !== "#f2dc9a", `accent écrit : ${r.accent}`);
      assert.ok(contraste(r.accent ?? "", sonFond) >= CONTRASTE_ACCENT_MINIMAL, `${r.accent} illisible sur ${sonFond}`);
      assert.equal(r.repris.changement.allures.reglages.devis.allure.accent, r.accent, "l'écran ne montre pas ce qui s'imprimera");
      assert.match(r.repris.reserve ?? "", /couleur d’accent est ajustée pour rester lisible/);
    });

    await essai("un accent lisible se reprend tel quel, sans un mot", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, {}, { accent: "#6E2433" });
      assert.equal(r.accent, "#6e2433");
      assert.doesNotMatch(r.repris.reserve ?? "", /accent/);
    });

    await essai("la photo de sa FACTURE ne règle que la facture : ni l'allure du devis, ni ses mentions, ni un mot dessus", async () => {
      const ctx = await monter();
      const r = await photographier(
        ctx,
        { moyens_paiement: "Virement IBAN FR76 3000 6000 0112 3456 7890 189", pied: "TVA non applicable, art. 293 B du CGI" },
        { accent: "#6E2433" },
        "facture"
      );
      assert.equal(r.accent, "#6e2433", "la facture n'a pas pris la couleur de sa photo");
      assert.equal((await relire(ctx, "devis")).allure, null, "le devis a changé d'allure");
      assert.equal(r.moyens, SES_MOYENS, "la photo de la facture a changé les moyens de paiement du devis");
      assert.equal(r.pied, SON_PIED);
      assert.ok(!r.repris.repris.includes("vos mentions"), r.repris.repris.join(", "));
      assert.doesNotMatch(r.repris.reserve ?? "", /moyens de paiement|TVA|bas de page/);
      assert.deepEqual(r.repris.changement.allures.aValider, ["facture"]);
    });

    await essai("une photo ne change rien à ce qui s'imprime avant « Valider »", async () => {
      const ctx = await monter();
      await photographier(ctx, {}, { accent: "#6E2433" });
      assert.equal((await entreprisesRepo.getEntreprise(ctx))?.docAccent, null, "l'accent de la photo est parti sans « Valider »");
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
