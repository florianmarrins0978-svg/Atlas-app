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
const reponse = (conditions: Record<string, unknown>, couleurs: CouleursLues = {}, phrases: unknown[] = [], page: Record<string, unknown> = {}) =>
  JSON.stringify({
    fond: "fond" in couleurs ? couleurs.fond : "#FFFFFF",
    accent: "accent" in couleurs ? couleurs.accent : "#2F3B2F",
    police: { empattements: false, nom: null },
    conditions: { validite_jours: 30, acompte_pourcent: null, delai_paiement_jours: null, penalites: null, ...conditions },
    phrases,
    ...page,
  });
/** Une phrase lue sous les lignes, en vert, comme celle du devis de son fournisseur. */
const sousLesLignes = (texte: string) => ({ texte, cadre: [120, 760, 880, 785], couleur: "#2E7D32", police: null, gras: false, italique: false, centree: true });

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
  const { fondDuJour, HAUTEUR_PAGE, STYLE_DU_TEXTE_DU_JOUR, TEXTES_AU_PLUS } = await import("../src/lib/places-du-papier");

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
    document: "devis" | "facture" = "devis",
    phrases: unknown[] = [],
    page: Record<string, unknown> = {},
    // La page que son téléphone a peinte : une photo A4, sauf quand il n'a pas su.
    montree: { largeur: number; hauteur: number } | null = { largeur: 1190, hauteur: 1684 }
  ) {
    reponseDuModele = reponse(conditions, couleurs, phrases, page);
    const avant = appels;
    const lu = await lireAllureDevis(IMAGE, "image/png");
    assert.equal(appels, avant + 1, "la lecture n'est pas passée par le fournisseur");
    assert.ok(lu.ok, lu.ok ? "" : lu.raison);
    const repris = await reprendreAllureLue(ctx, document, lu.allure, montree);
    const e = await entreprisesRepo.getEntreprise(ctx);
    // L'allure attend « Valider » : elle se lit là où l'écran la règle.
    const { allure, places } = await relire(ctx, document);
    return {
      repris,
      moyens: e?.moyensPaiement ?? null,
      pied: e?.textePiedDocuments ?? null,
      fond: allure?.fond ?? null,
      accent: allure?.accent ?? null,
      textes: places?.textes ?? [],
      fondDeLaPage: places?.fond ?? null,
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

    await essai("le SIRET et l'adresse d'un autre ne se posent pas sur sa page : rien de lui ne bouge", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, {}, {}, "devis", [sousLesLignes("SARL Les Jardins du Val, 12 rue des Lilas, 92000 Nanterre, SIRET 512 345 678 00021")]);
      assert.equal(r.pied, SON_PIED);
      assert.deepEqual(r.textes, []);
      assert.match(r.repris.reserve ?? "", /une phrase n’est pas reprise \(elle portait les coordonnées d’une entreprise\)/);
    });

    await essai("la mention de franchise lue sur la photo ne se pose pas : elle suit son réglage de TVA", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, {}, {}, "devis", [sousLesLignes("TVA non applicable, art. 293 B du CGI")]);
      assert.equal(r.pied, SON_PIED);
      assert.deepEqual(r.textes, []);
      assert.match(r.repris.reserve ?? "", /mention de TVA/);
    });

    // **Sa demande du 26 décembre 2026** : *« il y a également une phrase en
    // vert sous les lignes du devis. Et je pense que cette phrase-là, il faut
    // la reprendre aussi »*. Elle se pose à sa place, dans sa couleur, allumée ;
    // ses notes ne la recopient plus (sa planche validée du 27 décembre).
    await essai("sa phrase en vert se pose sous les lignes, à sa place et dans sa couleur ; ses notes ne bougent pas", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, { moyens_paiement: "Chèque ou virement" }, {}, "devis", [sousLesLignes("Merci de votre confiance")]);
      assert.equal(r.moyens, "virement, chèque");
      assert.equal(r.pied, SON_PIED, "la phrase a été recopiée dans ses notes");
      assert.equal(r.textes.length, 1);
      const [t] = r.textes;
      assert.equal(t.valeur, "Merci de votre confiance");
      assert.equal(t.couleur, "#2e7d32");
      assert.equal(t.aligne, "centre");
      assert.equal(t.visible, true);
      assert.ok(t.t > HAUTEUR_PAGE / 2 && t.t < HAUTEUR_PAGE * 0.79, `sa place, sous les lignes (t=${t.t})`);
      assert.ok(r.repris.repris.includes("vos mentions") && r.repris.repris.includes("votre phrase"), `repris : ${r.repris.repris.join(", ")}`);
      assert.doesNotMatch(r.repris.reserve ?? "", /moyens de paiement|phrase/);
      assert.equal((await entreprisesRepo.getEntreprise(ctx))?.docPlaces ?? null, null, "la phrase est sur le papier avant « Valider »");
    });

    await essai("ses textes restent ; une phrase qu'il a déjà, même retirée, ne revient pas ni ne se rallume", async () => {
      const ctx = await monter();
      await habiller(ctx, {
        places: {
          textes: [
            { ...STYLE_DU_TEXTE_DU_JOUR, valeur: "Paysagiste depuis 1998", x: 40, t: 40, a: 0, visible: true },
            { ...STYLE_DU_TEXTE_DU_JOUR, valeur: "Merci  de votre confiance", x: 40, t: 600, a: 0, visible: false },
          ],
        },
      });
      const r = await photographier(ctx, {}, {}, "devis", [sousLesLignes("merci de votre confiance"), sousLesLignes("Pensez à l'arrosage")]);
      assert.deepEqual(
        r.textes.map((t) => [t.valeur, t.visible]),
        [
          ["Paysagiste depuis 1998", true],
          ["Merci  de votre confiance", false],
          ["Pensez à l'arrosage", true],
        ]
      );
      assert.ok(r.repris.repris.includes("votre phrase"), r.repris.repris.join(", "));
    });

    // Sa planche « Supprimer un texte » (27 décembre 2026) : supprimée, une
    // phrase attend « Remettre » jusqu'à « Valider ». Reposée par une seconde
    // photo, elle sortirait en double de sa ligne barrée.
    await essai("une phrase qu'il a supprimée ne revient pas d'une photo ; son « Remettre » reste", async () => {
      const ctx = await monter();
      const { reglerUnDocument } = await import("../src/server/repositories/allures-documents");
      const otee = { ...STYLE_DU_TEXTE_DU_JOUR, valeur: "Pensez à l'arrosage", x: 40, t: 600, a: 0, visible: true };
      await reglerUnDocument(ctx, "devis", (r) => ({ ...r, places: { supprimes: [{ rang: 0, texte: otee }] } }));
      const r = await photographier(ctx, {}, {}, "devis", [sousLesLignes("pensez a l'arrosage !"), sousLesLignes("À bientôt")]);
      assert.deepEqual(r.textes.map((t) => t.valeur), ["À bientôt"], "la phrase supprimée est revenue de la photo");
      assert.deepEqual((await relire(ctx)).places?.supprimes, [{ rang: 0, texte: otee }], "la photo a perdu son « Remettre »");
    });

    // Une photo d'avant le 27 décembre 2026 rangeait sa phrase dans son bas de
    // page : la poser aussi sur la page l'imprimerait deux fois.
    await essai("une phrase que son bas de page imprime déjà ne se pose pas une seconde fois", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, {}, {}, "devis", [sousLesLignes(`${SON_PIED}.`), sousLesLignes("Pensez à l'arrosage")]);
      assert.deepEqual(r.textes.map((t) => t.valeur), ["Pensez à l'arrosage"]);
      assert.equal(r.pied, SON_PIED);
    });

    await essai("une phrase au milieu de la page remonte dans l'en-tête, et l'écran le dit", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, {}, {}, "devis", [{ ...sousLesLignes("Votre jardin, notre métier"), cadre: [200, 440, 800, 460] }]);
      assert.equal(r.textes.length, 1);
      assert.ok(r.textes[0].t <= 240 + 1e-6, `t=${r.textes[0].t}`);
      assert.match(r.repris.reserve ?? "", /une phrase a changé de place/);
    });

    await essai("une page déjà pleine de ses textes : les phrases lues ne se posent pas, et c'est dit", async () => {
      const ctx = await monter();
      const siens = Array.from({ length: TEXTES_AU_PLUS }, (_, i) => ({ ...STYLE_DU_TEXTE_DU_JOUR, valeur: `Le sien ${i + 1}`, x: 40, t: 40 + i * 20, a: 0, visible: true }));
      await habiller(ctx, { places: { textes: siens } });
      const r = await photographier(ctx, {}, {}, "devis", [sousLesLignes("Pensez à l'arrosage"), sousLesLignes("À bientôt")]);
      assert.deepEqual(r.textes.map((t) => t.valeur), siens.map((t) => t.valeur));
      assert.ok(!r.repris.repris.some((x) => /phrase/.test(x)), r.repris.repris.join(", "));
      assert.match(r.repris.reserve ?? "", /2 phrases ne sont pas reprises \(vos textes occupent déjà la page/);
    });

    // Sa planche validée le 27 décembre 2026 : « quand la photo n'en a pas, la
    // reprise propose la page sans fond » ; sa réponse : « 2 oui ».
    await essai("une page sans fond éteint le sien dans le brouillon, sans logo pris, à sa place, et l'écran le dit", async () => {
      const ctx = await monter();
      const sien = { ...fondDuJour(2, false), x: 130, pages: { document: true, conditions: true, retractation: false } };
      await habiller(ctx, { places: { fond: sien } });
      const r = await photographier(ctx, {}, {}, "devis", [], { fond_de_page: { present: false, cadre: null, meme_dessin_que_logo: null } });
      assert.deepEqual(r.fondDeLaPage, { ...sien, visible: false }, "son fond n'est pas éteint à sa place");
      assert.ok(r.repris.repris.includes("la page sans fond"), r.repris.repris.join(", "));
      const muette = await monter();
      await habiller(muette, { places: { fond: sien } });
      const m = await photographier(muette, {}, {}, "devis", []);
      assert.deepEqual(m.fondDeLaPage, sien, "une photo qui ne dit rien du fond l'a éteint");
      assert.ok(!m.repris.repris.includes("la page sans fond"), m.repris.repris.join(", "));
      const eteint = await monter();
      await habiller(eteint, { places: { fond: { ...sien, visible: false } } });
      const e = await photographier(eteint, {}, {}, "devis", [], { fond_de_page: { present: false } });
      assert.ok(!e.repris.repris.includes("la page sans fond"), "un fond déjà éteint n'a rien perdu");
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
        { moyens_paiement: "Virement IBAN FR76 3000 6000 0112 3456 7890 189" },
        { accent: "#6E2433" },
        "facture",
        [sousLesLignes("Merci de votre confiance"), sousLesLignes("TVA non applicable, art. 293 B du CGI")]
      );
      assert.equal(r.accent, "#6e2433", "la facture n'a pas pris la couleur de sa photo");
      const devis = await relire(ctx, "devis");
      assert.equal(devis.allure, null, "le devis a changé d'allure");
      assert.equal(devis.places, null, "la phrase de la facture s'est posée sur le devis");
      assert.deepEqual(r.textes.map((t) => t.valeur), ["Merci de votre confiance"], "la phrase n'est pas sur la facture");
      assert.equal(r.moyens, SES_MOYENS, "la photo de la facture a changé les moyens de paiement du devis");
      assert.equal(r.pied, SON_PIED);
      assert.ok(!r.repris.repris.includes("vos mentions"), r.repris.repris.join(", "));
      assert.doesNotMatch(r.repris.reserve ?? "", /moyens de paiement/);
      // La phrase se poserait sur la facture : son refus se dit, comme sur le devis.
      assert.match(r.repris.reserve ?? "", /mention de TVA n’est pas reprise/);
      assert.deepEqual(r.repris.changement.allures.aValider, ["facture"]);
    });

    // ── Son devis en tableau (sa planche du 27 décembre 2026) ──
    const SON_TABLEAU = {
      tableau: {
        cases: [{ titre: "N° devis", largeur: 150 }, { titre: "Date", largeur: 120 }],
        lignes: [{ titre: "Réf", largeur: 100 }, { titre: "Désignation", largeur: 500 }, { titre: "Qté", largeur: 80 }, { titre: "Montant H", largeur: 160 }],
        totaux: [{ titre: "Total HT", largeur: 110 }, { titre: "NET A PAYER", largeur: 150 }],
        // Où le modèle voit chaque partie, en millièmes ; sa page n'a pas de case TVA.
        cadres: { cases: [60, 200, 550, 260], lignes: [60, 340, 940, 620], tva: null, totaux: [560, 660, 940, 740] },
      },
    };
    /** Les cadres que l'écran pose sur sa photo, nom et place, en part de la page. */
    const cadresDe = (r: Awaited<ReturnType<typeof photographier>>) => r.repris.cadres.map((c) => [c.nom, c.cadre.map((v) => Math.round(v * 1000))]);
    const CADRES_DU_TABLEAU = [
      ["2 cases", [60, 200, 550, 260]],
      ["4 colonnes", [60, 340, 940, 620]],
      ["2 totaux", [560, 660, 940, 740]],
    ];
    const sesReglagesDe = async (ctx: Awaited<ReturnType<typeof monter>>, document: "devis" | "facture") =>
      (await import("../src/server/repositories/allures-documents")).sesReglages(ctx, document);

    await essai("son devis en tableau devient la forme de son devis, en brouillon, ses intitulés tels qu'écrits ; l'écran dit « votre tableau »", async () => {
      const ctx = await monter();
      const r = await photographier(ctx, {}, {}, "devis", [], SON_TABLEAU);
      const forme = (await sesReglagesDe(ctx, "devis")).forme;
      assert.ok(forme, "son tableau ne s'est pas rangé");
      assert.deepEqual(forme.lignes.colonnes.map((c) => c.titre).slice(0, 4), ["Réf", "Désignation", "Qté", "Montant H"]);
      // Chaque partie se nomme sur son cadre : « Repris » ne le redit pas.
      assert.ok(r.repris.repris.includes("votre tableau"), r.repris.repris.join(", "));
      // Compté sur son devis, comme l'étape « Lu » de sa planche : la validité,
      // le prix unitaire et la TVA que l'appli ajoute n'ont pas été lus.
      assert.deepEqual(cadresDe(r), CADRES_DU_TABLEAU);
      assert.deepEqual(r.repris.changement.allures.aValider, ["devis"], "la forme s'imprime avant « Valider »");
    });

    await essai("en franchise de TVA, son tableau lu ne prend ni colonne ni total de TVA ; assujetti, le total de TVA s'y ajoute", async () => {
      const donnees = (p: { colonnes: { donnee: string | null }[] }) => p.colonnes.map((c) => c.donnee);
      const franchise = await monter();
      await entreprisesRepo.mettreAJourEntreprise(franchise, { regimeTva: "franchise" });
      const r = await photographier(franchise, {}, {}, "devis", [], SON_TABLEAU);
      const sienne = (await sesReglagesDe(franchise, "devis")).forme;
      assert.ok(sienne);
      assert.deepEqual(donnees(sienne.totaux), ["ht", "ttc"], "un total de TVA s'ajoute en franchise");
      assert.ok(!donnees(sienne.lignes).some((d) => d === "tva" || d === "ttc"), JSON.stringify(donnees(sienne.lignes)));
      assert.equal(sienne.tva.retiree, true);
      assert.ok(r.repris.repris.includes("votre tableau"), r.repris.repris.join(", "));
      assert.deepEqual(cadresDe(r), CADRES_DU_TABLEAU, "le total de TVA que l'appli n'ajoute pas a changé le compte de ce qu'il a lu");
      const assujetti = await monter();
      await photographier(assujetti, {}, {}, "devis", [], SON_TABLEAU);
      // Ajouté après les siens, à la largeur que la page lui laisse.
      assert.deepEqual(donnees((await sesReglagesDe(assujetti, "devis")).forme!.totaux), ["ht", "ttc", "tva"]);
    });

    // Sa réponse du 28 décembre 2026 (*« Pour la facture faut mettre à la fois
    // la A et la B »*) : la photo de sa facture lui donne son tableau à elle.
    await essai("un devis sans tableau ne touche pas à la forme qu'il a ; la photo de sa facture lui donne son tableau, à ses cases, encadré", async () => {
      const ctx = await monter();
      await photographier(ctx, {}, {}, "devis", [], SON_TABLEAU);
      const avant = (await sesReglagesDe(ctx, "devis")).forme;
      await photographier(ctx, {}, {}, "devis");
      assert.deepEqual((await sesReglagesDe(ctx, "devis")).forme, avant, "une photo sans tableau a retiré son tableau");
      const f = await photographier(ctx, {}, {}, "facture", [], SON_TABLEAU);
      const sienne = (await sesReglagesDe(ctx, "facture")).forme;
      assert.ok(sienne, "la photo de sa facture ne lui a pas donné son tableau");
      assert.equal((await sesReglagesDe(ctx, "facture")).formeDuDevis, false, "son tableau lu suit encore celui du devis");
      assert.deepEqual(sienne.lignes.colonnes.map((c) => c.titre).slice(0, 4), ["Réf", "Désignation", "Qté", "Montant H"], "ses intitulés ne sont pas ceux de sa photo");
      // Ce qu'une facture doit porter s'ajoute, à ses cases : son numéro et sa date.
      for (const d of ["numero", "date"]) assert.ok(sienne.cases.colonnes.some((c) => c.donnee === d), `la case ${d} manque à la facture`);
      assert.ok(sienne.totaux.colonnes.some((c) => c.donnee === "net"), "le net à payer manque à la facture");
      assert.deepEqual((await sesReglagesDe(ctx, "devis")).forme, avant, "la photo de la facture a changé le tableau du devis");
      assert.doesNotMatch(f.repris.reserve ?? "", /tableau/, "la photo de sa facture dit encore qu'elle ne reprend pas le tableau");
      assert.ok(f.repris.repris.includes("votre tableau"), f.repris.repris.join(", "));
      assert.deepEqual(cadresDe(f), CADRES_DU_TABLEAU, "la photo de sa facture n'encadre pas son tableau repris");
      assert.deepEqual(f.repris.changement.allures.aValider.slice().sort(), ["devis", "facture"]);
    });

    await essai("sa photo encadre ce qui a été lu et repris, rien d'autre : un cadre illisible ou sans sa partie ne se pose pas", async () => {
      const ctx = await monter();
      const tout = await photographier(ctx, {}, {}, "devis", [sousLesLignes("Merci de votre confiance")], {
        ...SON_TABLEAU,
        logo: { etat: "logo", cadre: [600, 0, 940, 160] },
      });
      assert.deepEqual(cadresDe(tout), [["Logo", [600, 0, 940, 160]], ["Phrase", [120, 760, 880, 785]], ...CADRES_DU_TABLEAU]);
      // Chaque nom de son côté libre : le logo touche le haut de la page ; les
      // totaux ont les colonnes au-dessus et la phrase dessous, leur nom passe à gauche.
      assert.deepEqual(tout.repris.cadres.map((c) => c.cote), ["bas", "haut", "haut", "haut", "gauche"]);

      const tableau = SON_TABLEAU.tableau;
      const abime = await photographier(ctx, {}, {}, "devis", [], {
        tableau: { ...tableau, cadres: { cases: [60, 200, 550], lignes: [940, 340, 60, 620], tva: [60, 660, 500, 740], totaux: "en bas" } },
      });
      assert.deepEqual(cadresDe(abime), [], "un cadre à trois nombres, retourné, d'une partie non lue ou fait de mots s'est posé");
      // Sans cadre, ce qu'il a lu se dit dans « Repris » : il ne le perd pas.
      assert.ok(abime.repris.repris.includes("votre tableau (2 cases, 4 colonnes, 2 totaux)"), abime.repris.repris.join(", "));

      const muet = await photographier(ctx, {}, {}, "devis", [], { tableau: { cases: tableau.cases, lignes: tableau.lignes, totaux: tableau.totaux } });
      assert.deepEqual(cadresDe(muet), [], "une lecture sans cadres en a inventé");
      assert.ok(muet.repris.repris.includes("votre tableau (2 cases, 4 colonnes, 2 totaux)"), muet.repris.repris.join(", "));

      // Une partie sans son cadre se nomme dans « Repris », les autres sur le leur.
      const enPartie = await photographier(ctx, {}, {}, "devis", [], {
        tableau: { ...tableau, cadres: { ...tableau.cadres, totaux: null } },
      });
      assert.deepEqual(cadresDe(enPartie), CADRES_DU_TABLEAU.slice(0, 2));
      assert.ok(enPartie.repris.repris.includes("votre tableau (2 totaux)"), enPartie.repris.repris.join(", "));

      // Un téléphone qui n'a pas su peindre sa page : rien ne s'encadre, tout se dit.
      const sansPage = await photographier(ctx, {}, {}, "devis", [sousLesLignes("Merci de votre confiance")], { ...SON_TABLEAU, logo: { etat: "logo", cadre: [600, 0, 940, 160] } }, null);
      assert.deepEqual(cadresDe(sansPage), [], "des cadres se posent sur une page que son téléphone ne montre pas");
      assert.ok(sansPage.repris.repris.includes("votre tableau (2 cases, 4 colonnes, 2 totaux)"), sansPage.repris.repris.join(", "));
    });

    await essai("une phrase que sa page pleine refuse ne s'encadre pas ; celle qu'elle prend, si", async () => {
      const ctx = await monter();
      await photographier(ctx, {}, {}, "devis", ["Une", "Deux", "Trois", "Quatre", "Cinq"].map(sousLesLignes));
      const ailleurs = (texte: string, h: number) => ({ ...sousLesLignes(texte), cadre: [120, h, 880, h + 25] });
      const r = await photographier(ctx, {}, {}, "devis", [ailleurs("Six", 100), ailleurs("Sept", 300)]);
      assert.equal(r.textes.length, 6, "sa page ne porte pas six textes");
      assert.match(r.repris.reserve ?? "", /vos textes occupent déjà la page, 6 au plus/, r.repris.reserve ?? "");
      assert.deepEqual(cadresDe(r), [["Phrase", [120, 100, 880, 125]]], "la phrase refusée est encadrée comme reprise");
    });

    await essai("une photo ne change rien à ce qui s'imprime avant « Valider »", async () => {
      const ctx = await monter();
      await photographier(ctx, {}, { accent: "#6E2433" });
      assert.equal((await entreprisesRepo.getEntreprise(ctx))?.docAccent, null, "l'accent de la photo est parti sans « Valider »");
    });

    await essai("une entreprise voisine ne voit rien bouger chez elle", async () => {
      const a = await monter();
      const b = await monter();
      await photographier(a, { moyens_paiement: "Virement bancaire" }, {}, "devis", [sousLesLignes("À bientôt")]);
      const chezB = await entreprisesRepo.getEntreprise(b);
      assert.equal(chezB?.moyensPaiement, SES_MOYENS);
      assert.equal(chezB?.textePiedDocuments, SON_PIED);
      assert.equal((await relire(b, "devis")).places, null, "la phrase de A est chez B");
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
