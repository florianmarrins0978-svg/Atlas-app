import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { Pool } from "pg";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { adresseDeLaVisionneuse } from "../src/lib/visionneuse-pdf";

/**
 * LE PAPIER, DU DEVIS À LA FACTURE — sa planche du 14 septembre 2026, par SON
 * chemin (`CLAUDE.md` §5 quater) : le devis a tous les boutons qui mènent à la
 * planche, la facture aussi, et le papier qui sort est celui qu'il a validé.
 *
 *   · devis : « Titre (optionnel) », « + Main d'œuvre », « + Remise »,
 *     « + Ajouter un acompte », la colonne Unité — tout y est ;
 *   · facture : le titre recopié, « + Main d'œuvre », « Acompte 30 % » qui
 *     arrive décoché et se coche par son rond avec le montant du devis (sa
 *     demande du 17 décembre 2026), le moyen à choisir, le numéro du chèque,
 *     « Facture acquittée » qui met le net à zéro ;
 *   · le PDF se regarde dans la visionneuse, et il est capturé — c'est la
 *     capture qui se compare à la planche, pas un vert.
 */

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;
const CAPTURES = process.env.CAPTURES_E2E ?? "/tmp/captures-atlas";

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

// Les montants portent une espace fine (U+202F) et une insécable (U+00A0) : on les ramène à l'espace.
const lisible = (t: string) => t.replace(/[  ]/g, " ");

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 900 } });
  const page = await contexte.newPage();
  mkdirSync(CAPTURES, { recursive: true });

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

  // Le réglage de l'acompte, pour que le devis en pose un d'office.
  const { rows: demo } = await pool.query(
    `SELECT m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  assert.ok(demo[0]?.entreprise_id, "le compte de démonstration est absent : la base n'est pas amorcée");
  const entrepriseId: string = demo[0].entreprise_id;
  const { rows: avant } = await pool.query(`SELECT acompte_pourcent FROM entreprises WHERE id = $1`, [entrepriseId]);
  await pool.query(`UPDATE entreprises SET acompte_pourcent = 30 WHERE id = $1`, [entrepriseId]);

  try {
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `Mme Grospiron ${Date.now()}`);
    await page.fill('input[placeholder="06 12 34 56 78"]', "06 98 76 54 32");
    const url = `${BASE}/chantiers/${await creerPuisFiche(page)}`;
    const chantierId = url.split("/").pop()!;

    // Trois lignes par l'écran du devis — comme lui —, puis leur quantité et
    // leur unité posées en base : le devis se régénère depuis les prix.
    await page.goto(`${url}/devis-complet`, { waitUntil: "networkidle" });
    for (const [rang, [libelle, prix]] of [
      ["Terrassement et préparation du sol", "380"],
      ["Fourniture de gazon en rouleau", "780"],
      ["Bordures acier corten", "432"],
    ].entries()) {
      const zones = page.locator('[role="textbox"][aria-label*="escription"]');
      // La feuille s'ouvre déjà avec sa PREMIÈRE ligne (20 septembre 2026) :
      // on n'ajoute que celles qui manquent.
      if ((await zones.count()) <= rang) await page.click('button:has-text("Ajouter une ligne")');
      for (const essai of [1, 2, 3, 4, 5]) {
        if ((await zones.count()) > rang) break;
        await page.waitForTimeout(essai * 300);
      }
      await zones.nth(rang).fill(libelle);
      // Un clic AVANT de remplir : le champ replace le curseur au bout et défait
      // le tout-sélectionner de fill() (`ChampsDuDevis.tsx`, « auBout »).
      const champPrix = page.locator('input[aria-label*="Prix unitaire"]').nth(rang);
      await champPrix.click();
      await champPrix.fill(prix);
      await page.keyboard.press("Tab");
      await page.waitForTimeout(400);
    }
    await pool.query(
      `UPDATE lignes_prix SET quantite = CASE libelle WHEN 'Fourniture de gazon en rouleau' THEN 120 WHEN 'Bordures acier corten' THEN 24 ELSE 1 END,
         prix_unitaire = CASE libelle WHEN 'Fourniture de gazon en rouleau' THEN 6.50 WHEN 'Bordures acier corten' THEN 18 ELSE 380 END,
         unite = CASE libelle WHEN 'Fourniture de gazon en rouleau' THEN 'm²' WHEN 'Bordures acier corten' THEN 'ml' ELSE 'forfait' END,
         main_doeuvre = (libelle = 'Terrassement et préparation du sol')
       WHERE chantier_id = $1`,
      [chantierId]
    );

    await page.goto(`${url}/devis-complet`, { waitUntil: "networkidle" });

    await cas("le devis a tous les boutons qui mènent à la planche : titre, main d'œuvre, remise, acompte, unité", async () => {
      assert.equal(await page.locator('[data-atlas="titre-devis"]').count(), 1, "le champ « Titre (optionnel) » manque");
      assert.equal(await page.locator('[data-atlas="titre-devis"]').getAttribute("placeholder"), "Titre (optionnel)");
      assert.equal(await page.locator('[data-atlas="poser-main-doeuvre"]').count(), 1, "« + Main d’œuvre » manque");
      assert.equal(await page.locator('[data-atlas="poser-prix-accorde"]').count(), 1, "« + Remise » manque");
      assert.ok((await page.locator('[data-atlas="taux-acompte"]').count()) >= 1, "l'acompte d'office manque");
      assert.ok((await page.locator('input[aria-label^="Unité"]').count()) >= 1, "la colonne Unité manque au devis");
    });

    // **« dont main d'œuvre HT » ne se tape plus sur le devis** — sa réponse A
    // du 13 octobre 2026 : c'est la somme des lignes de main d'œuvre. Le
    // terrassement en est une (posé en base ci-dessus) : 380 €, et les totaux
    // de toute la suite ne bougent pas. Le geste lui-même est éprouvé par
    // `test-planche-b-devis-e2e`.
    await cas("le titre tapé sur le devis part en base, et « dont » suit sa ligne de main d'œuvre", async () => {
      const titre = page.locator('[data-atlas="titre-devis"]');
      await titre.fill("Aménagement du jardin");
      await page.keyboard.press("Tab");
      let lu: { titre: string | null; mo: string | null } | undefined;
      for (const essai of [0, 1, 2, 3, 4, 5]) {
        if (essai > 0) await new Promise((r) => setTimeout(r, essai * 500));
        const { rows } = await pool.query(`SELECT titre, main_doeuvre_ht AS mo FROM devis WHERE chantier_id = $1 ORDER BY numero_version DESC LIMIT 1`, [chantierId]);
        lu = rows[0];
        if (lu?.titre === "Aménagement du jardin" && lu?.mo === "380.00") break;
      }
      assert.deepEqual(lu, { titre: "Aménagement du jardin", mo: "380.00" });
      await page.screenshot({ path: `${CAPTURES}/papier-devis-ecran.png`, fullPage: true });
    });

    // Le devis part chez le client — c'est ce qui autorise la facture.
    await page.goto(`${url}/devis-complet`, { waitUntil: "networkidle" });
    await page.click("text=Choisir la date");
    await page.waitForSelector('[data-atlas="invite-dates"]', { timeout: 10_000 });
    await page.getByRole("button", { name: "Envoyer le devis" }).click();
    await page.waitForURL(`${BASE}/`, { timeout: 15_000 });
    await pool.query("UPDATE chantiers SET date_planifiee = CURRENT_DATE - 3 WHERE id = $1", [chantierId]);

    await page.goto(`${url}/facture`, { waitUntil: "networkidle" });
    await page.click("text=Créer la facture");
    await page.waitForSelector('[data-atlas="reglements-recus"]', { timeout: 20_000 });

    // ─── CE QUI A CHANGÉ DE PAGE LE 21 SEPTEMBRE 2026 ────────────────────
    // Sa correction : « + Main d'œuvre », « + Règlement reçu » et
    // l'interrupteur « Facture acquittée » vivent là où il REMPLIT la facture.
    // La page de la facture, elle, les LIT. La règle éprouvée ici n'a pas
    // bougé d'un pouce — un règlement se pose, prend son nom, le net suit,
    // l'acquittement le met à zéro —, c'est le CHEMIN du patron qui change
    // (`CLAUDE.md` §5 bis : on adapte le contrôle, on ne remet pas l'écran).
    await cas("la facture LIT le titre, la main d'œuvre et le net — elle ne les saisit plus", async () => {
      assert.equal(await page.locator('[data-atlas="titre-facture"]').inputValue(), "Aménagement du jardin");
      // **Un montant LU, plus une case figée** — sa planche du 2 novembre 2026
      // relevait « 380 € » sans ses centimes : la facture écrit la main d'œuvre
      // comme tous ses montants. La règle reste : c'est bien 380 € qui arrive.
      const mainDoeuvre = lisible(await page.locator('[data-atlas="montant-main-doeuvre"]').innerText());
      assert.ok(mainDoeuvre.includes("380,00 €"), `la main d'œuvre se lit « ${mainDoeuvre} »`);
      assert.equal(await page.locator('[data-atlas="poser-main-doeuvre"]').count(), 0, "« + Main d’œuvre » est resté sur la facture");
      assert.equal(await page.locator('[data-atlas="poser-reglement"]').count(), 0, "« + Règlement reçu » est resté sur la facture");
      const net = lisible(await page.locator('[data-atlas="net-a-payer"]').innerText());
      assert.ok(net.includes("1 910,40"), `le net à payer devrait être le TTC entier : ${net}`);
    });

    // ─── L'INTERRUPTEUR EST SUR LA PAGE OÙ LE MÈNE « À FACTURER » ──────────
    // Sa correction du 22 septembre 2026 : *« depuis terminé, à facturer […]
    // il doit y avoir sous net à payer un bouton on off facture acquitté.
    // J'ai essayé de cliquer dessus depuis la facture mais impossible »*.
    // Il était parti la veille sur la seule feuille où il remplit ; la page
    // que « À facturer » ouvre est celle où il regarde avant d'envoyer, et
    // c'est là qu'il l'a cherché. Il revient — SOUS le net, sa place à lui —
    // et il ne s'offre que sur un BROUILLON : une facture arrêtée ne se
    // solde plus d'un doigt, ses règlements se notent depuis Terminés.
    await cas("« Facture acquittée » s'offre sur la page de la facture, SOUS le net à payer", async () => {
      assert.equal(await page.locator('[data-atlas="facture-acquittee"]').count(), 1, "l'interrupteur manque sur la facture");
      const ordre = await page.evaluate(() => {
        const net = document.querySelector('[data-atlas="net-a-payer"]');
        const inter = document.querySelector('[data-atlas="facture-acquittee"]');
        if (!net || !inter) return "absent";
        // `DOCUMENT_POSITION_FOLLOWING` : l'interrupteur vient APRÈS le net.
        return net.compareDocumentPosition(inter) & Node.DOCUMENT_POSITION_FOLLOWING ? "sous" : "au-dessus";
      });
      assert.equal(ordre, "sous", "l'interrupteur n'est pas sous le net à payer");
    });

    await cas("et il marche depuis la facture : le net tombe à zéro, le tampon paraît", async () => {
      await page.click('[data-atlas="facture-acquittee"]');
      // Le moyen se touche, avant l'envoi aussi (sa réponse du 20 décembre 2026).
      await page.locator('[data-atlas="feuille-du-moyen"] [data-atlas="tuile-moyen"][data-moyen="cheque"]').click();
      await page.locator('[data-atlas="feuille-du-moyen"]').waitFor({ state: "detached", timeout: 15_000 });
      await page.waitForTimeout(900);
      assert.equal(lisible(await page.locator('[data-atlas="net-a-payer"]').innerText()), lisible("0,00 €"));
      assert.equal(await page.locator('[data-atlas="acquittee"]').count(), 1, "le tampon doré manque");
      await page.click('[data-atlas="facture-acquittee"]');
      await page.waitForTimeout(900);
      const net = lisible(await page.locator('[data-atlas="net-a-payer"]').innerText());
      assert.ok(net.includes("1 910,40"), `l'éteindre ne rend pas le net : ${net}`);
    });

    // ─── L'ACOMPTE ARRIVE DÉCOCHÉ — sa demande du 17 décembre 2026 ─────────
    // « + Règlement reçu » posait « Acompte 30 % » comme reçu dès l'appui, et
    // c'était sa capture. L'acompte du devis se coche désormais par son rond,
    // le moyen touché sur une feuille (la A de sa planche). La règle éprouvée
    // ici ne change pas : ce que le devis prévoyait, le net qui suit, le moyen
    // et le numéro qui se corrigent là où il remplit. Le geste complet a sa
    // suite (`test-acompte-coche-e2e.ts`).
    await cas("« Acompte 30 % » arrive décoché sur la facture ; son rond le coche avec ce que le devis prévoyait", async () => {
      const rond = page.locator('[data-atlas="acompte-a-cocher"] [data-atlas="rond-acompte"]');
      assert.equal(await rond.count(), 1, "l'acompte du devis ne se propose pas décoché");
      await rond.click();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { timeout: 10_000 });
      await page.click('[data-atlas="tuile-moyen"][data-moyen="cheque"]');
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { state: "detached", timeout: 15_000 });
      const net = lisible(await page.locator('[data-atlas="net-a-payer"]').innerText());
      assert.ok(net.includes("1 337,28"), `le net ne déduit pas l'acompte : ${net}`);
    });

    await cas("là où il remplit, l'acompte coché se lit et se corrige : chèque en tête, sa case pour le numéro", async () => {
      // La feuille où il remplit : c'est là que les gestes vivent désormais.
      await page.click('[data-atlas="ajouter-travaux-supplementaires"]');
      // La page de la facture montre aussi le règlement coché, en lecture :
      // seule la feuille a sa date à corriger.
      await page.waitForSelector('[data-atlas="date-reglement"]', { timeout: 20_000 });
      assert.equal(await page.locator('[data-atlas="nom-acompte"]').first().inputValue(), "Acompte 30 %");
      assert.equal(await page.locator('[data-atlas="moyen-reglement"]').first().inputValue(), "cheque");
      assert.equal(await page.locator('[data-atlas="numero-cheque"]').count(), 1, "un chèque a sa case pour le numéro");
      assert.equal(await page.locator('[data-atlas="montant-reglement"]').first().inputValue(), "573,12");
    });

    // ─── « ACOMPTE 30 % » SE LIT EN ENTIER, SUR LES DEUX PAGES ──────────────
    // Sa capture du 9 décembre 2026 : *« l'acompte de 30 %, le pourcentage il
    // est coupé »*. La colonne fait 92 px et le mot en demande davantage : sur
    // la feuille, le champ d'une ligne rognait le « % » ; sur la facture, le
    // « % » partait seul à la ligne. Une boîte de zéro pixel ne conclut rien
    // (`CLAUDE.md` §5).
    await cas("« Acompte 30 % » n'est pas rogné sur la feuille où il remplit", async () => {
      const mesure = await page.locator('[data-atlas="nom-acompte"]').first().evaluate((e) => ({
        sw: e.scrollWidth,
        cw: e.clientWidth,
        sh: e.scrollHeight,
        ch: e.clientHeight,
      }));
      assert.ok(mesure.cw > 0 && mesure.ch > 0, `le champ n'a pas de taille : ${JSON.stringify(mesure)}`);
      assert.ok(mesure.sw <= mesure.cw && mesure.sh <= mesure.ch + 1, `le mot déborde de son champ : ${JSON.stringify(mesure)}`);
    });

    await cas("sur la facture, le « % » ne part jamais seul à la ligne", async () => {
      await page.click('[data-atlas="revenir-a-la-facture"]');
      await page.waitForSelector('[data-atlas="voir-facture"]', { timeout: 20_000 });
      // Rouge ou vert, on revient à la feuille : les cas suivants y écrivent.
      try {
        const lignes = await page.locator('[data-atlas="nom-acompte"]').first().evaluate((e) => {
          // Sans fonction nommée dedans : `tsx` y glisserait un `__name` que
          // la page ne connaît pas.
          const texte = e.firstChild;
          const t = texte?.textContent ?? "";
          if (!texte || !t) return null;
          const hauts = [t.indexOf("3"), t.indexOf("%")].map((debut) => {
            const r = document.createRange();
            r.setStart(texte, debut);
            r.setEnd(texte, debut + 1);
            const boite = r.getBoundingClientRect();
            return boite.height > 0 ? Math.round(boite.top) : null;
          });
          return { texte: t, chiffre: hauts[0], signe: hauts[1] };
        });
        assert.ok(lignes && lignes.chiffre !== null && lignes.signe !== null, `rien à mesurer : ${JSON.stringify(lignes)}`);
        assert.equal(lignes.signe, lignes.chiffre, `« ${lignes.texte} » : le « % » est sur une autre ligne que son chiffre`);
      } finally {
        await page.click('[data-atlas="ajouter-travaux-supplementaires"]');
        await page.waitForSelector('[data-atlas="reglement-recu"]', { timeout: 20_000 });
      }
    });

    await cas("le numéro du chèque part en base ; un virement n'a pas de numéro", async () => {
      const numero = page.locator('[data-atlas="numero-cheque"]').first();
      await numero.fill("1806028");
      await page.keyboard.press("Tab");
      await page.waitForTimeout(600);
      const { rows } = await pool.query(
        `SELECT p.numero, p.moyen FROM paiements_facture p JOIN factures f ON f.id = p.facture_id WHERE f.chantier_id = $1`,
        [chantierId]
      );
      assert.deepEqual(rows, [{ numero: "1806028", moyen: "cheque" }]);
      await page.locator('[data-atlas="moyen-reglement"]').first().selectOption("virement");
      await page.waitForTimeout(600);
      assert.equal(await page.locator('[data-atlas="numero-cheque"]').count(), 0, "un virement garde une case de numéro");
      await page.screenshot({ path: `${CAPTURES}/papier-facture-ecran.png`, fullPage: true });
    });

    await cas("le moyen, la date et le montant changés d'affilée sont tous gardés", async () => {
      // Vu le 22 novembre 2026 : changés sans attendre, seul le dernier restait
      // (« Virement » revenait à « Chèque »). Chaque champ renvoyait la ligne
      // telle que l'écran l'avait reçue, et le second écrasait le premier. Sur un
      // chantier mal couvert, ce temps-là est celui de sa main.
      const lire = async () =>
        (
          await pool.query(
            `SELECT p.moyen, p.date_paiement::text AS date, p.montant::text AS montant FROM paiements_facture p
             JOIN factures f ON f.id = p.facture_id WHERE f.chantier_id = $1 ORDER BY p.date_paiement, p.created_at`,
            [chantierId]
          )
        ).rows[0] as { moyen: string; date: string; montant: string };
      const avant = await lire();
      await page.locator('[data-atlas="moyen-reglement"]').first().selectOption("carte");
      await page.locator('[data-atlas="date-reglement"]').first().fill("2026-09-05");
      await page.locator('[data-atlas="montant-reglement"]').first().fill("500");
      await page.keyboard.press("Tab");
      // Le dernier enregistrement arrivé, la ligne se relit en base.
      const fin = Date.now() + 10_000;
      while ((await lire()).montant !== "500.00" && Date.now() < fin) await page.waitForTimeout(200);
      await page.waitForLoadState("networkidle");
      assert.deepEqual(await lire(), { moyen: "carte", date: "2026-09-05", montant: "500.00" }, "un champ changé d'affilée a été perdu");
      // La ligne d'avant revient, un champ à la fois : les cas suivants la lisent.
      await page.locator('[data-atlas="montant-reglement"]').first().fill(avant.montant.replace(".", ","));
      await page.keyboard.press("Tab");
      await page.locator('[data-atlas="moyen-reglement"]').first().selectOption(avant.moyen);
      await page.locator('[data-atlas="date-reglement"]').first().fill(avant.date);
      const fin2 = Date.now() + 10_000;
      while (JSON.stringify(await lire()) !== JSON.stringify(avant) && Date.now() < fin2) await page.waitForTimeout(200);
      assert.deepEqual(await lire(), avant, "la ligne d'avant n'est pas revenue");
    });

    await cas("un règlement noté d'avant sans son moyen le dit, au lieu de montrer « Chèque »", async () => {
      const { rows } = await pool.query(`SELECT p.moyen FROM paiements_facture p JOIN factures f ON f.id = p.facture_id WHERE f.chantier_id = $1`, [chantierId]);
      assert.equal(rows.length, 1, "la remise en état suppose un seul règlement");
      // Le journal des paiements n'écrit que sous le contexte de l'entreprise.
      const tx = await pool.connect();
      await tx.query("BEGIN");
      await tx.query(`SELECT set_config('app.entreprise_id', entreprise_id::text, true) FROM factures WHERE chantier_id = $1`, [chantierId]);
      const muet = await tx.query(`UPDATE paiements_facture p SET moyen = NULL FROM factures f WHERE f.id = p.facture_id AND f.chantier_id = $1`, [chantierId]);
      await tx.query("COMMIT");
      tx.release();
      assert.equal(muet.rowCount, 1);
      await page.reload({ waitUntil: "networkidle" });
      const choix = page.locator('[data-atlas="moyen-reglement"]').first();
      assert.equal(await choix.locator("option:checked").innerText(), "À dire");
      await choix.selectOption(rows[0].moyen);
      const fin = Date.now() + 10_000;
      const lire = async () => (await pool.query(`SELECT p.moyen FROM paiements_facture p JOIN factures f ON f.id = p.facture_id WHERE f.chantier_id = $1`, [chantierId])).rows;
      while (JSON.stringify(await lire()) !== JSON.stringify(rows) && Date.now() < fin) await page.waitForTimeout(200);
      assert.deepEqual(await lire(), rows);
    });

    await cas("« Facture acquittée » met le net à zéro, et l'éteindre le rend", async () => {
      await page.click('[data-atlas="facture-acquittee"]');
      // Là où il remplit, la feuille s'ouvre aussi : elle se regarde.
      await page.locator('[data-atlas="feuille-du-moyen"]').waitFor({ timeout: 10_000 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${CAPTURES}/feuille-du-solde-la-ou-il-remplit.png` });
      await page.locator('[data-atlas="feuille-du-moyen"] [data-atlas="tuile-moyen"][data-moyen="cheque"]').click();
      await page.locator('[data-atlas="feuille-du-moyen"]').waitFor({ state: "detached", timeout: 15_000 });
      await page.waitForTimeout(800);
      assert.equal(lisible(await page.locator('[data-atlas="net-a-payer"]').innerText()), lisible("0,00 €"));
      assert.equal(await page.locator('[data-atlas="acquittee"]').count(), 1);
      // Le nom est un CHAMP ici depuis le 21 septembre : on lit sa valeur, pas
      // son texte — un `innerText` sur un `<input>` rend une chaîne vide, et
      // le contrôle accuserait alors le produit d'un mot manquant.
      assert.equal(await page.locator('[data-atlas="nom-acompte"]').nth(1).inputValue(), "Solde");
      await page.click('[data-atlas="facture-acquittee"]');
      await page.waitForTimeout(800);
      assert.ok(lisible(await page.locator('[data-atlas="net-a-payer"]').innerText()).includes("1 337,28"));
    });

    await cas("ce qu'il ÉCRIT sur un règlement remplace « Acompte 30 % », et la facture le relit", async () => {
      // Sa correction du 21 septembre : « si c'est pas ça faut que je puisse
      // écrire ce que c'est ». Le champ est ici, sur la feuille qu'il remplit.
      const nom = page.locator('[data-atlas="nom-acompte"]').first();
      await nom.fill("Arrhes à la signature");
      await page.keyboard.press("Tab");
      await page.waitForTimeout(700);
      const { rows } = await pool.query(
        `SELECT p.libelle FROM paiements_facture p JOIN factures f ON f.id = p.facture_id
         WHERE f.chantier_id = $1 ORDER BY p.date_paiement, p.created_at`,
        [chantierId]
      );
      assert.equal(rows[0]?.libelle, "Arrhes à la signature", "le mot écrit n'est pas arrivé en base");

      // Et la page de la facture, qui ne fait plus que lire, porte le même mot.
      await page.click('[data-atlas="revenir-a-la-facture"]');
      // **Un repère de la FACTURE, pas un repère commun.** Le bloc des
      // règlements vit désormais sur les deux pages : l'attendre laisserait le
      // contrôle conclure sans avoir quitté la feuille de saisie.
      await page.waitForSelector('[data-atlas="voir-facture"]', { timeout: 20_000 });
      assert.equal(await page.locator('[data-atlas="nom-acompte"]').first().innerText(), "Arrhes à la signature");
      // L'écran qu'il regarde avant d'envoyer : on le capture, il se relit.
      await page.screenshot({ path: `${CAPTURES}/facture-en-lecture.png` });
      await page.locator('[data-atlas="net-a-payer"]').scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${CAPTURES}/facture-reglements.png` });
    });

    await cas("le papier se regarde dans l'application, et il est capturé", async () => {
      const { rows } = await pool.query(`SELECT id, numero_commercial FROM factures WHERE chantier_id = $1`, [chantierId]);
      await page.goto(
        `${BASE}${adresseDeLaVisionneuse(`/api/factures/${rows[0].id}/pdf`, { surtitre: "Facture", titre: rows[0].numero_commercial })}`,
        { waitUntil: "networkidle" }
      );
      await page.waitForSelector("canvas", { timeout: 30_000 });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${CAPTURES}/papier-facture-pdf.png`, fullPage: true });
      const { rows: d } = await pool.query(`SELECT id, numero_commercial FROM devis WHERE chantier_id = $1 ORDER BY numero_version DESC LIMIT 1`, [chantierId]);
      await page.goto(
        `${BASE}${adresseDeLaVisionneuse(`/api/devis/${d[0].id}/pdf`, { surtitre: "Devis", titre: d[0].numero_commercial })}`,
        { waitUntil: "networkidle" }
      );
      await page.waitForSelector("canvas", { timeout: 30_000 });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${CAPTURES}/papier-devis-pdf.png`, fullPage: true });
    });
  } finally {
    await pool.query(`UPDATE entreprises SET acompte_pourcent = $2 WHERE id = $1`, [entrepriseId, avant[0]?.acompte_pourcent ?? null]);
    await navigateur.close();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Le papier, du devis à la facture — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
